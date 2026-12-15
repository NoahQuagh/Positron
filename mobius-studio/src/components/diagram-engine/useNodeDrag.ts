import { useState, useRef, type PointerEvent } from "react";
import type { DiagramViewport } from "./DiagramCanvas";

export interface DraggableNodeItem<TKind extends string = string> {
    kind: TKind;
    id: string;
    x: number;
    y: number;
}

export function useNodeDrag<TKind extends string = string>(
    viewport: DiagramViewport,
    onMoveMany: (updates: DraggableNodeItem<TKind>[]) => void
) {
    const [isDragging, setIsDragging] = useState(false);

    const draggingRef = useRef<{
        startClientX: number;
        startClientY: number;
        items: DraggableNodeItem<TKind>[];
    } | null>(null);

    const startDrag = (
        e: PointerEvent<HTMLElement>,
        items: DraggableNodeItem<TKind>[]
    ) => {
        if (items.length === 0) return;
        setIsDragging(true);
        draggingRef.current = {
            startClientX: e.clientX,
            startClientY: e.clientY,
            items,
        };
        e.currentTarget.setPointerCapture(e.pointerId);
    };

    const onDragMove = (e: PointerEvent<HTMLElement>) => {
        const drag = draggingRef.current;
        if (!drag) return;
        const deltaX = (e.clientX - drag.startClientX) / viewport.zoom;
        const deltaY = (e.clientY - drag.startClientY) / viewport.zoom;

        onMoveMany(
            drag.items.map((item) => ({
                ...item,
                x: item.x + deltaX,
                y: item.y + deltaY,
            }))
        );
    };

    const endDrag = () => {
        draggingRef.current = null;
        setIsDragging(false);
    };

    return { isDragging, startDrag, onDragMove, endDrag };
}