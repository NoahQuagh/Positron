export type Cardinality = "0,1" | "1,1" | "0,n" | "1,n";

export type SqlAttributeType =
    | "INT"
    | "BIGINT"
    | "VARCHAR(255)"
    | "TEXT"
    | "BOOLEAN"
    | "DATE"
    | "DATETIME"
    | "DECIMAL(10,2)";

export interface McdAttribute {
    id: string;
    name: string;
    type: SqlAttributeType;
    isPrimaryKey: boolean;
    isNullable: boolean;
}

export interface McdEntity {
    id: string;
    name: string;
    x: number;
    y: number;
    attributes: McdAttribute[];
}

export interface McdLink {
    id: string;
    entityId: string;
    cardinality: Cardinality;
}

export interface McdAssociation {
    id: string;
    name: string;
    x: number;
    y: number;
    attributes: McdAttribute[];
    links: McdLink[];
}

export interface McdDiagram {
    entities: McdEntity[];
    associations: McdAssociation[];
}