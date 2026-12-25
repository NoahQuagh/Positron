import type { PointerEvent } from "react";
import type { McdCifConstraint } from "../../../types/mcd.ts";
import { cifBadge } from "../constants/cifMeta";

interface McdCifNodeProps {
    cif: McdCifConstraint;
    isSelected: boolean;
    isLinkingMode: boolean;
    isDragging?: boolean;
    onPointerDown: (e: PointerEvent<HTMLDivElement>, id: string, x: number, y: number) => void;
    onPointerMove: (e: PointerEvent<HTMLDivElement>) => void;
    onPointerUp: () => void;
}

/** Taille du rond (utilisée aussi pour la sélection au lasso). */
export const CIF_NODE_SIZE = 44;

export function McdCifNode({
                               cif,
                               isSelected,
                               isLinkingMode,
                               onPointerDown,
                               isDragging = false,
                               onPointerMove,
                               onPointerUp,
                           }: McdCifNodeProps) {
    // cifBadge tolère un `kind` invalide (diagrammes enregistrés avant la correction du drag)
    const badge = cifBadge(cif);
    const isLong = badge.text.length > 2;

    return (
        <div
            onPointerDown={(e) => onPointerDown(e, cif.id, cif.x, cif.y)}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onClick={(e) => e.stopPropagation()}
            title={`${badge.label}${cif.name ? ` — ${cif.name}` : ""}${cif.description ? `\n${cif.description}` : ""}`}
            style={{
                position: "absolute",
                left: cif.x,
                top: cif.y,
                width: CIF_NODE_SIZE,
                height: CIF_NODE_SIZE,
                borderRadius: "50%",
                background: badge.color,
                border: `2px ${isSelected ? "dashed" : "solid"} ${
                    isLinkingMode
                        ? "var(--select-border-color-node-linked, #16a34a)"
                        : isSelected
                            ? "var(--select-border-color-node, #38bdf8)"
                            : "rgba(255,255,255,0.35)"
                }`,
                boxShadow: "0 6px 16px rgba(0,0,0,0.45)",
                cursor: "inherit",
                userSelect: "none",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#fff",
                fontWeight: 800,
                fontSize: isLong ? 11 : 16,
                letterSpacing: "0.02em",
                transition: isDragging ? "none" : "left 45ms linear, top 45ms linear",
            }}
        >
            {badge.text}
            {cif.name && (
                <span
                    style={{
                        position: "absolute",
                        top: "100%",
                        marginTop: 3,
                        fontSize: 10,
                        fontWeight: 500,
                        color: "#d4d4d8",
                        maxWidth: 110,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                        pointerEvents: "none",
                    }}
                >
                    {cif.name}
                </span>
            )}
        </div>
    );
}
