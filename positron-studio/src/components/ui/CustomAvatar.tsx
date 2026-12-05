import { useState, useEffect } from "react";

const AVATAR_GRADIENTS = [
    "bg-gradient-to-tr from-cyan-500 via-blue-500 to-indigo-500",
    "bg-gradient-to-tr from-indigo-500 via-purple-500 to-pink-500",
    "bg-gradient-to-tr from-amber-500 via-rose-500 to-red-500",
    "bg-gradient-to-tr from-emerald-400 via-green-500 to-teal-600",
    "bg-gradient-to-tr from-amber-400 via-orange-500 to-red-500",
    "bg-gradient-to-tr from-neutral-600 via-neutral-700 to-neutral-800",
] as const;

const SIZES = {
    xs: { className: "size-6 text-[10px]", px: 24 },
    sm: { className: "size-7 text-xs", px: 32 },
    md: { className: "size-9 text-xs", px: 36 },
    lg: { className: "size-20 text-sm", px: 80 },
} as const;

export type AvatarSize = keyof typeof SIZES;
export type AvatarMode = "imgOnly" | "card";

export interface CustomAvatarProps {
    size?: AvatarSize;
    className?: string;
    src?: string | null;
    path?: string;
    name?: string;
    mode?: AvatarMode;
    role?: string;
    showTooltip?: boolean;
}

/**
 * Renvoie un entier constant entre 0 et 5 basé sur une chaîne de caractères
 */
function getAvatarColorIndex(name?: string): number {
    if (!name || typeof name !== "string") return 0;

    let hash = 0;
    for (let i = 0; i < name.length; i++) {
        hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }

    return Math.abs(hash) % 6;
}

function getInitials(str?: string): string {
    if (!str) return "?";
    return str
        .trim()
        .split(/\s+/)
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2);
}

export function CustomAvatar({
                                 size = "md",
                                 className = "",
                                 src,
                                 path = "/assets/uploads/avatars/",
                                 name = "Utilisateur",
                                 mode = "imgOnly",
                                 role = "utilisateur",
                                 showTooltip = false,
                             }: CustomAvatarProps) {
    const [imageError, setImageError] = useState(false);
    const fullSrc = src ? `${path || ""}${src}` : "";

    useEffect(() => {
        setImageError(false);
    }, [fullSrc]);

    const colorIndex = getAvatarColorIndex(name);
    const gradientClass = AVATAR_GRADIENTS[colorIndex];
    const hasValidImage = Boolean(fullSrc) && !imageError;
    const sizeCfg = SIZES[size] || SIZES.md;

    return (
        <div
            className={`group relative inline-flex shrink-0 ${className} flex flex-row gap-2 ${
                mode === "card"
                    ? "bg-[var(--color-main-primary)] px-3 py-2 rounded-[var(--radiusBox-sm)] border border-[var(--color-main-quaternary)]"
                    : ""
            }`}
        >
            <div
                className={`relative rounded-full overflow-hidden flex items-center justify-center font-semibold select-none ${sizeCfg.className} ${
                    hasValidImage ? "" : gradientClass
                }`}
                style={{
                    width: sizeCfg.px,
                    height: sizeCfg.px,
                    borderRadius: "50%",
                    overflow: "hidden",
                }}
            >
                {hasValidImage ? (
                    <img
                        src={fullSrc}
                        alt={name || "Avatar"}
                        className="size-full object-cover rounded-full"
                        style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                        onError={() => setImageError(true)}
                    />
                ) : (
                    <span className="text-white font-normal fontFamDMSans drop-shadow-sm">
            {getInitials(name)}
        </span>
                )}
            </div>

            {showTooltip && (name || role) && (
                <div className="absolute top-full left-1/2 -translate-x-1/2 mt-2 z-50 opacity-0 group-hover:opacity-100 transition-all duration-200 pointer-events-none flex flex-col items-center">
                    <div className="w-2 h-2 bg-zinc-900 border-t border-l border-zinc-800 rotate-45 -mb-1" />

                    <div className="bg-zinc-900 border border-zinc-800 rounded-lg px-2.5 py-1.5 shadow-xl text-center whitespace-nowrap">
                        {name && <div className="text-xs font-semibold text-white">{name}</div>}
                        {role && <div className="text-[10px] text-zinc-400 font-medium">{role}</div>}
                    </div>
                </div>
            )}

            {mode === "card" && (
                <div className="flex items-center justify-center">
                    <span className="text-[var(--color-second-primary)] fontFamDMSans font-semibold text-base">
                        {name}
                    </span>
                </div>
            )}
        </div>
    );
}