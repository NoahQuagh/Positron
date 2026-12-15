import { Document, Page, Svg, Rect, Line, Text, Polygon, Circle, G } from "@react-pdf/renderer";
import type { MldTable, MldCartouche } from "../../../types/mcd";

interface MldPdfDocumentProps {
    tables: MldTable[];
    cartouche: MldCartouche;
    dialect: string;
}

const HEADER_HEIGHT = 16;
const ROW_HEIGHT = 11.5;
const SECTION_PAD = 3;

interface TableBox {
    table: MldTable;
    x: number;
    y: number;
    width: number;
    height: number;
    pkCols: MldTable["columns"];
    otherCols: MldTable["columns"];
    pkSeparatorY: number;
    cx: number;
    cy: number;
}

type Side = "top" | "bottom" | "left" | "right";

function getAnchorPoint(box: TableBox, side: Side, offsetRatio = 0.5): { x: number; y: number } {
    const clamped = Math.max(0.15, Math.min(0.85, offsetRatio));
    switch (side) {
        case "top":
            return { x: box.x + box.width * clamped, y: box.y };
        case "bottom":
            return { x: box.x + box.width * clamped, y: box.y + box.height };
        case "left":
            return { x: box.x, y: box.y + box.height * clamped };
        case "right":
            return { x: box.x + box.width, y: box.y + box.height * clamped };
    }
}

function chooseBestSides(from: TableBox, to: TableBox): { fromSide: Side; toSide: Side } {
    const dx = to.cx - from.cx;
    const dy = to.cy - from.cy;

    if (Math.abs(dy) >= Math.abs(dx) * 0.7) {
        return dy >= 0 ? { fromSide: "bottom", toSide: "top" } : { fromSide: "top", toSide: "bottom" };
    }
    return dx >= 0 ? { fromSide: "right", toSide: "left" } : { fromSide: "left", toSide: "right" };
}

/**
 * Dessine l'extrémité côté Enfant (FK) : Patte d'oie (Crow's foot) + cercle (nullable) ou barre (NOT NULL)
 */
function renderChildEndMarker(x: number, y: number, side: Side, isNullable: boolean) {
    const spread = 3.5;
    const depth = 6;
    const circleOffset = 8.5;

    switch (side) {
        case "top": // Le trait monte vers le haut depuis le bord haut de la boîte
            return (
                <G>
                    <Line x1={x} y1={y - depth} x2={x - spread} y2={y} stroke="#000000" strokeWidth={0.7} />
                    <Line x1={x} y1={y - depth} x2={x} y2={y} stroke="#000000" strokeWidth={0.7} />
                    <Line x1={x} y1={y - depth} x2={x + spread} y2={y} stroke="#000000" strokeWidth={0.7} />
                    {isNullable ? (
                        <Circle cx={x} cy={y - circleOffset} r={2.2} fill="#ffffff" stroke="#000000" strokeWidth={0.7} />
                    ) : (
                        <Line x1={x - 3} y1={y - circleOffset} x2={x + 3} y2={y - circleOffset} stroke="#000000" strokeWidth={0.7} />
                    )}
                </G>
            );
        case "bottom": // Le trait descend depuis le bord bas
            return (
                <G>
                    <Line x1={x} y1={y + depth} x2={x - spread} y2={y} stroke="#000000" strokeWidth={0.7} />
                    <Line x1={x} y1={y + depth} x2={x} y2={y} stroke="#000000" strokeWidth={0.7} />
                    <Line x1={x} y1={y + depth} x2={x + spread} y2={y} stroke="#000000" strokeWidth={0.7} />
                    {isNullable ? (
                        <Circle cx={x} cy={y + circleOffset} r={2.2} fill="#ffffff" stroke="#000000" strokeWidth={0.7} />
                    ) : (
                        <Line x1={x - 3} y1={y + circleOffset} x2={x + 3} y2={y + circleOffset} stroke="#000000" strokeWidth={0.7} />
                    )}
                </G>
            );
        case "left":
            return (
                <G>
                    <Line x1={x - depth} y1={y} x2={x} y2={y - spread} stroke="#000000" strokeWidth={0.7} />
                    <Line x1={x - depth} y1={y} x2={x} y2={y} stroke="#000000" strokeWidth={0.7} />
                    <Line x1={x - depth} y1={y} x2={x} y2={y + spread} stroke="#000000" strokeWidth={0.7} />
                    {isNullable ? (
                        <Circle cx={x - circleOffset} cy={y} r={2.2} fill="#ffffff" stroke="#000000" strokeWidth={0.7} />
                    ) : (
                        <Line x1={x - circleOffset} y1={y - 3} x2={x - circleOffset} y2={y + 3} stroke="#000000" strokeWidth={0.7} />
                    )}
                </G>
            );
        case "right":
            return (
                <G>
                    <Line x1={x + depth} y1={y} x2={x} y2={y - spread} stroke="#000000" strokeWidth={0.7} />
                    <Line x1={x + depth} y1={y} x2={x} y2={y} stroke="#000000" strokeWidth={0.7} />
                    <Line x1={x + depth} y1={y} x2={x} y2={y + spread} stroke="#000000" strokeWidth={0.7} />
                    {isNullable ? (
                        <Circle cx={x + circleOffset} cy={y} r={2.2} fill="#ffffff" stroke="#000000" strokeWidth={0.7} />
                    ) : (
                        <Line x1={x + circleOffset} y1={y - 3} x2={x + circleOffset} y2={y + 3} stroke="#000000" strokeWidth={0.7} />
                    )}
                </G>
            );
    }
}

