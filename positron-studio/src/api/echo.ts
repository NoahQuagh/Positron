import Echo from "laravel-echo";
import Pusher from "pusher-js";

declare global {
    interface Window {
        Pusher: typeof Pusher;
    }
}

window.Pusher = Pusher;

const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api";

export function createEchoInstance() {
    const token = localStorage.getItem("positron_token");

    return new Echo({
        broadcaster: "reverb",
        key: import.meta.env.VITE_REVERB_APP_KEY,
        wsHost: import.meta.env.VITE_REVERB_HOST || "127.0.0.1",
        wsPort: Number(import.meta.env.VITE_REVERB_PORT || 8080),
        wssPort: Number(import.meta.env.VITE_REVERB_PORT || 8080),
        forceTLS: (import.meta.env.VITE_REVERB_SCHEME || "http") === "https",
        enabledTransports: ["ws", "wss"],
        authEndpoint: `${API_URL}/broadcasting/auth`,
        auth: {
            headers: {
                Accept: "application/json",
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
        },
    });
}