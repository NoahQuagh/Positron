import { useState, useRef, type PointerEvent, type WheelEvent, type ReactNode } from "react";
import type { RemoteCursor } from "./useCollaborativeDiagram";

export interface DiagramViewport {
    pan: { x: number; y: number };
    zoom: number;
}

export interface SelectionBox {
    x: number;
    y: number;
    width: number;
    height: number;
}

interface DiagramCanvasProps {
    viewport: DiagramViewport;
    onViewportChange: (next: DiagramViewport) => void;
    onCanvasClick?: () => void;
    onMarqueeSelect?: (box: SelectionBox, additive: boolean) => void;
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
                                  onMarqueeSelect,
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
    const [selectionBox, setSelectionBox] = useState<SelectionBox | null>(null);

    const isPanningRef = useRef(false);
    const panStartRef = useRef({ x: 0, y: 0 });
    const didPanRef = useRef(false);

    const isSelectingRef = useRef(false);
    const selectStartWorldRef = useRef({ x: 0, y: 0 });
    const didSelectBoxRef = useRef(false);
    const isAdditiveSelectRef = useRef(false);

    if (isEmpty && emptyPlaceholder) {
        return (
            <div style={{ height: "100%", display: "grid", placeItems: "center", color: "#71717a" }}>
                {emptyPlaceholder}
            </div>
        );
    }

    const toWorldCoords = (clientX: number, clientY: number, rect: DOMRect) => ({
        x: (clientX - rect.left - pan.x) / zoom,
        y: (clientY - rect.top - pan.y) / zoom,
    });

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
        // Clic droit (2) ou clic molette (1) -> Grab / Pan du canvas
        if (e.button === 2 || e.button === 1) {
            e.preventDefault();
            isPanningRef.current = true;
            didPanRef.current = false;
            setIsGrabbing(true);
            panStartRef.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
            e.currentTarget.setPointerCapture(e.pointerId);
            return;
        }

        // Clic gauche (0) -> Rectangle de sélection multiple
        if (e.button === 0) {
            const rect = e.currentTarget.getBoundingClientRect();
            const worldPos = toWorldCoords(e.clientX, e.clientY, rect);
            isSelectingRef.current = true;
            didSelectBoxRef.current = false;
            isAdditiveSelectRef.current = e.shiftKey || e.ctrlKey || e.metaKey;
            selectStartWorldRef.current = worldPos;
            setSelectionBox({ x: worldPos.x, y: worldPos.y, width: 0, height: 0 });
            e.currentTarget.setPointerCapture(e.pointerId);
        }
    };

    const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const worldPos = toWorldCoords(e.clientX, e.clientY, rect);

        if (onCursorMove) {
            onCursorMove(worldPos);
        }

        if (isPanningRef.current) {
            didPanRef.current = true;
            onViewportChange({
                zoom,
                pan: {
                    x: e.clientX - panStartRef.current.x,
                    y: e.clientY - panStartRef.current.y,
                },
            });
            return;
        }

        if (isSelectingRef.current) {
            const start = selectStartWorldRef.current;
            const x = Math.min(start.x, worldPos.x);
            const y = Math.min(start.y, worldPos.y);
            const width = Math.abs(worldPos.x - start.x);
            const height = Math.abs(worldPos.y - start.y);

            if (width > 3 || height > 3) {
                didSelectBoxRef.current = true;
            }

            const box = { x, y, width, height };
            setSelectionBox(box);
            if (didSelectBoxRef.current) {
                onMarqueeSelect?.(box, isAdditiveSelectRef.current);
            }
        }
    };

    const handlePointerUp = (e: PointerEvent<HTMLDivElement>) => {
        if (isPanningRef.current) {
            isPanningRef.current = false;
            setIsGrabbing(false);
            e.currentTarget.releasePointerCapture(e.pointerId);
        }

        if (isSelectingRef.current) {
            isSelectingRef.current = false;
            setSelectionBox(null);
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
            onContextMenu={(e) => e.preventDefault()}
            onClick={() => {
                if (!didPanRef.current && !didSelectBoxRef.current) {
                    onCanvasClick?.();
                }
            }}
            style={{
                width: "100%",
                height: "100%",
                position: "relative",
                overflow: "hidden",
                cursor: showGrabbing ? "grabbing" : "default",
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

                {selectionBox && (selectionBox.width > 0 || selectionBox.height > 0) && (
                    <div
                        style={{
                            position: "absolute",
                            left: selectionBox.x,
                            top: selectionBox.y,
                            width: selectionBox.width,
                            height: selectionBox.height,
                            border: `${1.5 / zoom}px dashed #3b82f6`,
                            backgroundColor: "rgba(59, 130, 246, 0.14)",
                            pointerEvents: "none",
                            zIndex: 9998,
                        }}
                    />
                )}

                {remoteCursors.map((c) => (
                    <div
                        key={c.tabId}
                        style={{
                            position: "absolute",
                            left: 0,
                            top: 0,
                            transform: `translate(${c.x}px, ${c.y}px)`,
                            transition: "transform 35ms linear",
                            willChange: "transform",
                            pointerEvents: "none",
                            zIndex: 9999,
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