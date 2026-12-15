import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { apiFetch } from "../api/client";
import { DiagramSelectorCards } from "@/components/ui/DiagramSelectorCards";
import { studioToast } from "../components/ui/ToastManager";
import { StudioHeader } from "@/components/ui/StudioHeader";
import {OpenDiagramModal} from "@/components/ui/modal/openDiagramModal.tsx";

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
    const [openMenuUuid, setOpenMenuUuid] = useState<string | null>(null);
    const [busyUuid, setBusyUuid] = useState<string | null>(null);
    const [editingUuid, setEditingUuid] = useState<string | null>(null);
    const [editingTitle, setEditingTitle] = useState("");
    const renameInputRef = useRef<HTMLInputElement | null>(null);
    const menuContainerRef = useRef<HTMLDivElement | null>(null);
    const [isOpenModalOpen, setIsOpenModalOpen] = useState(false);

    const handleSelectFromModal = (uuid: string) => {
        const found = diagrams.find((d) => d.uuid === uuid);
        const code = found?.type?.code?.toUpperCase();
        const basePath = code === "UML" ? "/uml" : "/mcd";
        navigate(`${basePath}/${uuid}`);
    };


    useEffect(() => {
        if (editingUuid && renameInputRef.current) {
            renameInputRef.current.focus();
            renameInputRef.current.select();
        }
    }, [editingUuid]);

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

    useEffect(() => {
        if (!openMenuUuid) return;

        const handlePointerDown = (e: MouseEvent) => {
            if (menuContainerRef.current && !menuContainerRef.current.contains(e.target as Node)) {
                setOpenMenuUuid(null);
            }
        };

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") setOpenMenuUuid(null);
        };

        document.addEventListener("mousedown", handlePointerDown);
        document.addEventListener("keydown", handleKeyDown);
        return () => {
            document.removeEventListener("mousedown", handlePointerDown);
            document.removeEventListener("keydown", handleKeyDown);
        };
    }, [openMenuUuid]);

    const startRename = (item: RecentDiagram) => {
        setOpenMenuUuid(null);
        setEditingUuid(item.uuid);
        setEditingTitle(item.title || "Sans titre");
    };

    const cancelRename = () => {
        setEditingUuid(null);
        setEditingTitle("");
    };

    const commitRename = async (item: RecentDiagram) => {
        if (editingUuid !== item.uuid) return;

        const nextTitle = editingTitle.trim();
        setEditingUuid(null);

        if (!nextTitle || nextTitle === (item.title || "Sans titre")) {
            return;
        }

        setBusyUuid(item.uuid);

        try {
            const fullRes = await apiFetch(`/diagrams/${item.uuid}`);
            const fullRecord = fullRes?.data;
            if (!fullRecord?.diagram) throw new Error("Diagramme introuvable.");

            const updatedDiagram = {
                ...fullRecord.diagram,
                mldCartouche: {
                    ...(fullRecord.diagram.mldCartouche ?? {}),
                    title: nextTitle,
                },
            };

            const saveRes = await apiFetch("/diagrams", {
                method: "POST",
                body: JSON.stringify({
                    diagram_uuid: item.uuid,
                    diagram_title: nextTitle,
                    diagram_description: item.description ?? "Vide",
                    diagram_type: item.type?.id ?? 1,
                    diagram: updatedDiagram,
                    diagram_isPublic: Boolean(item.is_public),
                }),
            });

            const savedTitle = saveRes?.data?.title ?? nextTitle;
            setDiagrams((prev) =>
                prev.map((d) => (d.uuid === item.uuid ? { ...d, title: savedTitle } : d))
            );
            studioToast.success("Diagramme renommé", `Renommé en « ${savedTitle} ».`);
        } catch (err) {
            studioToast.error(
                "Renommage impossible",
                err instanceof Error ? err.message : "Erreur lors du renommage."
            );
        } finally {
            setBusyUuid(null);
        }
    };

    const handleDuplicate = async (item: RecentDiagram) => {
        setOpenMenuUuid(null);
        setBusyUuid(item.uuid);
        try {
            const fullRes = await apiFetch(`/diagrams/${item.uuid}`);
            const fullRecord = fullRes?.data;
            if (!fullRecord?.diagram) throw new Error("Diagramme introuvable.");

            const copyTitle = `${item.title || "Sans titre"} (copie)`;
            const duplicatedPayload = {
                ...fullRecord.diagram,
                mldCartouche: {
                    ...(fullRecord.diagram.mldCartouche ?? {}),
                    title: copyTitle,
                },
            };

            const createRes = await apiFetch("/diagrams", {
                method: "POST",
                body: JSON.stringify({
                    diagram_title: copyTitle,
                    diagram_description: item.description ?? "Vide",
                    diagram_type: item.type?.id ?? 1,
                    diagram: duplicatedPayload,
                    diagram_isPublic: false,
                }),
            });

            if (createRes?.data) {
                setDiagrams((prev) => [createRes.data, ...prev]);
                studioToast.success("Diagramme dupliqué", `« ${createRes.data.title} » a été créé.`);
            }
        } catch (err) {
            studioToast.error(
                "Duplication impossible",
                err instanceof Error ? err.message : "Erreur lors de la duplication."
            );
        } finally {
            setBusyUuid(null);
        }
    };

    const handleDelete = async (item: RecentDiagram) => {
        setOpenMenuUuid(null);
        setBusyUuid(item.uuid);

        try {
            await apiFetch(`/diagrams/${item.uuid}`, { method: "DELETE" });
            setDiagrams((prev) => prev.filter((d) => d.uuid !== item.uuid));
            studioToast.success("Diagramme supprimé", `« ${item.title || "Sans titre"} » a été supprimé.`);
        } catch (err) {
            studioToast.error(
                "Suppression impossible",
                err instanceof Error ? err.message : "Impossible de supprimer ce diagramme."
            );
        } finally {
            setBusyUuid(null);
        }
    };


    const filteredDiagrams = diagrams.filter((d) =>
        (d.title || "Sans titre").toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
        <div style={pageStyle}>
            <StudioHeader />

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
                        <DiagramSelectorCards onOpenDiagramClick={() => setIsOpenModalOpen(true)} />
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
                                {filteredDiagrams.map((item) => {
                                    const isMenuOpen = openMenuUuid === item.uuid;
                                    const isBusy = busyUuid === item.uuid;
                                    const isEditing = editingUuid === item.uuid;

                                    return (
                                        <div
                                            key={item.uuid}
                                            role="button"
                                            tabIndex={0}
                                            className={`digramCard ${isMenuOpen ? "menu-open" : ""}`}
                                            onClick={() => {
                                                if (!isEditing) navigate(`/mcd/${item.uuid}`);
                                            }}
                                            onKeyDown={(e) => {
                                                if (isEditing) return;
                                                if (e.key === "Enter" || e.key === " ") {
                                                    e.preventDefault();
                                                    navigate(`/mcd/${item.uuid}`);
                                                }
                                            }}
                                            style={{
                                                ...recentRowStyle,
                                                opacity: isBusy ? 0.6 : 1,
                                                zIndex: isMenuOpen ? 30 : 1,
                                            }}
                                        >
                                            <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0, flex: 1 }}>
                                                <div style={miniIconBoxStyle}>
                                                    <i
                                                        className={
                                                            item.type?.icon
                                                                ? item.type.icon.startsWith("ti ")
                                                                    ? item.type.icon
                                                                    : `ti ${item.type.icon}`
                                                                : "ti ti-schema"
                                                        }
                                                        style={{ fontSize: 16, color: "#60a5fa" }}
                                                    />
                                                </div>

                                                <div style={{ minWidth: 0, flex: 1, textAlign: "left", paddingRight: 84 }}>
                                                    {isEditing ? (
                                                        <input
                                                            ref={renameInputRef}
                                                            type="text"
                                                            value={editingTitle}
                                                            onChange={(e) => setEditingTitle(e.target.value)}
                                                            onClick={(e) => e.stopPropagation()}
                                                            onBlur={() => commitRename(item)}
                                                            onKeyDown={(e) => {
                                                                e.stopPropagation();
                                                                if (e.key === "Enter") {
                                                                    e.preventDefault();
                                                                    commitRename(item);
                                                                } else if (e.key === "Escape") {
                                                                    e.preventDefault();
                                                                    cancelRename();
                                                                }
                                                            }}
                                                            style={inlineRenameInputStyle}
                                                        />
                                                    ) : (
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
                                                    )}
                                                </div>
                                            </div>

                                            {!isEditing && (
                                                <>
                                                    <div className="TypeD" style={{ alignItems: "center", gap: 8, flexShrink: 0 }}>
                                                        <span style={typeBadgeStyle}>{item.type?.code || ""}</span>
                                                        <i className="ti ti-chevron-right" style={{ fontSize: 16, color: "#71717a" }} />
                                                    </div>

                                                    <div
                                                        ref={isMenuOpen ? menuContainerRef : null}
                                                        className="moreBtn"
                                                        onClick={(e) => e.stopPropagation()}
                                                        onKeyDown={(e) => e.stopPropagation()}
                                                        style={{ alignItems: "center", flexShrink: 0 }}
                                                    >
                                                        <button
                                                            type="button"
                                                            aria-label="Actions du diagramme"
                                                            aria-expanded={isMenuOpen}
                                                            onClick={() =>
                                                                setOpenMenuUuid((prev) =>
                                                                    prev === item.uuid ? null : item.uuid
                                                                )
                                                            }
                                                            style={moreIconBtnStyle}
                                                        >
                                                            <i className="ti ti-dots" style={{ fontSize: 16, color: "#d4d4d8" }} />
                                                        </button>

                                                        {isMenuOpen && (
                                                            <div role="menu" style={dropdownMenuStyle}>
                                                                <button
                                                                    type="button"
                                                                    role="menuitem"
                                                                    style={dropdownItemStyle}
                                                                    className="dropdownItem"
                                                                    onClick={() => startRename(item)}
                                                                >
                                                                    <i className="ti ti-pencil" style={{ fontSize: 15, color: "#a1a1aa" }} />
                                                                    <span>Renommer</span>
                                                                </button>

                                                                <button
                                                                    type="button"
                                                                    role="menuitem"
                                                                    className="dropdownItem"
                                                                    style={dropdownItemStyle}
                                                                    onClick={() => handleDuplicate(item)}
                                                                >
                                                                    <i className="ti ti-copy" style={{ fontSize: 15, color: "#a1a1aa" }} />
                                                                    <span>Dupliquer</span>
                                                                </button>

                                                                {item.is_owner !== false && (
                                                                    <>
                                                                        <div style={dropdownDividerStyle} />
                                                                        <button
                                                                            type="button"
                                                                            role="menuitem"
                                                                            className="dropdownItem"
                                                                            style={{ ...dropdownItemStyle, color: "#f87171" }}
                                                                            onClick={() => handleDelete(item)}
                                                                        >
                                                                            <i className="ti ti-trash" style={{ fontSize: 15 }} />
                                                                            <span>Supprimer</span>
                                                                        </button>
                                                                    </>
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>
                                                </>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </aside>
                </div>
            </main>
            <OpenDiagramModal
                isOpen={isOpenModalOpen}
                currentUuid={null}
                onClose={() => setIsOpenModalOpen(false)}
                onSelectDiagram={handleSelectFromModal}
                onDiagramDeleted={(deletedUuid) =>
                    setDiagrams((prev) => prev.filter((d) => d.uuid !== deletedUuid))
                }
            />
        </div>
    );
}

const moreIconBtnStyle: CSSProperties = {
    width: 30,
    height: 30,
    borderRadius: 7,
    border: "1px solid #27272a",
    background: "#202024",
    display: "grid",
    placeItems: "center",
    cursor: "pointer",
};

const dropdownMenuStyle: CSSProperties = {
    position: "absolute",
    top: "calc(100% + 6px)",
    right: 0,
    minWidth: 168,
    padding: 5,
    borderRadius: 10,
    background: "#18181b",
    border: "1px solid #27272a",
    boxShadow: "0 12px 28px rgba(0, 0, 0, 0.55)",
    display: "flex",
    flexDirection: "column",
    gap: 2,
    zIndex: 50,
};

const dropdownItemStyle: CSSProperties = {
    display: "flex",
    alignItems: "center",
    gap: 9,
    width: "100%",
    padding: "8px 10px",
    borderRadius: 7,
    border: "none",
    color: "#e4e4e7",
    fontSize: 13,
    fontWeight: 500,
    textAlign: "left",
    cursor: "pointer",
};

const dropdownDividerStyle: CSSProperties = {
    height: 1,
    background: "#27272a",
    margin: "4px 6px",
};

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

const inlineRenameInputStyle: CSSProperties = {
    width: "100%",
    fontSize: 14,
    fontWeight: 600,
    color: "#fafafa",
    background: "#09090b",
    border: "1px solid #3b82f6",
    borderRadius: 6,
    padding: "3px 8px",
    outline: "none",
    boxShadow: "0 0 0 2px rgba(59, 130, 246, 0.2)",
};