import { useState, useEffect, type CSSProperties, type FormEvent } from "react";
import type { CollaboratorMember } from "../../diagram-engine/useCollaborativeDiagram";
import { apiFetch } from "@/api/client.ts";
import { CustomAvatar } from "../CustomAvatar";
import { studioToast } from "../ToastManager";

export interface InvitedCollaborator {
    id: number | string;
    firstName: string;
    lastName: string;
    email: string;
    avatarFileName?: string | null;
    roleId?: number;
    role?: string;
}

interface RoleOption {
    id: number;
    label: string;
}

interface ShareDiagramModalProps {
    isOpen: boolean;
    diagramUuid: string | null;
    members: CollaboratorMember[];
    onClose: () => void;
}

export function ShareDiagramModal({
                                      isOpen,
                                      diagramUuid,
                                      members,
                                      onClose,
                                  }: ShareDiagramModalProps) {
    const [email, setEmail] = useState("");
    const [selectedRoleId, setSelectedRoleId] = useState<number | "">("");
    const [roles, setRoles] = useState<RoleOption[]>([]);
    const [collaborators, setCollaborators] = useState<InvitedCollaborator[]>([]);
    const [isOwner, setIsOwner] = useState(true);
    const [loading, setLoading] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [copiedLink, setCopiedLink] = useState(false);

    const basePath = (import.meta.env.BASE_URL ?? "/").replace(/\/$/, "");
    const shareUrl = diagramUuid ? `${window.location.origin}${basePath}/mcd/${diagramUuid}` : "";
    const cdnBaseUrl = (import.meta.env.VITE_CDN_URL ?? "/cdn").replace(/\/$/, "");

    useEffect(() => {
        if (!isOpen || !diagramUuid) return;

        let cancelled = false;
        setLoading(true);
        setError(null);

        apiFetch(`/diagrams/${diagramUuid}/collaborators`)
            .then((res) => {
                if (cancelled) return;
                const payload = res?.data ?? res;
                if (payload && Array.isArray(payload.collaborators)) {
                    setCollaborators(payload.collaborators);
                    if (typeof payload.isOwner === "boolean") {
                        setIsOwner(payload.isOwner);
                    }
                    const availableRoles: RoleOption[] = payload.roles ?? [];
                    setRoles(availableRoles);
                    if (availableRoles.length > 0 && selectedRoleId === "") {
                        setSelectedRoleId(availableRoles[0].id);
                    }
                } else if (res?.message) {
                    setError(res.message);
                }
            })
            .catch((err) => {
                if (!cancelled) {
                    setError(err instanceof Error ? err.message : "Erreur lors du chargement.");
                }
            })
            .finally(() => {
                if (!cancelled) setLoading(false);
            });

        return () => {
            cancelled = true;
        };
    }, [isOpen, diagramUuid]);

    if (!isOpen) return null;

    const handleInvite = async (e: FormEvent) => {
        e.preventDefault();
        if (!diagramUuid || !email.trim() || submitting) return;

        setSubmitting(true);
        setError(null);

        try {
            const res = await apiFetch(`/diagrams/${diagramUuid}/collaborators`, {
                method: "POST",
                body: JSON.stringify({
                    email: email.trim(),
                    role_id: selectedRoleId !== "" ? Number(selectedRoleId) : undefined,
                }),
            });

            if (res.success && res.data) {
                const added = res.data as InvitedCollaborator;
                setCollaborators((prev) => [
                    ...prev.filter((c) => String(c.id) !== String(added.id)),
                    added,
                ]);
                setEmail("");
                studioToast.success("Collaborateur invité", `${added.email} a maintenant accès au diagramme.`);
            } else {
                const msg = res.message || "Impossible d'inviter cet utilisateur.";
                setError(msg);
                studioToast.error("Invitation échouée", msg);
            }
        } catch (err) {
            const msg = err instanceof Error ? err.message : "Utilisateur introuvable.";
            setError(msg);
            studioToast.error("Invitation échouée", msg);
        } finally {
            setSubmitting(false);
        }
    };

    const handleRemove = async (userId: number | string) => {
        if (!diagramUuid) return;
        setError(null);

        try {
            const res = await apiFetch(`/diagrams/${diagramUuid}/collaborators/${userId}`, {
                method: "DELETE",
            });
            if (res.success) {
                setCollaborators((prev) => prev.filter((c) => String(c.id) !== String(userId)));
                studioToast.info("Accès retiré", "Le collaborateur a été retiré du diagramme.");
            } else {
                const msg = res.message || "Impossible de retirer ce collaborateur.";
                setError(msg);
                studioToast.error("Action impossible", msg);
            }
        } catch (err) {
            const msg = err instanceof Error ? err.message : "Erreur lors de la suppression.";
            setError(msg);
            studioToast.error("Action impossible", msg);
        }
    };

    const handleCopyLink = async () => {
        if (!shareUrl) return;
        try {
            await navigator.clipboard.writeText(shareUrl);
            setCopiedLink(true);
            studioToast.success("Lien copié", "Le lien de partage a été copié dans le presse-papiers.");
            setTimeout(() => setCopiedLink(false), 2000);
        } catch {
            studioToast.error("Copie impossible", "L'accès au presse-papiers a été refusé par le navigateur.");
        }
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
                    {!diagramUuid ? (
                        <div style={boxStyle}>
                            <div style={{ fontSize: 13, color: "#fbbf24", fontWeight: 500 }}>
                                Enregistrez d'abord ce diagramme (Fichier → Enregistrer) avant d'inviter des collaborateurs.
                            </div>
                        </div>
                    ) : (
                        <>
                            {isOwner && (
                                <div style={boxStyle}>
                                    <div style={{ fontSize: 13.5, fontWeight: 600, marginBottom: 4 }}>
                                        Inviter un utilisateur Positron
                                    </div>
                                    <div style={{ fontSize: 12, color: "#a1a1aa", marginBottom: 10 }}>
                                        Seules les personnes invitées ci-dessous peuvent ouvrir le lien du diagramme.
                                    </div>

                                    <form onSubmit={handleInvite} style={{ display: "flex", gap: 8 }}>
                                        <input
                                            type="email"
                                            placeholder="adresse@email.fr"
                                            value={email}
                                            onChange={(e) => setEmail(e.target.value)}
                                            required
                                            style={textInputStyle}
                                        />

                                        {roles.length > 0 && (
                                            <select
                                                value={selectedRoleId}
                                                onChange={(e) => setSelectedRoleId(Number(e.target.value))}
                                                style={selectStyle}
                                            >
                                                {roles.map((r) => (
                                                    <option key={r.id} value={r.id}>
                                                        {r.label}
                                                    </option>
                                                ))}
                                            </select>
                                        )}

                                        <button
                                            type="submit"
                                            disabled={submitting}
                                            style={{
                                                padding: "8px 14px",
                                                borderRadius: 8,
                                                border: "none",
                                                background: "#2563eb",
                                                color: "#fff",
                                                fontSize: 12.5,
                                                fontWeight: 600,
                                                cursor: submitting ? "wait" : "pointer",
                                                flexShrink: 0,
                                            }}
                                        >
                                            {submitting ? "..." : "Inviter"}
                                        </button>
                                    </form>

                                    {error && (
                                        <div style={{ color: "#f87171", fontSize: 12, marginTop: 8 }}>
                                            {error}
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* Lien direct /mcd/:uuid */}
                            <div style={boxStyle}>
                                <div style={{ fontSize: 12, color: "#a1a1aa", marginBottom: 6 }}>
                                    Lien d'accès direct (réservé aux invités)
                                </div>
                                <div style={{ display: "flex", gap: 8 }}>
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
                            </div>

                            {/* Liste des personnes autorisées en base */}
                            <div>
                                <div style={sectionLabelStyle}>
                                    Personnes autorisées ({collaborators.length})
                                </div>

                                {loading ? (
                                    <div style={{ fontSize: 12.5, color: "#71717a" }}>Chargement...</div>
                                ) : collaborators.length === 0 ? (
                                    <div style={{ fontSize: 12.5, color: "#71717a" }}>
                                        Aucun collaborateur invité pour le moment.
                                    </div>
                                ) : (
                                    <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 160, overflowY: "auto" }}>
                                        {collaborators.map((c) => {
                                            const fullName = `${c.firstName ?? ""} ${c.lastName ?? ""}`.trim() || c.email;
                                            return (
                                                <div key={c.id} style={memberRowStyle}>
                                                    <CustomAvatar
                                                        size="xs"
                                                        src={c.avatarFileName}
                                                        path={c.avatarFileName ? `${cdnBaseUrl}/avatars/` : ""}
                                                        name={fullName}
                                                    />
                                                    <div style={{ minWidth: 0, flex: 1 }}>
                                                        <div style={{ fontSize: 13, fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                                            {fullName}
                                                        </div>
                                                        <div style={{ fontSize: 11, color: "#71717a" }}>{c.email}</div>
                                                    </div>

                                                    {c.role && <span style={roleBadgeStyle}>{c.role}</span>}

                                                    {isOwner && (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleRemove(c.id)}
                                                            style={removeBtnStyle}
                                                            title="Retirer l'accès"
                                                        >
                                                            <i className="ti ti-trash" />
                                                        </button>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        </>
                    )}

                    {/* Liste des collaborateurs présents en direct dans la room Reverb */}
                    <div>
                        <div style={sectionLabelStyle}>
                            Connectés en ce moment ({members.length})
                        </div>

                        {members.length === 0 ? (
                            <div style={{ fontSize: 12.5, color: "#71717a" }}>
                                En attente de connexion au canal temps réel...
                            </div>
                        ) : (
                            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                                {members.map((m) => {
                                    const isFullUrl = Boolean(
                                        m.avatarFileName &&
                                        (m.avatarFileName.startsWith("http") || m.avatarFileName.startsWith("/"))
                                    );
                                    return (
                                        <div key={m.id} style={memberRowStyle}>
                                            <CustomAvatar
                                                size="xs"
                                                src={m.avatarFileName}
                                                path={
                                                    !m.avatarFileName
                                                        ? ""
                                                        : isFullUrl
                                                            ? ""
                                                            : `${cdnBaseUrl}/avatars/`
                                                }
                                                name={m.name}
                                            />
                                            <span style={{ fontSize: 13, fontWeight: 500 }}>{m.name}</span>
                                            <span style={onlineDotStyle} title="En ligne" />
                                        </div>
                                    );
                                })}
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
    width: "min(520px, 92vw)",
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

const sectionLabelStyle: CSSProperties = {
    fontSize: 11.5,
    fontWeight: 700,
    textTransform: "uppercase",
    color: "#a1a1aa",
    marginBottom: 8,
};

const textInputStyle: CSSProperties = {
    flex: 1,
    padding: "8px 10px",
    borderRadius: 8,
    border: "1px solid #3f3f46",
    background: "#18181b",
    color: "#fff",
    fontSize: 12.5,
};

const selectStyle: CSSProperties = {
    padding: "8px 10px",
    borderRadius: 8,
    border: "1px solid #3f3f46",
    background: "#18181b",
    color: "#d4d4d8",
    fontSize: 12.5,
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

const roleBadgeStyle: CSSProperties = {
    fontSize: 11,
    padding: "2px 8px",
    borderRadius: 999,
    background: "#27272a",
    color: "#a1a1aa",
};

const removeBtnStyle: CSSProperties = {
    background: "transparent",
    border: "none",
    color: "#f87171",
    cursor: "pointer",
    padding: 4,
    fontSize: 14,
};

const onlineDotStyle: CSSProperties = {
    width: 8,
    height: 8,
    borderRadius: "50%",
    background: "#22c55e",
    marginLeft: "auto",
};