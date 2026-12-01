import { useState, useRef, type PointerEvent, type WheelEvent, type ReactNode } from "react";
import type { RemoteCursor } from "./useCollaborativeDiagram";

export interface DiagramViewport {
    pan: { x: number; y: number };
    zoom: number;
}

interface DiagramCanvasProps {
    viewport: DiagramViewport;
    onViewportChange: (next: DiagramViewport) => void;
    onCanvasClick?: () => void;
    onCursorMove?: (worldPos: { x: number; y: number }) => void;
    remoteCursors?: RemoteCursor[];
    isDraggingNode?: boolean;
    emptyPlaceholder?: ReactNode;
    isEmpty?: boolean;
    svgLayer?: ReactNode;
    children?: ReactNode;
}

export function DiagramCanvas({
                                  viewport,
                                  onViewportChange,
                                  onCanvasClick,
                                  onCursorMove,
                                  remoteCursors = [],
                                  isDraggingNode = false,
                                  emptyPlaceholder,
                                  isEmpty = false,
                                  svgLayer,
                                  children,
                              }: DiagramCanvasProps) {
    const { pan, zoom } = viewport;
    const [isGrabbing, setIsGrabbing] = useState(false);
    const isPanningRef = useRef(false);
    const panStartRef = useRef({ x: 0, y: 0 });
    const didPanRef = useRef(false);

    if (isEmpty && emptyPlaceholder) {
        return (
            <div style={{ height: "100%", display: "grid", placeItems: "center", color: "#71717a" }}>
                {emptyPlaceholder}
            </div>
        );
    }

    const handleWheel = (e: WheelEvent<HTMLDivElement>) => {
        e.preventDefault();
        const rect = e.currentTarget.getBoundingClientRect();
        const cursorX = e.clientX - rect.left;
        const cursorY = e.clientY - rect.top;

        const factor = e.deltaY < 0 ? 1.1 : 0.9;
        const nextZoom = Math.min(Math.max(zoom * factor, 0.25), 2.5);
        const scaleRatio = nextZoom / zoom;

        onViewportChange({
            zoom: nextZoom,
            pan: {
                x: cursorX - (cursorX - pan.x) * scaleRatio,
                y: cursorY - (cursorY - pan.y) * scaleRatio,
            },
        });
    };

    const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
        if (e.button !== 0) return;
        isPanningRef.current = true;
        didPanRef.current = false;
        setIsGrabbing(true);
        panStartRef.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
        e.currentTarget.setPointerCapture(e.pointerId);
    };

    const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
        if (onCursorMove) {
            const rect = e.currentTarget.getBoundingClientRect();
            onCursorMove({
                x: (e.clientX - rect.left - pan.x) / zoom,
                y: (e.clientY - rect.top - pan.y) / zoom,
            });
        }

        if (!isPanningRef.current) return;
        didPanRef.current = true;
        onViewportChange({
            zoom,
            pan: {
                x: e.clientX - panStartRef.current.x,
                y: e.clientY - panStartRef.current.y,
            },
        });
    };

    const handlePointerUp = (e: PointerEvent<HTMLDivElement>) => {
        if (isPanningRef.current) {
            isPanningRef.current = false;
            setIsGrabbing(false);
            e.currentTarget.releasePointerCapture(e.pointerId);
        }
    };

    const showGrabbing = isGrabbing || isDraggingNode;

    return (
        <div
            onWheel={handleWheel}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onClick={() => {
                if (!didPanRef.current) onCanvasClick?.();
            }}
            style={{
                width: "100%",
                height: "100%",
                position: "relative",
                overflow: "hidden",
                cursor: showGrabbing ? "grabbing" : "grab",
                backgroundImage: "radial-gradient(#27272a 1px, transparent 1px)",
                backgroundSize: `${20 * zoom}px ${20 * zoom}px`,
                backgroundPosition: `${pan.x}px ${pan.y}px`,
            }}
        >
            <div
                style={{
                    position: "absolute",
                    inset: 0,
                    transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                    transformOrigin: "0 0",
                }}
            >
                {svgLayer && (
                    <svg style={{ position: "absolute", inset: 0, width: "100%", height: "100%", overflow: "visible", pointerEvents: "none" }}>
                        {svgLayer}
                    </svg>
                )}

                {children}

                {remoteCursors.map((c) => (
                    <div
                        key={c.userId}
                        style={{
                            position: "absolute",
                            left: c.x,
                            top: c.y,
                            pointerEvents: "none",
                            zIndex: 9999,
                            transform: `scale(${1 / zoom})`,
                            transformOrigin: "0 0",
                        }}
                    >
                        <svg width="16" height="16" viewBox="0 0 16 16" fill={c.color}>
                            <path d="M0 0L16 6L9 9L6 16L0 0Z" />
                        </svg>
                        <span
                            style={{
                                marginLeft: 10,
                                padding: "2px 6px",
                                borderRadius: 4,
                                background: c.color,
                                color: "#fff",
                                fontSize: 11,
                                fontWeight: 700,
                                whiteSpace: "nowrap",
                            }}
                        >
                            {c.name}
                        </span>
                    </div>
                ))}
            </div>
        </div>
    );
}