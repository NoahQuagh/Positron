import type { CSSProperties } from "react";
import type {
    McdEntity,
    McdAssociation,
    McdInheritance,
    McdAttribute,
    Cardinality,
    SqlAttributeType,
    InheritanceConstraint,
    InheritanceStrategy,
} from "../../types/mcd";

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

const CARDINALITIES: Cardinality[] = ["0,1", "1,1", "0,n", "1,n"];

const uid = () => Math.random().toString(36).slice(2, 9);

interface McdInspectorProps {
    entities: McdEntity[];
    selectedEntity: McdEntity | null;
    selectedAssoc: McdAssociation | null;
    selectedInheritance: McdInheritance | null;
    onUpdateEntity: (id: string, updater: (e: McdEntity) => McdEntity) => void;
    onUpdateAssociation: (id: string, updater: (a: McdAssociation) => McdAssociation) => void;
    onUpdateInheritance: (id: string, updater: (i: McdInheritance) => McdInheritance) => void;
}

export function McdInspector({
                                 entities,
                                 selectedEntity,
                                 selectedAssoc,
                                 selectedInheritance,
                                 onUpdateEntity,
                                 onUpdateAssociation,
                                 onUpdateInheritance,
                             }: McdInspectorProps) {
    if (!selectedEntity && !selectedAssoc && !selectedInheritance) {
        return (
            <div style={{ flex: 1, padding: 14 }}>
                <p style={{ color: "#71717a", fontSize: 13, margin: 0 }}>
                    Cliquez sur une entité, une association ou un triangle d'héritage sur le canvas pour modifier ses propriétés.
                </p>
            </div>
        );
    }

    return (
        <div style={{ flex: 1, padding: 14, overflowY: "auto", display: "flex", flexDirection: "column", gap: 14 }}>
            {/* --- INSPECTEUR ENTITÉ --- */}
            {selectedEntity && (
                <>
                    <div>
                        <label style={labelStyle}>Nom MCD (visible)</label>
                        <input
                            value={selectedEntity.name}
                            onChange={(e) => onUpdateEntity(selectedEntity.id, (ent) => ({ ...ent, name: e.target.value }))}
                            style={inputStyle}
                        />
                    </div>

                    <div>
                        <label style={labelStyle}>Alias table MLD / SQL (masqué sur MCD)</label>
                        <input
                            placeholder="ex: tbl_clients (optionnel)"
                            value={selectedEntity.alias ?? ""}
                            onChange={(e) => onUpdateEntity(selectedEntity.id, (ent) => ({ ...ent, alias: e.target.value }))}
                            style={{ ...inputStyle, borderColor: "#2563eb" }}
                        />
                    </div>

                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <span style={{ ...labelStyle, marginBottom: 0 }}>Propriétés</span>
                        <button
                            onClick={() =>
                                onUpdateEntity(selectedEntity.id, (ent) => ({
                                    ...ent,
                                    attributes: [
                                        ...ent.attributes,
                                        {
                                            id: `attr_${uid()}`,
                                            name: `champ_${ent.attributes.length + 1}`,
                                            alias: "",
                                            type: "VARCHAR(255)",
                                            isPrimaryKey: false,
                                            isNullable: true,
                                            isUnique: false,
                                        },
                                    ],
                                }))
                            }
                            style={smallBtnStyle}
                        >
                            + Champ
                        </button>
                    </div>

                    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                        {selectedEntity.attributes.map((attr) => (
                            <div
                                key={attr.id}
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
                                <div style={{ display: "flex", gap: 6 }}>
                                    <input
                                        title="Nom MCD"
                                        value={attr.name}
                                        onChange={(e) =>
                                            onUpdateEntity(selectedEntity.id, (ent) => ({
                                                ...ent,
                                                attributes: ent.attributes.map((a) =>
                                                    a.id === attr.id ? { ...a, name: e.target.value } : a
                                                ),
                                            }))
                                        }
                                        style={{ ...inputStyle, flex: 1 }}
                                    />
                                    <button
                                        onClick={() =>
                                            onUpdateEntity(selectedEntity.id, (ent) => ({
                                                ...ent,
                                                attributes: ent.attributes.filter((a) => a.id !== attr.id),
                                            }))
                                        }
                                        style={{ background: "transparent", border: "none", color: "#ef4444", cursor: "pointer" }}
                                    >
                                        ✕
                                    </button>
                                </div>

                                <input
                                    placeholder="Alias colonne SQL (masqué sur MCD)"
                                    value={attr.alias ?? ""}
                                    onChange={(e) =>
                                        onUpdateEntity(selectedEntity.id, (ent) => ({
                                            ...ent,
                                            attributes: ent.attributes.map((a) =>
                                                a.id === attr.id ? { ...a, alias: e.target.value } : a
                                            ),
                                        }))
                                    }
                                    style={{ ...inputStyle, fontSize: 11, padding: "4px 6px", color: "#93c5fd" }}
                                />

                                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 4, flexWrap: "wrap" }}>
                                    <select
                                        value={attr.type}
                                        onChange={(e) =>
                                            onUpdateEntity(selectedEntity.id, (ent) => ({
                                                ...ent,
                                                attributes: ent.attributes.map((a) =>
                                                    a.id === attr.id ? { ...a, type: e.target.value as SqlAttributeType } : a
                                                ),
                                            }))
                                        }
                                        style={{ ...inputStyle, padding: "4px 6px", fontSize: 11, width: "auto", flex: 1 }}
                                    >
                                        {SQL_TYPES.map((t) => (
                                            <option key={t} value={t}>
                                                {t}
                                            </option>
                                        ))}
                                    </select>

                                    <label title="Clé primaire" style={checkLabelStyle}>
                                        <input
                                            type="checkbox"
                                            checked={attr.isPrimaryKey}
                                            onChange={(e) =>
                                                onUpdateEntity(selectedEntity.id, (ent) => ({
                                                    ...ent,
                                                    attributes: ent.attributes.map((a) =>
                                                        a.id === attr.id ? { ...a, isPrimaryKey: e.target.checked } : a
                                                    ),
                                                }))
                                            }
                                        />
                                        PK
                                    </label>

                                    <label title="Obligatoire (NOT NULL)" style={checkLabelStyle}>
                                        <input
                                            type="checkbox"
                                            checked={!attr.isNullable}
                                            disabled={attr.isPrimaryKey}
                                            onChange={(e) =>
                                                onUpdateEntity(selectedEntity.id, (ent) => ({
                                                    ...ent,
                                                    attributes: ent.attributes.map((a) =>
                                                        a.id === attr.id ? { ...a, isNullable: !e.target.checked } : a
                                                    ),
                                                }))
                                            }
                                        />
                                        NN
                                    </label>

                                    <label title="Contrainte UNIQUE" style={checkLabelStyle}>
                                        <input
                                            type="checkbox"
                                            checked={Boolean(attr.isUnique)}
                                            onChange={(e) =>
                                                onUpdateEntity(selectedEntity.id, (ent) => ({
                                                    ...ent,
                                                    attributes: ent.attributes.map((a) =>
                                                        a.id === attr.id ? { ...a, isUnique: e.target.checked } : a
                                                    ),
                                                }))
                                            }
                                        />
                                        UQ
                                    </label>
                                </div>
                            </div>
                        ))}
                    </div>
                </>
            )}

            {/* --- INSPECTEUR ASSOCIATION --- */}
            {selectedAssoc && (
                <>
                    <div>
                        <label style={labelStyle}>Nom MCD (visible)</label>
                        <input
                            value={selectedAssoc.name}
                            onChange={(e) => onUpdateAssociation(selectedAssoc.id, (a) => ({ ...a, name: e.target.value }))}
                            style={inputStyle}
                        />
                    </div>

                    <div>
                        <label style={labelStyle}>Alias SQL (nom FK ou table jointure)</label>
                        <input
                            placeholder="ex: client_id ou ligne_commande"
                            value={selectedAssoc.alias ?? ""}
                            onChange={(e) => onUpdateAssociation(selectedAssoc.id, (a) => ({ ...a, alias: e.target.value }))}
                            style={{ ...inputStyle, borderColor: "#7c3aed" }}
                        />
                    </div>

                    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                            <span style={{ ...labelStyle, marginBottom: 0 }}>Liens & Cardinalités</span>
                            {entities.length > 0 && (
                                <button
                                    onClick={() =>
                                        onUpdateAssociation(selectedAssoc.id, (a) => ({
                                            ...a,
                                            links: [
                                                ...a.links,
                                                { id: `link_${uid()}`, entityId: entities[0].id, cardinality: "0,n", isRelativeId: false },
                                            ],
                                        }))
                                    }
                                    style={smallBtnStyle}
                                >
                                    + Lien
                                </button>
                            )}
                        </div>

                        {selectedAssoc.links.map((link) => (
                            <div key={link.id} style={{ padding: 6, borderRadius: 6, background: "#18181b", border: "1px solid #27272a", display: "flex", flexDirection: "column", gap: 6 }}>
                                <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
                                    <select
                                        value={link.entityId}
                                        onChange={(e) =>
                                            onUpdateAssociation(selectedAssoc.id, (a) => ({
                                                ...a,
                                                links: a.links.map((l) =>
                                                    l.id === link.id ? { ...l, entityId: e.target.value } : l
                                                ),
                                            }))
                                        }
                                        style={{ ...inputStyle, flex: 1, fontSize: 12, padding: "5px 6px" }}
                                    >
                                        {entities.map((ent) => (
                                            <option key={ent.id} value={ent.id}>
                                                {ent.name}
                                            </option>
                                        ))}
                                    </select>

                                    <select
                                        value={link.cardinality}
                                        onChange={(e) =>
                                            onUpdateAssociation(selectedAssoc.id, (a) => ({
                                                ...a,
                                                links: a.links.map((l) =>
                                                    l.id === link.id ? { ...l, cardinality: e.target.value as Cardinality } : l
                                                ),
                                            }))
                                        }
                                        style={{ ...inputStyle, width: 64, fontSize: 12, color: "#fbbf24", fontWeight: 700, padding: "5px 4px" }}
                                    >
                                        {CARDINALITIES.map((c) => (
                                            <option key={c} value={c}>
                                                {c}
                                            </option>
                                        ))}
                                    </select>

                                    <button
                                        onClick={() =>
                                            onUpdateAssociation(selectedAssoc.id, (a) => ({
                                                ...a,
                                                links: a.links.filter((l) => l.id !== link.id),
                                            }))
                                        }
                                        style={{ background: "transparent", border: "none", color: "#ef4444", cursor: "pointer", padding: "0 4px" }}
                                    >
                                        ✕
                                    </button>
                                </div>

                                {link.cardinality === "1,1" && (
                                    <label style={{ fontSize: 11, color: "#fbbf24", display: "flex", alignItems: "center", gap: 5, cursor: "pointer" }}>
                                        <input
                                            type="checkbox"
                                            checked={Boolean(link.isRelativeId)}
                                            onChange={(e) =>
                                                onUpdateAssociation(selectedAssoc.id, (a) => ({
                                                    ...a,
                                                    links: a.links.map((l) =>
                                                        l.id === link.id ? { ...l, isRelativeId: e.target.checked } : l
                                                    ),
                                                }))
                                            }
                                        />
                                        Identification relative (entité faible / CIF)
                                    </label>
                                )}
                            </div>
                        ))}
                    </div>

                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <span style={{ ...labelStyle, marginBottom: 0 }}>Attributs portés</span>
                        <button
                            onClick={() =>
                                onUpdateAssociation(selectedAssoc.id, (a) => ({
                                    ...a,
                                    attributes: [
                                        ...a.attributes,
                                        {
                                            id: `attr_${uid()}`,
                                            name: `prop_${a.attributes.length + 1}`,
                                            alias: "",
                                            type: "INT",
                                            isPrimaryKey: false,
                                            isNullable: false,
                                        },
                                    ],
                                }))
                            }
                            style={smallBtnStyle}
                        >
                            + Attribut
                        </button>
                    </div>

                    {selectedAssoc.attributes.map((attr: McdAttribute) => (
                        <div key={attr.id} style={{ padding: 6, borderRadius: 6, background: "#18181b", border: "1px solid #27272a", display: "flex", flexDirection: "column", gap: 4 }}>
                            <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
                                <input
                                    value={attr.name}
                                    onChange={(e) =>
                                        onUpdateAssociation(selectedAssoc.id, (a) => ({
                                            ...a,
                                            attributes: a.attributes.map((x) =>
                                                x.id === attr.id ? { ...x, name: e.target.value } : x
                                            ),
                                        }))
                                    }
                                    style={{ ...inputStyle, flex: 1, fontSize: 12 }}
                                />
                                <select
                                    value={attr.type}
                                    onChange={(e) =>
                                        onUpdateAssociation(selectedAssoc.id, (a) => ({
                                            ...a,
                                            attributes: a.attributes.map((x) =>
                                                x.id === attr.id ? { ...x, type: e.target.value as SqlAttributeType } : x
                                            ),
                                        }))
                                    }
                                    style={{ ...inputStyle, width: 95, fontSize: 11, padding: "5px 4px" }}
                                >
                                    {SQL_TYPES.map((t) => (
                                        <option key={t} value={t}>
                                            {t}
                                        </option>
                                    ))}
                                </select>
                                <button
                                    onClick={() =>
                                        onUpdateAssociation(selectedAssoc.id, (a) => ({
                                            ...a,
                                            attributes: a.attributes.filter((x) => x.id !== attr.id),
                                        }))
                                    }
                                    style={{ background: "transparent", border: "none", color: "#ef4444", cursor: "pointer", padding: "0 4px" }}
                                >
                                    ✕
                                </button>
                            </div>
                            <input
                                placeholder="Alias colonne SQL"
                                value={attr.alias ?? ""}
                                onChange={(e) =>
                                    onUpdateAssociation(selectedAssoc.id, (a) => ({
                                        ...a,
                                        attributes: a.attributes.map((x) =>
                                            x.id === attr.id ? { ...x, alias: e.target.value } : x
                                        ),
                                    }))
                                }
                                style={{ ...inputStyle, fontSize: 11, padding: "4px 6px", color: "#93c5fd" }}
                            />
                        </div>
                    ))}
                </>
            )}

            {/* --- INSPECTEUR HÉRITAGE MERISE --- */}
            {selectedInheritance && (
                <>
                    <div>
                        <label style={labelStyle}>Entité Mère (Super-classe)</label>
                        <select
                            value={selectedInheritance.parentId}
                            onChange={(e) =>
                                onUpdateInheritance(selectedInheritance.id, (inh) => ({
                                    ...inh,
                                    parentId: e.target.value,
                                    childIds: inh.childIds.filter((cid) => cid !== e.target.value),
                                }))
                            }
                            style={inputStyle}
                        >
                            {entities.map((ent) => (
                                <option key={ent.id} value={ent.id}>
                                    {ent.name}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label style={labelStyle}>Contrainte Merise</label>
                        <select
                            value={selectedInheritance.constraint}
                            onChange={(e) =>
                                onUpdateInheritance(selectedInheritance.id, (inh) => ({
                                    ...inh,
                                    constraint: e.target.value as InheritanceConstraint,
                                }))
                            }
                            style={inputStyle}
                        >
                            <option value="XT">XT — Partition (Exclusif + Total)</option>
                            <option value="X">X — Disjonction (Exclusif)</option>
                            <option value="T">T — Totalité (Couverture)</option>
                            <option value="NONE">Aucune contrainte (Chevauchement)</option>
                        </select>
                    </div>

                    <div>
                        <label style={labelStyle}>Traduction MLD / SQL</label>
                        <select
                            value={selectedInheritance.strategy}
                            onChange={(e) =>
                                onUpdateInheritance(selectedInheritance.id, (inh) => ({
                                    ...inh,
                                    strategy: e.target.value as InheritanceStrategy,
                                }))
                            }
                            style={inputStyle}
                        >
                            <option value="JOINED">Table par classe (PK/FK héritée)</option>
                            <option value="SINGLE_TABLE">Table unique (avec colonne dtype)</option>
                        </select>
                    </div>

                    <div>
                        <label style={labelStyle}>Entités Filles (Sous-classes)</label>
                        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                            {entities
                                .filter((ent) => ent.id !== selectedInheritance.parentId)
                                .map((ent) => {
                                    const isChild = selectedInheritance.childIds.includes(ent.id);
                                    return (
                                        <label key={ent.id} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, cursor: "pointer" }}>
                                            <input
                                                type="checkbox"
                                                checked={isChild}
                                                onChange={(e) =>
                                                    onUpdateInheritance(selectedInheritance.id, (inh) => ({
                                                        ...inh,
                                                        childIds: e.target.checked
                                                            ? [...inh.childIds, ent.id]
                                                            : inh.childIds.filter((id) => id !== ent.id),
                                                    }))
                                                }
                                            />
                                            {ent.name}
                                        </label>
                                    );
                                })}
                        </div>
                    </div>
                </>
            )}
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

const checkLabelStyle: CSSProperties = {
    fontSize: 11,
    display: "flex",
    alignItems: "center",
    gap: 3,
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