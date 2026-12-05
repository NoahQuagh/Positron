import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {useCallback} from "react";

export function StudioHomePage() {
    const { user, logout } = useAuth();
    const navigate = useNavigate();

    const backToAuth = useCallback(() => {
        location.href = '/auth'
    }, [])

    const displayName = `${user?.firstName ?? ""} ${user?.lastName ?? ""}`.trim() || user?.email || "Utilisateur";

    return (
        <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", background: "#09090b", color: "#fff", fontFamily: "sans-serif" }}>
            <header style={{ padding: "16px 24px", borderBottom: "1px solid #27272a", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <p onClick={backToAuth}>
                    <i className={"ti ti-arrow-left"} aria-hidden="true"></i> Retour
                </p>
                <strong>Positron Studio</strong>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <span style={{ fontSize: 14, color: "#a1a1aa" }}>{displayName}</span>
                    <button
                        onClick={logout}
                        style={{ padding: "6px 12px", borderRadius: 6, background: "#27272a", color: "#fff", border: "none", cursor: "pointer" }}
                    >
                        Déconnexion
                    </button>
                </div>
            </header>

            <main style={{ flex: 1, display: "grid", placeItems: "center" }}>
                <div style={{ display: "flex", gap: 20 }}>
                    <button
                        onClick={() => navigate("/uml")}
                        style={{
                            width: 240,
                            height: 140,
                            borderRadius: 12,
                            border: "1px solid #27272a",
                            background: "#18181b",
                            color: "#fff",
                            cursor: "pointer",
                            display: "flex",
                            flexDirection: "column",
                            justifyContent: "center",
                            alignItems: "center",
                            gap: 8,
                        }}
                    >
                        <span style={{ fontSize: 18, fontWeight: 600 }}>Diagramme de classes UML</span>
                    </button>

                    <button
                        onClick={() => navigate("/mcd")}
                        style={{
                            width: 240,
                            height: 140,
                            borderRadius: 12,
                            border: "1px solid #27272a",
                            background: "#18181b",
                            color: "#fff",
                            cursor: "pointer",
                            display: "flex",
                            flexDirection: "column",
                            justifyContent: "center",
                            alignItems: "center",
                            gap: 8,
                        }}
                    >
                        <span style={{ fontSize: 18, fontWeight: 600 }}>Modèle Conceptuel (MCD)</span>
                    </button>
                </div>
            </main>
        </div>
    );
}