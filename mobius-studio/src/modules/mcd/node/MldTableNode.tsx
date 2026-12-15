import type { PointerEvent } from "react";
import type { MldTable } from "../../../types/mcd";

interface MldTableNodeProps {
    table: MldTable;
    isSelected: boolean;
    onPointerDown: (e: PointerEvent<HTMLDivElement>) => void;
    onPointerMove: (e: PointerEvent<HTMLDivElement>) => void;
    onPointerUp: () => void;
}

export function MldTableNode({ table, isSelected, onPointerDown, onPointerMove, onPointerUp }: MldTableNodeProps) {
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
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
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
}