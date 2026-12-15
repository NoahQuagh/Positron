
export type WinDesignDataType = 'VARCHAR' | 'INT' | 'DECIMAL' | 'DATE' | 'BOOLEAN';

export interface McdAttribute {
    name: string;
    type: WinDesignDataType;
    length?: number;
    precision?: number;
    isPrimaryKey?: boolean;
    isRequired?: boolean;
}

export interface McdEntity {
    name: string;
    attributes: McdAttribute[];
}

export interface McdRelationLink {
    entityName: string;
    cardinality: '0..1' | '1..1' | '0..n' | '1..n';
}

export interface McdRelation {
    name: string;
    links: [McdRelationLink, McdRelationLink];
}

export interface McdSchema {
    modelName: string;
    diagramName: string;
    author?: string;
    entities: McdEntity[];
    relations: McdRelation[];
}


const TYPE_MAP: Record<WinDesignDataType, { code: number; defaultLen: number; defaultPrec: number }> = {
    VARCHAR: { code: 0, defaultLen: 255, defaultPrec: 0 },
    INT: { code: 5, defaultLen: 4, defaultPrec: 0 },
    DECIMAL: { code: 7, defaultLen: 10, defaultPrec: 2 },
    DATE: { code: 11, defaultLen: 8, defaultPrec: 0 },
    BOOLEAN: { code: 1, defaultLen: 1, defaultPrec: 0 },
};

function sanitizeAscii(str: string): string {
    return str
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^\x00-\x7F]/g, '');
}

function getFormattedDate(): string {
    const d = new Date();
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}/${month}/${year}`;
}


export function generateWinDesignXml(schema: McdSchema): string {
    const dateStr = getFormattedDate();
    const author = sanitizeAscii(schema.author || 'WD_User');
    const modelName = sanitizeAscii(schema.modelName || 'MCD1');
    const diagramName = sanitizeAscii(schema.diagramName || 'Diagramme1');

    let idCounter = 2;
    const nextId = () => `M0.O${idCounter++}`;
    const nextViewId = (objId: string) => objId.replace('M0.O', 'M0.V');

    const entityMap = new Map<
        string,
        {
            id: string;
            cleanName: string;
            estimatedLength: number;
            attributes: Array<{ id: string; cleanName: string; attr: McdAttribute; typeInfo: { code: number; len: number; prec: number } }>;
            links: Array<{ linkName: string; linkId: string; relName: string; relId: string }>;
        }
    >();

    for (const entity of schema.entities) {
        const entId = nextId();
        const cleanName = sanitizeAscii(entity.name);
        let totalLength = 0;

        const attrs = entity.attributes.map((attr) => {
            const attrId = nextId();
            const mapped = TYPE_MAP[attr.type];
            const len = attr.length ?? mapped.defaultLen;
            const prec = attr.precision ?? mapped.defaultPrec;
            totalLength += len;

            return {
                id: attrId,
                cleanName: sanitizeAscii(attr.name),
                attr,
                typeInfo: { code: mapped.code, len, prec },
            };
        });

        entityMap.set(entity.name, {
            id: entId,
            cleanName,
            estimatedLength: totalLength,
            attributes: attrs,
            links: [],
        });
    }

    let patCounter = 1;
    const relationsData = schema.relations.map((rel) => {
        const relId = nextId();
        const cleanRelName = sanitizeAscii(rel.name);

        const links = rel.links.map((link) => {
            const targetEntity = entityMap.get(link.entityName);
            if (!targetEntity) {
                throw new Error(`Entite introuvable pour la relation "${rel.name}" : "${link.entityName}"`);
            }

            const linkId = nextId();
            const linkName = `Pat_${patCounter++}`;

            // Enregistrement du lien dans l'entité cible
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
                entityName: targetEntity.cleanName,
                entityId: targetEntity.id,
            };
        });

        return {
            id: relId,
            cleanName: cleanRelName,
            links,
        };
    });

    const entitiesXml = Array.from(entityMap.values())
        .map((ent) => {
            const propsXml = ent.attributes
                .map(
                    (p) => `          <O:WDMCDPROPERTY NAME="${p.cleanName}" ID="${p.id}">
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
            <P:ISIDENT>${p.attr.isPrimaryKey ? 1 : 0}</P:ISIDENT>
            <P:ISREQUIRED>${p.attr.isRequired || p.attr.isPrimaryKey ? 1 : 0}</P:ISREQUIRED>
            <P:OPTIONS/>
            <P:MINVALUE/>
            <P:MAXVALUE/>
            <P:DEFAULT/>
            <P:ISHISTORISABLE>0</P:ISHISTORISABLE>
            <P:DATATION>0</P:DATATION>
            <P:NBOCCURPRESERVED>0</P:NBOCCURPRESERVED>
            <P:ISSTABLE>${p.attr.isPrimaryKey ? 1 : 0}</P:ISSTABLE>
            <P:ISCALCUL>0</P:ISCALCUL>
            <P:ISCASE>0</P:ISCASE>
            <P:ISUPPER>0</P:ISUPPER>
            <P:ISLOWER>0</P:ISLOWER>
            <P:CONSTRAINTNAME/>
            <P:FORMAT/>
            <P:MULTIPLICITY/>
            <P:DATATYPE>
              <P:NAME>${p.typeInfo.code}</P:NAME>
              <P:TYPE>0</P:TYPE>
              <P:LENGTH>${p.typeInfo.len}</P:LENGTH>
              <P:PRECISION>${p.typeInfo.prec}</P:PRECISION>
            </P:DATATYPE>
            <P:TABLECODENAME/>
          </O:WDMCDPROPERTY>`
                )
                .join('\n');

            const entLinksXml =
                ent.links.length > 0
                    ? `<L:WDMCDRELATIONSHIPLINKS>\n${ent.links
                        .map(
                            (l) => `          <O:WDMCDRELATIONSHIPLINK NAME="${l.linkName}" REF="${l.linkId}">
            <O:WDMCDRELATIONSHIP NAME="${l.relName}" REF="${l.relId}"/>
          </O:WDMCDRELATIONSHIPLINK>`
                        )
                        .join('\n')}\n        </L:WDMCDRELATIONSHIPLINKS>`
                    : '<L:WDMCDRELATIONSHIPLINKS/>';

            return `      <O:WDMCDENTITY NAME="${ent.cleanName}" ID="${ent.id}">
        <P:ANNOTATION/>
        <P:NOTE/>
        <L:WDCARETENDUES/>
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
        <P:NBOCCUR>0</P:NBOCCUR>
        <P:ESTIMATEDLENGTH>${ent.estimatedLength}</P:ESTIMATEDLENGTH>
        <P:CALCULATEDLENGTH>${ent.estimatedLength}</P:CALCULATEDLENGTH>
        <P:ESTIMATEDVOL>0</P:ESTIMATEDVOL>
        <P:CALCULATEDVOL>0</P:CALCULATEDVOL>
        <P:ATTRIBUTEPREFIX/>
        <P:ISHISTORISABLE>0</P:ISHISTORISABLE>
        <P:DATATION>2</P:DATATION>
        <P:NBOCCURPRESERVED>0</P:NBOCCURPRESERVED>
        <L:WDMCDPROPERTIES>
