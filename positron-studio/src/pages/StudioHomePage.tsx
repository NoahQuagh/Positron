import { useEffect, useState, type CSSProperties } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { apiFetch } from "../api/client";
import { DiagramSelectorCards } from "@/components/ui/DiagramSelectorCards";
import { studioToast } from "../components/ui/ToastManager";
import {StudioHeader} from "@/components/ui/StudioHeader.tsx";

interface RecentDiagram {
    id: number;
    uuid: string;
    title: string;
    description?: string | null;
    type?: {
        id: number;
        name: string | null;
        code: string | null;
        icon: string | null;
    };
    is_public?: boolean;
    is_owner?: boolean;
    updated_at?: string;
}

export function StudioHomePage() {
    const { user } = useAuth();
    const navigate = useNavigate();

    const [diagrams, setDiagrams] = useState<RecentDiagram[]>([]);
    const [loadingDiagrams, setLoadingDiagrams] = useState(true);
    const [searchQuery, setSearchQuery] = useState("");

    useEffect(() => {
        let active = true;
        apiFetch("/diagrams")
            .then((res) => {
                if (!active) return;
                const list = Array.isArray(res?.data) ? res.data : [];
                setDiagrams(list);
            })
            .catch((err) => {
                if (!active) return;
                setDiagrams([]);
                studioToast.error(
                    "Chargement impossible",
                    err instanceof Error ? err.message : "Impossible de récupérer vos diagrammes récents."
                );
            })
            .finally(() => {
                if (active) setLoadingDiagrams(false);
            });

        return () => {
            active = false;
        };
    }, []);

    const filteredDiagrams = diagrams.filter((d) =>
        (d.title || "Sans titre").toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
        <div style={pageStyle}>
            <StudioHeader/>

            <main style={mainContainerStyle}>
                <section style={{ marginBottom: 32 }}>
                    <h1 style={heroTitleStyle}>
                        Bonjour{user?.firstName ? `, ${user.firstName}` : ""}
                    </h1>
                    <p style={heroSubtitleStyle}>
                        Démarrez un nouveau modèle de données ou reprenez un diagramme partagé avec votre équipe.
                    </p>
                </section>

                <div style={workspaceGridStyle}>
                    <div>
                        <DiagramSelectorCards />
                    </div>

                    <aside style={recentPanelStyle}>
                        <div
                            style={{
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "center",
                                gap: 12,
                                marginBottom: 16,
                            }}
                        >
                            <div style={sectionHeaderStyle}>
                                <i className="ti ti-clock" style={{ color: "#a1a1aa" }} />
                                <span>Diagrammes récents ({diagrams.length})</span>
                            </div>

                            <div style={searchBoxStyle}>
                                <i className="ti ti-search" style={{ fontSize: 14, color: "#71717a" }} />
                                <input
                                    type="text"
                                    placeholder="Rechercher..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    style={searchInputStyle}
                                />
                            </div>
                        </div>

                        {loadingDiagrams ? (
                            <div style={emptyStateStyle}>Chargement de vos diagrammes...</div>
                        ) : filteredDiagrams.length === 0 ? (
                            <div style={emptyStateStyle}>
                                <i className="ti ti-file-off" style={{ fontSize: 24, marginBottom: 8, color: "#52525b" }} />
                                <div>
                                    {searchQuery
                                        ? "Aucun diagramme ne correspond à votre recherche."
                                        : "Aucun diagramme enregistré pour le moment."}
                                </div>
                            </div>
                        ) : (
                            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                                {filteredDiagrams.map((item) => (
                                    <button
                                        key={item.uuid}
                                        type="button"
                                        className={"digramCard"}
                                        onClick={() => navigate(`/mcd/${item.uuid}`)}
                                        style={recentRowStyle}
                                    >
                                        <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
                                            <div style={miniIconBoxStyle}>
                                                <i className={item.type.icon} style={{ fontSize: 16, color: "#60a5fa" }} />
                                            </div>
                                            <div style={{ minWidth: 0, textAlign: "left" }}>
                                                <div
                                                    style={{
                                                        fontSize: 14,
                                                        fontWeight: 600,
                                                        color: "#fafafa",
                                                        overflow: "hidden",
                                                        textOverflow: "ellipsis",
                                                        whiteSpace: "nowrap",
                                                    }}
                                                >
                                                    {item.title || "Sans titre"}
                                                </div>
                                            </div>
                                        </div>

                                        <div className={"TypeD"} style={{alignItems: "center", gap: 8, flexShrink: 0 }}>
                                            <span style={typeBadgeStyle}>{item.type?.code || ""}</span>
                                            <i className="ti ti-chevron-right" style={{ fontSize: 16, color: "#71717a" }} />
                                        </div>
                                        <div className={"moreBtn"} style={{alignItems: "center", gap: 8, flexShrink: 0 }}>
                                            <i className="ti ti-dots" style={{ fontSize: 16, color: "#71717a" }} />
                                        </div>
                                    </button>
                                ))}
                            </div>
                        )}
                    </aside>
                </div>
            </main>
        </div>
    );
}

