import { useState, useEffect, useCallback, useRef } from "react";
import type { McdDiagram, MldCartouche } from "../../../types/mcd";
import { apiFetch } from "../../../api/client";
import { DEFAULT_CARTOUCHE, type CanvasViewMode } from "../constants/initialDiagram";

interface UseMcdPersistenceParams {
    diagram: McdDiagram;
    activeCartouche: MldCartouche;
    updateDiagram: (updater: (prev: McdDiagram) => McdDiagram) => void;
    onResetSelectionAndView: (view?: CanvasViewMode) => void;
}

export function useMcdPersistence({
                                      diagram,
                                      activeCartouche,
                                      updateDiagram,
                                      onResetSelectionAndView,
                                  }: UseMcdPersistenceParams) {
    const [diagramUuid, setDiagramUuid] = useState<string | null>(null);
    const [isSaving, setIsSaving] = useState(false);
    const [isPublic, setIsPublic] = useState(false);

    // Refs stables pour éviter toute boucle de re-rendu
    const updateDiagramRef = useRef(updateDiagram);
    updateDiagramRef.current = updateDiagram;

    const onResetRef = useRef(onResetSelectionAndView);
    onResetRef.current = onResetSelectionAndView;

    const saveDiagram = useCallback(
        async (overridePublic?: boolean) => {
            if (isSaving) return null;
            setIsSaving(true);
            const nextPublic = overridePublic !== undefined ? overridePublic : isPublic;

            try {
                const res = (await apiFetch("/diagrams", {
                    method: "POST",
                    body: JSON.stringify({
                        diagram_uuid: diagramUuid,
                        diagram_title: activeCartouche.title || "Sans titre",
                        diagram_description: activeCartouche.description || "Vide",
                        diagram_type: 1,
                        diagram,
                        diagram_isPublic: nextPublic,
                    }),
                })) as { data?: { sdi_uuid?: string } };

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
        },
        [isSaving, isPublic, diagramUuid, activeCartouche, diagram]
    );

    const loadDiagramByUuid = useCallback(async (uuid: string) => {
        const res = (await apiFetch(`/diagrams/${uuid}`)) as {
            data?: {
                sdi_uuid: string;
                sdi_diagram: McdDiagram;
                sdi_is_public?: boolean;
            };
        };
        const record = res?.data;

        if (!record || !record.sdi_diagram) {
            throw new Error("Données du diagramme invalides.");
        }

        updateDiagramRef.current(() => record.sdi_diagram);
        setDiagramUuid(record.sdi_uuid);
        setIsPublic(Boolean(record.sdi_is_public));
        onResetRef.current("mcd");

        const url = new URL(window.location.href);
        url.searchParams.set("diagram", record.sdi_uuid);
        window.history.replaceState({}, "", url.toString());
    }, []);

    const resetDiagram = useCallback(() => {
        updateDiagramRef.current(() => ({
            entities: [],
            associations: [],
            inheritances: [],
            cifs: [],
            comments: [],
            mldCartouche: DEFAULT_CARTOUCHE,
            mldOverrides: {},
        }));
        setDiagramUuid(null);
        setIsPublic(false);
        onResetRef.current("mcd");
        window.history.replaceState({}, "", window.location.pathname);
    }, []);

    const handleToggleSharePublic = useCallback(
        async (nextPublic: boolean) => {
            setIsPublic(nextPublic);
            await saveDiagram(nextPublic);
        },
        [saveDiagram]
    );

    const detachFromRemote = useCallback(() => {
        setDiagramUuid(null);
        setIsPublic(false);
        window.history.replaceState({}, "", window.location.pathname);
    }, []);

    // Exécuté UNE SEULE FOIS au montage
    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const sharedUuid = params.get("diagram");
        if (sharedUuid) {
            loadDiagramByUuid(sharedUuid).catch((err) => {
                console.error("Impossible de rejoindre le diagramme partagé :", err);
            });
        }
    }, [loadDiagramByUuid]);

    return {
        diagramUuid,
        isSaving,
        isPublic,
        saveDiagram,
        loadDiagramByUuid,
        resetDiagram,
        handleToggleSharePublic,
        detachFromRemote,
    };
}