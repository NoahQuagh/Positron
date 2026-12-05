import { useState } from "react";
import type { McdAssociation, McdDiagram } from "../../../types/mcd";
import type { DiagramViewport } from "../../../components/diagram-engine/DiagramCanvas";
import {
    uid,
    type AssocLinkingSession,
    type CanvasViewMode,
    type LinkingTarget,
    type RightPanelMode,
    type SelectedItem,
} from "../constants/initialDiagram";

interface UseMcdLinkingParams {
    diagram: McdDiagram;
    updateDiagram: (updater: (prev: McdDiagram) => McdDiagram) => void;
    mcdViewport: DiagramViewport;
    selectedItems: SelectedItem[];
    setSelectedItems: (items: SelectedItem[]) => void;
    setCanvasView: (view: CanvasViewMode) => void;
    setRightPanel: (panel: RightPanelMode) => void;
}

export function useMcdLinking({
                                  diagram,
                                  updateDiagram,
                                  mcdViewport,
                                  selectedItems,
                                  setSelectedItems,
                                  setCanvasView,
                                  setRightPanel,
                              }: UseMcdLinkingParams) {
    const [linkingTarget, setLinkingTarget] = useState<LinkingTarget>(null);
    const [assocSession, setAssocSession] = useState<AssocLinkingSession | null>(null);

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

    return {
        linkingTarget,
        setLinkingTarget,
        assocSession,
        setAssocSession,
        confirmAssocSession,
        handleAssociationToolClick,
    };
}