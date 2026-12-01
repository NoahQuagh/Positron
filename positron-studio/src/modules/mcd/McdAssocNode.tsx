import type { PointerEvent } from "react";
import type { McdAssociation } from "../../types/mcd";

interface McdAssocNodeProps {
    association: McdAssociation;
    isSelected: boolean;
    isLinkingMode: boolean;
    onPointerDown: (e: PointerEvent<HTMLDivElement>, id: string, x: number, y: number) => void;
    onPointerMove: (e: PointerEvent<HTMLDivElement>) => void;
    onPointerUp: () => void;
}

export function McdAssocNode({
                                 association,
                                 isSelected,
                                 isLinkingMode,
                                 onPointerDown,
                                 onPointerMove,
                                 onPointerUp,
                             }: McdAssocNodeProps) {
    return (
        <div
            onPointerDown={(e) => onPointerDown(e, association.id, association.x, association.y)}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onClick={(e) => e.stopPropagation()}
            style={{
                position: "absolute",
                left: association.x,
                top: association.y,
                minWidth: 130,
                padding: "10px 18px",
                borderRadius: 999,
                background: "#1e1b4b",
                border: `2px solid ${isLinkingMode ? "#f59e0b" : isSelected ? "#a855f7" : "#6366f1"}`,
                boxShadow: "0 8px 20px rgba(0,0,0,0.4)",
                cursor: "grab",
                userSelect: "none",
                textAlign: "center",
            }}
        >
            <div style={{ fontWeight: 700, fontSize: 13, color: "#e0e7ff" }}>{association.name}</div>
            {association.attributes.length > 0 && (
                <div style={{ marginTop: 4, borderTop: "1px solid #4338ca", paddingTop: 4, fontSize: 11, color: "#c7d2fe" }}>
                    {association.attributes.map((a) => a.name).join(", ")}
                </div>
            )}
        </div>
    );
}