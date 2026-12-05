import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useState,
    type ReactNode,
} from "react";
import {
    consumeSsoTokenFromUrl,
    getAuthState,
    getCurrentUser as fetchCurrentUser,
    logoutUser,
    refreshUser,
    setAuthSession,
    subscribeAuth,
    updateStoredUser,
    type GetCurrentUserOptions,
    type LogoutUserOptions,
    type RefreshUserOptions,
} from "@shared/auth";
import type User from "@shared/types/user";

export type { User };

interface AuthContextType {
    user: User | null;
    isAuthenticated: boolean;
    loading: boolean;
    setUser: (updater: User | null | ((previous: User | null) => User | null)) => User | null;
    getCurrentUser: (options?: GetCurrentUserOptions) => Promise<User | null>;
    login: (userData: User | { user: User }, token: string) => User | null;
    refresh: (options?: RefreshUserOptions) => Promise<User | null>;
    logout: (optionsOrEvent?: LogoutUserOptions | unknown) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
    const [authState, setAuthState] = useState(() => {
        consumeSsoTokenFromUrl();
        return getAuthState();
    });
    const [loading, setLoading] = useState<boolean>(() => {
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
                .catch((err: unknown) => {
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

    const login = useCallback((userData: User | { user: User }, token: string): User | null => {
        const persisted = setAuthSession(userData, token);
        setAuthState(getAuthState());
        return persisted;
    }, []);

    const setUser = useCallback(
        (updater: User | null | ((previous: User | null) => User | null)): User | null => {
            const updated = updateStoredUser(updater);
            setAuthState(getAuthState());
            return updated;
        },
        []
    );

    const getCurrentUser = useCallback(
        async (options?: GetCurrentUserOptions): Promise<User | null> => {
            const current = await fetchCurrentUser(options);
            setAuthState(getAuthState());
            return current;
        },
        []
    );

    const refresh = useCallback(async (options?: RefreshUserOptions): Promise<User | null> => {
        const refreshed = await refreshUser(options);
        setAuthState(getAuthState());
        return refreshed;
    }, []);

    const logout = useCallback(async (optionsOrEvent?: LogoutUserOptions | unknown): Promise<void> => {
        await logoutUser(optionsOrEvent);
        setAuthState(getAuthState());
    }, []);

    return (
        <AuthContext.Provider
            value={{
                user: authState.user,
                isAuthenticated: authState.isAuthenticated,
                loading,
                setUser,
                getCurrentUser,
                login,
                refresh,
                logout,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth(): AuthContextType {
    const ctx = useContext(AuthContext);
    if (!ctx) throw new Error("useAuth doit être utilisé dans un AuthProvider");
    return ctx;
}
