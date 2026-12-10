import { useState, type CSSProperties } from "react";
import { useNavigate } from "react-router-dom";

interface DiagramCardOption {
    id: string;
    title: string;
    subtitle: string;
    icon: string;
    badgeLabel: string;
    tags: { label: string; color?: string; icon?: string }[];
    accentGlow: string;
    route: string;
}

const DIAGRAM_CARDS: DiagramCardOption[] = [
    {
        id: "mcd",
        title: "Modèle Conceptuel",
        subtitle: "Créez vos entités, associations et générez votre MLD",
        icon: "ti ti-database",
        badgeLabel: "FORMATS GÉNÉRÉS",
        tags: [
            { label: "MLD", color: "#9f9f9f" },
            { label: "SQL", color: "#9f9f9f" },
        ],
        accentGlow: "rgba(59, 130, 246, 0.08)",
        route: "/mcd",
    },
    {
        id: "uml",
        title: "Diagramme de classes UML",
        subtitle: "Modélisez vos classes, attributs, méthodes et héritages",
        icon: "ti ti-hierarchy-2",
        badgeLabel: "FORMATS GÉNÉRÉS",
        tags: [
            { label: "JAVA", color: "#9f9f9f" },
        ],
        accentGlow: "rgba(139, 92, 246, 0.08)",
        route: "/uml",
    },
    {
        id: "empty",
        title: "Ouvrir un diagramme",
        subtitle: "Parcourez vos diagrammes existants ou partagés",
        icon: "ti ti-folder-open",
        badgeLabel: "",
        tags: [
        ],
        accentGlow: "rgba(161, 161, 170, 0.07)",
        route: "/",
    },
];

interface DiagramSelectorCardsProps {
    onOpenDiagramClick?: () => void;
}

export function DiagramSelectorCards({ onOpenDiagramClick }: DiagramSelectorCardsProps) {
    const navigate = useNavigate();
    const [hoveredId, setHoveredId] = useState<string | null>(null);

    const handleCardClick = (card: DiagramCardOption) => {
        if (card.id === "empty" && onOpenDiagramClick) {
            onOpenDiagramClick();
            return;
        }
        navigate(card.route);
    };

    return (
        <div
            style={{
                display: "grid",
                gridAutoRows: "repeat(auto-fit, minmax(300px, 1fr))",
                gap: 20,
                width: "100%",
                maxWidth: 510,
            }}
        >
            {DIAGRAM_CARDS.map((card) => {
                const isHovered = hoveredId === card.id;

                return (
                    <button
                        key={card.id}
                        type="button"
                        onClick={() => handleCardClick(card)}
                        onMouseEnter={() => setHoveredId(card.id)}
                        onMouseLeave={() => setHoveredId(null)}
                        style={{
                            position: "relative",
                            overflow: "hidden",
                            minHeight: 175,
                            padding: 22,
                            borderRadius: 16,
                            border: `1px solid ${isHovered ? "#3f3f46" : "#27272a"}`,
                            background: isHovered
                                ? `linear-gradient(145deg, #1c1c21 0%, #141417 100%)`
                                : "#18181b",
                            color: "#fafafa",
                            cursor: "pointer",
                            display: "flex",
                            flexDirection: "column",
                            justifyContent: "space-between",
                            textAlign: "left",
                            transition: "transform 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease",
                            transform: isHovered ? "translateY(-2px)" : "translateY(0)",
                            boxShadow: isHovered
                                ? "0 12px 28px rgba(0, 0, 0, 0.45)"
                                : "0 4px 12px rgba(0, 0, 0, 0.2)",
                        }}
                    >
                        <svg
                            aria-hidden="true"
                            viewBox="0 0 320 140"
                            style={{
                                position: "absolute",
                                right: -10,
                                bottom: -15,
                                width: 240,
                                height: 110,
                                pointerEvents: "none",
                                opacity: isHovered ? 1 : 0.7,
                                transition: "opacity 0.2s ease",
                            }}
                        >
                            <path
                                d="M 20 140 A 75 75 0 0 1 155 110 L 120 140 Z"
                                fill={card.accentGlow}
                            />
                            <path
                                d="M 125 140 A 80 80 0 0 1 265 105 L 230 140 Z"
                                fill={card.accentGlow}
                            />
                            <path
                                d="M 235 140 A 70 70 0 0 1 320 115 L 320 140 Z"
                                fill={card.accentGlow}
                            />
                        </svg>

                        <div
                            style={{
                                position: "relative",
                                zIndex: 1,
                                display: "flex",
                                justifyContent: "space-between",
                                alignItems: "flex-start",
                                width: "100%",
                                gap: 12,
                            }}
                        >
                            <div style={iconBoxStyle}>
                                <i className={card.icon} style={{ fontSize: 22, color: "#e4e4e7" }} />
                            </div>

                            <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 6 }}>
                <span
                    style={{
                        fontSize: 10,
                        fontWeight: 700,
                        letterSpacing: "0.06em",
                        color: "#71717a",
                        textTransform: "uppercase",
                    }}
                >
                  {card.badgeLabel}
                </span>

                                <div style={pillContainerStyle}>
                                    {card.tags.map((tag) => (
                                        <span
                                            key={tag.label}
                                            style={{
                                                display: "inline-flex",
                                                alignItems: "center",
                                                gap: 4,
                                                padding: "3px 7px",
                                                borderRadius: 6,
                                                fontSize: 11,
                                                fontWeight: 600,
                                                background: tag.color ? `${tag.color}22` : "#27272a",
                                                color: tag.color ?? "#d4d4d8",
                                            }}
                                        >
                      {tag.icon && <i className={tag.icon} style={{ fontSize: 12 }} />}
                                            {tag.label}
                    </span>
                                    ))}
                                </div>
                            </div>
                        </div>

                        <div style={{ position: "relative", zIndex: 1, marginTop: 24 }}>
                            <div
                                style={{
                                    fontSize: 17,
                                    fontWeight: 600,
                                    color: "#fafafa",
                                    marginBottom: 4,
                                    letterSpacing: "-0.01em",
                                }}
                            >
                                {card.title}
                            </div>
                            <div
                                style={{
                                    fontSize: 13,
                                    color: "#a1a1aa",
                                    lineHeight: 1.4,
                                }}
                            >
                                {card.subtitle}
                            </div>
                        </div>
                    </button>
                );
            })}
        </div>
    );
}

const iconBoxStyle: CSSProperties = {
    width: 48,
    height: 48,
    borderRadius: 12,
    border: "1px solid #27272a",
    background: "#09090b",
    display: "grid",
    placeItems: "center",
    flexShrink: 0,
    boxShadow: "0 2px 6px rgba(0, 0, 0, 0.25)",
};

const pillContainerStyle: CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    gap: 4,
    padding: 4,
    borderRadius: 9,
};