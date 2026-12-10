import {
    generateWinDesignXml,
    WD_CONSTRAINT_TO_OPERATOR,
    type McdSchema,
    type WdInheritanceConstraint,
    type WinDesignDataType,
} from '../generator/xmlGenerator.ts';

type WdCard = '0..1' | '1..1' | '0..n' | '1..n';

function mapType(rawType: string): WinDesignDataType {
    const t = (rawType || '').toUpperCase();
    if (t.includes('INT') || t.includes('NUMBER')) return 'INT';
    if (t.includes('FLOAT') || t.includes('DEC') || t.includes('DOUBLE')) return 'DECIMAL';
    if (t.includes('DATE') || t.includes('TIME')) return 'DATE';
    if (t.includes('BOOL')) return 'BOOLEAN';
    return 'VARCHAR';
}

// "0,n" (éditeur) -> "0..n" (WinDesign)
function toWdCard(card: string | undefined, fallback: WdCard): WdCard {
    const c = (card || '').replace(',', '..').trim();
    return (['0..1', '1..1', '0..n', '1..n'] as string[]).includes(c) ? (c as WdCard) : fallback;
}

function convertEditorToMcdSchema(editorData: any): McdSchema {
    const entities: any[] = editorData.entities || [];
    const idToName = new Map<string, string>(entities.map((e) => [e.id, e.name]));

    // Associations de l'éditeur (McdDiagram.associations + links) ; ancien format `relations` toléré
    const relations: McdSchema['relations'] = [];

    for (const assoc of editorData.associations || []) {
        const links = (assoc.links || []).filter((l: any) => idToName.has(l.entityId));
        if (links.length < 2) continue; // WinDesign (schéma actuel) : 2 pattes max gérées
        relations.push({
            name: assoc.name || 'Associer',
            links: [
                { entityName: idToName.get(links[0].entityId)!, cardinality: toWdCard(links[0].cardinality, '0..n') },
                { entityName: idToName.get(links[1].entityId)!, cardinality: toWdCard(links[1].cardinality, '1..1') },
            ],
        });
    }

    for (const rel of editorData.relations || []) {
        relations.push({
            name: rel.name || 'Associer',
            links: [
                { entityName: rel.sourceEntity, cardinality: toWdCard(rel.sourceCardinality, '0..n') },
                { entityName: rel.targetEntity, cardinality: toWdCard(rel.targetCardinality, '1..1') },
            ],
        });
    }

    const inheritances: NonNullable<McdSchema['inheritances']> = [];
    (editorData.inheritances || []).forEach((inh: any, idx: number) => {
        const parent = idToName.get(inh.parentId);
        const children = (inh.childIds || []).map((id: string) => idToName.get(id)).filter(Boolean) as string[];
        if (!parent || children.length === 0) return;
        inheritances.push({
            name: `Her_${idx + 1}`,
            parent,
            children,
            operator: WD_CONSTRAINT_TO_OPERATOR[inh.constraint as WdInheritanceConstraint] ?? 1,
        });
    });

    return {
        modelName: editorData.name || 'MCD1',
        diagramName: 'Diagramme1',
        entities: entities.map((ent: any) => {
            return {
                name: ent.name,
                attributes: (ent.attributes || []).map((attr: any) => {
                    const type = mapType(attr.type);
                    return {
                        name: attr.name,
                        type,
                        length: attr.length,
                        precision: type === 'DECIMAL' ? (attr.scale ?? attr.precision) : undefined,
                        isPrimaryKey: Boolean(attr.isPrimaryKey || attr.pk || attr.isId),
                        isRequired: attr.isNullable === false || Boolean(attr.isRequired || attr.notNull),
                    };
                }),
            };
        }),
        relations,
        inheritances,
    };
}

export function downloadWinDesignXml(editorData: any, filename = 'diagramme_windesign.xml'): void {
    const schema = convertEditorToMcdSchema(editorData);
    const xmlContent = generateWinDesignXml(schema);

    const bytes = new Uint8Array(xmlContent.length);
    for (let i = 0; i < xmlContent.length; i++) {
        bytes[i] = xmlContent.charCodeAt(i) & 0xff;
    }

    const blob = new Blob([bytes], { type: 'application/xml;charset=iso-8859-1' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}