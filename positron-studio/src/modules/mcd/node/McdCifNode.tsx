import type { PointerEvent } from "react";
import type { CifKind, McdCifConstraint } from "../../../types/mcd.ts";

interface McdCifNodeProps {
    cif: McdCifConstraint;
    isSelected: boolean;
    isLinkingMode: boolean;
    isDragging?: boolean;
    onPointerDown: (e: PointerEvent<HTMLDivElement>, id: string, x: number, y: number) => void;
    onPointerMove: (e: PointerEvent<HTMLDivElement>) => void;
    onPointerUp: () => void;
}

const CIF_BADGE_MAP: Record<CifKind, { short: string; color: string; label: string }> = {
    CIF_UNICITE: { short: "CIF-U", color: "#0891b2", label: "CIF d'unicité" },
    CIF_INTER_RELATION: { short: "CIF-IR", color: "#d97706", label: "CIF inter-relation" },
    CIF_SPECIALISATION: { short: "CIF-S", color: "#7c3aed", label: "CIF sur spécialisation" },
};

export function McdCifNode({
                               cif,
                               isSelected,
                               isLinkingMode,
                               onPointerDown,
                               isDragging = false,
                               onPointerMove,
                               onPointerUp,
                           }: McdCifNodeProps) {
    const meta = CIF_BADGE_MAP[cif.kind];

    return (
        <div
            onPointerDown={(e) => onPointerDown(e, cif.id, cif.x, cif.y)}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onClick={(e) => e.stopPropagation()}
            title={`${meta.label}${cif.description ? ` — ${cif.description}` : ""}`}
            style={{
                position: "absolute",
                left: cif.x,
                top: cif.y,
                minWidth: 74,
                padding: "5px 10px",
                borderRadius: 999,
                background: "#18181b",
                border: `2px ${isSelected ? "dashed" : "solid"} ${
                    isLinkingMode
                        ? "var(--select-border-color-node-linked, #16a34a)"
                        : isSelected
                            ? "var(--select-border-color-node, #38bdf8)"
                            : meta.color
                }`,
                boxShadow: "0 6px 16px rgba(0,0,0,0.45)",
                cursor: "inherit",
                userSelect: "none",
                textAlign: "center",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 2,
                transition: isDragging ? "none" : "left 45ms linear, top 45ms linear",
            }}
        >
            <span style={{ fontSize: 11, fontWeight: 800, color: meta.color, letterSpacing: "0.04em" }}>
                {meta.short}
            </span>
            {cif.name && (
                <span style={{ fontSize: 10, color: "#d4d4d8", maxWidth: 110, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {cif.name}
                </span>
            )}
        </div>
    );
}