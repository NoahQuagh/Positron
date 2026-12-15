import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
    consumeSsoTokenFromUrl,
    getAuthState,
    getCurrentUser as fetchCurrentUser,
    logoutUser,
    refreshUser,
    setAuthSession,
    subscribeAuth,
    updateStoredUser,
} from "@shared/auth";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [authState, setAuthState] = useState(() => {
        consumeSsoTokenFromUrl();
        return getAuthState();
    });
    const [loading, setLoading] = useState(() => {
        const initial = getAuthState();
        return Boolean(initial.token && !initial.user);
    });

    useEffect(() => {
        const unsubscribe = subscribeAuth((snapshot) => {
            setAuthState(snapshot);
        });

        let active = true;
        const initial = getAuthState();

        if (initial.token) {
            refreshUser()
                .catch((err) => {
                    console.error("Échec du rafraîchissement de session :", err);
                })
                .finally(() => {
                    if (active) setLoading(false);
                });
        } else {
            setLoading(false);
        }

        return () => {
            active = false;
            unsubscribe();
        };
    }, []);

    const login = useCallback((userData, token) => {
        const persisted = setAuthSession(userData, token);
        setAuthState(getAuthState());
        return persisted;
    }, []);

    const setUser = useCallback((updater) => {
        const updated = updateStoredUser(updater);
        setAuthState(getAuthState());
        return updated;
    }, []);

    const getCurrentUser = useCallback(async (options) => {
        const current = await fetchCurrentUser(options);
        setAuthState(getAuthState());
        return current;
    }, []);

    const refresh = useCallback(async (options) => {
        const refreshed = await refreshUser(options);
        setAuthState(getAuthState());
        return refreshed;
    }, []);

    const logout = useCallback(async (options) => {
        await logoutUser(options);
        setAuthState(getAuthState());
    }, []);

    return (
        <AuthContext.Provider
            value={{
                user: authState.user,
                setUser,
                isAuthenticated: authState.isAuthenticated,
                loading,
                getCurrentUser,
                login,
                logout,
                refresh,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}

export const useAuth = () => useContext(AuthContext);
