import { useState } from "react";
import type { MldTable, McdCommentNote, MldCartouche } from "../../types/mcd";
import type { CifTranslation } from "./generator/cifSqlGenerator";
import type { SqlDialect } from "./generator/sqlGenerator";
import { DiagramCanvas, type DiagramViewport } from "../../components/diagram-engine/DiagramCanvas";
import { useNodeDrag } from "../../components/diagram-engine/useNodeDrag";
import { DiagramCommentNode } from "../../components/diagram-engine/DiagramCommentNode";
import type { RemoteCursor } from "../../components/diagram-engine/useCollaborativeDiagram";
import { MldSvgArrowsLayer } from "./canvas/MldSvgArrowsLayer";
import { MldTableNode } from "./node/MldTableNode";
import { MldCartoucheNode } from "./node/MldCartoucheNode";
import { MldCifConstraintsNode } from "./node/MldCifConstraintsNode";

interface MldViewProps {
    tables: MldTable[];
    comments: McdCommentNote[];
    cartouche: MldCartouche;
    dialect: SqlDialect;
    selectedTableId: string | null;
    selectedCommentId: string | null;
    viewport: DiagramViewport;
    onViewportChange: (next: DiagramViewport) => void;
    onSelectTable: (id: string | null) => void;
    onSelectComment: (id: string | null) => void;
    onMoveTable: (id: string, x: number, y: number) => void;
    onMoveComment: (id: string, x: number, y: number) => void;
    onMoveCartouche: (x: number, y: number) => void;
    onCursorMove?: (worldPos: { x: number; y: number }) => void;
    remoteCursors?: RemoteCursor[];
    /** Contraintes CIF traduites (affichées dans une carte déplaçable) */
    cifNotes?: CifTranslation[];
}

export function MldView({
                            tables,
                            comments,
                            cartouche,
                            dialect,
                            selectedTableId,
                            selectedCommentId,
                            viewport,
                            onViewportChange,
                            onSelectTable,
                            onSelectComment,
                            onMoveTable,
                            onMoveComment,
                            onMoveCartouche,
                            onCursorMove,
                            remoteCursors,
                            cifNotes = [],
                        }: MldViewProps) {
    const [cifNotePos, setCifNotePos] = useState<{ x: number; y: number } | null>(null);
    const notePos = cifNotePos ?? { x: cartouche.x + 320, y: cartouche.y };

    const { isDragging, startDrag, onDragMove, endDrag } = useNodeDrag<"table" | "comment" | "cartouche" | "cifnote">(
        viewport,
        (updates) => {
            for (const u of updates) {
                if (u.kind === "table") onMoveTable(u.id, u.x, u.y);
                else if (u.kind === "comment") onMoveComment(u.id, u.x, u.y);
                else if (u.kind === "cartouche") onMoveCartouche(u.x, u.y);
                else if (u.kind === "cifnote") setCifNotePos({ x: u.x, y: u.y });
            }
        }
    );

    return (
        <DiagramCanvas
            viewport={viewport}
            onViewportChange={onViewportChange}
            isDraggingNode={isDragging}
            onCanvasClick={() => {
                onSelectTable(null);
                onSelectComment(null);
            }}
            onCursorMove={onCursorMove}
            remoteCursors={remoteCursors}
            isEmpty={tables.length === 0 && comments.length === 0 && !cartouche.visible}
            emptyPlaceholder="Aucune table logique générée. Ajoutez des entités dans la vue MCD."
            svgLayer={<MldSvgArrowsLayer tables={tables} />}
        >
            <MldCartoucheNode
                cartouche={cartouche}
                dialect={dialect}
                tablesCount={tables.length}
                onPointerDown={(e) => {
                    e.stopPropagation();
                    onSelectTable(null);
                    onSelectComment(null);
                    startDrag(e, [{ kind: "cartouche", id: "mld_cartouche", x: cartouche.x, y: cartouche.y }]);
                }}
                onPointerMove={onDragMove}
                onPointerUp={endDrag}
            />

            <MldCifConstraintsNode
                x={notePos.x}
                y={notePos.y}
                notes={cifNotes}
                onPointerDown={(e) => {
                    e.stopPropagation();
                    onSelectTable(null);
                    onSelectComment(null);
                    startDrag(e, [{ kind: "cifnote", id: "mld_cif_note", x: notePos.x, y: notePos.y }]);
                }}
                onPointerMove={onDragMove}
                onPointerUp={endDrag}
            />

            {tables.map((table) => (
                <MldTableNode
                    key={table.id}
                    table={table}
                    isSelected={selectedTableId === table.id}
                    onPointerDown={(e) => {
                        e.stopPropagation();
                        onSelectComment(null);
                        onSelectTable(table.id);
                        startDrag(e, [{ kind: "table", id: table.id, x: table.x, y: table.y }]);
                    }}
                    onPointerMove={onDragMove}
                    onPointerUp={endDrag}
                />
            ))}

            {comments.map((comment) => (
                <DiagramCommentNode
                    key={comment.id}
                    comment={comment}
                    isSelected={selectedCommentId === comment.id}
                    onPointerDown={(e, id, x, y) => {
                        e.stopPropagation();
                        onSelectTable(null);
                        onSelectComment(id);
                        startDrag(e, [{ kind: "comment", id, x, y }]);
                    }}
                    onPointerMove={onDragMove}
                    onPointerUp={endDrag}
                />
            ))}
        </DiagramCanvas>
    );
}