import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { LoginPage } from "./pages/LoginPage";
import { StudioHomePage } from "./pages/StudioHomePage";
import { McdEditorPage } from "./pages/McdEditorPage";
import type {JSX} from "react";

function RequireAuth({ children }: { children: JSX.Element }) {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
        <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "#09090b", color: "#fff", fontFamily: "sans-serif" }}>
          Chargement...
        </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname + location.search }} replace />;
  }

  return children;
}

function AppRoutes() {
  const { isAuthenticated } = useAuth();

  return (
      <Routes>
        <Route path="/login" element={isAuthenticated ? <Navigate to="/" replace /> : <LoginPage />} />
        <Route
            path="/"
            element={
              <RequireAuth>
                <StudioHomePage />
              </RequireAuth>
            }
        />
        <Route
            path="/mcd"
            element={
              <RequireAuth>
                <McdEditorPage />
              </RequireAuth>
            }
        />
        <Route
            path="/mcd/:uuid"
            element={
              <RequireAuth>
                <McdEditorPage />
              </RequireAuth>
            }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
  );
}

export default function App() {
  return (
      <AuthProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AuthProvider>
  );
}