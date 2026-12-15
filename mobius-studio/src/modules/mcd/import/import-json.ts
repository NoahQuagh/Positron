import type { McdDiagram } from "@/types/mcd.ts";
import { studioToast } from "@/components/ui/ToastManager";

export function triggerJsonImport(onLoaded: (diagram: McdDiagram) => void): void {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json,application/json";

    input.onchange = (e: Event) => {
        const file = (e.target as HTMLInputElement).files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            try {
                const rawText = event.target?.result as string;
                const parsed = JSON.parse(rawText);

                if (!parsed || !Array.isArray(parsed.entities) || !Array.isArray(parsed.associations)) {
                    throw new Error("Structure McdDiagram invalide : 'entities' ou 'associations' manquant.");
                }

                const diagram: McdDiagram = {
                    entities: parsed.entities,
                    associations: parsed.associations,
                    inheritances: Array.isArray(parsed.inheritances) ? parsed.inheritances : [],
                    cifs: Array.isArray(parsed.cifs) ? parsed.cifs : [],
                    comments: Array.isArray(parsed.comments) ? parsed.comments : [],
                    mldCartouche: parsed.mldCartouche,
                    mldOverrides: parsed.mldOverrides ?? {},
                };

                onLoaded(diagram);
            } catch (err) {
                console.error("Erreur lors de l'import JSON :", err);
                studioToast.error("Import JSON impossible", "Fichier JSON invalide ou incompatible avec le format MCD.");
            }
        };

        reader.readAsText(file, "UTF-8");
    };

    input.click();
}