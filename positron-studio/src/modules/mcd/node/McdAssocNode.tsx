import type { PointerEvent } from "react";
import type { McdAssociation } from "../../../types/mcd.ts";

interface McdAssocNodeProps {
    association: McdAssociation;
    isSelected: boolean;
    isLinkingMode: boolean;
    isDragging?: boolean;
    onPointerDown: (e: PointerEvent<HTMLDivElement>, id: string, x: number, y: number) => void;
    onPointerMove: (e: PointerEvent<HTMLDivElement>) => void;
    onPointerUp: () => void;
}

export function McdAssocNode({
                                 association,
                                 isSelected,
                                 isLinkingMode,
                                 onPointerDown,
                                 isDragging = false,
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
                background: "var(--bg-node-assos)",
                border: `2px ${isSelected?"dashed":"solid"} ${isLinkingMode ? "var(--select-border-color-node-linked)" : isSelected ? "var(--select-border-color-node)" : "var(--border-color-node-assos)"}`,
                boxShadow: "0 8px 20px rgba(0,0,0,0.4)",
                cursor: "inherit",
                userSelect: "none",
                textAlign: "center",
                transition: isDragging ? "none" : "left 45ms linear, top 45ms linear",
            }}
        >
            <div style={{ fontWeight: 700, fontSize: 13, color: "var(--color-text-node-assos)" }}>{association.name}</div>
            {association.attributes.length > 0 && (
                <div style={{ marginTop: 4, borderTop: "1px solid var(--color-text-node-assos)", paddingTop: 4, fontSize: 11, color: "var(--color-text-node-assos)" }}>
                    {association.attributes.map((a) => a.name).join(", ")}
                </div>
            )}
        </div>
    );
}