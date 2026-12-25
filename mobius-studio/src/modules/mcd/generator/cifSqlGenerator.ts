import type { McdAssociation, McdCifConstraint, McdDiagram, McdEntity, MldColumn, MldTable } from "../../../types/mcd";
import type { SqlDialect } from "./sqlGenerator";
import {
    INTER_OPERATORS,
    commonEntityIds,
    normalizeCif,
    resolveInterAssociations,
    resolveInterScope,
} from "../constants/cifMeta";

export interface CifTranslation {
    id: string;
    name: string;
    /** Lettre / sigle affiché (CIF, X, S, T, XT, I) */
    badge: string;
    /** Texte lisible (vue MLD) */
    mld: string;
    /** Instructions SQL (ALTER TABLE, CREATE TRIGGER...) */
    sql: string[];
    /** Renseigné quand la contrainte (ou une partie) ne peut pas être traduite automatiquement */
    warning?: string;
}

const quoteId = (dialect: SqlDialect, name: string) => (dialect === "postgresql" ? `"${name}"` : `\`${name}\``);
const sqlStr = (s: string) => s.replace(/'/g, "''");

const slug = (s: string) =>
    s
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "")
        .slice(0, 40) || "cif";

/** Identifiant de 63 caractères maximum (limite PostgreSQL) */
const shortName = (base: string, suffix: string) => `${base.slice(0, 63 - suffix.length)}${suffix}`;

function findEntityTable(entity: McdEntity | undefined, tables: MldTable[]): MldTable | undefined {
    if (!entity) return undefined;
    return tables.find(
        (t) => t.kind !== "join" && (t.id === entity.id || t.sourceName === entity.name || t.name === entity.name)
    );
}

function findJoinTable(assoc: McdAssociation, tables: MldTable[]): MldTable | undefined {
    return tables.find(
        (t) => t.kind === "join" && (t.id === assoc.id || t.sourceName === assoc.name || t.name === assoc.name)
    );
}

function fkColumnsTo(table: MldTable, target: MldTable): MldColumn[] {
    return table.columns.filter(
        (c) =>
            c.isForeignKey &&
            c.references &&
            (c.references.targetTableId === target.id || c.references.table === target.name)
    );
}

const presence = (dialect: SqlDialect, col: string) =>
    `CASE WHEN ${quoteId(dialect, col)} IS NOT NULL THEN 1 ELSE 0 END`;

type TriggerTiming = "BEFORE" | "AFTER";
type TriggerEvent = "INSERT" | "UPDATE" | "DELETE";

const EVENT_SUFFIX: Record<TriggerTiming, Record<TriggerEvent, string>> = {
    BEFORE: { INSERT: "_bi", UPDATE: "_bu", DELETE: "_bd" },
    AFTER: { INSERT: "_ai", UPDATE: "_au", DELETE: "_ad" },
};

/** Trigger BEFORE/AFTER qui lève une erreur si `condition` est vraie (MySQL ou PostgreSQL). */
function buildTrigger(
    dialect: SqlDialect,
    name: string,
    table: string,
    timing: TriggerTiming,
    events: TriggerEvent[],
    condition: string,
    message: string
): string {
    const msg = sqlStr(message);
    if (dialect === "postgresql") {
        const fn = shortName(`fn_${name}`, "");
        const ret = timing === "AFTER" ? "NULL" : "NEW";
        return [
            `CREATE OR REPLACE FUNCTION ${quoteId(dialect, fn)}() RETURNS trigger AS $$`,
            `BEGIN`,
            `    IF ${condition} THEN`,
            `        RAISE EXCEPTION '%', '${msg}';`,
            `    END IF;`,
            `    RETURN ${ret};`,
            `END;`,
            `$$ LANGUAGE plpgsql;`,
            ``,
            `CREATE TRIGGER ${quoteId(dialect, name)} ${timing} ${events.join(" OR ")} ON ${quoteId(dialect, table)}`,
            `    FOR EACH ROW EXECUTE FUNCTION ${quoteId(dialect, fn)}();`,
        ].join("\n");
    }
    const blocks = events.map((ev) =>
        [
            `CREATE TRIGGER ${quoteId(dialect, shortName(name, EVENT_SUFFIX[timing][ev]))} ${timing} ${ev} ON ${quoteId(dialect, table)}`,
            `FOR EACH ROW`,
            `BEGIN`,
            `    IF ${condition} THEN`,
            `        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = '${msg}';`,
            `    END IF;`,
            `END$$`,
        ].join("\n")
    );
    return ["DELIMITER $$", ...blocks, "DELIMITER ;"].join("\n");
}

