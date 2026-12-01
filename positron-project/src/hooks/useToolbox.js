import { useTranslation } from "../context/LanguageContext";
import * as toolbox from "../utils/toolbox";

export function useToolbox() {
    const { t, lang } = useTranslation();

    const safeT = (key, ...args) => {
        const res = typeof t === "function" ? t(key, ...args) : key;
        if (key === "formatDate" && (!res || res === "formatDate")) {
            return lang === "en" ? "en-US" : "fr-FR";
        }
        return res;
    };

    return {
        ...toolbox,
        formatDate: (dateStr) => toolbox.formatDate(dateStr, safeT),
        formatDateTime: (dateStr) => toolbox.formatDateTime(dateStr, safeT),
    };
}