/**
 * Dessine l'extrémité côté Parent (PK) : Double barre perpendiculaire (1,1)
 */
function renderParentEndMarker(x: number, y: number, side: Side) {
    const barHalf = 3.5;
    switch (side) {
        case "top":
            return (
                <G>
                    <Line x1={x - barHalf} y1={y - 3.5} x2={x + barHalf} y2={y - 3.5} stroke="#000000" strokeWidth={0.7} />
                    <Line x1={x - barHalf} y1={y - 6.5} x2={x + barHalf} y2={y - 6.5} stroke="#000000" strokeWidth={0.7} />
                </G>
            );
        case "bottom":
            return (
                <G>
                    <Line x1={x - barHalf} y1={y + 3.5} x2={x + barHalf} y2={y + 3.5} stroke="#000000" strokeWidth={0.7} />
                    <Line x1={x - barHalf} y1={y + 6.5} x2={x + barHalf} y2={y + 6.5} stroke="#000000" strokeWidth={0.7} />
                </G>
            );
        case "left":
            return (
                <G>
                    <Line x1={x - 3.5} y1={y - barHalf} x2={x - 3.5} y2={y + barHalf} stroke="#000000" strokeWidth={0.7} />
                    <Line x1={x - 6.5} y1={y - barHalf} x2={x - 6.5} y2={y + barHalf} stroke="#000000" strokeWidth={0.7} />
                </G>
            );
        case "right":
            return (
                <G>
                    <Line x1={x + 3.5} y1={y - barHalf} x2={x + 3.5} y2={y + barHalf} stroke="#000000" strokeWidth={0.7} />
                    <Line x1={x + 6.5} y1={y - barHalf} x2={x + 6.5} y2={y + barHalf} stroke="#000000" strokeWidth={0.7} />
                </G>
            );
    }
}