/* ------------------------------------------------------------------ */
/* CIF sur association (unicité / dépendance fonctionnelle)            */
/* ------------------------------------------------------------------ */
function translateUnicite(
    cif: McdCifConstraint,
    diagram: McdDiagram,
    tables: MldTable[],
    dialect: SqlDialect,
    constraintName: string
): CifTranslation {
    const base = { id: cif.id, name: cif.name, badge: "CIF" };
    const assoc = diagram.associations.find((a) => a.id === cif.associationIds[0]);
    if (!assoc) return { ...base, mld: "", sql: [], warning: "Reliez la CIF à une association (trait pointillé)." };

    const entity = (id: string) => diagram.entities.find((e) => e.id === id);
    const legIds = new Set(assoc.links.map((l) => l.entityId));
    const sources = Array.from(new Set(cif.entityIds)).filter((id) => legIds.has(id));
    const target =
        cif.targetEntityId && legIds.has(cif.targetEntityId) && !sources.includes(cif.targetEntityId)
            ? cif.targetEntityId
            : undefined;

    if (sources.length === 0 || !target) {
        return {
            ...base,
            mld: "",
            sql: [],
            warning: `« ${assoc.name} » : reliez au moins une entité source (trait plein) et une entité cible (flèche).`,
        };
    }

    const srcNames = sources.map((id) => entity(id)?.name ?? "?").join(", ");
    const tgtName = entity(target)?.name ?? "?";
    const join = findJoinTable(assoc, tables);
    const decompJoin = tables.find((t) => t.kind === "join" && t.id === `cif_table_${cif.id}`);

    // Cas 1 : Association binaire sans table de jointure (1-N, 1-1, ou N-N absorbée par CIF)
    if (!join && !decompJoin) {
        if (sources.length === 1) {
            const srcTable = findEntityTable(entity(sources[0]), tables);
            const tgtTable = findEntityTable(entity(target), tables);
            const fkInSrc = srcTable?.columns.find(
                (c) =>
                    c.isForeignKey &&
                    (c.key === `fk_${assoc.id}_${tgtTable?.id ?? ""}` ||
                        c.key === `cif_fk_${cif.id}_${tgtTable?.id ?? ""}`)
            );
            if (srcTable && fkInSrc) {
                const wasManyToMany = assoc.links.length === 2 && assoc.links.every((l) => l.cardinality.endsWith(",n"));
                const mld = wasManyToMany
                    ? `« ${assoc.name} » : pour un même ${srcNames}, un seul ${tgtName} (${srcNames} → ${tgtName}). L'association est absorbée : #${fkInSrc.name} migre dans « ${srcTable.name} ».`
                    : `« ${assoc.name} » : pour un même ${srcNames}, un seul ${tgtName} — assuré par la clé étrangère #${fkInSrc.name} dans « ${srcTable.name} ».`;
                return { ...base, mld, sql: [] };
            }

            const fkInTgt = tgtTable?.columns.find(
                (c) => c.isForeignKey && c.key === `fk_${assoc.id}_${srcTable?.id ?? ""}`
            );
            if (tgtTable && fkInTgt) {
                const mld = `« ${assoc.name} » : pour un même ${srcNames}, un seul ${tgtName} — contrainte UNIQUE appliquée sur #${fkInTgt.name} dans « ${tgtTable.name} ».`;
                return { ...base, mld, sql: [] };
            }
        }
        return {
            ...base,
            mld: `« ${assoc.name} » : pour un même (${srcNames}), un seul ${tgtName}.`,
            sql: [],
            warning: `Impossible de localiser la traduction MLD de « ${assoc.name} ».`,
        };
    }

    // Cas 2 : Décomposition partielle vers une table dédiée (sources >= 2 sur n-aire)
    if (decompJoin) {
        return {
            ...base,
            mld: `« ${assoc.name} » : décomposition par CIF (${srcNames} → ${tgtName}) vers la table « ${decompJoin.name} » (PK : ${srcNames}, FK : ${tgtName}).`,
            sql: [],
        };
    }

    // Cas 3 : Table de jointure présente
    const joinTable = join!;
    if (sources.length === 1) {
        const srcTable = findEntityTable(entity(sources[0]), tables);
        const tgtTable = findEntityTable(entity(target), tables);
        const migratedFk = srcTable?.columns.find(
            (c) => c.isForeignKey && c.key === `cif_fk_${cif.id}_${tgtTable?.id ?? ""}`
        );
        if (srcTable && migratedFk) {
            return {
                ...base,
                mld: `« ${assoc.name} » : décomposition par CIF (${srcNames} → ${tgtName}) — #${migratedFk.name} migre dans « ${srcTable.name} » et est retirée de « ${joinTable.name} ».`,
                sql: [],
            };
        }
    }

    const cols: string[] = [];
    for (const id of sources) {
        const t = findEntityTable(entity(id), tables);
        if (t) cols.push(...fkColumnsTo(joinTable, t).map((c) => c.name));
    }
    const uniqueCols = Array.from(new Set(cols));
    if (uniqueCols.length === 0) {
        return {
            ...base,
            mld: `« ${assoc.name} » : pour un même (${srcNames}), un seul ${tgtName}.`,
            sql: [],
            warning: `Colonnes sources introuvables dans la table « ${joinTable.name} ».`,
        };
    }

    const pkCols = joinTable.columns.filter((c) => c.isPrimaryKey).map((c) => c.name);
    const isAlreadyPrimaryKey =
        pkCols.length === uniqueCols.length && uniqueCols.every((c) => pkCols.includes(c));

    if (isAlreadyPrimaryKey) {
        return {
            ...base,
            mld: `« ${assoc.name} » : pour un même (${srcNames}), un seul ${tgtName}. La clé primaire de « ${joinTable.name} » se limite à (${uniqueCols.join(", ")}) ; ${tgtName} devient simple clé étrangère.`,
            sql: [],
        };
    }

    return {
        ...base,
        mld: `« ${assoc.name} » : pour un même (${srcNames}), un seul ${tgtName} — contrainte UNIQUE sur (${uniqueCols.join(", ")}) dans « ${joinTable.name} ».`,
        sql: [
            `ALTER TABLE ${quoteId(dialect, joinTable.name)} ADD CONSTRAINT ${quoteId(dialect, constraintName)} UNIQUE (${uniqueCols
                .map((c) => quoteId(dialect, c))
                .join(", ")});`,
        ],
    };
}

