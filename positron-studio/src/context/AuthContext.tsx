import React, { createContext, useContext, useState, useEffect } from "react";
import { apiFetch } from "../api/client.ts";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        async function initAuth() {
            // 1. Récupération SSO si un token est passé en paramètre d'URL depuis Positron Project
            const params = new URLSearchParams(window.location.search);
            const ssoToken = params.get("token");

            if (ssoToken) {
                localStorage.setItem("positron_token", ssoToken);
                // Nettoie l'URL pour ne pas laisser le token visible
                params.delete("token");
                const cleanUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ""}`;
                window.history.replaceState({}, "", cleanUrl);
            }

            // 2. Vérification auprès de Laravel (/api/me)
            const token = localStorage.getItem("positron_token");
            if (!token) {
                setLoading(false);
                return;
            }

            try {
                const res = await apiFetch("/me");
                const userObj = res.data?.user ?? res.data;

                if (res.success && userObj) {
                    setUser(userObj);
                } else {
                    localStorage.removeItem("positron_token");
                }
            } catch {
                localStorage.removeItem("positron_token");
            } finally {
                setLoading(false);
            }
        }

        initAuth();
    }, []);

    const login = (userData, token) => {
        if (token) localStorage.setItem("positron_token", token);
        setUser(userData?.user ?? userData);
    };

    const logout = async () => {
        try {
            await apiFetch("/logout", { method: "POST" });
        } finally {
            localStorage.removeItem("positron_token");
            setUser(null);
        }
    };

    return (
        <AuthContext.Provider value={{ user, isAuthenticated: !!user, loading, login, logout }}>
            {children}
        </AuthContext.Provider>
    );
}

export const useAuth = () => useContext(AuthContext);