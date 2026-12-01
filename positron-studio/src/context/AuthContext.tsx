import { createContext, useContext, useState, useEffect, type ReactNode } from "react";
import { apiFetch } from "../api/client";

export interface User {
    id: number;
    firstName?: string;
    lastName?: string;
    email: string;
    avatarFileName?: string;
    role?: {
        id: number;
        label: string;
    };
}

interface AuthContextType {
    user: User | null;
    isAuthenticated: boolean;
    loading: boolean;
    login: (userData: User | { user: User }, token: string) => void;
    logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

const extractUser = (payload: unknown): User | null => {
    if (!payload || typeof payload !== "object") return null;
    const obj = payload as Record<string, unknown>;
    if (obj.user && typeof obj.user === "object") return obj.user as User;
    if (Array.isArray(payload)) return (payload[0] as User) || null;
    return payload as User;
};

export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<User | null>(null);
    const [loading, setLoading] = useState<boolean>(true);

    useEffect(() => {
        async function initAuth() {
            const params = new URLSearchParams(window.location.search);
            const ssoToken = params.get("token");

            if (ssoToken) {
                localStorage.setItem("positron_token", ssoToken);
                params.delete("token");
                const cleanUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ""}`;
                window.history.replaceState({}, "", cleanUrl);
            }

            const token = localStorage.getItem("positron_token");
            if (!token) {
                setLoading(false);
                return;
            }

            try {
                const res = await apiFetch<{ user?: User } | User>("/me");
                const userObj = extractUser(res.data);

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

    const login = (userData: User | { user: User }, token: string) => {
        if (token) localStorage.setItem("positron_token", token);
        setUser(extractUser(userData));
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

export function useAuth(): AuthContextType {
    const ctx = useContext(AuthContext);
    if (!ctx) throw new Error("useAuth doit être utilisé dans un AuthProvider");
    return ctx;
}