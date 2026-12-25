import type { McdAssociation, McdDiagram, McdEntity } from "../../../types/mcd.ts";
import { CIF_NODE_SIZE } from "../node/McdCifNode.tsx";
import { cifBadge, normalizeCif, resolveInterAssociations, resolveInterScope } from "../constants/cifMeta.ts";

interface Shape {
    cx: number;
    cy: number;
    w: number;
    h: number;
    ellipse: boolean;
}

// Mêmes dimensions que celles utilisées pour la sélection au lasso (useMcdSelection)
const entityShape = (e: McdEntity): Shape => {
    const h = 46 + e.attributes.length * 22;
    return { cx: e.x + 105, cy: e.y + h / 2, w: 210, h, ellipse: false };
};
const assocShape = (a: McdAssociation): Shape => {
    const h = a.attributes.length > 0 ? 64 : 42;
    return { cx: a.x + 65, cy: a.y + h / 2, w: 130, h, ellipse: true };
};

/** Point où le segment centre -> (tx,ty) coupe le contour de la forme. */
function borderPoint(s: Shape, tx: number, ty: number) {
    const dx = tx - s.cx;
    const dy = ty - s.cy;
    if (dx === 0 && dy === 0) return { x: s.cx, y: s.cy };
    const k = s.ellipse
        ? 1 / Math.sqrt((dx / (s.w / 2)) ** 2 + (dy / (s.h / 2)) ** 2)
        : Math.min(s.w / 2 / Math.abs(dx || 1e-9), s.h / 2 / Math.abs(dy || 1e-9));
    return { x: s.cx + dx * k, y: s.cy + dy * k };
}

interface Segment {
    key: string;
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    dashed: boolean;
    arrow: boolean;
    color: string;
}

interface McdCifLinksLayerProps {
    diagram: McdDiagram;
}

/**
 * Traits des CIF, comme dans le cours :
 *  - CIF sur association : pointillé vers l'association, traits pleins vers les entités sources,
 *    flèche vers l'entité cible.
 *  - Contrainte inter-associations : traits pleins vers les associations (flèche vers la cible pour I),
 *    pointillé vers les entités de la portée (pivot).
 */
export function McdCifLinksLayer({ diagram }: McdCifLinksLayerProps) {
    const segments: Segment[] = [];

    for (const raw of diagram.cifs ?? []) {
        const cif = normalizeCif(raw);
        const color = cifBadge(cif).color;
        const circle: Shape = { cx: cif.x + CIF_NODE_SIZE / 2, cy: cif.y + CIF_NODE_SIZE / 2, w: CIF_NODE_SIZE, h: CIF_NODE_SIZE, ellipse: true };

        const link = (key: string, target: Shape, dashed: boolean, arrow: boolean) => {
            const p1 = borderPoint(circle, target.cx, target.cy);
            const p2 = borderPoint(target, circle.cx, circle.cy);
            segments.push({ key: `${cif.id}:${key}`, x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, dashed, arrow, color });
        };

        const entity = (id: string) => diagram.entities.find((e) => e.id === id);
        const assoc = (id: string) => diagram.associations.find((a) => a.id === id);

        if (cif.kind === "CIF_UNICITE") {
            const a = assoc(cif.associationIds[0] ?? "");
            if (a) link(`assoc:${a.id}`, assocShape(a), true, false);
            const legIds = a ? new Set(a.links.map((l) => l.entityId)) : null;

            for (const id of cif.entityIds) {
                if (legIds && !legIds.has(id)) continue;
                const e = entity(id);
                if (e) link(`src:${id}`, entityShape(e), false, false);
            }
            const t =
                cif.targetEntityId && (!legIds || legIds.has(cif.targetEntityId))
                    ? entity(cif.targetEntityId)
                    : undefined;
            if (t) link(`tgt:${t.id}`, entityShape(t), false, true);
        } else {
            const assocs = resolveInterAssociations(cif, diagram.associations);
            if (cif.operator === "I") {
                const srcAssoc = cif.associationIds[0] ? assoc(cif.associationIds[0]) : undefined;
                const tgtAssoc = cif.associationIds[1] ? assoc(cif.associationIds[1]) : undefined;
                if (srcAssoc) link(`assoc:src:${srcAssoc.id}`, assocShape(srcAssoc), false, false);
                if (tgtAssoc && tgtAssoc.id !== srcAssoc?.id) {
                    link(`assoc:tgt:${tgtAssoc.id}`, assocShape(tgtAssoc), false, true);
                }
            } else {
                assocs.forEach((a) => link(`assoc:${a.id}`, assocShape(a), false, false));
            }

            const scope = resolveInterScope(cif, assocs);
            for (const id of scope) {
                const e = entity(id);
                if (e) link(`pivot:${id}`, entityShape(e), true, false);
            }
        }
    }

    const colors = Array.from(new Set(segments.map((s) => s.color)));

    return (
        <g>
            <defs>
                {colors.map((c) => (
                    <marker
                        key={c}
                        id={`cif-arrow-${c.replace("#", "")}`}
                        viewBox="0 0 10 10"
                        refX="9"
                        refY="5"
                        markerWidth="9"
                        markerHeight="9"
                        orient="auto"
                    >
                        <path d="M0,0 L10,5 L0,10 z" fill={c} />
                    </marker>
                ))}
            </defs>
            {segments.map((s) => (
                <line
                    key={s.key}
                    x1={s.x1}
                    y1={s.y1}
                    x2={s.x2}
                    y2={s.y2}
                    stroke={s.color}
                    strokeWidth={1.8}
                    strokeDasharray={s.dashed ? "6 5" : undefined}
                    markerEnd={s.arrow ? `url(#cif-arrow-${s.color.replace("#", "")})` : undefined}
                />
            ))}
        </g>
    );
}
