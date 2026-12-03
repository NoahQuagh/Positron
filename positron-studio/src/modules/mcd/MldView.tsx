import type { MldTable, McdCommentNote, MldCartouche } from "../../types/mcd";
import type { SqlDialect } from "./generator/sqlGenerator.ts";
import { DiagramCanvas, type DiagramViewport } from "../../components/diagram-engine/DiagramCanvas";
import { useNodeDrag } from "../../components/diagram-engine/useNodeDrag";
import { DiagramCommentNode } from "../../components/diagram-engine/DiagramCommentNode";
import type { RemoteCursor } from "../../components/diagram-engine/useCollaborativeDiagram";

interface MldViewProps {
    tables: MldTable[];
    comments: McdCommentNote[];
    cartouche: MldCartouche;
    dialect: SqlDialect;
    selectedTableId: string | null;
    selectedCommentId: string | null;
    viewport: DiagramViewport;
    onViewportChange: (next: DiagramViewport) => void;
    onSelectTable: (id: string | null) => void;
    onSelectComment: (id: string | null) => void;
    onMoveTable: (id: string, x: number, y: number) => void;
    onMoveComment: (id: string, x: number, y: number) => void;
    onMoveCartouche: (x: number, y: number) => void;
    onCursorMove?: (worldPos: { x: number; y: number }) => void;
    remoteCursors?: RemoteCursor[];
}

