import type { CollaboratorMember } from "../../../components/diagram-engine/useCollaborativeDiagram";
import { CustomAvatar } from "../../../components/ui/CustomAvatar";

interface CollabHeaderSlotProps {
    members: CollaboratorMember[];
    isPublic: boolean;
    onOpenShare: () => void;
}

export function CollabHeaderSlot({ members, onOpenShare }: CollabHeaderSlotProps) {
    const positronBaseUrl = (import.meta.env.VITE_POSITRON_URL ?? window.location.origin).replace(/\/$/, "");

    return (
        <div style={{ display: "flex", alignItems: "center", gap: 6, marginLeft: 4 }}>
            {members.length > 0 && (
                <div style={{ display: "flex", alignItems: "center", paddingLeft: 4 }}>
                    {members.slice(0, 4).map((m, idx) => {
                        const isFullUrl = Boolean(
                            m.avatarFileName &&
                            (m.avatarFileName.startsWith("http") || m.avatarFileName.startsWith("/"))
                        );

                        return (
                            <div
                                key={m.id}
                                style={{
                                    marginLeft: idx === 0 ? 0 : -6,
                                    borderRadius: "9999px",
                                    border: "2px solid #18181b",
                                }}
                            >
                                <CustomAvatar
                                    size="xs"
                                    src={m.avatarFileName}
                                    path={
                                        !m.avatarFileName
                                            ? ""
                                            : isFullUrl
                                                ? ""
                                                : `${positronBaseUrl}/assets/uploads/avatars/`
                                    }
                                    name={m.name}
                                />
                            </div>
                        );
                    })}
                </div>
            )}

            <button
                type="button"
                onClick={onOpenShare}
                style={{
                    padding: "5px 10px",
                    borderRadius: 6,
                    border: "none",
                    background: "#2563eb",
                    color: "#fff",
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 5,
                }}
            >
                <i className="ti ti-user-plus" />
                <span>Partager</span>
            </button>
        </div>
    );
}