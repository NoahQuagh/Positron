import type { McdDiagram } from "../../../types/mcd";

interface McdSvgLinksLayerProps {
    diagram: McdDiagram;
}

export function McdSvgLinksLayer({ diagram }: McdSvgLinksLayerProps) {
    return (
        <>
            {diagram.associations.map((assoc) =>
                assoc.links.map((link, idx) => {
                    const entity = diagram.entities.find((e) => e.id === link.entityId);
                    if (!entity) return null;

                    const entWidth = 210;
                    const entHeight = 46 + entity.attributes.length * 22;

                    const offset = idx * 8;
                    const cx1 = entity.x + entWidth / 2;
                    const cy1 = entity.y + entHeight / 2 + offset;
                    const cx2 = assoc.x + 65;
                    const cy2 = assoc.y + 22 + offset;

                    const dx = cx2 - cx1;
                    const dy = cy2 - cy1;
                    const dist = Math.hypot(dx, dy) || 1;
                    const ux = dx / dist;
                    const uy = dy / dist;

                    const halfW = entWidth / 2;
                    const halfH = entHeight / 2;
                    const tx = Math.abs(ux) > 0.001 ? halfW / Math.abs(ux) : Infinity;
                    const ty = Math.abs(uy) > 0.001 ? halfH / Math.abs(uy) : Infinity;
                    const edgeDist = Math.min(tx, ty);

                    const visibleDist = Math.max(0, dist - edgeDist - 45);
                    const labelOffset = edgeDist + Math.min(26, visibleDist * 0.5);

                    const labelX = cx1 + ux * labelOffset;
                    const labelY = cy1 + uy * labelOffset;
                    const cardText = link.isRelativeId ? `(${link.cardinality})` : link.cardinality;

                    return (
                        <g key={link.id}>
                            <line x1={cx1} y1={cy1} x2={cx2} y2={cy2} stroke="var(--color-line-assos)" strokeWidth={2} />
                            <rect
                                x={labelX - 18}
                                y={labelY - 10}
                                width={36}
                                height={18}
                                rx={4}
                                fill="var(--bg-cardinalite)"
                                stroke="var(--border-color-cardinalite)"
                            />
                            <text
                                x={labelX}
                                y={labelY + 3}
                                fill="var(--color-text-cardinalite)"
                                fontSize={11}
                                fontWeight="bold"
                                textAnchor="middle"
                            >
                                {cardText}
                            </text>
                        </g>
                    );
                })
            )}

            {/* Liens Héritages */}
            {(diagram.inheritances ?? []).map((inh) => {
                const parent = diagram.entities.find((e) => e.id === inh.parentId);
                if (!parent) return null;

                const tx = inh.x + 24;
                const ty = inh.y + 20;

                return (
                    <g key={inh.id}>
                        <line
                            x1={parent.x + 105}
                            y1={parent.y + 45}
                            x2={tx}
                            y2={ty}
                            stroke="var(--color-line-inheritances)"
                            strokeWidth={2}
                        />
                        {inh.childIds.map((cid) => {
                            const child = diagram.entities.find((e) => e.id === cid);
                            if (!child) return null;
                            return (
                                <line
                                    key={cid}
                                    x1={tx}
                                    y1={ty}
                                    x2={child.x + 105}
                                    y2={child.y + 45}
                                    stroke="var(--color-line-inheritances)"
                                    strokeWidth={2}
                                    strokeDasharray="4 3"
                                />
                            );
                        })}
                    </g>
                );
            })}

            {/* Liens Contraintes CIF */}
            {(diagram.cifs ?? []).map((cif) => {
                const cx = cif.x + 38;
                const cy = cif.y + 16;
                const strokeColor =
                    cif.kind === "CIF_UNICITE" ? "#0891b2" : cif.kind === "CIF_INTER_RELATION" ? "#d97706" : "#7c3aed";

                return (
                    <g key={cif.id}>
                        {cif.entityIds.map((eid) => {
                            const ent = diagram.entities.find((e) => e.id === eid);
                            if (!ent) return null;
                            return (
                                <line
                                    key={`cif_e_${eid}`}
                                    x1={cx}
                                    y1={cy}
                                    x2={ent.x + 105}
                                    y2={ent.y + 40}
                                    stroke={strokeColor}
                                    strokeWidth={1.75}
                                    strokeDasharray="5 4"
                                />
                            );
                        })}
                        {cif.associationIds.map((aid) => {
                            const assoc = diagram.associations.find((a) => a.id === aid);
                            if (!assoc) return null;
                            return (
                                <line
                                    key={`cif_a_${aid}`}
                                    x1={cx}
                                    y1={cy}
                                    x2={assoc.x + 65}
                                    y2={assoc.y + 22}
                                    stroke={strokeColor}
                                    strokeWidth={1.75}
                                    strokeDasharray="5 4"
                                />
                            );
                        })}
                    </g>
                );
            })}
        </>
    );
}