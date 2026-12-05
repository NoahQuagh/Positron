import type { PointerEvent } from "react";
import type { MldCartouche } from "../../../types/mcd";
import type { SqlDialect } from "../generator/sqlGenerator";

interface MldCartoucheNodeProps {
    cartouche: MldCartouche;
    dialect: SqlDialect;
    tablesCount: number;
    onPointerDown: (e: PointerEvent<HTMLDivElement>) => void;
    onPointerMove: (e: PointerEvent<HTMLDivElement>) => void;
    onPointerUp: () => void;
}

export function MldCartoucheNode({
                                     cartouche,
                                     dialect,
                                     tablesCount,
                                     onPointerDown,
                                     onPointerMove,
                                     onPointerUp,
                                 }: MldCartoucheNodeProps) {
    if (!cartouche.visible) return null;

    return (
        <div
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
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
                    <span>Tables : <strong style={{ color: "#38bdf8" }}>{tablesCount}</strong></span>
                    <span>{new Date().toLocaleDateString("fr-FR")}</span>
                </div>
                {cartouche.description && (
                    <p style={{ margin: "4px 0 0", paddingTop: 4, borderTop: "1px solid #27272a", fontSize: 11, color: "#d4d4d8" }}>
                        {cartouche.description}
                    </p>
                )}
            </div>
        </div>
    );
}