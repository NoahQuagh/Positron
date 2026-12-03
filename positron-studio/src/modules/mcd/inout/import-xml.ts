import { parseWinDesignXml, type McdSchema } from './../generator/xmlGenerator.ts';

function convertMcdSchemaToEditor(schema: McdSchema): any {
    return {
        name: schema.modelName,
        entities: schema.entities.map((ent, idx) => ({
            id: `ent_${idx + 1}`,
            name: ent.name,
            attributes: ent.attributes.map((attr, aIdx) => ({
                id: `attr_${idx}_${aIdx}`,
                name: attr.name,
                type: attr.type,
                length: attr.length,
                isPrimaryKey: Boolean(attr.isPrimaryKey),
                isRequired: Boolean(attr.isRequired),
            })),
        })),
        relations: schema.relations.map((rel, idx) => ({
            id: `rel_${idx + 1}`,
            name: rel.name,
            sourceEntity: rel.links[0].entityName,
            sourceCardinality: rel.links[0].cardinality,
            targetEntity: rel.links[1].entityName,
            targetCardinality: rel.links[1].cardinality,
        })),
    };
}

export function importWinDesignXml(file: File): Promise<any> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();

        reader.onload = (event) => {
            try {
                const xmlText = event.target?.result as string;
                const mcdSchema = parseWinDesignXml(xmlText);
                const editorData = convertMcdSchemaToEditor(mcdSchema);
                resolve(editorData);
            } catch (err) {
                reject(err);
            }
        };

        reader.onerror = () => reject(new Error('Impossible de lire le fichier XML.'));

        reader.readAsText(file, 'ISO-8859-1');
    });
}