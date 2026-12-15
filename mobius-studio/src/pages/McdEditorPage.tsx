import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { apiFetch } from "../api/client";
import { McdEditor } from "../modules/mcd/McdEditor";
import { studioToast } from "../components/ui/ToastManager";
import { StudioHeader } from "@/components/ui/StudioHeader";

export interface DiagramMeta {
    title: string;
    isUnsaved: boolean;
    isSaving: boolean;
    lastSavedAt: Date | string | null;
}

export function McdEditorPage() {
    const { uuid } = useParams<{ uuid?: string }>();
    const navigate = useNavigate();

    const [accessState, setAccessState] = useState<"checking" | "granted" | "denied" | "not_found">(
        uuid ? "checking" : "granted"
    );
    const [diagramMeta, setDiagramMeta] = useState<DiagramMeta>({
        title: "Sans titre",
        isUnsaved: !uuid,
        isSaving: false,
        lastSavedAt: null,
    });

    useEffect(() => {
        if (!uuid) {
            setAccessState("granted");
            setDiagramMeta({
                title: "Sans titre",
                isUnsaved: true,
                isSaving: false,
                lastSavedAt: null,
            });
            return;
        }

        let cancelled = false;
        setAccessState("checking");

        apiFetch(`/diagrams/${uuid}`)
            .then((res) => {
                if (cancelled) return;
                if (res.success) {
                    setAccessState("granted");
                    if (res.data?.title) {
                        setDiagramMeta((prev) => ({
                            ...prev,
                            title: res.data.title,
                            isUnsaved: false,
                            lastSavedAt: res.data.updated_at ?? prev.lastSavedAt,
                        }));
                    }
                } else {
                    setAccessState("denied");
                }
            })
            .catch((err: any) => {
                if (cancelled) return;
                if (err?.status === 404) {
                    setAccessState("not_found");
                    studioToast.error("Diagramme introuvable", "Ce diagramme n'existe pas ou a été supprimé.");
                } else if (err?.status === 403 || err?.message?.includes("Accès")) {
                    setAccessState("denied");
                    studioToast.error("Accès refusé", "Vous n'avez pas l'autorisation d'ouvrir ce diagramme.");
                } else {
                    setAccessState("granted");
                }
            });

        return () => {
            cancelled = true;
        };
    }, [uuid]);

    return (
        <div style={{ height: "100vh", display: "flex", flexDirection: "column", background: "#09090b", color: "#fff", fontFamily: "sans-serif" }}>
            <StudioHeader
                diagramTitle={diagramMeta.title}
                isUnsaved={diagramMeta.isUnsaved}
                isSaving={diagramMeta.isSaving}
                lastSavedAt={diagramMeta.lastSavedAt}
                isAvatar={false}
            />

            <main style={{ flex: 1, overflow: "hidden" }}>
                {accessState === "checking" && (
                    <div style={{ height: "100%", display: "grid", placeItems: "center", color: "#a1a1aa" }}>
                        Vérification des droits d'accès...
                    </div>
                )}

                {(accessState === "denied" || accessState === "not_found") && (
                    <div style={{ height: "100%", display: "grid", placeItems: "center" }}>
                        <div style={{ textAlign: "center", maxWidth: 380, padding: 24, background: "#18181b", border: "1px solid #27272a", borderRadius: 12 }}>
                            <h3 style={{ margin: "0 0 8px", color: "#f87171" }}>
                                {accessState === "not_found" ? "Diagramme introuvable" : "Accès refusé"}
                            </h3>
                            <p style={{ margin: "0 0 16px", fontSize: 13, color: "#a1a1aa" }}>
                                {accessState === "not_found"
                                    ? "Ce lien ne correspond à aucun diagramme existant."
                                    : "Vous n'avez pas été invité sur ce diagramme. Demandez au propriétaire de vous ajouter via votre adresse e-mail."}
                            </p>
                            <button
                                onClick={() => navigate("/")}
                                style={{ padding: "8px 14px", borderRadius: 8, border: "none", background: "#2563eb", color: "#fff", fontWeight: 600, cursor: "pointer" }}
                            >
                                Retour à l'accueil
                            </button>
                        </div>
                    </div>
                )}

                {accessState === "granted" && (
                    <McdEditor
                        diagramUuid={uuid ?? null}
                        onDiagramMetaChange={setDiagramMeta}
                    />
                )}
            </main>
        </div>
    );
}