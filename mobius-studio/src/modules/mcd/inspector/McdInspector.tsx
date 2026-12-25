import {
    useState,
    useEffect,
    useRef,
    type CSSProperties,
    type InputHTMLAttributes,
    type TextareaHTMLAttributes,
} from "react";
import type {
    McdEntity,
    McdAssociation,
    McdInheritance,
    McdCifConstraint,
    McdCommentNote,
    McdAttribute,
    Cardinality,
    SqlBaseType,
    InheritanceConstraint,
    InheritanceStrategy,
    CifKind,
    InterAssociationOperator,
} from "@/types/mcd.ts";
import {
    INTER_OPERATORS,
    INTER_OPERATOR_ORDER,
    commonEntityIds,
    normalizeCif,
    resolveInterAssociations,
    resolveInterScope,
    retargetCifKind,
} from "../constants/cifMeta";
import { formatAttributeSqlType } from "../generator/sqlGenerator.ts";

const BASE_SQL_TYPES: SqlBaseType[] = [
    "INT",
    "BIGINT",
    "SMALLINT",
    "VARCHAR",
    "CHAR",
    "TEXT",
    "BOOLEAN",
    "DATE",
    "DATETIME",
    "TIMESTAMP",
    "DECIMAL",
    "FLOAT",
];

const NUMERIC_BASES: SqlBaseType[] = ["INT", "BIGINT", "SMALLINT", "DECIMAL", "FLOAT"];
const INTEGER_BASES: SqlBaseType[] = ["INT", "BIGINT", "SMALLINT"];
const LENGTH_BASES: SqlBaseType[] = ["VARCHAR", "CHAR"];
const PRECISION_BASES: SqlBaseType[] = ["DECIMAL", "FLOAT"];

const CARDINALITIES: Cardinality[] = ["0,1", "1,1", "0,n", "1,n"];

const COMMENT_COLORS = ["#eab308", "#38bdf8", "#a855f7", "#22c55e", "#f43f5e"];

const uid = () => Math.random().toString(36).slice(2, 9);

const extractBaseType = (fullType: string): SqlBaseType => {
    const base = fullType.split("(")[0].trim().toUpperCase() as SqlBaseType;
    return BASE_SQL_TYPES.includes(base) ? base : "VARCHAR";
};

interface DebouncedInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "onChange" | "value"> {
    value: string;
    onChangeValue: (val: string) => void;
    delay?: number;
}

function DebouncedInput({ value, onChangeValue, delay = 300, onBlur, ...rest }: DebouncedInputProps) {
    const [localValue, setLocalValue] = useState(value);
    const timerRef = useRef<number | null>(null);
    const isTypingRef = useRef(false);

    useEffect(() => {
        if (!isTypingRef.current) {
            setLocalValue(value);
        }
    }, [value]);

    useEffect(() => {
        return () => {
            if (timerRef.current !== null) {
                window.clearTimeout(timerRef.current);
            }
        };
    }, []);

    const flush = (val: string) => {
        if (timerRef.current !== null) {
            window.clearTimeout(timerRef.current);
            timerRef.current = null;
        }
        isTypingRef.current = false;
        if (val !== value) {
            onChangeValue(val);
        }
    };

    return (
        <input
            {...rest}
            value={localValue}
            onChange={(e) => {
                const next = e.target.value;
                setLocalValue(next);
                isTypingRef.current = true;
                if (timerRef.current !== null) {
                    window.clearTimeout(timerRef.current);
                }
                timerRef.current = window.setTimeout(() => flush(next), delay);
            }}
            onBlur={(e) => {
                flush(localValue);
                onBlur?.(e);
            }}
        />
    );
}

interface DebouncedTextareaProps extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "onChange" | "value"> {
    value: string;
    onChangeValue: (val: string) => void;
    delay?: number;
}

