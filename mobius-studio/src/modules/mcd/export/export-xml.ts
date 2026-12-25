import type { McdDiagram } from "../../../types/mcd.ts";
import { normalizeCif } from "../constants/cifMeta.ts";
import {
    generateWinDesignXml,
    type McdAttribute as XmlAttribute,
    type McdSchema,
    type McdXmlCif,
    type McdXmlInheritance,
    type WinDesignDataType,
} from "../generator/xmlGenerator.ts";

function mapSqlTypeToWinDesign(rawType: string): WinDesignDataType {
    const t = (rawType || "").split("(")[0].trim().toUpperCase();
    if (t === "BIGINT") return "BIGINT";
    if (t === "SMALLINT") return "SMALLINT";
    if (t.includes("INT")) return "INT";
    if (t === "FLOAT") return "FLOAT";
    if (t.includes("DEC") || t.includes("DOUBLE") || t.includes("NUM")) return "DECIMAL";
    if (t === "TIMESTAMP") return "TIMESTAMP";
    if (t === "DATETIME") return "DATETIME";
    if (t.includes("DATE") || t.includes("TIME")) return "DATE";
    if (t.includes("BOOL")) return "BOOLEAN";
    if (t === "TEXT") return "TEXT";
    if (t === "CHAR") return "CHAR";
    return "VARCHAR";
}

function mapCardinalityToWinDesign(card: string): "0..1" | "1..1" | "0..n" | "1..n" {
    const normalized = (card || "0,n").replace(",", "..").trim();
    if (normalized === "0..1" || normalized === "1..1" || normalized === "0..n" || normalized === "1..n") {
        return normalized;
    }
    return "0..n";
}

function mapAttrToXml(attr: {
    name: string;
    alias?: string;
    type: string;
    length?: number;
    precision?: number;
    scale?: number;
    isPrimaryKey?: boolean;
    isNullable?: boolean;
    defaultValue?: string;
}): XmlAttribute {
    const wdType = mapSqlTypeToWinDesign(attr.type);
    const lenMatch = attr.type.match(/\((\d+)/);
    const scaleMatch = attr.type.match(/,\s*(\d+)\)/);

    const length =
        attr.length ??
        attr.precision ??
        (lenMatch ? Number(lenMatch[1]) : undefined);
    const precision =
        attr.scale ??
        (scaleMatch ? Number(scaleMatch[1]) : undefined);

    return {
        name: attr.name,
        alias: attr.alias,
        type: wdType,
        length,
        precision,
        isPrimaryKey: Boolean(attr.isPrimaryKey),
        isRequired: Boolean(!attr.isNullable || attr.isPrimaryKey),
        defaultValue: attr.defaultValue,
    };
}

export function convertDiagramToWinDesignSchema(diagram: McdDiagram): McdSchema {
    const entityById = new Map(diagram.entities.map((e) => [e.id, e]));
    const assocById = new Map(diagram.associations.map((a) => [a.id, a]));

    const entities = diagram.entities.map((ent) => ({
        name: ent.name,
        alias: ent.alias,
        x: ent.x,
        y: ent.y,
        attributes: ent.attributes.map(mapAttrToXml),
    }));

    const relations = diagram.associations
        .map((assoc) => ({
            name: assoc.name || "Associer",
            alias: assoc.alias,
            x: assoc.x,
            y: assoc.y,
            attributes: assoc.attributes.map(mapAttrToXml),
            links: assoc.links
                .map((l) => {
                    const target = entityById.get(l.entityId);
                    if (!target) return null;
                    return {
                        entityName: target.name,
                        cardinality: mapCardinalityToWinDesign(l.cardinality),
                        isRelativeId: Boolean(l.isRelativeId),
                    };
                })
                .filter((l): l is NonNullable<typeof l> => Boolean(l)),
        }))
        .filter((r) => r.links.length >= 2);

    const inheritances: McdXmlInheritance[] = (diagram.inheritances ?? [])
        .map((inh) => {
            const parent = entityById.get(inh.parentId);
            if (!parent) return null;
            return {
                parentName: parent.name,
                childNames: inh.childIds
                    .map((cid) => entityById.get(cid)?.name)
                    .filter((n): n is string => Boolean(n)),
                constraint: inh.constraint,
                strategy: inh.strategy,
                x: inh.x,
                y: inh.y,
            };
        })
        .filter((i): i is NonNullable<typeof i> => Boolean(i));

    const cifs: McdXmlCif[] = (diagram.cifs ?? []).map((raw) => {
        const c = normalizeCif(raw);
        return {
            name: c.name,
            kind: c.kind,
            operator: c.operator,
            entityNames: c.entityIds
                .map((eid) => entityById.get(eid)?.name)
                .filter((n): n is string => Boolean(n)),
            targetEntityName: c.targetEntityId ? entityById.get(c.targetEntityId)?.name : undefined,
            associationNames: c.associationIds.map((aid) => (aid ? assocById.get(aid)?.name ?? "" : "")),
            description: c.description,
            x: c.x,
            y: c.y,
        };
    });

    return {
        modelName: diagram.mldCartouche?.title?.trim() || "MCD1",
        diagramName: "Diagramme1",
        author: diagram.mldCartouche?.author?.trim() || undefined,
        description: diagram.mldCartouche?.description?.trim() || undefined,
        entities,
        relations,
        inheritances,
        cifs,
    };
}

export function downloadWinDesignXml(diagram: McdDiagram, filename = "diagramme_windesign.xml"): void {
    const schema = convertDiagramToWinDesignSchema(diagram);
    const xmlContent = generateWinDesignXml(schema);

    const bytes = new Uint8Array(xmlContent.length);
    for (let i = 0; i < xmlContent.length; i++) {
        bytes[i] = xmlContent.charCodeAt(i) & 0xff;
    }

    const blob = new Blob([bytes], { type: "application/xml;charset=iso-8859-1" });
    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}
