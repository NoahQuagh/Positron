const API_URL: string = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api";

export interface ApiResponse<T = unknown> {
    success: boolean;
    message?: string;
    data?: T;
}

export async function apiFetch<T = unknown>(
    endpoint: string,
    options: RequestInit = {}
): Promise<ApiResponse<T>> {
    const token = localStorage.getItem("positron_token");

    const response = await fetch(`${API_URL}${endpoint}`, {
        ...options,
        headers: {
            "Accept": "application/json",
            "Content-Type": "application/json",
            ...(token ? { "Authorization": `Bearer ${token}` } : {}),
            ...options.headers,
        },
    });

    if (response.status === 401) {
        localStorage.removeItem("positron_token");
    }

    const data: ApiResponse<T> = await response.json();

    if (!response.ok) {
        throw new Error(data.message || `Erreur serveur (${response.status})`);
    }

    return data;
}