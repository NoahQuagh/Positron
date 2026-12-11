import { useState, useEffect, useCallback, useRef, type PointerEvent } from "react";
import type {McdDiagram} from "@/types/mcd";
import { compileMcdToMld, generateSqlFromMcd, type SqlDialect } from "./generator/sqlGenerator";
import { McdEntityNode } from "./node/McdEntityNode";
import { McdAssocNode } from "./node/McdAssocNode";
import { McdInheritanceNode } from "./node/McdInheritanceNode";
import { McdCifNode } from "./node/McdCifNode";
import { McdInspector } from "./inspector/McdInspector";
import { MldInspector } from "./inspector/MldInspector";
import { SqlPreviewPanel } from "./inspector/SqlPreviewPanel";
import { MldView } from "./MldView";
import { McdSvgLinksLayer } from "./canvas/McdSvgLinksLayer";
import { McdToolsSlot } from "./toolbar/McdToolsSlot";
import { CollabHeaderSlot } from "./toolbar/CollabHeaderSlot";
import { useMcdMenuBar } from "./toolbar/useMcdMenuBar";
import { useMcdPersistence } from "./hooks/useMcdPersistence";
import { useMcdDiagramActions } from "./hooks/useMcdDiagramActions";
import { useMcdLinking } from "./hooks/useMcdLinking";
import { useMcdSelection } from "./hooks/useMcdSelection";
import {
    DEFAULT_CARTOUCHE,
    INITIAL_DIAGRAM,
    type CanvasViewMode,
    type RightPanelMode,
    type SelectedItem,
} from "./constants/initialDiagram";
import { DiagramCommentNode } from "../../components/diagram-engine/DiagramCommentNode";
import { DiagramWorkspace } from "../../components/diagram-engine/DiagramWorkspace";
import { DiagramCanvas, type DiagramViewport } from "../../components/diagram-engine/DiagramCanvas";
import { useNodeDrag } from "../../components/diagram-engine/useNodeDrag";
import { useCollaborativeDiagram } from "../../components/diagram-engine/useCollaborativeDiagram";
import { MenuBar } from "../../components/ui/MenuBar";
import { OpenDiagramModal } from "../../components/ui/modal/openDiagramModal";
import { useAuth } from "../../context/AuthContext";
import { useNavigate } from "react-router-dom";
import { ShareDiagramModal } from "../../components/ui/modal/ShareDiagramModal.tsx";
import { studioToast } from "../../components/ui/ToastManager";

export interface McdEditorProps {
    diagramUuid?: string | null;
}

import type { DiagramMeta } from "../../pages/McdEditorPage";

export interface McdEditorProps {
    diagramUuid?: string | null;
    onDiagramMetaChange?: (meta: DiagramMeta) => void;
}

