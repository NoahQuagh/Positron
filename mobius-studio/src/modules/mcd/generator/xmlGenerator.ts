import type { CifKind, InheritanceConstraint, InheritanceStrategy, InterAssociationOperator } from "../../../types/mcd.ts";

export type WinDesignDataType =
    | "VARCHAR"
    | "CHAR"
    | "TEXT"
    | "INT"
    | "BIGINT"
    | "SMALLINT"
    | "DECIMAL"
    | "FLOAT"
    | "BOOLEAN"
    | "DATE"
    | "DATETIME"
    | "TIMESTAMP";

export interface McdAttribute {
    name: string;
    alias?: string;
    type: WinDesignDataType;
    length?: number;
    precision?: number;
    isPrimaryKey?: boolean;
    isRequired?: boolean;
    defaultValue?: string;
}

export interface McdEntity {
    name: string;
    alias?: string;
    x?: number;
    y?: number;
    attributes: McdAttribute[];
}

export interface McdRelationLink {
    entityName: string;
    cardinality: "0..1" | "1..1" | "0..n" | "1..n";
    isRelativeId?: boolean;
}

export interface McdRelation {
    name: string;
    alias?: string;
    x?: number;
    y?: number;
    attributes?: McdAttribute[];
    links: McdRelationLink[];
    constraintText?: string;
}

export interface McdXmlInheritance {
    name?: string;
    parentName: string;
    childNames: string[];
    constraint: InheritanceConstraint;
    strategy: InheritanceStrategy;
    x?: number;
    y?: number;
}

export interface McdXmlCif {
    name: string;
    kind: CifKind;
    operator?: InterAssociationOperator;
    entityNames: string[];
    targetEntityName?: string;
    associationNames: string[];
    description?: string;
    x?: number;
    y?: number;
}

export interface McdSchema {
    modelName: string;
    diagramName: string;
    author?: string;
    description?: string;
    entities: McdEntity[];
    relations: McdRelation[];
    inheritances?: McdXmlInheritance[];
    cifs?: McdXmlCif[];
}

const TYPE_MAP: Record<WinDesignDataType, { code: number; defaultLen: number; defaultPrec: number }> = {
    VARCHAR: { code: 0, defaultLen: 255, defaultPrec: 0 },
    CHAR: { code: 3, defaultLen: 50, defaultPrec: 0 },
    TEXT: { code: 2, defaultLen: 8192, defaultPrec: 0 },
    INT: { code: 5, defaultLen: 4, defaultPrec: 0 },
    SMALLINT: { code: 5, defaultLen: 2, defaultPrec: 0 },
    BIGINT: { code: 6, defaultLen: 4, defaultPrec: 0 },
    DECIMAL: { code: 7, defaultLen: 10, defaultPrec: 2 },
    FLOAT: { code: 7, defaultLen: 10, defaultPrec: 2 },
    BOOLEAN: { code: 16, defaultLen: 1, defaultPrec: 0 },
    DATE: { code: 11, defaultLen: 8, defaultPrec: 0 },
    DATETIME: { code: 13, defaultLen: 12, defaultPrec: 0 },
    TIMESTAMP: { code: 13, defaultLen: 12, defaultPrec: 0 },
};

const INH_OPERATOR_TO_WD: Record<InheritanceConstraint, string> = {
    NONE: "0",
    XT: "1",
    X: "2",
    T: "3",
};

const WD_TO_INH_OPERATOR: Record<string, InheritanceConstraint> = {
    "0": "NONE",
    "1": "XT",
    "2": "X",
    "3": "T",
};

function sanitizeIso(str: string): string {
    return str
        .replace(/[\u2018\u2019]/g, "'")
        .replace(/[\u201C\u201D]/g, '"')
        .replace(/\u2192/g, "->")
        .replace(/\u0153/g, "oe")
        .replace(/\u0152/g, "OE")
        .replace(/[^\x09\x0A\x0D\x20-\xFF]/g, "");
}