const pageStyle: CSSProperties = {
    minHeight: "100vh",
    background: "radial-gradient(circle at 50% 0%, #13131a 0%, #09090b 55%)",
    color: "#fafafa",
    fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    display: "flex",
    flexDirection: "column",
};

const mainContainerStyle: CSSProperties = {
    width: "100%",
    maxWidth: 1120,
    margin: "0 auto",
    padding: "40px 24px 64px",
    flex: 1,
};

const heroTitleStyle: CSSProperties = {
    fontSize: 30,
    fontWeight: 700,
    letterSpacing: "-0.02em",
    margin: "0 0 8px",
};

const heroSubtitleStyle: CSSProperties = {
    fontSize: 15,
    color: "#a1a1aa",
    margin: 0,
    maxWidth: 600,
    lineHeight: 1.5,
};

const workspaceGridStyle: CSSProperties = {
    display: "grid",
    gridTemplateColumns: "minmax(300px, 510px) 1fr",
    gap: 32,
    alignItems: "start",
};

const sectionHeaderStyle: CSSProperties = {
    display: "flex",
    alignItems: "center",
    gap: 8,
    fontSize: 12.5,
    fontWeight: 700,
    textTransform: "uppercase",
    letterSpacing: "0.05em",
    color: "#a1a1aa",
    marginBottom: 14,
};

const recentPanelStyle: CSSProperties = {
    padding: 22,
    borderRadius: 16,
    border: "1px solid #27272a",
    background: "#121215",
    minHeight: 565,
    display: "flex",
    flexDirection: "column",
};

const searchBoxStyle: CSSProperties = {
    display: "flex",
    alignItems: "center",
    gap: 6,
    padding: "6px 10px",
    borderRadius: 8,
    border: "1px solid #27272a",
    background: "#09090b",
};

const searchInputStyle: CSSProperties = {
    background: "transparent",
    border: "none",
    outline: "none",
    color: "#fafafa",
    fontSize: 12.5,
    width: 150,
};

const emptyStateStyle: CSSProperties = {
    flex: 1,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    textAlign: "center",
    color: "#71717a",
    fontSize: 13.5,
    padding: 32,
    borderRadius: 12,
    border: "1px dashed #27272a",
};

const recentRowStyle: CSSProperties = {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    padding: "12px 14px",
    borderRadius: 12,
    background: "#18181b",
    color: "#fafafa",
    cursor: "pointer",
    width: "100%",
};

const miniIconBoxStyle: CSSProperties = {
    width: 36,
    height: 36,
    borderRadius: 9,
    background: "rgba(59, 130, 246, 0.1)",
    border: "1px solid rgba(59, 130, 246, 0.2)",
    display: "grid",
    placeItems: "center",
    flexShrink: 0,
};

const typeBadgeStyle: CSSProperties = {
    fontSize: 11,
    fontWeight: 600,
    padding: "3px 8px",
    borderRadius: 6,
    background: "#27272a",
    color: "#a1a1aa",
};