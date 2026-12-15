import type {
    McdDiagram,
    McdEntity,
    McdAssociation,
    McdLink,
    McdAttribute,
    McdInheritance,
    Cardinality,
} from "@/types/mcd.ts";
import { parseWinDesignXml, WD_OPERATOR_TO_CONSTRAINT, type McdSchema, type WinDesignDataType } from "../generator/xmlGenerator.ts";
import { studioToast } from "@/components/ui/ToastManager";

const uid = () => Math.random().toString(36).slice(2, 9);

function mapWinDesignTypeToEditor(type: WinDesignDataType, length?: number, precision?: number): string {
    switch (type) {
        case "INT":
            return "INT";
        case "DECIMAL":
            return `DECIMAL(${length ?? 10},${precision ?? 2})`;
        case "DATE":
            return "DATETIME";
        case "BOOLEAN":
            return "BOOLEAN";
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

function convertMcdSchemaToDiagram(schema: McdSchema): McdDiagram {
    const nameToEntity = new Map<string, McdEntity>();

    const entities: McdEntity[] = schema.entities.map((ent, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);

        const attributes: McdAttribute[] = ent.attributes.map((attr) => ({
            id: `attr_${uid()}`,
            name: attr.name,
            alias: "",
            type: mapWinDesignTypeToEditor(attr.type, attr.length, attr.precision),
            length: attr.length,
            precision: attr.type === "DECIMAL" ? (attr.precision ?? 2) : attr.precision,
            scale: attr.type === "DECIMAL" ? (attr.precision ?? 2) : undefined,
            isPrimaryKey: Boolean(attr.isPrimaryKey),
            isNullable: !attr.isRequired && !attr.isPrimaryKey,
            isAutoIncrement: Boolean(attr.isPrimaryKey && attr.type === "INT"),
        }));

        const created: McdEntity = {
            id: `ent_${uid()}`,
            name: ent.name,
            alias: "",
            x: 90 + col * 450,
            y: 120 + row * 240,
            attributes,
        };

        nameToEntity.set(ent.name, created);
        return created;
    });

    const associations: McdAssociation[] = schema.relations.map((rel, idx) => {
        const e1 = nameToEntity.get(rel.links[0].entityName);
        const e2 = nameToEntity.get(rel.links[1].entityName);

        const x = e1 && e2 ? Math.round((e1.x + e2.x) / 2 + 40) : 335;
        const y = e1 && e2 ? Math.round((e1.y + e2.y) / 2 + 35) : 155 + idx * 120;

        const links: McdLink[] = [];
        if (e1) {
            links.push({
                id: `link_${uid()}`,
                entityId: e1.id,
                cardinality: mapWinDesignCardToEditor(rel.links[0].cardinality),
                isRelativeId: false,
            });
        }
        if (e2) {
            links.push({
                id: `link_${uid()}`,
                entityId: e2.id,
                cardinality: mapWinDesignCardToEditor(rel.links[1].cardinality),
                isRelativeId: false,
            });
        }

        return {
            id: `assoc_${uid()}`,
            name: rel.name,
            alias: "",
            x,
            y,
            attributes: [],
            links,
        };
    });

    const inheritances: McdInheritance[] = [];
    for (const inh of schema.inheritances ?? []) {
        const parent = nameToEntity.get(inh.parent);
        const children = inh.children
            .map((name) => nameToEntity.get(name))
            .filter((e): e is McdEntity => Boolean(e));
        if (!parent || children.length === 0) continue;

        const avgX = children.reduce((sum, c) => sum + c.x, 0) / children.length;
        const avgY = children.reduce((sum, c) => sum + c.y, 0) / children.length;

        inheritances.push({
            id: `inh_${uid()}`,
            parentId: parent.id,
            childIds: children.map((c) => c.id),
            constraint: WD_OPERATOR_TO_CONSTRAINT[inh.operator ?? 1] ?? "NONE",
            strategy: "JOINED",
            x: Math.round((parent.x + avgX) / 2 + 60),
            y: Math.round((parent.y + avgY) / 2 + 60),
        });
    }

    return {
        entities,
        associations,
        inheritances,
        cifs: [],
        comments: [],
        mldCartouche: {
            visible: true,
            title: schema.modelName || "Schéma Importé",
            author: "",
            version: "1.0",
            description: "",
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