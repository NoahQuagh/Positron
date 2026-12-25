import type {
    McdDiagram,
    McdEntity,
    McdAssociation,
    McdInheritance,
    McdCifConstraint,
    McdLink,
    McdAttribute,
    Cardinality,
} from "@/types/mcd.ts";
import { normalizeCif } from "../constants/cifMeta.ts";
import { parseWinDesignXml, type McdSchema, type WinDesignDataType } from "../generator/xmlGenerator.ts";
import { studioToast } from "@/components/ui/ToastManager";

const uid = () => Math.random().toString(36).slice(2, 9);

function mapWinDesignTypeToEditor(type: WinDesignDataType, length?: number, precision?: number): string {
    switch (type) {
        case "INT":
            return "INT";
        case "BIGINT":
            return "BIGINT";
        case "SMALLINT":
            return "SMALLINT";
        case "FLOAT":
            return `FLOAT(${length ?? 10},${precision ?? 2})`;
        case "DECIMAL":
            return `DECIMAL(${length ?? 10},${precision ?? 2})`;
        case "DATE":
            return "DATE";
        case "DATETIME":
            return "DATETIME";
        case "TIMESTAMP":
            return "TIMESTAMP";
        case "BOOLEAN":
            return "BOOLEAN";
        case "TEXT":
            return "TEXT";
        case "CHAR":
            return `CHAR(${length ?? 50})`;
        case "VARCHAR":
        default:
            return `VARCHAR(${length ?? 255})`;
    }
}

function mapWinDesignCardToEditor(card: string): Cardinality {
    const normalized = card.replace("..", ",").trim();
    if (normalized === "0,1" || normalized === "1,1" || normalized === "0,n" || normalized === "1,n") {
        return normalized;
    }
    return "0,n";
}

function convertXmlAttrToEditor(attr: {
    name: string;
    alias?: string;
    type: WinDesignDataType;
    length?: number;
    precision?: number;
    isPrimaryKey?: boolean;
    isRequired?: boolean;
    defaultValue?: string;
}): McdAttribute {
    const isDecimalLike = attr.type === "DECIMAL" || attr.type === "FLOAT";
    const isLengthLike = attr.type === "VARCHAR" || attr.type === "CHAR";
    return {
        id: `attr_${uid()}`,
        name: attr.name,
        alias: attr.alias ?? "",
        type: mapWinDesignTypeToEditor(attr.type, attr.length, attr.precision),
        length: isLengthLike ? attr.length : undefined,
        precision: isDecimalLike ? (attr.length ?? 10) : undefined,
        scale: isDecimalLike ? (attr.precision ?? 2) : undefined,
        isPrimaryKey: Boolean(attr.isPrimaryKey),
        isNullable: !attr.isRequired && !attr.isPrimaryKey,
        isAutoIncrement: Boolean(attr.isPrimaryKey && (attr.type === "INT" || attr.type === "BIGINT" || attr.type === "SMALLINT")),
        defaultValue: attr.defaultValue ?? "",
    };
}

