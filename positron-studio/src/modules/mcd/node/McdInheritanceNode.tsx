import type { PointerEvent } from "react";
import type { McdInheritance } from "../../../types/mcd.ts";

interface McdInheritanceNodeProps {
    inheritance: McdInheritance;
    isSelected: boolean;
    isLinkingMode: boolean;
    isDragging?: boolean;
    onPointerDown: (e: PointerEvent<HTMLDivElement>, id: string, x: number, y: number) => void;
    onPointerMove: (e: PointerEvent<HTMLDivElement>) => void;
    onPointerUp: () => void;
}

export function McdInheritanceNode({
                                       inheritance,
                                       isSelected,
                                       isLinkingMode,
                                       onPointerDown,
                                       isDragging = false,
                                       onPointerMove,
                                       onPointerUp,
                                   }: McdInheritanceNodeProps) {
    return (
        <div
            onPointerDown={(e) => onPointerDown(e, inheritance.id, inheritance.x, inheritance.y)}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onClick={(e) => e.stopPropagation()}
            title="Héritage / Spécialisation"
            style={{
                position: "absolute",
                left: inheritance.x,
                top: inheritance.y,
                width: 48,
                height: 40,
                cursor: "inherit",
                userSelect: "none",
                display: "grid",
                placeItems: "center",
                transition: isDragging ? "none" : "left 45ms linear, top 45ms linear",
            }}
        >
            <svg width={48} height={40} viewBox="0 0 48 40">
                <polygon
                    points="24,2 46,38 2,38"
                    fill="var(--bg-node-herit)"
                    stroke={isLinkingMode ? "var(--select-border-color-node-linked)" : isSelected ? "var(--select-border-color-node)" : "var(--border-color-node-herit)"}
                    strokeWidth={2.5}
                    strokeDasharray={isSelected ? 4 : undefined}
                />
                <text x="24" y="31" fill="var(--color-text-node-herit)" fontSize="11" fontWeight="bold" textAnchor="middle">
                    {inheritance.constraint === "NONE" ? "N/A" : inheritance.constraint}
                </text>
            </svg>
        </div>
    );
}