import { useState, type CSSProperties } from "react";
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

const NUMERIC_TYPES: SqlAttributeType[] = ["INT", "BIGINT", "DECIMAL(10,2)"];
const INTEGER_TYPES: SqlAttributeType[] = ["INT", "BIGINT"];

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
    const [openOptionsAttrId, setOpenOptionsAttrId] = useState<string | null>(null);

    if (!selectedEntity && !selectedAssoc && !selectedInheritance) {
        return (
            <div style={{ flex: 1, padding: 16 }}>
                <p style={{ color: "#71717a", fontSize: 13, lineHeight: 1.5, margin: 0 }}>
                    Cliquez sur une entité, une association ou un héritage sur le canvas pour modifier ses propriétés.
                </p>
            </div>
        );
    }

    const updateEntityAttr = (attrId: string, updater: (a: McdAttribute) => McdAttribute) => {
        if (!selectedEntity) return;
        onUpdateEntity(selectedEntity.id, (ent) => ({
            ...ent,
            attributes: ent.attributes.map((a) => (a.id === attrId ? updater(a) : a)),
        }));
    };

    return (
        <div style={{ flex: 1, padding: 14, overflowY: "auto", display: "flex", flexDirection: "column", gap: 16 }}>
            {selectedEntity && (
                <>
                    <div style={sectionCardStyle}>
                        <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr", gap: 8 }}>
                            <div>
                                <label style={labelStyle}>Entité</label>
                                <input
                                    value={selectedEntity.name}
                                    onChange={(e) => onUpdateEntity(selectedEntity.id, (ent) => ({ ...ent, name: e.target.value }))}
                                    style={inputStyle}
                                />
                            </div>
                            <div>
                                <label style={labelStyle}>Alias</label>
                                <input
                                    placeholder="ex: cli"
                                    value={selectedEntity.alias ?? ""}
                                    onChange={(e) => onUpdateEntity(selectedEntity.id, (ent) => ({ ...ent, alias: e.target.value }))}
                                    style={{ ...inputStyle, color: "#93c5fd" }}
                                />
                            </div>
                        </div>
                    </div>

                    {/* Liste des attributs */}
                    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                            <span style={{ ...labelStyle, marginBottom: 0 }}>
                                Attributs ({selectedEntity.attributes.length})
                            </span>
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
                                                isAutoIncrement: false,
                                                isUnsigned: false,
                                                defaultValue: "",
                                                checkExpression: "",
                                            },
                                        ],
                                    }))
                                }
                                style={primarySmallBtnStyle}
                            >
                                + Attribut
                            </button>
                        </div>

                        {selectedEntity.attributes.map((attr) => {
                            const isOptionsOpen = openOptionsAttrId === attr.id;
                            const isNumeric = NUMERIC_TYPES.includes(attr.type);
                            const isInteger = INTEGER_TYPES.includes(attr.type);

                            const hasAdvancedOptions = Boolean(
                                attr.isUnique ||
                                attr.isAutoIncrement ||
                                attr.isUnsigned ||
                                (attr.defaultValue && attr.defaultValue.trim() !== "") ||
                                (attr.checkExpression && attr.checkExpression.trim() !== "")
                            );

                            return (
                                <div
                                    key={attr.id}
                                    style={{
                                        padding: 10,
                                        borderRadius: 8,
                                        background: "#18181b",
                                        border: `1px solid #27272a`,
                                        display: "flex",
                                        flexDirection: "column",
                                        gap: 8,
                                    }}
                                >
                                    <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                                        <input
                                            title="Nom de l'attribut"
                                            placeholder="Nom"
                                            value={attr.name}
                                            onChange={(e) => updateEntityAttr(attr.id, (a) => ({ ...a, name: e.target.value }))}
                                            style={{ ...inputStyle, flex: 1.3, fontWeight: 600, padding: "5px 8px" }}
                                        />
                                        <input
                                            title="Alias de l'attribut"
                                            placeholder="Alias"
                                            value={attr.alias ?? ""}
                                            onChange={(e) => updateEntityAttr(attr.id, (a) => ({ ...a, alias: e.target.value }))}
                                            style={{ ...inputStyle, flex: 0.9, fontSize: 12, padding: "5px 7px", color: "#93c5fd" }}
                                        />
                                        <button
                                            title="Supprimer cet attribut"
                                            onClick={() =>
                                                onUpdateEntity(selectedEntity.id, (ent) => ({
                                                    ...ent,
                                                    attributes: ent.attributes.filter((a) => a.id !== attr.id),
                                                }))
                                            }
                                            style={deleteIconBtnStyle}
                                        >
                                            <i className="ti ti-x"></i>
                                        </button>
                                    </div>

                                    <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                                        <select
                                            title="Type"
                                            value={attr.type}
                                            onChange={(e) => {
                                                const nextType = e.target.value as SqlAttributeType;
                                                updateEntityAttr(attr.id, (a) => ({
                                                    ...a,
                                                    type: nextType,
                                                    isAutoIncrement: INTEGER_TYPES.includes(nextType) ? a.isAutoIncrement : false,
                                                    isUnsigned: NUMERIC_TYPES.includes(nextType) ? a.isUnsigned : false,
                                                }));
                                            }}
                                            style={{
                                                ...inputStyle,
                                                flex: 1,
                                                minWidth: 0,
                                                padding: "5px 6px",
                                                fontSize: 12,
                                                fontFamily: "monospace",
                                            }}
                                        >
                                            {SQL_TYPES.map((t) => (
                                                <option key={t} value={t}>
                                                    {t}
                                                </option>
                                            ))}
                                        </select>

                                    </div>
                                    <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                                        {/* Bouton PK */}
                                        <button
                                            type="button"
                                            title="Clé primaire (PRIMARY KEY)"
                                            onClick={() =>
                                                updateEntityAttr(attr.id, (a) => {
                                                    const nextPk = !a.isPrimaryKey;
                                                    return {
                                                        ...a,
                                                        isPrimaryKey: nextPk,
                                                        isNullable: nextPk ? false : a.isNullable,
                                                        isUnique: nextPk ? false : a.isUnique,
                                                    };
                                                })
                                            }
                                            style={toggleChipStyle(attr.isPrimaryKey, "#2563eb")}
                                        >
                                            <i className="ti ti-key" aria-label={"hidden"}></i>
                                        </button>

                                        {/* Bouton NN (NOT NULL) */}
                                        <button
                                            type="button"
                                            title="Obligatoire (NOT NULL)"
                                            disabled={attr.isPrimaryKey}
                                            onClick={() =>
                                                updateEntityAttr(attr.id, (a) => ({
                                                    ...a,
                                                    isNullable: !a.isNullable,
                                                }))
                                            }
                                            style={{
                                                ...toggleChipStyle(!attr.isNullable, "#d97706"),
                                                opacity: attr.isPrimaryKey ? 0.65 : 1,
                                                cursor: attr.isPrimaryKey ? "not-allowed" : "pointer",
                                            }}
                                        >
                                            <i className="ti ti-forbid-2" aria-label={"hidden"}></i>
                                        </button>

                                        {/* Bouton UQ (Unique) */}
                                        <button
                                            type="button"
                                            title="Unique (UQ)"
                                            disabled={attr.isPrimaryKey}
                                            onClick={() => updateEntityAttr(attr.id, (a) => ({
                                                ...a, isUnique: !a.isUnique })
                                            )}
                                            style={{
                                                ...toggleChipStyle(!attr.isUnique, "#d97706"),
                                                opacity: attr.isPrimaryKey ? 0.65 : 1,
                                                cursor: attr.isPrimaryKey ? "not-allowed" : "pointer",
                                            }}
                                        >
                                            <i className="ti ti-diamond" aria-label={"hidden"}></i>
                                        </button>

                                        <button
                                            type="button"
                                            disabled={!isInteger}
                                            title={!isInteger ? "Disponible uniquement pour INT / BIGINT" : "AUTO_INCREMENT / SERIAL"}
                                            onClick={() =>
                                                updateEntityAttr(attr.id, (a) => ({ ...a, isAutoIncrement: !a.isAutoIncrement }))
                                            }
                                            style={{
                                                ...toggleChipStyle(!attr.isAutoIncrement, "#d97706"),
                                                opacity: isInteger ? 1 : 0.4,
                                                cursor: isInteger ? "pointer" : "not-allowed",
                                            }}
                                        >
                                            <i className="ti ti-sort-ascending-numbers"></i>
                                        </button>

                                        <button
                                            type="button"
                                            disabled={!isNumeric}
                                            title={!isNumeric ? "Disponible uniquement pour les types numériques" : "UNSIGNED"}
                                            onClick={() =>
                                                updateEntityAttr(attr.id, (a) => ({ ...a, isUnsigned: !a.isUnsigned }))
                                            }
                                            style={{
                                                ...toggleChipStyle(!attr.isUnsigned, "#d97706"),
                                                opacity: isNumeric ? 1 : 0.4,
                                                cursor: isNumeric ? "pointer" : "not-allowed",
                                            }}
                                        >
                                            <i className="ti ti-plus-minus"></i>
                                        </button>

                                        {/* Bouton plus (Options supplémentaires) */}
                                        <button
                                            type="button"
                                            title="Contraintes et options SQL avancées"
                                            onClick={() => setOpenOptionsAttrId(isOptionsOpen ? null : attr.id)}
                                            style={{
                                                ...toggleChipStyle(isOptionsOpen || hasAdvancedOptions, "#27272a"),
                                                position: "relative",
                                                letterSpacing: 1,
                                            }}
                                        >
                                            <i className="ti ti-dots" aria-label={"hidden"}></i>
                                        </button>
                                    </div>

                                    {/* Panneau dépliable des options avancées */}
                                    {isOptionsOpen && (
                                        <div
                                            style={{
                                                marginTop: 6,
                                                borderRadius: 6,
                                                display: "flex",
                                                flexDirection: "column",
                                                gap: 10,
                                            }}
                                        >
                                            {/* Valeur par défaut */}
                                            <div style={{display: "flex",flexDirection:"column",gap:"0.2rem"}}>
                                                <label style={subLabelStyle}>Valeur par défaut (DEFAULT)</label>
                                                <input
                                                    placeholder="ex: 0, 'actif', CURRENT_TIMESTAMP"
                                                    value={attr.defaultValue ?? ""}
                                                    onChange={(e) =>
                                                        updateEntityAttr(attr.id, (a) => ({ ...a, defaultValue: e.target.value }))
                                                    }
                                                    style={{ ...inputStyle, fontSize: 12, padding: "5px 8px", fontFamily: "monospace" }}
                                                />
                                            </div>

                                            {/* Expression de vérification */}
                                            <div>
                                                <label style={subLabelStyle}>Expression de vérification (CHECK)</label>
                                                <input
                                                    placeholder={`ex: ${attr.name} > 0`}
                                                    value={attr.checkExpression ?? ""}
                                                    onChange={(e) =>
                                                        updateEntityAttr(attr.id, (a) => ({ ...a, checkExpression: e.target.value }))
                                                    }
                                                    style={{ ...inputStyle, fontSize: 12, padding: "5px 8px", fontFamily: "monospace" }}
                                                />
                                            </div>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </>
            )}

            {selectedAssoc && (
                <>
                    <div style={sectionCardStyle}>
                        <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr", gap: 8 }}>
                            <div>
                                <label style={labelStyle}>Association</label>
                                <input
                                    value={selectedAssoc.name}
                                    onChange={(e) => onUpdateAssociation(selectedAssoc.id, (a) => ({ ...a, name: e.target.value }))}
                                    style={inputStyle}
                                />
                            </div>
                            <div>
                                <label style={labelStyle}>Alias SQL</label>
                                <input
                                    placeholder="ex: rel_cmd"
                                    value={selectedAssoc.alias ?? ""}
                                    onChange={(e) => onUpdateAssociation(selectedAssoc.id, (a) => ({ ...a, alias: e.target.value }))}
                                    style={{ ...inputStyle, color: "#c4b5fd" }}
                                />
                            </div>
                        </div>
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
                                    style={primarySmallBtnStyle}
                                >
                                    + Lien
                                </button>
                            )}
                        </div>

                        {selectedAssoc.links.map((link) => (
                            <div
                                key={link.id}
                                style={{
                                    padding: 8,
                                    borderRadius: 8,
                                    background: "#18181b",
                                    border: "1px solid #27272a",
                                    display: "flex",
                                    flexDirection: "column",
                                    gap: 6,
                                }}
                            >
                                <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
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
                                        style={{ ...inputStyle, width: 66, fontSize: 12, color: "#fbbf24", fontWeight: 700, padding: "5px 4px" }}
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
                                        style={deleteIconBtnStyle}
                                    >
                                        ✕
                                    </button>
                                </div>

                                {link.cardinality === "1,1" && (
                                    <label style={{ fontSize: 11, color: "#fbbf24", display: "flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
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
                                        Identification relative
                                    </label>
                                )}
                            </div>
                        ))}
                    </div>

                    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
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
                                style={primarySmallBtnStyle}
                            >
                                + Attribut
                            </button>
                        </div>

                        {selectedAssoc.attributes.map((attr: McdAttribute) => (
                            <div
                                key={attr.id}
                                style={{
                                    padding: 8,
                                    borderRadius: 8,
                                    background: "#18181b",
                                    border: "1px solid #27272a",
                                    display: "flex",
                                    flexDirection: "column",
                                    gap: 6,
                                }}
                            >
                                <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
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
                                        style={{ ...inputStyle, flex: 1, fontSize: 12, padding: "5px 7px" }}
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
                                        style={{ ...inputStyle, width: 105, fontSize: 11, padding: "5px 4px", fontFamily: "monospace" }}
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
                                        style={deleteIconBtnStyle}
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
                                    style={{ ...inputStyle, fontSize: 11, padding: "4px 7px", color: "#93c5fd" }}
                                />
                            </div>
                        ))}
                    </div>
                </>
            )}

            {selectedInheritance && (
                <div style={{ ...sectionCardStyle, display: "flex", flexDirection: "column", gap: 12 }}>
                    <div>
                        <label style={labelStyle}>Entité Mère</label>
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
                        <label style={labelStyle}>Contrainte</label>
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
                            <option value="XT">XT — Partition</option>
                            <option value="X">X — Disjonction</option>
                            <option value="T">T — Totalité</option>
                            <option value="NONE">Aucune contrainte</option>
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
                        <label style={labelStyle}>Entités Filles</label>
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
                </div>
            )}
        </div>
    );
}

const sectionCardStyle: CSSProperties = {
    padding: 10,
    borderRadius: 8,
    background: "#18181b",
    border: "1px solid #27272a",
};

const primarySmallBtnStyle: CSSProperties = {
    padding: "4px 10px",
    borderRadius: 6,
    border: "none",
    background: "#2563eb",
    color: "#fff",
    fontSize: 12,
    fontWeight: 600,
    cursor: "pointer",
};

const deleteIconBtnStyle: CSSProperties = {
    width: 24,
    height: 24,
    borderRadius: 5,
    border: "none",
    background: "transparent",
    color: "#f44d4d",
    cursor: "pointer",
    display: "grid",
    placeItems: "center",
    fontSize: 12,
    flexShrink: 0,
};

const toggleChipStyle = (active: boolean, activeBg: string): CSSProperties => ({
    height: 30,
    width:30,
    padding: "0 7px",
    borderRadius: 5,
    border: `1px solid ${active ? "transparent" : "#3f3f46"}`,
    background: active ? activeBg : "#27272a",
    color: active ? "#fff" : "#a1a1aa",
    fontSize: 15,
    fontWeight: 700,
    cursor: "pointer",
    flexShrink: 0,
    transition: "all 0.12s ease",
});

const labelStyle: CSSProperties = {
    display: "block",
    fontSize: 11,
    fontWeight: 700,
    textTransform: "uppercase",
    letterSpacing: "0.03em",
    color: "#a1a1aa",
    marginBottom: 6,
};

const subLabelStyle: CSSProperties = {
    display: "block",
    fontSize: 11,
    fontWeight: 600,
    color: "#a1a1aa",
    marginBottom: 4,
};

const inputStyle: CSSProperties = {
    width: "100%",
    boxSizing: "border-box",
    padding: "6px 8px",
    borderRadius: 6,
    border: "1px solid #3f3f46",
    background: "#09090b",
    color: "#fff",
    fontSize: 13,
};