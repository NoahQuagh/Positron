import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { ProtectedRoute } from "./components/common/ProtectedRoute";

import { MainLayout } from "./components/layout/MainLayout";
import { ProjectLayout } from "./components/layout/ProjectLayout.jsx";
import { LoginPage } from "./pages/LoginPage";
import { DashboardPage } from "./pages/home/DashboardPage";
import { ProjectsPage } from "./pages/home/ProjectsPage";
import { ReportsPage } from "./pages/home/ReportsPage";
import { StatistiquePage } from "./pages/home/StatistiquePage";
import { CalendarPage } from "./pages/home/CalendarPage";
import { ContributionsPage } from "./pages/home/ContributionsPage";
import { ProjectOverviewPage } from "./pages/project/ProjectOverviewPage.jsx";
import { TasksPage } from "./pages/home/TasksPage";
import { ToastProvider } from './components/ui/ToastNotification';
import {NotFoundPage} from "@/pages/NotFoundPage.jsx";
import {OfflineState} from "@/components/common/OfflineState.jsx";
import {ErrorBoundary} from "@/components/common/ErrorBoundary.jsx";
import {ProfilePage} from "@/pages/profile/ProfilePage.jsx";
import {ProjectTasksPage} from "@/pages/project/ProjectTasksPage.jsx";

export default function App() {
    return (
        <AuthProvider>
            <ToastProvider>
                <ErrorBoundary>
                    <OfflineState>
                        <BrowserRouter basename={import.meta.env.BASE_URL}>
                            <Routes>
                                <Route path="/login" element={<LoginPage />} />

                                <Route element={<ProtectedRoute />}>
                                    <Route element={<MainLayout />}>
                                        <Route path="/" element={<Navigate to="/dashboard" replace />} />
                                        <Route path="/dashboard" element={<DashboardPage />} />
                                        <Route path="/myprojects" element={<ProjectsPage />} />
                                        <Route path="/mycontributions" element={<ContributionsPage />} />
                                        <Route path="/:user" element={<ProfilePage />} />
                                        <Route path="/tasks" element={<TasksPage />} />
                                        <Route path="/calendar" element={<CalendarPage />} />
                                        <Route path="/stats" element={<StatistiquePage />} />
                                        <Route path="/reports" element={<ReportsPage />} />
                                    </Route>
                                </Route>

                                <Route path="/project/:projectId" element={<ProjectLayout />}>
                                    <Route index element={<ProjectOverviewPage />} />
                                    <Route path="tasks" element={<ProjectTasksPage />} />
                                </Route>

                                <Route path="*" element={<NotFoundPage />} />
                            </Routes>
                        </BrowserRouter>
                    </OfflineState>
                </ErrorBoundary>
            </ToastProvider>
        </AuthProvider>
    );
}
