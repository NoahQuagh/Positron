import { useState, useEffect, useRef, type PointerEvent, type CSSProperties } from "react";
import type {
    McdDiagram,
    McdEntity,
    McdAssociation,
    McdInheritance,
    McdCifConstraint,
    McdCommentNote,
    MldCartouche,
    MldTableOverride,
    CifKind,
} from "../../types/mcd";
import { compileMcdToMld, generateSqlFromMcd, type SqlDialect } from "./generator/sqlGenerator.ts";
import { McdEntityNode } from "./node/McdEntityNode.tsx";
import { McdAssocNode } from "./node/McdAssocNode.tsx";
import { McdInheritanceNode } from "./node/McdInheritanceNode.tsx";
import { McdCifNode } from "./node/McdCifNode.tsx";
import { McdInspector } from "./inspector/McdInspector.tsx";
import { MldView } from "./MldView";
import { MldInspector } from "./inspector/MldInspector.tsx";
import { DiagramCommentNode } from "../../components/diagram-engine/DiagramCommentNode";
import { DiagramWorkspace } from "../../components/diagram-engine/DiagramWorkspace";
import { DiagramCanvas, type DiagramViewport, type SelectionBox } from "../../components/diagram-engine/DiagramCanvas";
import { useNodeDrag, type DraggableNodeItem } from "../../components/diagram-engine/useNodeDrag";
import { useCollaborativeDiagram } from "../../components/diagram-engine/useCollaborativeDiagram";
import { MenuBar, type MenuBarCategory } from "../../components/ui/MenuBar";
import {downloadWinDesignXml} from "./export/export-xml.ts";
import {triggerWinDesignXmlImport} from "./import/import-xml.ts";
import {triggerJsonImport} from "./import/import-json.ts";
import {downloadMldPdf} from "./export/export-pdf.tsx";
import {apiFetch} from "../../../../positron-project/src/api/client";
import { OpenDiagramModal } from "./../../components/ui/modal/openDiagramModal.tsx";
import {useAuth} from "../../context/AuthContext.tsx";
import {ShareDiagramModal} from "../../components/ui/modal/ShareDiagramModal.tsx";



const uid = () => Math.random().toString(36).slice(2, 9);

const DEFAULT_CARTOUCHE: MldCartouche = {
    visible: true,
    title: "Schéma Base de Données",
    author: "",
    version: "1.0",
    description: "",
    x: 40,
    y: 420,
};

