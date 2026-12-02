import { useState, useEffect, useRef, type PointerEvent, type CSSProperties } from "react";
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
import { DiagramCanvas, type DiagramViewport, type SelectionBox } from "../../components/diagram-engine/DiagramCanvas";
import { useNodeDrag, type DraggableNodeItem } from "../../components/diagram-engine/useNodeDrag";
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
    | { kind: "inheritance"; id: string };

type LinkingTarget =
    | { kind: "inheritance"; id: string }
    | null;

// Mode unifié : création d'une nouvelle association (targetAssocId = null) OU édition des liens d'une association existante
interface AssocLinkingSession {
    targetAssocId: string | null;
    entityIds: string[];
}

type CanvasViewMode = "mcd" | "mld";
type RightPanelMode = "inspector" | "sql";

const rectsIntersect = (a: SelectionBox, b: SelectionBox) =>
    a.x <= b.x + b.width &&
    a.x + a.width >= b.x &&
    a.y <= b.y + b.height &&
    a.y + a.height >= b.y;

export function McdEditor() {
    const { diagram, updateDiagram, remoteCursors, broadcastCursor } =
        useCollaborativeDiagram<McdDiagram>(INITIAL_DIAGRAM);

    const [selectedItems, setSelectedItems] = useState<SelectedItem[]>([{ kind: "entity", id: "ent_client" }]);
    const [selectedMldTableId, setSelectedMldTableId] = useState<string | null>(null);
    const [mldPositions, setMldPositions] = useState<Record<string, { x: number; y: number }>>({});
    const [linkingTarget, setLinkingTarget] = useState<LinkingTarget>(null);
    const [assocSession, setAssocSession] = useState<AssocLinkingSession | null>(null);
    const [dialect, setDialect] = useState<SqlDialect>("mysql");
    const [canvasView, setCanvasView] = useState<CanvasViewMode>("mcd");
    const [rightPanel, setRightPanel] = useState<RightPanelMode>("inspector");
    const [copied, setCopied] = useState<boolean>(false);

    const [mcdViewport, setMcdViewport] = useState<DiagramViewport>({ pan: { x: 0, y: 0 }, zoom: 1 });
    const [mldViewport, setMldViewport] = useState<DiagramViewport>({ pan: { x: 0, y: 0 }, zoom: 1 });

    const baseSelectionRef = useRef<SelectedItem[]>([]);

    const { isDragging, startDrag, onDragMove, endDrag } = useNodeDrag<"entity" | "association" | "inheritance">(
        mcdViewport,
        (updates) => {
            const entityUpdates = new Map(updates.filter((u) => u.kind === "entity").map((u) => [u.id, u]));
            const assocUpdates = new Map(updates.filter((u) => u.kind === "association").map((u) => [u.id, u]));
            const inhUpdates = new Map(updates.filter((u) => u.kind === "inheritance").map((u) => [u.id, u]));

            updateDiagram((prev) => ({
                ...prev,
                entities:
                    entityUpdates.size > 0
                        ? prev.entities.map((ent) => {
                            const u = entityUpdates.get(ent.id);
                            return u ? { ...ent, x: u.x, y: u.y } : ent;
                        })
                        : prev.entities,
                associations:
                    assocUpdates.size > 0
                        ? prev.associations.map((assoc) => {
                            const u = assocUpdates.get(assoc.id);
                            return u ? { ...assoc, x: u.x, y: u.y } : assoc;
                        })
                        : prev.associations,
                inheritances:
                    inhUpdates.size > 0
                        ? (prev.inheritances ?? []).map((inh) => {
                            const u = inhUpdates.get(inh.id);
                            return u ? { ...inh, x: u.x, y: u.y } : inh;
                        })
                        : prev.inheritances,
            }));
        }
    );

    const mldTables = compileMcdToMld(diagram, mldPositions);
    const sqlOutput = generateSqlFromMcd(diagram, dialect, mldPositions);

    const singleSelected = selectedItems.length === 1 ? selectedItems[0] : null;
    const selectedEntity =
        singleSelected?.kind === "entity" ? diagram.entities.find((e) => e.id === singleSelected.id) ?? null : null;
    const selectedAssoc =
        singleSelected?.kind === "association" ? diagram.associations.find((a) => a.id === singleSelected.id) ?? null : null;
    const selectedInheritance =
        singleSelected?.kind === "inheritance"
            ? (diagram.inheritances ?? []).find((i) => i.id === singleSelected.id) ?? null
            : null;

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
            if (rectsIntersect(box, entBox)) {
                matched.push({ kind: "entity", id: ent.id });
            }
        }

        for (const assoc of diagram.associations) {
            const assocBox: SelectionBox = {
                x: assoc.x,
                y: assoc.y,
                width: 130,
                height: assoc.attributes.length > 0 ? 64 : 42,
            };
            if (rectsIntersect(box, assocBox)) {
                matched.push({ kind: "association", id: assoc.id });
            }
        }

        for (const inh of diagram.inheritances ?? []) {
            const inhBox: SelectionBox = {
                x: inh.x,
                y: inh.y,
                width: 48,
                height: 40,
            };
            if (rectsIntersect(box, inhBox)) {
                matched.push({ kind: "inheritance", id: inh.id });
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
        setSelectedItems([{ kind: "entity", id }]);
        setLinkingTarget(null);
        setAssocSession(null);
        setCanvasView("mcd");
        setRightPanel("inspector");
    };

    const confirmAssocSession = (session: AssocLinkingSession) => {
        // Cas 1 : Mise à jour des liens d'une association existante
        if (session.targetAssocId) {
            const targetId = session.targetAssocId;
            updateDiagram((prev) => ({
                ...prev,
                associations: prev.associations.map((assoc) => {
                    if (assoc.id !== targetId) return assoc;
                    // On conserve les liens existants (et leurs cardinalités) pour les entités restées cochées
                    const keptLinks = assoc.links.filter((l) => session.entityIds.includes(l.entityId));
                    const existingEntityIds = new Set(keptLinks.map((l) => l.entityId));
                    const addedLinks = session.entityIds
                        .filter((eid) => !existingEntityIds.has(eid))
                        .map((entityId, i) => ({
                            id: `link_${uid()}_${i}`,
                            entityId,
                            cardinality: "0,n" as const,
                        }));

                    return {
                        ...assoc,
                        links: [...keptLinks, ...addedLinks],
                    };
                }),
            }));

            setAssocSession(null);
            setSelectedItems([{ kind: "association", id: targetId }]);
            setCanvasView("mcd");
            setRightPanel("inspector");
            return;
        }

        // Cas 2 : Création d'une nouvelle association
        const id = `assoc_${uid()}`;
        const index = diagram.associations.length + 1;
        const linkedEntities = diagram.entities.filter((e) => session.entityIds.includes(e.id));

        const centerX =
            linkedEntities.length > 0
                ? linkedEntities.reduce((sum, e) => sum + e.x + 105, 0) / linkedEntities.length - 65
                : (320 - mcdViewport.pan.x) / mcdViewport.zoom + (index * 25) % 200;

        const centerY =
            linkedEntities.length > 0
                ? linkedEntities.reduce((sum, e) => sum + e.y + 45, 0) / linkedEntities.length - 22
                : (280 - mcdViewport.pan.y) / mcdViewport.zoom + (index * 25) % 150;

        const newAssoc: McdAssociation = {
            id,
            name: `Associer_${index}`,
            alias: "",
            x: Math.round(centerX),
            y: Math.round(centerY),
            attributes: [],
            links: session.entityIds.map((entityId, i) => ({
                id: `link_${uid()}_${i}`,
                entityId,
                cardinality: "0,n",
            })),
        };

        updateDiagram((prev) => ({ ...prev, associations: [...prev.associations, newAssoc] }));
        setAssocSession(null);
        setSelectedItems([{ kind: "association", id }]);
        setCanvasView("mcd");
        setRightPanel("inspector");
    };

    const handleAssociationToolClick = () => {
        if (assocSession !== null) {
            confirmAssocSession(assocSession);
            return;
        }

        setLinkingTarget(null);

        // Si une association est déjà sélectionnée -> on passe en édition de ses liens
        const selectedAssocItem = selectedItems.find((item) => item.kind === "association");
        if (selectedAssocItem) {
            const targetAssoc = diagram.associations.find((a) => a.id === selectedAssocItem.id);
            const preselectedEntitiesFromSelection = selectedItems
                .filter((item) => item.kind === "entity")
                .map((item) => item.id);

            const initialEntityIds = Array.from(
                new Set([
                    ...(targetAssoc?.links.map((l) => l.entityId) ?? []),
                    ...preselectedEntitiesFromSelection,
                ])
            );

            setSelectedItems([{ kind: "association", id: selectedAssocItem.id }]);
            setAssocSession({
                targetAssocId: selectedAssocItem.id,
                entityIds: initialEntityIds,
            });
            return;
        }

        // Sinon -> création d'une nouvelle association à partir des entités éventuellement déjà sélectionnées
        const preselectedEntityIds = selectedItems
            .filter((item) => item.kind === "entity")
            .map((item) => item.id);

        setSelectedItems([]);
        setAssocSession({
            targetAssocId: null,
            entityIds: preselectedEntityIds,
        });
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
        setSelectedItems([{ kind: "inheritance", id }]);
        setLinkingTarget(null);
        setAssocSession(null);
        setCanvasView("mcd");
        setRightPanel("inspector");
    };

    const deleteSelected = () => {
        if (selectedItems.length === 0) return;

        const entityIds = new Set(selectedItems.filter((s) => s.kind === "entity").map((s) => s.id));
        const assocIds = new Set(selectedItems.filter((s) => s.kind === "association").map((s) => s.id));
        const inhIds = new Set(selectedItems.filter((s) => s.kind === "inheritance").map((s) => s.id));

        updateDiagram((prev) => ({
            ...prev,
            entities: prev.entities.filter((e) => !entityIds.has(e.id)),
            associations: prev.associations
                .filter((a) => !assocIds.has(a.id))
                .map((a) => ({
                    ...a,
                    links: a.links.filter((l) => !entityIds.has(l.entityId)),
                })),
            inheritances: (prev.inheritances ?? [])
                .filter((i) => !inhIds.has(i.id) && !entityIds.has(i.parentId))
                .map((i) => ({
                    ...i,
                    childIds: i.childIds.filter((cid) => !entityIds.has(cid)),
                })),
        }));

        if (linkingTarget && inhIds.has(linkingTarget.id)) {
            setLinkingTarget(null);
        }
        setSelectedItems([]);
    };

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            const target = e.target as HTMLElement | null;
            const isTyping =
                target?.tagName === "INPUT" ||
                target?.tagName === "TEXTAREA" ||
                target?.tagName === "SELECT" ||
                target?.isContentEditable;

            if (isTyping || canvasView !== "mcd") return;

            if (assocSession !== null) {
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

            if ((e.key === "Backspace" || e.key === "Delete") && selectedItems.length > 0) {
                e.preventDefault();
                deleteSelected();
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [selectedItems, canvasView, assocSession]);

    const getDraggableItemsForSelection = (
        selection: SelectedItem[]
    ): DraggableNodeItem<"entity" | "association" | "inheritance">[] => {
        const items: DraggableNodeItem<"entity" | "association" | "inheritance">[] = [];
        for (const s of selection) {
            if (s.kind === "entity") {
                const ent = diagram.entities.find((x) => x.id === s.id);
                if (ent) items.push({ kind: "entity", id: ent.id, x: ent.x, y: ent.y });
            } else if (s.kind === "association") {
                const assoc = diagram.associations.find((x) => x.id === s.id);
                if (assoc) items.push({ kind: "association", id: assoc.id, x: assoc.x, y: assoc.y });
            } else {
                const inh = (diagram.inheritances ?? []).find((x) => x.id === s.id);
                if (inh) items.push({ kind: "inheritance", id: inh.id, x: inh.x, y: inh.y });
            }
        }
        return items;
    };

    const handleNodePointerDown = (
        e: PointerEvent<HTMLDivElement>,
        kind: "entity" | "association" | "inheritance",
        id: string,
        currentX: number,
        currentY: number
    ) => {
        if (e.button !== 0) return;
        e.stopPropagation();

        // Mode création / liaison d'association en cours
        if (assocSession !== null) {
            if (kind === "entity") {
                // Clic sur une entité : l'ajouter ou la retirer de la liste à lier
                setAssocSession((prev) => {
                    if (!prev) return null;
                    const exists = prev.entityIds.includes(id);
                    return {
                        ...prev,
                        entityIds: exists
                            ? prev.entityIds.filter((eid) => eid !== id)
                            : [...prev.entityIds, id],
                    };
                });
            } else if (kind === "association") {
                // Clic sur une association existante : basculer sur cette association (ou revenir en mode création si on reclique dessus)
                const targetAssoc = diagram.associations.find((a) => a.id === id);
                if (assocSession.targetAssocId === id) {
                    setAssocSession({ targetAssocId: null, entityIds: [] });
                    setSelectedItems([]);
                } else {
                    const linkedIds = targetAssoc?.links.map((l) => l.entityId) ?? [];
                    setAssocSession({
                        targetAssocId: id,
                        entityIds: Array.from(new Set([...linkedIds, ...assocSession.entityIds])),
                    });
                    setSelectedItems([{ kind: "association", id }]);
                }
            }
            return;
        }

        // Mode liaison d'héritage
        if (linkingTarget?.kind === "inheritance") {
            if (kind === "entity") {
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
            } else if (kind === "inheritance") {
                setLinkingTarget({ kind, id });
                setSelectedItems([{ kind, id }]);
            }

            startDrag(e, [{ kind, id, x: currentX, y: currentY }]);
            return;
        }

        const alreadySelected = isItemSelected(kind, id);
        let nextSelection: SelectedItem[];

        if (e.shiftKey || e.ctrlKey || e.metaKey) {
            nextSelection = alreadySelected
                ? selectedItems.filter((item) => !(item.kind === kind && item.id === id))
                : [...selectedItems, { kind, id }];
        } else if (alreadySelected) {
            nextSelection = selectedItems;
        } else {
            nextSelection = [{ kind, id }];
        }

        setSelectedItems(nextSelection);
        startDrag(e, getDraggableItemsForSelection(nextSelection));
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
    const isAssocSessionActive = assocSession !== null;
    const isEditingExistingAssoc = Boolean(assocSession?.targetAssocId);

    const mcdTools =
        canvasView === "mcd" ? (
            <>
                <button
                    onClick={addEntity}
                    disabled={isAssocSessionActive}
                    className="btn-toolSlot"
                    style={{ ...btnStyleTool("transparent"), opacity: isAssocSessionActive ? 0.4 : 1 }}
                    title="Ajouter une entité"
                >
                    <i className="ti ti-freeze-row"></i>
                </button>

                <button
                    onClick={handleAssociationToolClick}
                    className={isAssocSessionActive ? undefined : "btn-toolSlot"}
                    style={{
                        ...btnStyleTool(isAssocSessionActive ? "#16a34a" : "transparent"),
                        width: isAssocSessionActive ? "auto" : 37,
                        padding: isAssocSessionActive ? "0 12px" : 8,
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        gap: 6,
                        transition: "all 0.15s ease",
                    }}
                    title={
                        isAssocSessionActive
                            ? isEditingExistingAssoc
                                ? "Valider les liens de l'association (Entrée)"
                                : "Valider et créer l'association (Entrée)"
                            : selectedAssoc
                                ? `Modifier les entités liées à "${selectedAssoc.name}"`
                                : "Créer une association et relier des entités"
                    }
                >
                    <i className={isAssocSessionActive ? "ti ti-check" : "ti ti-connection"} />
                    {isAssocSessionActive && (
                        <span style={{ fontSize: 12, fontWeight: 700 }}>
                            {isEditingExistingAssoc ? "Lier" : "Valider"} ({assocSession.entityIds.length})
                        </span>
                    )}
                </button>

                {isAssocSessionActive && (
                    <button
                        onClick={() => setAssocSession(null)}
                        style={btnStyleTool("#27272a")}
                        title="Annuler (Échap)"
                    >
                        <i className="ti ti-x" />
                    </button>
                )}

                <button
                    onClick={addInheritance}
                    disabled={diagram.entities.length === 0 || isAssocSessionActive}
                    className="btn-toolSlot"
                    style={{ ...btnStyleTool("transparent"), opacity: isAssocSessionActive ? 0.4 : 1 }}
                    title="Ajouter un héritage"
                >
                    <i className="ti ti-triangle"></i>
                </button>

                {!isAssocSessionActive && (singleSelected?.kind === "inheritance" || linkingTarget?.kind === "inheritance") && (
                    <button
                        onClick={() => {
                            if (linkingTarget) {
                                setLinkingTarget(null);
                            } else if (singleSelected?.kind === "inheritance") {
                                setLinkingTarget({ kind: "inheritance", id: singleSelected.id });
                            }
                        }}
                        style={btnStyleTool(linkingTarget ? "#d97706" : "#27272a")}
                        title="Relier des entités filles à cet héritage"
                    >
                        <i className="ti ti-vector-bezier-2" />
                    </button>
                )}

                {!isAssocSessionActive && selectedItems.length > 1 && (
                    <span style={{ fontSize: 12, color: "#a1a1aa", marginLeft: 4 }}>
                        {selectedItems.length} éléments sélectionnés
                    </span>
                )}
            </>
        ) : (
            <button style={btnStyleTool("#2563eb")} title="Options">
                <i className="ti ti-dots"></i>
            </button>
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

    const mcdMenuBar = (
        <>
            <button className="btn-menu">Fichier</button>
            <button className="btn-menu">Édition</button>
            <button className="btn-menu">Affichage</button>
            <button className="btn-menu">Exporter</button>
            <button className="btn-menu">Paramètre</button>
            <button className="btn-menu">Aide</button>
        </>
    );

    return (
        <DiagramWorkspace<CanvasViewMode>
            toolsSlot={mcdTools}
            menuBarSlot={mcdMenuBar}
            tabs={[
                { id: "mcd", label: "MCD" },
                { id: "mld", label: "MLD" },
            ]}
            activeTab={canvasView}
            onTabChange={(nextView) => {
                setCanvasView(nextView);
                setAssocSession(null);
                setLinkingTarget(null);
            }}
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
                    onMarqueeSelect={handleMarqueeSelect}
                    onCanvasClick={() => {
                        if (assocSession !== null) return;
                        setSelectedItems([]);
                        setLinkingTarget(null);
                    }}
                    svgLayer={mcdSvgLayer}
                >
                    {diagram.entities.map((entity) => {
                        const isLinkedToTarget =
                            assocSession !== null
                                ? assocSession.entityIds.includes(entity.id)
                                : linkingTarget?.kind === "inheritance"
                                    ? (diagram.inheritances ?? [])
                                    .find((i) => i.id === linkingTarget.id)
                                    ?.childIds.includes(entity.id) ?? false
                                    : false;

                        return (
                            <McdEntityNode
                                key={entity.id}
                                entity={entity}
                                isSelected={isItemSelected("entity", entity.id)}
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
                            isSelected={isItemSelected("association", assoc.id)}
                            isLinkingMode={assocSession?.targetAssocId === assoc.id}
                            onPointerDown={(e, id, x, y) => handleNodePointerDown(e, "association", id, x, y)}
                            onPointerMove={onDragMove}
                            onPointerUp={endDrag}
                        />
                    ))}

                    {(diagram.inheritances ?? []).map((inh) => (
                        <McdInheritanceNode
                            key={inh.id}
                            inheritance={inh}
                            isSelected={isItemSelected("inheritance", inh.id)}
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
    width: 37,
    height: 37,
    paddingTop: 8,
    padding: 8,
    borderRadius: 6,
    border: "none",
    background: bg,
    color: "#fff",
    fontSize: 18,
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