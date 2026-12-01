import { useState, useEffect, type PointerEvent, type CSSProperties } from "react";
import type {
    McdDiagram,
    McdEntity,
    McdAssociation,
    McdInheritance,
    MldTableOverride,
} from "../../types/mcd";
import { compileMcdToMld, generateSqlFromMcd, type SqlDialect } from "./sqlGenerator";
import { McdEntityNode } from "./McdEntityNode";
import { McdAssocNode } from "./McdAssocNode";
import { McdInheritanceNode } from "./McdInheritanceNode";
import { McdInspector } from "./McdInspector";
import { MldView } from "./MldView";
import { MldInspector } from "./MldInspector";
import { DiagramWorkspace } from "../../components/diagram-engine/DiagramWorkspace";
import { DiagramCanvas, type DiagramViewport } from "../../components/diagram-engine/DiagramCanvas";
import { useNodeDrag } from "../../components/diagram-engine/useNodeDrag";
import { useCollaborativeDiagram } from "../../components/diagram-engine/useCollaborativeDiagram";

const uid = () => Math.random().toString(36).slice(2, 9);

const INITIAL_DIAGRAM: McdDiagram = {
    entities: [
        {
            id: "ent_client",
            name: "Client",
            alias: "",
            x: 90,
            y: 120,
            attributes: [
                { id: "a1", name: "id_client", alias: "", type: "INT", isPrimaryKey: true, isNullable: false },
                { id: "a2", name: "nom", alias: "", type: "VARCHAR(255)", isPrimaryKey: false, isNullable: false },
                { id: "a3", name: "email", alias: "", type: "VARCHAR(255)", isPrimaryKey: false, isNullable: false, isUnique: true },
            ],
        },
        {
            id: "ent_commande",
            name: "Commande",
            alias: "",
            x: 540,
            y: 120,
            attributes: [
                { id: "a4", name: "id_commande", alias: "", type: "INT", isPrimaryKey: true, isNullable: false },
                { id: "a5", name: "date_commande", alias: "", type: "DATETIME", isPrimaryKey: false, isNullable: false },
                { id: "a6", name: "montant_total", alias: "", type: "DECIMAL(10,2)", isPrimaryKey: false, isNullable: false },
            ],
        },
    ],
    associations: [
        {
            id: "assoc_passer",
            name: "Passer",
            alias: "",
            x: 335,
            y: 155,
            attributes: [],
            links: [
                { id: "l1", entityId: "ent_client", cardinality: "0,n" },
                { id: "l2", entityId: "ent_commande", cardinality: "1,1" },
            ],
        },
    ],
    inheritances: [],
    mldOverrides: {},
};

type SelectedItem =
    | { kind: "entity"; id: string }
    | { kind: "association"; id: string }
    | { kind: "inheritance"; id: string }
    | null;

type LinkingTarget =
    | { kind: "association"; id: string }
    | { kind: "inheritance"; id: string }
    | null;

type CanvasViewMode = "mcd" | "mld";
type RightPanelMode = "inspector" | "sql";

