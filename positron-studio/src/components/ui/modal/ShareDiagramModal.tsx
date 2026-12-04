import { useState, type CSSProperties } from "react";
import type { CollaboratorMember } from "../../diagram-engine/useCollaborativeDiagram";

interface ShareDiagramModalProps {
    isOpen: boolean;
    diagramUuid: string | null;
    isPublic: boolean;
    isSaving: boolean;
    members: CollaboratorMember[];
    onClose: () => void;
    onTogglePublic: (nextPublic: boolean) => Promise<void> | void;
}

export function ShareDiagramModal({
                                      isOpen,
                                      diagramUuid,
                                      isPublic,
                                      isSaving,
                                      members,
                                      onClose,
                                      onTogglePublic,
                                  }: ShareDiagramModalProps) {
    const [copiedLink, setCopiedLink] = useState(false);

    if (!isOpen) return null;

    const shareUrl = diagramUuid
        ? `${window.location.origin}${window.location.pathname}?diagram=${diagramUuid}`
        : "";

    const handleCopyLink = async () => {
        if (!shareUrl) return;
        await navigator.clipboard.writeText(shareUrl);
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2000);
    };

    return (
        <div style={overlayStyle} onClick={onClose}>
            <div style={modalStyle} onClick={(e) => e.stopPropagation()}>
                {/* En-tête */}
                <div style={headerStyle}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <i className="ti ti-users-group" style={{ fontSize: 18, color: "#3b82f6" }} />
                        <strong style={{ fontSize: 15 }}>Partager & Collaborer</strong>
                    </div>
                    <button type="button" onClick={onClose} style={closeBtnStyle}>
                        <i className="ti ti-x" />
                    </button>
                </div>

                <div style={{ padding: 16, display: "flex", flexDirection: "column", gap: 16 }}>
                    {/* Activation du partage */}
                    <div style={boxStyle}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
                            <div>
                                <div style={{ fontSize: 13.5, fontWeight: 600 }}>
                                    Accès collaboratif par lien
                                </div>
                                <div style={{ fontSize: 12, color: "#a1a1aa", marginTop: 2 }}>
                                    {isPublic
                                        ? "Toute personne connectée avec ce lien peut voir et modifier ce diagramme en direct."
                                        : "Seul vous pouvez accéder à ce diagramme pour le moment."}
                                </div>
                            </div>

                            <button
                                type="button"
                                disabled={isSaving}
                                onClick={() => onTogglePublic(!isPublic)}
                                style={{
                                    padding: "7px 14px",
                                    borderRadius: 8,
                                    border: "none",
                                    background: isPublic ? "#16a34a" : "#2563eb",
                                    color: "#fff",
                                    fontSize: 12.5,
                                    fontWeight: 600,
                                    cursor: isSaving ? "wait" : "pointer",
                                    flexShrink: 0,
                                }}
                            >
                                {isSaving
                                    ? "Enregistrement..."
                                    : isPublic
                                        ? "Activé (Public)"
                                        : "Activer le partage"}
                            </button>
                        </div>

                        {/* Lien à copier */}
                        {isPublic && shareUrl && (
                            <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                                <input
                                    type="text"
                                    readOnly
                                    value={shareUrl}
                                    onClick={(e) => e.currentTarget.select()}
                                    style={urlInputStyle}
                                />
                                <button
                                    type="button"
                                    onClick={handleCopyLink}
                                    style={{
                                        padding: "0 14px",
                                        borderRadius: 8,
                                        border: "none",
                                        background: copiedLink ? "#16a34a" : "#27272a",
                                        color: "#fff",
                                        fontSize: 12.5,
                                        fontWeight: 600,
                                        cursor: "pointer",
                                        whiteSpace: "nowrap",
                                    }}
                                >
                                    {copiedLink ? "Lien copié !" : "Copier le lien"}
                                </button>
                            </div>
                        )}
                    </div>

                    {/* Liste des collaborateurs présents dans la room Reverb */}
                    <div>
                        <div style={{ fontSize: 11.5, fontWeight: 700, textTransform: "uppercase", color: "#a1a1aa", marginBottom: 8 }}>
                            Connectés en ce moment ({members.length})
                        </div>

                        {members.length === 0 ? (
                            <div style={{ fontSize: 12.5, color: "#71717a" }}>
                                {diagramUuid
                                    ? "En attente de connexion au canal temps réel..."
                                    : "Activez le partage ou enregistrez le diagramme pour démarrer la session."}
                            </div>
                        ) : (
                            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                                {members.map((m) => (
                                    <div key={m.id} style={memberRowStyle}>
                                        <span style={{ ...avatarStyle, background: m.color || "#3b82f6" }}>
                                            {m.name.slice(0, 2).toUpperCase()}
                                        </span>
                                        <span style={{ fontSize: 13, fontWeight: 500 }}>{m.name}</span>
                                        <span style={onlineDotStyle} title="En ligne" />
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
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
    width: "min(500px, 92vw)",
    background: "#18181b",
    border: "1px solid #27272a",
    borderRadius: 12,
    color: "#fff",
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
};

const boxStyle: CSSProperties = {
    padding: 12,
    borderRadius: 10,
    background: "#09090b",
    border: "1px solid #27272a",
};

const urlInputStyle: CSSProperties = {
    flex: 1,
    padding: "8px 10px",
    borderRadius: 8,
    border: "1px solid #3f3f46",
    background: "#18181b",
    color: "#d4d4d8",
    fontSize: 12,
    fontFamily: "monospace",
};

const memberRowStyle: CSSProperties = {
    display: "flex",
    alignItems: "center",
    gap: 10,
    padding: "6px 10px",
    borderRadius: 8,
    background: "#09090b",
    border: "1px solid #27272a",
};

const avatarStyle: CSSProperties = {
    width: 26,
    height: 26,
    borderRadius: "50%",
    display: "grid",
    placeItems: "center",
    fontSize: 11,
    fontWeight: 700,
    color: "#fff",
};

const onlineDotStyle: CSSProperties = {
    width: 8,
    height: 8,
    borderRadius: "50%",
    background: "#22c55e",
    marginLeft: "auto",
};