function escapeXml(str: string): string {
    return sanitizeIso(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&apos;");
}

function xmlTag(tag: string, value: string | undefined): string {
    const clean = value ? escapeXml(value) : "";
    return clean ? `<${tag}>${clean}</${tag}>` : `<${tag}/>`;
}

function getFormattedDate(): string {
    const d = new Date();
    const day = String(d.getDate()).padStart(2, "0");
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const year = d.getFullYear();
    return `${day}/${month}/${year}`;
}

function formatCifSummary(cif: McdXmlCif): string {
    if (cif.kind === "CIF_UNICITE") {
        const srcs = cif.entityNames.join(", ") || "?";
        const tgt = cif.targetEntityName || "?";
        const assoc = cif.associationNames[0] || "?";
        return `CIF [${assoc}] : (${srcs}) -> ${tgt}`;
    }
    if (cif.kind === "CIF_INTER_RELATION") {
        const op = cif.operator ?? "X";
        const scope = cif.entityNames.join(", ") || "pivot";
        const assocs = cif.associationNames.join(op === "I" ? " -> " : ", ");
        return `${op} (${scope}) : ${assocs}`;
    }
    return `CIF-S : ${cif.name}`;
}

const CIF_MARKER_START = "[MOBIUS_CIFS]";
const CIF_MARKER_END = "[/MOBIUS_CIFS]";

function buildPropertyXml(
    p: {
        id: string;
        cleanName: string;
        cleanAlias: string;
        attr: McdAttribute;
        typeInfo: { code: number; len: number; prec: number };
    },
    author: string,
    dateStr: string,
    indent = "          "
): string {
    return `${indent}<O:WDMCDPROPERTY NAME="${escapeXml(p.cleanName)}" ID="${p.id}">
${indent}  <P:ANNOTATION/>
${indent}  <P:NOTE/>
${indent}  <P:VISIBILITY>0</P:VISIBILITY>
${indent}  <P:MODIFIABLE>0</P:MODIFIABLE>
${indent}  <P:CONSTRAINT/>
${indent}  ${xmlTag("P:ALIAS", p.cleanAlias)}
${indent}  <P:DESCRIPTION/>
${indent}  <P:AUTHOR>${author}</P:AUTHOR>
${indent}  <P:AUTHORMODIF>${author}</P:AUTHORMODIF>
${indent}  <P:GROUP/>
${indent}  <P:CREATEDON>${dateStr}</P:CREATEDON>
${indent}  <P:MODIFIEDON>${dateStr}</P:MODIFIEDON>
${indent}  <P:DOMAIN/>
${indent}  <P:FREECHAR1/>
${indent}  <P:FREECHAR2/>
${indent}  <P:FREECHAR3/>
${indent}  <P:VALIDATEDON/>
${indent}  <P:VALIDATIONAUTHOR/>
${indent}  <P:ISCURRENT>0</P:ISCURRENT>
${indent}  <P:ISFUTURE>0</P:ISFUTURE>
${indent}  <P:ISCHECKED>0</P:ISCHECKED>
${indent}  <P:ISIDENT>${p.attr.isPrimaryKey ? 1 : 0}</P:ISIDENT>
${indent}  <P:ISREQUIRED>${p.attr.isRequired || p.attr.isPrimaryKey ? 1 : 0}</P:ISREQUIRED>
${indent}  <P:OPTIONS/>
${indent}  <P:MINVALUE/>
${indent}  <P:MAXVALUE/>
${indent}  ${xmlTag("P:DEFAULT", p.attr.defaultValue)}
${indent}  <P:ISHISTORISABLE>0</P:ISHISTORISABLE>
${indent}  <P:DATATION>0</P:DATATION>
${indent}  <P:NBOCCURPRESERVED>0</P:NBOCCURPRESERVED>
${indent}  <P:ISSTABLE>${p.attr.isPrimaryKey ? 1 : 0}</P:ISSTABLE>
${indent}  <P:ISCALCUL>0</P:ISCALCUL>
${indent}  <P:ISCASE>0</P:ISCASE>
${indent}  <P:ISUPPER>0</P:ISUPPER>
${indent}  <P:ISLOWER>0</P:ISLOWER>
${indent}  <P:CONSTRAINTNAME/>
${indent}  <P:FORMAT/>
${indent}  <P:MULTIPLICITY/>
${indent}  <P:DATATYPE>
${indent}    <P:NAME>${p.typeInfo.code}</P:NAME>
${indent}    <P:TYPE>0</P:TYPE>
${indent}    <P:LENGTH>${p.typeInfo.len}</P:LENGTH>
${indent}    <P:PRECISION>${p.typeInfo.prec}</P:PRECISION>
${indent}  </P:DATATYPE>
${indent}  <P:TABLECODENAME/>
${indent}</O:WDMCDPROPERTY>`;
}

export function generateWinDesignXml(schema: McdSchema): string {
    const dateStr = getFormattedDate();
    const author = escapeXml(schema.author?.trim() || "WD_User");
    const modelName = escapeXml(schema.modelName?.trim() || "MCD1");
    const diagramName = escapeXml(schema.diagramName?.trim() || "Diagramme1");

    let idCounter = 2;
    const nextId = () => `M0.O${idCounter++}`;
    const nextViewId = (objId: string) => objId.replace("M0.O", "M0.V");

    const mapAttr = (attr: McdAttribute) => {
        const attrId = nextId();
        const mapped = TYPE_MAP[attr.type] ?? TYPE_MAP.VARCHAR;
        const len = attr.length ?? mapped.defaultLen;
        const prec = attr.precision ?? mapped.defaultPrec;
        return {
            id: attrId,
            cleanName: sanitizeIso(attr.name),
            cleanAlias: sanitizeIso(attr.alias ?? ""),
            attr,
            typeInfo: { code: mapped.code, len, prec },
        };
    };

    const entityMap = new Map<
        string,
        {
            id: string;
            cleanName: string;
            cleanAlias: string;
            x?: number;
            y?: number;
            estimatedLength: number;
            attributes: ReturnType<typeof mapAttr>[];
            links: Array<{ linkName: string; linkId: string; relName: string; relId: string }>;
        }
    >();

    for (const entity of schema.entities) {
        const entId = nextId();
        const cleanName = sanitizeIso(entity.name);
        const cleanAlias = sanitizeIso(entity.alias ?? "");
        const attrs = entity.attributes.map(mapAttr);
        const totalLength = attrs.reduce((sum, a) => sum + a.typeInfo.len, 0);

        entityMap.set(entity.name, {
            id: entId,
            cleanName,
            cleanAlias,
            x: entity.x,
            y: entity.y,
            estimatedLength: totalLength,
            attributes: attrs,
            links: [],
        });
    }

    // Regrouper les CIF par association pour les reporter dans <P:CONSTRAINT> des relations WinDesign
    const cifs = schema.cifs ?? [];
    const relConstraintsByAssoc = new Map<string, string[]>();
    for (const c of cifs) {
        const label = formatCifSummary(c);
        for (const aName of c.associationNames) {
            const list = relConstraintsByAssoc.get(aName) ?? [];
            list.push(label);
            relConstraintsByAssoc.set(aName, list);
        }
    }

    let patCounter = 1;
    const relationsData = schema.relations
        .filter((rel) => rel.links.length >= 2 && rel.links.every((l) => entityMap.has(l.entityName)))
        .map((rel) => {
            const relId = nextId();
            const cleanRelName = sanitizeIso(rel.name);
            const cleanRelAlias = sanitizeIso(rel.alias ?? "");
            const attrs = (rel.attributes ?? []).map(mapAttr);
            const totalLength = attrs.reduce((sum, a) => sum + a.typeInfo.len, 0);

            const links = rel.links.map((link) => {
                const targetEntity = entityMap.get(link.entityName)!;
                const linkId = nextId();
                const linkName = `Pat_${patCounter++}`;

                targetEntity.links.push({
                    linkName,
                    linkId,
                    relName: cleanRelName,
                    relId,
                });

                return {
                    linkName,
                    linkId,
                    cardinality: link.cardinality,
                    isRelativeId: Boolean(link.isRelativeId),
                    entityName: targetEntity.cleanName,
                    entityId: targetEntity.id,
                };
            });

            const cifTexts = relConstraintsByAssoc.get(rel.name) ?? [];
            const constraintParts = [rel.constraintText, ...cifTexts].filter(Boolean) as string[];

            return {
                id: relId,
                cleanName: cleanRelName,
                cleanAlias: cleanRelAlias,
                x: rel.x,
                y: rel.y,
                estimatedLength: totalLength,
                attributes: attrs,
                links,
                constraintText: constraintParts.join(" | "),
            };
        });

    let inhCounter = 1;
    let patHerCounter = 1;
    const inheritancesData = (schema.inheritances ?? [])
        .filter((inh) => entityMap.has(inh.parentName))
        .map((inh) => {
            const inhId = nextId();
            const inhName = sanitizeIso(inh.name?.trim() || `Her_${inhCounter++}`);
            const parentEnt = entityMap.get(inh.parentName)!;

            const parentLink = {
                linkName: `PatHer_${patHerCounter++}`,
                linkId: nextId(),
                isParent: true,
                entityName: parentEnt.cleanName,
                entityId: parentEnt.id,
            };

            const childLinks = inh.childNames
                .filter((cn) => entityMap.has(cn) && cn !== inh.parentName)
                .map((cn) => {
                    const cEnt = entityMap.get(cn)!;
                    return {
                        linkName: `PatHer_${patHerCounter++}`,
                        linkId: nextId(),
                        isParent: false,
                        entityName: cEnt.cleanName,
                        entityId: cEnt.id,
                    };
                });

            return {
                id: inhId,
                name: inhName,
                operator: INH_OPERATOR_TO_WD[inh.constraint] ?? "1",
                typeTransfo: inh.strategy === "SINGLE_TABLE" ? "1" : "0",
                x: inh.x,
                y: inh.y,
                links: [parentLink, ...childLinks],
            };
        });

    const entitiesXml = Array.from(entityMap.values())
        .map((ent) => {
            const propsXml =
                ent.attributes.length > 0
                    ? `<L:WDMCDPROPERTIES>\n${ent.attributes
                          .map((p) => buildPropertyXml(p, author, dateStr, "          "))
                          .join("\n")}\n        </L:WDMCDPROPERTIES>`
                    : "<L:WDMCDPROPERTIES/>";

            const entLinksXml =
                ent.links.length > 0
                    ? `<L:WDMCDRELATIONSHIPLINKS>\n${ent.links
                          .map(
                              (l) => `          <O:WDMCDRELATIONSHIPLINK NAME="${escapeXml(l.linkName)}" REF="${l.linkId}">
            <O:WDMCDRELATIONSHIP NAME="${escapeXml(l.relName)}" REF="${l.relId}"/>
          </O:WDMCDRELATIONSHIPLINK>`
                          )
                          .join("\n")}\n        </L:WDMCDRELATIONSHIPLINKS>`
                    : "<L:WDMCDRELATIONSHIPLINKS/>";

            return `      <O:WDMCDENTITY NAME="${escapeXml(ent.cleanName)}" ID="${ent.id}">
        <P:ANNOTATION/>
        <P:NOTE/>
        <L:WDCARETENDUES/>
        <P:VISIBILITY>0</P:VISIBILITY>
        <P:MODIFIABLE>0</P:MODIFIABLE>
        <P:CONSTRAINT/>
        ${xmlTag("P:ALIAS", ent.cleanAlias)}
        <P:DESCRIPTION/>
        <P:AUTHOR>${author}</P:AUTHOR>
        <P:AUTHORMODIF>${author}</P:AUTHORMODIF>
        <P:GROUP/>
        <P:CREATEDON>${dateStr}</P:CREATEDON>
        <P:MODIFIEDON>${dateStr}</P:MODIFIEDON>
        <P:DOMAIN/>
        <P:FREECHAR1/>
        <P:FREECHAR2/>
        <P:FREECHAR3/>
        <P:VALIDATEDON/>
        <P:VALIDATIONAUTHOR/>
        <P:ISCURRENT>0</P:ISCURRENT>
        <P:ISFUTURE>0</P:ISFUTURE>
        <P:ISCHECKED>0</P:ISCHECKED>
        <P:NBOCCUR>0</P:NBOCCUR>
        <P:ESTIMATEDLENGTH>${ent.estimatedLength}</P:ESTIMATEDLENGTH>
        <P:CALCULATEDLENGTH>${ent.estimatedLength}</P:CALCULATEDLENGTH>
        <P:ESTIMATEDVOL>0</P:ESTIMATEDVOL>
        <P:CALCULATEDVOL>0</P:CALCULATEDVOL>
        <P:ATTRIBUTEPREFIX/>
        <P:ISHISTORISABLE>0</P:ISHISTORISABLE>
        <P:DATATION>2</P:DATATION>
        <P:NBOCCURPRESERVED>0</P:NBOCCURPRESERVED>
        ${propsXml}
        ${entLinksXml}
      </O:WDMCDENTITY>`;
        })
        .join("\n\n");

    const relationsXml = relationsData
        .map((rel) => {
            const propsXml =
                rel.attributes.length > 0
                    ? `<L:WDMCDPROPERTIES>\n${rel.attributes
                          .map((p) => buildPropertyXml(p, author, dateStr, "          "))
                          .join("\n")}\n        </L:WDMCDPROPERTIES>`
                    : "<L:WDMCDPROPERTIES/>";

            const linksXml = rel.links
                .map((l) => {
                    const fleche2 = l.cardinality.endsWith("1") ? 1 : 0;
                    return `          <O:WDMCDRELATIONSHIPLINK NAME="${escapeXml(l.linkName)}" ID="${l.linkId}">
            <P:ANNOTATION/>
            <P:NOTE/>
            <P:VISIBILITY>0</P:VISIBILITY>
            <P:MODIFIABLE>0</P:MODIFIABLE>
            <P:CONSTRAINT/>
            <P:DESCRIPTION/>
            <P:FLECHE_1>0</P:FLECHE_1>
            <P:FLECHE_2>${fleche2}</P:FLECHE_2>
            <P:CARDINALITY>${l.cardinality}</P:CARDINALITY>
            <P:ISRELATIVEIDENT>${l.isRelativeId ? 1 : 0}</P:ISRELATIVEIDENT>
            <P:ISLOCKED>0</P:ISLOCKED>
            <P:ISDEFINITIVE>0</P:ISDEFINITIVE>
            <P:ISESTIMATED>0</P:ISESTIMATED>
            <P:ESTIMATEDCARD>0</P:ESTIMATEDCARD>
            <O:WDMCDENTITY NAME="${escapeXml(l.entityName)}" REF="${l.entityId}"/>
          </O:WDMCDRELATIONSHIPLINK>`;
                })
                .join("\n");

            return `      <O:WDMCDRELATIONSHIP NAME="${escapeXml(rel.cleanName)}" ID="${rel.id}">
        <P:ANNOTATION/>
        <P:NOTE/>
        <L:WDCARETENDUES/>
        <P:VISIBILITY>0</P:VISIBILITY>
        <P:MODIFIABLE>0</P:MODIFIABLE>
        ${xmlTag("P:CONSTRAINT", rel.constraintText)}
        ${xmlTag("P:ALIAS", rel.cleanAlias)}
        <P:DESCRIPTION/>
        <P:AUTHOR>${author}</P:AUTHOR>
        <P:AUTHORMODIF>${author}</P:AUTHORMODIF>
        <P:GROUP/>
        <P:CREATEDON>${dateStr}</P:CREATEDON>
        <P:MODIFIEDON>${dateStr}</P:MODIFIEDON>
        <P:DOMAIN/>
        <P:FREECHAR1/>
        <P:FREECHAR2/>
        <P:FREECHAR3/>
        <P:VALIDATEDON/>
        <P:VALIDATIONAUTHOR/>
        <P:ISCURRENT>0</P:ISCURRENT>
        <P:ISFUTURE>0</P:ISFUTURE>
        <P:ISCHECKED>0</P:ISCHECKED>
        <P:NBOCCUR>0</P:NBOCCUR>
        <P:ESTIMATEDLENGTH>${rel.estimatedLength}</P:ESTIMATEDLENGTH>
        <P:CALCULATEDLENGTH>${rel.estimatedLength}</P:CALCULATEDLENGTH>
        <P:ESTIMATEDVOL>0</P:ESTIMATEDVOL>
        <P:CALCULATEDVOL>0</P:CALCULATEDVOL>
        <P:ATTRIBUTEPREFIX/>
        <P:ISHISTORISABLE>0</P:ISHISTORISABLE>
        <P:DATATION>2</P:DATATION>
        <P:NBOCCURPRESERVED>0</P:NBOCCURPRESERVED>
        ${propsXml}
        <L:WDMCDRELATIONSHIPLINKS>
${linksXml}
        </L:WDMCDRELATIONSHIPLINKS>
      </O:WDMCDRELATIONSHIP>`;
        })
        .join("\n\n");

    const inheritancesXml = inheritancesData
        .map((inh) => {
            const linksXml = inh.links
                .map(
                    (l) => `          <O:WDMCDINHERITANCELINK NAME="${escapeXml(l.linkName)}" ID="${l.linkId}">
            <P:ANNOTATION/>
            <P:NOTE/>
            <P:VISIBILITY>0</P:VISIBILITY>
            <P:MODIFIABLE>0</P:MODIFIABLE>
            <P:CONSTRAINT/>
            <P:DESCRIPTION/>
            <P:FLECHE_1>0</P:FLECHE_1>
            <P:FLECHE_2>${l.isParent ? 1 : 0}</P:FLECHE_2>
            <P:ISSURTYPE>${l.isParent ? 1 : 0}</P:ISSURTYPE>
            <O:WDMCDINHERITANCE NAME="${escapeXml(inh.name)}" REF="${inh.id}"/>
            <O:WDMCDENTITY NAME="${escapeXml(l.entityName)}" REF="${l.entityId}"/>
          </O:WDMCDINHERITANCELINK>`
                )
                .join("\n");

            return `      <O:WDMCDINHERITANCE NAME="${escapeXml(inh.name)}" ID="${inh.id}">
        <P:ANNOTATION/>
        <P:NOTE/>
        <P:VISIBILITY>0</P:VISIBILITY>
        <P:MODIFIABLE>0</P:MODIFIABLE>
        <P:CONSTRAINT/>
        <P:ALIAS/>
        <P:DESCRIPTION/>
        <P:AUTHOR>${author}</P:AUTHOR>
        <P:AUTHORMODIF>${author}</P:AUTHORMODIF>
        <P:GROUP/>
        <P:CREATEDON>${dateStr}</P:CREATEDON>
        <P:MODIFIEDON>${dateStr}</P:MODIFIEDON>
        <P:DOMAIN/>
        <P:FREECHAR1/>
        <P:FREECHAR2/>
        <P:FREECHAR3/>
        <P:VALIDATEDON/>
        <P:VALIDATIONAUTHOR/>
        <P:ISCURRENT>0</P:ISCURRENT>
        <P:ISFUTURE>0</P:ISFUTURE>
        <P:ISCHECKED>0</P:ISCHECKED>
        <P:OPERATOR>${inh.operator}</P:OPERATOR>
        <P:TYPETRANSFO>${inh.typeTransfo}</P:TYPETRANSFO>
        <P:ISGENERATESQLVIEW>0</P:ISGENERATESQLVIEW>
        <L:WDMCDINHERITANCELINKS>
${linksXml}
        </L:WDMCDINHERITANCELINKS>
      </O:WDMCDINHERITANCE>`;
        })
        .join("\n\n");

    const diagramRefs: string[] = [];
    for (const ent of entityMap.values()) {
        diagramRefs.push(`          <O:WDMCDENTITY NAME="${escapeXml(ent.cleanName)}" REF="${ent.id}"/>`);
    }
    for (const rel of relationsData) {
        diagramRefs.push(`          <O:WDMCDRELATIONSHIP NAME="${escapeXml(rel.cleanName)}" REF="${rel.id}"/>`);
        for (const l of rel.links) {
            diagramRefs.push(`          <O:WDMCDRELATIONSHIPLINK NAME="${escapeXml(l.linkName)}" REF="${l.linkId}">
            <O:WDMCDRELATIONSHIP NAME="${escapeXml(rel.cleanName)}" REF="${rel.id}"/>
          </O:WDMCDRELATIONSHIPLINK>`);
        }
    }
    for (const inh of inheritancesData) {
        diagramRefs.push(`          <O:WDMCDINHERITANCE NAME="${escapeXml(inh.name)}" REF="${inh.id}"/>`);
        for (const l of inh.links) {
            diagramRefs.push(`          <O:WDMCDINHERITANCELINK NAME="${escapeXml(l.linkName)}" REF="${l.linkId}"/>`);
        }
    }

    const entityCoords = new Map<string, { left: number; top: number; right: number; bottom: number; cx: number; cy: number }>();
    const viewersXml: string[] = [];

    const cols = 2;
    const startX = 80;
    const startY = 100;
    const spacingX = 460;
    const spacingY = 220;

    let index = 0;
    for (const ent of entityMap.values()) {
        const col = index % cols;
        const row = Math.floor(index / cols);
        const left = ent.x !== undefined ? Math.round(ent.x) : startX + col * spacingX;
        const top = ent.y !== undefined ? Math.round(ent.y) : startY + row * spacingY;
        const width = 140;
        const height = 45 + ent.attributes.length * 16;
        const right = left + width;
        const bottom = top + height;

        entityCoords.set(ent.id, {
            left,
            top,
            right,
            bottom,
            cx: Math.round((left + right) / 2),
            cy: Math.round((top + bottom) / 2),
        });

        viewersXml.push(buildEntityViewerXml(ent.cleanName, ent.id, nextViewId(ent.id), left, top, right, bottom));
        index++;
    }

    for (const rel of relationsData) {
        const linkedCoords = rel.links.map((l) => entityCoords.get(l.entityId)!);
        const avgCx = Math.round(linkedCoords.reduce((s, c) => s + c.cx, 0) / linkedCoords.length);
        const avgCy = Math.round(linkedCoords.reduce((s, c) => s + c.cy, 0) / linkedCoords.length);
        const relLeft = rel.x !== undefined ? Math.round(rel.x) : avgCx - 45;
        const relTop = rel.y !== undefined ? Math.round(rel.y) : avgCy - 22;
        const relRight = relLeft + 90;
        const relBottom = relTop + 44;
        const relCx = Math.round((relLeft + relRight) / 2);
        const relCy = Math.round((relTop + relBottom) / 2);

        viewersXml.push(buildRelationViewerXml(rel.cleanName, rel.id, nextViewId(rel.id), relLeft, relTop, relRight, relBottom));

        rel.links.forEach((l) => {
            const target = entityCoords.get(l.entityId)!;
            const startPtX = target.cx < relCx ? relLeft : relRight;
            const endPtX = target.cx < relCx ? target.right : target.left;

            viewersXml.push(
                buildRelLinkViewerXml(
                    l.linkName,
                    l.linkId,
                    nextViewId(l.linkId),
                    rel.cleanName,
                    rel.id,
                    startPtX,
                    relCy,
                    endPtX,
                    target.cy
                )
            );
        });
    }

    for (const inh of inheritancesData) {
        const parentCoord = entityCoords.get(inh.links[0].entityId)!;
        const inhLeft = inh.x !== undefined ? Math.round(inh.x) : parentCoord.cx - 24;
        const inhTop = inh.y !== undefined ? Math.round(inh.y) : parentCoord.bottom + 40;
        const inhRight = inhLeft + 48;
        const inhBottom = inhTop + 26;
        const inhCx = Math.round((inhLeft + inhRight) / 2);
        const inhCy = Math.round((inhTop + inhBottom) / 2);

        viewersXml.push(buildInheritanceViewerXml(inh.name, inh.id, nextViewId(inh.id), inhLeft, inhTop, inhRight, inhBottom));

        for (const l of inh.links) {
            const target = entityCoords.get(l.entityId)!;
            viewersXml.push(
                buildInhLinkViewerXml(
                    l.linkName,
                    l.linkId,
                    nextViewId(l.linkId),
                    l.isParent ? "Surtype" : "",
                    inhCx,
                    inhCy,
                    target.cx,
                    target.cy
                )
            );
        }
    }

    // Encodage des CIF dans <P:NOTE> du modèle (compatible WinDesign + réimport complet)
    const modelNoteParts: string[] = [];
    if (cifs.length > 0) {
        const readable = cifs.map((c) => `- ${formatCifSummary(c)}`).join("\n");
        const payload = JSON.stringify(cifs);
        modelNoteParts.push(`Contraintes d'integrite (CIF) :\n${readable}\n${CIF_MARKER_START}${payload}${CIF_MARKER_END}`);
    }
    const modelNoteXml = xmlTag("P:NOTE", modelNoteParts.join("\n"));

    const allObjectsXml = [entitiesXml, relationsXml, inheritancesXml].filter(Boolean).join("\n\n");

    return `<?xml version="1.0" encoding="ISO-8859-1"?>

<WDMODEL xmlns:M="HTTP://WWW.WIN-DESIGN.COM/XML/MODEL" xmlns:D="HTTP://WWW.WIN-DESIGN.COM/XML/DIAGRAM" xmlns:S="HTTP://WWW.WIN-DESIGN.COM/XML/STEREOTYPE" xmlns:O="HTTP://WWW.WIN-DESIGN.COM/XML/OBJET" xmlns:P="HTTP://WWW.WIN-DESIGN.COM/XML/PROPRIETE" xmlns:L="HTTP://WWW.WIN-DESIGN.COM/XML/LISTE" xmlns:X="HTTP://WWW.WIN-DESIGN.COM/XML/EXTENSION">
  <M:WDMCDMODEL NAME="${modelName}" ID="M0">
    ${xmlTag("P:DESCRIPTION", schema.description)}
    <P:WORKSPACE/>
    <P:AUTHOR>${author}</P:AUTHOR>
    <P:VERSION>1</P:VERSION>
    <P:FILENAME>${modelName}</P:FILENAME>
    <P:ANNOTATION/>
    ${modelNoteXml}
    <P:CREATEDON>${dateStr}</P:CREATEDON>
    <P:MODIFIEDON>${dateStr}</P:MODIFIEDON>
    <P:ISPACKAGE>0</P:ISPACKAGE>

    <L:WDSTEREOTYPES>
      <S:WDSTEREOTYPE NAME="Association" ID="M0.S_0F03BB4C-B815-4B2F-9BF0-2C3AB19473FA_" OBJ="WDRENVOILINK">
        <P:DESCRIPTION/>
      </S:WDSTEREOTYPE>
      <S:WDSTEREOTYPE NAME="Majeure" ID="M0.S_8361C1E6-E92A-4B5F-B9BE-F95CF8A9C2F3_" OBJ="WDMCDENTITY">
        <P:DESCRIPTION/>
      </S:WDSTEREOTYPE>
      <S:WDSTEREOTYPE NAME="agregation" ID="M0.S_F096BF00-793F-4BDB-B534-B78A1BFCC19F_" OBJ="WDMCDRELATIONSHIP">
        <P:DESCRIPTION/>
      </S:WDSTEREOTYPE>
      <S:WDSTEREOTYPE NAME="composition" ID="M0.S_AD10DDB4-E992-465B-BD04-84506C8D6D84_" OBJ="WDMCDRELATIONSHIP">
        <P:DESCRIPTION/>
      </S:WDSTEREOTYPE>
      <S:WDSTEREOTYPE NAME="dependance fonctionnelle" ID="M0.S_13AC6356-3DEF-4ED2-ADFA-F5B832398E29_" OBJ="WDMCDRELATIONSHIP">
        <P:DESCRIPTION/>
      </S:WDSTEREOTYPE>
    </L:WDSTEREOTYPES>

    <L:WDOBJECTS>
${allObjectsXml}
    </L:WDOBJECTS>

    <L:WDDIAGRAMS>
      <D:WDMCDDIAGRAM NAME="${diagramName}" ID="M0.D1" TYPEDIAGRAM="">
        <P:DESCRIPTION/>
        <P:AUTHOR>${author}</P:AUTHOR>
        <P:AUTHORMODIF>${author}</P:AUTHORMODIF>
        <P:ANNOTATION/>
        <P:NOTE/>
        <P:CREATEDON>${dateStr}</P:CREATEDON>
        <P:MODIFIEDON>${dateStr}</P:MODIFIEDON>
        <P:ISPACKAGE>0</P:ISPACKAGE>
        <P:WORKSPACE/>
        <P:VERSION>1</P:VERSION>
        <L:WDOBJECTS>
${diagramRefs.join("\n")}
        </L:WDOBJECTS>
        <L:WDVIEWERS>
${viewersXml.join("\n\n")}
        </L:WDVIEWERS>
      </D:WDMCDDIAGRAM>
    </L:WDDIAGRAMS>
  </M:WDMCDMODEL>
</WDMODEL>`;
}

// --- Helpers de styles graphiques obligatoires pour WinDesign ---

const COMMON_BOX_STYLES = `                <P:STYLE_STD_FONT_NAME FROM="1">Arial</P:STYLE_STD_FONT_NAME>
                <P:STYLE_STD_FONT_WEIGHT FROM="1">400</P:STYLE_STD_FONT_WEIGHT>
                <P:STYLE_STD_FONT_SIZE FROM="1">8</P:STYLE_STD_FONT_SIZE>
                <P:STYLE_STD_FONT_COLOR FROM="1">#000000</P:STYLE_STD_FONT_COLOR>
                <P:STYLE_STD_FONT_ITALIC FROM="1">0</P:STYLE_STD_FONT_ITALIC>
                <P:STYLE_STD_FONT_BARRE FROM="1">0</P:STYLE_STD_FONT_BARRE>
                <P:STYLE_STD_FONT_SOULIGNE FROM="1">0</P:STYLE_STD_FONT_SOULIGNE>
                <P:STYLE_STD_FONT_CHARSET FROM="1">0</P:STYLE_STD_FONT_CHARSET>
                <P:STYLE_CODE_FONT_NAME FROM="1">Arial</P:STYLE_CODE_FONT_NAME>
                <P:STYLE_CODE_FONT_WEIGHT FROM="1">400</P:STYLE_CODE_FONT_WEIGHT>
                <P:STYLE_CODE_FONT_SIZE FROM="1">8</P:STYLE_CODE_FONT_SIZE>
                <P:STYLE_CODE_FONT_COLOR FROM="1">#000000</P:STYLE_CODE_FONT_COLOR>
                <P:STYLE_CODE_FONT_ITALIC FROM="1">0</P:STYLE_CODE_FONT_ITALIC>
                <P:STYLE_CODE_FONT_BARRE FROM="1">0</P:STYLE_CODE_FONT_BARRE>
                <P:STYLE_CODE_FONT_SOULIGNE FROM="1">0</P:STYLE_CODE_FONT_SOULIGNE>
                <P:STYLE_CODE_FONT_CHARSET FROM="1">0</P:STYLE_CODE_FONT_CHARSET>
                <P:STYLE_CODE_NB_LINES FROM="1">1</P:STYLE_CODE_NB_LINES>
                <P:STYLE_ALIAS_FONT_NAME FROM="1">Arial</P:STYLE_ALIAS_FONT_NAME>
                <P:STYLE_ALIAS_FONT_WEIGHT FROM="1">400</P:STYLE_ALIAS_FONT_WEIGHT>
                <P:STYLE_ALIAS_FONT_SIZE FROM="1">8</P:STYLE_ALIAS_FONT_SIZE>
                <P:STYLE_ALIAS_FONT_COLOR FROM="1">#000000</P:STYLE_ALIAS_FONT_COLOR>
                <P:STYLE_ALIAS_FONT_ITALIC FROM="1">0</P:STYLE_ALIAS_FONT_ITALIC>
                <P:STYLE_ALIAS_FONT_BARRE FROM="1">0</P:STYLE_ALIAS_FONT_BARRE>
                <P:STYLE_ALIAS_FONT_SOULIGNE FROM="1">0</P:STYLE_ALIAS_FONT_SOULIGNE>
                <P:STYLE_ALIAS_FONT_CHARSET FROM="1">0</P:STYLE_ALIAS_FONT_CHARSET>
                <P:STYLE_ALIAS_NB_LINES FROM="1">1</P:STYLE_ALIAS_NB_LINES>
                <P:STYLE_LIBELLE_FONT_NAME FROM="1">Arial</P:STYLE_LIBELLE_FONT_NAME>
                <P:STYLE_LIBELLE_FONT_WEIGHT FROM="1">400</P:STYLE_LIBELLE_FONT_WEIGHT>
                <P:STYLE_LIBELLE_FONT_SIZE FROM="1">8</P:STYLE_LIBELLE_FONT_SIZE>
                <P:STYLE_LIBELLE_FONT_COLOR FROM="1">#000000</P:STYLE_LIBELLE_FONT_COLOR>
                <P:STYLE_LIBELLE_FONT_ITALIC FROM="1">0</P:STYLE_LIBELLE_FONT_ITALIC>
                <P:STYLE_LIBELLE_FONT_BARRE FROM="1">0</P:STYLE_LIBELLE_FONT_BARRE>
                <P:STYLE_LIBELLE_FONT_SOULIGNE FROM="1">0</P:STYLE_LIBELLE_FONT_SOULIGNE>
                <P:STYLE_LIBELLE_FONT_CHARSET FROM="1">0</P:STYLE_LIBELLE_FONT_CHARSET>
                <P:STYLE_LIBELLE_NB_LINES FROM="1">1</P:STYLE_LIBELLE_NB_LINES>
                <P:STYLE_STEREO_FONT_NAME FROM="1">Arial</P:STYLE_STEREO_FONT_NAME>
                <P:STYLE_STEREO_FONT_WEIGHT FROM="1">400</P:STYLE_STEREO_FONT_WEIGHT>
                <P:STYLE_STEREO_FONT_SIZE FROM="1">8</P:STYLE_STEREO_FONT_SIZE>
                <P:STYLE_STEREO_FONT_COLOR FROM="1">#000000</P:STYLE_STEREO_FONT_COLOR>
                <P:STYLE_STEREO_FONT_ITALIC FROM="1">0</P:STYLE_STEREO_FONT_ITALIC>
                <P:STYLE_STEREO_FONT_BARRE FROM="1">0</P:STYLE_STEREO_FONT_BARRE>
                <P:STYLE_STEREO_FONT_SOULIGNE FROM="1">0</P:STYLE_STEREO_FONT_SOULIGNE>
                <P:STYLE_STEREO_FONT_CHARSET FROM="1">0</P:STYLE_STEREO_FONT_CHARSET>
                <P:STYLE_ISUSERENABLE FROM="1">0</P:STYLE_ISUSERENABLE>
                <P:STYLE_DISPLAY_ICON FROM="1">1</P:STYLE_DISPLAY_ICON>
                <P:STYLE_ISCONSERVERTAILLE FROM="1">0</P:STYLE_ISCONSERVERTAILLE>
                <P:STYLE_ISCONTENEUR FROM="1">0</P:STYLE_ISCONTENEUR>
                <P:STYLE_ENABLE_OVERLAY_IMG FROM="1">1</P:STYLE_ENABLE_OVERLAY_IMG>
                <P:STYLE_OVERLAY_IMG_BORDURE FROM="1">2</P:STYLE_OVERLAY_IMG_BORDURE>
                <P:STYLE_OVERLAY_IMG_SPACE FROM="1">2</P:STYLE_OVERLAY_IMG_SPACE>
                <P:STYLE_OUTER_ZONE_LEFT FROM="1">0</P:STYLE_OUTER_ZONE_LEFT>
                <P:STYLE_OUTER_ZONE_RIGHT FROM="1">0</P:STYLE_OUTER_ZONE_RIGHT>
                <P:STYLE_OUTER_ZONE_TOP FROM="1">0</P:STYLE_OUTER_ZONE_TOP>
                <P:STYLE_OUTER_ZONE_BOTTOM FROM="1">0</P:STYLE_OUTER_ZONE_BOTTOM>
                <P:STYLE_OUTER_ZONE_XREF_MODEL_ONLY FROM="1">1</P:STYLE_OUTER_ZONE_XREF_MODEL_ONLY>
                <P:STYLE_OUTER_ZONE_REDUIT FROM="1">0</P:STYLE_OUTER_ZONE_REDUIT>`;

function buildEntityViewerXml(name: string, refId: string, viewId: string, left: number, top: number, right: number, bottom: number): string {
    return `          <O:WDVWMCDENTITY ID="${viewId}">
            <O:WDMCDENTITY NAME="${escapeXml(name)}" REF="${refId}"/>
            <P:TOP>${top}</P:TOP>
            <P:BOTTOM>${bottom}</P:BOTTOM>
            <P:LEFT>${left}</P:LEFT>
            <P:RIGHT>${right}</P:RIGHT>
            <O:WDOPTGRAPH NAME="">
              <L:WDOPTGRAPHFILTRES/>
              <L:WDOPTGRAPHSTYLES>
                <P:STYLE_BACK_STYLE FROM="1">3</P:STYLE_BACK_STYLE>
                <P:STYLE_BACK_MOTIF FROM="1">0</P:STYLE_BACK_MOTIF>
                <P:STYLE_BACK_TRANSPARENT FROM="1">0</P:STYLE_BACK_TRANSPARENT>
                <P:STYLE_BACK_GRADIENT FROM="1">2</P:STYLE_BACK_GRADIENT>
                <P:STYLE_BACK_COLOR FROM="1">#E1F0FF</P:STYLE_BACK_COLOR>
                <P:STYLE_BACK_COLOR2 FROM="1">#FFFFFF</P:STYLE_BACK_COLOR2>
                <P:STYLE_BORDER_STYLE FROM="1">0</P:STYLE_BORDER_STYLE>
                <P:STYLE_BORDER_WIDTH FROM="1">1</P:STYLE_BORDER_WIDTH>
                <P:STYLE_BORDER_COLOR FROM="1">#808080</P:STYLE_BORDER_COLOR>
                <P:STYLE_3D FROM="1">0</P:STYLE_3D>
                <P:STYLE_SHADOW FROM="1">0</P:STYLE_SHADOW>
${COMMON_BOX_STYLES}
              </L:WDOPTGRAPHSTYLES>
            </O:WDOPTGRAPH>
          </O:WDVWMCDENTITY>`;
}

function buildRelationViewerXml(name: string, refId: string, viewId: string, left: number, top: number, right: number, bottom: number): string {
    return `          <O:WDVWMCDRELATIONSHIP ID="${viewId}">
            <O:WDMCDRELATIONSHIP NAME="${escapeXml(name)}" REF="${refId}"/>
            <P:TOP>${top}</P:TOP>
            <P:BOTTOM>${bottom}</P:BOTTOM>
            <P:LEFT>${left}</P:LEFT>
            <P:RIGHT>${right}</P:RIGHT>
            <O:WDOPTGRAPH NAME="">
              <L:WDOPTGRAPHFILTRES/>
              <L:WDOPTGRAPHSTYLES>
                <P:STYLE_BACK_STYLE FROM="1">0</P:STYLE_BACK_STYLE>
                <P:STYLE_BACK_MOTIF FROM="1">0</P:STYLE_BACK_MOTIF>
                <P:STYLE_BACK_TRANSPARENT FROM="1">0</P:STYLE_BACK_TRANSPARENT>
                <P:STYLE_BACK_GRADIENT FROM="1">0</P:STYLE_BACK_GRADIENT>
                <P:STYLE_BACK_COLOR FROM="1">#FFFFFF</P:STYLE_BACK_COLOR>
                <P:STYLE_BACK_COLOR2 FROM="1">#FFFFFF</P:STYLE_BACK_COLOR2>
                <P:STYLE_BORDER_STYLE FROM="1">0</P:STYLE_BORDER_STYLE>
                <P:STYLE_BORDER_WIDTH FROM="1">1</P:STYLE_BORDER_WIDTH>
                <P:STYLE_BORDER_COLOR FROM="1">#000000</P:STYLE_BORDER_COLOR>
                <P:STYLE_3D FROM="1">0</P:STYLE_3D>
                <P:STYLE_SHADOW FROM="1">1</P:STYLE_SHADOW>
${COMMON_BOX_STYLES}
              </L:WDOPTGRAPHSTYLES>
            </O:WDOPTGRAPH>
          </O:WDVWMCDRELATIONSHIP>`;
}

function buildInheritanceViewerXml(name: string, refId: string, viewId: string, left: number, top: number, right: number, bottom: number): string {
    return `          <O:WDVWMCDINHERITANCEENT ID="${viewId}">
            <O:WDMCDINHERITANCE NAME="${escapeXml(name)}" REF="${refId}"/>
            <P:TOP>${top}</P:TOP>
            <P:BOTTOM>${bottom}</P:BOTTOM>
            <P:LEFT>${left}</P:LEFT>
            <P:RIGHT>${right}</P:RIGHT>
            <O:WDOPTGRAPH NAME="">
              <L:WDOPTGRAPHFILTRES/>
              <L:WDOPTGRAPHSTYLES>
                <P:STYLE_BACK_STYLE FROM="1">0</P:STYLE_BACK_STYLE>
                <P:STYLE_BACK_MOTIF FROM="1">2</P:STYLE_BACK_MOTIF>
                <P:STYLE_BACK_TRANSPARENT FROM="1">0</P:STYLE_BACK_TRANSPARENT>
                <P:STYLE_BACK_GRADIENT FROM="1">0</P:STYLE_BACK_GRADIENT>
                <P:STYLE_BACK_COLOR FROM="1">#FFFFCC</P:STYLE_BACK_COLOR>
                <P:STYLE_BACK_COLOR2 FROM="1">#FFFFFF</P:STYLE_BACK_COLOR2>
                <P:STYLE_BORDER_STYLE FROM="1">0</P:STYLE_BORDER_STYLE>
                <P:STYLE_BORDER_WIDTH FROM="1">1</P:STYLE_BORDER_WIDTH>
                <P:STYLE_BORDER_COLOR FROM="1">#C0C0C0</P:STYLE_BORDER_COLOR>
                <P:STYLE_SHADOW FROM="1">1</P:STYLE_SHADOW>
${COMMON_BOX_STYLES}
              </L:WDOPTGRAPHSTYLES>
            </O:WDOPTGRAPH>
          </O:WDVWMCDINHERITANCEENT>`;
}

const LINK_STYLES_XML = `              <L:WDOPTGRAPHFILTRES/>
              <L:WDOPTGRAPHSTYLES>
                <P:STYLE_STD_FONT_NAME FROM="1">Arial</P:STYLE_STD_FONT_NAME>
                <P:STYLE_STD_FONT_WEIGHT FROM="1">400</P:STYLE_STD_FONT_WEIGHT>
                <P:STYLE_STD_FONT_SIZE FROM="1">8</P:STYLE_STD_FONT_SIZE>
                <P:STYLE_STD_FONT_COLOR FROM="1">#000000</P:STYLE_STD_FONT_COLOR>
                <P:STYLE_STD_FONT_ITALIC FROM="1">0</P:STYLE_STD_FONT_ITALIC>
                <P:STYLE_STD_FONT_BARRE FROM="1">0</P:STYLE_STD_FONT_BARRE>
                <P:STYLE_STD_FONT_SOULIGNE FROM="1">0</P:STYLE_STD_FONT_SOULIGNE>
                <P:STYLE_STD_FONT_CHARSET FROM="1">0</P:STYLE_STD_FONT_CHARSET>
                <P:STYLE_BORDER_STYLE FROM="1">0</P:STYLE_BORDER_STYLE>
                <P:STYLE_BORDER_WIDTH FROM="1">1</P:STYLE_BORDER_WIDTH>
                <P:STYLE_BORDER_COLOR FROM="1">#000000</P:STYLE_BORDER_COLOR>
                <P:STYLE_CODE_FONT_NAME FROM="1">Arial</P:STYLE_CODE_FONT_NAME>
                <P:STYLE_CODE_FONT_WEIGHT FROM="1">400</P:STYLE_CODE_FONT_WEIGHT>
                <P:STYLE_CODE_FONT_SIZE FROM="1">8</P:STYLE_CODE_FONT_SIZE>
                <P:STYLE_CODE_FONT_COLOR FROM="1">#000000</P:STYLE_CODE_FONT_COLOR>
                <P:STYLE_CODE_FONT_ITALIC FROM="1">0</P:STYLE_CODE_FONT_ITALIC>
                <P:STYLE_CODE_FONT_BARRE FROM="1">0</P:STYLE_CODE_FONT_BARRE>
                <P:STYLE_CODE_FONT_SOULIGNE FROM="1">0</P:STYLE_CODE_FONT_SOULIGNE>
                <P:STYLE_CODE_FONT_CHARSET FROM="1">0</P:STYLE_CODE_FONT_CHARSET>
                <P:STYLE_LIBELLE_FONT_NAME FROM="1">Arial</P:STYLE_LIBELLE_FONT_NAME>
                <P:STYLE_LIBELLE_FONT_WEIGHT FROM="1">400</P:STYLE_LIBELLE_FONT_WEIGHT>
                <P:STYLE_LIBELLE_FONT_SIZE FROM="1">8</P:STYLE_LIBELLE_FONT_SIZE>
                <P:STYLE_LIBELLE_FONT_COLOR FROM="1">#000000</P:STYLE_LIBELLE_FONT_COLOR>
                <P:STYLE_LIBELLE_FONT_ITALIC FROM="1">0</P:STYLE_LIBELLE_FONT_ITALIC>
                <P:STYLE_LIBELLE_FONT_BARRE FROM="1">0</P:STYLE_LIBELLE_FONT_BARRE>
                <P:STYLE_LIBELLE_FONT_SOULIGNE FROM="1">0</P:STYLE_LIBELLE_FONT_SOULIGNE>
                <P:STYLE_LIBELLE_FONT_CHARSET FROM="1">0</P:STYLE_LIBELLE_FONT_CHARSET>
                <P:STYLE_LIBELLE_NB_LINES FROM="1">1</P:STYLE_LIBELLE_NB_LINES>
              </L:WDOPTGRAPHSTYLES>`;

function buildLinkViewerCommon(
    refBlockXml: string,
    viewId: string,
    graphName: string,
    x1: number,
    y1: number,
    x2: number,
    y2: number
): string {
    return `          <O:WDVWMGALINK ID="${viewId}">
${refBlockXml}
            <P:TOP>${Math.min(y1, y2)}</P:TOP>
            <P:BOTTOM>${Math.max(y1, y2) + 1}</P:BOTTOM>
            <P:LEFT>${Math.min(x1, x2)}</P:LEFT>
            <P:RIGHT>${Math.max(x1, x2)}</P:RIGHT>
            <O:WDOPTGRAPH NAME="${escapeXml(graphName)}">
${LINK_STYLES_XML}
            </O:WDOPTGRAPH>
            <L:WDPOINTS NB="2">
              <O:WDPOINT>
                <P:X>${x1}</P:X>
                <P:Y>${y1}</P:Y>
              </O:WDPOINT>
              <O:WDPOINT>
                <P:X>${x2}</P:X>
                <P:Y>${y2}</P:Y>
              </O:WDPOINT>
            </L:WDPOINTS>
          </O:WDVWMGALINK>`;
}

function buildRelLinkViewerXml(
    linkName: string,
    linkRefId: string,
    viewId: string,
    relName: string,
    relRefId: string,
    x1: number,
    y1: number,
    x2: number,
    y2: number
): string {
    const ref = `            <O:WDMCDRELATIONSHIPLINK NAME="${escapeXml(linkName)}" REF="${linkRefId}">
              <O:WDMCDRELATIONSHIP NAME="${escapeXml(relName)}" REF="${relRefId}"/>
            </O:WDMCDRELATIONSHIPLINK>`;
    return buildLinkViewerCommon(`${ref}\n${ref}`, viewId, "", x1, y1, x2, y2);
}

function buildInhLinkViewerXml(
    linkName: string,
    linkRefId: string,
    viewId: string,
    graphName: string,
    x1: number,
    y1: number,
    x2: number,
    y2: number
): string {
    const ref = `            <O:WDMCDINHERITANCELINK NAME="${escapeXml(linkName)}" REF="${linkRefId}"/>`;
    return buildLinkViewerCommon(`${ref}\n${ref}`, viewId, graphName, x1, y1, x2, y2);
}

function reverseMapDataType(code: string, len: number | undefined): WinDesignDataType {
    switch (code) {
        case "1":
        case "16":
            return "BOOLEAN";
        case "2":
            return "TEXT";
        case "3":
            return len !== undefined && len <= 10 ? "CHAR" : "VARCHAR";
        case "5":
            return len === 2 ? "SMALLINT" : "INT";
        case "6":
            return "BIGINT";
        case "7":
            return "DECIMAL";
        case "11":
            return "DATE";
        case "13":
            return "DATETIME";
        case "0":
        default:
            return "VARCHAR";
    }
}

export function parseWinDesignXml(xmlContent: string): McdSchema {
    const parser = new DOMParser();
    const doc = parser.parseFromString(xmlContent, "application/xml");

    const parserError = doc.querySelector("parsererror");
    if (parserError) {
        throw new Error("Fichier XML WinDesign invalide : " + parserError.textContent);
    }

    const getByTag = (parent: Document | Element, localName: string): Element[] =>
        Array.from(parent.getElementsByTagName("*")).filter(
            (el) => el.localName === localName || el.nodeName.endsWith(`:${localName}`)
        );

    const directChildrenByTag = (parent: Element, localName: string): Element[] =>
        Array.from(parent.children).filter(
            (el) => el.localName === localName || el.nodeName.endsWith(`:${localName}`)
        );

    const getFirstText = (parent: Element, localName: string): string => {
        const el = getByTag(parent, localName)[0];
        return el?.textContent?.trim() || "";
    };

    const parseProperties = (ownerEl: Element): McdAttribute[] => {
        const propsContainer = directChildrenByTag(ownerEl, "WDMCDPROPERTIES")[0];
        if (!propsContainer) return [];
        return directChildrenByTag(propsContainer, "WDMCDPROPERTY").map((propEl) => {
            const attrName = propEl.getAttribute("NAME") || "attribut";
            const alias = getFirstText(propEl, "ALIAS") || undefined;
            const isPrimaryKey = getFirstText(propEl, "ISIDENT") === "1";
            const isRequired = getFirstText(propEl, "ISREQUIRED") === "1";
            const defaultValue = getFirstText(propEl, "DEFAULT") || undefined;

            const dataTypeEl = getByTag(propEl, "DATATYPE")[0];
            const typeCode = dataTypeEl ? getFirstText(dataTypeEl, "NAME") : "0";
            const lengthVal = dataTypeEl ? parseInt(getFirstText(dataTypeEl, "LENGTH"), 10) : NaN;
            const precVal = dataTypeEl ? parseInt(getFirstText(dataTypeEl, "PRECISION"), 10) : NaN;

            return {
                name: attrName,
                alias,
                type: reverseMapDataType(typeCode, Number.isNaN(lengthVal) ? undefined : lengthVal),
                length: Number.isNaN(lengthVal) ? undefined : lengthVal,
                precision: Number.isNaN(precVal) ? undefined : precVal,
                isPrimaryKey,
                isRequired,
                defaultValue,
            };
        });
    };

    const modelEl = getByTag(doc, "WDMCDMODEL")[0];
    const diagramEl = getByTag(doc, "WDMCDDIAGRAM")[0];

    const modelName = modelEl?.getAttribute("NAME") || "MCD_Import";
    const diagramName = diagramEl?.getAttribute("NAME") || "Diagramme1";
    const author = modelEl ? getFirstText(modelEl, "AUTHOR") || undefined : undefined;
    const description = modelEl ? getFirstText(modelEl, "DESCRIPTION") || undefined : undefined;

    // Extraction des coordonnées depuis WDVIEWERS (LEFT / TOP)
    const viewerPosByObjId = new Map<string, { x: number; y: number }>();
    for (const vTag of ["WDVWMCDENTITY", "WDVWMCDRELATIONSHIP", "WDVWMCDINHERITANCEENT"]) {
        for (const vEl of getByTag(doc, vTag)) {
            const refEl = Array.from(vEl.children).find((c) => c.hasAttribute("REF"));
            const refId = refEl?.getAttribute("REF");
            const left = parseInt(getFirstText(vEl, "LEFT"), 10);
            const top = parseInt(getFirstText(vEl, "TOP"), 10);
            if (refId && !Number.isNaN(left) && !Number.isNaN(top)) {
                viewerPosByObjId.set(refId, { x: left, y: top });
            }
        }
    }

    const entityIdToName = new Map<string, string>();
    const entities: McdEntity[] = [];

    for (const entEl of getByTag(doc, "WDMCDENTITY")) {
        const id = entEl.getAttribute("ID");
        const name = entEl.getAttribute("NAME");
        if (!id || !name) continue;

        entityIdToName.set(id, name);
        const pos = viewerPosByObjId.get(id);
        entities.push({
            name,
            alias: getFirstText(entEl, "ALIAS") || undefined,
            x: pos?.x,
            y: pos?.y,
            attributes: parseProperties(entEl),
        });
    }

    const relations: McdRelation[] = [];

    for (const relEl of getByTag(doc, "WDMCDRELATIONSHIP")) {
        const id = relEl.getAttribute("ID");
        const name = relEl.getAttribute("NAME");
        if (!id || !name) continue;

        const linksContainer = directChildrenByTag(relEl, "WDMCDRELATIONSHIPLINKS")[0];
        const linkEls = linksContainer
            ? directChildrenByTag(linksContainer, "WDMCDRELATIONSHIPLINK").filter((l) => l.hasAttribute("ID"))
            : getByTag(relEl, "WDMCDRELATIONSHIPLINK").filter((l) => l.hasAttribute("ID"));

        if (linkEls.length >= 2) {
            const parsedLinks: McdRelationLink[] = linkEls.map((linkEl) => {
                const rawCard = getFirstText(linkEl, "CARDINALITY") as McdRelationLink["cardinality"];
                const cardinality: McdRelationLink["cardinality"] = ["0..1", "1..1", "0..n", "1..n"].includes(rawCard)
                    ? rawCard
                    : "0..n";
                const isRelativeId = getFirstText(linkEl, "ISRELATIVEIDENT") === "1";

                const targetEntEl = getByTag(linkEl, "WDMCDENTITY")[0];
                const targetRef = targetEntEl?.getAttribute("REF") || "";
                const entityName = targetEntEl?.getAttribute("NAME") || entityIdToName.get(targetRef) || "";

                return { entityName, cardinality, isRelativeId };
            });

            const pos = viewerPosByObjId.get(id);
            relations.push({
                name,
                alias: getFirstText(relEl, "ALIAS") || undefined,
                x: pos?.x,
                y: pos?.y,
                attributes: parseProperties(relEl),
                links: parsedLinks,
                constraintText: getFirstText(relEl, "CONSTRAINT") || undefined,
            });
        }
    }

    const inheritances: McdXmlInheritance[] = [];
    for (const inhEl of getByTag(doc, "WDMCDINHERITANCE")) {
        const id = inhEl.getAttribute("ID");
        const name = inhEl.getAttribute("NAME") || undefined;
        if (!id) continue;

        const opCode = getFirstText(inhEl, "OPERATOR") || "1";
        const transfoCode = getFirstText(inhEl, "TYPETRANSFO") || "0";
        const linksContainer = directChildrenByTag(inhEl, "WDMCDINHERITANCELINKS")[0];
        const linkEls = linksContainer ? directChildrenByTag(linksContainer, "WDMCDINHERITANCELINK") : [];

        let parentName = "";
        const childNames: string[] = [];
        for (const lEl of linkEls) {
            const isParent = getFirstText(lEl, "ISSURTYPE") === "1";
            const targetEntEl = getByTag(lEl, "WDMCDENTITY")[0];
            const targetRef = targetEntEl?.getAttribute("REF") || "";
            const entName = targetEntEl?.getAttribute("NAME") || entityIdToName.get(targetRef) || "";
            if (!entName) continue;
            if (isParent) parentName = entName;
            else childNames.push(entName);
        }

        if (parentName) {
            const pos = viewerPosByObjId.get(id);
            inheritances.push({
                name,
                parentName,
                childNames,
                constraint: WD_TO_INH_OPERATOR[opCode] ?? "XT",
                strategy: transfoCode === "1" ? "SINGLE_TABLE" : "JOINED",
                x: pos?.x,
                y: pos?.y,
            });
        }
    }

    // Extraction des CIF depuis <P:NOTE> du modèle
    let cifs: McdXmlCif[] = [];
    if (modelEl) {
        const modelNoteEl = directChildrenByTag(modelEl, "NOTE")[0];
        const noteText = modelNoteEl?.textContent || "";
        const startIdx = noteText.indexOf(CIF_MARKER_START);
        const endIdx = noteText.indexOf(CIF_MARKER_END);
        if (startIdx !== -1 && endIdx > startIdx) {
            try {
                const rawJson = noteText.slice(startIdx + CIF_MARKER_START.length, endIdx);
                const parsed = JSON.parse(rawJson);
                if (Array.isArray(parsed)) {
                    cifs = parsed;
                }
            } catch {
                // Ignore si la note a été éditée manuellement dans WinDesign
            }
        }
    }

    return {
        modelName,
        diagramName,
        author,
        description,
        entities,
        relations,
        inheritances,
        cifs,
    };
}
