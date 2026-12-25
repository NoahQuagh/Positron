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

/**
 * CIF_UNICITE        : CIF sur une association (cours ch.2) — les entités "déterminantes" fixent l'entité déterminée.
 * CIF_INTER_RELATION : contrainte entre associations (cours ch.3/4) — opérateur X, S, T, XT ou I.
 * CIF_SPECIALISATION : OBSOLÈTE — la contrainte de spécialisation (X/T/XT) se règle sur l'héritage.
 */
export type CifKind = "CIF_UNICITE" | "CIF_INTER_RELATION" | "CIF_SPECIALISATION";

/** Opérateurs des contraintes inter-associations (cours ch.3 et 4). */
export type InterAssociationOperator = "X" | "S" | "T" | "XT" | "I";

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
    /** @deprecated ancienne CIF d'unicité par attributs (non reprise dans le cours) */
    attributeIds?: string[];
    /**
     * CIF_INTER_RELATION : opérateur de la contrainte.
     * Pour "I" (inclusion) : associationIds[0] = association source, associationIds[1] = association cible.
     * entityIds = "portée" : entités communes aux associations (vide = toutes les entités communes).
     * CIF_UNICITE : voir targetEntityId.
     */
    operator?: InterAssociationOperator;
    /**
     * CIF_UNICITE : entité CIBLE (la flèche du schéma). entityIds = entités sources (traits pleins),
     * associationIds[0] = l'association (trait pointillé).
     * CIF_INTER_RELATION : non utilisé.
     */
    targetEntityId?: string;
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