import React, { createContext, useContext, useState, useEffect } from 'react';
import { buildApiUrl } from '@shared/config/api';

const LanguageContext = createContext();

export function LanguageProvider({ children }) {
    const [lang, setLang] = useState('fr');
    const [translations, setTranslations] = useState({});
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        setLoading(true);

        const apiUrl = buildApiUrl(`/translations.php?lang=${encodeURIComponent(lang)}`);

        fetch(apiUrl)
            .then((res) => {
                if (!res.ok) throw new Error(`Erreur HTTP: ${res.status}`);
                return res.json();
            })
            .then((data) => {
                setTranslations(data);
                setLoading(false);
            })
            .catch((err) => {
                console.error("Erreur chargement traductions :", err);
                setLoading(false);
            });
    }, [lang]);

    const t = (key) => {
        if (!translations || Object.keys(translations).length === 0) {
            return key;
        }
        return translations[key] || key;
    };

    return (
        <LanguageContext.Provider value={{ t, lang, setLang, loading }}>
            {children}
        </LanguageContext.Provider>
    );
}

export const useTranslation = () => useContext(LanguageContext);