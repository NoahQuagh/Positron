import type {
    McdDiagram,
    McdEntity,
    McdAttribute,
    McdLink,
    MldTable,
    MldColumn,
} from "../../types/mcd";

export type SqlDialect = "mysql" | "postgresql";

export const toSnakeCase = (str: string): string =>
    str
        .trim()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-zA-Z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "")
        .toLowerCase() || "unnamed";

/** Ajoute l'alias en préfixe : alias_nom (ex: alias="cli", name="nom" -> "cli_nom") */
export const resolvePhysicalName = (name: string, alias?: string): string => {
    const base = toSnakeCase(name);
    const cleanAlias = alias?.trim() ? toSnakeCase(alias) : "";
    return cleanAlias ? `${cleanAlias}_${base}` : base;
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
            return {
                key: attr.id,
                name: colName,
                type: attr.type,
                isPrimaryKey: attr.isPrimaryKey,
                isForeignKey: false,
                isNullable: attr.isPrimaryKey ? false : attr.isNullable,
                isUnique: attr.isUnique,
                autoIncrement: attr.isPrimaryKey && (attr.type === "INT" || attr.type === "BIGINT"),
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
                            type: attr.type,
                            isPrimaryKey: false,
                            isForeignKey: false,
                            isNullable: true,
                            isUnique: attr.isUnique,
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
                    type: parentPk.type,
                    isPrimaryKey: true,
                    isForeignKey: true,
                    isNullable: false,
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

        // Cas A : Relation 1-N -> Migration directe de la FK (pas de table intermédiaire)
        if (validLinks.length === 2 && oneLinks.length === 1 && manyLinks.length === 1) {
            const childLink: McdLink = oneLinks[0];
            const parentLink: McdLink = manyLinks[0];

            const childTable = tables.get(childLink.entityId)!;
            const parentEntity = diagram.entities.find((e) => e.id === parentLink.entityId)!;
            const parentTable = tables.get(parentLink.entityId)!;
            const parentPk = getPrimaryKey(parentEntity);
            const parentPkPhysical = resolvePhysicalName(parentPk.name, parentPk.alias);

            // Préfixe alias_pk si alias renseigné sur l'association, sinon simplement parentPkPhysical (ex: id_client)
            const fkColName = resolvePhysicalName(parentPkPhysical, assoc.alias);
            const isRequired = childLink.cardinality === "1,1";
            const isRelative = Boolean(childLink.isRelativeId && isRequired);

            childTable.columns.push({
                key: `fk_${assoc.id}_${parentTable.id}`,
                name: fkColName,
                type: parentPk.type,
                isPrimaryKey: isRelative,
                isForeignKey: true,
                isNullable: !isRequired,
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
                    type: attr.type,
                    isPrimaryKey: false,
                    isForeignKey: false,
                    isNullable: attr.isNullable,
                    isUnique: attr.isUnique,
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

            const fkColName = resolvePhysicalName(sourcePkPhysical, assoc.alias);

            targetTable.columns.push({
                key: `fk_${assoc.id}_${sourceTable.id}`,
                name: fkColName,
                type: sourcePk.type,
                isPrimaryKey: false,
                isForeignKey: true,
                isNullable: targetLink.cardinality === "0,1",
                isUnique: true,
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
                    type: attr.type,
                    isPrimaryKey: false,
                    isForeignKey: false,
                    isNullable: attr.isNullable,
                    isUnique: attr.isUnique,
                });
            }
            continue;
        }

        // Cas C : Relation N-N -> Par défaut table de jointure, SAUF si l'utilisateur a choisi de l'aplatir dans le MLD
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

            targetTable.columns.push({
                key: `fk_${assoc.id}_${sourceTable.id}`,
                name: resolvePhysicalName(sourcePkPhysical, assoc.alias),
                type: sourcePk.type,
                isPrimaryKey: false,
                isForeignKey: true,
                isNullable: true,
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
                    type: attr.type,
                    isPrimaryKey: false,
                    isForeignKey: false,
                    isNullable: attr.isNullable,
                    isUnique: attr.isUnique,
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
                type: pk.type,
                isPrimaryKey: true,
                isForeignKey: true,
                isNullable: false,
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
                type: attr.type,
                isPrimaryKey: attr.isPrimaryKey,
                isForeignKey: false,
                isNullable: attr.isNullable,
                isUnique: attr.isUnique,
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

    // 4. Appliquer les surcharges de colonnes MLD (renommage, masquage, colonnes extra)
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

    const lines: string[] = [
        `-- Script SQL généré par Positron Studio (${dialect.toUpperCase()})`,
        `-- Date : ${new Date().toLocaleString("fr-FR")}`,
        "",
    ];

    const q = (id: string) => (dialect === "mysql" ? `\`${id}\`` : `"${id}"`);

    for (const table of mldTables) {
        lines.push(`CREATE TABLE ${q(table.name)} (`);
        const defs: string[] = [];
        const pkCols = table.columns.filter((c) => c.isPrimaryKey).map((c) => q(c.name));

        for (const col of table.columns) {
            let colType = col.type;
            if (dialect === "postgresql" && col.autoIncrement) {
                colType = col.type === "BIGINT" ? "BIGSERIAL" : "SERIAL";
            }

            const parts = [`    ${q(col.name)} ${colType}`];
            if (!col.isNullable) parts.push("NOT NULL");
            if (col.autoIncrement && dialect === "mysql") parts.push("AUTO_INCREMENT");
            if (col.isUnique) parts.push("UNIQUE");

            defs.push(parts.join(" "));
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

    return lines.join("\n");
}