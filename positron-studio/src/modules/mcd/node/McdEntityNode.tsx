import type { PointerEvent } from "react";
import type { McdEntity } from "../../../types/mcd.ts";

interface McdEntityNodeProps {
    entity: McdEntity;
    isSelected: boolean;
    isLinkSource: boolean;
    isDragging?: boolean;
    onPointerDown: (e: PointerEvent<HTMLDivElement>, id: string, x: number, y: number) => void;
    onPointerMove: (e: PointerEvent<HTMLDivElement>) => void;
    onPointerUp: () => void;
}

export function McdEntityNode({
                                  entity,
                                  isSelected,
                                  isLinkSource,
                                  isDragging = false,
                                  onPointerDown,
                                  onPointerMove,
                                  onPointerUp,
                              }: McdEntityNodeProps) {
    return (
        <div
            onPointerDown={(e) => onPointerDown(e, entity.id, entity.x, entity.y)}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onClick={(e) => e.stopPropagation()}
            style={{
                position: "absolute",
                left: entity.x,
                top: entity.y,
                width: 210,
                borderRadius: 8,
                background: "var(--bg-node-entity)",
                border: `2px ${isSelected ? "dashed" : "solid"} ${isLinkSource ? "var(--select-border-color-node-linked)" : isSelected ? "var(--select-border-color-node)" : "var(--border-color-node-entity)"}`,
                boxShadow: "0 8px 20px rgba(0,0,0,0.4)",
                cursor: "inherit",
                userSelect: "none",
                transition: isDragging ? "none" : "left 45ms linear, top 45ms linear",
            }}
        >
            <div
                style={{
                    padding: "8px 12px",
                    minHeight: "33px",
                    background: "#27272a",
                    borderTopLeftRadius: 6,
                    borderTopRightRadius: 6,
                    fontWeight: 700,
                    fontSize: 14,
                    textAlign: "center",
                    borderBottom: "1px solid var(--border-color-header-node-entity)",
                }}
            >
                {entity.name}
            </div>

            <div style={{ padding: "8px 12px", display: "flex", flexDirection: "column", gap: 4 }}>
                {entity.attributes.map((attr) => (
                    <div key={attr.id} style={{ display: "flex", justifyContent: "space-between", fontSize: 12 }}>
                        <span
                            style={{
                                textDecoration: attr.isPrimaryKey ? "underline" : "none",
                                fontWeight: attr.isPrimaryKey ? 700 : 400,
                                color: attr.isPrimaryKey ? "var(--color-text-node-entity-pk)" : "var(--color-text-node-entity)",
                            }}
                        >
                            {attr.isPrimaryKey && <i className="ti ti-key" style={{ marginRight: 4 }} />}
                            {attr.name}
                        </span>
                        <span style={{ color: "var(--color-text-node-entity-type)", fontSize: 11 }}>{attr.type}</span>
                    </div>
                ))}
            </div>
        </div>
    );
}