/* ------------------------------------------------------------------ */
/* Contraintes inter-associations (X, S, T, XT, I)                     */
/* ------------------------------------------------------------------ */
type PivotSource =
    | {
          kind: "pivot_fk";
          assoc: McdAssociation;
          pivotTable: MldTable;
          pivotPkCol: string;
          fkCol: MldColumn;
          /** Renseigné si le pivot comporte une 2e entité ciblée par cette FK */
          secondEntityId?: string;
      }
    | {
          kind: "external";
          assoc: McdAssociation;
          table: MldTable;
          /** Colonnes FK alignées dans l'ordre exact de pivotIds */
          pivotCols: string[];
          nullablePivot: boolean;
      };

function resolveAssocPivotSource(
    assoc: McdAssociation,
    pivotIds: string[],
    diagram: McdDiagram,
    tables: MldTable[]
): PivotSource | null {
    const entity = (id: string) => diagram.entities.find((e) => e.id === id);
    const join = findJoinTable(assoc, tables);

    if (join) {
        const pivotCols: string[] = [];
        for (const pid of pivotIds) {
            const pTable = findEntityTable(entity(pid), tables);
            if (!pTable) return null;
            const link = assoc.links.find((l) => l.entityId === pid);
            const exact = link ? join.columns.find((c) => c.key === `jfk_${link.id}`) : undefined;
            const fallback = fkColumnsTo(join, pTable);
            const col = exact ?? (fallback.length === 1 ? fallback[0] : undefined);
            if (!col) return null;
            pivotCols.push(col.name);
        }
        return { kind: "external", assoc, table: join, pivotCols, nullablePivot: false };
    }

    // Association sans table de jointure : trouver la table qui porte la FK de `assoc`
    for (const holder of tables) {
        const fkCol = holder.columns.find((c) => c.isForeignKey && c.key.startsWith(`fk_${assoc.id}_`));
        if (!fkCol || !fkCol.references) continue;

        if (pivotIds.length === 1) {
            const pTable = findEntityTable(entity(pivotIds[0]), tables);
            if (!pTable) return null;
            if (holder.id === pTable.id) {
                const pk = holder.columns.find((c) => c.isPrimaryKey);
                if (!pk) return null;
                return { kind: "pivot_fk", assoc, pivotTable: holder, pivotPkCol: pk.name, fkCol };
            }
            if (fkCol.references.targetTableId === pTable.id) {
                return {
                    kind: "external",
                    assoc,
                    table: holder,
                    pivotCols: [fkCol.name],
                    nullablePivot: fkCol.isNullable,
                };
            }
        } else if (pivotIds.length === 2) {
            const p0 = findEntityTable(entity(pivotIds[0]), tables);
            const p1 = findEntityTable(entity(pivotIds[1]), tables);
            if (p0 && p1 && holder.id === p0.id && fkCol.references.targetTableId === p1.id) {
                const pk = holder.columns.find((c) => c.isPrimaryKey);
                if (!pk) return null;
                return { kind: "pivot_fk", assoc, pivotTable: holder, pivotPkCol: pk.name, fkCol, secondEntityId: pivotIds[1] };
            }
            if (p0 && p1 && holder.id === p1.id && fkCol.references.targetTableId === p0.id) {
                const pk = holder.columns.find((c) => c.isPrimaryKey);
                if (!pk) return null;
                return { kind: "pivot_fk", assoc, pivotTable: holder, pivotPkCol: pk.name, fkCol, secondEntityId: pivotIds[0] };
            }
        }
    }

    return null;
}

