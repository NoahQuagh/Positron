import { useEffect, useRef } from "react";
import type { McdDiagram } from "../../../types/mcd";
import type { SelectionBox } from "../../../components/diagram-engine/DiagramCanvas";
import type { DraggableNodeItem } from "../../../components/diagram-engine/useNodeDrag";
import { CIF_NODE_SIZE } from "../node/McdCifNode";
import {
    rectsIntersect,
    type AssocLinkingSession,
    type CanvasViewMode,
    type SelectedItem,
} from "../constants/initialDiagram";

interface UseMcdSelectionParams {
    diagram: McdDiagram;
    canvasView: CanvasViewMode;
    selectedItems: SelectedItem[];
    setSelectedItems: React.Dispatch<React.SetStateAction<SelectedItem[]>>;
    selectedMldTableId: string | null;
    setSelectedMldTableId: React.Dispatch<React.SetStateAction<string | null>>;
    selectedMldCommentId: string | null;
    setSelectedMldCommentId: React.Dispatch<React.SetStateAction<string | null>>;
    assocSession: AssocLinkingSession | null;
    setAssocSession: React.Dispatch<React.SetStateAction<AssocLinkingSession | null>>;
    confirmAssocSession: (session: AssocLinkingSession) => void;
    onDeleteSelected: () => void;
}

export function useMcdSelection({
                                    diagram,
                                    canvasView,
                                    selectedItems,
                                    setSelectedItems,
                                    selectedMldTableId,
                                    setSelectedMldTableId,
                                    selectedMldCommentId,
                                    setSelectedMldCommentId,
                                    assocSession,
                                    setAssocSession,
                                    confirmAssocSession,
                                    onDeleteSelected,
                                }: UseMcdSelectionParams) {
    const baseSelectionRef = useRef<SelectedItem[]>([]);

    const isItemSelected = (kind: SelectedItem["kind"], id: string) =>
        selectedItems.some((item) => item.kind === kind && item.id === id);

    const handleMarqueeSelect = (box: SelectionBox, additive: boolean) => {
        if (box.width <= 4 && box.height <= 4) {
            baseSelectionRef.current = selectedItems;
        }

        const matched: SelectedItem[] = [];

        for (const ent of diagram.entities) {
            const entBox: SelectionBox = {
                x: ent.x,
                y: ent.y,
                width: 210,
                height: 46 + ent.attributes.length * 22,
            };
            if (rectsIntersect(box, entBox)) matched.push({ kind: "entity", id: ent.id });
        }

        for (const assoc of diagram.associations) {
            const assocBox: SelectionBox = {
                x: assoc.x,
                y: assoc.y,
                width: 130,
                height: assoc.attributes.length > 0 ? 64 : 42,
            };
            if (rectsIntersect(box, assocBox)) matched.push({ kind: "association", id: assoc.id });
        }

        for (const inh of diagram.inheritances ?? []) {
            if (rectsIntersect(box, { x: inh.x, y: inh.y, width: 48, height: 40 })) {
                matched.push({ kind: "inheritance", id: inh.id });
            }
        }

        for (const cif of diagram.cifs ?? []) {
            if (rectsIntersect(box, { x: cif.x, y: cif.y, width: CIF_NODE_SIZE, height: CIF_NODE_SIZE })) {
                matched.push({ kind: "cif", id: cif.id });
            }
        }

        for (const com of (diagram.comments ?? []).filter((c) => c.view === "mcd")) {
            if (rectsIntersect(box, { x: com.x, y: com.y, width: 200, height: 80 })) {
                matched.push({ kind: "comment", id: com.id });
            }
        }

        if (assocSession !== null) {
            const entityIds = matched.filter((m) => m.kind === "entity").map((m) => m.id);
            setAssocSession((prev) =>
                prev ? { ...prev, entityIds: Array.from(new Set([...prev.entityIds, ...entityIds])) } : null
            );
            return;
        }

        if (additive) {
            const merged = [...baseSelectionRef.current];
            for (const m of matched) {
                if (!merged.some((item) => item.kind === m.kind && item.id === m.id)) {
                    merged.push(m);
                }
            }
            setSelectedItems(merged);
        } else {
            setSelectedItems(matched);
        }
    };

    const getDraggableItemsForSelection = (
        selection: SelectedItem[]
    ): DraggableNodeItem<"entity" | "association" | "inheritance" | "cif" | "comment">[] => {
        const items: DraggableNodeItem<"entity" | "association" | "inheritance" | "cif" | "comment">[] = [];
        for (const s of selection) {
            if (s.kind === "entity") {
                const ent = diagram.entities.find((x) => x.id === s.id);
                if (ent) items.push({ kind: "entity", id: ent.id, x: ent.x, y: ent.y });
            } else if (s.kind === "association") {
                const assoc = diagram.associations.find((x) => x.id === s.id);
                if (assoc) items.push({ kind: "association", id: assoc.id, x: assoc.x, y: assoc.y });
            } else if (s.kind === "inheritance") {
                const inh = (diagram.inheritances ?? []).find((x) => x.id === s.id);
                if (inh) items.push({ kind: "inheritance", id: inh.id, x: inh.x, y: inh.y });
            } else if (s.kind === "cif") {
                const cif = (diagram.cifs ?? []).find((x) => x.id === s.id);
                if (cif) items.push({ kind: "cif", id: cif.id, x: cif.x, y: cif.y });
            } else if (s.kind === "comment") {
                const com = (diagram.comments ?? []).find((x) => x.id === s.id);
                if (com) items.push({ kind: "comment", id: com.id, x: com.x, y: com.y });
            }
        }
        return items;
    };

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            const target = e.target as HTMLElement | null;
            const isTyping =
                target?.tagName === "INPUT" ||
                target?.tagName === "TEXTAREA" ||
                target?.tagName === "SELECT" ||
                target?.isContentEditable;

            if (isTyping) return;

            if (canvasView === "mcd" && assocSession !== null) {
                if (e.key === "Enter") {
                    e.preventDefault();
                    confirmAssocSession(assocSession);
                    return;
                }
                if (e.key === "Escape") {
                    e.preventDefault();
                    setAssocSession(null);
                    return;
                }
            }

            if (e.key === "Backspace" || e.key === "Delete") {
                if ((canvasView === "mcd" && selectedItems.length > 0) || (canvasView === "mld" && selectedMldCommentId)) {
                    e.preventDefault();
                    onDeleteSelected();
                }
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [selectedItems, selectedMldCommentId, canvasView, assocSession, confirmAssocSession, setAssocSession, onDeleteSelected]);

    return {
        selectedItems,
        setSelectedItems,
        selectedMldTableId,
        setSelectedMldTableId,
        selectedMldCommentId,
        setSelectedMldCommentId,
        isItemSelected,
        handleMarqueeSelect,
        getDraggableItemsForSelection,
    };
}