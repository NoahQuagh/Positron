import type { PointerEvent } from "react";
import type { McdCommentNote } from "../../types/mcd";

interface DiagramCommentNodeProps {
    comment: McdCommentNote;
    isSelected: boolean;
    onPointerDown: (e: PointerEvent<HTMLDivElement>, id: string, x: number, y: number) => void;
    onPointerMove: (e: PointerEvent<HTMLDivElement>) => void;
    onPointerUp: () => void;
}

export function DiagramCommentNode({
                                       comment,
                                       isSelected,
                                       onPointerDown,
                                       onPointerMove,
                                       onPointerUp,
                                   }: DiagramCommentNodeProps) {
    const accent = comment.color || "#eab308";

    return (
        <div
            onPointerDown={(e) => onPointerDown(e, comment.id, comment.x, comment.y)}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onClick={(e) => e.stopPropagation()}
            style={{
                position: "absolute",
                left: comment.x,
                top: comment.y,
                width: 200,
                borderRadius: 8,
                background: "#1c1917",
                border: `1.5px ${isSelected ? "dashed" : "solid"} ${isSelected ? "#38bdf8" : accent}`,
                boxShadow: "0 8px 20px rgba(0,0,0,0.45)",
                cursor: "inherit",
                userSelect: "none",
                overflow: "hidden",
            }}
        >
            <div
                style={{
                    padding: "5px 10px",
                    background: "rgba(234, 179, 8, 0.14)",
                    borderBottom: "1px solid rgba(234, 179, 8, 0.25)",
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    fontSize: 11,
                    fontWeight: 700,
                    color: accent,
                }}
            >
                <i className="ti ti-note" style={{ fontSize: 13 }} />
                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {comment.title || "Note"}
                </span>
            </div>
            <div
                style={{
                    padding: "8px 10px",
                    fontSize: 12,
                    lineHeight: 1.45,
                    color: "#e7e5e4",
                    whiteSpace: "pre-wrap",
                    wordBreak: "break-word",
                }}
            >
                {comment.content || "Double-cliquez ou utilisez l'inspecteur pour éditer cette note."}
            </div>
        </div>
    );
}