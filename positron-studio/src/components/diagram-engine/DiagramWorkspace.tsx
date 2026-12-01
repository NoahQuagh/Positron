import { useState, useRef, type PointerEvent, type ReactNode, type CSSProperties } from "react";

export interface WorkspaceTab<T extends string> {
    id: T;
    label: string;
}

interface DiagramWorkspaceProps<TTab extends string = string> {
    toolsSlot: ReactNode;
    tabs?: WorkspaceTab<TTab>[];
    activeTab?: TTab;
    onTabChange?: (tab: TTab) => void;
    rightActionSlot?: ReactNode;
    zoom: number;
    onZoomChange: (nextZoom: number) => void;
    onResetView: () => void;
    inspector: ReactNode;
    children: ReactNode;
}

export function DiagramWorkspace<TTab extends string = string>({
                                                                   toolsSlot,
                                                                   tabs,
                                                                   activeTab,
                                                                   onTabChange,
                                                                   rightActionSlot,
                                                                   zoom,
                                                                   onZoomChange,
                                                                   onResetView,
                                                                   inspector,
                                                                   children,
                                                               }: DiagramWorkspaceProps<TTab>) {
    const [inspectorWidth, setInspectorWidth] = useState<number>(320);
    const isResizingInspectorRef = useRef(false);

    const adjustZoom = (delta: number) => {
        onZoomChange(Math.min(Math.max(Number((zoom + delta).toFixed(2)), 0.25), 2.5));
    };

    const startResizingInspector = (e: PointerEvent<HTMLDivElement>) => {
        e.preventDefault();
        isResizingInspectorRef.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
    };

    const onResizeInspector = (e: PointerEvent<HTMLDivElement>) => {
        if (!isResizingInspectorRef.current) return;
        const newWidth = window.innerWidth - e.clientX;
        setInspectorWidth(Math.min(Math.max(newWidth, 240), 700));
    };

    const stopResizingInspector = (e: PointerEvent<HTMLDivElement>) => {
        if (isResizingInspectorRef.current) {
            isResizingInspectorRef.current = false;
            e.currentTarget.releasePointerCapture(e.pointerId);
        }
    };

    return (
        <div style={{ display: "flex", flexDirection: "column", height: "100%", width: "100%", background: "#09090b", color: "#f4f4f5" }}>
            <div style={{ height: 53, padding: "0 16px", borderBottom: "1px solid #27272a", display: "flex", alignItems: "center", justifyContent: "space-between", background: "#121215", flexShrink: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>{toolsSlot}</div>

                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <div style={{ display: "flex", alignItems: "center", background: "#18181b", padding: 3, borderRadius: 8, border: "1px solid #27272a", gap: 2 }}>
                        <button onClick={() => adjustZoom(-0.1)} title="Dézoomer" style={zoomBtnStyle}>
                            -
                        </button>
                        <button onClick={onResetView} title="Réinitialiser le zoom (100%)" style={{ ...zoomBtnStyle, minWidth: 46 }}>
                            {Math.round(zoom * 100)}%
                        </button>
                        <button onClick={() => adjustZoom(0.1)} title="Zoomer" style={zoomBtnStyle}>
                            +
                        </button>
                    </div>

                    {tabs && tabs.length > 0 && onTabChange && (
                        <div style={{ display: "flex", background: "#18181b", padding: 3, borderRadius: 8, border: "1px solid #27272a" }}>
                            {tabs.map((tab) => (
                                <button key={tab.id} onClick={() => onTabChange(tab.id)} style={tabStyle(activeTab === tab.id)}>
                                    {tab.label}
                                </button>
                            ))}
                        </div>
                    )}

                    {rightActionSlot}
                </div>
            </div>

            <div style={{ flex: 1, display: "flex", width: "100%", overflow: "hidden" }}>
                <div style={{ flex: 1, height: "100%", position: "relative", overflow: "hidden" }}>
                    {children}
                </div>

                <div
                    onPointerDown={startResizingInspector}
                    onPointerMove={onResizeInspector}
                    onPointerUp={stopResizingInspector}
                    title="Tirer pour redimensionner le panneau"
                    style={{
                        width: 5,
                        height: "100%",
                        cursor: "col-resize",
                        background: "#27272a",
                        flexShrink: 0,
                    }}
                />

                <aside style={{ width: inspectorWidth, flexShrink: 0, height: "100%", background: "#121215", display: "flex", flexDirection: "column", overflow: "hidden" }}>
                    {inspector}
                </aside>
            </div>
        </div>
    );
}

const zoomBtnStyle: CSSProperties = {
    padding: "4px 8px",
    borderRadius: 5,
    border: "none",
    background: "transparent",
    color: "#e4e4e7",
    fontSize: 12,
    fontWeight: 600,
    cursor: "pointer",
};

const tabStyle = (active: boolean): CSSProperties => ({
    padding: "4px 10px",
    borderRadius: 6,
    border: "none",
    background: active ? "#27272a" : "transparent",
    color: active ? "#fff" : "#a1a1aa",
    fontSize: 12,
    fontWeight: 600,
    cursor: "pointer",
});