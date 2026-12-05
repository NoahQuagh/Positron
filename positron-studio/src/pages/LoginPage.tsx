import { useState, type FormEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { apiFetch } from "../api/client";

export function LoginPage() {
    const { login } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const from = (location.state as { from?: string })?.from || "/";

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        setError("");
        setLoading(true);

        try {
            const res = await apiFetch("/login", {
                method: "POST",
                body: JSON.stringify({ email, password }),
            });

            const token = (res.data as { token?: string })?.token;
            const userData = (res.data as { user?: any })?.user ?? res.data?.[0];

            if (res.success && token && userData) {
                login(userData, token);
                navigate(from, { replace: true });
            } else {
                setError(res.message || "Réponse serveur invalide.");
            }
        } catch (err: any) {
            setError(err?.message || "Identifiants incorrects ou erreur serveur.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "#09090b", color: "#fff", fontFamily: "sans-serif" }}>
            <form
                onSubmit={handleSubmit}
                style={{
                    width: 340,
                    padding: 24,
                    borderRadius: 12,
                    background: "#18181b",
                    border: "1px solid #27272a",
                    display: "flex",
                    flexDirection: "column",
                    gap: 12,
                }}
            >
                <h2 style={{ margin: 0 }}>Positron Studio</h2>
                <p style={{ margin: 0, fontSize: 13, color: "#a1a1aa" }}>Connectez-vous avec votre compte Positron</p>

                <input
                    type="email"
                    placeholder="E-mail"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    style={{ padding: 10, borderRadius: 8, border: "1px solid #3f3f46", background: "#09090b", color: "#fff" }}
                />
                <input
                    type="password"
                    placeholder="Mot de passe"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    style={{ padding: 10, borderRadius: 8, border: "1px solid #3f3f46", background: "#09090b", color: "#fff" }}
                />

                {error && <div style={{ color: "#f87171", fontSize: 13 }}>{error}</div>}

                <button
                    type="submit"
                    disabled={loading}
                    style={{ padding: 10, borderRadius: 8, border: "none", background: "#3b82f6", color: "#fff", fontWeight: 600, cursor: "pointer" }}
                >
                    {loading ? "Connexion..." : "Se connecter"}
                </button>
            </form>
        </div>
    );
}