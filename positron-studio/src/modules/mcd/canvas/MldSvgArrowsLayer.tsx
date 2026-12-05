import type { MldTable } from "../../../types/mcd";

interface MldSvgArrowsLayerProps {
    tables: MldTable[];
}

export function MldSvgArrowsLayer({ tables }: MldSvgArrowsLayerProps) {
    return (
        <>
            <defs>
                <marker id="mld-arrow" markerWidth="10" markerHeight="10" refX="8" refY="3" orient="auto">
                    <path d="M0,0 L0,6 L9,3 z" fill="#f59e0b" />
                </marker>
            </defs>

            {tables.map((sourceTable) =>
                sourceTable.columns.map((col, idx) => {
                    if (!col.isForeignKey || !col.references) return null;
                    const targetTable = tables.find((t) => t.id === col.references!.targetTableId);
                    if (!targetTable) return null;

                    const x1 = sourceTable.x + 125;
                    const y1 = sourceTable.y + 42 + idx * 14;
                    const x2 = targetTable.x + 125;
                    const y2 = targetTable.y + 24;

                    const midX = (x1 + x2) / 2;
                    const midY = (y1 + y2) / 2;
                    const pathData = `M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`;
                    const labelWidth = Math.max(44, col.name.length * 7.5 + 14);
                    const labelHeight = 20;

                    return (
                        <g key={`${sourceTable.id}-${col.key}`}>
                            <path d={pathData} fill="none" stroke="var(--color-line-assos-mld)" strokeWidth={2} markerEnd="url(#mld-arrow)" />

                            <rect
                                x={midX - labelWidth / 2}
                                y={midY - labelHeight / 2}
                                width={labelWidth}
                                height={labelHeight}
                                rx={4}
                                fill="var(--bg-line-assos-mld)"
                                stroke="var(--border-color-line-assos-mld)"
                                strokeWidth={1}
                            />
                            <text
                                x={midX}
                                y={midY + 4}
                                fill="var(--color-text-line-assos-mld)"
                                fontSize={12}
                                fontFamily="monospace"
                                textAnchor="middle"
                            >
                                {col.name}
                            </text>
                        </g>
                    );
                })
            )}
        </>
    );
}