import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { StudioHomePage } from "./pages/StudioHomePage";
import { McdEditorPage } from "./pages/McdEditorPage";
import type { JSX } from "react";
import { ToastProvider } from "./components/ui/ToastNotification";


function RedirectToCentralAuth() {
    const redirectTarget = encodeURIComponent(window.location.href);
    window.location.replace(`/auth/?redirect=${redirectTarget}`);
    return null;
}

function RequireAuth({ children }: { children: JSX.Element }) {
    const { isAuthenticated, loading } = useAuth();

    if (loading) {
        return (
            <div
                style={{
                    minHeight: "100vh",
                    display: "grid",
                    placeItems: "center",
                    background: "#09090b",
                    color: "#fff",
                    fontFamily: "sans-serif",
                }}
            >
                Chargement...
            </div>
        );
    }

    if (!isAuthenticated) {
        return <RedirectToCentralAuth />;
    }

    return children;
}

function AppRoutes() {
    return (
        <Routes>
            <Route path="/login" element={<RedirectToCentralAuth />} />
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
            <ToastProvider>
                <BrowserRouter basename="/studio">
                    <AppRoutes />
                </BrowserRouter>
            </ToastProvider>
        </AuthProvider>
    );
}