function DebouncedTextarea({ value, onChangeValue, delay = 300, onBlur, ...rest }: DebouncedTextareaProps) {
    const [localValue, setLocalValue] = useState(value);
    const timerRef = useRef<number | null>(null);
    const isTypingRef = useRef(false);

    useEffect(() => {
        if (!isTypingRef.current) {
            setLocalValue(value);
        }
    }, [value]);

    useEffect(() => {
        return () => {
            if (timerRef.current !== null) {
                window.clearTimeout(timerRef.current);
            }
        };
    }, []);

    const flush = (val: string) => {
        if (timerRef.current !== null) {
            window.clearTimeout(timerRef.current);
            timerRef.current = null;
        }
        isTypingRef.current = false;
        if (val !== value) {
            onChangeValue(val);
        }
    };

    return (
        <textarea
            {...rest}
            value={localValue}
            onChange={(e) => {
                const next = e.target.value;
                setLocalValue(next);
                isTypingRef.current = true;
                if (timerRef.current !== null) {
                    window.clearTimeout(timerRef.current);
                }
                timerRef.current = window.setTimeout(() => flush(next), delay);
            }}
            onBlur={(e) => {
                flush(localValue);
                onBlur?.(e);
            }}
        />
    );
}

interface McdInspectorProps {
    entities: McdEntity[];
    associations: McdAssociation[];
    selectedEntity: McdEntity | null;
    selectedAssoc: McdAssociation | null;
    selectedInheritance: McdInheritance | null;
    selectedCif: McdCifConstraint | null;
    selectedComment: McdCommentNote | null;
    onUpdateEntity: (id: string, updater: (e: McdEntity) => McdEntity) => void;
    onUpdateAssociation: (id: string, updater: (a: McdAssociation) => McdAssociation) => void;
    onUpdateInheritance: (id: string, updater: (i: McdInheritance) => McdInheritance) => void;
    onUpdateCif: (id: string, updater: (c: McdCifConstraint) => McdCifConstraint) => void;
    onUpdateComment: (id: string, updater: (c: McdCommentNote) => McdCommentNote) => void;
}

