import {
    API_BASE_URL,
    API_ORIGIN,
    buildApiUrl,
    resolveApiBaseUrl,
    resolveApiOrigin,
} from '../config/api';
import type User from '../types/user';

export { API_BASE_URL, API_ORIGIN, buildApiUrl, resolveApiBaseUrl, resolveApiOrigin };

export const TOKEN_STORAGE_KEY = 'positron_token';
export const USER_STORAGE_KEY = 'positron_user';
export const REMEMBERED_EMAIL_KEY = 'positron_remembered_email';

const LEGACY_TOKEN_KEY = 'access_token';
const LEGACY_SESSION_USER_KEY = 'together_user';
const BROADCAST_CHANNEL_NAME = 'positron_auth_channel';

export interface AuthStateSnapshot {
    user: User | null;
    token: string | null;
    isAuthenticated: boolean;
}

export interface SetAuthSessionOptions {
    persistent?: boolean;
}

export interface GetCurrentUserOptions {
    forceRefresh?: boolean;
    apiBaseUrl?: string;
}

export interface RefreshUserOptions {
    rotateToken?: boolean;
    apiBaseUrl?: string;
}

export interface LogoutUserOptions {
    redirectTo?: string | false;
    apiBaseUrl?: string;
}

export interface AuthFetchOptions extends RequestInit {
    apiBaseUrl?: string;
}

export type AuthListener = (state: AuthStateSnapshot) => void;

const listeners = new Set<AuthListener>();
let syncInitialized = false;
let broadcastChannel: BroadcastChannel | null = null;
let inflightRefresh: Promise<User | null> | null = null;

function isBrowser(): boolean {
    return typeof window !== 'undefined' && typeof window.localStorage !== 'undefined';
}

function isUserRecord(candidate: unknown): candidate is User {
    if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
        return false;
    }

    const obj = candidate as Record<string, unknown>;
    return (
        typeof obj.id === 'number' ||
        typeof obj.email === 'string' ||
        typeof obj.firstName === 'string'
    );
}

export function extractUser(payload: unknown): User | null {
    if (!payload || typeof payload !== 'object') {
        return null;
    }

    if (Array.isArray(payload)) {
        const first = payload[0];
        return first !== undefined ? extractUser(first) : null;
    }

    const obj = payload as Record<string, unknown>;

    if (obj.data !== undefined && typeof obj.data === 'object' && obj.data !== null) {
        const fromData = extractUser(obj.data);
        if (fromData) return fromData;
    }

    if (obj.user !== undefined && typeof obj.user === 'object' && obj.user !== null) {
        return extractUser(obj.user);
    }

    if (obj['0'] !== undefined && typeof obj['0'] === 'object' && obj['0'] !== null) {
        const fromIndexed = extractUser(obj['0']);
        if (fromIndexed) return fromIndexed;
    }

    return isUserRecord(obj) ? obj : null;
}

export function extractToken(payload: unknown): string | null {
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
        return null;
    }

    const obj = payload as Record<string, unknown>;

    if (typeof obj.token === 'string' && obj.token.trim() !== '') {
        return obj.token;
    }

    if (typeof obj.access_token === 'string' && obj.access_token.trim() !== '') {
        return obj.access_token;
    }

    if (obj.data !== undefined && typeof obj.data === 'object' && obj.data !== null) {
        return extractToken(obj.data);
    }

    return null;
}

function notifyListeners(broadcast = false): void {
    const snapshot = getAuthState();
    for (const listener of listeners) {
        try {
            listener(snapshot);
        } catch (err) {
            console.error('[positronAuth] Erreur dans un listener auth :', err);
        }
    }

    if (broadcast && broadcastChannel) {
        try {
            broadcastChannel.postMessage({ type: 'AUTH_STATE_CHANGED', timestamp: Date.now() });
        } catch {
            // BroadcastChannel indisponible ou fermé
        }
    }
}