const INITIAL_DIAGRAM: McdDiagram = {
    entities: [
        {
            id: "ent_client",
            name: "Client",
            alias: "",
            x: 90,
            y: 120,
            attributes: [
                { id: "a1", name: "id_client", alias: "", type: "INT", isPrimaryKey: true, isNullable: false, isAutoIncrement: true },
                { id: "a2", name: "nom", alias: "", type: "VARCHAR(255)", length: 255, isPrimaryKey: false, isNullable: false },
                { id: "a3", name: "email", alias: "", type: "VARCHAR(255)", length: 255, isPrimaryKey: false, isNullable: false, isUnique: true },
            ],
        },
        {
            id: "ent_commande",
            name: "Commande",
            alias: "",
            x: 540,
            y: 120,
            attributes: [
                { id: "a4", name: "id_commande", alias: "", type: "INT", isPrimaryKey: true, isNullable: false, isAutoIncrement: true },
                { id: "a5", name: "date_commande", alias: "", type: "DATETIME", isPrimaryKey: false, isNullable: false },
                { id: "a6", name: "montant_total", alias: "", type: "DECIMAL(10,2)", precision: 10, scale: 2, isPrimaryKey: false, isNullable: false },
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
    cifs: [],
    comments: [],
    mldCartouche: DEFAULT_CARTOUCHE,
    mldOverrides: {},
};

type SelectedItem =
    | { kind: "entity"; id: string }
    | { kind: "association"; id: string }
    | { kind: "inheritance"; id: string }
    | { kind: "cif"; id: string }
    | { kind: "comment"; id: string };

type LinkingTarget =
    | { kind: "inheritance"; id: string }
    | { kind: "cif"; id: string }
    | null;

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

    const [selectedItems, setSelectedItems] = useState<SelectedItem[]>([{ kind: "entity", id: "ent_client" }]);
    const [selectedMldTableId, setSelectedMldTableId] = useState<string | null>(null);
    const [selectedMldCommentId, setSelectedMldCommentId] = useState<string | null>(null);
    const [mldPositions, setMldPositions] = useState<Record<string, { x: number; y: number }>>({});
    const [linkingTarget, setLinkingTarget] = useState<LinkingTarget>(null);
    const [assocSession, setAssocSession] = useState<AssocLinkingSession | null>(null);
    const [cifMenuOpen, setCifMenuOpen] = useState<boolean>(false);
    const [dialect, setDialect] = useState<SqlDialect>("mysql");
    const [canvasView, setCanvasView] = useState<CanvasViewMode>("mcd");
    const [rightPanel, setRightPanel] = useState<RightPanelMode>("inspector");
    const [copied, setCopied] = useState<boolean>(false);
    const [diagramUuid, setDiagramUuid] = useState<string | null>(null);
    const [isSaving, setIsSaving] = useState<boolean>(false);
    const [isPublic, setIsPublic] = useState<boolean>(false);
    const [isOpenModalOpen, setIsOpenModalOpen] = useState<boolean>(false);
    const [isShareModalOpen, setIsShareModalOpen] = useState<boolean>(false);

    const [mcdViewport, setMcdViewport] = useState<DiagramViewport>({ pan: { x: 0, y: 0 }, zoom: 1 });
    const [mldViewport, setMldViewport] = useState<DiagramViewport>({ pan: { x: 0, y: 0 }, zoom: 1 });

    const baseSelectionRef = useRef<SelectedItem[]>([]);

    const { user } = useAuth();
    const currentUserId = String(
        user?.use_id ?? user?.id ?? user?.user_id ?? ""
    );
    const currentUserName = `${user?.firstName ?? ""} ${user?.lastName ?? ""}`.trim() || user?.email || "Utilisateur";

    const { diagram, updateDiagram, remoteCursors, broadcastCursor, members, isReadOnly, flushPendingPatch } =
        useCollaborativeDiagram<McdDiagram>(INITIAL_DIAGRAM, {
            roomId: diagramUuid,
            userId: currentUserId,
            userName: currentUserName,
            userColor: "#3b82f6",
            maxEditors: 10,
        });

    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const sharedUuid = params.get("diagram");
        if (sharedUuid) {
            loadDiagramByUuid(sharedUuid).catch((err) => {
                console.error("Impossible de rejoindre le diagramme partagé :", err);
            });
        }
    }, []);

    const { isDragging, startDrag, onDragMove, endDrag } = useNodeDrag<
        "entity" | "association" | "inheritance" | "cif" | "comment"
    >(mcdViewport, (updates) => {
        const entityUpdates = new Map(updates.filter((u) => u.kind === "entity").map((u) => [u.id, u]));
        const assocUpdates = new Map(updates.filter((u) => u.kind === "association").map((u) => [u.id, u]));
        const inhUpdates = new Map(updates.filter((u) => u.kind === "inheritance").map((u) => [u.id, u]));
        const cifUpdates = new Map(updates.filter((u) => u.kind === "cif").map((u) => [u.id, u]));
        const commentUpdates = new Map(updates.filter((u) => u.kind === "comment").map((u) => [u.id, u]));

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
            cifs:
                cifUpdates.size > 0
                    ? (prev.cifs ?? []).map((cif) => {
                        const u = cifUpdates.get(cif.id);
                        return u ? { ...cif, x: u.x, y: u.y } : cif;
                    })
                    : prev.cifs,
            comments:
                commentUpdates.size > 0
                    ? (prev.comments ?? []).map((com) => {
                        const u = commentUpdates.get(com.id);
                        return u ? { ...com, x: u.x, y: u.y } : com;
                    })
                    : prev.comments,
        }));
    });

    const mldTables = compileMcdToMld(diagram, mldPositions);
    const sqlOutput = generateSqlFromMcd(diagram, dialect, mldPositions);
    const activeCartouche = diagram.mldCartouche ?? DEFAULT_CARTOUCHE;

    const singleSelected = selectedItems.length === 1 ? selectedItems[0] : null;
    const selectedEntity =
        singleSelected?.kind === "entity" ? diagram.entities.find((e) => e.id === singleSelected.id) ?? null : null;
    const selectedAssoc =
        singleSelected?.kind === "association" ? diagram.associations.find((a) => a.id === singleSelected.id) ?? null : null;
    const selectedInheritance =
        singleSelected?.kind === "inheritance"
            ? (diagram.inheritances ?? []).find((i) => i.id === singleSelected.id) ?? null
            : null;
    const selectedCif =
        singleSelected?.kind === "cif" ? (diagram.cifs ?? []).find((c) => c.id === singleSelected.id) ?? null : null;
    const selectedMcdComment =
        singleSelected?.kind === "comment" ? (diagram.comments ?? []).find((c) => c.id === singleSelected.id) ?? null : null;
    const selectedMldComment =
        selectedMldCommentId ? (diagram.comments ?? []).find((c) => c.id === selectedMldCommentId) ?? null : null;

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
            if (rectsIntersect(box, { x: cif.x, y: cif.y, width: 80, height: 36 })) {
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
                { id: `attr_${uid()}`, name: `id_entite_${index}`, alias: "", type: "INT", isPrimaryKey: true, isNullable: false, isAutoIncrement: true },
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
        if (session.targetAssocId) {
            const targetId = session.targetAssocId;
            updateDiagram((prev) => ({
                ...prev,
                associations: prev.associations.map((assoc) => {
                    if (assoc.id !== targetId) return assoc;
                    const keptLinks = assoc.links.filter((l) => session.entityIds.includes(l.entityId));
                    const existingEntityIds = new Set(keptLinks.map((l) => l.entityId));
                    const addedLinks = session.entityIds
                        .filter((eid) => !existingEntityIds.has(eid))
                        .map((entityId, i) => ({
                            id: `link_${uid()}_${i}`,
                            entityId,
                            cardinality: "0,n" as const,
                        }));

                    return { ...assoc, links: [...keptLinks, ...addedLinks] };
                }),
            }));

            setAssocSession(null);
            setSelectedItems([{ kind: "association", id: targetId }]);
            setCanvasView("mcd");
            setRightPanel("inspector");
            return;
        }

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
        setCifMenuOpen(false);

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

    const addCifConstraint = (kind: CifKind) => {
        const id = `cif_${uid()}`;
        const index = (diagram.cifs ?? []).length + 1;
        const preselectedEntities = selectedItems.filter((s) => s.kind === "entity").map((s) => s.id);
        const preselectedAssocs = selectedItems.filter((s) => s.kind === "association").map((s) => s.id);

        const newCif: McdCifConstraint = {
            id,
            name: `CIF_${index}`,
            kind,
            description: "",
            entityIds: preselectedEntities,
            associationIds: preselectedAssocs,
            attributeIds: [],
            x: (260 - mcdViewport.pan.x) / mcdViewport.zoom + (index * 20) % 160,
            y: (240 - mcdViewport.pan.y) / mcdViewport.zoom + (index * 20) % 140,
        };

        updateDiagram((prev) => ({ ...prev, cifs: [...(prev.cifs ?? []), newCif] }));
        setSelectedItems([{ kind: "cif", id }]);
        setLinkingTarget({ kind: "cif", id });
        setCifMenuOpen(false);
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
                })),
            comments: (prev.comments ?? []).filter((c) => !commentIds.has(c.id)),
        }));


        if (linkingTarget && (inhIds.has(linkingTarget.id) || cifIds.has(linkingTarget.id))) {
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
                    deleteSelected();
                }
            }
        };

        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [selectedItems, selectedMldCommentId, canvasView, assocSession]);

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

    const handleNodePointerDown = (
        e: PointerEvent<HTMLDivElement>,
        kind: "entity" | "association" | "inheritance" | "cif" | "comment",
        id: string,
        currentX: number,
        currentY: number
    ) => {
        if (e.button !== 0) return;
        e.stopPropagation();

        if (assocSession !== null) {
            if (kind === "entity") {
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

        // Liaison d'héritage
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

        // Liaison de contrainte CIF
        if (linkingTarget?.kind === "cif") {
            if (kind === "entity") {
                updateDiagram((prev) => ({
                    ...prev,
                    cifs: (prev.cifs ?? []).map((c) => {
                        if (c.id !== linkingTarget.id) return c;
                        const exists = c.entityIds.includes(id);
                        return {
                            ...c,
                            entityIds: exists ? c.entityIds.filter((eid) => eid !== id) : [...c.entityIds, id],
                        };
                    }),
                }));
            } else if (kind === "association") {
                updateDiagram((prev) => ({
                    ...prev,
                    cifs: (prev.cifs ?? []).map((c) => {
                        if (c.id !== linkingTarget.id) return c;
                        const exists = c.associationIds.includes(id);
                        return {
                            ...c,
                            associationIds: exists
                                ? c.associationIds.filter((aid) => aid !== id)
                                : [...c.associationIds, id],
                        };
                    }),
                }));
            } else if (kind === "cif") {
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

    const handleToggleSharePublic = async (nextPublic: boolean) => {
        setIsPublic(nextPublic);
        await saveDiagram(nextPublic);
    };

    const updateAssociation = (id: string, updater: (a: McdAssociation) => McdAssociation) => {
        updateDiagram((prev) => ({
            ...prev,
            associations: prev.associations.map((a) => (a.id === id ? updater(a) : a)),
        }));
    };

    const handleNodePointerUp = () => {
        endDrag();
        flushPendingPatch();
    };

    const updateInheritance = (id: string, updater: (i: McdInheritance) => McdInheritance) => {
        updateDiagram((prev) => ({
            ...prev,
            inheritances: (prev.inheritances ?? []).map((i) => (i.id === id ? updater(i) : i)),
        }));
    };

    const updateCif = (id: string, updater: (c: McdCifConstraint) => McdCifConstraint) => {
        updateDiagram((prev) => ({
            ...prev,
            cifs: (prev.cifs ?? []).map((c) => (c.id === id ? updater(c) : c)),
        }));
    };

    const updateComment = (id: string, updater: (c: McdCommentNote) => McdCommentNote) => {
        updateDiagram((prev) => ({
            ...prev,
            comments: (prev.comments ?? []).map((c) => (c.id === id ? updater(c) : c)),
        }));
    };

    const updateCartouche = (updater: (prev: MldCartouche) => MldCartouche) => {
        updateDiagram((prev) => ({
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

    const resetDiagram = () => {
        updateDiagram(() => ({
            entities: [],
            associations: [],
            inheritances: [],
            cifs: [],
            comments: [],
            mldCartouche: DEFAULT_CARTOUCHE,
            mldOverrides: {},
        }));
        setDiagramUuid(null);
        window.history.replaceState({}, "", window.location.pathname);
    }

    const saveDiagram = async (overridePublic?: boolean) => {
        if (isSaving) return null;
        setIsSaving(true);
        const nextPublic = overridePublic !== undefined ? overridePublic : isPublic;

        try {
            const res = await apiFetch("/diagrams/mcd", {
                method: "POST",
                body: JSON.stringify({
                    diagram_uuid: diagramUuid,
                    diagram_title: activeCartouche.title || "Sans titre",
                    diagram_description: activeCartouche.description || "Vide",
                    diagram_type: 1,
                    diagram,
                    diagram_isPublic: nextPublic,
                }),
            });

            const savedUuid = res?.data?.sdi_uuid;
            if (savedUuid) {
                setDiagramUuid(savedUuid);
                const url = new URL(window.location.href);
                url.searchParams.set("diagram", savedUuid);
                window.history.replaceState({}, "", url.toString());
            }
            return savedUuid ?? diagramUuid;
        } catch (err) {
            console.error("Erreur lors de l'enregistrement :", err);
            alert(err instanceof Error ? err.message : "Impossible d'enregistrer le diagramme.");
            return null;
        } finally {
            setIsSaving(false);
        }
    };

    const loadDiagramByUuid = async (uuid: string) => {
        const res = await apiFetch(`/diagrams/mcd/${uuid}`);
        const record = res?.data;

        if (!record || !record.sdi_diagram) {
            throw new Error("Données du diagramme invalides.");
        }

        updateDiagram(() => record.sdi_diagram);
        setDiagramUuid(record.sdi_uuid);
        setIsPublic(Boolean(record.sdi_is_public));
        setSelectedItems([]);
        setSelectedMldTableId(null);
        setSelectedMldCommentId(null);
        setLinkingTarget(null);
        setAssocSession(null);
        setCanvasView("mcd");
        const url = new URL(window.location.href);
        url.searchParams.set("diagram", record.sdi_uuid);
        window.history.replaceState({}, "", url.toString());
    };

    const mcdMenus: MenuBarCategory[] = [
        {
            id: "file",
            label: "Fichier",
            items: [
                {
                    id: "new",
                    label: "Nouveau",
                    icon: "ti ti-file-plus",
                    onClick: () =>resetDiagram()
                },
                {
                    id: "save",
                    label: "Enregistrer",
                    icon: "ti ti-device-floppy",
                    onClick: () => saveDiagram(),
                },
                {
                    id: "open",
                    label: "Ouvrir",
                    icon: "ti ti-cloud-down",
                    onClick: () => setIsOpenModalOpen(true),
                },
                { type: "separator" },
                {
                    type: "submenu",
                    id: "submenu_import",
                    label: "Importer",
                    icon: "ti ti-file-import",
                    subItems: [
                        {
                            id: "import_sql",
                            label: "Script SQL (.sql)",
                            icon: "ti ti-database-import",
                            onClick: null,
                        },
                        {
                            id: "import_json",
                            label: "MCD (.json)",
                            icon: "ti ti-braces",
                            onClick: () => {
                                triggerJsonImport((importedDiagram) => {
                                    updateDiagram(() => importedDiagram);
                                    setSelectedItems([]);
                                    setSelectedMldTableId(null);
                                    setSelectedMldCommentId(null);
                                    setLinkingTarget(null);
                                    setAssocSession(null);
                                    setCanvasView("mcd");
                                    setDiagramUuid(null);
                                    setIsPublic(false);
                                    window.history.replaceState({}, "", window.location.pathname);
                                });
                            },
                        },
                        {
                            id: "import_xml",
                            label: "MCD (.xml)",
                            icon: "ti ti-file-type-xml",
                            onClick: () => {
                                triggerWinDesignXmlImport((importedDiagram) => {
                                    updateDiagram(() => importedDiagram);
                                    setSelectedItems([]);
                                    setLinkingTarget(null);
                                    setAssocSession(null);
                                    setCanvasView("mcd");
                                    setDiagramUuid(null);
                                    setIsPublic(false);
                                    window.history.replaceState({}, "", window.location.pathname);
                                });
                            },
                        },
                    ],
                },
                {
                    type: "submenu",
                    id: "submenu_export",
                    label: "Exporter",
                    icon: "ti ti-file-export",
                    subItems: [
                        {
                            id: "export_sql",
                            label: "Script SQL (.sql)",
                            icon: "ti ti-database-export",
                            onClick: handleDownloadSql,
                        },
                        {
                            id: "export_pdf",
                            label: "MLD (.pdf)",
                            icon: "ti ti-file-type-pdf",
                            onClick: () => {
                                downloadMldPdf(mldTables, activeCartouche, dialect, "schema_mld.pdf");
                            },
                        },
                        {
                            id: "export_json",
                            label: "MCD (.json)",
                            icon: "ti ti-braces",
                            onClick: () => {
                                const blob = new Blob([JSON.stringify(diagram, null, 2)], { type: "application/json" });
                                const url = URL.createObjectURL(blob);
                                const a = document.createElement("a");
                                a.href = url;
                                a.download = "diagramme_mcd.json";
                                a.click();
                                URL.revokeObjectURL(url);
                            },
                        },
                        {
                            id: "export_xml",
                            label: "MCD (.xml)",
                            icon: "ti ti-file-type-xml",
                            onClick: () => {
                                downloadWinDesignXml(diagram, "diagramme_windesign.xml");
                            },
                        },
                    ],
                },
            ],
        },
        {
            id: "edit",
            label: "Édition",
            items: [
                {
                    id: "select_all",
                    label: "Tout sélectionner",
                    icon: "ti ti-select-all",
                    onClick: () =>
                        setSelectedItems([
                            ...diagram.entities.map((e) => ({ kind: "entity" as const, id: e.id })),
                            ...diagram.associations.map((a) => ({ kind: "association" as const, id: a.id })),
                            ...(diagram.inheritances ?? []).map((i) => ({ kind: "inheritance" as const, id: i.id })),
                            ...(diagram.cifs ?? []).map((c) => ({ kind: "cif" as const, id: c.id })),
                        ]),
                },
                {
                    type: "submenu",
                    id: "new_node",
                    label: "Ajouter au diagramme",
                    icon: "ti ti-circle-plus",
                    subItems:[
                        {
                            id: "new_entity",
                            label: "Entité",
                            icon: "ti ti-freeze-row",
                            onClick: (addEntity),
                        },
                        {
                            id: "new_assos",
                            label: "Association",
                            icon: "ti ti-connection",
                            onClick: (handleAssociationToolClick),
                        },
                        {
                            id: "new_inherit",
                            label: "Héritage",
                            icon: "ti ti-triangle",
                            onClick: (addInheritance),
                        },
                        {
                            id: "new_constraint",
                            label: "Contrainte",
                            icon: "ti ti-circle-letter-c",
                            onClick: () => (addCifConstraint("CIF_SPECIALISATION")),
                        },
                        {
                            id: "new_comment",
                            label: "Commentaire",
                            icon: "ti ti-note",
                            onClick: () => (addCommentNote(canvasView)),
                        },
                    ]
                },
                { type: "separator" },
                {
                    id: "delete",
                    label: "Supprimer",
                    icon: "ti ti-trash",
                    shortcut: "Suppr",
                    disabled: selectedItems.length === 0 && !selectedMldCommentId,
                    danger: true,
                    onClick: deleteSelected,
                },
            ],
        },
        {
            id: "view",
            label: "Affichage",
            items: [
                {
                    type:"submenu",
                    id: "view_data",
                    label: "Vue des données",
                    icon:"ti ti-eye",
                    subItems:[
                        {
                            id: "view_mcd",
                            label: "Modèle Conceptuel",
                            checked: canvasView === "mcd",
                            onClick: () => setCanvasView("mcd"),
                        },
                        {
                            id: "view_mld",
                            label: "Modèle Logique",
                            checked: canvasView === "mld",
                            onClick: () => setCanvasView("mld"),
                        },
                    ]

                },
                {
                    id: "view_sql",
                    label: "Voir script SQL",
                    icon:"ti ti-eye",
                    checked: rightPanel==="sql",
                    onClick:() => setRightPanel((prev) => (prev === "inspector" ? "sql" : "inspector")),
                },
                { type: "separator" },
                {
                    id: "toggle_cartouche",
                    label: "Cartouche d'infos MLD",
                    icon:"ti ti-note",
                    checked: activeCartouche.visible,
                    onClick: () => updateCartouche((c) => ({ ...c, visible: !c.visible })),
                },
                {
                    id: "reset_zoom",
                    label: "Réinitialiser le zoom",
                    icon: "ti ti-zoom-reset",
                    onClick: () => {
                        if (canvasView === "mcd") setMcdViewport({ pan: { x: 0, y: 0 }, zoom: 1 });
                        else setMldViewport({ pan: { x: 0, y: 0 }, zoom: 1 });
                    },
                },
            ],
        },
        {
            id: "settings",
            label: "Paramètre",
            items: [
                {
                    type:"submenu",
                    id: "dialect",
                    label: "Dialecte SQL",
                    icon:"ti ti-database-code",
                    subItems:[
                        {
                            id: "dialect_mysql",
                            label:"MySQL",
                            checked: dialect === "mysql",
                            onClick: () => setDialect("mysql"),
                        },
                        {
                            id: "dialect_postgresql",
                            label:"PostgreSQL",
                            checked: dialect === "postgresql",
                            onClick: () => setDialect("postgresql"),
                        },
                        {
                            id: "dialect_oracl",
                            label:"Oracle",
                            checked: null,
                            onClick: null,
                        }
                    ]
                },
            ],
        },
    ];

    const mcdMenuBar = <MenuBar menus={mcdMenus} />;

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

                {/* Bouton Contrainte CIF avec menu de choix */}
                {!isAssocSessionActive && (
                    <div style={{ position: "relative" }}>
                        <button
                            onClick={() => setCifMenuOpen((prev) => !prev)}
                            className="btn-toolSlot"
                            style={btnStyleTool(cifMenuOpen ? "#27272a" : "transparent")}
                            title="Ajouter une contrainte CIF (Unicité, Inter-relation, Spécialisation)"
                        >
                            <i className="ti ti-circle-letter-c" />
                        </button>

                        {cifMenuOpen && (
                            <div
                                style={{
                                    position: "absolute",
                                    bottom: "calc(100% + 4px)",
                                    left: 0,
                                    minWidth: 220,
                                    padding: 5,
                                    borderRadius: 8,
                                    background: "#18181b",
                                    border: "1px solid #27272a",
                                    boxShadow: "0 12px 28px rgba(0,0,0,0.55)",
                                    display: "flex",
                                    flexDirection: "column",
                                    gap: 2,
                                    zIndex: 1000,
                                }}
                            >
                                <button
                                    type="button"
                                    onClick={() => addCifConstraint("CIF_UNICITE")}
                                    style={cifDropdownItemStyle}
                                >
                                    <i className="ti ti-diamond" style={{ color: "#0891b2" }} />
                                    <span>CIF d'unicité</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => addCifConstraint("CIF_INTER_RELATION")}
                                    style={cifDropdownItemStyle}
                                >
                                    <i className="ti ti-arrows-join-2" style={{ color: "#d97706" }} />
                                    <span>CIF inter-relation</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => addCifConstraint("CIF_SPECIALISATION")}
                                    style={cifDropdownItemStyle}
                                >
                                    <i className="ti ti-triangle" style={{ color: "#7c3aed" }} />
                                    <span>CIF sur spécialisation</span>
                                </button>
                            </div>
                        )}
                    </div>
                )}

                {/* Bouton Liaison pour Héritage ou CIF sélectionné */}
                {!isAssocSessionActive &&
                    (singleSelected?.kind === "inheritance" ||
                        singleSelected?.kind === "cif" ||
                        linkingTarget !== null) && (
                        <button
                            onClick={() => {
                                if (linkingTarget) {
                                    setLinkingTarget(null);
                                } else if (singleSelected?.kind === "inheritance") {
                                    setLinkingTarget({ kind: "inheritance", id: singleSelected.id });
                                } else if (singleSelected?.kind === "cif") {
                                    setLinkingTarget({ kind: "cif", id: singleSelected.id });
                                }
                            }}
                            style={btnStyleTool(linkingTarget ? "#d97706" : "#27272a")}
                            title="Relier des éléments sur le canvas"
                        >
                            <i className="ti ti-vector-bezier-2" />
                        </button>
                    )}

                {/* Bouton Déposer un commentaire sur le MCD */}
                {!isAssocSessionActive && (
                    <button
                        onClick={() => addCommentNote("mcd")}
                        className="btn-toolSlot"
                        style={btnStyleTool("transparent")}
                        title="Déposer un commentaire sur le MCD"
                    >
                        <i className="ti ti-note" />
                    </button>
                )}
            </>
        ) : (
            <>
                {/* Outils MLD : Commentaire & Cartouche d'infos */}
                <button
                    onClick={() => addCommentNote("mld")}
                    className="btn-toolSlot"
                    style={btnStyleTool("transparent")}
                    title="Déposer un commentaire sur le MLD"
                >
                    <i className="ti ti-note" />
                </button>
                <button
                    onClick={() => {
                        updateCartouche((c) => ({ ...c, visible: !c.visible }));
                        setSelectedMldTableId(null);
                        setSelectedMldCommentId(null);
                        setRightPanel("inspector");
                    }}
                    style={btnStyleTool(activeCartouche.visible ? "#2563eb" : "transparent")}
                    title="Afficher / masquer la cartouche d'informations MLD"
                >
                    <i className="ti ti-id-badge-2" />
                </button>
            </>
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
                selectedComment={selectedMldComment}
                cartouche={activeCartouche}
                onUpdateCartouche={updateCartouche}
                onUpdateComment={updateComment}
                onUpdateOverride={updateMldOverride}
                onResetOverride={resetMldOverride}
            />
        ) : (
            <McdInspector
                entities={diagram.entities}
                associations={diagram.associations}
                selectedEntity={selectedEntity}
                selectedAssoc={selectedAssoc}
                selectedInheritance={selectedInheritance}
                selectedCif={selectedCif}
                selectedComment={selectedMcdComment}
                onUpdateEntity={updateEntity}
                onUpdateAssociation={updateAssociation}
                onUpdateInheritance={updateInheritance}
                onUpdateCif={updateCif}
                onUpdateComment={updateComment}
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

            {/* Liens Héritages */}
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

            {/* Liens Contraintes CIF */}
            {(diagram.cifs ?? []).map((cif) => {
                const cx = cif.x + 38;
                const cy = cif.y + 16;
                const strokeColor =
                    cif.kind === "CIF_UNICITE" ? "#0891b2" : cif.kind === "CIF_INTER_RELATION" ? "#d97706" : "#7c3aed";

                return (
                    <g key={cif.id}>
                        {cif.entityIds.map((eid) => {
                            const ent = diagram.entities.find((e) => e.id === eid);
                            if (!ent) return null;
                            return (
                                <line
                                    key={`cif_e_${eid}`}
                                    x1={cx}
                                    y1={cy}
                                    x2={ent.x + 105}
                                    y2={ent.y + 40}
                                    stroke={strokeColor}
                                    strokeWidth={1.75}
                                    strokeDasharray="5 4"
                                />
                            );
                        })}
                        {cif.associationIds.map((aid) => {
                            const assoc = diagram.associations.find((a) => a.id === aid);
                            if (!assoc) return null;
                            return (
                                <line
                                    key={`cif_a_${aid}`}
                                    x1={cx}
                                    y1={cy}
                                    x2={assoc.x + 65}
                                    y2={assoc.y + 22}
                                    stroke={strokeColor}
                                    strokeWidth={1.75}
                                    strokeDasharray="5 4"
                                />
                            );
                        })}
                    </g>
                );
            })}
        </>
    );

    const mcdComments = (diagram.comments ?? []).filter((c) => c.view === "mcd");
    const mldComments = (diagram.comments ?? []).filter((c) => c.view === "mld");

    const collabActionSlot = (
        <div style={{ display: "flex", alignItems: "center", gap: 6, marginLeft: 4 }}>
            {/* Pastilles des collaborateurs connectés */}
            {members.length > 0 && (
                <div style={{ display: "flex", alignItems: "center", paddingLeft: 4 }}>
                    {members.slice(0, 4).map((m, idx) => (
                        <span
                            key={m.id}
                            title={m.name}
                            style={{
                                width: 24,
                                height: 24,
                                borderRadius: "50%",
                                background: m.color || "#3b82f6",
                                border: "2px solid #18181b",
                                marginLeft: idx === 0 ? 0 : -6,
                                display: "grid",
                                placeItems: "center",
                                fontSize: 10,
                                fontWeight: 700,
                                color: "#fff",
                            }}
                        >
                        {m.name.slice(0, 2).toUpperCase()}
                    </span>
                    ))}
                </div>
            )}

            <button
                type="button"
                onClick={() => setIsShareModalOpen(true)}
                style={{
                    padding: "5px 10px",
                    borderRadius: 6,
                    border: "none",
                    background: isPublic ? "#16a34a" : "#2563eb",
                    color: "#fff",
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 5,
                }}
            >
                <i className={isPublic ? "ti ti-world" : "ti ti-share"} />
                <span>{isPublic ? "Partagé" : "Partager"}</span>
            </button>
        </div>
    );

    return (
        <>
        <DiagramWorkspace<CanvasViewMode>
            toolsSlot={mcdTools}
            menuBarSlot={mcdMenuBar}
            rightActionSlot={collabActionSlot}
            tabs={[
                { id: "mcd", label: "MCD" },
                { id: "mld", label: "MLD" },
            ]}
            activeTab={canvasView}
            onTabChange={(nextView) => {
                setCanvasView(nextView);
                setAssocSession(null);
                setLinkingTarget(null);
                setCifMenuOpen(false);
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
            inspector={inspectorNode}
        >
            {canvasView === "mld" ? (
                <MldView
                    tables={mldTables}
                    comments={mldComments}
                    cartouche={activeCartouche}
                    dialect={dialect}
                    selectedTableId={selectedMldTableId}
                    selectedCommentId={selectedMldCommentId}
                    viewport={mldViewport}
                    onViewportChange={setMldViewport}
                    onCursorMove={broadcastCursor}
                    remoteCursors={remoteCursors}
                    onSelectTable={(id) => {
                        setSelectedMldTableId(id);
                        setRightPanel("inspector");
                    }}
                    onSelectComment={(id) => {
                        setSelectedMldCommentId(id);
                        setRightPanel("inspector");
                    }}
                    onMoveTable={(id, x, y) =>
                        setMldPositions((prev) => ({
                            ...prev,
                            [id]: { x, y },
                        }))
                    }
                    onMoveComment={(id, x, y) => updateComment(id, (c) => ({ ...c, x, y }))}
                    onMoveCartouche={(x, y) => updateCartouche((c) => ({ ...c, x, y }))}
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
                        setCifMenuOpen(false);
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
                                    : linkingTarget?.kind === "cif"
                                        ? (diagram.cifs ?? [])
                                        .find((c) => c.id === linkingTarget.id)
                                        ?.entityIds.includes(entity.id) ?? false
                                        : false;



                        return (
                            <McdEntityNode
                                key={entity.id}
                                entity={entity}
                                isSelected={isItemSelected("entity", entity.id)}
                                isLinkSource={isLinkedToTarget}
                                isDragging={isDragging}
                                onPointerDown={(e, id, x, y) => handleNodePointerDown(e, "entity", id, x, y)}
                                onPointerMove={onDragMove}
                                onPointerUp={handleNodePointerUp}
                            />
                        );
                    })}

                    {diagram.associations.map((assoc) => (
                        <McdAssocNode
                            key={assoc.id}
                            association={assoc}
                            isSelected={isItemSelected("association", assoc.id)}
                            isLinkingMode={
                                assocSession?.targetAssocId === assoc.id ||
                                (linkingTarget?.kind === "cif" &&
                                    ((diagram.cifs ?? [])
                                            .find((c) => c.id === linkingTarget.id)
                                            ?.associationIds.includes(assoc.id) ??
                                        false))
                            }
                            onPointerDown={(e, id, x, y) => handleNodePointerDown(e, "association", id, x, y)}
                            onPointerMove={onDragMove}
                            isDragging={isDragging}
                            onPointerUp={handleNodePointerUp}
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
                            isDragging={isDragging}
                            onPointerUp={handleNodePointerUp}
                        />
                    ))}

                    {(diagram.cifs ?? []).map((cif) => (
                        <McdCifNode
                            key={cif.id}
                            cif={cif}
                            isSelected={isItemSelected("cif", cif.id)}
                            isLinkingMode={linkingTarget?.kind === "cif" && linkingTarget.id === cif.id}
                            onPointerDown={(e, id, x, y) => handleNodePointerDown(e, "cif", id, x, y)}
                            onPointerMove={onDragMove}
                            isDragging={isDragging}
                            onPointerUp={handleNodePointerUp}
                        />
                    ))}

                    {mcdComments.map((comment) => (
                        <DiagramCommentNode
                            key={comment.id}
                            comment={comment}
                            isSelected={isItemSelected("comment", comment.id)}
                            onPointerDown={(e, id, x, y) => handleNodePointerDown(e, "comment", id, x, y)}
                            onPointerMove={onDragMove}
                            onPointerUp={endDrag}
                        />
                    ))}
                </DiagramCanvas>
            )}
        </DiagramWorkspace>
        <OpenDiagramModal
            isOpen={isOpenModalOpen}
            currentUuid={diagramUuid}
            onClose={() => setIsOpenModalOpen(false)}
            onSelectDiagram={loadDiagramByUuid}
        />
        <ShareDiagramModal
            isOpen={isShareModalOpen}
            diagramUuid={diagramUuid}
            isPublic={isPublic}
            isSaving={isSaving}
            members={members}
            onClose={() => setIsShareModalOpen(false)}
            onTogglePublic={handleToggleSharePublic}
        />
        </>
    );
}

const cifDropdownItemStyle: CSSProperties = {
    width: "100%",
    display: "flex",
    alignItems: "center",
    gap: 8,
    padding: "6px 8px",
    border: "none",
    borderRadius: 5,
    background: "transparent",
    color: "#e4e4e7",
    fontSize: 12.5,
    fontWeight: 500,
    cursor: "pointer",
    textAlign: "left",
};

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