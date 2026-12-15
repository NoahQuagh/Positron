import type {
    McdDiagram,
    McdEntity,
    McdAttribute,
    McdLink,
    MldTable,
    MldColumn,
} from "../../../types/mcd.ts";

export type SqlDialect = "mysql" | "postgresql";

export const toSnakeCase = (str: string): string =>
    str
        .trim()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-zA-Z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "")
        .toLowerCase() || "unnamed";

export const resolvePhysicalName = (name: string, alias?: string): string => {
    const base = toSnakeCase(name);
    const cleanAlias = alias?.trim() ? toSnakeCase(alias) : "";
    return cleanAlias ? `${cleanAlias}_${base}` : base;
};

/** Construit la chaîne SQL complète du type à partir de sa base, longueur ou précision/décimales */
export const formatAttributeSqlType = (attr: Pick<McdAttribute, "type" | "length" | "precision" | "scale">): string => {
    const base = attr.type.split("(")[0].trim().toUpperCase();

    if (base === "VARCHAR" || base === "CHAR") {
        const len = attr.length ?? (Number(attr.type.match(/\((\d+)\)/)?.[1]) || 255);
        return `${base}(${len})`;
    }

    if (base === "DECIMAL" || base === "FLOAT") {
        const match = attr.type.match(/\((\d+)\s*,\s*(\d+)\)/);
        const prec = attr.precision ?? (match ? Number(match[1]) : undefined);
        const sc = attr.scale ?? (match ? Number(match[2]) : undefined);
        if (prec !== undefined && sc !== undefined) {
            return `${base}(${prec},${sc})`;
        }
        if (prec !== undefined) {
            return `${base}(${prec})`;
        }
        return base === "DECIMAL" ? "DECIMAL(10,2)" : "FLOAT";
    }

    return attr.type;
};

const isNumericSqlType = (typeStr: string): boolean => {
    const base = typeStr.split("(")[0].trim().toUpperCase();
    return ["INT", "BIGINT", "SMALLINT", "DECIMAL", "FLOAT"].includes(base);
};

const isIntegerSqlType = (typeStr: string): boolean => {
    const base = typeStr.split("(")[0].trim().toUpperCase();
    return ["INT", "BIGINT", "SMALLINT"].includes(base);
};

const formatDefaultLiteral = (raw: string): string => {
    const trimmed = raw.trim();
    if (!trimmed) return "";
    // Mots-clés SQL courants ou nombres ou déjà entre quotes
    if (
        /^(CURRENT_TIMESTAMP|NOW\(\)|NULL|TRUE|FALSE)$/i.test(trimmed) ||
        /^-?\d+(\.\d+)?$/.test(trimmed) ||
        (trimmed.startsWith("'") && trimmed.endsWith("'"))
    ) {
        return trimmed;
    }
    return `'${trimmed.replace(/'/g, "''")}'`;
};

const getPrimaryKey = (entity: McdEntity): McdAttribute => {
    const pk = entity.attributes.find((a) => a.isPrimaryKey);
    if (pk) return pk;
    return {
        id: "fallback_pk",
        name: `id_${toSnakeCase(entity.name)}`,
        type: "INT",
        isPrimaryKey: true,
        isNullable: false,
    };
};

const isMaxMany = (card: string): boolean => card.endsWith(",n");