function ensureCrossTabSync(): void {
    if (syncInitialized || !isBrowser()) {
        return;
    }
    syncInitialized = true;

    window.addEventListener('storage', (event: StorageEvent) => {
        if (
            event.key === null ||
            event.key === TOKEN_STORAGE_KEY ||
            event.key === USER_STORAGE_KEY ||
            event.key === LEGACY_TOKEN_KEY
        ) {
            notifyListeners(false);
        }
    });

    if (typeof BroadcastChannel !== 'undefined') {
        try {
            broadcastChannel = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
            broadcastChannel.onmessage = () => {
                notifyListeners(false);
            };
        } catch {
            broadcastChannel = null;
        }
    }
}

export function consumeSsoTokenFromUrl(paramName = 'token'): string | null {
    if (!isBrowser()) {
        return null;
    }

    const params = new URLSearchParams(window.location.search);
    const urlToken = params.get(paramName)?.trim() || null;

    if (!urlToken) {
        return null;
    }

    window.localStorage.setItem(TOKEN_STORAGE_KEY, urlToken);
    params.delete(paramName);
    const query = params.toString();
    const cleanUrl = `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`;
    window.history.replaceState({}, '', cleanUrl);
    notifyListeners(true);

    return urlToken;
}

function isSessionPersistent(): boolean {
    if (!isBrowser()) return true;
    const hasLocal = Boolean(window.localStorage.getItem(TOKEN_STORAGE_KEY));
    const hasSession = Boolean(window.sessionStorage.getItem(TOKEN_STORAGE_KEY));
    if (hasSession && !hasLocal) {
        return false;
    }
    return true;
}

export function getRememberedEmail(): string {
    if (!isBrowser()) return '';
    return window.localStorage.getItem(REMEMBERED_EMAIL_KEY) || '';
}

export function setRememberedEmail(email: string | null): void {
    if (!isBrowser()) return;
    if (email && email.trim() !== '') {
        window.localStorage.setItem(REMEMBERED_EMAIL_KEY, email.trim());
    } else {
        window.localStorage.removeItem(REMEMBERED_EMAIL_KEY);
    }
}

export function getStoredToken(): string | null {
    if (!isBrowser()) {
        return null;
    }

    const localToken = window.localStorage.getItem(TOKEN_STORAGE_KEY);
    if (localToken && localToken.trim() !== '') {
        return localToken;
    }

    const sessionToken = window.sessionStorage.getItem(TOKEN_STORAGE_KEY);
    if (sessionToken && sessionToken.trim() !== '') {
        return sessionToken;
    }

    const legacyToken = window.localStorage.getItem(LEGACY_TOKEN_KEY);
    if (legacyToken && legacyToken.trim() !== '') {
        window.localStorage.setItem(TOKEN_STORAGE_KEY, legacyToken);
        window.localStorage.removeItem(LEGACY_TOKEN_KEY);
        return legacyToken;
    }

    return null;
}

export function getStoredUser(): User | null {
    if (!isBrowser()) {
        return null;
    }

    const raw =
        window.localStorage.getItem(USER_STORAGE_KEY) ??
        window.sessionStorage.getItem(USER_STORAGE_KEY);

    if (!raw) {
        return null;
    }

    try {
        const parsed: unknown = JSON.parse(raw);
        return extractUser(parsed);
    } catch {
        window.localStorage.removeItem(USER_STORAGE_KEY);
        window.sessionStorage.removeItem(USER_STORAGE_KEY);
        return null;
    }
}

export function getAuthState(): AuthStateSnapshot {
    const token = getStoredToken();
    const user = token ? getStoredUser() : null;

    return {
        user,
        token,
        isAuthenticated: Boolean(token && user),
    };
}

