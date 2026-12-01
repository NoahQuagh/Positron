import { useState, useRef, useEffect, type PointerEvent, type CSSProperties } from "react";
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
import { McdInspector } from "./McdInspector";
import { MldView } from "./MldView";
import { MldInspector } from "./MldInspector";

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

type CanvasViewMode = "mcd" | "mld";
type RightPanelMode = "inspector" | "sql";

export function McdEditor() {
    const [diagram, setDiagram] = useState<McdDiagram>(INITIAL_DIAGRAM);
    const [selected, setSelected] = useState<SelectedItem>({ kind: "entity", id: "ent_client" });
    const [selectedMldTableId, setSelectedMldTableId] = useState<string | null>(null);
    const [mldPositions, setMldPositions] = useState<Record<string, { x: number; y: number }>>({});
    const [linkingFromEntityId, setLinkingFromEntityId] = useState<string | null>(null);
    const [dialect, setDialect] = useState<SqlDialect>("mysql");
    const [canvasView, setCanvasView] = useState<CanvasViewMode>("mcd");
    const [rightPanel, setRightPanel] = useState<RightPanelMode>("inspector");
    const [copied, setCopied] = useState<boolean>(false);

    const draggingRef = useRef<{
        kind: "entity" | "association" | "inheritance";
        id: string;
        offsetX: number;
        offsetY: number;
    } | null>(null);

    const mldTables = compileMcdToMld(diagram, mldPositions);
    const sqlOutput = generateSqlFromMcd(diagram, dialect, mldPositions);

    const addEntity = () => {
        const id = `ent_${uid()}`;
        const index = diagram.entities.length + 1;
        const newEntity: McdEntity = {
            id,
            name: `Entite_${index}`,
            alias: "",
            x: 100 + (index * 30) % 250,
            y: 100 + (index * 30) % 200,
            attributes: [
                { id: `attr_${uid()}`, name: `id_entite_${index}`, alias: "", type: "INT", isPrimaryKey: true, isNullable: false },
            ],
        };
        setDiagram((prev) => ({ ...prev, entities: [...prev.entities, newEntity] }));
        setSelected({ kind: "entity", id });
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
            x: 320 + (index * 25) % 200,
            y: 280 + (index * 25) % 150,
            attributes: [],
            links: [],
        };
        setDiagram((prev) => ({ ...prev, associations: [...prev.associations, newAssoc] }));
        setSelected({ kind: "association", id });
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
        setDiagram((prev) => ({ ...prev, inheritances: [...(prev.inheritances ?? []), newInh] }));
        setSelected({ kind: "inheritance", id });
        setCanvasView("mcd");
        setRightPanel("inspector");
    };

    const deleteSelected = () => {
        if (!selected) return;
        if (selected.kind === "entity") {
            setDiagram((prev) => ({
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
            setDiagram((prev) => ({
                ...prev,
                associations: prev.associations.filter((a) => a.id !== selected.id),
            }));
        } else {
            setDiagram((prev) => ({
                ...prev,
                inheritances: (prev.inheritances ?? []).filter((i) => i.id !== selected.id),
            }));
        }
        setSelected(null);
    };

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key !== "Delete") return;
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

    const handlePointerDown = (
        e: PointerEvent<HTMLDivElement>,
        kind: "entity" | "association" | "inheritance",
        id: string,
        currentX: number,
        currentY: number
    ) => {
        e.stopPropagation();

        if (linkingFromEntityId) {
            if (kind === "association") {
                setDiagram((prev) => ({
                    ...prev,
                    associations: prev.associations.map((assoc) =>
                        assoc.id === id
                            ? {
                                ...assoc,
                                links: [
                                    ...assoc.links,
                                    { id: `link_${uid()}`, entityId: linkingFromEntityId, cardinality: "0,n" },
                                ],
                            }
                            : assoc
                    ),
                }));
                setSelected({ kind: "association", id });
                setRightPanel("inspector");
                setLinkingFromEntityId(null);
                return;
            } else if (kind === "inheritance") {
                setDiagram((prev) => ({
                    ...prev,
                    inheritances: (prev.inheritances ?? []).map((inh) =>
                        inh.id === id && inh.parentId !== linkingFromEntityId && !inh.childIds.includes(linkingFromEntityId)
                            ? { ...inh, childIds: [...inh.childIds, linkingFromEntityId] }
                            : inh
                    ),
                }));
                setSelected({ kind: "inheritance", id });
                setRightPanel("inspector");
                setLinkingFromEntityId(null);
                return;
            } else {
                setLinkingFromEntityId(id);
                return;
            }
        }

        setSelected({ kind, id });
        draggingRef.current = {
            kind,
            id,
            offsetX: e.clientX - currentX,
            offsetY: e.clientY - currentY,
        };
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    };

    const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
        const drag = draggingRef.current;
        if (!drag) return;

        const nextX = Math.max(10, e.clientX - drag.offsetX);
        const nextY = Math.max(10, e.clientY - drag.offsetY);

        if (drag.kind === "entity") {
            setDiagram((prev) => ({
                ...prev,
                entities: prev.entities.map((ent) => (ent.id === drag.id ? { ...ent, x: nextX, y: nextY } : ent)),
            }));
        } else if (drag.kind === "association") {
            setDiagram((prev) => ({
                ...prev,
                associations: prev.associations.map((assoc) =>
                    assoc.id === drag.id ? { ...assoc, x: nextX, y: nextY } : assoc
                ),
            }));
        } else {
            setDiagram((prev) => ({
                ...prev,
                inheritances: (prev.inheritances ?? []).map((inh) =>
                    inh.id === drag.id ? { ...inh, x: nextX, y: nextY } : inh
                ),
            }));
        }
    };

    const handlePointerUp = () => {
        draggingRef.current = null;
    };

    const selectedEntity =
        selected?.kind === "entity" ? diagram.entities.find((e) => e.id === selected.id) ?? null : null;
    const selectedAssoc =
        selected?.kind === "association" ? diagram.associations.find((a) => a.id === selected.id) ?? null : null;
    const selectedInheritance =
        selected?.kind === "inheritance"
            ? (diagram.inheritances ?? []).find((i) => i.id === selected.id) ?? null
            : null;

    const updateEntity = (id: string, updater: (e: McdEntity) => McdEntity) => {
        setDiagram((prev) => ({
            ...prev,
            entities: prev.entities.map((e) => (e.id === id ? updater(e) : e)),
        }));
    };

    const updateAssociation = (id: string, updater: (a: McdAssociation) => McdAssociation) => {
        setDiagram((prev) => ({
            ...prev,
            associations: prev.associations.map((a) => (a.id === id ? updater(a) : a)),
        }));
    };

    const updateInheritance = (id: string, updater: (i: McdInheritance) => McdInheritance) => {
        setDiagram((prev) => ({
            ...prev,
            inheritances: (prev.inheritances ?? []).map((i) => (i.id === id ? updater(i) : i)),
        }));
    };

    const updateMldOverride = (tableId: string, updater: (prev: MldTableOverride) => MldTableOverride) => {
        setDiagram((prev) => {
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
        setDiagram((prev) => {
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

    return (
        <div style={{ display: "flex", flexDirection: "column", height: "100%", width: "100%", background: "#09090b", color: "#f4f4f5" }}>
            {/* Barre d'outils */}
            <div style={{ height: 46, padding: "0 16px", borderBottom: "1px solid #27272a", display: "flex", alignItems: "center", justifyContent: "space-between", background: "#121215", flexShrink: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    {canvasView === "mcd" ? (
                        <>
                            <button onClick={addEntity} style={btnStyle("#2563eb")}>
                                <i className="ti ti-table" style={{ marginRight: 6 }} />
                                Entité
                            </button>
                            <button onClick={addAssociation} style={btnStyle("#7c3aed")}>
                                <i className="ti ti-circles-relation" style={{ marginRight: 6 }} />
                                Association
                            </button>
                            <button onClick={addInheritance} disabled={diagram.entities.length === 0} style={btnStyle("#0891b2")}>
                                <i className="ti ti-hierarchy-2" style={{ marginRight: 6 }} />
                                Héritage
                            </button>
                            <button
                                onClick={() =>
                                    setLinkingFromEntityId((prev) =>
                                        prev ? null : selectedEntity?.id ?? diagram.entities[0]?.id ?? null
                                    )
                                }
                                disabled={diagram.entities.length === 0}
                                style={btnStyle(linkingFromEntityId ? "#d97706" : "#27272a")}
                            >
                                <i className="ti ti-vector-bezier-2" style={{ marginRight: 6 }} />
                                {linkingFromEntityId ? "Cliquez sur assoc / héritage..." : "Relier"}
                            </button>
                            {selected && (
                                <button onClick={deleteSelected} title="Raccourci : Suppr" style={btnStyle("#dc2626")}>
                                    <i className="ti ti-trash" style={{ marginRight: 6 }} />
                                    Supprimer
                                </button>
                            )}
                        </>
                    ) : (
                        <span style={{ fontSize: 12, color: "#a1a1aa" }}>
                            Déplacez les tables ou cliquez sur une table pour adapter les colonnes et relations avant export SQL
                        </span>
                    )}
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <div style={{ display: "flex", background: "#18181b", padding: 3, borderRadius: 8, border: "1px solid #27272a" }}>
                        <button onClick={() => setCanvasView("mcd")} style={tabStyle(canvasView === "mcd")}>
                            Vue MCD
                        </button>
                        <button onClick={() => setCanvasView("mld")} style={tabStyle(canvasView === "mld")}>
                            Vue MLD (Tables & Alias)
                        </button>
                    </div>

                    <button
                        onClick={() => setRightPanel((prev) => (prev === "inspector" ? "sql" : "inspector"))}
                        style={btnStyle(rightPanel === "sql" ? "#059669" : "#27272a")}
                    >
                        {rightPanel === "inspector" ? "Voir le code SQL →" : "← Retour à l'inspecteur"}
                    </button>
                </div>
            </div>

            {/* Corps principal : 80% Canvas / 20% Panneau latéral */}
            <div style={{ flex: 1, display: "flex", width: "100%", overflow: "hidden" }}>
                <div style={{ width: "80%", height: "100%", position: "relative", overflow: "hidden" }}>
                    {canvasView === "mld" ? (
                        <MldView
                            tables={mldTables}
                            selectedTableId={selectedMldTableId}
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
                        <div
                            onClick={() => {
                                setSelected(null);
                                setLinkingFromEntityId(null);
                            }}
                            style={{
                                width: "100%",
                                height: "100%",
                                position: "relative",
                                overflow: "auto",
                                backgroundImage: "radial-gradient(#27272a 1px, transparent 1px)",
                                backgroundSize: "20px 20px",
                            }}
                        >
                            <svg style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}>
                                {diagram.associations.map((assoc) =>
                                    assoc.links.map((link, idx) => {
                                        const entity = diagram.entities.find((e) => e.id === link.entityId);
                                        if (!entity) return null;

                                        const x1 = entity.x + 105;
                                        const y1 = entity.y + 45;
                                        const x2 = assoc.x + 65;
                                        const y2 = assoc.y + 22;
                                        const offset = idx * 8;
                                        const labelX = x1 + (x2 - x1) * 0.32;
                                        const labelY = y1 + (y2 - y1) * 0.32 - 6 + offset;
                                        const cardText = link.isRelativeId ? `(${link.cardinality})` : link.cardinality;

                                        return (
                                            <g key={link.id}>
                                                <line x1={x1} y1={y1 + offset} x2={x2} y2={y2 + offset} stroke="#71717a" strokeWidth={2} />
                                                <rect x={labelX - 18} y={labelY - 12} width={36} height={18} rx={4} fill="#18181b" stroke="#3f3f46" />
                                                <text x={labelX} y={labelY + 1} fill="#fbbf24" fontSize={11} fontWeight="bold" textAnchor="middle">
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
                                            <line x1={parent.x + 105} y1={parent.y + 45} x2={tx} y2={ty} stroke="#06b6d4" strokeWidth={2} />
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
                                                        stroke="#06b6d4"
                                                        strokeWidth={2}
                                                        strokeDasharray="4 3"
                                                    />
                                                );
                                            })}
                                        </g>
                                    );
                                })}
                            </svg>

                            {diagram.entities.map((entity) => (
                                <McdEntityNode
                                    key={entity.id}
                                    entity={entity}
                                    isSelected={selected?.kind === "entity" && selected.id === entity.id}
                                    isLinkSource={linkingFromEntityId === entity.id}
                                    onPointerDown={(e, id, x, y) => handlePointerDown(e, "entity", id, x, y)}
                                    onPointerMove={handlePointerMove}
                                    onPointerUp={handlePointerUp}
                                />
                            ))}

                            {diagram.associations.map((assoc) => (
                                <McdAssocNode
                                    key={assoc.id}
                                    association={assoc}
                                    isSelected={selected?.kind === "association" && selected.id === assoc.id}
                                    isLinkingMode={!!linkingFromEntityId}
                                    onPointerDown={(e, id, x, y) => handlePointerDown(e, "association", id, x, y)}
                                    onPointerMove={handlePointerMove}
                                    onPointerUp={handlePointerUp}
                                />
                            ))}

                            {(diagram.inheritances ?? []).map((inh) => {
                                const isSelected = selected?.kind === "inheritance" && selected.id === inh.id;
                                return (
                                    <div
                                        key={inh.id}
                                        onPointerDown={(e) => handlePointerDown(e, "inheritance", inh.id, inh.x, inh.y)}
                                        onPointerMove={handlePointerMove}
                                        onPointerUp={handlePointerUp}
                                        onClick={(e) => e.stopPropagation()}
                                        title="Héritage / Spécialisation"
                                        style={{
                                            position: "absolute",
                                            left: inh.x,
                                            top: inh.y,
                                            width: 48,
                                            height: 40,
                                            cursor: "grab",
                                            userSelect: "none",
                                            display: "grid",
                                            placeItems: "center",
                                        }}
                                    >
                                        <svg width={48} height={40} viewBox="0 0 48 40">
                                            <polygon
                                                points="24,2 46,38 2,38"
                                                fill="#164e63"
                                                stroke={linkingFromEntityId ? "#f59e0b" : isSelected ? "#22d3ee" : "#0891b2"}
                                                strokeWidth={2.5}
                                            />
                                            <text x="24" y="31" fill="#cffafe" fontSize="11" fontWeight="bold" textAnchor="middle">
                                                {inh.constraint === "NONE" ? "△" : inh.constraint}
                                            </text>
                                        </svg>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>

                {/* Panneau latéral droit (20%) */}
                <aside style={{ width: "20%", minWidth: 260, height: "100%", borderLeft: "1px solid #27272a", background: "#121215", display: "flex", flexDirection: "column", overflow: "hidden" }}>
                    {rightPanel === "sql" ? (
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
                    )}
                </aside>
            </div>
        </div>
    );
}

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