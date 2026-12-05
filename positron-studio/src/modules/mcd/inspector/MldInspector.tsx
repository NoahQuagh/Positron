import type { CSSProperties } from "react";
import type {
    McdDiagram,
    MldTable,
    MldTableOverride,
    McdCommentNote,
    MldCartouche,
    SqlAttributeType,
} from "../../../types/mcd.ts";

const SQL_TYPES: SqlAttributeType[] = [
    "INT",
    "BIGINT",
    "VARCHAR(255)",
    "TEXT",
    "BOOLEAN",
    "DATE",
    "DATETIME",
    "DECIMAL(10,2)",
];

const uid = () => Math.random().toString(36).slice(2, 9);

interface MldInspectorProps {
    diagram: McdDiagram;
    mldTables: MldTable[];
    selectedTableId: string | null;
    selectedComment: McdCommentNote | null;
    cartouche: MldCartouche;
    onUpdateCartouche: (updater: (prev: MldCartouche) => MldCartouche) => void;
    onUpdateComment: (id: string, updater: (prev: McdCommentNote) => McdCommentNote) => void;
    onUpdateOverride: (tableId: string, updater: (prev: MldTableOverride) => MldTableOverride) => void;
    onResetOverride: (tableId: string) => void;
}

export function MldInspector({
                                 diagram,
                                 mldTables,
                                 selectedTableId,
                                 selectedComment,
                                 cartouche,
                                 onUpdateCartouche,
                                 onUpdateComment,
                                 onUpdateOverride,
                                 onResetOverride,
                             }: MldInspectorProps) {
    const selectedTable = mldTables.find((t) => t.id === selectedTableId) ?? null;

    const manyToManyAssocs = diagram.associations.filter(
        (a) => a.links.length === 2 && a.links.every((l) => l.cardinality.endsWith(",n"))
    );

    if (selectedComment) {
        return (
            <div style={{ flex: 1, padding: 14, overflowY: "auto", display: "flex", flexDirection: "column", gap: 12 }}>
                <span style={labelStyle}>Note MLD</span>
                <div>
                    <label style={labelStyle}>Titre</label>
                    <input
                        value={selectedComment.title}
                        onChange={(e) => onUpdateComment(selectedComment.id, (c) => ({ ...c, title: e.target.value }))}
                        style={inputStyle}
                    />
                </div>
                <div>
                    <label style={labelStyle}>Contenu</label>
                    <textarea
                        rows={4}
                        value={selectedComment.content}
                        onChange={(e) => onUpdateComment(selectedComment.id, (c) => ({ ...c, content: e.target.value }))}
                        style={{ ...inputStyle, resize: "vertical", fontSize: 12 }}
                    />
                </div>
            </div>
        );
    }

    if (!selectedTable) {
        return (
            <div style={{ flex: 1, padding: 14, overflowY: "auto", display: "flex", flexDirection: "column", gap: 14 }}>
                <p style={{ color: "#71717a", fontSize: 13, margin: 0 }}>
                    Cliquez sur une table MLD pour renommer ses colonnes, ou configurez la cartouche d'informations du modèle ci-dessous.
                </p>

                {/* Configuration de la Cartouche MLD */}
                <div style={{ padding: 10, borderRadius: 8, background: "#18181b", border: "1px solid #27272a", display: "flex", flexDirection: "column", gap: 10 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <span style={{ ...labelStyle, marginBottom: 0 }}>Cartouche d'informations</span>
                        <label style={{ fontSize: 11, color: "#d4d4d8", display: "flex", alignItems: "center", gap: 5, cursor: "pointer" }}>
                            <input
                                type="checkbox"
                                checked={cartouche.visible}
                                onChange={(e) => onUpdateCartouche((c) => ({ ...c, visible: e.target.checked }))}
                            />
                            Afficher
                        </label>
                    </div>

                    <div>
                        <label style={labelStyle}>Titre du schéma</label>
                        <input
                            value={cartouche.title}
                            onChange={(e) => onUpdateCartouche((c) => ({ ...c, title: e.target.value }))}
                            style={inputStyle}
                        />
                    </div>

                    <div style={{ display: "grid", gridTemplateColumns: "1.4fr 0.8fr", gap: 6 }}>
                        <div>
                            <label style={labelStyle}>Auteur</label>
                            <input
                                placeholder="Nom"
                                value={cartouche.author}
                                onChange={(e) => onUpdateCartouche((c) => ({ ...c, author: e.target.value }))}
                                style={inputStyle}
                            />
                        </div>
                        <div>
                            <label style={labelStyle}>Version</label>
                            <input
                                placeholder="1.0"
                                value={cartouche.version}
                                onChange={(e) => onUpdateCartouche((c) => ({ ...c, version: e.target.value }))}
                                style={inputStyle}
                            />
                        </div>
                    </div>

                    <div>
                        <label style={labelStyle}>Description / Notes</label>
                        <textarea
                            rows={2}
                            placeholder="Contexte du modèle logique..."
                            value={cartouche.description}
                            onChange={(e) => onUpdateCartouche((c) => ({ ...c, description: e.target.value }))}
                            style={{ ...inputStyle, resize: "vertical", fontSize: 12 }}
                        />
                    </div>
                </div>

                {manyToManyAssocs.length > 0 && (
                    <div style={{ borderTop: "1px solid #27272a", paddingTop: 12, display: "flex", flexDirection: "column", gap: 8 }}>
                        <span style={labelStyle}>Associations N-N (Tables de jointure)</span>
                        {manyToManyAssocs.map((assoc) => {
                            const collapsedTarget = diagram.mldOverrides?.[assoc.id]?.collapseJoinIntoEntityId ?? "";
                            const linkedEntities = assoc.links
                                .map((l) => diagram.entities.find((e) => e.id === l.entityId))
                                .filter(Boolean);

                            return (
                                <div key={assoc.id} style={{ padding: 8, borderRadius: 6, background: "#18181b", border: "1px solid #27272a", display: "flex", flexDirection: "column", gap: 6 }}>
                                    <strong style={{ fontSize: 12, color: "#c4b5fd" }}>{assoc.name}</strong>
                                    <select
                                        value={collapsedTarget}
                                        onChange={(e) =>
                                            onUpdateOverride(assoc.id, (prev) => ({
                                                ...prev,
                                                collapseJoinIntoEntityId: e.target.value || undefined,
                                            }))
                                        }
                                        style={{ ...inputStyle, fontSize: 11 }}
                                    >
                                        <option value="">Table de jointure séparée ({assoc.name.toLowerCase()})</option>
                                        {linkedEntities.map((ent) => (
                                            <option key={ent!.id} value={ent!.id}>
                                                Éviter la table → FK dans {ent!.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        );
    }

    const currentOverride = diagram.mldOverrides?.[selectedTable.id] ?? {};
    const assocSource =
        selectedTable.kind === "join"
            ? diagram.associations.find((a) => a.id === selectedTable.id)
            : null;

    return (
        <div style={{ flex: 1, padding: 14, overflowY: "auto", display: "flex", flexDirection: "column", gap: 14 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ ...labelStyle, marginBottom: 0 }}>Édition Table MLD</span>
                <button onClick={() => onResetOverride(selectedTable.id)} style={smallBtnStyle}>
                    Réinitialiser
                </button>
            </div>

            <div>
                <label style={labelStyle}>Nom physique de la table</label>
                <input
                    value={currentOverride.customName ?? selectedTable.name}
                    onChange={(e) =>
                        onUpdateOverride(selectedTable.id, (prev) => ({
                            ...prev,
                            customName: e.target.value,
                        }))
                    }
                    style={inputStyle}
                />
            </div>

            {assocSource && assocSource.links.length === 2 && (
                <div style={{ padding: 8, borderRadius: 6, background: "#1e1b4b", border: "1px solid #4338ca" }}>
                    <label style={{ ...labelStyle, color: "#c7d2fe" }}>Transformation relation N-N</label>
                    <select
                        value={currentOverride.collapseJoinIntoEntityId ?? ""}
                        onChange={(e) =>
                            onUpdateOverride(selectedTable.id, (prev) => ({
                                ...prev,
                                collapseJoinIntoEntityId: e.target.value || undefined,
                            }))
                        }
                        style={{ ...inputStyle, fontSize: 12 }}
                    >
                        <option value="">Garder cette table de jointure</option>
                        {assocSource.links.map((l) => {
                            const ent = diagram.entities.find((x) => x.id === l.entityId);
                            if (!ent) return null;
                            return (
                                <option key={ent.id} value={ent.id}>
                                    Supprimer cette table → FK dans {ent.name}
                                </option>
                            );
                        })}
                    </select>
                </div>
            )}

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <span style={{ ...labelStyle, marginBottom: 0 }}>Colonnes physiques</span>
                <button
                    onClick={() =>
                        onUpdateOverride(selectedTable.id, (prev) => ({
                            ...prev,
                            extraColumns: [
                                ...(prev.extraColumns ?? []),
                                {
                                    key: `extra_${uid()}`,
                                    name: "created_at",
                                    type: "DATETIME",
                                    isPrimaryKey: false,
                                    isForeignKey: false,
                                    isNullable: true,
                                },
                            ],
                        }))
                    }
                    style={smallBtnStyle}
                >
                    + Colonne SQL
                </button>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {selectedTable.columns.map((col) => {
                    const isExtra = col.key.startsWith("extra_");
                    return (
                        <div
                            key={col.key}
                            style={{
                                padding: 8,
                                borderRadius: 6,
                                background: "#18181b",
                                border: "1px solid #27272a",
                                display: "flex",
                                flexDirection: "column",
                                gap: 6,
                            }}
                        >
                            <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                                <input
                                    value={col.name}
                                    onChange={(e) => {
                                        if (isExtra) {
                                            onUpdateOverride(selectedTable.id, (prev) => ({
                                                ...prev,
                                                extraColumns: (prev.extraColumns ?? []).map((c) =>
                                                    c.key === col.key ? { ...c, name: e.target.value } : c
                                                ),
                                            }));
                                        } else {
                                            onUpdateOverride(selectedTable.id, (prev) => ({
                                                ...prev,
                                                columnOverrides: {
                                                    ...prev.columnOverrides,
                                                    [col.key]: {
                                                        ...prev.columnOverrides?.[col.key],
                                                        name: e.target.value,
                                                    },
                                                },
                                            }));
                                        }
                                    }}
                                    style={{ ...inputStyle, flex: 1, fontFamily: "monospace", fontSize: 12 }}
                                />
                                {!col.isPrimaryKey && (
                                    <button
                                        title="Retirer cette colonne du MLD"
                                        onClick={() => {
                                            if (isExtra) {
                                                onUpdateOverride(selectedTable.id, (prev) => ({
                                                    ...prev,
                                                    extraColumns: (prev.extraColumns ?? []).filter((c) => c.key !== col.key),
                                                }));
                                            } else {
                                                onUpdateOverride(selectedTable.id, (prev) => ({
                                                    ...prev,
                                                    columnOverrides: {
                                                        ...prev.columnOverrides,
                                                        [col.key]: {
                                                            ...prev.columnOverrides?.[col.key],
                                                            hidden: true,
                                                        },
                                                    },
                                                }));
                                            }
                                        }}
                                        style={{ background: "transparent", border: "none", color: "#ef4444", cursor: "pointer" }}
                                    >
                                        ✕
                                    </button>
                                )}
                            </div>

                            <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                                <select
                                    value={col.type}
                                    onChange={(e) => {
                                        if (isExtra) {
                                            onUpdateOverride(selectedTable.id, (prev) => ({
                                                ...prev,
                                                extraColumns: (prev.extraColumns ?? []).map((c) =>
                                                    c.key === col.key ? { ...c, type: e.target.value } : c
                                                ),
                                            }));
                                        } else {
                                            onUpdateOverride(selectedTable.id, (prev) => ({
                                                ...prev,
                                                columnOverrides: {
                                                    ...prev.columnOverrides,
                                                    [col.key]: {
                                                        ...prev.columnOverrides?.[col.key],
                                                        type: e.target.value,
                                                    },
                                                },
                                            }));
                                        }
                                    }}
                                    style={{ ...inputStyle, flex: 1, fontSize: 11, padding: "4px 6px" }}
                                >
                                    {SQL_TYPES.map((t) => (
                                        <option key={t} value={t}>
                                            {t}
                                        </option>
                                    ))}
                                </select>

                                <label style={{ fontSize: 11, display: "flex", alignItems: "center", gap: 3, cursor: "pointer" }}>
                                    <input
                                        type="checkbox"
                                        checked={!col.isNullable}
                                        disabled={col.isPrimaryKey}
                                        onChange={(e) => {
                                            const nextNullable = !e.target.checked;
                                            if (isExtra) {
                                                onUpdateOverride(selectedTable.id, (prev) => ({
                                                    ...prev,
                                                    extraColumns: (prev.extraColumns ?? []).map((c) =>
                                                        c.key === col.key ? { ...c, isNullable: nextNullable } : c
                                                    ),
                                                }));
                                            } else {
                                                onUpdateOverride(selectedTable.id, (prev) => ({
                                                    ...prev,
                                                    columnOverrides: {
                                                        ...prev.columnOverrides,
                                                        [col.key]: {
                                                            ...prev.columnOverrides?.[col.key],
                                                            isNullable: nextNullable,
                                                        },
                                                    },
                                                }));
                                            }
                                        }}
                                    />
                                    NN
                                </label>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

const smallBtnStyle: CSSProperties = {
    padding: "4px 10px",
    borderRadius: 6,
    border: "none",
    background: "#27272a",
    color: "#fff",
    fontSize: 12,
    fontWeight: 600,
    cursor: "pointer",
};

const labelStyle: CSSProperties = {
    display: "block",
    fontSize: 11,
    fontWeight: 700,
    textTransform: "uppercase",
    color: "#a1a1aa",
    marginBottom: 6,
};

const inputStyle: CSSProperties = {
    width: "100%",
    boxSizing: "border-box",
    padding: "6px 8px",
    borderRadius: 6,
    border: "1px solid #3f3f46",
    background: "#18181b",
    color: "#fff",
    fontSize: 13,
};