export function compileMcdToMld(
    diagram: McdDiagram,
    positions: Record<string, { x: number; y: number }> = {}
): MldTable[] {
    const tables = new Map<string, MldTable>();
    const absorbedChildren = new Set<string>();
    const overrides = diagram.mldOverrides ?? {};

    for (const inh of diagram.inheritances ?? []) {
        if (inh.strategy === "SINGLE_TABLE") {
            inh.childIds.forEach((cid) => absorbedChildren.add(cid));
        }
    }

    // 1. Tables issues des entités
    for (const entity of diagram.entities) {
        if (absorbedChildren.has(entity.id)) continue;

        const defaultName = resolvePhysicalName(entity.name, entity.alias);
        const tableOverride = overrides[entity.id];
        const finalTableName = tableOverride?.customName?.trim()
            ? toSnakeCase(tableOverride.customName)
            : defaultName;

        const columns: MldColumn[] = entity.attributes.map((attr) => {
            const colName = resolvePhysicalName(attr.name, attr.alias);
            const resolvedType = formatAttributeSqlType(attr);
            const isInt = isIntegerSqlType(resolvedType);
            const isNum = isNumericSqlType(resolvedType);

            return {
                key: attr.id,
                name: colName,
                type: resolvedType,
                isPrimaryKey: attr.isPrimaryKey,
                isForeignKey: false,
                isNullable: attr.isPrimaryKey ? false : attr.isNullable,
                isUnique: attr.isPrimaryKey ? false : Boolean(attr.isUnique),
                isUnsigned: isNum ? Boolean(attr.isUnsigned) : false,
                autoIncrement: isInt ? Boolean(attr.isAutoIncrement ?? attr.isPrimaryKey) : false,
                defaultValue: attr.defaultValue,
                checkExpression: attr.checkExpression,
            };
        });

        if (!columns.some((c) => c.isPrimaryKey)) {
            columns.unshift({
                key: "auto_pk",
                name: `id_${defaultName}`,
                type: "INT",
                isPrimaryKey: true,
                isForeignKey: false,
                isNullable: false,
                autoIncrement: true,
            });
        }

        const pos = positions[entity.id] ?? { x: entity.x, y: entity.y };

        tables.set(entity.id, {
            id: entity.id,
            name: finalTableName,
            sourceName: entity.name,
            kind: "entity",
            x: pos.x,
            y: pos.y,
            columns,
        });
    }

    // 2. Héritages
    for (const inh of diagram.inheritances ?? []) {
        const parentEntity = diagram.entities.find((e) => e.id === inh.parentId);
        const parentTable = tables.get(inh.parentId);
        if (!parentEntity || !parentTable) continue;

        const parentPk = getPrimaryKey(parentEntity);
        const parentPkPhysical = resolvePhysicalName(parentPk.name, parentPk.alias);
        const parentPkType = formatAttributeSqlType(parentPk);

        if (inh.strategy === "SINGLE_TABLE") {
            if (!parentTable.columns.some((c) => c.key === "dtype")) {
                parentTable.columns.push({
                    key: "dtype",
                    name: "dtype",
                    type: "VARCHAR(255)",
                    isPrimaryKey: false,
                    isForeignKey: false,
                    isNullable: false,
                });
            }
            for (const childId of inh.childIds) {
                const childEntity = diagram.entities.find((e) => e.id === childId);
                if (!childEntity) continue;
                for (const attr of childEntity.attributes) {
                    if (attr.isPrimaryKey) continue;
                    const colName = resolvePhysicalName(attr.name, attr.alias);
                    if (!parentTable.columns.some((c) => c.name === colName)) {
                        parentTable.columns.push({
                            key: attr.id,
                            name: colName,
                            type: formatAttributeSqlType(attr),
                            isPrimaryKey: false,
                            isForeignKey: false,
                            isNullable: true,
                            isUnique: attr.isUnique,
                            isUnsigned: attr.isUnsigned,
                            defaultValue: attr.defaultValue,
                            checkExpression: attr.checkExpression,
                        });
                    }
                }
            }
        } else {
            for (const childId of inh.childIds) {
                const childTable = tables.get(childId);
                if (!childTable) continue;
                childTable.kind = "inherited";
                childTable.columns = childTable.columns.filter((c) => !c.isPrimaryKey);
                childTable.columns.unshift({
                    key: `inh_pk_${parentTable.id}`,
                    name: parentPkPhysical,
                    type: parentPkType,
                    isPrimaryKey: true,
                    isForeignKey: true,
                    isNullable: false,
                    isUnsigned: parentPk.isUnsigned,
                    autoIncrement: false,
                    references: {
                        targetTableId: parentTable.id,
                        table: parentTable.name,
                        column: parentPkPhysical,
                    },
                });
            }
        }
    }

    const joinTables: MldTable[] = [];

    // 3. Associations
    for (const assoc of diagram.associations) {
        const validLinks = assoc.links.filter((l) => tables.has(l.entityId));
        if (validLinks.length < 2) continue;

        const manyLinks = validLinks.filter((l) => isMaxMany(l.cardinality));
        const oneLinks = validLinks.filter((l) => !isMaxMany(l.cardinality));
        const assocOverride = overrides[assoc.id];

        // Cas A : Relation 1-N -> Migration directe de la FK
        if (validLinks.length === 2 && oneLinks.length === 1 && manyLinks.length === 1) {
            const childLink: McdLink = oneLinks[0];
            const parentLink: McdLink = manyLinks[0];

            const childTable = tables.get(childLink.entityId)!;
            const parentEntity = diagram.entities.find((e) => e.id === parentLink.entityId)!;
            const parentTable = tables.get(parentLink.entityId)!;
            const parentPk = getPrimaryKey(parentEntity);
            const parentPkPhysical = resolvePhysicalName(parentPk.name, parentPk.alias);
            const parentPkType = formatAttributeSqlType(parentPk);

            const fkColName = resolvePhysicalName(parentPkPhysical, assoc.alias);
            const isRequired = childLink.cardinality === "1,1";
            const isRelative = Boolean(childLink.isRelativeId && isRequired);

            childTable.columns.push({
                key: `fk_${assoc.id}_${parentTable.id}`,
                name: fkColName,
                type: parentPkType,
                isPrimaryKey: isRelative,
                isForeignKey: true,
                isNullable: !isRequired,
                isUnsigned: parentPk.isUnsigned,
                references: {
                    targetTableId: parentTable.id,
                    table: parentTable.name,
                    column: parentPkPhysical,
                },
            });

            for (const attr of assoc.attributes) {
                childTable.columns.push({
                    key: attr.id,
                    name: resolvePhysicalName(attr.name, attr.alias),
                    type: formatAttributeSqlType(attr),
                    isPrimaryKey: false,
                    isForeignKey: false,
                    isNullable: attr.isNullable,
                    isUnique: attr.isUnique,
                    isUnsigned: attr.isUnsigned,
                    defaultValue: attr.defaultValue,
                    checkExpression: attr.checkExpression,
                });
            }
            continue;
        }

        // Cas B : Relation 1-1 -> Migration directe de la FK avec UNIQUE
        if (validLinks.length === 2 && oneLinks.length === 2) {
            const targetLink = validLinks.find((l) => l.cardinality === "1,1") ?? validLinks[0];
            const sourceLink = validLinks.find((l) => l.id !== targetLink.id)!;

            const targetTable = tables.get(targetLink.entityId)!;
            const sourceEntity = diagram.entities.find((e) => e.id === sourceLink.entityId)!;
            const sourceTable = tables.get(sourceLink.entityId)!;
            const sourcePk = getPrimaryKey(sourceEntity);
            const sourcePkPhysical = resolvePhysicalName(sourcePk.name, sourcePk.alias);
            const sourcePkType = formatAttributeSqlType(sourcePk);

            const fkColName = resolvePhysicalName(sourcePkPhysical, assoc.alias);

            targetTable.columns.push({
                key: `fk_${assoc.id}_${sourceTable.id}`,
                name: fkColName,
                type: sourcePkType,
                isPrimaryKey: false,
                isForeignKey: true,
                isNullable: targetLink.cardinality === "0,1",
                isUnique: true,
                isUnsigned: sourcePk.isUnsigned,
                references: {
                    targetTableId: sourceTable.id,
                    table: sourceTable.name,
                    column: sourcePkPhysical,
                },
            });

            for (const attr of assoc.attributes) {
                targetTable.columns.push({
                    key: attr.id,
                    name: resolvePhysicalName(attr.name, attr.alias),
                    type: formatAttributeSqlType(attr),
                    isPrimaryKey: false,
                    isForeignKey: false,
                    isNullable: attr.isNullable,
                    isUnique: attr.isUnique,
                    isUnsigned: attr.isUnsigned,
                    defaultValue: attr.defaultValue,
                    checkExpression: attr.checkExpression,
                });
            }
            continue;
        }

        // Cas C : Relation N-N aplatie dans le MLD
        if (
            validLinks.length === 2 &&
            assocOverride?.collapseJoinIntoEntityId &&
            validLinks.some((l) => l.entityId === assocOverride.collapseJoinIntoEntityId)
        ) {
            const targetId = assocOverride.collapseJoinIntoEntityId;
            const sourceLink = validLinks.find((l) => l.entityId !== targetId)!;

            const targetTable = tables.get(targetId)!;
            const sourceEntity = diagram.entities.find((e) => e.id === sourceLink.entityId)!;
            const sourceTable = tables.get(sourceLink.entityId)!;
            const sourcePk = getPrimaryKey(sourceEntity);
            const sourcePkPhysical = resolvePhysicalName(sourcePk.name, sourcePk.alias);
            const sourcePkType = formatAttributeSqlType(sourcePk);

            targetTable.columns.push({
                key: `fk_${assoc.id}_${sourceTable.id}`,
                name: resolvePhysicalName(sourcePkPhysical, assoc.alias),
                type: sourcePkType,
                isPrimaryKey: false,
                isForeignKey: true,
                isNullable: true,
                isUnsigned: sourcePk.isUnsigned,
                references: {
                    targetTableId: sourceTable.id,
                    table: sourceTable.name,
                    column: sourcePkPhysical,
                },
            });

            for (const attr of assoc.attributes) {
                targetTable.columns.push({
                    key: attr.id,
                    name: resolvePhysicalName(attr.name, attr.alias),
                    type: formatAttributeSqlType(attr),
                    isPrimaryKey: false,
                    isForeignKey: false,
                    isNullable: attr.isNullable,
                    isUnique: attr.isUnique,
                    isUnsigned: attr.isUnsigned,
                    defaultValue: attr.defaultValue,
                    checkExpression: attr.checkExpression,
                });
            }
            continue;
        }

        // Table de jointure classique
        const defaultJoinName = resolvePhysicalName(assoc.name, assoc.alias);
        const finalJoinName = assocOverride?.customName?.trim()
            ? toSnakeCase(assocOverride.customName)
            : defaultJoinName;

        const joinColumns: MldColumn[] = [];
        for (const link of validLinks) {
            const ent = diagram.entities.find((e) => e.id === link.entityId)!;
            const entTable = tables.get(link.entityId)!;
            const pk = getPrimaryKey(ent);
            const pkPhysical = resolvePhysicalName(pk.name, pk.alias);

            joinColumns.push({
                key: `jfk_${link.id}`,
                name: pkPhysical,
                type: formatAttributeSqlType(pk),
                isPrimaryKey: true,
                isForeignKey: true,
                isNullable: false,
                isUnsigned: pk.isUnsigned,
                references: {
                    targetTableId: entTable.id,
                    table: entTable.name,
                    column: pkPhysical,
                },
            });
        }

        for (const attr of assoc.attributes) {
            joinColumns.push({
                key: attr.id,
                name: resolvePhysicalName(attr.name, attr.alias),
                type: formatAttributeSqlType(attr),
                isPrimaryKey: attr.isPrimaryKey,
                isForeignKey: false,
                isNullable: attr.isNullable,
                isUnique: attr.isUnique,
                isUnsigned: attr.isUnsigned,
                defaultValue: attr.defaultValue,
                checkExpression: attr.checkExpression,
            });
        }

        const pos = positions[assoc.id] ?? { x: assoc.x, y: assoc.y };

        joinTables.push({
            id: assoc.id,
            name: finalJoinName,
            sourceName: assoc.name,
            kind: "join",
            x: pos.x,
            y: pos.y,
            columns: joinColumns,
        });
    }

    // 4. Surcharges MLD
    const allTables = [...tables.values(), ...joinTables];
    for (const table of allTables) {
        const ov = overrides[table.id];
        if (!ov) continue;

        if (ov.columnOverrides) {
            table.columns = table.columns
                .filter((col) => !ov.columnOverrides?.[col.key]?.hidden)
                .map((col) => {
                    const colOv = ov.columnOverrides?.[col.key];
                    if (!colOv) return col;
                    return {
                        ...col,
                        name: colOv.name?.trim() ? toSnakeCase(colOv.name) : col.name,
                        type: colOv.type ?? col.type,
                        isNullable: colOv.isNullable ?? col.isNullable,
                        isUnique: colOv.isUnique ?? col.isUnique,
                        isUnsigned: colOv.isUnsigned ?? col.isUnsigned,
                        autoIncrement: colOv.autoIncrement ?? col.autoIncrement,
                        defaultValue: colOv.defaultValue ?? col.defaultValue,
                        checkExpression: colOv.checkExpression ?? col.checkExpression,
                    };
                });
        }

        if (ov.extraColumns?.length) {
            table.columns.push(...ov.extraColumns);
        }
    }

    return allTables;
}