function translateInter(
    cif: McdCifConstraint,
    diagram: McdDiagram,
    tables: MldTable[],
    dialect: SqlDialect,
    constraintName: string
): CifTranslation {
    const op = cif.operator ?? "X";
    const base = { id: cif.id, name: cif.name, badge: op };

    const assocs = resolveInterAssociations(cif, diagram.associations);
    if (op === "I") {
        const s0 = cif.associationIds[0];
        const s1 = cif.associationIds[1];
        if (!s0 || !s1 || s0 === s1 || assocs.length !== 2) {
            return {
                ...base,
                mld: "",
                sql: [],
                warning: "L'inclusion (I) relie exactement deux associations distinctes : source puis cible (flèche).",
            };
        }
    } else if (assocs.length < 2) {
        return { ...base, mld: "", sql: [], warning: "Reliez la contrainte à au moins deux associations." };
    }

    const common = commonEntityIds(assocs);
    const pivotIds = resolveInterScope(cif, assocs);
    const entityName = (id: string) => diagram.entities.find((e) => e.id === id)?.name ?? "?";

    if (common.length === 0 || pivotIds.length === 0) {
        return { ...base, mld: "", sql: [], warning: "Ces associations n'ont aucune entité en commun (pivot)." };
    }

    const pivotNames = pivotIds.map(entityName).join(", ");
    const assocNames = assocs.map((a) => `« ${a.name} »`).join(", ");
    const mld =
        op === "I"
            ? `I sur ${pivotNames} : la participation à « ${assocs[0].name} » (source) implique celle à « ${assocs[1].name} » (cible).`
            : `${op} sur ${pivotNames} entre ${assocNames} — ${INTER_OPERATORS[op].description}`;

    // Vérification de cohérence sur les cardinalités du pivot
    let cardinalityWarning: string | undefined;
    if (op === "X" || op === "XT") {
        const hasConflict = pivotIds.some(
            (pid) => assocs.filter((a) => a.links.some((l) => l.entityId === pid && l.cardinality.startsWith("1"))).length >= 2
        );
        if (hasConflict) {
            cardinalityWarning = `Contradiction sur le MCD : le pivot a une cardinalité minimale 1 sur au moins deux associations en exclusion (${op}).`;
        }
    }

    const resolved = assocs.map((a) => resolveAssocPivotSource(a, pivotIds, diagram, tables));
    if (resolved.some((r) => r === null)) {
        return {
            ...base,
            mld,
            sql: [],
            warning: cardinalityWarning ?? "Impossible de résoudre les colonnes du pivot dans toutes les tables générées.",
        };
    }

    const sources = resolved as PivotSource[];
    const allPivotFkSameTable =
        sources.every((s) => s.kind === "pivot_fk") &&
        new Set(sources.map((s) => (s as Extract<PivotSource, { kind: "pivot_fk" }>).pivotTable.id)).size === 1;

    /* ---- Mode 1 : Toutes les associations sont des FK dans la même table pivot -> CHECK ---- */
    if (allPivotFkSameTable) {
        const fkSources = sources as Extract<PivotSource, { kind: "pivot_fk" }>[];
        const pivotTable = fkSources[0].pivotTable;
        const cols = fkSources.map((s) => s.fkCol.name);

        if (pivotIds.length === 1) {
            const sum = `(${cols.map((c) => presence(dialect, c)).join(" + ")})`;
            const expr =
                op === "X"
                    ? `${sum} <= 1`
                    : op === "T"
                        ? `${sum} >= 1`
                        : op === "XT"
                            ? `${sum} = 1`
                            : op === "S"
                                ? `${sum} = 0 OR ${sum} = ${cols.length}`
                                : `${quoteId(dialect, cols[0])} IS NULL OR ${quoteId(dialect, cols[1])} IS NOT NULL`;

            const notNullCount = fkSources.filter((s) => !s.fkCol.isNullable).length;
            const warn =
                cardinalityWarning ??
                ((op === "X" || op === "XT") && notNullCount >= 2
                    ? "Plusieurs colonnes FK sont NOT NULL dans cette table : la contrainte X/XT ne pourra pas être satisfaite."
                    : undefined);

            return {
                ...base,
                mld,
                sql: [
                    `ALTER TABLE ${quoteId(dialect, pivotTable.name)} ADD CONSTRAINT ${quoteId(dialect, constraintName)} CHECK (${expr});`,
                ],
                warning: warn,
            };
        }

        // pivotIds.length === 2 avec les deux FK dans la même table (ex: Personne -> Cours via A1 et A2)
        if (op === "T" || op === "XT") {
            return {
                ...base,
                mld,
                sql: [],
                warning: `${op} avec portée (${pivotNames}) sur clés étrangères ne peut pas être exprimée par un CHECK sur « ${pivotTable.name} » seul.`,
            };
        }

        let expr = "";
        if (op === "X") {
            const pairs: string[] = [];
            for (let i = 0; i < cols.length; i++) {
                for (let j = i + 1; j < cols.length; j++) {
                    pairs.push(
                        `(${quoteId(dialect, cols[i])} IS NULL OR ${quoteId(dialect, cols[j])} IS NULL OR ${quoteId(dialect, cols[i])} <> ${quoteId(dialect, cols[j])})`
                    );
                }
            }
            expr = pairs.join(" AND ");
        } else if (op === "S") {
            const allNull = cols.map((c) => `${quoteId(dialect, c)} IS NULL`).join(" AND ");
            const allEq = cols.slice(1).map((c) => `${quoteId(dialect, c)} = ${quoteId(dialect, cols[0])}`).join(" AND ");
            expr = `(${allNull}) OR (${quoteId(dialect, cols[0])} IS NOT NULL AND ${allEq})`;
        } else {
            // I : c0 -> c1 (même occurrence du pivot)
            expr = `${quoteId(dialect, cols[0])} IS NULL OR ${quoteId(dialect, cols[0])} = ${quoteId(dialect, cols[1])}`;
        }

        return {
            ...base,
            mld,
            sql: [
                `ALTER TABLE ${quoteId(dialect, pivotTable.name)} ADD CONSTRAINT ${quoteId(dialect, constraintName)} CHECK (${expr});`,
            ],
            warning: cardinalityWarning,
        };
    }

    /* ---- Mode 2 : Tables de jointure / tables externes / mixte FK + jointure -> Triggers ---- */
    const pivotTable = findEntityTable(diagram.entities.find((e) => e.id === pivotIds[0]), tables);
    const pivotPk = pivotTable?.columns.find((c) => c.isPrimaryKey)?.name;

    /** Expressions représentant le tuple pivot depuis `NEW` ou `OLD` d'une source `s`. */
    const tupleFromRow = (s: PivotSource, rowPrefix: "NEW" | "OLD"): string[] => {
        if (s.kind === "external") {
            return s.pivotCols.map((c) => `${rowPrefix}.${quoteId(dialect, c)}`);
        }
        // pivot_fk sur pivotTable : si pivotIds = [E0, E1], l'ordre doit correspondre à pivotIds
        if (pivotIds.length === 1) {
            return [`${rowPrefix}.${quoteId(dialect, s.pivotPkCol)}`];
        }
        return s.pivotTable.id === pivotIds[0]
            ? [`${rowPrefix}.${quoteId(dialect, s.pivotPkCol)}`, `${rowPrefix}.${quoteId(dialect, s.fkCol.name)}`]
            : [`${rowPrefix}.${quoteId(dialect, s.fkCol.name)}`, `${rowPrefix}.${quoteId(dialect, s.pivotPkCol)}`];
    };

    /** Condition indiquant que la ligne `rowPrefix` participe effectivement à `s`. */
    const participatesCond = (s: PivotSource, rowPrefix: "NEW" | "OLD"): string | null => {
        if (s.kind === "pivot_fk") {
            return `${rowPrefix}.${quoteId(dialect, s.fkCol.name)} IS NOT NULL`;
        }
        if (s.nullablePivot) {
            return s.pivotCols.map((c) => `${rowPrefix}.${quoteId(dialect, c)} IS NOT NULL`).join(" AND ");
        }
        return null;
    };

    /** Prédicat `EXISTS (...)` vérifiant si `tupleVals` participe à `target`. */
    const existsIn = (target: PivotSource, tupleVals: string[]): string => {
        if (target.kind === "external") {
            const conds = target.pivotCols.map(
                (c, idx) => `${quoteId(dialect, target.table.name)}.${quoteId(dialect, c)} = ${tupleVals[idx]}`
            );
            return `EXISTS (SELECT 1 FROM ${quoteId(dialect, target.table.name)} WHERE ${conds.join(" AND ")})`;
        }
        const tName = quoteId(dialect, target.pivotTable.name);
        if (pivotIds.length === 1) {
            return `EXISTS (SELECT 1 FROM ${tName} WHERE ${tName}.${quoteId(dialect, target.pivotPkCol)} = ${tupleVals[0]} AND ${tName}.${quoteId(dialect, target.fkCol.name)} IS NOT NULL)`;
        }
        const firstVal = target.pivotTable.id === pivotIds[0] ? tupleVals[0] : tupleVals[1];
        const secondVal = target.pivotTable.id === pivotIds[0] ? tupleVals[1] : tupleVals[0];
        return `EXISTS (SELECT 1 FROM ${tName} WHERE ${tName}.${quoteId(dialect, target.pivotPkCol)} = ${firstVal} AND ${tName}.${quoteId(dialect, target.fkCol.name)} = ${secondVal})`;
    };

    const sql: string[] = [];
    let warning: string | undefined = cardinalityWarning;
    let triggerIdx = 1;
    const nextTrigName = () => shortName(constraintName, `_${triggerIdx++}`);

    const withGuard = (guard: string | null, body: string) => (guard ? `(${guard}) AND (${body})` : body);

    const pushTotalityDeleteTriggers = (opLabel: string) => {
        if (pivotIds.length !== 1 || !pivotTable || !pivotPk) return;
        for (const src of sources) {
            if (src.kind === "external") {
                const oldTuple = tupleFromRow(src, "OLD");
                const pivotAlive = `EXISTS (SELECT 1 FROM ${quoteId(dialect, pivotTable.name)} WHERE ${quoteId(dialect, pivotTable.name)}.${quoteId(dialect, pivotPk)} = ${oldTuple[0]})`;
                const noneLeft = sources.map((s) => `NOT ${existsIn(s, oldTuple)}`).join(" AND ");
                const cond = withGuard(participatesCond(src, "OLD"), `${pivotAlive} AND ${noneLeft}`);
                sql.push(
                    buildTrigger(
                        dialect,
                        nextTrigName(),
                        src.table.name,
                        "AFTER",
                        ["DELETE", "UPDATE"],
                        cond,
                        `${cif.name || opLabel} : (${pivotNames}) doit participer à au moins une association`
                    )
                );
            } else {
                // pivot_fk sur pivotTable : empêcher de mettre la FK à NULL si aucune autre source ne contient le pivot
                const fkName = quoteId(dialect, src.fkCol.name);
                const otherExternalOrFk = sources
                    .filter((s) => s !== src)
                    .map((s) => {
                        if (s.kind === "pivot_fk") {
                            return `NEW.${quoteId(dialect, s.fkCol.name)} IS NOT NULL`;
                        }
                        return existsIn(s, tupleFromRow(src, "NEW"));
                    });
                const noneLeft = otherExternalOrFk.length > 0 ? otherExternalOrFk.map((e) => `NOT (${e})`).join(" AND ") : "TRUE";
                const cond = `OLD.${fkName} IS NOT NULL AND NEW.${fkName} IS NULL AND ${noneLeft}`;
                sql.push(
                    buildTrigger(
                        dialect,
                        nextTrigName(),
                        src.pivotTable.name,
                        "BEFORE",
                        ["UPDATE"],
                        cond,
                        `${cif.name || opLabel} : (${pivotNames}) doit participer à au moins une association`
                    )
                );
            }
        }
    };

    if (op === "X" || op === "XT") {
        // Pour chaque source, vérifier à l'insertion/MAJ qu'aucune autre source ne contient le pivot
        sources.forEach((src, i) => {
            const others = sources.filter((_, k) => k !== i);
            const rowTuple = tupleFromRow(src, "NEW");
            const conflict = others.map((o) => existsIn(o, rowTuple)).join(" OR ");
            const cond = withGuard(participatesCond(src, "NEW"), conflict);
            const tblName = src.kind === "external" ? src.table.name : src.pivotTable.name;
            sql.push(
                buildTrigger(
                    dialect,
                    nextTrigName(),
                    tblName,
                    "BEFORE",
                    ["INSERT", "UPDATE"],
                    cond,
                    `${cif.name || op} : (${pivotNames}) ne peut pas participer à plusieurs de ces associations`
                )
            );
        });

        if (op === "XT") {
            pushTotalityDeleteTriggers("XT");
            warning =
                warning ??
                "La partie totalité (T) lors de la création initiale du pivot ne peut pas être vérifiée avant fin de transaction : à contrôler côté application.";
        }
    } else if (op === "I") {
        const src = sources[0];
        const tgt = sources[1];
        const srcTbl = src.kind === "external" ? src.table.name : src.pivotTable.name;
        const tgtTbl = tgt.kind === "external" ? tgt.table.name : tgt.pivotTable.name;

        // 1. Insertion / MAJ sur source -> le pivot doit exister dans cible
        const insertCond = withGuard(participatesCond(src, "NEW"), `NOT ${existsIn(tgt, tupleFromRow(src, "NEW"))}`);
        sql.push(
            buildTrigger(
                dialect,
                nextTrigName(),
                srcTbl,
                "BEFORE",
                ["INSERT", "UPDATE"],
                insertCond,
                `${cif.name || "I"} : (${pivotNames}) doit d'abord participer à « ${assocs[1].name} »`
            )
        );

        // 2. Suppression / MAJ sur cible -> interdire si source référence encore le pivot et qu'il n'y a plus d'occurrence dans cible
        if (tgt.kind === "external") {
            const oldTuple = tupleFromRow(tgt, "OLD");
            const delCond = withGuard(
                participatesCond(tgt, "OLD"),
                `${existsIn(src, oldTuple)} AND NOT ${existsIn(tgt, oldTuple)}`
            );
            sql.push(
                buildTrigger(
                    dialect,
                    nextTrigName(),
                    tgtTbl,
                    "AFTER",
                    ["DELETE", "UPDATE"],
                    delCond,
                    `${cif.name || "I"} : impossible de retirer « ${assocs[1].name} » tant que (${pivotNames}) participe à « ${assocs[0].name} »`
                )
            );
        } else {
            // tgt est pivot_fk sur pivotTable : empêcher de passer fk_tgt à NULL (ou de changer la cible) si src le référence encore
            const fkName = quoteId(dialect, tgt.fkCol.name);
            const changed = `OLD.${fkName} IS NOT NULL AND (NEW.${fkName} IS NULL OR NEW.${fkName} <> OLD.${fkName})`;
            const delCond = `(${changed}) AND ${existsIn(src, tupleFromRow(tgt, "OLD"))}`;
            sql.push(
                buildTrigger(
                    dialect,
                    nextTrigName(),
                    tgtTbl,
                    "BEFORE",
                    ["UPDATE"],
                    delCond,
                    `${cif.name || "I"} : impossible de retirer « ${assocs[1].name} » tant que (${pivotNames}) participe à « ${assocs[0].name} »`
                )
            );
        }
    } else if (op === "T") {
        pushTotalityDeleteTriggers("T");
        warning =
            warning ??
            "Totalité (T) sur tables externes/jointures : la suppression du dernier lien est bloquée par trigger ; la participation initiale à la création du pivot est à contrôler côté application.";
    } else {
        // S (Simultanéité)
        warning =
            warning ??
            "Simultanéité (S) sur tables externes/jointures : les insertions/suppressions multi-tables doivent être validées en fin de transaction (contrôle applicatif ou transactionnel).";
    }

    return { ...base, mld, sql, warning };
}