${propsXml}
        </L:WDMCDPROPERTIES>
        ${entLinksXml}
      </O:WDMCDENTITY>`;
        })
        .join('\n\n');

    const relationsXml = relationsData
        .map((rel) => {
            const linksXml = rel.links
                .map(
                    (l) => `          <O:WDMCDRELATIONSHIPLINK NAME="${l.linkName}" ID="${l.linkId}">
            <P:ANNOTATION/>
            <P:NOTE/>
            <P:VISIBILITY>0</P:VISIBILITY>
            <P:MODIFIABLE>0</P:MODIFIABLE>
            <P:CONSTRAINT/>
            <P:DESCRIPTION/>
            <P:FLECHE_1>0</P:FLECHE_1>
            <P:FLECHE_2>0</P:FLECHE_2>
            <P:CARDINALITY>${l.cardinality}</P:CARDINALITY>
            <P:ISRELATIVEIDENT>0</P:ISRELATIVEIDENT>
            <P:ISLOCKED>0</P:ISLOCKED>
            <P:ISDEFINITIVE>0</P:ISDEFINITIVE>
            <P:ISESTIMATED>0</P:ISESTIMATED>
            <P:ESTIMATEDCARD>0</P:ESTIMATEDCARD>
            <O:WDMCDENTITY NAME="${l.entityName}" REF="${l.entityId}"/>
          </O:WDMCDRELATIONSHIPLINK>`
                )
                .join('\n');

            return `      <O:WDMCDRELATIONSHIP NAME="${rel.cleanName}" ID="${rel.id}">
        <P:ANNOTATION/>
        <P:NOTE/>
        <L:WDCARETENDUES/>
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
        <P:NBOCCUR>0</P:NBOCCUR>
        <P:ESTIMATEDLENGTH>0</P:ESTIMATEDLENGTH>
        <P:CALCULATEDLENGTH>0</P:CALCULATEDLENGTH>
        <P:ESTIMATEDVOL>0</P:ESTIMATEDVOL>
        <P:CALCULATEDVOL>0</P:CALCULATEDVOL>
        <P:ATTRIBUTEPREFIX/>
        <P:ISHISTORISABLE>0</P:ISHISTORISABLE>
        <P:DATATION>2</P:DATATION>
        <P:NBOCCURPRESERVED>0</P:NBOCCURPRESERVED>
        <L:WDMCDRELATIONSHIPLINKS>
