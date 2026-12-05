const DEFAULT_API_BASE_URL = 'http://localhost:8000/api';

function normalizeApiBaseUrl(rawUrl: string): string {
    const trimmed = rawUrl.trim().replace(/\/+$/, '');
    if (trimmed === '') {
        return DEFAULT_API_BASE_URL;
    }

    if (trimmed === '/api' || trimmed.endsWith('/api')) {
        return trimmed;
    }

    if (/^https?:\/\//i.test(trimmed)) {
        return `${trimmed}/api`;
    }

    return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
}

export function resolveApiBaseUrl(override?: string): string {
    if (override && override.trim() !== '') {
        return normalizeApiBaseUrl(override);
    }

    const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
    const configured = metaEnv?.VITE_API_URL;
    if (configured && configured.trim() !== '') {
        return normalizeApiBaseUrl(configured);
    }

    return DEFAULT_API_BASE_URL;
}

export function resolveApiOrigin(override?: string): string | null {
    const base = resolveApiBaseUrl(override);
    if (!/^https?:\/\//i.test(base)) {
        return null;
    }

    try {
        return new URL(base).origin;
    } catch {
        return null;
    }
}

export function buildApiUrl(endpoint: string, apiBaseUrl?: string): string {
    if (/^https?:\/\//i.test(endpoint)) {
        return endpoint;
    }

    const base = resolveApiBaseUrl(apiBaseUrl);
    const normalizedPath = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;

    if (base.endsWith('/api') && normalizedPath.startsWith('/api/')) {
        return `${base}${normalizedPath.slice(4)}`;
    }

    return `${base}${normalizedPath}`;
}

export const API_BASE_URL: string = resolveApiBaseUrl();
export const API_ORIGIN: string | null = resolveApiOrigin();
