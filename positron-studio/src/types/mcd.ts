export type Cardinality = "0,1" | "1,1" | "0,n" | "1,n";

export type SqlBaseType =
    | "INT"
    | "BIGINT"
    | "SMALLINT"
    | "VARCHAR"
    | "CHAR"
    | "TEXT"
    | "BOOLEAN"
    | "DATE"
    | "DATETIME"
    | "TIMESTAMP"
    | "DECIMAL"
    | "FLOAT";

export type SqlAttributeType = string;

export type InheritanceConstraint = "XT" | "X" | "T" | "NONE";
export type InheritanceStrategy = "JOINED" | "SINGLE_TABLE";

export type CifKind = "CIF_UNICITE" | "CIF_INTER_RELATION" | "CIF_SPECIALISATION";

export interface McdAttribute {
    id: string;
    name: string;
    alias?: string;
    type: SqlAttributeType;
    length?: number;
    precision?: number;
    scale?: number;
    isPrimaryKey: boolean;
    isNullable: boolean;
    isUnique?: boolean;
    isAutoIncrement?: boolean;
    isUnsigned?: boolean;
    defaultValue?: string;
    checkExpression?: string;
}

export interface McdEntity {
    id: string;
    name: string;
    alias?: string;
    x: number;
    y: number;
    attributes: McdAttribute[];
}

export interface McdLink {
    id: string;
    entityId: string;
    cardinality: Cardinality;
    isRelativeId?: boolean;
}

export interface McdAssociation {
    id: string;
    name: string;
    alias?: string;
    x: number;
    y: number;
    attributes: McdAttribute[];
    links: McdLink[];
}

export interface McdInheritance {
    id: string;
    parentId: string;
    childIds: string[];
    constraint: InheritanceConstraint;
    strategy: InheritanceStrategy;
    x: number;
    y: number;
}

export interface McdCifConstraint {
    id: string;
    name: string;
    kind: CifKind;
    description?: string;
    /** IDs des entités concernées par la CIF */
    entityIds: string[];
    /** IDs des associations concernées (ex: CIF inter-relation) */
    associationIds: string[];
    /** Attributs ciblés pour une CIF d'unicité */
    attributeIds?: string[];
    x: number;
    y: number;
}

export interface McdCommentNote {
    id: string;
    view: "mcd" | "mld";
    title: string;
    content: string;
    color?: string;
    x: number;
    y: number;
}

export interface MldCartouche {
    visible: boolean;
    title: string;
    author: string;
    version: string;
    description: string;
    x: number;
    y: number;
}

export interface MldColumnOverride {
    name?: string;
    type?: SqlAttributeType;
    isNullable?: boolean;
    isUnique?: boolean;
    isUnsigned?: boolean;
    autoIncrement?: boolean;
    defaultValue?: string;
    checkExpression?: string;
    hidden?: boolean;
}

export interface MldColumn {
    key: string;
    name: string;
    type: SqlAttributeType;
    isPrimaryKey: boolean;
    isForeignKey: boolean;
    isNullable: boolean;
    isUnique?: boolean;
    isUnsigned?: boolean;
    autoIncrement?: boolean;
    defaultValue?: string;
    checkExpression?: string;
    references?: {
        targetTableId: string;
        table: string;
        column: string;
    };
}

export interface MldTableOverride {
    customName?: string;
    collapseJoinIntoEntityId?: string;
    columnOverrides?: Record<string, MldColumnOverride>;
    extraColumns?: MldColumn[];
}

export interface MldTable {
    id: string;
    name: string;
    sourceName: string;
    kind: "entity" | "join" | "inherited";
    x: number;
    y: number;
    columns: MldColumn[];
}

export interface McdDiagram {
    entities: McdEntity[];
    associations: McdAssociation[];
    inheritances?: McdInheritance[];
    cifs?: McdCifConstraint[];
    comments?: McdCommentNote[];
    mldCartouche?: MldCartouche;
    mldOverrides?: Record<string, MldTableOverride>;
}