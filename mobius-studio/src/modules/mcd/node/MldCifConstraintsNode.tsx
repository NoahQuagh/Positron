import type { PointerEvent } from "react";
import type { CifTranslation } from "../generator/cifSqlGenerator";

interface MldCifConstraintsNodeProps {
    x: number;
    y: number;
    notes: CifTranslation[];
    onPointerDown: (e: PointerEvent<HTMLDivElement>) => void;
    onPointerMove: (e: PointerEvent<HTMLDivElement>) => void;
    onPointerUp: () => void;
}

/** Carte déplaçable de la vue MLD listant les contraintes CIF et leur traduction. */
export function MldCifConstraintsNode({ x, y, notes, onPointerDown, onPointerMove, onPointerUp }: MldCifConstraintsNodeProps) {
    if (notes.length === 0) return null;

    return (
        <div
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onClick={(e) => e.stopPropagation()}
            style={{
                position: "absolute",
                left: x,
                top: y,
                width: 340,
                padding: 10,
                borderRadius: 8,
                background: "#18181b",
                border: "1px solid #ca8a04",
                boxShadow: "0 8px 22px rgba(0,0,0,0.5)",
                color: "#e4e4e7",
                cursor: "inherit",
                userSelect: "none",
                display: "flex",
                flexDirection: "column",
                gap: 8,
            }}
        >
            <strong style={{ fontSize: 12, color: "#facc15" }}>Contraintes d'intégrité (CIF)</strong>
            {notes.map((n) => {
                const badgeBg = n.badge === "CIF" ? "#0891b2" : n.badge === "CIF-S" ? "#7c3aed" : "#ca8a04";
                return (
                <div key={n.id} style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
                    <span
                        style={{
                            flexShrink: 0,
                            minWidth: 26,
                            height: 26,
                            padding: "0 4px",
                            borderRadius: 13,
                            background: badgeBg,
                            color: "#fff",
                            fontSize: 11,
                            fontWeight: 800,
                            display: "grid",
                            placeItems: "center",
                        }}
                    >
                        {n.badge}
                    </span>
                    <div style={{ fontSize: 11.5, lineHeight: 1.4 }}>
                        <div style={{ fontWeight: 700 }}>{n.name || "(sans nom)"}</div>
                        {n.mld && <div style={{ color: "#d4d4d8" }}>{n.mld}</div>}
                        {n.warning && <div style={{ color: "#fbbf24" }}>⚠ {n.warning}</div>}
                    </div>
                </div>
                );
            })}
        </div>
    );
}
