import { pdf } from "@react-pdf/renderer";
import type { MldTable, MldCartouche } from "@/types/mcd";
import { MldPdfDocument } from "./../generator/pdfGenerator.tsx";
import { studioToast } from "@/components/ui/ToastManager";

export async function downloadMldPdf(
    tables: MldTable[],
    cartouche: MldCartouche,
    dialect: string,
    filename = "schema_mld.pdf"
): Promise<void> {
    await studioToast.promise(
        (async () => {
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
        })(),
        {
            loading: {
                title: "Génération du PDF...",
                description: "Mise en page du modèle logique (MLD) en cours.",
            },
            success: {
                title: "Export PDF terminé",
                description: `Le fichier ${filename} a été téléchargé.`,
            },
            error: (err) => ({
                title: "Échec de l'export PDF",
                description:
                    err instanceof Error
                        ? err.message
                        : "Impossible de générer le document PDF.",
            }),
        }
    );
}