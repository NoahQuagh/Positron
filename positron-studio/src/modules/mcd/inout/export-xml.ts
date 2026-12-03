import {generateWinDesignXml, type McdSchema, type WinDesignDataType} from './../generator/xmlGenerator.ts';

function convertEditorToMcdSchema(editorData: any): McdSchema {
    const mapType = (rawType: string): WinDesignDataType => {
        const t = (rawType || '').toUpperCase();
        if (t.includes('INT') || t.includes('NUMBER')) return 'INT';
        if (t.includes('FLOAT') || t.includes('DEC') || t.includes('DOUBLE')) return 'DECIMAL';
        if (t.includes('DATE') || t.includes('TIME')) return 'DATE';
        if (t.includes('BOOL')) return 'BOOLEAN';
        return 'VARCHAR';
    };

    return {
        modelName: editorData.name || 'MCD1',
        diagramName: 'Diagramme1',
        entities: (editorData.entities || []).map((ent: any) => ({
            name: ent.name,
            attributes: (ent.attributes || []).map((attr: any) => ({
                name: attr.name,
                type: mapType(attr.type),
                length: attr.length,
                isPrimaryKey: Boolean(attr.isPrimaryKey || attr.pk || attr.isId),
                isRequired: Boolean(attr.isRequired || attr.notNull),
            })),
        })),
        relations: (editorData.relations || []).map((rel: any) => ({
            name: rel.name || 'Associer',
            links: [
                {
                    entityName: rel.sourceEntity,
                    cardinality: rel.sourceCardinality || '0..n',
                },
                {
                    entityName: rel.targetEntity,
                    cardinality: rel.targetCardinality || '1..1',
                },
            ],
        })),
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