/** Traduit toutes les CIF du diagramme (MLD lisible + SQL). */
export function translateCifs(diagram: McdDiagram, mldTables: MldTable[], dialect: SqlDialect): CifTranslation[] {
    const used = new Set<string>();
    const uniqueName = (prefix: string, raw: string) => {
        let candidate = `${prefix}_${slug(raw)}`;
        let i = 2;
        while (used.has(candidate)) candidate = `${prefix}_${slug(raw)}_${i++}`;
        used.add(candidate);
        return candidate;
    };

    return (diagram.cifs ?? []).map((raw) => {
        const cif = normalizeCif(raw);
        if (cif.kind === "CIF_UNICITE") {
            return translateUnicite(cif, diagram, mldTables, dialect, uniqueName("uq_cif", cif.name));
        }
        if (cif.kind === "CIF_INTER_RELATION") {
            return translateInter(cif, diagram, mldTables, dialect, uniqueName("chk_cif", cif.name));
        }
        return {
            id: cif.id,
            name: cif.name,
            badge: "CIF-S",
            mld: "",
            sql: [],
            warning: "CIF sur spécialisation obsolète : réglez X / T / XT directement sur le rond d'héritage.",
        };
    });
}

/** Bloc SQL à ajouter à la suite du script généré. Chaîne vide s'il n'y a aucune CIF. */
export function generateCifSql(diagram: McdDiagram, mldTables: MldTable[], dialect: SqlDialect): string {
    const translations = translateCifs(diagram, mldTables, dialect);
    if (translations.length === 0) return "";

    const lines: string[] = [
        "",
        "-- ==========================================================",
        "-- Contraintes d'intégrité (CIF)",
        "-- ==========================================================",
    ];
    for (const t of translations) {
        lines.push(`-- ${t.badge} — ${t.name || "(sans nom)"}`);
        if (t.mld) lines.push(`-- ${t.mld}`);
        if (t.warning) lines.push(`-- ⚠ ${t.warning}`);
        lines.push(...t.sql, "");
    }
    return lines.join("\n");
}
