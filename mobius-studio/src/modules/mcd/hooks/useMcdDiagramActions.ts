import { useRef, useEffect } from "react";
import type {
    CifKind,
    McdAssociation,
    McdCifConstraint,
    McdCommentNote,
    McdDiagram,
    McdEntity,
    McdInheritance,
    MldCartouche,
    MldTableOverride,
} from "../../../types/mcd";
import type { DiagramViewport } from "../../../components/diagram-engine/DiagramCanvas";
import {
    DEFAULT_CARTOUCHE,
    uid,
    type CanvasViewMode,
    type LinkingTarget,
    type RightPanelMode,
    type SelectedItem,
} from "../constants/initialDiagram";

type DiagramUpdater = (prev: McdDiagram) => McdDiagram;

interface UseMcdDiagramActionsParams {
    diagram: McdDiagram;
    updateDiagram: (updater: DiagramUpdater) => void;
    mcdViewport: DiagramViewport;
    mldViewport: DiagramViewport;
    canvasView: CanvasViewMode;
    selectedItems: SelectedItem[];
    selectedEntity: McdEntity | null;
    selectedMldCommentId: string | null;
    linkingTarget: LinkingTarget;
    setSelectedItems: (items: SelectedItem[]) => void;
    setSelectedMldTableId: (id: string | null) => void;
    setSelectedMldCommentId: (id: string | null) => void;
    setLinkingTarget: (target: LinkingTarget) => void;
    setAssocSession: (session: null) => void;
    setCanvasView: (view: CanvasViewMode) => void;
    setRightPanel: (panel: RightPanelMode) => void;
}

