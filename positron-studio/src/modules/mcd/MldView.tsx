import { useRef, type PointerEvent } from "react";
import type { MldTable } from "../../types/mcd";

interface MldViewProps {
    tables: MldTable[];
    selectedTableId: string | null;
    onSelectTable: (id: string | null) => void;
    onMoveTable: (id: string, x: number, y: number) => void;
}

export function MldView({ tables, selectedTableId, onSelectTable, onMoveTable }: MldViewProps) {
    const draggingRef = useRef<{
        id: string;
        offsetX: number;
        offsetY: number;
    } | null>(null);

    const handlePointerDown = (e: PointerEvent<HTMLDivElement>, table: MldTable) => {
        e.stopPropagation();
        onSelectTable(table.id);
        draggingRef.current = {
            id: table.id,
            offsetX: e.clientX - table.x,
            offsetY: e.clientY - table.y,
        };
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    };

    const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
        const drag = draggingRef.current;
        if (!drag) return;
        onMoveTable(
            drag.id,
            Math.max(10, e.clientX - drag.offsetX),
            Math.max(10, e.clientY - drag.offsetY)
        );
    };

    const handlePointerUp = () => {
        draggingRef.current = null;
    };

    if (tables.length === 0) {
        return (
            <div style={{ height: "100%", display: "grid", placeItems: "center", color: "#71717a" }}>
                Aucune table logique générée. Ajoutez des entités dans la vue MCD.
            </div>
        );
    }

    return (
        <div
            onClick={() => onSelectTable(null)}
            style={{
                width: "100%",
                height: "100%",
                position: "relative",
                overflow: "auto",
                backgroundImage: "radial-gradient(#27272a 1px, transparent 1px)",
                backgroundSize: "20px 20px",
            }}
        >
            {/* Calque SVG des relations entre tables (FK -> PK) */}
            <svg style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}>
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

                        // Courbe de Bézier douce entre la FK et la table cible
                        const midX = (x1 + x2) / 2;
                        const pathData = `M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`;

                        return (
                            <g key={`${sourceTable.id}-${col.key}`}>
                                <path
                                    d={pathData}
                                    fill="none"
                                    stroke="#f59e0b"
                                    strokeWidth={2}
                                    markerEnd="url(#mld-arrow)"
                                />
                                <text
                                    x={midX}
                                    y={(y1 + y2) / 2 - 6}
                                    fill="#fde68a"
                                    fontSize={10}
                                    fontFamily="monospace"
                                    textAnchor="middle"
                                >
                                    {col.name}
                                </text>
                            </g>
                        );
                    })
                )}
            </svg>

            {/* Tables MLD déplaçables */}
            {tables.map((table) => {
                const isSelected = selectedTableId === table.id;
                const badgeColor =
                    table.kind === "join"
                        ? "#7c3aed"
                        : table.kind === "inherited"
                            ? "#0891b2"
                            : "#2563eb";
                const badgeLabel =
                    table.kind === "join"
                        ? "Jointure"
                        : table.kind === "inherited"
                            ? "Héritage"
                            : "Table";

                return (
                    <div
                        key={table.id}
                        onPointerDown={(e) => handlePointerDown(e, table)}
                        onPointerMove={handlePointerMove}
                        onPointerUp={handlePointerUp}
                        onClick={(e) => e.stopPropagation()}
                        style={{
                            position: "absolute",
                            left: table.x,
                            top: table.y,
                            width: 250,
                            borderRadius: 8,
                            background: "#18181b",
                            border: `2px solid ${isSelected ? "#f59e0b" : "#3f3f46"}`,
                            boxShadow: "0 8px 20px rgba(0,0,0,0.45)",
                            cursor: "grab",
                            userSelect: "none",
                        }}
                    >
                        <div style={{ padding: "8px 10px", background: "#27272a", borderTopLeftRadius: 6, borderTopRightRadius: 6, borderBottom: "1px solid #3f3f46" }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                                <strong style={{ fontSize: 13, color: "#f4f4f5", fontFamily: "monospace" }}>
                                    {table.name}
                                </strong>
                                <span style={{ fontSize: 10, padding: "2px 6px", borderRadius: 4, background: badgeColor, color: "#fff", fontWeight: 700 }}>
                                    {badgeLabel}
                                </span>
                            </div>
                        </div>

                        <div style={{ padding: "8px 10px", display: "flex", flexDirection: "column", gap: 5 }}>
                            {table.columns.map((col) => (
                                <div key={col.key} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 12 }}>
                                    <span
                                        style={{
                                            fontFamily: "monospace",
                                            fontWeight: col.isPrimaryKey ? 700 : 400,
                                            textDecoration: col.isPrimaryKey ? "underline" : "none",
                                            color: col.isPrimaryKey
                                                ? "#60a5fa"
                                                : col.isForeignKey
                                                    ? "#fbbf24"
                                                    : "#e4e4e7",
                                        }}
                                    >
                                        {col.isPrimaryKey && "PK "}
                                        {col.isForeignKey && "#"}
                                        {col.name}
                                    </span>
                                    <span style={{ fontSize: 10, color: "#71717a" }}>
                                        {col.type}
                                        {col.isUnique ? " [UQ]" : ""}
                                        {!col.isNullable && !col.isPrimaryKey ? " [NN]" : ""}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>
                );
            })}
        </div>
    );
}