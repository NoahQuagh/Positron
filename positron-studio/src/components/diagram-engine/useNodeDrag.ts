import { useState, useRef, type PointerEvent } from "react";
import type { DiagramViewport } from "./DiagramCanvas";

export function useNodeDrag<TKind extends string = string>(
    viewport: DiagramViewport,
    onMove: (kind: TKind, id: string, x: number, y: number) => void
) {
    const [isDragging, setIsDragging] = useState(false);

    const draggingRef = useRef<{
        kind: TKind;
        id: string;
        offsetX: number;
        offsetY: number;
    } | null>(null);

    const startDrag = (
        e: PointerEvent<HTMLElement>,
        kind: TKind,
        id: string,
        currentX: number,
        currentY: number
    ) => {
        setIsDragging(true);
        draggingRef.current = {
            kind,
            id,
            offsetX: (e.clientX - viewport.pan.x) / viewport.zoom - currentX,
            offsetY: (e.clientY - viewport.pan.y) / viewport.zoom - currentY,
        };
        e.currentTarget.setPointerCapture(e.pointerId);
    };

    const onDragMove = (e: PointerEvent<HTMLElement>) => {
        const drag = draggingRef.current;
        if (!drag) return;
        const nextX = (e.clientX - viewport.pan.x) / viewport.zoom - drag.offsetX;
        const nextY = (e.clientY - viewport.pan.y) / viewport.zoom - drag.offsetY;
        onMove(drag.kind, drag.id, nextX, nextY);
    };

    const endDrag = () => {
        draggingRef.current = null;
        setIsDragging(false);
    };

    return { isDragging, startDrag, onDragMove, endDrag };
}