export function generateSqlFromMcd(
    diagram: McdDiagram,
    dialect: SqlDialect = "mysql",
    positions: Record<string, { x: number; y: number }> = {}
): string {
    const mldTables = compileMcdToMld(diagram, positions);

    if (mldTables.length === 0) {
        return "-- Ajoutez des entités et associations sur le canvas pour générer le script SQL.";
    }

    const cartouche = diagram.mldCartouche;
    const lines: string[] = [
        `-- ============================================================================`,
        `-- Projet  : ${cartouche?.title?.trim() || "Modèle Logique de Données"}`,
        ...(cartouche?.author?.trim() ? [`-- Auteur  : ${cartouche.author.trim()}`] : []),
        ...(cartouche?.version?.trim() ? [`-- Version : ${cartouche.version.trim()}`] : []),
        `-- SGBD    : ${dialect.toUpperCase()}`,
        `-- Date    : ${new Date().toLocaleString("fr-FR")}`,
        ...(cartouche?.description?.trim() ? [`-- Notes   : ${cartouche.description.trim().replace(/\n/g, "\n--           ")}`] : []),
        `-- ============================================================================`,
        "",
    ];

    const q = (id: string) => (dialect === "mysql" ? `\`${id}\`` : `"${id}"`);

    for (const table of mldTables) {
        lines.push(`CREATE TABLE ${q(table.name)} (`);
        const defs: string[] = [];
        const pkCols = table.columns.filter((c) => c.isPrimaryKey).map((c) => q(c.name));

        for (const col of table.columns) {
            let colType = col.type;
            const baseUpper = colType.split("(")[0].trim().toUpperCase();

            // Gestion SERIAL / BIGSERIAL sur PostgreSQL
            if (dialect === "postgresql" && col.autoIncrement) {
                colType = baseUpper === "BIGINT" ? "BIGSERIAL" : baseUpper === "SMALLINT" ? "SMALLSERIAL" : "SERIAL";
            }

            // Gestion UNSIGNED
            if (col.isUnsigned && isNumericSqlType(baseUpper)) {
                if (dialect === "mysql") {
                    colType = `${colType} UNSIGNED`;
                }
            }

            const parts = [`    ${q(col.name)} ${colType}`];

            if (!col.isNullable) parts.push("NOT NULL");
            if (col.autoIncrement && dialect === "mysql") parts.push("AUTO_INCREMENT");
            if (col.isUnique && !col.isPrimaryKey) parts.push("UNIQUE");

            if (col.defaultValue && col.defaultValue.trim() !== "" && !col.autoIncrement) {
                parts.push(`DEFAULT ${formatDefaultLiteral(col.defaultValue)}`);
            }

            // Contrainte CHECK sur UNSIGNED pour PostgreSQL + expression CHECK personnalisée
            const checks: string[] = [];
            if (dialect === "postgresql" && col.isUnsigned && isNumericSqlType(baseUpper)) {
                checks.push(`${q(col.name)} >= 0`);
            }
            if (col.checkExpression && col.checkExpression.trim() !== "") {
                checks.push(col.checkExpression.trim());
            }
            if (checks.length > 0) {
                parts.push(`CHECK (${checks.join(" AND ")})`);
            }

            defs.push(parts.join(" "));
        }

        // Contraintes CIF d'unicité ciblant cette table
        const tableCifs = (diagram.cifs ?? []).filter((c) => c.entityIds.includes(table.id));
        for (const cif of tableCifs) {
            if (cif.kind === "CIF_UNICITE") {
                const targetCols = (cif.attributeIds ?? [])
                    .map((attrId) => table.columns.find((c) => c.key === attrId)?.name)
                    .filter((n): n is string => Boolean(n));

                if (targetCols.length > 0) {
                    const constraintName = toSnakeCase(cif.name || `uq_${table.name}_${targetCols.join("_")}`);
                    defs.push(`    CONSTRAINT ${q(constraintName)} UNIQUE (${targetCols.map(q).join(", ")})`);
                }
            }
        }

        if (pkCols.length > 0) {
            defs.push(`    PRIMARY KEY (${pkCols.join(", ")})`);
        }

        for (const col of table.columns) {
            if (col.isForeignKey && col.references) {
                defs.push(
                    `    CONSTRAINT ${q(`fk_${table.name}_${col.name}`)} FOREIGN KEY (${q(col.name)}) REFERENCES ${q(col.references.table)} (${q(col.references.column)}) ON DELETE CASCADE`
                );
            }
        }

        lines.push(defs.join(",\n"));
        lines.push(dialect === "mysql" ? ") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;\n" : ");\n");
    }

    // Documentation SQL des contraintes CIF inter-relation et sur spécialisation
    const complexCifs = (diagram.cifs ?? []).filter(
        (c) => c.kind === "CIF_INTER_RELATION" || c.kind === "CIF_SPECIALISATION"
    );
    if (complexCifs.length > 0) {
        lines.push("-- ----------------------------------------------------------------------------");
        lines.push("-- Règles d'intégrité fonctionnelle (CIF) à appliquer via Trigger / Application");
        lines.push("-- ----------------------------------------------------------------------------");
        for (const cif of complexCifs) {
            const label = cif.kind === "CIF_INTER_RELATION" ? "CIF Inter-relation" : "CIF Spécialisation";
            const entNames = cif.entityIds
                .map((id) => diagram.entities.find((e) => e.id === id)?.name)
                .filter(Boolean)
                .join(", ");
            const assocNames = cif.associationIds
                .map((id) => diagram.associations.find((a) => a.id === id)?.name)
                .filter(Boolean)
                .join(", ");
            lines.push(
                `-- [${label}] ${cif.name || cif.id} | Entités: ${entNames || "Aucune"} | Associations: ${assocNames || "Aucune"}`
            );
            if (cif.description?.trim()) {
                lines.push(`--   Détail : ${cif.description.trim()}`);
            }
        }
        lines.push("");
    }

    // Commentaires déposés sur le diagramme
    if ((diagram.comments ?? []).length > 0) {
        lines.push("-- ----------------------------------------------------------------------------");
        lines.push("-- Notes & Commentaires du modèle");
        lines.push("-- ----------------------------------------------------------------------------");
        for (const note of diagram.comments!) {
            lines.push(`-- [${note.view.toUpperCase()}] ${note.title || "Note"} : ${note.content.replace(/\n/g, " ")}`);
        }
        lines.push("");
    }

    return lines.join("\n");
}