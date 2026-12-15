import type { McdDiagram, MldCartouche } from "../../../types/mcd";
import type { SelectionBox } from "../../../components/diagram-engine/DiagramCanvas";

export const uid = () => Math.random().toString(36).slice(2, 9);

export const DEFAULT_CARTOUCHE: MldCartouche = {
    visible: true,
    title: "Schéma Base de Données",
    author: "",
    version: "1.0",
    description: "",
    x: 40,
    y: 420,
};

export const INITIAL_DIAGRAM: McdDiagram = {
    entities: [],
    associations: [],
    inheritances: [],
    cifs: [],
    comments: [],
    mldCartouche: DEFAULT_CARTOUCHE,
    mldOverrides: {},
};

export type SelectedItem =
    | { kind: "entity"; id: string }
    | { kind: "association"; id: string }
    | { kind: "inheritance"; id: string }
    | { kind: "cif"; id: string }
    | { kind: "comment"; id: string };

export type LinkingTarget =
    | { kind: "inheritance"; id: string }
    | { kind: "cif"; id: string }
    | null;

export interface AssocLinkingSession {
    targetAssocId: string | null;
    entityIds: string[];
}

export type CanvasViewMode = "mcd" | "mld";
export type RightPanelMode = "inspector" | "sql";

export const rectsIntersect = (a: SelectionBox, b: SelectionBox) =>
    a.x <= b.x + b.width &&
    a.x + a.width >= b.x &&
    a.y <= b.y + b.height &&
    a.y + a.height >= b.y;