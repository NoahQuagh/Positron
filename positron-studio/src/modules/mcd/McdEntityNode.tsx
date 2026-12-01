import type { PointerEvent } from "react";
import type { McdEntity } from "../../types/mcd";

interface McdEntityNodeProps {
    entity: McdEntity;
    isSelected: boolean;
    isLinkSource: boolean;
    onPointerDown: (e: PointerEvent<HTMLDivElement>, id: string, x: number, y: number) => void;
    onPointerMove: (e: PointerEvent<HTMLDivElement>) => void;
    onPointerUp: () => void;
}

export function McdEntityNode({
                                  entity,
                                  isSelected,
                                  isLinkSource,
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
                background: "#18181b",
                border: `2px solid ${isLinkSource ? "#f59e0b" : isSelected ? "#3b82f6" : "#3f3f46"}`,
                boxShadow: "0 8px 20px rgba(0,0,0,0.4)",
                cursor: "grab",
                userSelect: "none",
            }}
        >
            <div
                style={{
                    padding: "8px 12px",
                    background: "#27272a",
                    borderTopLeftRadius: 6,
                    borderTopRightRadius: 6,
                    fontWeight: 700,
                    fontSize: 14,
                    textAlign: "center",
                    borderBottom: "1px solid #3f3f46",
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
                                color: attr.isPrimaryKey ? "#60a5fa" : "#e4e4e7",
                            }}
                        >
                            {attr.isPrimaryKey && <i className="ti ti-key" style={{ marginRight: 4 }} />}
                            {attr.name}
                        </span>
                        <span style={{ color: "#71717a", fontSize: 11 }}>{attr.type}</span>
                    </div>
                ))}
            </div>
        </div>
    );
}