const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api";

export async function apiFetch(endpoint, options = {}) {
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

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.message || `Erreur serveur (${response.status})`);
    }

    return data;
}