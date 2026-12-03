import { pdf } from "@react-pdf/renderer";
import type { MldTable, MldCartouche } from "../../../types/mcd";
import { MldPdfDocument } from "./../generator/pdfGenerator.tsx";

export async function downloadMldPdf(
    tables: MldTable[],
    cartouche: MldCartouche,
    dialect: string,
    filename = "schema_mld.pdf"
): Promise<void> {
    const blob = await pdf(
        <MldPdfDocument tables={tables} cartouche={cartouche} dialect={dialect} />
).toBlob();

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}