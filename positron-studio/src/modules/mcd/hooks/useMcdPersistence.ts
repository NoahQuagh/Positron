import { useState, useCallback, useRef, useEffect } from "react";
import type { McdDiagram, MldCartouche } from "../../../types/mcd";
import { apiFetch } from "../../../api/client";
import { DEFAULT_CARTOUCHE, type CanvasViewMode } from "../constants/initialDiagram";
import { studioToast } from "../../../components/ui/ToastManager";

interface UseMcdPersistenceParams {
    diagram: McdDiagram;
    activeCartouche: MldCartouche;
    updateDiagram: (updater: (prev: McdDiagram) => McdDiagram) => void;
    onResetSelectionAndView: (view?: CanvasViewMode, clearUrl?: boolean) => void;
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
    const [lastSavedAt, setLastSavedAt] = useState<Date | string | null>(null);

    const currentSnapshot = JSON.stringify(diagram);
    const [savedSnapshot, setSavedSnapshot] = useState<string>(currentSnapshot);

    const hasUnsavedChanges = currentSnapshot !== savedSnapshot;

    const updateDiagramRef = useRef(updateDiagram);
    updateDiagramRef.current = updateDiagram;

    const onResetRef = useRef(onResetSelectionAndView);
    onResetRef.current = onResetSelectionAndView;

    const saveDiagram = useCallback(
        async (overridePublic?: boolean, silent = false) => {
            if (isSaving) return null;
            setIsSaving(true);
            const nextPublic = overridePublic !== undefined ? overridePublic : isPublic;
            const snapshotToSave = JSON.stringify(diagram);

            try {
                const request = apiFetch("/diagrams", {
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

                const res = (silent
                    ? await request
                    : await studioToast.promise(request, {
                        loading: {
                            title: "Enregistrement...",
                            description: "Sauvegarde du diagramme en cours.",
                        },
                        success: {
                            title: "Diagramme enregistré",
                            description: "Vos modifications ont bien été sauvegardées.",
                        },
                        error: (err) => {
                            const rawMsg = err instanceof Error ? err.message : "";
                            const isSqlError = rawMsg.includes("SQLSTATE") || rawMsg.includes("SQL:");
                            return {
                                title: "Erreur d'enregistrement",
                                description: isSqlError
                                    ? "Ce titre est déjà utilisé par un autre de vos diagrammes."
                                    : rawMsg || "Impossible d'enregistrer le diagramme.",
                            };
                        },
                    })) as { data?: { uuid?: string; updated_at?: string } };

                const savedUuid = res?.data?.uuid;
                if (savedUuid) {
                    setDiagramUuid(savedUuid);
                }

                setSavedSnapshot(snapshotToSave);
                setLastSavedAt(res?.data?.updated_at ?? new Date());

                return savedUuid ?? diagramUuid;
            } catch (err) {
                console.error("Erreur lors de l'enregistrement :", err);
                return null;
            } finally {
                setIsSaving(false);
            }
        },
        [isSaving, isPublic, diagramUuid, activeCartouche, diagram]
    );

    const saveDiagramRef = useRef(saveDiagram);
    saveDiagramRef.current = saveDiagram;

    // Auto-save toutes les 1 minute sans réinitialiser le timer à chaque frappe
    useEffect(() => {
        if (!diagramUuid || !hasUnsavedChanges) return;

        const timer = window.setInterval(() => {
            saveDiagramRef.current(undefined, true);
        }, 60_000);

        return () => window.clearInterval(timer);
    }, [diagramUuid, hasUnsavedChanges]);

    const loadingUuidRef = useRef<string | null>(null);
    const inFlightLoadRef = useRef<Promise<void> | null>(null);

    const loadDiagramByUuid = useCallback(async (uuid: string) => {
        if (loadingUuidRef.current === uuid && inFlightLoadRef.current) {
            return inFlightLoadRef.current;
        }

        loadingUuidRef.current = uuid;

        const task = (async () => {
            try {
                const res = (await apiFetch(`/diagrams/${uuid}`)) as {
                    data?: {
                        uuid: string;
                        title?: string;
                        diagram: McdDiagram;
                        is_public?: boolean;
                        updated_at?: string;
                    };
                };

                const record = res?.data;

                if (!record || !record.diagram) {
                    throw new Error("Données du diagramme invalides.");
                }

                updateDiagramRef.current(() => record.diagram);
                setSavedSnapshot(JSON.stringify(record.diagram));
                setDiagramUuid(record.uuid);
                setIsPublic(Boolean(record.is_public));
                setLastSavedAt(record.updated_at ?? null);
                onResetRef.current("mcd", false);
            } catch (err) {
                studioToast.error(
                    "Ouverture impossible",
                    err instanceof Error ? err.message : "Ce diagramme est introuvable ou inaccessible."
                );
                throw err;
            } finally {
                if (loadingUuidRef.current === uuid) {
                    loadingUuidRef.current = null;
                    inFlightLoadRef.current = null;
                }
            }
        })();

        inFlightLoadRef.current = task;
        return task;
    }, []);

    const resetDiagram = useCallback(() => {
        const emptyDiagram: McdDiagram = {
            entities: [],
            associations: [],
            inheritances: [],
            cifs: [],
            comments: [],
            mldCartouche: DEFAULT_CARTOUCHE,
            mldOverrides: {},
        };

        updateDiagramRef.current(() => emptyDiagram);
        setSavedSnapshot(JSON.stringify(emptyDiagram));
        setDiagramUuid(null);
        setIsPublic(false);
        setLastSavedAt(null);
        onResetRef.current("mcd", true);
        studioToast.neutral("Nouveau diagramme", "Le plan de travail a été réinitialisé.");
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
        setLastSavedAt(null);
        setSavedSnapshot("");
        onResetRef.current(undefined, true);
    }, []);

    return {
        diagramUuid,
        isSaving,
        isPublic,
        lastSavedAt,
        hasUnsavedChanges,
        saveDiagram,
        loadDiagramByUuid,
        resetDiagram,
        handleToggleSharePublic,
        detachFromRemote,
    };
}