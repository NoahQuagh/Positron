import { useState, useRef, useEffect, type CSSProperties } from "react";

export type MenuBarEntry =
    | {
    type?: "item";
    id: string;
    label: string;
    icon?: string;
    shortcut?: string;
    disabled?: boolean;
    danger?: boolean;
    checked?: boolean;
    onClick: () => void;
}
    | {
    type: "separator";
};

export interface MenuBarCategory {
    id: string;
    label: string;
    items: MenuBarEntry[];
}

interface MenuBarProps {
    menus: MenuBarCategory[];
}

export function MenuBar({ menus }: MenuBarProps) {
    const [openMenuId, setOpenMenuId] = useState<string | null>(null);
    const [hoveredItemId, setHoveredItemId] = useState<string | null>(null);
    const navRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!openMenuId) return;

        const handlePointerDown = (e: MouseEvent) => {
            if (navRef.current && !navRef.current.contains(e.target as Node)) {
                setOpenMenuId(null);
            }
        };

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                setOpenMenuId(null);
            }
        };

        window.addEventListener("mousedown", handlePointerDown);
        window.addEventListener("keydown", handleKeyDown);
        return () => {
            window.removeEventListener("mousedown", handlePointerDown);
            window.removeEventListener("keydown", handleKeyDown);
        };
    }, [openMenuId]);

    return (
        <div
            ref={navRef}
            style={{
                display: "flex",
                alignItems: "center",
                gap: 2,
                position: "relative",
                userSelect: "none",
            }}
        >
            {menus.map((menu) => {
                const isOpen = openMenuId === menu.id;

                return (
                    <div key={menu.id} style={{ position: "relative" }}>
                        <button
                            type="button"
                            className="btn-menu"
                            onClick={() => setOpenMenuId(isOpen ? null : menu.id)}
                            onMouseEnter={() => {
                                if (openMenuId && openMenuId !== menu.id) {
                                    setOpenMenuId(menu.id);
                                }
                            }}
                            style={
                                isOpen
                                    ? {
                                        background: "#27272a",
                                        color: "#ffffff",
                                    }
                                    : undefined
                            }
                        >
                            {menu.label}
                        </button>

                        {isOpen && (
                            <div role="menu" style={dropdownStyle}>
                                {menu.items.map((entry, index) => {
                                    if (entry.type === "separator") {
                                        return <div key={`sep_${index}`} style={separatorStyle} />;
                                    }

                                    const isHovered = hoveredItemId === entry.id && !entry.disabled;

                                    return (
                                        <button
                                            key={entry.id}
                                            type="button"
                                            role="menuitem"
                                            disabled={entry.disabled}
                                            onMouseEnter={() => setHoveredItemId(entry.id)}
                                            onMouseLeave={() => setHoveredItemId(null)}
                                            onClick={() => {
                                                if (entry.disabled) return;
                                                setOpenMenuId(null);
                                                entry.onClick();
                                            }}
                                            style={{
                                                ...menuItemStyle,
                                                background: isHovered
                                                    ? entry.danger
                                                        ? "rgba(239, 68, 68, 0.16)"
                                                        : "#27272a"
                                                    : "transparent",
                                                color: entry.disabled
                                                    ? "#52525b"
                                                    : entry.danger
                                                        ? "#f87171"
                                                        : "#e4e4e7",
                                                cursor: entry.disabled ? "not-allowed" : "pointer",
                                            }}
                                        >
                                            {/* Zone icône / coche */}
                                            <span style={iconSlotStyle}>
                                                {entry.checked ? (
                                                    <i className="ti ti-check" style={{ color: "#38bdf8", fontSize: 14 }} />
                                                ) : entry.icon ? (
                                                    <i className={entry.icon} style={{ fontSize: 14, opacity: 0.85 }} />
                                                ) : null}
                                            </span>

                                            {/* Libellé */}
                                            <span style={{ flex: 1, textAlign: "left" }}>{entry.label}</span>

                                            {/* Raccourci clavier éventuel */}
                                            {entry.shortcut && (
                                                <span style={shortcutStyle}>{entry.shortcut}</span>
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                );
            })}
        </div>
    );
}

const dropdownStyle: CSSProperties = {
    position: "absolute",
    top: "calc(100% + 4px)",
    left: 0,
    minWidth: 220,
    padding: 5,
    borderRadius: 8,
    background: "#18181b",
    border: "1px solid #27272a",
    boxShadow: "0 12px 28px rgba(0, 0, 0, 0.55)",
    display: "flex",
    flexDirection: "column",
    gap: 2,
    zIndex: 1000,
};

const menuItemStyle: CSSProperties = {
    width: "100%",
    display: "flex",
    alignItems: "center",
    gap: 8,
    padding: "6px 8px",
    border: "none",
    borderRadius: 5,
    fontSize: 12.5,
    fontWeight: 500,
    transition: "background 0.1s ease",
};

const iconSlotStyle: CSSProperties = {
    width: 16,
    height: 16,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
};

const shortcutStyle: CSSProperties = {
    fontSize: 11,
    color: "#71717a",
    fontFamily: "monospace",
    marginLeft: 16,
};

const separatorStyle: CSSProperties = {
    height: 1,
    background: "#27272a",
    margin: "4px 6px",
};