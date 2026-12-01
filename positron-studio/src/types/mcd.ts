export type Cardinality = "0,1" | "1,1" | "0,n" | "1,n";

export type InheritanceConstraint = "NONE" | "X" | "T" | "XT";
export type InheritanceStrategy = "JOINED" | "SINGLE_TABLE";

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
    alias?: string; // Préfixe SQL : alias_nom (invisible sur le MCD)
    type: SqlAttributeType;
    isPrimaryKey: boolean;
    isNullable: boolean;
    isUnique?: boolean;
}

export interface McdEntity {
    id: string;
    name: string;
    alias?: string; // Préfixe table SQL : alias_nom (invisible sur le MCD)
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
    alias?: string; // Préfixe FK ou table de jointure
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

// Surcharges manuelles éditables directement dans la vue MLD
export interface MldTableOverride {
    customName?: string;
    /** Pour une association N-N : permet d'éviter la table de jointure en migrant la FK dans cette entité cible */
    collapseJoinIntoEntityId?: string;
    /** Colonnes renommées ou modifiées en MLD (clé = nom généré d'origine) */
    columnOverrides?: Record<
        string,
        {
            name?: string;
            type?: string;
            isNullable?: boolean;
            isUnique?: boolean;
            hidden?: boolean;
        }
    >;
    /** Colonnes purement physiques ajoutées uniquement au niveau MLD (ex: created_at) */
    extraColumns?: MldColumn[];
}

export interface McdDiagram {
    entities: McdEntity[];
    associations: McdAssociation[];
    inheritances: McdInheritance[];
    mldOverrides?: Record<string, MldTableOverride>; // clé = id de la table MLD (entity.id ou assoc.id)
}

export interface MldColumn {
    key: string; // Identifiant stable de la colonne avant renommage MLD
    name: string;
    type: string;
    isPrimaryKey: boolean;
    isForeignKey: boolean;
    isNullable: boolean;
    isUnique?: boolean;
    autoIncrement?: boolean;
    references?: {
        targetTableId: string;
        table: string;
        column: string;
    };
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