export function MldView({
                            tables,
                            comments,
                            cartouche,
                            dialect,
                            selectedTableId,
                            selectedCommentId,
                            viewport,
                            onViewportChange,
                            onSelectTable,
                            onSelectComment,
                            onMoveTable,
                            onMoveComment,
                            onMoveCartouche,
                            onCursorMove,
                            remoteCursors,
                        }: MldViewProps) {
    const { isDragging, startDrag, onDragMove, endDrag } = useNodeDrag<"table" | "comment" | "cartouche">(
        viewport,
        (updates) => {
            for (const u of updates) {
                if (u.kind === "table") onMoveTable(u.id, u.x, u.y);
                else if (u.kind === "comment") onMoveComment(u.id, u.x, u.y);
                else if (u.kind === "cartouche") onMoveCartouche(u.x, u.y);
            }
        }
    );

    const svgArrows = (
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

    return (
        <DiagramCanvas
            viewport={viewport}
            onViewportChange={onViewportChange}
            isDraggingNode={isDragging}
            onCanvasClick={() => {
                onSelectTable(null);
                onSelectComment(null);
            }}
            onCursorMove={onCursorMove}
            remoteCursors={remoteCursors}
            isEmpty={tables.length === 0 && comments.length === 0 && !cartouche.visible}
            emptyPlaceholder="Aucune table logique générée. Ajoutez des entités dans la vue MCD."
            svgLayer={svgArrows}
        >
            {/* Cartouche d'informations du MLD */}
            {cartouche.visible && (
                <div
                    onPointerDown={(e) => {
                        e.stopPropagation();
                        onSelectTable(null);
                        onSelectComment(null);
                        startDrag(e, [{ kind: "cartouche", id: "mld_cartouche", x: cartouche.x, y: cartouche.y }]);
                    }}
                    onPointerMove={onDragMove}
                    onPointerUp={endDrag}
                    onClick={(e) => e.stopPropagation()}
                    style={{
                        position: "absolute",
                        left: cartouche.x,
                        top: cartouche.y,
                        width: 280,
                        borderRadius: 8,
                        background: "#18181b",
                        border: "1.5px solid #3f3f46",
                        boxShadow: "0 10px 24px rgba(0,0,0,0.45)",
                        cursor: "inherit",
                        userSelect: "none",
                        overflow: "hidden",
                        fontSize: 12,
                    }}
                >
                    <div
                        style={{
                            padding: "7px 12px",
                            background: "#27272a",
                            borderBottom: "1px solid #3f3f46",
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                        }}
                    >
                        <strong style={{ color: "#f4f4f5", fontSize: 13 }}>
                            {cartouche.title || "Modèle Logique (MLD)"}
                        </strong>
                        <span
                            style={{
                                fontSize: 10,
                                padding: "2px 6px",
                                borderRadius: 4,
                                background: "#2563eb",
                                color: "#fff",
                                fontWeight: 700,
                            }}
                        >
                            {dialect.toUpperCase()}
                        </span>
                    </div>
                    <div style={{ padding: "8px 12px", display: "flex", flexDirection: "column", gap: 4, color: "#a1a1aa" }}>
                        <div style={{ display: "flex", justifyContent: "space-between" }}>
                            <span>Auteur : <strong style={{ color: "#e4e4e7" }}>{cartouche.author || "—"}</strong></span>
                            <span>Ver. <strong style={{ color: "#e4e4e7" }}>{cartouche.version || "1.0"}</strong></span>
                        </div>
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11 }}>
                            <span>Tables : <strong style={{ color: "#38bdf8" }}>{tables.length}</strong></span>
                            <span>{new Date().toLocaleDateString("fr-FR")}</span>
                        </div>
                        {cartouche.description && (
                            <p style={{ margin: "4px 0 0", paddingTop: 4, borderTop: "1px solid #27272a", fontSize: 11, color: "#d4d4d8" }}>
                                {cartouche.description}
                            </p>
                        )}
                    </div>
                </div>
            )}

            {/* Tables MLD */}
            {tables.map((table) => {
                const isSelected = selectedTableId === table.id;
                const badgeColor =
                    table.kind === "join"
                        ? "var(--color-badge-join)"
                        : table.kind === "inherited"
                            ? "var(--color-badge-inherited)"
                            : "var(--color-badge-table)";
                const badgeLabel =
                    table.kind === "join" ? "Jointure" : table.kind === "inherited" ? "Héritage" : "Table";

                return (
                    <div
                        key={table.id}
                        onPointerDown={(e) => {
                            e.stopPropagation();
                            onSelectComment(null);
                            onSelectTable(table.id);
                            startDrag(e, [{ kind: "table", id: table.id, x: table.x, y: table.y }]);
                        }}
                        onPointerMove={onDragMove}
                        onPointerUp={endDrag}
                        onClick={(e) => e.stopPropagation()}
                        style={{
                            position: "absolute",
                            left: table.x,
                            top: table.y,
                            width: 260,
                            borderRadius: 8,
                            background: "var(--bg-node-entity)",
                            border: `2px solid ${isSelected ? "var(--select-border-color-node-mld)" : "var(--border-color-node-entity)"}`,
                            boxShadow: "0 8px 20px rgba(0,0,0,0.45)",
                            cursor: "inherit",
                            userSelect: "none",
                        }}
                    >
                        <div style={{ padding: "8px 10px", background: "var(--bg-header-node-entity)", borderTopLeftRadius: 6, borderTopRightRadius: 6, borderBottom: "1px solid #3f3f46" }}>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                                <strong style={{ fontSize: 13, color: "var(--color-text-node-entity)", fontFamily: "monospace" }}>
                                    {table.name}
                                </strong>
                                <span style={{ fontSize: 10, padding: "2px 6px", borderRadius: 4, background: badgeColor, color: "var(--color-text-node-entity)", fontWeight: 700 }}>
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
                                            color: col.isPrimaryKey ? "var(--color-text-node-entity-pk)" : col.isForeignKey ? "var(--color-text-node-entity-fk)" : "var(--color-text-node-entity)",
                                        }}
                                    >
                                        {col.isPrimaryKey && "PK "}
                                        {col.isForeignKey && "#"}
                                        {col.name}
                                    </span>
                                    <span style={{ fontSize: 10, color: "var(--color-text-node-entity-type)" }}>
                                        {col.type}
                                        {col.isUnsigned ? " UNSIGNED" : ""}
                                        {col.autoIncrement ? " AI" : ""}
                                        {col.isUnique ? " [UQ]" : ""}
                                        {!col.isNullable && !col.isPrimaryKey ? " [NN]" : ""}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>
                );
            })}

            {/* Commentaires MLD */}
            {comments.map((comment) => (
                <DiagramCommentNode
                    key={comment.id}
                    comment={comment}
                    isSelected={selectedCommentId === comment.id}
                    onPointerDown={(e, id, x, y) => {
                        e.stopPropagation();
                        onSelectTable(null);
                        onSelectComment(id);
                        startDrag(e, [{ kind: "comment", id, x, y }]);
                    }}
                    onPointerMove={onDragMove}
                    onPointerUp={endDrag}
                />
            ))}
        </DiagramCanvas>
    );
}