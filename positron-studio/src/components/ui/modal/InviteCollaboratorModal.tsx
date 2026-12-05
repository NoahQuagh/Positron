import { useState, useEffect, type FormEvent } from "react";
import { apiFetch } from "../../../api/client";
import { CustomAvatar } from "../../ui/CustomAvatar.tsx";

export interface InvitedCollaborator {
    id: string | number;
    firstName: string;
    lastName: string;
    email: string;
    avatarFileName?: string | null;
    role: "editor" | "viewer";
}

interface InviteCollaboratorModalProps {
    diagramUuid: string | null;
    isOpen: boolean;
    onClose: () => void;
}

export function InviteCollaboratorModal({ diagramUuid, isOpen, onClose }: InviteCollaboratorModalProps) {
    const [email, setEmail] = useState("");
    const [collaborators, setCollaborators] = useState<InvitedCollaborator[]>([]);
    const [isOwner, setIsOwner] = useState(false);
    const [loading, setLoading] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState("");
    const [copied, setCopied] = useState(false);

    const positronBaseUrl = (import.meta.env.VITE_POSITRON_URL ?? window.location.origin).replace(/\/$/, "");
    const shareLink = diagramUuid ? `${window.location.origin}/mcd/${diagramUuid}` : "";

    useEffect(() => {
        if (!isOpen || !diagramUuid) return;
        setLoading(true);
        setError("");

        apiFetch(`/diagrams/${diagramUuid}/collaborators`)
            .then((res) => {
                if (res.success && res.data) {
                    setCollaborators(res.data.collaborators ?? []);
                    setIsOwner(Boolean(res.data.isOwner));
                } else {
                    setError(res.message || "Impossible de charger les collaborateurs.");
                }
            })
            .catch((err) => setError(err?.message || "Erreur réseau."))
            .finally(() => setLoading(false));
    }, [isOpen, diagramUuid]);

    if (!isOpen) return null;

    const handleInvite = async (e: FormEvent) => {
        e.preventDefault();
        if (!diagramUuid || !email.trim()) return;

        setSubmitting(true);
        setError("");

        try {
            const res = await apiFetch(`/diagrams/${diagramUuid}/collaborators`, {
                method: "POST",
                body: JSON.stringify({ email: email.trim(), role: "editor" }),
            });

            if (res.success && res.data) {
                const added = res.data as InvitedCollaborator;
                setCollaborators((prev) => [...prev.filter((c) => String(c.id) !== String(added.id)), added]);
                setEmail("");
            } else {
                setError(res.message || "Impossible d'inviter cet utilisateur.");
            }
        } catch (err: any) {
            setError(err?.message || "Utilisateur introuvable.");
        } finally {
            setSubmitting(false);
        }
    };

    const handleRemove = async (userId: string | number) => {
        if (!diagramUuid) return;
        try {
            const res = await apiFetch(`/diagrams/${diagramUuid}/collaborators/${userId}`, {
                method: "DELETE",
            });
            if (res.success) {
                setCollaborators((prev) => prev.filter((c) => String(c.id) !== String(userId)));
            }
        } catch (err: any) {
            setError(err?.message || "Erreur lors de la suppression.");
        }
    };

    const handleCopyLink = () => {
        if (!shareLink) return;
        navigator.clipboard.writeText(shareLink);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    return (
        <div
            onClick={onClose}
            style={{
                position: "fixed",
                inset: 0,
                background: "rgba(0,0,0,0.65)",
                display: "grid",
                placeItems: "center",
                zIndex: 1000,
            }}
        >
            <div
                onClick={(e) => e.stopPropagation()}
                style={{
                    width: 440,
                    maxWidth: "92vw",
                    background: "#18181b",
                    border: "1px solid #27272a",
                    borderRadius: 12,
                    padding: 20,
                    color: "#fff",
                    display: "flex",
                    flexDirection: "column",
                    gap: 16,
                }}
            >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <h3 style={{ margin: 0, fontSize: 16 }}>Partager le diagramme</h3>
                    <button
                        type="button"
                        onClick={onClose}
                        style={{ background: "none", border: "none", color: "#a1a1aa", cursor: "pointer", fontSize: 18 }}
                    >
                        ×
                    </button>
                </div>

                {!diagramUuid ? (
                    <div style={{ fontSize: 13, color: "#fbbf24", background: "#27272a", padding: 12, borderRadius: 8 }}>
                        Enregistrez d'abord le diagramme pour pouvoir inviter des collaborateurs.
                    </div>
                ) : (
                    <>
                        {isOwner && (
                            <form onSubmit={handleInvite} style={{ display: "flex", gap: 8 }}>
                                <input
                                    type="email"
                                    placeholder="E-mail du collaborateur Positron..."
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    required
                                    style={{
                                        flex: 1,
                                        padding: "8px 12px",
                                        borderRadius: 8,
                                        border: "1px solid #3f3f46",
                                        background: "#09090b",
                                        color: "#fff",
                                        fontSize: 13,
                                    }}
                                />
                                <button
                                    type="submit"
                                    disabled={submitting}
                                    style={{
                                        padding: "8px 14px",
                                        borderRadius: 8,
                                        border: "none",
                                        background: "#2563eb",
                                        color: "#fff",
                                        fontWeight: 600,
                                        fontSize: 13,
                                        cursor: "pointer",
                                    }}
                                >
                                    {submitting ? "..." : "Inviter"}
                                </button>
                            </form>
                        )}

                        {error && <div style={{ color: "#f87171", fontSize: 12 }}>{error}</div>}

                        <div style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: 220, overflowY: "auto" }}>
                            <div style={{ fontSize: 12, color: "#a1a1aa", fontWeight: 600 }}>
                                Personnes invitées ({collaborators.length})
                            </div>

                            {loading ? (
                                <div style={{ fontSize: 13, color: "#71717a" }}>Chargement...</div>
                            ) : collaborators.length === 0 ? (
                                <div style={{ fontSize: 13, color: "#71717a" }}>
                                    Aucun collaborateur invité pour le moment.
                                </div>
                            ) : (
                                collaborators.map((c) => {
                                    const fullName = `${c.firstName ?? ""} ${c.lastName ?? ""}`.trim() || c.email;
                                    return (
                                        <div
                                            key={c.id}
                                            style={{
                                                display: "flex",
                                                alignItems: "center",
                                                justifyContent: "space-between",
                                                padding: "6px 8px",
                                                borderRadius: 8,
                                                background: "#09090b",
                                            }}
                                        >
                                            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                                                <CustomAvatar
                                                    size="sm"
                                                    src={c.avatarFileName}
                                                    path={c.avatarFileName ? `${positronBaseUrl}/assets/uploads/avatars/` : ""}
                                                    name={fullName}
                                                />
                                                <div>
                                                    <div style={{ fontSize: 13, fontWeight: 600 }}>{fullName}</div>
                                                    <div style={{ fontSize: 11, color: "#a1a1aa" }}>{c.email}</div>
                                                </div>
                                            </div>

                                            {isOwner && (
                                                <button
                                                    type="button"
                                                    onClick={() => handleRemove(c.id)}
                                                    style={{
                                                        background: "transparent",
                                                        border: "1px solid #3f3f46",
                                                        color: "#f87171",
                                                        borderRadius: 6,
                                                        padding: "4px 8px",
                                                        fontSize: 11,
                                                        cursor: "pointer",
                                                    }}
                                                >
                                                    Retirer
                                                </button>
                                            )}
                                        </div>
                                    );
                                })
                            )}
                        </div>

                        <div style={{ borderTop: "1px solid #27272a", paddingTop: 12, display: "flex", gap: 8 }}>
                            <input
                                type="text"
                                readOnly
                                value={shareLink}
                                style={{
                                    flex: 1,
                                    padding: "7px 10px",
                                    borderRadius: 8,
                                    border: "1px solid #27272a",
                                    background: "#09090b",
                                    color: "#a1a1aa",
                                    fontSize: 12,
                                }}
                            />
                            <button
                                type="button"
                                onClick={handleCopyLink}
                                style={{
                                    padding: "7px 12px",
                                    borderRadius: 8,
                                    border: "none",
                                    background: copied ? "#16a34a" : "#27272a",
                                    color: "#fff",
                                    fontSize: 12,
                                    fontWeight: 600,
                                    cursor: "pointer",
                                }}
                            >
                                {copied ? "Copié !" : "Copier le lien"}
                            </button>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}