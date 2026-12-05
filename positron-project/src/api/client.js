import { authFetch } from "@shared/auth";

export async function apiFetch(endpoint, options = {}) {
    return authFetch(endpoint, options);
}