export function McdEditor({ diagramUuid = null, onDiagramMetaChange }: McdEditorProps) {
    const navigate = useNavigate();
    const [canvasView, setCanvasView] = useState<CanvasViewMode>("mcd");
    const [rightPanel, setRightPanel] = useState<RightPanelMode>("inspector");
    const [dialect, setDialect] = useState<SqlDialect>("mysql");
    const [mldPositions, setMldPositions] = useState<Record<string, { x: number; y: number }>>({});
    const [mcdViewport, setMcdViewport] = useState<DiagramViewport>({ pan: { x: 0, y: 0 }, zoom: 1 });
    const [mldViewport, setMldViewport] = useState<DiagramViewport>({ pan: { x: 0, y: 0 }, zoom: 1 });
    const [isOpenModalOpen, setIsOpenModalOpen] = useState(false);
    const [isShareModalOpen, setIsShareModalOpen] = useState(false);
    const [roomUuid, setRoomUuid] = useState<string | null>(null);

    const { user } = useAuth();
    const currentUserId = user ? String(user.id) : "";
    const currentUserName = user
        ? `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim() || user.email
        : "";

    const { diagram, updateDiagram, remoteCursors, broadcastCursor, members, flushPendingPatch } =
        useCollaborativeDiagram<McdDiagram>(INITIAL_DIAGRAM, {
            roomId: roomUuid,
            userId: currentUserId,
            userName: currentUserName,
            userAvatar: user?.avatarFileName ?? undefined,
            userColor: "#3b82f6",
            maxEditors: 10,
        });

    const activeCartouche = diagram.mldCartouche ?? DEFAULT_CARTOUCHE;

    const [selectedItems, setSelectedItems] = useState<SelectedItem[]>([{ kind: "entity", id: "ent_client" }]);
    const [selectedMldTableId, setSelectedMldTableId] = useState<string | null>(null);
    const [selectedMldCommentId, setSelectedMldCommentId] = useState<string | null>(null);

    const linking = useMcdLinking({
        diagram,
        updateDiagram,
        mcdViewport,
        selectedItems,
        setSelectedItems,
        setCanvasView,
        setRightPanel,
    });

    const deleteSelectedRef = useRef<() => void>(() => {});

    const selection = useMcdSelection({
        diagram,
        canvasView,
        selectedItems,
        setSelectedItems,
        selectedMldTableId,
        setSelectedMldTableId,
        selectedMldCommentId,
        setSelectedMldCommentId,
        assocSession: linking.assocSession,
        setAssocSession: linking.setAssocSession,
        confirmAssocSession: linking.confirmAssocSession,
        onDeleteSelected: () => deleteSelectedRef.current(),
    });

    const singleSelected = selectedItems.length === 1 ? selectedItems[0] : null;
    const selectedEntity =
        singleSelected?.kind === "entity" ? diagram.entities.find((e) => e.id === singleSelected.id) ?? null : null;
    const selectedAssoc =
        singleSelected?.kind === "association"
            ? diagram.associations.find((a) => a.id === singleSelected.id) ?? null
            : null;
    const selectedInheritance =
        singleSelected?.kind === "inheritance"
            ? (diagram.inheritances ?? []).find((i) => i.id === singleSelected.id) ?? null
            : null;
    const selectedCif =
        singleSelected?.kind === "cif" ? (diagram.cifs ?? []).find((c) => c.id === singleSelected.id) ?? null : null;
    const selectedMcdComment =
        singleSelected?.kind === "comment"
            ? (diagram.comments ?? []).find((c) => c.id === singleSelected.id) ?? null
            : null;
    const selectedMldComment = selectedMldCommentId
        ? (diagram.comments ?? []).find((c) => c.id === selectedMldCommentId) ?? null
        : null;

    const actions = useMcdDiagramActions({
        diagram,
        updateDiagram,
        mcdViewport,
        mldViewport,
        canvasView,
        selectedItems,
        selectedEntity,
        selectedMldCommentId,
        linkingTarget: linking.linkingTarget,
        setSelectedItems,
        setSelectedMldTableId,
        setSelectedMldCommentId,
        setLinkingTarget: linking.setLinkingTarget,
        setAssocSession: linking.setAssocSession,
        setCanvasView,
        setRightPanel,
    });

    deleteSelectedRef.current = actions.deleteSelected;

    const lastLoadedUuidRef = useRef<string | null>(null);

    const handleResetSelectionAndView = useCallback(
        (view?: CanvasViewMode, clearUrl = false) => {
            setSelectedItems([]);
            setSelectedMldTableId(null);
            setSelectedMldCommentId(null);
            linking.setLinkingTarget(null);
            linking.setAssocSession(null);
            if (view) setCanvasView(view);
            if (clearUrl) {
                // NB : on ne remet PAS lastLoadedUuidRef à null ici. Tant que l'URL (prop diagramUuid)
                // n'a pas encore basculé sur /mcd, l'effet de chargement doit considérer l'ancien uuid
                // comme "déjà traité" ; il sera réinitialisé quand diagramUuid deviendra null.
                navigate("/mcd", { replace: true });
            }
        },
        [navigate]
    );

    const persistence = useMcdPersistence({
        diagram,
        activeCartouche,
        updateDiagram,
        onResetSelectionAndView: handleResetSelectionAndView,
    });

    useEffect(() => {
        if (!diagramUuid) {
            lastLoadedUuidRef.current = null;
            return;
        }

        if (diagramUuid !== persistence.diagramUuid && lastLoadedUuidRef.current !== diagramUuid) {
            lastLoadedUuidRef.current = diagramUuid;
            persistence.loadDiagramByUuid(diagramUuid).catch((err) => {
                lastLoadedUuidRef.current = null;
                console.error("Impossible de charger le diagramme :", err);
            });
        }
    }, [diagramUuid, persistence.diagramUuid, persistence.loadDiagramByUuid]);

    useEffect(() => {
        setRoomUuid(persistence.diagramUuid);

        if (persistence.diagramUuid && persistence.diagramUuid !== diagramUuid) {
            lastLoadedUuidRef.current = persistence.diagramUuid;
            navigate(`/mcd/${persistence.diagramUuid}`, { replace: true });
        }
    }, [persistence.diagramUuid, diagramUuid, navigate]);

    useEffect(() => {
        setRoomUuid(persistence.diagramUuid);
    }, [persistence.diagramUuid]);

    const { isDragging, startDrag, onDragMove, endDrag } = useNodeDrag<
        "entity" | "association" | "inheritance" | "cif" | "comment"
    >(mcdViewport, (updates) => {
        const byKind = (kind: string) => new Map(updates.filter((u) => u.kind === kind).map((u) => [u.id, u]));
        const entMap = byKind("entity");
        const assocMap = byKind("association");
        const inhMap = byKind("inheritance");
        const cifMap = byKind("cif");
        const comMap = byKind("comment");

        updateDiagram((prev) => ({
            ...prev,
            entities: entMap.size
                ? prev.entities.map((e) => (entMap.has(e.id) ? { ...e, ...entMap.get(e.id)! } : e))
                : prev.entities,
            associations: assocMap.size
                ? prev.associations.map((a) => (assocMap.has(a.id) ? { ...a, ...assocMap.get(a.id)! } : a))
                : prev.associations,
            inheritances: inhMap.size
                ? (prev.inheritances ?? []).map((i) => (inhMap.has(i.id) ? { ...i, ...inhMap.get(i.id)! } : i))
                : prev.inheritances,
            cifs: cifMap.size
                ? (prev.cifs ?? []).map((c) =>
                    cifMap.has(c.id) ? { ...c, x: cifMap.get(c.id)!.x, y: cifMap.get(c.id)!.y } : c
                )
                : prev.cifs,
            comments: comMap.size
                ? (prev.comments ?? []).map((c) => (comMap.has(c.id) ? { ...c, ...comMap.get(c.id)! } : c))
                : prev.comments,
        }));
    });

    const handleNodePointerDown = (
        e: PointerEvent<HTMLDivElement>,
        kind: "entity" | "association" | "inheritance" | "cif" | "comment",
        id: string,
        currentX: number,
        currentY: number
    ) => {
        if (e.button !== 0) return;
        e.stopPropagation();

        if (linking.assocSession !== null) {
            if (kind === "entity") {
                linking.setAssocSession((prev) => {
                    if (!prev) return null;
                    const exists = prev.entityIds.includes(id);
                    return {
                        ...prev,
                        entityIds: exists ? prev.entityIds.filter((eid) => eid !== id) : [...prev.entityIds, id],
                    };
                });
            } else if (kind === "association") {
                const targetAssoc = diagram.associations.find((a) => a.id === id);
                if (linking.assocSession.targetAssocId === id) {
                    linking.setAssocSession({ targetAssocId: null, entityIds: [] });
                    setSelectedItems([]);
                } else {
                    const linkedIds = targetAssoc?.links.map((l) => l.entityId) ?? [];
                    linking.setAssocSession({
                        targetAssocId: id,
                        entityIds: Array.from(new Set([...linkedIds, ...linking.assocSession.entityIds])),
                    });
                    setSelectedItems([{ kind: "association", id }]);
                }
            }
            return;
        }

        if (linking.linkingTarget?.kind === "inheritance") {
            if (kind === "entity") {
                updateDiagram((prev) => ({
                    ...prev,
                    inheritances: (prev.inheritances ?? []).map((inh) => {
                        if (inh.id !== linking.linkingTarget!.id || inh.parentId === id) return inh;
                        const exists = inh.childIds.includes(id);
                        return {
                            ...inh,
                            childIds: exists ? inh.childIds.filter((cid) => cid !== id) : [...inh.childIds, id],
                        };
                    }),
                }));
            } else if (kind === "inheritance") {
                linking.setLinkingTarget({ kind, id });
                setSelectedItems([{ kind, id }]);
            }
            startDrag(e, [{ kind, id, x: currentX, y: currentY }]);
            return;
        }

        if (linking.linkingTarget?.kind === "cif") {
            if (kind === "entity" || kind === "association") {
                updateDiagram((prev) => ({
                    ...prev,
                    cifs: (prev.cifs ?? []).map((c) => {
                        if (c.id !== linking.linkingTarget!.id) return c;
                        if (kind === "entity") {
                            const exists = c.entityIds.includes(id);
                            return { ...c, entityIds: exists ? c.entityIds.filter((x) => x !== id) : [...c.entityIds, id] };
                        }
                        const exists = c.associationIds.includes(id);
                        return {
                            ...c,
                            associationIds: exists ? c.associationIds.filter((x) => x !== id) : [...c.associationIds, id],
                        };
                    }),
                }));
            } else if (kind === "cif") {
                linking.setLinkingTarget({ kind, id });
                setSelectedItems([{ kind, id }]);
            }
            startDrag(e, [{ kind, id, x: currentX, y: currentY }]);
            return;
        }

        const alreadySelected = selection.isItemSelected(kind, id);
        const nextSelection =
            e.shiftKey || e.ctrlKey || e.metaKey
                ? alreadySelected
                    ? selectedItems.filter((item) => !(item.kind === kind && item.id === id))
                    : [...selectedItems, { kind, id }]
                : alreadySelected
                    ? selectedItems
                    : [{ kind, id }];

        setSelectedItems(nextSelection);
        startDrag(e, selection.getDraggableItemsForSelection(nextSelection));
    };

    const handleNodePointerUp = () => {
        endDrag();
        flushPendingPatch();
    };

    const mldTables = compileMcdToMld(diagram, mldPositions);
    const sqlOutput = generateSqlFromMcd(diagram, dialect, mldPositions);

    const handleDownloadSql = () => {
        const blob = new Blob([sqlOutput], { type: "application/sql" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `schema_${dialect}.sql`;
        a.click();
        URL.revokeObjectURL(url);
        studioToast.success("Script SQL exporté", `Le fichier schema_${dialect}.sql a été téléchargé.`);
    };

    const mcdMenus = useMcdMenuBar({
        diagram,
        mldTables,
        activeCartouche,
        canvasView,
        rightPanel,
        dialect,
        hasDeletableSelection: selectedItems.length > 0 || Boolean(selectedMldCommentId),
        onResetDiagram: persistence.resetDiagram,
        onSaveDiagram: () => persistence.saveDiagram(),
        onOpenModal: () => setIsOpenModalOpen(true),
        onImportDiagram: (imported) => {
            updateDiagram(() => imported);
            handleResetSelectionAndView("mcd");
            persistence.detachFromRemote();
            studioToast.info("Diagramme importé", "Le fichier a été chargé localement dans l'éditeur.");
        },
        onDownloadSql: handleDownloadSql,
        onSelectAll: () =>
            setSelectedItems([
                ...diagram.entities.map((e) => ({ kind: "entity" as const, id: e.id })),
                ...diagram.associations.map((a) => ({ kind: "association" as const, id: a.id })),
                ...(diagram.inheritances ?? []).map((i) => ({ kind: "inheritance" as const, id: i.id })),
                ...(diagram.cifs ?? []).map((c) => ({ kind: "cif" as const, id: c.id })),
            ]),
        onAddEntity: actions.addEntity,
        onAssociationToolClick: linking.handleAssociationToolClick,
        onAddInheritance: actions.addInheritance,
        onAddCif: () => actions.addCifConstraint("CIF_SPECIALISATION"),
        onAddComment: () => actions.addCommentNote(canvasView),
        onDeleteSelected: actions.deleteSelected,
        onChangeCanvasView: setCanvasView,
        onToggleSqlPanel: () => setRightPanel((prev) => (prev === "inspector" ? "sql" : "inspector")),
        onToggleCartouche: () => actions.updateCartouche((c) => ({ ...c, visible: !c.visible })),
        onResetZoom: () => {
            if (canvasView === "mcd") setMcdViewport({ pan: { x: 0, y: 0 }, zoom: 1 });
            else setMldViewport({ pan: { x: 0, y: 0 }, zoom: 1 });
        },
        onChangeDialect: setDialect,
    });

    useEffect(() => {
        onDiagramMetaChange?.({
            title: activeCartouche.title || "Sans titre",
            isUnsaved: !persistence.diagramUuid || persistence.hasUnsavedChanges,
            isSaving: persistence.isSaving,
            lastSavedAt: persistence.lastSavedAt,
        });
    }, [
        activeCartouche.title,
        persistence.diagramUuid,
        persistence.hasUnsavedChanges,
        persistence.isSaving,
        persistence.lastSavedAt,
        onDiagramMetaChange,
    ]);

    const activeViewport = canvasView === "mcd" ? mcdViewport : mldViewport;
    const mcdComments = (diagram.comments ?? []).filter((c) => c.view === "mcd");
    const mldComments = (diagram.comments ?? []).filter((c) => c.view === "mld");

    return (
        <>
            <DiagramWorkspace<CanvasViewMode>
                menuBarSlot={<MenuBar menus={mcdMenus} />}
                toolsSlot={
                    <McdToolsSlot
                        canvasView={canvasView}
                        entitiesCount={diagram.entities.length}
                        assocSession={linking.assocSession}
                        selectedAssoc={selectedAssoc}
                        singleSelected={singleSelected}
                        linkingTarget={linking.linkingTarget}
                        cartoucheVisible={activeCartouche.visible}
                        onAddEntity={actions.addEntity}
                        onAssociationToolClick={linking.handleAssociationToolClick}
                        onCancelAssocSession={() => linking.setAssocSession(null)}
                        onAddInheritance={actions.addInheritance}
                        onAddCifConstraint={actions.addCifConstraint}
                        onSetLinkingTarget={linking.setLinkingTarget}
                        onAddCommentNote={actions.addCommentNote}
                        onToggleCartouche={() => {
                            actions.updateCartouche((c) => ({ ...c, visible: !c.visible }));
                            setSelectedMldTableId(null);
                            setSelectedMldCommentId(null);
                            setRightPanel("inspector");
                        }}
                    />
                }
                rightActionSlot={
                    <CollabHeaderSlot
                        members={members}
                        isPublic={persistence.isPublic}
                        onOpenShare={() => setIsShareModalOpen(true)}
                    />
                }
                tabs={[
                    { id: "mcd", label: "MCD" },
                    { id: "mld", label: "MLD" },
                ]}
                activeTab={canvasView}
                onTabChange={(nextView) => {
                    setCanvasView(nextView);
                    linking.setAssocSession(null);
                    linking.setLinkingTarget(null);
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
                inspector={
                    rightPanel === "sql" ? (
                        <SqlPreviewPanel
                            sql={sqlOutput}
                            dialect={dialect}
                            onDialectChange={setDialect}
                            onDownloadSql={handleDownloadSql}
                        />
                    ) : canvasView === "mld" ? (
                        <MldInspector
                            diagram={diagram}
                            mldTables={mldTables}
                            selectedTableId={selectedMldTableId}
                            selectedComment={selectedMldComment}
                            cartouche={activeCartouche}
                            onUpdateCartouche={actions.updateCartouche}
                            onUpdateComment={actions.updateComment}
                            onUpdateOverride={actions.updateMldOverride}
                            onResetOverride={actions.resetMldOverride}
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
                            onUpdateEntity={actions.updateEntity}
                            onUpdateAssociation={actions.updateAssociation}
                            onUpdateInheritance={actions.updateInheritance}
                            onUpdateCif={actions.updateCif}
                            onUpdateComment={actions.updateComment}
                        />
                    )
                }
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
                        onMoveTable={(id, x, y) => setMldPositions((prev) => ({ ...prev, [id]: { x, y } }))}
                        onMoveComment={(id, x, y) => actions.updateComment(id, (c) => ({ ...c, x, y }))}
                        onMoveCartouche={(x, y) => actions.updateCartouche((c) => ({ ...c, x, y }))}
                    />
                ) : (
                    <DiagramCanvas
                        viewport={mcdViewport}
                        onViewportChange={setMcdViewport}
                        isDraggingNode={isDragging}
                        onCursorMove={broadcastCursor}
                        remoteCursors={remoteCursors}
                        onMarqueeSelect={selection.handleMarqueeSelect}
                        onCanvasClick={() => {
                            if (linking.assocSession !== null) return;
                            setSelectedItems([]);
                            linking.setLinkingTarget(null);
                        }}
                        svgLayer={<McdSvgLinksLayer diagram={diagram} />}
                    >
                        {diagram.entities.map((entity) => {
                            const isLinkedToTarget =
                                linking.assocSession !== null
                                    ? linking.assocSession.entityIds.includes(entity.id)
                                    : linking.linkingTarget?.kind === "inheritance"
                                        ? (diagram.inheritances ?? [])
                                        .find((i) => i.id === linking.linkingTarget!.id)
                                        ?.childIds.includes(entity.id) ?? false
                                        : linking.linkingTarget?.kind === "cif"
                                            ? (diagram.cifs ?? [])
                                            .find((c) => c.id === linking.linkingTarget!.id)
                                            ?.entityIds.includes(entity.id) ?? false
                                            : false;

                            return (
                                <McdEntityNode
                                    key={entity.id}
                                    entity={entity}
                                    isSelected={selection.isItemSelected("entity", entity.id)}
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
                                isSelected={selection.isItemSelected("association", assoc.id)}
                                isDragging={isDragging}
                                isLinkingMode={
                                    linking.assocSession?.targetAssocId === assoc.id ||
                                    (linking.linkingTarget?.kind === "cif" &&
                                        ((diagram.cifs ?? [])
                                                .find((c) => c.id === linking.linkingTarget!.id)
                                                ?.associationIds.includes(assoc.id) ??
                                            false))
                                }
                                onPointerDown={(e, id, x, y) => handleNodePointerDown(e, "association", id, x, y)}
                                onPointerMove={onDragMove}
                                onPointerUp={handleNodePointerUp}
                            />
                        ))}

                        {(diagram.inheritances ?? []).map((inh) => (
                            <McdInheritanceNode
                                key={inh.id}
                                inheritance={inh}
                                isSelected={selection.isItemSelected("inheritance", inh.id)}
                                isDragging={isDragging}
                                isLinkingMode={
                                    linking.linkingTarget?.kind === "inheritance" && linking.linkingTarget.id === inh.id
                                }
                                onPointerDown={(e, id, x, y) => handleNodePointerDown(e, "inheritance", id, x, y)}
                                onPointerMove={onDragMove}
                                onPointerUp={handleNodePointerUp}
                            />
                        ))}

                        {(diagram.cifs ?? []).map((cif) => (
                            <McdCifNode
                                key={cif.id}
                                cif={cif}
                                isSelected={selection.isItemSelected("cif", cif.id)}
                                isDragging={isDragging}
                                isLinkingMode={linking.linkingTarget?.kind === "cif" && linking.linkingTarget.id === cif.id}
                                onPointerDown={(e, id, x, y) => handleNodePointerDown(e, "cif", id, x, y)}
                                onPointerMove={onDragMove}
                                onPointerUp={handleNodePointerUp}
                            />
                        ))}

                        {mcdComments.map((comment) => (
                            <DiagramCommentNode
                                key={comment.id}
                                comment={comment}
                                isSelected={selection.isItemSelected("comment", comment.id)}
                                onPointerDown={(e, id, x, y) => handleNodePointerDown(e, "comment", id, x, y)}
                                onPointerMove={onDragMove}
                                onPointerUp={handleNodePointerUp}
                            />
                        ))}
                    </DiagramCanvas>
                )}
            </DiagramWorkspace>

            <OpenDiagramModal
                isOpen={isOpenModalOpen}
                currentUuid={persistence.diagramUuid}
                onClose={() => setIsOpenModalOpen(false)}
                onSelectDiagram={async (selectedUuid) => {
                    lastLoadedUuidRef.current = selectedUuid;
                    await persistence.loadDiagramByUuid(selectedUuid);
                    navigate(`/mcd/${selectedUuid}`, { replace: true });
                }}
            />

            <ShareDiagramModal
                isOpen={isShareModalOpen}
                diagramUuid={persistence.diagramUuid}
                members={members}
                onClose={() => setIsShareModalOpen(false)}
            />
        </>
    );
}