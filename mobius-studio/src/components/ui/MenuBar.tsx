import { useState, useRef, useEffect, type CSSProperties } from "react";

export type MenuBarSubItem =
    | {
    type?: "item";
    id: string;
    label: string;
    icon?: string;
    shortcut?: string;
    disabled?: boolean;
    danger?: boolean;
    checked?: boolean;
    onClick: (() => void) | null;
}
    | {
    type: "separator";
};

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
    onClick: (() => void) | null;
}
    | {
    type: "submenu";
    id: string;
    label: string;
    icon?: string;
    disabled?: boolean;
    subItems: MenuBarSubItem[];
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
    const [openSubmenuId, setOpenSubmenuId] = useState<string | null>(null);
    const [hoveredSubItemId, setHoveredSubItemId] = useState<string | null>(null);
    const navRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!openMenuId) {
            setOpenSubmenuId(null);
            return;
        }

        const handlePointerDown = (e: MouseEvent) => {
            if (navRef.current && !navRef.current.contains(e.target as Node)) {
                setOpenMenuId(null);
                setOpenSubmenuId(null);
            }
        };

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") {
                setOpenMenuId(null);
                setOpenSubmenuId(null);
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
                            onClick={() => {
                                setOpenMenuId(isOpen ? null : menu.id);
                                setOpenSubmenuId(null);
                            }}
                            onMouseEnter={() => {
                                if (openMenuId && openMenuId !== menu.id) {
                                    setOpenMenuId(menu.id);
                                    setOpenSubmenuId(null);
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

                                    // Cas d'un élément ouvrant un sous-menu latéral
                                    if (entry.type === "submenu") {
                                        const isSubOpen = openSubmenuId === entry.id && !entry.disabled;
                                        const isHovered = (hoveredItemId === entry.id || isSubOpen) && !entry.disabled;

                                        return (
                                            <div
                                                key={entry.id}
                                                style={{ position: "relative" }}
                                                onMouseEnter={() => {
                                                    setHoveredItemId(entry.id);
                                                    if (!entry.disabled) setOpenSubmenuId(entry.id);
                                                }}
                                                onMouseLeave={() => {
                                                    setHoveredItemId(null);
                                                }}
                                            >
                                                <button
                                                    type="button"
                                                    role="menuitem"
                                                    aria-haspopup="menu"
                                                    aria-expanded={isSubOpen}
                                                    disabled={entry.disabled}
                                                    onClick={() => {
                                                        if (entry.disabled) return;
                                                        setOpenSubmenuId(isSubOpen ? null : entry.id);
                                                    }}
                                                    style={{
                                                        ...menuItemStyle,
                                                        background: isHovered ? "#27272a" : "transparent",
                                                        color: entry.disabled ? "#52525b" : "#e4e4e7",
                                                        cursor: entry.disabled ? "not-allowed" : "pointer",
                                                    }}
                                                >
                                                    <span style={iconSlotStyle}>
                                                        {entry.icon ? (
                                                            <i className={entry.icon} style={{ fontSize: 20, opacity: 0.85 }} />
                                                        ) : null}
                                                    </span>

                                                    <span style={{ flex: 1, textAlign: "left", fontSize: 16 }}>
                                                        {entry.label}
                                                    </span>

                                                    <i
                                                        className="ti ti-chevron-right"
                                                        style={{ fontSize: 16, color: "#71717a", marginLeft: 12 }}
                                                    />
                                                </button>

                                                {isSubOpen && (
                                                    <div role="menu" style={subDropdownStyle}>
                                                        {entry.subItems.map((sub, subIdx) => {
                                                            if (sub.type === "separator") {
                                                                return <div key={`subsep_${subIdx}`} style={separatorStyle} />;
                                                            }

                                                            const isSubDisabled = Boolean(sub.disabled || !sub.onClick);
                                                            const isSubHovered = hoveredSubItemId === sub.id && !isSubDisabled;

                                                            return (
                                                                <button
                                                                    key={sub.id}
                                                                    type="button"
                                                                    role="menuitem"
                                                                    disabled={isSubDisabled}
                                                                    onMouseEnter={() => setHoveredSubItemId(sub.id)}
                                                                    onMouseLeave={() => setHoveredSubItemId(null)}
                                                                    onClick={() => {
                                                                        if (isSubDisabled || !sub.onClick) return;
                                                                        setOpenMenuId(null);
                                                                        setOpenSubmenuId(null);
                                                                        sub.onClick();
                                                                    }}
                                                                    style={{
                                                                        ...menuItemStyle,
                                                                        background: isSubHovered
                                                                            ? sub.danger
                                                                                ? "rgba(239, 68, 68, 0.16)"
                                                                                : "#27272a"
                                                                            : "transparent",
                                                                        color: isSubDisabled
                                                                            ? "#52525b"
                                                                            : sub.danger
                                                                                ? "#f87171"
                                                                                : "#e4e4e7",
                                                                        cursor: isSubDisabled ? "not-allowed" : "pointer",
                                                                    }}
                                                                >
                                                                    <span style={iconSlotStyle}>
                                                                        {sub.checked ? (
                                                                            <i className="ti ti-check" style={{ color: "#38bdf8", fontSize: 20 }} />
                                                                        ) : sub.icon ? (
                                                                            <i className={sub.icon} style={{ fontSize: 20, opacity: 0.85 }} />
                                                                        ) : null}
                                                                    </span>

                                                                    <span style={{ flex: 1, textAlign: "left", fontSize: 16 }}>
                                                                        {sub.label}
                                                                    </span>

                                                                    {sub.shortcut && (
                                                                        <span style={shortcutStyle}>{sub.shortcut}</span>
                                                                    )}
                                                                </button>
                                                            );
                                                        })}
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    }

                                    // Élément standard
                                    const isDisabled = Boolean(entry.disabled || !entry.onClick);
                                    const isHovered = hoveredItemId === entry.id && !isDisabled;

                                    return (
                                        <button
                                            key={entry.id}
                                            type="button"
                                            role="menuitem"
                                            disabled={isDisabled}
                                            onMouseEnter={() => {
                                                setHoveredItemId(entry.id);
                                                setOpenSubmenuId(null);
                                            }}
                                            onMouseLeave={() => setHoveredItemId(null)}
                                            onClick={() => {
                                                if (isDisabled || !entry.onClick) return;
                                                setOpenMenuId(null);
                                                setOpenSubmenuId(null);
                                                entry.onClick();
                                            }}
                                            style={{
                                                ...menuItemStyle,
                                                background: isHovered
                                                    ? entry.danger
                                                        ? "rgba(239, 68, 68, 0.16)"
                                                        : "#27272a"
                                                    : "transparent",
                                                color: isDisabled
                                                    ? "#52525b"
                                                    : entry.danger
                                                        ? "#f87171"
                                                        : "#e4e4e7",
                                                cursor: isDisabled ? "not-allowed" : "pointer",
                                            }}
                                        >
                                            <span style={iconSlotStyle}>
                                                {entry.checked ? (
                                                    <i className="ti ti-check" style={{ color: "#38bdf8", fontSize: 20 }} />
                                                ) : entry.icon ? (
                                                    <i className={entry.icon} style={{ fontSize: 20, opacity: 0.85 }} />
                                                ) : null}
                                            </span>

                                            <span style={{ flex: 1, textAlign: "left", fontSize: 16 }}>{entry.label}</span>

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
    minWidth: 300,
    padding: 5,
    borderRadius: 8,
    background: "#18181b",
    border: "1px solid #27272a",
    boxShadow: "0 12px 28px rgba(0, 0, 0, 0.55)",
    display: "flex",
    flexDirection: "column",
    gap: 6,
    zIndex: 1000,
};

const subDropdownStyle: CSSProperties = {
    position: "absolute",
    top: -5,
    left: "calc(100% + 4px)",
    minWidth: 280,
    padding: 5,
    borderRadius: 8,
    background: "#18181b",
    border: "1px solid #27272a",
    boxShadow: "0 12px 28px rgba(0, 0, 0, 0.55)",
    display: "flex",
    flexDirection: "column",
    gap: 6,
    zIndex: 1001,
};

const menuItemStyle: CSSProperties = {
    width: "100%",
    display: "flex",
    alignItems: "center",
    gap: 10,
    padding: "10px 8px",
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