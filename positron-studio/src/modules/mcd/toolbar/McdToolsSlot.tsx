import { useState, type CSSProperties } from "react";
import type { CifKind, McdAssociation } from "../../../types/mcd";
import type {
    AssocLinkingSession,
    CanvasViewMode,
    LinkingTarget,
    SelectedItem,
} from "../constants/initialDiagram";

interface McdToolsSlotProps {
    canvasView: CanvasViewMode;
    entitiesCount: number;
    assocSession: AssocLinkingSession | null;
    selectedAssoc: McdAssociation | null;
    singleSelected: SelectedItem | null;
    linkingTarget: LinkingTarget;
    cartoucheVisible: boolean;
    onAddEntity: () => void;
    onAssociationToolClick: () => void;
    onCancelAssocSession: () => void;
    onAddInheritance: () => void;
    onAddCifConstraint: (kind: CifKind) => void;
    onSetLinkingTarget: (target: LinkingTarget) => void;
    onAddCommentNote: (view: "mcd" | "mld") => void;
    onToggleCartouche: () => void;
}

export function McdToolsSlot({
                                 canvasView,
                                 entitiesCount,
                                 assocSession,
                                 selectedAssoc,
                                 singleSelected,
                                 linkingTarget,
                                 cartoucheVisible,
                                 onAddEntity,
                                 onAssociationToolClick,
                                 onCancelAssocSession,
                                 onAddInheritance,
                                 onAddCifConstraint,
                                 onSetLinkingTarget,
                                 onAddCommentNote,
                                 onToggleCartouche,
                             }: McdToolsSlotProps) {
    const [cifMenuOpen, setCifMenuOpen] = useState(false);

    if (canvasView === "mld") {
        return (
            <>
                <button
                    onClick={() => onAddCommentNote("mld")}
                    className="btn-toolSlot"
                    style={btnStyleTool("transparent")}
                    title="Déposer un commentaire sur le MLD"
                >
                    <i className="ti ti-note" />
                </button>
                <button
                    onClick={onToggleCartouche}
                    style={btnStyleTool(cartoucheVisible ? "#2563eb" : "transparent")}
                    title="Afficher / masquer la cartouche d'informations MLD"
                >
                    <i className="ti ti-id-badge-2" />
                </button>
            </>
        );
    }

    const isAssocSessionActive = assocSession !== null;
    const isEditingExistingAssoc = Boolean(assocSession?.targetAssocId);

    return (
        <>
            <button
                onClick={onAddEntity}
                disabled={isAssocSessionActive}
                className="btn-toolSlot"
                style={{ ...btnStyleTool("transparent"), opacity: isAssocSessionActive ? 0.4 : 1 }}
                title="Ajouter une entité"
            >
                <i className="ti ti-freeze-row"></i>
            </button>

            <button
                onClick={() => {
                    setCifMenuOpen(false);
                    onAssociationToolClick();
                }}
                className={isAssocSessionActive ? undefined : "btn-toolSlot"}
                style={{
                    ...btnStyleTool(isAssocSessionActive ? "#16a34a" : "transparent"),
                    width: isAssocSessionActive ? "auto" : 37,
                    padding: isAssocSessionActive ? "0 12px" : 8,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 6,
                    transition: "all 0.15s ease",
                }}
                title={
                    isAssocSessionActive
                        ? isEditingExistingAssoc
                            ? "Valider les liens de l'association (Entrée)"
                            : "Valider et créer l'association (Entrée)"
                        : selectedAssoc
                            ? `Modifier les entités liées à "${selectedAssoc.name}"`
                            : "Créer une association et relier des entités"
                }
            >
                <i className={isAssocSessionActive ? "ti ti-check" : "ti ti-connection"} />
                {isAssocSessionActive && (
                    <span style={{ fontSize: 12, fontWeight: 700 }}>
                        {isEditingExistingAssoc ? "Lier" : "Valider"} ({assocSession.entityIds.length})
                    </span>
                )}
            </button>

            {isAssocSessionActive && (
                <button
                    onClick={onCancelAssocSession}
                    style={btnStyleTool("#27272a")}
                    title="Annuler (Échap)"
                >
                    <i className="ti ti-x" />
                </button>
            )}

            <button
                onClick={onAddInheritance}
                disabled={entitiesCount === 0 || isAssocSessionActive}
                className="btn-toolSlot"
                style={{ ...btnStyleTool("transparent"), opacity: isAssocSessionActive ? 0.4 : 1 }}
                title="Ajouter un héritage"
            >
                <i className="ti ti-triangle"></i>
            </button>

            {!isAssocSessionActive && (
                <div style={{ position: "relative" }}>
                    <button
                        onClick={() => setCifMenuOpen((prev) => !prev)}
                        className="btn-toolSlot"
                        style={btnStyleTool(cifMenuOpen ? "#27272a" : "transparent")}
                        title="Ajouter une contrainte CIF (Unicité, Inter-relation, Spécialisation)"
                    >
                        <i className="ti ti-circle-letter-c" />
                    </button>

                    {cifMenuOpen && (
                        <div style={cifDropdownMenuStyle}>
                            <button
                                type="button"
                                onClick={() => {
                                    setCifMenuOpen(false);
                                    onAddCifConstraint("CIF_UNICITE");
                                }}
                                style={cifDropdownItemStyle}
                            >
                                <i className="ti ti-diamond" style={{ color: "#0891b2" }} />
                                <span>CIF d'unicité</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setCifMenuOpen(false);
                                    onAddCifConstraint("CIF_INTER_RELATION");
                                }}
                                style={cifDropdownItemStyle}
                            >
                                <i className="ti ti-arrows-join-2" style={{ color: "#d97706" }} />
                                <span>CIF inter-relation</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setCifMenuOpen(false);
                                    onAddCifConstraint("CIF_SPECIALISATION");
                                }}
                                style={cifDropdownItemStyle}
                            >
                                <i className="ti ti-triangle" style={{ color: "#7c3aed" }} />
                                <span>CIF sur spécialisation</span>
                            </button>
                        </div>
                    )}
                </div>
            )}

            {!isAssocSessionActive &&
                (singleSelected?.kind === "inheritance" ||
                    singleSelected?.kind === "cif" ||
                    linkingTarget !== null) && (
                    <button
                        onClick={() => {
                            if (linkingTarget) {
                                onSetLinkingTarget(null);
                            } else if (singleSelected?.kind === "inheritance") {
                                onSetLinkingTarget({ kind: "inheritance", id: singleSelected.id });
                            } else if (singleSelected?.kind === "cif") {
                                onSetLinkingTarget({ kind: "cif", id: singleSelected.id });
                            }
                        }}
                        style={btnStyleTool(linkingTarget ? "#d97706" : "#27272a")}
                        title="Relier des éléments sur le canvas"
                    >
                        <i className="ti ti-vector-bezier-2" />
                    </button>
                )}

            {!isAssocSessionActive && (
                <button
                    onClick={() => onAddCommentNote("mcd")}
                    className="btn-toolSlot"
                    style={btnStyleTool("transparent")}
                    title="Déposer un commentaire sur le MCD"
                >
                    <i className="ti ti-note" />
                </button>
            )}
        </>
    );
}

const cifDropdownMenuStyle: CSSProperties = {
    position: "absolute",
    bottom: "calc(100% + 4px)",
    left: 0,
    minWidth: 220,
    padding: 5,
    borderRadius: 8,
    background: "#18181b",
    border: "1px solid #27272a",
    boxShadow: "0 12px 28px rgba(0,0,0,0.55)",
    display: "flex",
    flexDirection: "column",
    gap: 2,
    zIndex: 1000,
};

const cifDropdownItemStyle: CSSProperties = {
    width: "100%",
    display: "flex",
    alignItems: "center",
    gap: 8,
    padding: "6px 8px",
    border: "none",
    borderRadius: 5,
    background: "transparent",
    color: "#e4e4e7",
    fontSize: 12.5,
    fontWeight: 500,
    cursor: "pointer",
    textAlign: "left",
};

const btnStyleTool = (bg: string): CSSProperties => ({
    width: 37,
    height: 37,
    paddingTop: 8,
    padding: 8,
    borderRadius: 6,
    border: "none",
    background: bg,
    color: "#fff",
    fontSize: 18,
    fontWeight: 600,
    cursor: "pointer",
});