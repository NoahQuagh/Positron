import { useState, type FormEvent } from "react";
import { AuthProvider, useAuth} from "./context/AuthContext";
import { apiFetch } from "./api/client";
import { McdEditor } from "./modules/mcd/McdEditor";

type EditorMode = "uml" | "mcd" | null;

function LoginView() {
  const { login } = useAuth();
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
        body: JSON.stringify({
          email,
          password,
        }),
      });

      const token = (res.data as {token?: string})?.token;
      const userData = (res.data as {user?: any})?.user ?? res.data?.[0];

      if (res.success && token && userData) {
        login(userData, token);
      } else {
        setError(res.message || "Réponse serveur invalide.");
      }
    } catch (err) {
      setError(err.message || "Identifiants incorrects ou erreur serveur.");
    } finally {
      setLoading(false);
    }
  };

  return (
      <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "#09090b", color: "#fff", fontFamily: "sans-serif" }}>
        <form onSubmit={handleSubmit} style={{ width: 340, padding: 24, borderRadius: 12, background: "#18181b", border: "1px solid #27272a", display: "flex", flexDirection: "column", gap: 12 }}>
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

          <button type="submit" disabled={loading} style={{ padding: 10, borderRadius: 8, border: "none", background: "#3b82f6", color: "#fff", fontWeight: 600, cursor: "pointer" }}>
            {loading ? "Connexion..." : "Se connecter"}
          </button>
        </form>
      </div>
  );
}

function StudioHub() {
  const { user, logout } = useAuth();
  const [activeEditor, setActiveEditor] = useState<EditorMode>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get("diagram") ? "mcd" : null;
  });

  const displayName = `${user?.firstName ?? ""} ${user?.lastName ?? ""}`.trim() || user?.email || "Utilisateur";

  if (activeEditor) {
    return (
        <div style={{ height: "100vh", display: "flex", flexDirection: "column", background: "#09090b", color: "#fff", fontFamily: "sans-serif" }}>
          <header style={{ height: 48, padding: "0 16px", borderBottom: "1px solid #27272a", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <button onClick={() => setActiveEditor(null)} style={{
                padding: "4px 10px",
                height: "28px",
                width: "36px",
                borderRadius: 6,
                background: "#27272a",
                color: "#fff",
                border: "none",
                cursor: "pointer"
              }}>
                <i className="ti ti-chevron-left"></i>
              </button>
              <strong>{activeEditor === "uml" ? "Studio UML" : "Studio MCD"}</strong>
            </div>
            <span style={{ fontSize: 13, color: "#a1a1aa" }}>{displayName}</span>
          </header>

          <main style={{ flex: 1, overflow: "hidden" }}>
            {activeEditor === "mcd" ? (
                <McdEditor />
            ) : (
                <div style={{ height: "100%", display: "grid", placeItems: "center", color: "#71717a" }}>
                  Canvas UML prêt à être implémenté
                </div>
            )}
          </main>
        </div>
    );
  }

  return (
      <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", background: "#09090b", color: "#fff", fontFamily: "sans-serif" }}>
        <header style={{ padding: "16px 24px", borderBottom: "1px solid #27272a", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <strong>Positron Studio</strong>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span style={{ fontSize: 14, color: "#a1a1aa" }}>{displayName}</span>
            <button onClick={logout} style={{ padding: "6px 12px", borderRadius: 6, background: "#27272a", color: "#fff", border: "none", cursor: "pointer" }}>
              Déconnexion
            </button>
          </div>
        </header>

        <main style={{ flex: 1, display: "grid", placeItems: "center" }}>
          <div style={{ display: "flex", gap: 20 }}>
            <button
                onClick={() => setActiveEditor("uml")}
                style={{ width: 240, height: 140, borderRadius: 12, border: "1px solid #27272a", background: "#18181b", color: "#fff", cursor: "pointer", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", gap: 8 }}
            >
              <span style={{ fontSize: 18, fontWeight: 600 }}>Diagramme de classes UML</span>
            </button>

            <button
                onClick={() => setActiveEditor("mcd")}
                style={{ width: 240, height: 140, borderRadius: 12, border: "1px solid #27272a", background: "#18181b", color: "#fff", cursor: "pointer", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", gap: 8 }}
            >
              <span style={{ fontSize: 18, fontWeight: 600 }}>Modèle Conceptuel (MCD)</span>
            </button>
          </div>
        </main>
      </div>
  );
}

function Root() {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
        <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "#09090b", color: "#fff", fontFamily: "sans-serif" }}>
          Chargement...
        </div>
    );
  }

  return isAuthenticated ? <StudioHub /> : <LoginView />;
}

export default function App() {
  return (
      <AuthProvider>
        <Root />
      </AuthProvider>
  );
}