export function McdEditor() {
    const { diagram, updateDiagram, remoteCursors, broadcastCursor } =
        useCollaborativeDiagram<McdDiagram>(INITIAL_DIAGRAM);

    const [selected, setSelected] = useState<SelectedItem>({ kind: "entity", id: "ent_client" });
    const [selectedMldTableId, setSelectedMldTableId] = useState<string | null>(null);
    const [mldPositions, setMldPositions] = useState<Record<string, { x: number; y: number }>>({});
    const [linkingTarget, setLinkingTarget] = useState<LinkingTarget>(null);
    const [dialect, setDialect] = useState<SqlDialect>("mysql");
    const [canvasView, setCanvasView] = useState<CanvasViewMode>("mcd");
    const [rightPanel, setRightPanel] = useState<RightPanelMode>("inspector");
    const [copied, setCopied] = useState<boolean>(false);

    const [mcdViewport, setMcdViewport] = useState<DiagramViewport>({ pan: { x: 0, y: 0 }, zoom: 1 });
    const [mldViewport, setMldViewport] = useState<DiagramViewport>({ pan: { x: 0, y: 0 }, zoom: 1 });

    const { isDragging, startDrag, onDragMove, endDrag } = useNodeDrag<"entity" | "association" | "inheritance">(
        mcdViewport,
        (kind, id, x, y) => {
            if (kind === "entity") {
                updateDiagram((prev) => ({
                    ...prev,
                    entities: prev.entities.map((ent) => (ent.id === id ? { ...ent, x, y } : ent)),
                }));
            } else if (kind === "association") {
                updateDiagram((prev) => ({
                    ...prev,
                    associations: prev.associations.map((assoc) => (assoc.id === id ? { ...assoc, x, y } : assoc)),
                }));
            } else {
                updateDiagram((prev) => ({
                    ...prev,
                    inheritances: (prev.inheritances ?? []).map((inh) => (inh.id === id ? { ...inh, x, y } : inh)),
                }));
            }
        }
    );

    const mldTables = compileMcdToMld(diagram, mldPositions);
    const sqlOutput = generateSqlFromMcd(diagram, dialect, mldPositions);

    const selectedEntity =
        selected?.kind === "entity" ? diagram.entities.find((e) => e.id === selected.id) ?? null : null;
    const selectedAssoc =
        selected?.kind === "association" ? diagram.associations.find((a) => a.id === selected.id) ?? null : null;
    const selectedInheritance =
        selected?.kind === "inheritance"
            ? (diagram.inheritances ?? []).find((i) => i.id === selected.id) ?? null
            : null;

    const addEntity = () => {
        const id = `ent_${uid()}`;
        const index = diagram.entities.length + 1;
        const newEntity: McdEntity = {
            id,
            name: `Entite_${index}`,
            alias: "",
            x: (100 - mcdViewport.pan.x) / mcdViewport.zoom + (index * 30) % 250,
            y: (100 - mcdViewport.pan.y) / mcdViewport.zoom + (index * 30) % 200,
            attributes: [
                { id: `attr_${uid()}`, name: `id_entite_${index}`, alias: "", type: "INT", isPrimaryKey: true, isNullable: false },
            ],
        };
        updateDiagram((prev) => ({ ...prev, entities: [...prev.entities, newEntity] }));
        setSelected({ kind: "entity", id });
        setLinkingTarget(null);
        setCanvasView("mcd");
        setRightPanel("inspector");
    };

    const addAssociation = () => {
        const id = `assoc_${uid()}`;
        const index = diagram.associations.length + 1;
        const newAssoc: McdAssociation = {
            id,
            name: `Associer_${index}`,
            alias: "",
            x: (320 - mcdViewport.pan.x) / mcdViewport.zoom + (index * 25) % 200,
            y: (280 - mcdViewport.pan.y) / mcdViewport.zoom + (index * 25) % 150,
            attributes: [],
            links: [],
        };
        updateDiagram((prev) => ({ ...prev, associations: [...prev.associations, newAssoc] }));
        setSelected({ kind: "association", id });
        setLinkingTarget(null);
        setCanvasView("mcd");
        setRightPanel("inspector");
    };

    const addInheritance = () => {
        if (diagram.entities.length === 0) return;
        const id = `inh_${uid()}`;
        const parent = selectedEntity ?? diagram.entities[0];
        const newInh: McdInheritance = {
            id,
            parentId: parent.id,
            childIds: [],
            constraint: "XT",
            strategy: "JOINED",
            x: parent.x + 80,
            y: parent.y + 150,
        };
        updateDiagram((prev) => ({ ...prev, inheritances: [...(prev.inheritances ?? []), newInh] }));
        setSelected({ kind: "inheritance", id });
        setLinkingTarget(null);
        setCanvasView("mcd");
        setRightPanel("inspector");
    };

    const deleteSelected = () => {
        if (!selected) return;
        if (selected.kind === "entity") {
            updateDiagram((prev) => ({
                ...prev,
                entities: prev.entities.filter((e) => e.id !== selected.id),
                associations: prev.associations.map((a) => ({
                    ...a,
                    links: a.links.filter((l) => l.entityId !== selected.id),
                })),
                inheritances: (prev.inheritances ?? [])
                    .filter((i) => i.parentId !== selected.id)
                    .map((i) => ({ ...i, childIds: i.childIds.filter((cid) => cid !== selected.id) })),
            }));
        } else if (selected.kind === "association") {
            updateDiagram((prev) => ({
                ...prev,
                associations: prev.associations.filter((a) => a.id !== selected.id),
            }));
        } else {
            updateDiagram((prev) => ({
                ...prev,
                inheritances: (prev.inheritances ?? []).filter((i) => i.id !== selected.id),
            }));
        }
        if (linkingTarget?.id === selected.id) {
            setLinkingTarget(null);
        }
        setSelected(null);
    };

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key !== "Backspace") return;
            const target = e.target as HTMLElement | null;
            const isTyping =
                target?.tagName === "INPUT" ||
                target?.tagName === "TEXTAREA" ||
                target?.tagName === "SELECT" ||
                target?.isContentEditable;

            if (isTyping || !selected || canvasView !== "mcd") return;
            e.preventDefault();
            deleteSelected();
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [selected, canvasView]);

    const handleNodePointerDown = (
        e: PointerEvent<HTMLDivElement>,
        kind: "entity" | "association" | "inheritance",
        id: string,
        currentX: number,
        currentY: number
    ) => {
        e.stopPropagation();

        if (linkingTarget) {
            if (kind === "entity") {
                if (linkingTarget.kind === "association") {
                    updateDiagram((prev) => ({
                        ...prev,
                        associations: prev.associations.map((assoc) => {
                            if (assoc.id !== linkingTarget.id) return assoc;
                            const alreadyLinked = assoc.links.some((l) => l.entityId === id);
                            return {
                                ...assoc,
                                links: alreadyLinked
                                    ? assoc.links.filter((l) => l.entityId !== id)
                                    : [...assoc.links, { id: `link_${uid()}`, entityId: id, cardinality: "0,n" }],
                            };
                        }),
                    }));
                } else {
                    updateDiagram((prev) => ({
                        ...prev,
                        inheritances: (prev.inheritances ?? []).map((inh) => {
                            if (inh.id !== linkingTarget.id || inh.parentId === id) return inh;
                            const alreadyChild = inh.childIds.includes(id);
                            return {
                                ...inh,
                                childIds: alreadyChild
                                    ? inh.childIds.filter((cid) => cid !== id)
                                    : [...inh.childIds, id],
                            };
                        }),
                    }));
                }
            } else {
                setLinkingTarget({ kind, id });
                setSelected({ kind, id });
            }

            startDrag(e, kind, id, currentX, currentY);
            return;
        }

        setSelected({ kind, id });
        startDrag(e, kind, id, currentX, currentY);
    };

    const updateEntity = (id: string, updater: (e: McdEntity) => McdEntity) => {
        updateDiagram((prev) => ({
            ...prev,
            entities: prev.entities.map((e) => (e.id === id ? updater(e) : e)),
        }));
    };

    const updateAssociation = (id: string, updater: (a: McdAssociation) => McdAssociation) => {
        updateDiagram((prev) => ({
            ...prev,
            associations: prev.associations.map((a) => (a.id === id ? updater(a) : a)),
        }));
    };

    const updateInheritance = (id: string, updater: (i: McdInheritance) => McdInheritance) => {
        updateDiagram((prev) => ({
            ...prev,
            inheritances: (prev.inheritances ?? []).map((i) => (i.id === id ? updater(i) : i)),
        }));
    };

    const updateMldOverride = (tableId: string, updater: (prev: MldTableOverride) => MldTableOverride) => {
        updateDiagram((prev) => {
            const current = prev.mldOverrides?.[tableId] ?? {};
            return {
                ...prev,
                mldOverrides: {
                    ...prev.mldOverrides,
                    [tableId]: updater(current),
                },
            };
        });
    };

    const resetMldOverride = (tableId: string) => {
        updateDiagram((prev) => {
            const copy = { ...(prev.mldOverrides ?? {}) };
            delete copy[tableId];
            return { ...prev, mldOverrides: copy };
        });
    };

    const handleCopySql = async () => {
        await navigator.clipboard.writeText(sqlOutput);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
    };

    const handleDownloadSql = () => {
        const blob = new Blob([sqlOutput], { type: "application/sql" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `schema_${dialect}.sql`;
        a.click();
        URL.revokeObjectURL(url);
    };

    const activeViewport = canvasView === "mcd" ? mcdViewport : mldViewport;

    const mcdTools =
        canvasView === "mcd" ? (
            <>
                <button onClick={addEntity} style={btnStyleTool("#2563eb")} title="Ajouter une entité">
                    <i className="ti ti-table" />
                </button>
                <button onClick={addAssociation} style={btnStyleTool("#7c3aed")} title="Ajouter une association">
                    <i className="ti ti-circles-relation" />
                </button>
                <button onClick={addInheritance} disabled={diagram.entities.length === 0} style={btnStyleTool("#0891b2")} title="Ajouter un héritage">
                    <i className="ti ti-hierarchy-2" />
                </button>
                <button
                    onClick={() => {
                        if (linkingTarget) {
                            setLinkingTarget(null);
                        } else if (selected?.kind === "association" || selected?.kind === "inheritance") {
                            setLinkingTarget({ kind: selected.kind, id: selected.id });
                        } else if (diagram.associations.length > 0) {
                            const firstAssoc = diagram.associations[0];
                            setSelected({ kind: "association", id: firstAssoc.id });
                            setLinkingTarget({ kind: "association", id: firstAssoc.id });
                        } else if ((diagram.inheritances ?? []).length > 0) {
                            const firstInh = diagram.inheritances![0];
                            setSelected({ kind: "inheritance", id: firstInh.id });
                            setLinkingTarget({ kind: "inheritance", id: firstInh.id });
                        }
                    }}
                    disabled={diagram.associations.length === 0 && (diagram.inheritances ?? []).length === 0}
                    style={btnStyleTool(linkingTarget ? "#d97706" : "#27272a")}
                    title="Relier des entités à l'association ou l'héritage sélectionné"
                >
                    <i className="ti ti-vector-bezier-2" />
                </button>
            </>
        ) : (
            <span style={{ fontSize: 12, color: "#a1a1aa" }}>
                Déplacez les tables ou cliquez sur une table pour adapter les colonnes et relations avant export SQL
            </span>
        );

    const inspectorNode =
        rightPanel === "sql" ? (
            <div style={{ flex: 1, display: "flex", flexDirection: "column", background: "#0c0c0e", overflow: "hidden" }}>
                <div style={{ padding: "10px 12px", borderBottom: "1px solid #27272a", display: "flex", flexDirection: "column", gap: 8 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <strong style={{ fontSize: 13 }}>Script DDL SQL</strong>
                        <div style={{ display: "flex", gap: 6 }}>
                            <button onClick={handleCopySql} style={btnStyle("#27272a")}>
                                {copied ? "Copié !" : "Copier"}
                            </button>
                            <button onClick={handleDownloadSql} style={btnStyle("#16a34a")}>
                                .sql ↓
                            </button>
                        </div>
                    </div>
                    <select
                        value={dialect}
                        onChange={(e) => setDialect(e.target.value as SqlDialect)}
                        style={{ width: "100%", padding: "4px 8px", borderRadius: 6, border: "1px solid #3f3f46", background: "#18181b", color: "#fff", fontSize: 12 }}
                    >
                        <option value="mysql">MySQL / MariaDB</option>
                        <option value="postgresql">PostgreSQL</option>
                    </select>
                </div>

                <pre style={{ flex: 1, margin: 0, padding: 12, overflow: "auto", fontSize: 12, lineHeight: 1.5, color: "#a5f3fc", fontFamily: "monospace" }}>
                    {sqlOutput}
                </pre>
            </div>
        ) : canvasView === "mld" ? (
            <MldInspector
                diagram={diagram}
                mldTables={mldTables}
                selectedTableId={selectedMldTableId}
                onUpdateOverride={updateMldOverride}
                onResetOverride={resetMldOverride}
            />
        ) : (
            <McdInspector
                entities={diagram.entities}
                selectedEntity={selectedEntity}
                selectedAssoc={selectedAssoc}
                selectedInheritance={selectedInheritance}
                onUpdateEntity={updateEntity}
                onUpdateAssociation={updateAssociation}
                onUpdateInheritance={updateInheritance}
            />
        );

    const mcdSvgLayer = (
        <>
            {diagram.associations.map((assoc) =>
                assoc.links.map((link, idx) => {
                    const entity = diagram.entities.find((e) => e.id === link.entityId);
                    if (!entity) return null;

                    const entWidth = 210;
                    const entHeight = 46 + entity.attributes.length * 22;

                    const offset = idx * 8;
                    const cx1 = entity.x + entWidth / 2;
                    const cy1 = entity.y + entHeight / 2 + offset;
                    const cx2 = assoc.x + 65;
                    const cy2 = assoc.y + 22 + offset;

                    const dx = cx2 - cx1;
                    const dy = cy2 - cy1;
                    const dist = Math.hypot(dx, dy) || 1;
                    const ux = dx / dist;
                    const uy = dy / dist;

                    const halfW = entWidth / 2;
                    const halfH = entHeight / 2;
                    const tx = Math.abs(ux) > 0.001 ? halfW / Math.abs(ux) : Infinity;
                    const ty = Math.abs(uy) > 0.001 ? halfH / Math.abs(uy) : Infinity;
                    const edgeDist = Math.min(tx, ty);

                    const visibleDist = Math.max(0, dist - edgeDist - 45);
                    const labelOffset = edgeDist + Math.min(26, visibleDist * 0.5);

                    const labelX = cx1 + ux * labelOffset;
                    const labelY = cy1 + uy * labelOffset;
                    const cardText = link.isRelativeId ? `(${link.cardinality})` : link.cardinality;

                    return (
                        <g key={link.id}>
                            <line x1={cx1} y1={cy1} x2={cx2} y2={cy2} stroke="var(--color-line-assos)" strokeWidth={2} />
                            <rect x={labelX - 18} y={labelY - 10} width={36} height={18} rx={4} fill="var(--bg-cardinalite)" stroke="var(--border-color-cardinalite)" />
                            <text x={labelX} y={labelY + 3} fill="var(--color-text-cardinalite)" fontSize={11} fontWeight="bold" textAnchor="middle">
                                {cardText}
                            </text>
                        </g>
                    );
                })
            )}

            {(diagram.inheritances ?? []).map((inh) => {
                const parent = diagram.entities.find((e) => e.id === inh.parentId);
                if (!parent) return null;

                const tx = inh.x + 24;
                const ty = inh.y + 20;

                return (
                    <g key={inh.id}>
                        <line x1={parent.x + 105} y1={parent.y + 45} x2={tx} y2={ty} stroke="var(--color-line-inheritances)" strokeWidth={2} />
                        {inh.childIds.map((cid) => {
                            const child = diagram.entities.find((e) => e.id === cid);
                            if (!child) return null;
                            return (
                                <line
                                    key={cid}
                                    x1={tx}
                                    y1={ty}
                                    x2={child.x + 105}
                                    y2={child.y + 45}
                                    stroke="var(--color-line-inheritances)"
                                    strokeWidth={2}
                                    strokeDasharray="4 3"
                                />
                            );
                        })}
                    </g>
                );
            })}
        </>
    );

    return (
        <DiagramWorkspace<CanvasViewMode>
            toolsSlot={mcdTools}
            tabs={[
                { id: "mcd", label: "MCD" },
                { id: "mld", label: "MLD" },
            ]}
            activeTab={canvasView}
            onTabChange={setCanvasView}
            zoom={activeViewport.zoom}
            onZoomChange={(nextZoom) => {
                if (canvasView === "mcd") setMcdViewport((v) => ({ ...v, zoom: nextZoom }));
                else setMldViewport((v) => ({ ...v, zoom: nextZoom }));
            }}
            onResetView={() => {
                if (canvasView === "mcd") setMcdViewport({ pan: { x: 0, y: 0 }, zoom: 1 });
                else setMldViewport({ pan: { x: 0, y: 0 }, zoom: 1 });
            }}
            rightActionSlot={
                <button
                    onClick={() => setRightPanel((prev) => (prev === "inspector" ? "sql" : "inspector"))}
                    style={btnStyle(rightPanel === "sql" ? "#059669" : "#27272a")}
                >
                    {rightPanel === "inspector" ? "code SQL →" : "← inspecteur"}
                </button>
            }
            inspector={inspectorNode}
        >
            {canvasView === "mld" ? (
                <MldView
                    tables={mldTables}
                    selectedTableId={selectedMldTableId}
                    viewport={mldViewport}
                    onViewportChange={setMldViewport}
                    onCursorMove={broadcastCursor}
                    remoteCursors={remoteCursors}
                    onSelectTable={(id) => {
                        setSelectedMldTableId(id);
                        setRightPanel("inspector");
                    }}
                    onMoveTable={(id, x, y) =>
                        setMldPositions((prev) => ({
                            ...prev,
                            [id]: { x, y },
                        }))
                    }
                />
            ) : (
                <DiagramCanvas
                    viewport={mcdViewport}
                    onViewportChange={setMcdViewport}
                    isDraggingNode={isDragging}
                    onCursorMove={broadcastCursor}
                    remoteCursors={remoteCursors}
                    onCanvasClick={() => {
                        setSelected(null);
                        setLinkingTarget(null);
                    }}
                    svgLayer={mcdSvgLayer}
                >
                    {diagram.entities.map((entity) => {
                        const isLinkedToTarget =
                            linkingTarget?.kind === "association"
                                ? diagram.associations
                                .find((a) => a.id === linkingTarget.id)
                                ?.links.some((l) => l.entityId === entity.id) ?? false
                                : linkingTarget?.kind === "inheritance"
                                    ? (diagram.inheritances ?? [])
                                    .find((i) => i.id === linkingTarget.id)
                                    ?.childIds.includes(entity.id) ?? false
                                    : false;

                        return (
                            <McdEntityNode
                                key={entity.id}
                                entity={entity}
                                isSelected={selected?.kind === "entity" && selected.id === entity.id}
                                isLinkSource={isLinkedToTarget}
                                onPointerDown={(e, id, x, y) => handleNodePointerDown(e, "entity", id, x, y)}
                                onPointerMove={onDragMove}
                                onPointerUp={endDrag}
                            />
                        );
                    })}

                    {diagram.associations.map((assoc) => (
                        <McdAssocNode
                            key={assoc.id}
                            association={assoc}
                            isSelected={selected?.kind === "association" && selected.id === assoc.id}
                            isLinkingMode={linkingTarget?.kind === "association" && linkingTarget.id === assoc.id}
                            onPointerDown={(e, id, x, y) => handleNodePointerDown(e, "association", id, x, y)}
                            onPointerMove={onDragMove}
                            onPointerUp={endDrag}
                        />
                    ))}

                    {(diagram.inheritances ?? []).map((inh) => (
                        <McdInheritanceNode
                            key={inh.id}
                            inheritance={inh}
                            isSelected={selected?.kind === "inheritance" && selected.id === inh.id}
                            isLinkingMode={linkingTarget?.kind === "inheritance" && linkingTarget.id === inh.id}
                            onPointerDown={(e, id, x, y) => handleNodePointerDown(e, "inheritance", id, x, y)}
                            onPointerMove={onDragMove}
                            onPointerUp={endDrag}
                        />
                    ))}
                </DiagramCanvas>
            )}
        </DiagramWorkspace>
    );
}

const btnStyleTool = (bg: string): CSSProperties => ({
    height: "36px",
    width: "36px",
    borderRadius: 6,
    border: "none",
    background: bg,
    color: "#fff",
    fontSize: 15,
    fontWeight: 600,
    cursor: "pointer",
});

const btnStyle = (bg: string): CSSProperties => ({
    padding: "6px 12px",
    borderRadius: 6,
    border: "none",
    background: bg,
    color: "#fff",
    fontSize: 12,
    fontWeight: 600,
    cursor: "pointer",
});