export function useMcdDiagramActions({
                                         diagram,
                                         updateDiagram,
                                         mcdViewport,
                                         mldViewport,
                                         canvasView,
                                         selectedItems,
                                         selectedEntity,
                                         selectedMldCommentId,
                                         linkingTarget,
                                         setSelectedItems,
                                         setSelectedMldTableId,
                                         setSelectedMldCommentId,
                                         setLinkingTarget,
                                         setAssocSession,
                                         setCanvasView,
                                         setRightPanel,
                                     }: UseMcdDiagramActionsParams) {
    const timersRef = useRef(new Map<string, number>());
    const pendingUpdatersRef = useRef(new Map<string, DiagramUpdater>());

    const scheduleDiagramUpdate = (
        key: string,
        updater: DiagramUpdater,
        delay = 350
    ) => {
        pendingUpdatersRef.current.set(key, updater);

        const existingTimer = timersRef.current.get(key);
        if (existingTimer !== undefined) {
            window.clearTimeout(existingTimer);
        }

        const timer = window.setTimeout(() => {
            const latestUpdater = pendingUpdatersRef.current.get(key);
            pendingUpdatersRef.current.delete(key);
            timersRef.current.delete(key);
            if (latestUpdater) {
                updateDiagram(latestUpdater);
            }
        }, delay);

        timersRef.current.set(key, timer);
    };

    useEffect(() => {
        const timers = timersRef.current;
        return () => {
            timers.forEach((timer) => window.clearTimeout(timer));
        };
    }, []);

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
                {
                    id: `attr_${uid()}`,
                    name: `id_entite_${index}`,
                    alias: "",
                    type: "INT",
                    isPrimaryKey: true,
                    isNullable: false,
                    isAutoIncrement: true,
                },
            ],
        };
        updateDiagram((prev) => ({ ...prev, entities: [...prev.entities, newEntity] }));
        setSelectedItems([{ kind: "entity", id }]);
        setLinkingTarget(null);
        setAssocSession(null);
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
        setSelectedItems([{ kind: "inheritance", id }]);
        setLinkingTarget(null);
        setAssocSession(null);
        setCanvasView("mcd");
        setRightPanel("inspector");
    };

    const addCifConstraint = (kind: CifKind) => {
        const id = `cif_${uid()}`;
        const index = (diagram.cifs ?? []).length + 1;
        const selectedEntityIds = selectedItems.filter((s) => s.kind === "entity").map((s) => s.id);
        const selectedAssocIds = selectedItems.filter((s) => s.kind === "association").map((s) => s.id);

        let entityIds: string[] = [];
        let associationIds: string[] = [];

        if (kind === "CIF_UNICITE") {
            // une CIF d'unicité porte sur UNE association ; les entités déterminantes se choisissent ensuite
            const assoc = diagram.associations.find((a) => selectedAssocIds.includes(a.id));
            if (assoc) {
                associationIds = [assoc.id];
                entityIds = selectedEntityIds.filter((eid) => assoc.links.some((l) => l.entityId === eid));
            }
        } else {
            // contrainte inter-associations : une entité pivot + au moins deux associations qui la touchent
            const pivotId = selectedEntityIds[0];
            if (pivotId) {
                entityIds = [pivotId];
                const touching = diagram.associations.filter((a) => a.links.some((l) => l.entityId === pivotId));
                const chosen = selectedAssocIds.filter((aid) => touching.some((a) => a.id === aid));
                associationIds = chosen.length >= 2 ? chosen : touching.slice(0, 2).map((a) => a.id);
            } else {
                associationIds = selectedAssocIds;
            }
        }

        const anchors = diagram.associations.filter((a) => associationIds.includes(a.id));
        const x =
            anchors.length > 0
                ? Math.round(anchors.reduce((sum, a) => sum + a.x, 0) / anchors.length + 70)
                : (260 - mcdViewport.pan.x) / mcdViewport.zoom + (index * 20) % 160;
        const y =
            anchors.length > 0
                ? Math.round(anchors.reduce((sum, a) => sum + a.y, 0) / anchors.length - 80)
                : (240 - mcdViewport.pan.y) / mcdViewport.zoom + (index * 20) % 140;

        const newCif: McdCifConstraint = {
            id,
            name: `CIF_${index}`,
            kind,
            description: "",
            entityIds,
            associationIds,
            targetEntityId: undefined,
            operator: kind === "CIF_INTER_RELATION" ? "X" : undefined,
            x,
            y,
        };

        updateDiagram((prev) => ({ ...prev, cifs: [...(prev.cifs ?? []), newCif] }));
        setSelectedItems([{ kind: "cif", id }]);
        setLinkingTarget({ kind: "cif", id });
        setRightPanel("inspector");
    };

    const addCommentNote = (targetView: "mcd" | "mld") => {
        const id = `com_${uid()}`;
        const vp = targetView === "mcd" ? mcdViewport : mldViewport;
        const count = (diagram.comments ?? []).length + 1;
        const newComment: McdCommentNote = {
            id,
            view: targetView,
            title: `Note #${count}`,
            content: "",
            color: "#eab308",
            x: (180 - vp.pan.x) / vp.zoom + (count * 20) % 140,
            y: (320 - vp.pan.y) / vp.zoom + (count * 20) % 120,
        };

        updateDiagram((prev) => ({ ...prev, comments: [...(prev.comments ?? []), newComment] }));
        if (targetView === "mcd") {
            setSelectedItems([{ kind: "comment", id }]);
        } else {
            setSelectedMldTableId(null);
            setSelectedMldCommentId(id);
        }
        setRightPanel("inspector");
    };

    const deleteSelected = () => {
        if (canvasView === "mld" && selectedMldCommentId) {
            updateDiagram((prev) => ({
                ...prev,
                comments: (prev.comments ?? []).filter((c) => c.id !== selectedMldCommentId),
            }));
            setSelectedMldCommentId(null);
            return;
        }

        if (selectedItems.length === 0) return;

        const entityIds = new Set(selectedItems.filter((s) => s.kind === "entity").map((s) => s.id));
        const assocIds = new Set(selectedItems.filter((s) => s.kind === "association").map((s) => s.id));
        const inhIds = new Set(selectedItems.filter((s) => s.kind === "inheritance").map((s) => s.id));
        const cifIds = new Set(selectedItems.filter((s) => s.kind === "cif").map((s) => s.id));
        const commentIds = new Set(selectedItems.filter((s) => s.kind === "comment").map((s) => s.id));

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
            cifs: (prev.cifs ?? [])
                .filter((c) => !cifIds.has(c.id))
                .map((c) => ({
                    ...c,
                    entityIds: c.entityIds.filter((eid) => !entityIds.has(eid)),
                    associationIds: c.associationIds.filter((aid) => !assocIds.has(aid)),
                    targetEntityId: c.targetEntityId && entityIds.has(c.targetEntityId) ? undefined : c.targetEntityId,
                })),
            comments: (prev.comments ?? []).filter((c) => !commentIds.has(c.id)),
        }));

        if (linkingTarget && (inhIds.has(linkingTarget.id) || cifIds.has(linkingTarget.id))) {
            setLinkingTarget(null);
        }
        setSelectedItems([]);
    };

    const updateEntity = (id: string, updater: (e: McdEntity) => McdEntity) => {
        scheduleDiagramUpdate(`entity:${id}`, (prev) => ({
            ...prev,
            entities: prev.entities.map((e) => (e.id === id ? updater(e) : e)),
        }));
    };

    const updateAssociation = (id: string, updater: (a: McdAssociation) => McdAssociation) => {
        scheduleDiagramUpdate(`assoc:${id}`, (prev) => ({
            ...prev,
            associations: prev.associations.map((a) => (a.id === id ? updater(a) : a)),
        }));
    };

    const updateInheritance = (id: string, updater: (i: McdInheritance) => McdInheritance) => {
        scheduleDiagramUpdate(`inh:${id}`, (prev) => ({
            ...prev,
            inheritances: (prev.inheritances ?? []).map((i) => (i.id === id ? updater(i) : i)),
        }));
    };

    const updateCif = (id: string, updater: (c: McdCifConstraint) => McdCifConstraint) => {
        scheduleDiagramUpdate(`cif:${id}`, (prev) => ({
            ...prev,
            cifs: (prev.cifs ?? []).map((c) => (c.id === id ? updater(c) : c)),
        }));
    };

    const updateComment = (id: string, updater: (c: McdCommentNote) => McdCommentNote) => {
        scheduleDiagramUpdate(`comment:${id}`, (prev) => ({
            ...prev,
            comments: (prev.comments ?? []).map((c) => (c.id === id ? updater(c) : c)),
        }));
    };

    const updateCartouche = (updater: (prev: MldCartouche) => MldCartouche) => {
        scheduleDiagramUpdate("cartouche", (prev) => ({
            ...prev,
            mldCartouche: updater(prev.mldCartouche ?? DEFAULT_CARTOUCHE),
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

    return {
        addEntity,
        addInheritance,
        addCifConstraint,
        addCommentNote,
        deleteSelected,
        updateEntity,
        updateAssociation,
        updateInheritance,
        updateCif,
        updateComment,
        updateCartouche,
        updateMldOverride,
        resetMldOverride,
    };
}