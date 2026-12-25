import type {
    CifKind,
    InterAssociationOperator,
    McdAssociation,
    McdCifConstraint,
} from "../../../types/mcd";

export interface CifKindMeta {
    short: string;
    color: string;
    label: string;
}

export const CIF_KIND_META: Record<CifKind, CifKindMeta> = {
    CIF_UNICITE: { short: "CIF", color: "#0891b2", label: "CIF sur association (unicité)" },
    CIF_INTER_RELATION: { short: "X", color: "#ca8a04", label: "Contrainte inter-associations" },
    CIF_SPECIALISATION: { short: "CIF-S", color: "#7c3aed", label: "CIF sur spécialisation (obsolète)" },
};

export interface InterOperatorMeta {
    label: string;
    description: string;
}

/** Définitions reprises du cours (chapitres 3 et 4). */
export const INTER_OPERATORS: Record<InterAssociationOperator, InterOperatorMeta> = {
    X: {
        label: "X — Exclusivité",
        description: "Une occurrence de l'entité pivot ne peut participer qu'à une seule des associations (pas à plusieurs, éventuellement à aucune).",
    },
    S: {
        label: "S — Simultanéité",
        description: "Une occurrence de l'entité pivot participe de façon simultanée à toutes les associations (ou à aucune).",
    },
    T: {
        label: "T — Totalité",
        description: "Toute occurrence de l'entité pivot participe au moins à l'une des associations.",
    },
    XT: {
        label: "XT — Exclusivité et totalité",
        description: "Toute occurrence de l'entité pivot participe à une et une seule des associations (pas les deux, mais au moins une).",
    },
    I: {
        label: "I — Inclusion",
        description: "La participation à l'association source implique la participation à l'association cible (contrainte de sous-ensemble).",
    },
};

export const INTER_OPERATOR_ORDER: InterAssociationOperator[] = ["X", "S", "T", "XT", "I"];

const KNOWN_KINDS = Object.keys(CIF_KIND_META) as CifKind[];

/**
 * Rend une CIF exploitable même si elle est corrompue.
 * (Un ancien bug de drag écrasait `kind` par "cif" dans les diagrammes enregistrés.)
 */
export function normalizeCif(cif: McdCifConstraint): McdCifConstraint {
    const kindOk = KNOWN_KINDS.includes(cif.kind);
    const kind: CifKind = kindOk ? cif.kind : cif.associationIds.length >= 2 ? "CIF_INTER_RELATION" : "CIF_UNICITE";
    const operator = kind === "CIF_INTER_RELATION" ? cif.operator ?? "X" : cif.operator;
    const entityIds = Array.from(new Set(cif.entityIds ?? []));
    const rawAssocs = cif.associationIds ?? [];
    const associationIds =
        kind === "CIF_INTER_RELATION" && operator === "I"
            ? rawAssocs.slice(0, 2)
            : Array.from(new Set(rawAssocs.filter(Boolean)));
    const targetEntityId =
        kind === "CIF_UNICITE" && cif.targetEntityId && !entityIds.includes(cif.targetEntityId)
            ? cif.targetEntityId
            : undefined;
    return {
        ...cif,
        kind,
        operator,
        entityIds,
        associationIds,
        targetEntityId,
    };
}

/** Texte du badge affiché dans le rond (lettre de l'opérateur pour une contrainte inter-associations). */
export function cifBadge(cif: McdCifConstraint): { text: string; color: string; label: string } {
    const c = normalizeCif(cif);
    const meta = CIF_KIND_META[c.kind];
    if (c.kind === "CIF_INTER_RELATION") {
        const op = c.operator ?? "X";
        return { text: op, color: meta.color, label: `${meta.label} — ${INTER_OPERATORS[op].label}` };
    }
    return { text: meta.short, color: meta.color, label: meta.label };
}

/** Change le type d'une CIF en conservant ce qui reste cohérent. */
export function retargetCifKind(cif: McdCifConstraint, kind: CifKind): McdCifConstraint {
    if (kind === "CIF_UNICITE") {
        return { ...cif, kind, operator: undefined, associationIds: cif.associationIds.slice(0, 1), entityIds: [], targetEntityId: undefined };
    }
    if (kind === "CIF_INTER_RELATION") {
        return { ...cif, kind, operator: cif.operator ?? "X", entityIds: [], targetEntityId: undefined };
    }
    return { ...cif, kind, operator: undefined, targetEntityId: undefined };
}

/** Entités reliées à une association. */
export function entityIdsOfAssociation(assoc: McdAssociation | undefined): string[] {
    return assoc ? assoc.links.map((l) => l.entityId) : [];
}

/** Entités communes à TOUTES les associations données (le "pivot" / la "portée" du cours). */
export function commonEntityIds(associations: McdAssociation[]): string[] {
    if (associations.length === 0) return [];
    const [first, ...rest] = associations;
    return Array.from(new Set(first.links.map((l) => l.entityId))).filter((id) =>
        rest.every((a) => a.links.some((l) => l.entityId === id))
    );
}

/** Résout les associations valides d'une contrainte inter-associations (en conservant l'ordre source -> cible pour I). */
export function resolveInterAssociations(
    cif: McdCifConstraint,
    allAssociations: McdAssociation[]
): McdAssociation[] {
    const byId = new Map(allAssociations.map((a) => [a.id, a]));
    if (cif.operator === "I") {
        const src = cif.associationIds[0] ? byId.get(cif.associationIds[0]) : undefined;
        const tgt = cif.associationIds[1] ? byId.get(cif.associationIds[1]) : undefined;
        const out: McdAssociation[] = [];
        if (src) out.push(src);
        if (tgt && tgt.id !== src?.id) out.push(tgt);
        return out;
    }
    return Array.from(new Set(cif.associationIds))
        .map((id) => byId.get(id))
        .filter((a): a is McdAssociation => Boolean(a));
}

/** Résout la portée effective (entités pivots) d'une contrainte inter-associations. */
export function resolveInterScope(cif: McdCifConstraint, assocs: McdAssociation[]): string[] {
    if (assocs.length < 2) return cif.entityIds;
    const common = commonEntityIds(assocs);
    const filtered = cif.entityIds.filter((id) => common.includes(id));
    return filtered.length > 0 ? filtered : common;
}
