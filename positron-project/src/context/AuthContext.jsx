import React, { createContext, useContext, useState, useEffect } from "react";
import { apiFetch } from "../api/client";

const AuthContext = createContext(null);

const extractUser = (payload) => {
    if (!payload) return null;
    if (payload.user) return payload.user;
    if (Array.isArray(payload)) return payload[0] || null;
    return payload;
};

export function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        async function checkAuth() {
            const token = localStorage.getItem("positron_token");
            if (!token) {
                setLoading(false);
                return;
            }

            try {
                const res = await apiFetch("/me");
                const userObj = extractUser(res.data ?? res);

                if (res.success && userObj) {
                    setUser(userObj);
                } else {
                    localStorage.removeItem("positron_token");
                    setUser(null);
                }
            } catch (err) {
                console.error("Échec checkAuth (/me) :", err);
                localStorage.removeItem("positron_token");
                setUser(null);
            } finally {
                setLoading(false);
            }
        }

        checkAuth();
    }, []);

    const login = (userData, token) => {
        if (token) {
            localStorage.setItem("positron_token", token);
        } else {
            console.warn("Aucun token reçu lors du login !", userData);
        }
        setUser(extractUser(userData));
    };

    const logout = async () => {
        try {
            await apiFetch("/logout", { method: "POST" });
        } catch (err) {
            console.error(err);
        } finally {
            localStorage.removeItem("positron_token");
            sessionStorage.removeItem("together_user");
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