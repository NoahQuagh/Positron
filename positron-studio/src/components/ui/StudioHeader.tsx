import type { CSSProperties } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { CustomAvatar } from "./CustomAvatar";

interface StudioHeaderProps {
    diagramTitle?: string | null;
    isUnsaved?: boolean;
    isSaving?: boolean;
    lastSavedAt?: Date | string | null;
    isAvatar?: boolean;
}

function formatSavedTime(value?: Date | string | null): string | null {
    if (!value) return null;

    let date: Date;
    if (value instanceof Date) {
        date = value;
    } else {
        const normalized =
            value.includes("T") || value.endsWith("Z") || /[+-]\d{2}:?\d{2}$/.test(value)
                ? value
                : `${value.replace(" ", "T")}Z`;
        date = new Date(normalized);
    }

    if (Number.isNaN(date.getTime())) return null;

    return date.toLocaleTimeString("fr-FR", {
        day:"2-digit",
        month:"long",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone, // ou "Europe/Paris"
    });
}

export function StudioHeader({
                                 diagramTitle,
                                 isUnsaved = false,
                                 isSaving = false,
                                 lastSavedAt = null,
                                 isAvatar = true,
                             }: StudioHeaderProps) {
    const { user, logout } = useAuth();
    const cdnBaseUrl = (import.meta.env.VITE_CDN_URL ?? "/cdn").replace(/\/$/, "");

    const formattedTime = formatSavedTime(lastSavedAt);

    const fullName = user
        ? `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim() || user.email
        : "";
    const avatarFile = user?.avatarFileName ?? "";

    return (
        <header style={topBarStyle}>
            <style>{`
                @keyframes studio-spin {
                    from { transform: rotate(0deg); }
                    to { transform: rotate(360deg); }
                }
            `}</style>

            <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
                <a href="/project/" style={backHubBtnStyle} title="Retour à Positron Project">
                    <i className="ti ti-layout-grid" style={{ fontSize: 16 }} />
                    <span>Apps</span>
                </a>

                <div style={{ width: 1, height: 20, background: "#27272a", flexShrink: 0 }} />

                <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                    <Link
                        to="/"
                        style={{
                            textDecoration: "none",
                            color: "inherit",
                            fontWeight: 600,
                            fontSize: 15,
                            letterSpacing: "-0.01em",
                            whiteSpace: "nowrap",
                        }}
                        title="Accueil Positron Studio"
                    >
                        Positron <span style={{ color: "#71717a", fontWeight: 500 }}>Studio</span>
                    </Link>

                    {diagramTitle && (
                        <>
                            <span style={{ color: "#3f3f46", fontSize: 15, userSelect: "none" }}>/</span>
                            <div style={diagramBadgeStyle} title={diagramTitle}>
                                <span style={diagramTitleTextStyle}>{diagramTitle}</span>
                            </div>

                            {/* Indicateur d'état d'enregistrement */}
                            {isSaving ? (
                                <span style={statusPillStyle("#a1a1aa")} title="Enregistrement en cours...">
                                    <i
                                        className="ti ti-refresh"
                                        style={{
                                            fontSize: 14,
                                            display: "inline-block",
                                            animation: "studio-spin 1s linear infinite",
                                        }}
                                    />
                                    <span>Enregistrement...</span>
                                </span>
                            ) : isUnsaved ? (
                                <span
                                    style={statusPillStyle("#fbbf24")}
                                    title="Ce diagramme contient des modifications non enregistrées"
                                >
                                    <span
                                        style={{
                                            width: 6,
                                            height: 6,
                                            borderRadius: "50%",
                                            background: "#f59e0b",
                                            flexShrink: 0,
                                        }}
                                    />
                                    <span>Non enregistré</span>
                                </span>
                            ) : (
                                <span
                                    style={statusPillStyle("#71717a")}
                                    title={
                                        formattedTime
                                            ? `Dernier enregistrement à ${formattedTime}`
                                            : "Toutes les modifications sont enregistrées"
                                    }
                                >
                                    <i className="ti ti-cloud-check" style={{ fontSize: 15, color: "#22c55e" }} />
                                    {formattedTime && <span>{formattedTime}</span>}
                                </span>
                            )}
                        </>
                    )}
                </div>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 12, flexShrink: 0 }}>
                {user && isAvatar && (
                    <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
                        <CustomAvatar
                            size="sm"
                            src={avatarFile}
                            path={
                                !avatarFile || avatarFile.startsWith("http") || avatarFile.startsWith("/")
                                    ? ""
                                    : `${cdnBaseUrl}/avatars/`
                            }
                            name={fullName}
                        />
                        <span style={{ fontSize: 15, color: "#d4d4d8", fontWeight: 500 }}>{fullName}</span>
                    </div>
                )}

                <button
                    type="button"
                    onClick={() => logout()}
                    style={logoutBtnStyle}
                    title="Se déconnecter"
                >
                    <i className="ti ti-logout" style={{ fontSize: 15 }} />
                </button>
            </div>
        </header>
    );
}

const topBarStyle: CSSProperties = {
    height: 52,
    padding: "0 18px",
    borderBottom: "1px solid #27272a",
    background: "#121215",
    color: "#f4f4f5",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    flexShrink: 0,
};

const backHubBtnStyle: CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
    padding: "5px 10px",
    borderRadius: 7,
    background: "#18181b",
    border: "1px solid #27272a",
    color: "#e4e4e7",
    fontSize: 13,
    fontWeight: 500,
    textDecoration: "none",
};

const diagramBadgeStyle: CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    gap: 6,
    padding: "3px 4px",
    borderRadius: 6,
    maxWidth: 260,
    minWidth: 0,
};

const diagramTitleTextStyle: CSSProperties = {
    fontSize: 13.5,
    fontWeight: 600,
    color: "#e4e4e7",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
};

const statusPillStyle = (color: string): CSSProperties => ({
    display: "inline-flex",
    alignItems: "center",
    gap: 5,
    fontSize: 12,
    fontWeight: 500,
    color,
    padding: "2px 8px",
    borderRadius: 999,
    background: "rgba(255, 255, 255, 0.03)",
    border: "1px solid #27272a",
    whiteSpace: "nowrap",
    flexShrink: 0,
});

const logoutBtnStyle: CSSProperties = {
    width: 32,
    height: 32,
    borderRadius: 7,
    border: "1px solid #27272a",
    background: "#18181b",
    color: "#a1a1aa",
    display: "grid",
    placeItems: "center",
    cursor: "pointer",
};