export function convertMcdSchemaToDiagram(schema: McdSchema): McdDiagram {
    const nameToEntity = new Map<string, McdEntity>();
    const nameToAssoc = new Map<string, McdAssociation>();

    const entities: McdEntity[] = schema.entities.map((ent, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);

        const created: McdEntity = {
            id: `ent_${uid()}`,
            name: ent.name,
            alias: ent.alias ?? "",
            x: ent.x ?? 90 + col * 450,
            y: ent.y ?? 120 + row * 240,
            attributes: ent.attributes.map(convertXmlAttrToEditor),
        };

        nameToEntity.set(ent.name, created);
        return created;
    });

    const associations: McdAssociation[] = schema.relations.map((rel, idx) => {
        const links: McdLink[] = rel.links
            .map((l) => {
                const target = nameToEntity.get(l.entityName);
                if (!target) return null;
                return {
                    id: `link_${uid()}`,
                    entityId: target.id,
                    cardinality: mapWinDesignCardToEditor(l.cardinality),
                    isRelativeId: Boolean(l.isRelativeId),
                };
            })
            .filter((l): l is NonNullable<typeof l> => Boolean(l));

        const linkedEntities = links.map((l) => nameToEntity.get(entities.find((e) => e.id === l.entityId)?.name ?? "")).filter(Boolean) as McdEntity[];
        const x =
            rel.x ??
            (linkedEntities.length > 0
                ? Math.round(linkedEntities.reduce((s, e) => s + e.x, 0) / linkedEntities.length + 40)
                : 335);
        const y =
            rel.y ??
            (linkedEntities.length > 0
                ? Math.round(linkedEntities.reduce((s, e) => s + e.y, 0) / linkedEntities.length + 35)
                : 155 + idx * 120);

        const created: McdAssociation = {
            id: `assoc_${uid()}`,
            name: rel.name,
            alias: rel.alias ?? "",
            x,
            y,
            attributes: (rel.attributes ?? []).map(convertXmlAttrToEditor),
            links,
        };
        nameToAssoc.set(rel.name, created);
        return created;
    });

    const inheritances: McdInheritance[] = (schema.inheritances ?? [])
        .map((inh) => {
            const parent = nameToEntity.get(inh.parentName);
            if (!parent) return null;
            const childIds = inh.childNames
                .map((cn) => nameToEntity.get(cn)?.id)
                .filter((id): id is string => Boolean(id));
            return {
                id: `inh_${uid()}`,
                parentId: parent.id,
                childIds,
                constraint: inh.constraint,
                strategy: inh.strategy,
                x: inh.x ?? parent.x + 80,
                y: inh.y ?? parent.y + 150,
            };
        })
        .filter((i): i is NonNullable<typeof i> => Boolean(i));

    const cifs: McdCifConstraint[] = (schema.cifs ?? []).map((c, idx) => {
        const entityIds = c.entityNames
            .map((en) => nameToEntity.get(en)?.id)
            .filter((id): id is string => Boolean(id));
        const associationIds = c.associationNames.map((an) => (an ? nameToAssoc.get(an)?.id ?? "" : ""));
        const targetEntityId = c.targetEntityName ? nameToEntity.get(c.targetEntityName)?.id : undefined;

        const linkedAssocs = associationIds
            .map((aid) => associations.find((a) => a.id === aid))
            .filter((a): a is McdAssociation => Boolean(a));
        const x =
            c.x ??
            (linkedAssocs.length > 0
                ? Math.round(linkedAssocs.reduce((s, a) => s + a.x, 0) / linkedAssocs.length + 60)
                : 260 + idx * 50);
        const y =
            c.y ??
            (linkedAssocs.length > 0
                ? Math.round(linkedAssocs.reduce((s, a) => s + a.y, 0) / linkedAssocs.length - 80)
                : 240);

        return normalizeCif({
            id: `cif_${uid()}`,
            name: c.name,
            kind: c.kind,
            operator: c.operator,
            description: c.description,
            entityIds,
            associationIds,
            targetEntityId,
            x,
            y,
        });
    });

    return {
        entities,
        associations,
        inheritances,
        cifs,
        comments: [],
        mldCartouche: {
            visible: true,
            title: schema.modelName || "Schéma Importé",
            author: schema.author || "",
            version: "1.0",
            description: schema.description || "",
            x: 40,
            y: 420,
        },
        mldOverrides: {},
    };
}

export function triggerWinDesignXmlImport(onLoaded: (diagram: McdDiagram) => void): void {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".xml,text/xml,application/xml";

    input.onchange = (e: Event) => {
        const file = (e.target as HTMLInputElement).files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            try {
                const xmlText = event.target?.result as string;
                const schema = parseWinDesignXml(xmlText);
                const diagram = convertMcdSchemaToDiagram(schema);
                onLoaded(diagram);
            } catch (err) {
                console.error("Erreur lors de l'import XML WinDesign :", err);
                studioToast.error("Import XML impossible", "Fichier XML WinDesign invalide ou corrompu.");
            }
        };

        reader.readAsText(file, "ISO-8859-1");
    };

    input.click();
}