export function setAuthSession(
    userInput: unknown,
    token?: string | null,
    options: SetAuthSessionOptions = {}
): User | null {
    if (!isBrowser()) {
        return extractUser(userInput);
    }

    ensureCrossTabSync();

    const persistent = options.persistent ?? isSessionPersistent();
    const targetStorage = persistent ? window.localStorage : window.sessionStorage;
    const otherStorage = persistent ? window.sessionStorage : window.localStorage;

    if (typeof token === 'string' && token.trim() !== '') {
        targetStorage.setItem(TOKEN_STORAGE_KEY, token);
        otherStorage.removeItem(TOKEN_STORAGE_KEY);
        window.localStorage.removeItem(LEGACY_TOKEN_KEY);
    }

    const normalizedUser = extractUser(userInput);
    if (normalizedUser) {
        targetStorage.setItem(USER_STORAGE_KEY, JSON.stringify(normalizedUser));
        otherStorage.removeItem(USER_STORAGE_KEY);
        try {
            window.sessionStorage.setItem(
                LEGACY_SESSION_USER_KEY,
                JSON.stringify({
                    lastName: normalizedUser.lastName,
                    firstName: normalizedUser.firstName,
                    avatarFileName: normalizedUser.avatarFileName,
                    email: normalizedUser.email,
                })
            );
        } catch {
            // Ignorer si sessionStorage est restreint
        }
    }

    notifyListeners(true);
    return normalizedUser;
}

export function updateStoredUser(
    updater: User | null | ((previous: User | null) => User | null)
): User | null {
    const current = getStoredUser();
    const next =
        typeof updater === 'function'
            ? (updater as (previous: User | null) => User | null)(current)
            : updater;

    if (!next) {
        if (isBrowser()) {
            window.localStorage.removeItem(USER_STORAGE_KEY);
            window.sessionStorage.removeItem(USER_STORAGE_KEY);
        }
        notifyListeners(true);
        return null;
    }

    return setAuthSession(next);
}

export function clearAuthSession(): void {
    if (!isBrowser()) {
        return;
    }

    ensureCrossTabSync();

    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    window.localStorage.removeItem(USER_STORAGE_KEY);
    window.localStorage.removeItem(LEGACY_TOKEN_KEY);

    try {
        window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
        window.sessionStorage.removeItem(USER_STORAGE_KEY);
        window.sessionStorage.removeItem(LEGACY_SESSION_USER_KEY);
    } catch {
        // Ignorer si sessionStorage est restreint
    }

    notifyListeners(true);
}

export async function refreshUser(options: RefreshUserOptions = {}): Promise<User | null> {
    consumeSsoTokenFromUrl();
    const token = getStoredToken();

    if (!token) {
        if (getStoredUser() !== null) {
            clearAuthSession();
        }
        return null;
    }

    const shouldRotate = Boolean(options.rotateToken);
    if (!shouldRotate && inflightRefresh) {
        return inflightRefresh;
    }

    const executeRefresh = async (): Promise<User | null> => {
        const headers: Record<string, string> = {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
        };

        let response = await fetch(buildApiUrl('/auth/refresh', options.apiBaseUrl), {
            method: 'POST',
            headers,
            body: JSON.stringify({ rotate_token: shouldRotate }),
        });

        // Fallback sur GET /me si la route /auth/refresh n'est pas exposée
        if (response.status === 404 || response.status === 405) {
            response = await fetch(buildApiUrl('/me', options.apiBaseUrl), {
                method: 'GET',
                headers: {
                    Accept: 'application/json',
                    Authorization: `Bearer ${token}`,
                },
            });
        }

        if (response.status === 401 || response.status === 403) {
            clearAuthSession();
            return null;
        }

        if (!response.ok) {
            throw new Error(`Échec du rafraîchissement de l'utilisateur (${response.status})`);
        }

        const payload: unknown = await response.json();
        const freshUser = extractUser(payload);
        const rotatedToken = extractToken(payload);

        if (!freshUser) {
            clearAuthSession();
            return null;
        }

        return setAuthSession(freshUser, rotatedToken ?? token);
    };

    if (shouldRotate) {
        return executeRefresh();
    }

    inflightRefresh = executeRefresh().finally(() => {
        inflightRefresh = null;
    });

    return inflightRefresh;
}