export function McdInspector({
                                 entities,
                                 associations,
                                 selectedEntity,
                                 selectedAssoc,
                                 selectedInheritance,
                                 selectedCif,
                                 selectedComment,
                                 onUpdateEntity,
                                 onUpdateAssociation,
                                 onUpdateInheritance,
                                 onUpdateCif,
                                 onUpdateComment,
                             }: McdInspectorProps) {
    const [openOptionsAttrId, setOpenOptionsAttrId] = useState<string | null>(null);

    if (!selectedEntity && !selectedAssoc && !selectedInheritance && !selectedCif && !selectedComment) {
        return (
            <div style={{ flex: 1, padding: 16 }}>
                <p style={{ color: "#71717a", fontSize: 13, lineHeight: 1.5, margin: 0 }}>
                    Cliquez sur une entité, une association, un héritage, une contrainte CIF ou un commentaire sur le canvas pour modifier ses propriétés.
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
            {/* ======================== ENTITÉ ======================== */}
            {selectedEntity && (
                <>
                    <div style={sectionCardStyle}>
                        <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr", gap: 8 }}>
                            <div>
                                <label style={labelStyle}>Entité</label>
                                <DebouncedInput
                                    value={selectedEntity.name}
                                    onChangeValue={(val) => onUpdateEntity(selectedEntity.id, (ent) => ({ ...ent, name: val }))}
                                    style={inputStyle}
                                />
                            </div>
                            <div>
                                <label style={labelStyle}>Alias</label>
                                <DebouncedInput
                                    placeholder="ex: cli"
                                    value={selectedEntity.alias ?? ""}
                                    onChangeValue={(val) => onUpdateEntity(selectedEntity.id, (ent) => ({ ...ent, alias: val }))}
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
                                                length: 255,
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
                            const baseType = extractBaseType(attr.type);
                            const isNumeric = NUMERIC_BASES.includes(baseType);
                            const isInteger = INTEGER_BASES.includes(baseType);
                            const hasLength = LENGTH_BASES.includes(baseType);
                            const hasPrecision = PRECISION_BASES.includes(baseType);

                            const currentLength =
                                attr.length ?? (Number(attr.type.match(/\((\d+)\)/)?.[1]) || 255);
                            const currentPrecision =
                                attr.precision ?? (Number(attr.type.match(/\((\d+)/)?.[1]) || 10);
                            const currentScale =
                                attr.scale ?? (Number(attr.type.match(/,\s*(\d+)\)/)?.[1]) || 2);

                            const hasExtraTextOptions = Boolean(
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
                                        border: `1px solid ${attr.isPrimaryKey ? "rgba(37, 99, 235, 0.45)" : "#27272a"}`,
                                        display: "flex",
                                        flexDirection: "column",
                                        gap: 8,
                                    }}
                                >
                                    <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                                        <DebouncedInput
                                            title="Nom de l'attribut"
                                            placeholder="Nom"
                                            value={attr.name}
                                            onChangeValue={(val) => updateEntityAttr(attr.id, (a) => ({ ...a, name: val }))}
                                            style={{ ...inputStyle, flex: 1.3, fontWeight: 600, padding: "5px 8px" }}
                                        />
                                        <DebouncedInput
                                            title="Alias de l'attribut"
                                            placeholder="Alias"
                                            value={attr.alias ?? ""}
                                            onChangeValue={(val) => updateEntityAttr(attr.id, (a) => ({ ...a, alias: val }))}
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

                                    {/* Sélecteur de type + Longueur / Précision */}
                                    <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                                        <select
                                            title="Type SQL"
                                            value={baseType}
                                            onChange={(e) => {
                                                const nextBase = e.target.value as SqlBaseType;
                                                const nextLength = LENGTH_BASES.includes(nextBase) ? (attr.length ?? 255) : undefined;
                                                const nextPrecision = PRECISION_BASES.includes(nextBase) ? (attr.precision ?? 10) : undefined;
                                                const nextScale = PRECISION_BASES.includes(nextBase) ? (attr.scale ?? 2) : undefined;

                                                const formatted = formatAttributeSqlType({
                                                    type: nextBase,
                                                    length: nextLength,
                                                    precision: nextPrecision,
                                                    scale: nextScale,
                                                });

                                                updateEntityAttr(attr.id, (a) => ({
                                                    ...a,
                                                    type: formatted,
                                                    length: nextLength,
                                                    precision: nextPrecision,
                                                    scale: nextScale,
                                                    isAutoIncrement: INTEGER_BASES.includes(nextBase) ? a.isAutoIncrement : false,
                                                    isUnsigned: NUMERIC_BASES.includes(nextBase) ? a.isUnsigned : false,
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
                                            {BASE_SQL_TYPES.map((t) => (
                                                <option key={t} value={t}>
                                                    {t}
                                                </option>
                                            ))}
                                        </select>

                                        {hasLength && (
                                            <input
                                                type="number"
                                                min={1}
                                                max={65535}
                                                title="Longueur (ex: 255)"
                                                placeholder="Long."
                                                value={currentLength}
                                                onChange={(e) => {
                                                    const len = Math.max(1, Number(e.target.value) || 1);
                                                    updateEntityAttr(attr.id, (a) => ({
                                                        ...a,
                                                        length: len,
                                                        type: `${baseType}(${len})`,
                                                    }));
                                                }}
                                                style={{
                                                    ...inputStyle,
                                                    width: 72,
                                                    padding: "5px 6px",
                                                    fontSize: 12,
                                                    fontFamily: "monospace",
                                                    textAlign: "center",
                                                }}
                                            />
                                        )}

                                        {hasPrecision && (
                                            <>
                                                <input
                                                    type="number"
                                                    min={1}
                                                    max={65}
                                                    title="Précision totale (ex: 10)"
                                                    placeholder="Préc."
                                                    value={currentPrecision}
                                                    onChange={(e) => {
                                                        const prec = Math.max(1, Number(e.target.value) || 1);
                                                        updateEntityAttr(attr.id, (a) => ({
                                                            ...a,
                                                            precision: prec,
                                                            scale: currentScale,
                                                            type: `${baseType}(${prec},${currentScale})`,
                                                        }));
                                                    }}
                                                    style={{
                                                        ...inputStyle,
                                                        width: 54,
                                                        padding: "5px 4px",
                                                        fontSize: 12,
                                                        fontFamily: "monospace",
                                                        textAlign: "center",
                                                    }}
                                                />
                                                <input
                                                    type="number"
                                                    min={0}
                                                    max={30}
                                                    title="Décimales / Échelle (ex: 2)"
                                                    placeholder="Déc."
                                                    value={currentScale}
                                                    onChange={(e) => {
                                                        const sc = Math.max(0, Number(e.target.value) || 0);
                                                        updateEntityAttr(attr.id, (a) => ({
                                                            ...a,
                                                            precision: currentPrecision,
                                                            scale: sc,
                                                            type: `${baseType}(${currentPrecision},${sc})`,
                                                        }));
                                                    }}
                                                    style={{
                                                        ...inputStyle,
                                                        width: 50,
                                                        padding: "5px 4px",
                                                        fontSize: 12,
                                                        fontFamily: "monospace",
                                                        textAlign: "center",
                                                    }}
                                                />
                                            </>
                                        )}
                                    </div>

                                    {/* Barre d'options rapides */}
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
                                                        isUnique: nextPk ? true : a.isUnique,
                                                    };
                                                })
                                            }
                                            style={toggleChipStyle(attr.isPrimaryKey, "#2563eb")}
                                        >
                                            <i className="ti ti-key" aria-hidden="true"></i>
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
                                                opacity: attr.isPrimaryKey ? 0.55 : 1,
                                                cursor: attr.isPrimaryKey ? "not-allowed" : "pointer",
                                            }}
                                        >
                                            <i className="ti ti-circle-off" aria-hidden="true"></i>
                                        </button>

                                        {/* Bouton UQ (Unique) */}
                                        <button
                                            type="button"
                                            title="Unique (UNIQUE)"
                                            disabled={attr.isPrimaryKey}
                                            onClick={() =>
                                                updateEntityAttr(attr.id, (a) => ({
                                                    ...a,
                                                    isUnique: !a.isUnique,
                                                }))
                                            }
                                            style={{
                                                ...toggleChipStyle(attr.isPrimaryKey || Boolean(attr.isUnique), "#0891b2"),
                                                opacity: attr.isPrimaryKey ? 0.55 : 1,
                                                cursor: attr.isPrimaryKey ? "not-allowed" : "pointer",
                                            }}
                                        >
                                            <i className="ti ti-diamond" aria-hidden="true"></i>
                                        </button>

                                        {/* Bouton Auto-incrément */}
                                        <button
                                            type="button"
                                            disabled={!isInteger}
                                            title={!isInteger ? "Disponible uniquement pour INT / BIGINT / SMALLINT" : "Auto-incrément (AUTO_INCREMENT / SERIAL)"}
                                            onClick={() =>
                                                updateEntityAttr(attr.id, (a) => ({ ...a, isAutoIncrement: !a.isAutoIncrement }))
                                            }
                                            style={{
                                                ...toggleChipStyle(Boolean(attr.isAutoIncrement), "#16a34a"),
                                                opacity: isInteger ? 1 : 0.35,
                                                cursor: isInteger ? "pointer" : "not-allowed",
                                            }}
                                        >
                                            <i className="ti ti-sort-ascending-numbers" aria-hidden="true"></i>
                                        </button>

                                        {/* Bouton Unsigned */}
                                        <button
                                            type="button"
                                            disabled={!isNumeric}
                                            title={!isNumeric ? "Disponible uniquement pour les types numériques" : "Non signé (UNSIGNED)"}
                                            onClick={() =>
                                                updateEntityAttr(attr.id, (a) => ({ ...a, isUnsigned: !a.isUnsigned }))
                                            }
                                            style={{
                                                ...toggleChipStyle(Boolean(attr.isUnsigned), "#7c3aed"),
                                                opacity: isNumeric ? 1 : 0.35,
                                                cursor: isNumeric ? "pointer" : "not-allowed",
                                            }}
                                        >
                                            <i className="ti ti-plus-minus" aria-hidden="true"></i>
                                        </button>

                                        {/* Bouton plus (DEFAULT / CHECK) */}
                                        <button
                                            type="button"
                                            title="Valeur par défaut et expression de vérification"
                                            onClick={() => setOpenOptionsAttrId(isOptionsOpen ? null : attr.id)}
                                            style={{
                                                ...toggleChipStyle(isOptionsOpen || hasExtraTextOptions, "#3f3f46"),
                                                position: "relative",
                                                marginLeft: "auto",
                                            }}
                                        >
                                            <i className="ti ti-dots" aria-hidden="true"></i>
                                            {hasExtraTextOptions && !isOptionsOpen && (
                                                <span
                                                    style={{
                                                        position: "absolute",
                                                        top: 3,
                                                        right: 3,
                                                        width: 5,
                                                        height: 5,
                                                        borderRadius: "50%",
                                                        background: "#38bdf8",
                                                    }}
                                                />
                                            )}
                                        </button>
                                    </div>

                                    {isOptionsOpen && (
                                        <div
                                            style={{
                                                marginTop: 4,
                                                paddingTop: 8,
                                                borderTop: "1px solid #27272a",
                                                display: "flex",
                                                flexDirection: "column",
                                                gap: 10,
                                            }}
                                        >
                                            <div style={{ display: "flex", flexDirection: "column", gap: "0.2rem" }}>
                                                <label style={subLabelStyle}>Valeur par défaut (DEFAULT)</label>
                                                <DebouncedInput
                                                    placeholder="ex: 0, 'actif', CURRENT_TIMESTAMP"
                                                    value={attr.defaultValue ?? ""}
                                                    onChangeValue={(val) =>
                                                        updateEntityAttr(attr.id, (a) => ({ ...a, defaultValue: val }))
                                                    }
                                                    style={{ ...inputStyle, fontSize: 12, padding: "5px 8px", fontFamily: "monospace" }}
                                                />
                                            </div>

                                            <div style={{ display: "flex", flexDirection: "column", gap: "0.2rem" }}>
                                                <label style={subLabelStyle}>Expression de vérification (CHECK)</label>
                                                <DebouncedInput
                                                    placeholder={`ex: ${attr.name} > 0`}
                                                    value={attr.checkExpression ?? ""}
                                                    onChangeValue={(val) =>
                                                        updateEntityAttr(attr.id, (a) => ({ ...a, checkExpression: val }))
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

            {/* ======================== ASSOCIATION ======================== */}
            {selectedAssoc && (
                <>
                    <div style={sectionCardStyle}>
                        <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr", gap: 8 }}>
                            <div>
                                <label style={labelStyle}>Association</label>
                                <DebouncedInput
                                    value={selectedAssoc.name}
                                    onChangeValue={(val) => onUpdateAssociation(selectedAssoc.id, (a) => ({ ...a, name: val }))}
                                    style={inputStyle}
                                />
                            </div>
                            <div>
                                <label style={labelStyle}>Alias</label>
                                <DebouncedInput
                                    placeholder="ex: rel_cmd"
                                    value={selectedAssoc.alias ?? ""}
                                    onChangeValue={(val) => onUpdateAssociation(selectedAssoc.id, (a) => ({ ...a, alias: val }))}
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
                                    <DebouncedInput
                                        value={attr.name}
                                        onChangeValue={(val) =>
                                            onUpdateAssociation(selectedAssoc.id, (a) => ({
                                                ...a,
                                                attributes: a.attributes.map((x) =>
                                                    x.id === attr.id ? { ...x, name: val } : x
                                                ),
                                            }))
                                        }
                                        style={{ ...inputStyle, flex: 1, fontSize: 12, padding: "5px 7px" }}
                                    />
                                    <select
                                        value={extractBaseType(attr.type)}
                                        onChange={(e) =>
                                            onUpdateAssociation(selectedAssoc.id, (a) => ({
                                                ...a,
                                                attributes: a.attributes.map((x) =>
                                                    x.id === attr.id
                                                        ? { ...x, type: formatAttributeSqlType({ type: e.target.value }) }
                                                        : x
                                                ),
                                            }))
                                        }
                                        style={{ ...inputStyle, width: 105, fontSize: 11, padding: "5px 4px", fontFamily: "monospace" }}
                                    >
                                        {BASE_SQL_TYPES.map((t) => (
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
                                <DebouncedInput
                                    placeholder="Alias colonne SQL"
                                    value={attr.alias ?? ""}
                                    onChangeValue={(val) =>
                                        onUpdateAssociation(selectedAssoc.id, (a) => ({
                                            ...a,
                                            attributes: a.attributes.map((x) =>
                                                x.id === attr.id ? { ...x, alias: val } : x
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

            {/* ======================== HÉRITAGE ======================== */}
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

            {/* ======================== CONTRAINTE CIF ======================== */}
            {selectedCif && (() => {
                const cif = normalizeCif(selectedCif);
                const patch = (fn: (c: McdCifConstraint) => McdCifConstraint) =>
                    onUpdateCif(selectedCif.id, (c) => fn(normalizeCif(c)));

                // ---- CIF sur association ----
                const assoc = associations.find((a) => a.id === cif.associationIds[0]);
                const legEntities = Array.from(new Set((assoc?.links ?? []).map((l) => l.entityId)))
                    .map((id) => entities.find((e) => e.id === id))
                    .filter((e): e is McdEntity => Boolean(e));

                type Role = "source" | "target" | "none";
                const roleOf = (id: string): Role =>
                    cif.targetEntityId === id ? "target" : cif.entityIds.includes(id) ? "source" : "none";
                const setRole = (id: string, role: Role) =>
                    patch((c) => {
                        const sources = c.entityIds.filter((x) => x !== id);
                        if (role === "source") return { ...c, entityIds: [...sources, id], targetEntityId: c.targetEntityId === id ? undefined : c.targetEntityId };
                        if (role === "target") return { ...c, entityIds: sources, targetEntityId: id };
                        return { ...c, entityIds: sources, targetEntityId: c.targetEntityId === id ? undefined : c.targetEntityId };
                    });

                // ---- Contrainte inter-associations ----
                const operator: InterAssociationOperator = cif.operator ?? "X";
                const chosenAssocs = resolveInterAssociations(cif, associations);
                const common = chosenAssocs.length >= 2 ? commonEntityIds(chosenAssocs) : [];
                const scope = resolveInterScope(cif, chosenAssocs);

                const filterEntityIdsForAssocs = (prevEntityIds: string[], nextAssocIds: string[]) => {
                    const nextAssocs = resolveInterAssociations({ ...cif, associationIds: nextAssocIds }, associations);
                    if (nextAssocs.length < 2) return prevEntityIds;
                    const nextCommon = commonEntityIds(nextAssocs);
                    return prevEntityIds.filter((eid) => nextCommon.includes(eid));
                };

                const toggleAssoc = (id: string, on: boolean) =>
                    patch((c) => {
                        const nextAssocIds = on
                            ? c.associationIds.includes(id)
                                ? c.associationIds
                                : [...c.associationIds, id]
                            : c.associationIds.filter((x) => x !== id);
                        return {
                            ...c,
                            associationIds: nextAssocIds,
                            entityIds: filterEntityIdsForAssocs(c.entityIds, nextAssocIds),
                        };
                    });

                const cardinalityConflict = (() => {
                    if (chosenAssocs.length < 2 || scope.length === 0) return null;
                    if (operator === "X" || operator === "XT") {
                        const mandatoryCount = scope.some((pid) => {
                            const count = chosenAssocs.filter((a) =>
                                a.links.some((l) => l.entityId === pid && l.cardinality.startsWith("1"))
                            ).length;
                            return count >= 2;
                        });
                        if (mandatoryCount) {
                            return `Attention : une entité pivot a une cardinalité minimale 1 sur au moins deux associations en exclusion (${operator}), ce qui est contradictoire.`;
                        }
                    }
                    return null;
                })();

                const hint = (text: string, warn = false) => (
                    <p style={{ margin: 0, fontSize: 12, color: warn ? "#fbbf24" : "#a1a1aa" }}>{text}</p>
                );

                return (
                    <div style={{ ...sectionCardStyle, display: "flex", flexDirection: "column", gap: 12 }}>
                        <div>
                            <label style={labelStyle}>Type de contrainte</label>
                            <select
                                value={cif.kind}
                                onChange={(e) => onUpdateCif(selectedCif.id, (c) => retargetCifKind(normalizeCif(c), e.target.value as CifKind))}
                                style={inputStyle}
                            >
                                <option value="CIF_UNICITE">CIF sur association (unicité)</option>
                                <option value="CIF_INTER_RELATION">Contrainte inter-associations</option>
                                {cif.kind === "CIF_SPECIALISATION" && (
                                    <option value="CIF_SPECIALISATION">CIF sur spécialisation (obsolète)</option>
                                )}
                            </select>
                        </div>

                        <div>
                            <label style={labelStyle}>Nom / Code contrainte</label>
                            <DebouncedInput
                                placeholder="ex: cif_vente"
                                value={cif.name}
                                onChangeValue={(val) => patch((c) => ({ ...c, name: val }))}
                                style={inputStyle}
                            />
                        </div>

                        {cif.kind === "CIF_SPECIALISATION" &&
                            hint("Obsolète : réglez X / T / XT directement sur l'héritage (rond d'héritage), ou changez le type de cette contrainte.", true)}

                        {/* ---------- CIF sur association ---------- */}
                        {cif.kind === "CIF_UNICITE" && (
                            <>
                                {hint("Pointillé vers l'association, traits pleins vers les entités sources, flèche vers l'entité cible. Sur le canvas : cliquez l'association, puis cliquez une entité 1 fois = source, 2 fois = cible, 3 fois = retirer.")}

                                <div>
                                    <label style={labelStyle}>Association (trait pointillé)</label>
                                    <select
                                        value={cif.associationIds[0] ?? ""}
                                        onChange={(e) =>
                                            patch((c) => ({ ...c, associationIds: e.target.value ? [e.target.value] : [], entityIds: [], targetEntityId: undefined }))
                                        }
                                        style={inputStyle}
                                    >
                                        <option value="">— choisir une association —</option>
                                        {associations.map((a) => (
                                            <option key={a.id} value={a.id}>
                                                {a.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                {assoc && (
                                    <div>
                                        <label style={labelStyle}>Entités de l'association</label>
                                        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                                            {legEntities.map((ent) => (
                                                <div key={ent.id} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                                                    <span style={{ flex: 1, fontSize: 13 }}>{ent.name}</span>
                                                    <select
                                                        value={roleOf(ent.id)}
                                                        onChange={(e) => setRole(ent.id, e.target.value as Role)}
                                                        style={{ ...inputStyle, width: 170 }}
                                                    >
                                                        <option value="none">Non utilisée</option>
                                                        <option value="source">Source (trait plein)</option>
                                                        <option value="target">Cible (flèche)</option>
                                                    </select>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                                {assoc && (cif.entityIds.length === 0 || !cif.targetEntityId) &&
                                    hint("Il faut au moins une entité source et une entité cible.", true)}
                            </>
                        )}

                        {/* ---------- Contrainte inter-associations ---------- */}
                        {cif.kind === "CIF_INTER_RELATION" && (
                            <>
                                <div>
                                    <label style={labelStyle}>Opérateur</label>
                                    <select
                                        value={operator}
                                        onChange={(e) => {
                                            const op = e.target.value as InterAssociationOperator;
                                            patch((c) => ({ ...c, operator: op, associationIds: op === "I" ? c.associationIds.slice(0, 2) : c.associationIds }));
                                        }}
                                        style={inputStyle}
                                    >
                                        {INTER_OPERATOR_ORDER.map((op) => (
                                            <option key={op} value={op}>
                                                {INTER_OPERATORS[op].label}
                                            </option>
                                        ))}
                                    </select>
                                    <div style={{ marginTop: 6 }}>{hint(INTER_OPERATORS[operator].description)}</div>
                                </div>

                                {operator !== "I" ? (
                                    <div>
                                        <label style={labelStyle}>Associations reliées</label>
                                        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                                            {associations.length === 0 && hint("Aucune association dans le diagramme.", true)}
                                            {associations.map((a) => (
                                                <label key={a.id} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, cursor: "pointer" }}>
                                                    <input
                                                        type="checkbox"
                                                        checked={cif.associationIds.includes(a.id)}
                                                        onChange={(e) => toggleAssoc(a.id, e.target.checked)}
                                                    />
                                                    {a.name}
                                                </label>
                                            ))}
                                        </div>
                                    </div>
                                ) : (
                                    (["Association source", "Association cible (flèche)"] as const).map((label, idx) => {
                                        const otherId = cif.associationIds[idx === 0 ? 1 : 0] ?? "";
                                        return (
                                            <div key={label}>
                                                <label style={labelStyle}>{label}</label>
                                                <select
                                                    value={cif.associationIds[idx] ?? ""}
                                                    onChange={(e) =>
                                                        patch((c) => {
                                                            const next = [c.associationIds[0] ?? "", c.associationIds[1] ?? ""];
                                                            next[idx] = e.target.value;
                                                            const nextAssocIds =
                                                                !next[0] && !next[1]
                                                                    ? []
                                                                    : !next[1]
                                                                        ? [next[0]]
                                                                        : next;
                                                            return {
                                                                ...c,
                                                                associationIds: nextAssocIds,
                                                                entityIds: filterEntityIdsForAssocs(c.entityIds, nextAssocIds),
                                                            };
                                                        })
                                                    }
                                                    style={inputStyle}
                                                >
                                                    <option value="">— choisir —</option>
                                                    {associations.map((a) => (
                                                        <option key={a.id} value={a.id} disabled={a.id === otherId}>
                                                            {a.name}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                        );
                                    })
                                )}

                                {chosenAssocs.length >= 2 && (
                                    <div>
                                        <label style={labelStyle}>Portée (entités communes, traits pointillés)</label>
                                        {common.length === 0 ? (
                                            hint("Ces associations n'ont aucune entité en commun : la contrainte n'a pas de sens.", true)
                                        ) : (
                                            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                                                {common.map((id) => {
                                                    const ent = entities.find((e) => e.id === id);
                                                    const isChecked = scope.includes(id);
                                                    const isLast = isChecked && scope.length <= 1;
                                                    return (
                                                        <label
                                                            key={id}
                                                            title={isLast ? "Au moins une entité pivot est requise" : undefined}
                                                            style={{
                                                                display: "flex",
                                                                alignItems: "center",
                                                                gap: 8,
                                                                fontSize: 13,
                                                                cursor: isLast ? "not-allowed" : "pointer",
                                                                opacity: isLast ? 0.8 : 1,
                                                            }}
                                                        >
                                                            <input
                                                                type="checkbox"
                                                                checked={isChecked}
                                                                disabled={isLast}
                                                                onChange={(e) =>
                                                                    patch((c) => {
                                                                        if (!e.target.checked && scope.length <= 1) return c;
                                                                        return {
                                                                            ...c,
                                                                            entityIds: e.target.checked
                                                                                ? [...scope.filter((x) => x !== id), id]
                                                                                : scope.filter((x) => x !== id),
                                                                        };
                                                                    })
                                                                }
                                                            />
                                                            {ent?.name ?? id}
                                                        </label>
                                                    );
                                                })}
                                                {hint("Cas n°1 du cours : cochez Personne seule pour « même dans des cours différents », Personne + Cours pour « dans le même cours ».")}
                                            </div>
                                        )}
                                    </div>
                                )}

                                {cardinalityConflict && hint(cardinalityConflict, true)}

                                {chosenAssocs.length < 2 &&
                                    hint("Reliez au moins deux associations (cases ci-dessus, ou cliquez-les sur le canvas).", true)}
                            </>
                        )}

                        <div>
                            <label style={labelStyle}>Règle métier / Description</label>
                            <DebouncedTextarea
                                rows={3}
                                placeholder="Décrivez la contrainte..."
                                value={cif.description ?? ""}
                                onChangeValue={(val) => patch((c) => ({ ...c, description: val }))}
                                style={{ ...inputStyle, resize: "vertical", fontSize: 12 }}
                            />
                        </div>
                    </div>
                );
            })()}

            {/* ======================== COMMENTAIRE ======================== */}
            {selectedComment && (
                <div style={{ ...sectionCardStyle, display: "flex", flexDirection: "column", gap: 12 }}>
                    <div>
                        <label style={labelStyle}>Titre de la note</label>
                        <DebouncedInput
                            value={selectedComment.title}
                            onChangeValue={(val) => onUpdateComment(selectedComment.id, (c) => ({ ...c, title: val }))}
                            style={inputStyle}
                        />
                    </div>

                    <div>
                        <label style={labelStyle}>Contenu du commentaire</label>
                        <DebouncedTextarea
                            rows={4}
                            placeholder="Saisissez votre commentaire..."
                            value={selectedComment.content}
                            onChangeValue={(val) => onUpdateComment(selectedComment.id, (c) => ({ ...c, content: val }))}
                            style={{ ...inputStyle, resize: "vertical", fontSize: 12 }}
                        />
                    </div>

                    <div>
                        <label style={labelStyle}>Couleur</label>
                        <div style={{ display: "flex", gap: 8 }}>
                            {COMMENT_COLORS.map((col) => (
                                <button
                                    key={col}
                                    type="button"
                                    onClick={() => onUpdateComment(selectedComment.id, (c) => ({ ...c, color: col }))}
                                    style={{
                                        width: 24,
                                        height: 24,
                                        borderRadius: 6,
                                        border: selectedComment.color === col ? "2px solid #fff" : "1px solid #3f3f46",
                                        background: col,
                                        cursor: "pointer",
                                    }}
                                />
                            ))}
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
    width: 30,
    padding: 0,
    borderRadius: 5,
    border: `1px solid ${active ? "transparent" : "#3f3f46"}`,
    background: active ? activeBg : "#27272a",
    color: active ? "#fff" : "#a1a1aa",
    fontSize: 15,
    fontWeight: 700,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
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