${linksXml}
        </L:WDMCDRELATIONSHIPLINKS>
      </O:WDMCDRELATIONSHIP>`;
        })
        .join('\n\n');

    const diagramRefs: string[] = [];
    for (const ent of entityMap.values()) {
        diagramRefs.push(`          <O:WDMCDENTITY NAME="${ent.cleanName}" REF="${ent.id}"/>`);
    }
    for (const rel of relationsData) {
        diagramRefs.push(`          <O:WDMCDRELATIONSHIP NAME="${rel.cleanName}" REF="${rel.id}"/>`);
        for (const l of rel.links) {
            diagramRefs.push(`          <O:WDMCDRELATIONSHIPLINK NAME="${l.linkName}" REF="${l.linkId}">
            <O:WDMCDRELATIONSHIP NAME="${rel.cleanName}" REF="${rel.id}"/>
          </O:WDMCDRELATIONSHIPLINK>`);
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
        const left = startX + col * spacingX;
        const top = startY + row * spacingY;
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
        const c1 = entityCoords.get(rel.links[0].entityId)!;
        const c2 = entityCoords.get(rel.links[1].entityId)!;

        const relCx = Math.round((c1.cx + c2.cx) / 2);
        const relCy = Math.round((c1.cy + c2.cy) / 2);
        const relLeft = relCx - 45;
        const relRight = relCx + 45;
        const relTop = relCy - 22;
        const relBottom = relCy + 22;

        viewersXml.push(buildRelationViewerXml(rel.cleanName, rel.id, nextViewId(rel.id), relLeft, relTop, relRight, relBottom));

        // Traits de liaison
        rel.links.forEach((l, idx) => {
            const target = idx === 0 ? c1 : c2;
            const startPtX = target.cx < relCx ? relLeft : relRight;
            const endPtX = target.cx < relCx ? target.right : target.left;

            viewersXml.push(
                buildLinkViewerXml(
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

    return `<?xml version="1.0" encoding="ISO-8859-1"?>

<WDMODEL xmlns:M="HTTP://WWW.WIN-DESIGN.COM/XML/MODEL" xmlns:D="HTTP://WWW.WIN-DESIGN.COM/XML/DIAGRAM" xmlns:S="HTTP://WWW.WIN-DESIGN.COM/XML/STEREOTYPE" xmlns:O="HTTP://WWW.WIN-DESIGN.COM/XML/OBJET" xmlns:P="HTTP://WWW.WIN-DESIGN.COM/XML/PROPRIETE" xmlns:L="HTTP://WWW.WIN-DESIGN.COM/XML/LISTE" xmlns:X="HTTP://WWW.WIN-DESIGN.COM/XML/EXTENSION">
  <M:WDMCDMODEL NAME="${modelName}" ID="M0">
    <P:DESCRIPTION/>
    <P:WORKSPACE/>
    <P:AUTHOR>${author}</P:AUTHOR>
    <P:VERSION>1</P:VERSION>
    <P:FILENAME>${modelName}</P:FILENAME>
    <P:ANNOTATION/>
    <P:NOTE/>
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
${entitiesXml}

${relationsXml}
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
${diagramRefs.join('\n')}
        </L:WDOBJECTS>
        <L:WDVIEWERS>
${viewersXml.join('\n\n')}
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
            <O:WDMCDENTITY NAME="${name}" REF="${refId}"/>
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
            <O:WDMCDRELATIONSHIP NAME="${name}" REF="${refId}"/>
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

