import { useEffect, useState, type CSSProperties } from "react";
import { apiFetch } from "@/api/client";
import { studioToast } from "../ToastManager";

export interface SavedDiagramSummary {
    id: number;
    uuid: string;
    owner_id: number;
    is_owner: boolean;
    title: string;
    description: string | null;
    type: {
        id: number;
        name: string | null;
        code: string | null;
        icon?: string | null;
    };
    is_public: boolean;
    version: number;
    created_at: string;
    updated_at: string;
}

interface OpenDiagramModalProps {
    isOpen: boolean;
    currentUuid: string | null;
    onClose: () => void;
    onSelectDiagram: (uuid: string) => Promise<void> | void;
    onDiagramDeleted?: (uuid: string) => void;
}

export function OpenDiagramModal({
                                     isOpen,
                                     currentUuid,
                                     onClose,
                                     onSelectDiagram,
                                     onDiagramDeleted,
                                 }: OpenDiagramModalProps) {
    const [diagrams, setDiagrams] = useState<SavedDiagramSummary[]>([]);
    const [loading, setLoading] = useState<boolean>(false);
    const [openingUuid, setOpeningUuid] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [search, setSearch] = useState<string>("");

    useEffect(() => {
        if (!isOpen) return;

        let cancelled = false;
        setLoading(true);
        setError(null);

        apiFetch("/diagrams")
            .then((res) => {
                if (!cancelled) {
                    setDiagrams(Array.isArray(res?.data) ? res.data : []);
                }
            })
            .catch((err) => {
                if (!cancelled) {
                    setError(err instanceof Error ? err.message : "Impossible de charger vos diagrammes.");
                }
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });

        return () => {
            cancelled = true;
        };
    }, [isOpen]);

    if (!isOpen) return null;

    const filteredDiagrams = diagrams.filter((d) => {
        const q = search.trim().toLowerCase();
        if (!q) return true;
        return (
            (d.title ?? "").toLowerCase().includes(q) ||
            (d.description ?? "").toLowerCase().includes(q) ||
            (d.type?.name ?? "").toLowerCase().includes(q)
        );
    });

    const handleOpen = async (uuid: string) => {
        if (openingUuid) return;
        setOpeningUuid(uuid);
        setError(null);
        try {
            await onSelectDiagram(uuid);
            onClose();
        } catch (err) {
            const msg = err instanceof Error ? err.message : "Erreur lors de l'ouverture du diagramme.";
            setError(msg);
            studioToast.error("Ouverture impossible", msg);
        } finally {
            setOpeningUuid(null);
        }
    };

    const handleDelete = async (e: React.MouseEvent, uuid: string, title: string) => {
        e.stopPropagation();
        if (!window.confirm(`Supprimer définitivement le diagramme "${title}" ?`)) return;
        setDiagrams((prev) => prev.filter((d) => d.uuid !== uuid));
        onDiagramDeleted?.(uuid);

        try {
            await apiFetch(`/diagrams/${uuid}`, { method: "DELETE" });
            setDiagrams((prev) => prev.filter((d) => d.uuid !== uuid));
            studioToast.success("Diagramme supprimé", `« ${title || "Sans titre"} » a été supprimé.`);
        } catch (err) {
            const msg = err instanceof Error ? err.message : "Impossible de supprimer le diagramme.";
            setError(msg);
            studioToast.error("Suppression impossible", msg);
        }
    };

    return (
        <div style={overlayStyle} onClick={onClose}>
            <div style={modalStyle} onClick={(e) => e.stopPropagation()}>
                {/* En-tête */}
                <div style={headerStyle}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <i className="ti ti-cloud-down" style={{ fontSize: 18, color: "#3b82f6" }} />
                        <strong style={{ fontSize: 15 }}>Ouvrir un diagramme MCD</strong>
                    </div>
                    <button type="button" onClick={onClose} style={closeBtnStyle} title="Fermer">
                        <i className="ti ti-x" />
                    </button>
                </div>

                <div style={{ padding: "12px 16px", borderBottom: "1px solid #27272a" }}>
                    <input
                        type="text"
                        placeholder="Rechercher par titre, type ou description..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        autoFocus
                        style={searchInputStyle}
                    />
                </div>

                <div style={scrollAreaStyle}>
                    {loading && (
                        <div style={emptyStateStyle}>Chargement de vos diagrammes...</div>
                    )}

                    {!loading && error && (
                        <div style={{ ...emptyStateStyle, color: "#f87171" }}>{error}</div>
                    )}

                    {!loading && !error && filteredDiagrams.length === 0 && (
                        <div style={emptyStateStyle}>
                            {search ? "Aucun diagramme ne correspond à votre recherche." : "Aucun diagramme enregistré."}
                        </div>
                    )}

                    {!loading && !error && filteredDiagrams.length > 0 && (
                        <div style={gridStyle}>
                            {filteredDiagrams.map((item) => {
                                const isCurrent = item.uuid === currentUuid;
                                const isOpening = openingUuid === item.uuid;
                                const typeBadge = item.type?.code || item.type?.name || item.type?.id;

                                return (
                                    <div
                                        key={item.uuid}
                                        onClick={() => handleOpen(item.uuid)}
                                        style={{
                                            ...diagramCardStyle,
                                            outline: isCurrent ? "3px solid #2563eb" : "none",
                                            opacity: openingUuid && !isOpening ? 0.5 : 1,
                                        }}
                                        title={item.title || "Sans titre"}
                                    >
                                        <div style={cardTopRowStyle}>
                                            <span style={pillBadgeStyle}>
                                                v{item.version}
                                            </span>

                                            {item.is_owner && (
                                                <button
                                                    type="button"
                                                    onClick={(e) => handleDelete(e, item.uuid, item.title)}
                                                    style={cardDeleteBtnStyle}
                                                    title="Supprimer ce diagramme"
                                                >
                                                    <i className="ti ti-trash" />
                                                </button>
                                            )}
                                        </div>

                                        <div style={dividerLinesWrapperStyle}>
                                            <div style={thinLineStyle} />
                                            <div style={thinLineStyle} />
                                        </div>

                                        <div style={cardCenterStyle}>
                                            <div style={diagramLogoCircleStyle}>
                                                <i
                                                    className={
                                                        item.type?.icon
                                                            ? item.type.icon.startsWith("ti ")
                                                                ? item.type.icon
                                                                : `ti ${item.type.icon}`
                                                            : item.type?.code?.toUpperCase() === "UML"
                                                                ? "ti ti-hierarchy-2"
                                                                : "ti ti-schema"
                                                    }
                                                    style={{ fontSize: 30, color: "#1e3a5f" }}
                                                />
                                            </div>

                                            <div style={cardTitleStyle}>
                                                {isOpening ? "Ouverture..." : item.title || "Sans titre"}
                                            </div>

                                            <div style={cardDateStyle}>
                                                {new Date(item.updated_at).toLocaleDateString("fr-FR", {
                                                    day: "2-digit",
                                                    month: "short",
                                                    year: "numeric",
                                                })}
                                            </div>
                                        </div>

                                        <div style={cardBottomRowStyle}>
                                            <span style={openStatusStyle}>
                                                {isCurrent ? "Ouvert" : !item.is_owner ? "Partagé" : ""}
                                            </span>
                                            <span style={cornerLetterStyle}>
                                                {typeBadge}
                                            </span>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

const overlayStyle: CSSProperties = {
    position: "fixed",
    inset: 0,
    background: "rgba(0, 0, 0, 0.65)",
    backdropFilter: "blur(3px)",
    display: "grid",
    placeItems: "center",
    zIndex: 9999,
};

const modalStyle: CSSProperties = {
    width: "min(1020px, 92vw)",
    height: "75vh",
    background: "#18181b",
    border: "1px solid #27272a",
    borderRadius: 12,
    color: "#fff",
    display: "flex",
    flexDirection: "column",
    overflow: "hidden",
    boxShadow: "0 20px 50px rgba(0,0,0,0.65)",
};

const headerStyle: CSSProperties = {
    padding: "14px 16px",
    borderBottom: "1px solid #27272a",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
};

const closeBtnStyle: CSSProperties = {
    background: "transparent",
    border: "none",
    color: "#a1a1aa",
    fontSize: 18,
    cursor: "pointer",
    padding: 4,
};

const searchInputStyle: CSSProperties = {
    width: "100%",
    padding: "8px 12px",
    borderRadius: 8,
    border: "1px solid #3f3f46",
    background: "#09090b",
    color: "#fff",
    fontSize: 13,
    boxSizing: "border-box",
};

const scrollAreaStyle: CSSProperties = {
    padding: 25,
    overflowY: "auto",
    minHeight: 240,
};

const emptyStateStyle: CSSProperties = {
    textAlign: "center",
    color: "#a1a1aa",
    fontSize: 13,
    padding: "48px 16px",
};

const gridStyle: CSSProperties = {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(175px, 1fr))",
    gap: 16,
};

const diagramCardStyle: CSSProperties = {
    aspectRatio: "3 / 4",
    background: "#bce3fa",
    borderRadius: 16,
    padding: "14px 14px 12px",
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between",
    cursor: "pointer",
    boxShadow: "0 6px 18px rgba(0, 0, 0, 0.35)",
    transition: "transform 0.15s ease, box-shadow 0.15s ease",
    userSelect: "none",
    boxSizing: "border-box",
};

const cardTopRowStyle: CSSProperties = {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
};

const pillBadgeStyle: CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    minWidth: 38,
    height: 14,
    padding: "0 8px",
    borderRadius: 999,
    background: "#97bfd7",
    color: "#1e3a5f",
    fontSize: 9.5,
    fontWeight: 700,
};

const cardDeleteBtnStyle: CSSProperties = {
    background: "rgba(30, 58, 95, 0.12)",
    border: "none",
    borderRadius: 6,
    width: 24,
    height: 24,
    display: "grid",
    placeItems: "center",
    color: "#1e3a5f",
    fontSize: 13,
    cursor: "pointer",
};

const dividerLinesWrapperStyle: CSSProperties = {
    display: "flex",
    flexDirection: "column",
    gap: 7,
    marginTop: 8,
};

const thinLineStyle: CSSProperties = {
    height: 1.5,
    width: "100%",
    background: "#97bfd7",
    borderRadius: 2,
};

const cardCenterStyle: CSSProperties = {
    flex: 1,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    textAlign: "center",
    gap: 8,
    padding: "8px 4px",
};

const diagramLogoCircleStyle: CSSProperties = {
    width: 54,
    height: 54,
    borderRadius: 14,
    background: "rgba(255, 255, 255, 0.45)",
    border: "1.5px solid #97bfd7",
    display: "grid",
    placeItems: "center",
};

const cardTitleStyle: CSSProperties = {
    fontSize: 13.5,
    fontWeight: 700,
    color: "#0f2942",
    lineHeight: 1.25,
    maxWidth: "100%",
    overflow: "hidden",
    textOverflow: "ellipsis",
    display: "-webkit-box",
    WebkitLineClamp: 2,
    WebkitBoxOrient: "vertical",
};

const cardDateStyle: CSSProperties = {
    fontSize: 11,
    color: "#3b6588",
    fontWeight: 500,
};

const cardBottomRowStyle: CSSProperties = {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-end",
};

const openStatusStyle: CSSProperties = {
    fontSize: 10,
    fontWeight: 700,
    color: "#1d4ed8",
    textTransform: "uppercase",
    letterSpacing: 0.4,
};

const cornerLetterStyle: CSSProperties = {
    fontSize: 15,
    fontWeight: 600,
    color: "#4a7294",
    lineHeight: 1,
};