export function MldPdfDocument({ tables, cartouche, dialect }: MldPdfDocumentProps) {
    // 1. Calcul précis de chaque boîte (largeur dynamique selon le texte + 3 compartiments WinDesign)
    const boxes: TableBox[] = tables.map((table) => {
        const pkCols = table.columns.filter((c) => c.isPrimaryKey);
        const otherCols = table.columns.filter((c) => !c.isPrimaryKey);

        const pkConstraintName = `PK_${table.name.toUpperCase()}`;
        const allTexts = [
            table.name.toUpperCase(),
            pkConstraintName,
            ...table.columns.map((c) => c.name.toUpperCase()),
        ];
        const maxChars = Math.max(...allTexts.map((t) => t.length), 10);
        const width = Math.max(105, Math.round(maxChars * 4.6 + 24));

        // +1 ligne pour le nom de contrainte PK_<TABLE> en haut du compartiment PK comme sur WinDesign
        const pkLinesCount = 1 + pkCols.length;
        const pkSectionHeight = pkLinesCount * ROW_HEIGHT + SECTION_PAD;
        const otherSectionHeight = otherCols.length > 0 ? otherCols.length * ROW_HEIGHT + SECTION_PAD : 0;
        const height = HEADER_HEIGHT + pkSectionHeight + otherSectionHeight;

        return {
            table,
            x: table.x,
            y: table.y,
            width,
            height,
            pkCols,
            otherCols,
            pkSeparatorY: table.y + HEADER_HEIGHT + pkSectionHeight,
            cx: table.x + width / 2,
            cy: table.y + height / 2,
        };
    });

    const boxById = new Map(boxes.map((b) => [b.table.id, b]));

    // 2. Calcul de la zone totale du plan
    const margin = 55;
    const minX = boxes.length > 0 ? Math.min(...boxes.map((b) => b.x)) - margin : 0;
    const minY = boxes.length > 0 ? Math.min(...boxes.map((b) => b.y)) - margin : 0;
    const maxX = boxes.length > 0 ? Math.max(...boxes.map((b) => b.x + b.width)) + margin : 1190;
    const maxY = boxes.length > 0 ? Math.max(...boxes.map((b) => b.y + b.height)) + margin + (cartouche.visible ? 65 : 0) : 842;

    const pageWidth = Math.max(842, maxX - minX);
    const pageHeight = Math.max(595, maxY - minY);
    const offsetX = -minX;
    const offsetY = -minY;

    // 3. Extraction et groupement des liens entre paires de tables (pour décaler les traits parallèles)
    interface RelationEdge {
        key: string;
        from: TableBox;
        to: TableBox;
        fkColName: string;
        isNullable: boolean;
        pairIndex: number;
        pairCount: number;
    }

    const rawEdges: Omit<RelationEdge, "pairIndex" | "pairCount">[] = [];
    for (const src of boxes) {
        for (const col of src.table.columns) {
            if (col.isForeignKey && col.references) {
                const target = boxById.get(col.references.targetTableId);
                if (target && target.table.id !== src.table.id) {
                    rawEdges.push({
                        key: `${src.table.id}_${col.key}_${target.table.id}`,
                        from: src,
                        to: target,
                        fkColName: col.name.toUpperCase(),
                        isNullable: col.isNullable,
                    });
                }
            }
        }
    }

    const pairCounts = new Map<string, number>();
    for (const e of rawEdges) {
        const pairKey = [e.from.table.id, e.to.table.id].sort().join("__");
        pairCounts.set(pairKey, (pairCounts.get(pairKey) ?? 0) + 1);
    }

    const pairSeen = new Map<string, number>();
    const edges: RelationEdge[] = rawEdges.map((e) => {
        const pairKey = [e.from.table.id, e.to.table.id].sort().join("__");
        const idx = pairSeen.get(pairKey) ?? 0;
        pairSeen.set(pairKey, idx + 1);
        return {
            ...e,
            pairIndex: idx,
            pairCount: pairCounts.get(pairKey) ?? 1,
        };
    });

    return (
        <Document>
            <Page size={[pageWidth, pageHeight]} style={{ backgroundColor: "#ffffff" }}>
                <Svg width={pageWidth} height={pageHeight} viewBox={`0 0 ${pageWidth} ${pageHeight}`}>
                    <Rect x={0} y={0} width={pageWidth} height={pageHeight} fill="#ffffff" />

                    {/* COUCHE 1 : Liaisons orthogonales à 90° (style WinDesign) */}
                    {edges.map((edge) => {
                        const fromBox: TableBox = { ...edge.from, x: edge.from.x + offsetX, y: edge.from.y + offsetY, cx: edge.from.cx + offsetX, cy: edge.from.cy + offsetY };
                        const toBox: TableBox = { ...edge.to, x: edge.to.x + offsetX, y: edge.to.y + offsetY, cx: edge.to.cx + offsetX, cy: edge.to.cy + offsetY };

                        const { fromSide, toSide } = chooseBestSides(fromBox, toBox);

                        // Décalage proportionnel si plusieurs FK relient les deux mêmes tables
                        const ratio = edge.pairCount === 1
                            ? 0.5
                            : 0.35 + (edge.pairIndex / (edge.pairCount - 1)) * 0.3;

                        const pStart = getAnchorPoint(fromBox, fromSide, ratio);
                        const pEnd = getAnchorPoint(toBox, toSide, ratio);

                        // Calcul des 3 segments orthogonaux (coude à mi-chemin)
                        const isVerticalFlow = fromSide === "top" || fromSide === "bottom";
                        const laneShift = (edge.pairIndex - (edge.pairCount - 1) / 2) * 12;

                        let seg1: [number, number, number, number];
                        let seg2: [number, number, number, number];
                        let seg3: [number, number, number, number];
                        let labelX: number;
                        let labelY: number;

                        if (isVerticalFlow) {
                            const midY = (pStart.y + pEnd.y) / 2 + laneShift;
                            seg1 = [pStart.x, pStart.y, pStart.x, midY];
                            seg2 = [pStart.x, midY, pEnd.x, midY];
                            seg3 = [pEnd.x, midY, pEnd.x, pEnd.y];
                            labelX = (pStart.x + pEnd.x) / 2;
                            labelY = midY - 3;
                        } else {
                            const midX = (pStart.x + pEnd.x) / 2 + laneShift;
                            seg1 = [pStart.x, pStart.y, midX, pStart.y];
                            seg2 = [midX, pStart.y, midX, pEnd.y];
                            seg3 = [midX, pEnd.y, pEnd.x, pEnd.y];
                            labelX = midX;
                            labelY = (pStart.y + pEnd.y) / 2 - 3;
                        }

                        return (
                            <G key={edge.key}>
                                <Line x1={seg1[0]} y1={seg1[1]} x2={seg1[2]} y2={seg1[3]} stroke="#000000" strokeWidth={0.65} />
                                <Line x1={seg2[0]} y1={seg2[1]} x2={seg2[2]} y2={seg2[3]} stroke="#000000" strokeWidth={0.65} />
                                <Line x1={seg3[0]} y1={seg3[1]} x2={seg3[2]} y2={seg3[3]} stroke="#000000" strokeWidth={0.65} />

                                {renderChildEndMarker(pStart.x, pStart.y, fromSide, edge.isNullable)}
                                {renderParentEndMarker(pEnd.x, pEnd.y, toSide)}

                                {/* Label de rôle affiché uniquement en cas de double relation entre 2 tables */}
                                {edge.pairCount > 1 && (
                                    <Text
                                        x={labelX}
                                        y={labelY}
                                        textAnchor="middle"
                                        style={{ fontSize: 5.5, fontFamily: "Helvetica", fill: "#000000" }}
                                    >
                                        {edge.fkColName}
                                    </Text>
                                )}
                            </G>
                        );
                    })}

                    {/* COUCHE 2 : Boîtes de tables minimalistes (fond blanc, bordure noire 0.8pt, 3 compartiments) */}
                    {boxes.map((box) => {
                        const bx = box.x + offsetX;
                        const by = box.y + offsetY;
                        const sepY = box.pkSeparatorY + offsetY;
                        const tableTitle = box.table.name.toUpperCase();
                        const pkConstraintTitle = `PK_${tableTitle}`;

                        return (
                            <G key={box.table.id}>
                                {/* Boîte principale blanche sans ombre */}
                                <Rect
                                    x={bx}
                                    y={by}
                                    width={box.width}
                                    height={box.height}
                                    fill="#ffffff"
                                    stroke="#000000"
                                    strokeWidth={0.85}
                                />

                                {/* Trait sous l'en-tête */}
                                <Line
                                    x1={bx}
                                    y1={by + HEADER_HEIGHT}
                                    x2={bx + box.width}
                                    y2={by + HEADER_HEIGHT}
                                    stroke="#000000"
                                    strokeWidth={0.75}
                                />

                                {/* Nom de la table centré */}
                                <Text
                                    x={bx + box.width / 2}
                                    y={by + 11}
                                    textAnchor="middle"
                                    style={{
                                        fontSize: 7.2,
                                        fontFamily: "Helvetica-Bold",
                                        fill: "#000000",
                                    }}
                                >
                                    {tableTitle}
                                </Text>

                                {/* Ligne 1 du compartiment PK : PK_<NOM_TABLE> */}
                                <Text
                                    x={bx + 5}
                                    y={by + HEADER_HEIGHT + 9}
                                    style={{
                                        fontSize: 6.5,
                                        fontFamily: "Helvetica",
                                        fill: "#000000",
                                    }}
                                >
                                    {pkConstraintTitle}
                                </Text>

                                {/* Colonnes clés primaires soulignées avec petit losange */}
                                {box.pkCols.map((col, idx) => {
                                    const rowY = by + HEADER_HEIGHT + 9 + (idx + 1) * ROW_HEIGHT;
                                    const colText = col.name.toUpperCase();
                                    const textStartX = bx + 13;

                                    return (
                                        <G key={col.key}>
                                            {/* Petit losange plein/creux à gauche comme WinDesign */}
                                            <Polygon
                                                points={`${bx + 7.5},${rowY - 4.5} ${bx + 10},${rowY - 2.3} ${bx + 7.5},${rowY - 0.1} ${bx + 5},${rowY - 2.3}`}
                                                fill={col.isForeignKey ? "#ffffff" : "#000000"}
                                                stroke="#000000"
                                                strokeWidth={0.6}
                                            />
                                            <Text
                                                x={textStartX}
                                                y={rowY}
                                                style={{
                                                    fontSize: 6.5,
                                                    fontFamily: "Helvetica-Bold",
                                                    fill: "#000000",
                                                }}
                                            >
                                                {colText}
                                            </Text>
                                            {/* Soulignement fin de la clé primaire */}
                                            <Line
                                                x1={textStartX}
                                                y1={rowY + 1.4}
                                                x2={textStartX + colText.length * 3.85}
                                                y2={rowY + 1.4}
                                                stroke="#000000"
                                                strokeWidth={0.6}
                                            />
                                        </G>
                                    );
                                })}

                                {/* Trait séparateur entre compartiment PK et colonnes standards/FK */}
                                {box.otherCols.length > 0 && (
                                    <Line
                                        x1={bx}
                                        y1={sepY}
                                        x2={bx + box.width}
                                        y2={sepY}
                                        stroke="#000000"
                                        strokeWidth={0.75}
                                    />
                                )}

                                {/* Colonnes standards et clés étrangères */}
                                {box.otherCols.map((col, idx) => {
                                    const rowY = sepY + 9 + idx * ROW_HEIGHT;
                                    const colText = col.name.toUpperCase();

                                    return (
                                        <G key={col.key}>
                                            {/* Petit losange creux uniquement si clé étrangère (FK) */}
                                            {col.isForeignKey && (
                                                <Polygon
                                                    points={`${bx + 7.5},${rowY - 4.5} ${bx + 10},${rowY - 2.3} ${bx + 7.5},${rowY - 0.1} ${bx + 5},${rowY - 2.3}`}
                                                    fill="#ffffff"
                                                    stroke="#000000"
                                                    strokeWidth={0.6}
                                                />
                                            )}
                                            <Text
                                                x={bx + 13}
                                                y={rowY}
                                                style={{
                                                    fontSize: 6.5,
                                                    fontFamily: "Helvetica",
                                                    fill: "#000000",
                                                }}
                                            >
                                                {colText}
                                            </Text>
                                        </G>
                                    );
                                })}
                            </G>
                        );
                    })}

                    {/* COUCHE 3 : Cartouche minimaliste en bas à droite si activé */}
                    {cartouche.visible && (
                        <G>
                            <Rect
                                x={pageWidth - 235}
                                y={pageHeight - 54}
                                width={215}
                                height={38}
                                fill="#ffffff"
                                stroke="#000000"
                                strokeWidth={0.8}
                            />
                            <Line
                                x1={pageWidth - 235}
                                y1={pageHeight - 40}
                                x2={pageWidth - 20}
                                y2={pageHeight - 40}
                                stroke="#000000"
                                strokeWidth={0.7}
                            />
                            <Text
                                x={pageWidth - 229}
                                y={pageHeight - 44.5}
                                style={{ fontSize: 7, fontFamily: "Helvetica-Bold", fill: "#000000" }}
                            >
                                {(cartouche.title || "SCHÉMA RELATIONNEL (MLD)").toUpperCase()}
                            </Text>
                            <Text
                                x={pageWidth - 229}
                                y={pageHeight - 30}
                                style={{ fontSize: 6.2, fontFamily: "Helvetica", fill: "#000000" }}
                            >
                                {`Auteur : ${cartouche.author || "Positron Studio"} | Version : ${cartouche.version || "1.0"}`}
                            </Text>
                            <Text
                                x={pageWidth - 229}
                                y={pageHeight - 20}
                                style={{ fontSize: 6.2, fontFamily: "Helvetica", fill: "#000000" }}
                            >
                                {`SGBD : ${dialect.toUpperCase()} | Date : ${new Date().toLocaleDateString("fr-FR")}`}
                            </Text>
                        </G>
                    )}
                </Svg>
            </Page>
        </Document>
    );
}