function buildLinkViewerXml(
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
    return `          <O:WDVWMGALINK ID="${viewId}">
            <O:WDMCDRELATIONSHIPLINK NAME="${linkName}" REF="${linkRefId}">
              <O:WDMCDRELATIONSHIP NAME="${relName}" REF="${relRefId}"/>
            </O:WDMCDRELATIONSHIPLINK>
            <O:WDMCDRELATIONSHIPLINK NAME="${linkName}" REF="${linkRefId}">
              <O:WDMCDRELATIONSHIP NAME="${relName}" REF="${relRefId}"/>
            </O:WDMCDRELATIONSHIPLINK>
            <P:TOP>${Math.min(y1, y2)}</P:TOP>
            <P:BOTTOM>${Math.max(y1, y2) + 1}</P:BOTTOM>
            <P:LEFT>${Math.min(x1, x2)}</P:LEFT>
            <P:RIGHT>${Math.max(x1, x2)}</P:RIGHT>
            <O:WDOPTGRAPH NAME="">
              <L:WDOPTGRAPHFILTRES/>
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
              </L:WDOPTGRAPHSTYLES>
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

const REVERSE_TYPE_MAP: Record<string, WinDesignDataType> = {
    '0': 'VARCHAR',
    '1': 'BOOLEAN',
    '5': 'INT',
    '7': 'DECIMAL',
    '11': 'DATE',
};

export function parseWinDesignXml(xmlContent: string): McdSchema {
    const parser = new DOMParser();
    const doc = parser.parseFromString(xmlContent, 'application/xml');

    const parserError = doc.querySelector('parsererror');
    if (parserError) {
        throw new Error('Fichier XML WinDesign invalide : ' + parserError.textContent);
    }

    const getByTag = (parent: Document | Element, localName: string): Element[] => {
        return Array.from(parent.getElementsByTagName('*')).filter(
            (el) => el.localName === localName || el.nodeName.endsWith(`:${localName}`)
        );
    };

    const getFirstText = (parent: Element, localName: string): string => {
        const el = getByTag(parent, localName)[0];
        return el?.textContent?.trim() || '';
    };

    const modelEl = getByTag(doc, 'WDMCDMODEL')[0];
    const diagramEl = getByTag(doc, 'WDMCDDIAGRAM')[0];

    const modelName = modelEl?.getAttribute('NAME') || 'MCD_Import';
    const diagramName = diagramEl?.getAttribute('NAME') || 'Diagramme1';

    const entityIdToName = new Map<string, string>();
    const entities: McdEntity[] = [];

    for (const entEl of getByTag(doc, 'WDMCDENTITY')) {
        const id = entEl.getAttribute('ID');
        const name = entEl.getAttribute('NAME');
        if (!id || !name) continue;

        entityIdToName.set(id, name);

        const attributes: McdAttribute[] = getByTag(entEl, 'WDMCDPROPERTY').map((propEl) => {
            const attrName = propEl.getAttribute('NAME') || 'attribut';
            const isPrimaryKey = getFirstText(propEl, 'ISIDENT') === '1';
            const isRequired = getFirstText(propEl, 'ISREQUIRED') === '1';

            const dataTypeEl = getByTag(propEl, 'DATATYPE')[0];
            const typeCode = dataTypeEl ? getFirstText(dataTypeEl, 'NAME') : '0';
            const lengthVal = dataTypeEl ? parseInt(getFirstText(dataTypeEl, 'LENGTH'), 10) : undefined;
            const precVal = dataTypeEl ? parseInt(getFirstText(dataTypeEl, 'PRECISION'), 10) : undefined;

            return {
                name: attrName,
                type: REVERSE_TYPE_MAP[typeCode] || 'VARCHAR',
                length: isNaN(lengthVal as number) ? undefined : lengthVal,
                precision: isNaN(precVal as number) ? undefined : precVal,
                isPrimaryKey,
                isRequired,
            };
        });

        entities.push({ name, attributes });
    }

    const relations: McdRelation[] = [];

    for (const relEl of getByTag(doc, 'WDMCDRELATIONSHIP')) {
        const id = relEl.getAttribute('ID');
        const name = relEl.getAttribute('NAME');
        if (!id || !name) continue;

        const linkEls = getByTag(relEl, 'WDMCDRELATIONSHIPLINK').filter((l) => l.hasAttribute('ID'));
        if (linkEls.length >= 2) {
            const parsedLinks = linkEls.slice(0, 2).map((linkEl) => {
                const rawCard = getFirstText(linkEl, 'CARDINALITY') as McdRelationLink['cardinality'];
                const cardinality: McdRelationLink['cardinality'] = ['0..1', '1..1', '0..n', '1..n'].includes(rawCard)
                    ? rawCard
                    : '0..n';

                const targetEntEl = getByTag(linkEl, 'WDMCDENTITY')[0];
                const targetRef = targetEntEl?.getAttribute('REF') || '';
                const entityName = targetEntEl?.getAttribute('NAME') || entityIdToName.get(targetRef) || '';

                return { entityName, cardinality };
            });

            relations.push({
                name,
                links: [parsedLinks[0], parsedLinks[1]],
            });
        }
    }

    return {
        modelName,
        diagramName,
        entities,
        relations,
    };
}
