import type { CSSProperties } from "react";
import type { CollaboratorMember } from "@/components/diagram-engine/useCollaborativeDiagram";
import { CustomAvatar } from "@/components/ui/CustomAvatar.tsx";
import { useAuth } from "@/context/AuthContext.tsx";

interface CollabHeaderSlotProps {
    members: CollaboratorMember[];
    isPublic: boolean;
    onOpenShare: () => void;
}

export function CollabHeaderSlot({ members, onOpenShare }: CollabHeaderSlotProps) {
    const { logout } = useAuth();
    const cdnBaseUrl = (import.meta.env.VITE_CDN_URL ?? "/cdn").replace(/\/$/, "");

    return (
        <div
            style={{
                position: "fixed",
                top: 11,
                right: 0,
                padding: "0 18px",
                background: "transparent",
                display: "flex",
                justifyContent: "flex-end",
                gap: 10,
                zIndex: 40,
            }}
        >
            {members.length > 0 && (
                <div style={{ display: "flex", alignItems: "flex-start", paddingLeft: 4 }}>
                    {members.slice(0, 4).map((m, idx) => {
                        const isFullUrl = Boolean(
                            m.avatarFileName &&
                            (m.avatarFileName.startsWith("http") || m.avatarFileName.startsWith("/"))
                        );

                        return (
                            <div
                                key={m.id}
                                title={m.name}
                                style={{
                                    marginLeft: idx === 0 ? 0 : -8,
                                    borderRadius: "9999px",
                                    border: "2px solid #121215",
                                }}
                            >
                                <CustomAvatar
                                    size="lg"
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
                            </div>
                        );
                    })}
                </div>
            )}

            <button
                type="button"
                onClick={onOpenShare}
                style={{
                    height: 34,
                    padding: "0 14px",
                    borderRadius: 999,
                    border: "none",
                    background: "#2563eb",
                    color: "#fff",
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                    whiteSpace: "nowrap",
                    alignSelf:"center"
                }}
            >
                <i className="ti ti-user-plus" />
                <span>Partager</span>
            </button>

            <button
                type="button"
                onClick={() => logout()}
                style={logoutBtnStyle}
                title="Se déconnecter"
            >
                <i className="ti ti-logout" style={{ fontSize: 15 }} />
            </button>
        </div>
    );
}

const logoutBtnStyle: CSSProperties = {
    width: 34,
    height: 34,
    alignSelf:"center",
    borderRadius: 8,
    border: "1px solid #27272a",
    background: "#18181b",
    color: "#a1a1aa",
    display: "grid",
    placeItems: "center",
    cursor: "pointer",
    flexShrink: 0,
};