export async function getCurrentUser(options: GetCurrentUserOptions = {}): Promise<User | null> {
    consumeSsoTokenFromUrl();
    const token = getStoredToken();

    if (!token) {
        if (getStoredUser() !== null) {
            clearAuthSession();
        }
        return null;
    }

    if (!options.forceRefresh) {
        const cachedUser = getStoredUser();
        if (cachedUser) {
            return cachedUser;
        }
    }

    try {
        return await refreshUser({ apiBaseUrl: options.apiBaseUrl });
    } catch (err) {
        console.error('[positronAuth] Impossible de récupérer l\'utilisateur courant :', err);
        return getStoredUser();
    }
}

function normalizeLogoutOptions(optionsOrEvent?: LogoutUserOptions | unknown): LogoutUserOptions {
    if (
        !optionsOrEvent ||
        typeof optionsOrEvent !== 'object' ||
        'nativeEvent' in optionsOrEvent ||
        'preventDefault' in optionsOrEvent
    ) {
        return {};
    }

    return optionsOrEvent as LogoutUserOptions;
}

export async function logoutUser(optionsOrEvent?: LogoutUserOptions | unknown): Promise<void> {
    const options = normalizeLogoutOptions(optionsOrEvent);
    const token = getStoredToken();

    if (token) {
        try {
            await fetch(buildApiUrl('/auth/logout', options.apiBaseUrl), {
                method: 'POST',
                headers: {
                    Accept: 'application/json',
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${token}`,
                },
            });
        } catch (err) {
            console.warn('[positronAuth] Erreur réseau pendant la déconnexion API :', err);
        }
    }

    clearAuthSession();

    if (isBrowser() && typeof options.redirectTo === 'string' && options.redirectTo !== '') {
        window.location.href = options.redirectTo;
    }
}

export function subscribeAuth(listener: AuthListener): () => void {
    ensureCrossTabSync();
    listeners.add(listener);

    return () => {
        listeners.delete(listener);
    };
}

export async function authFetch<T = unknown>(
    endpoint: string,
    options: AuthFetchOptions = {}
): Promise<T> {
    const { apiBaseUrl, headers: customHeaders, ...restOptions } = options;
    const token = getStoredToken();

    const isFormData =
        typeof FormData !== 'undefined' && restOptions.body instanceof FormData;

    const mergedHeaders = new Headers(customHeaders);
    if (!mergedHeaders.has('Accept')) {
        mergedHeaders.set('Accept', 'application/json');
    }
    if (!isFormData && !mergedHeaders.has('Content-Type')) {
        mergedHeaders.set('Content-Type', 'application/json');
    }
    if (token && !mergedHeaders.has('Authorization')) {
        mergedHeaders.set('Authorization', `Bearer ${token}`);
    }

    const response = await fetch(buildApiUrl(endpoint, apiBaseUrl), {
        ...restOptions,
        headers: mergedHeaders,
    });

    if (response.status === 401) {
        clearAuthSession();
    }

    const data = (await response.json()) as T & { message?: string };

    if (!response.ok) {
        const message =
            data && typeof data === 'object' && typeof data.message === 'string'
                ? data.message
                : `Erreur serveur (${response.status})`;
        throw new Error(message);
    }

    return data;
}

export const refreshCurrentUser = refreshUser;
export const logoutCurrentUser = logoutUser;

export const positronAuth = {
    getCurrentUser,
    getStoredUser,
    getStoredToken,
    getState: getAuthState,
    setSession: setAuthSession,
    updateUser: updateStoredUser,
    refresh: refreshUser,
    logout: logoutUser,
    clear: clearAuthSession,
    subscribe: subscribeAuth,
    consumeSsoTokenFromUrl,
    fetch: authFetch,
} as const;

export default positronAuth;
