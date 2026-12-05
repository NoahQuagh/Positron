import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { apiFetch } from "../api/client";
import { McdEditor } from "../modules/mcd/McdEditor";

export function McdEditorPage() {
    const { uuid } = useParams<{ uuid?: string }>();
    const navigate = useNavigate();
    const { user } = useAuth();

    const [accessState, setAccessState] = useState<"checking" | "granted" | "denied">(
        uuid ? "checking" : "granted"
    );

    const displayName = `${user?.firstName ?? ""} ${user?.lastName ?? ""}`.trim() || user?.email || "Utilisateur";

    useEffect(() => {
        if (!uuid) {
            setAccessState("granted");
            return;
        }

        apiFetch(`/diagrams/${uuid}`)
            .then((res) => {
                setAccessState(res.success ? "granted" : "denied");
            })
            .catch((err: any) => {
                if (err?.status === 403 || err?.message?.includes("Accès")) {
                    setAccessState("denied");
                } else {
                    setAccessState("granted");
                }
            });
    }, [uuid]);

    return (
        <div style={{ height: "100vh", display: "flex", flexDirection: "column", background: "#09090b", color: "#fff", fontFamily: "sans-serif" }}>
            <header style={{ height: 48, padding: "0 16px", borderBottom: "1px solid #27272a", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <button
                        onClick={() => navigate("/")}
                        style={{
                            padding: "4px 10px",
                            height: "28px",
                            width: "36px",
                            borderRadius: 6,
                            background: "#27272a",
                            color: "#fff",
                            border: "none",
                            cursor: "pointer",
                        }}
                    >
                        <i className="ti ti-chevron-left"></i>
                    </button>
                    <strong>Studio MCD</strong>
                </div>
                <span style={{ fontSize: 13, color: "#a1a1aa" }}>{displayName}</span>
            </header>

            <main style={{ flex: 1, overflow: "hidden" }}>
                {accessState === "checking" && (
                    <div style={{ height: "100%", display: "grid", placeItems: "center", color: "#a1a1aa" }}>
                        Vérification des droits d'accès...
                    </div>
                )}

                {accessState === "denied" && (
                    <div style={{ height: "100%", display: "grid", placeItems: "center" }}>
                        <div style={{ textAlign: "center", maxWidth: 380, padding: 24, background: "#18181b", border: "1px solid #27272a", borderRadius: 12 }}>
                            <h3 style={{ margin: "0 0 8px", color: "#f87171" }}>Accès refusé</h3>
                            <p style={{ margin: "0 0 16px", fontSize: 13, color: "#a1a1aa" }}>
                                Vous n'avez pas été invité sur ce diagramme. Demandez au propriétaire de vous ajouter via votre adresse e-mail Positron.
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

                {accessState === "granted" && <McdEditor diagramUuid={uuid ?? null} />}
            </main>
        </div>
    );
}