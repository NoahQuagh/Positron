import { authFetch, type AuthFetchOptions } from "@shared/auth";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface ApiResponse<T = any> {
    success: boolean;
    message?: string;
    data?: T;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function apiFetch<T = any>(
    endpoint: string,
    options: AuthFetchOptions = {}
): Promise<ApiResponse<T>> {
    return authFetch<ApiResponse<T>>(endpoint, options);
}
