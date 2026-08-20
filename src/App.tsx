import { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AdminLayout } from './components/layout/AdminLayout';
import { MobileLayout } from './components/layout/MobileLayout';
import {
  AuthSplash,
  RequireAuth,
  RequireRole,
  RoleHomeRedirect,
} from './components/layout/RouteGuards';
import { LoginPage } from './pages/auth/LoginPage';
import { UpdatePrompt } from './components/pwa/UpdatePrompt';
import { useAuthStore } from './store/authStore';

// The admin bundle never ships to a client's phone, and vice versa.
const DashboardPage = lazy(() => import('./pages/admin/DashboardPage'));
const ClientsPage = lazy(() => import('./pages/admin/ClientsPage'));
const ProgramsPage = lazy(() => import('./pages/admin/ProgramsPage'));
const ProgramEditorPage = lazy(() => import('./pages/admin/ProgramEditorPage'));
const AssignProgramPage = lazy(() => import('./pages/admin/AssignProgramPage'));

const SessionePage = lazy(() => import('./pages/client/SessionePage'));
const WorkoutPage = lazy(() => import('./pages/client/WorkoutPage'));
const DietPage = lazy(() => import('./pages/client/DietPage'));
const SettingsPage = lazy(() => import('./pages/client/SettingsPage'));

export default function App() {
  const bootstrap = useAuthStore((s) => s.bootstrap);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  return (
    <BrowserRouter>
      <Suspense fallback={<AuthSplash />}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />

          <Route element={<RequireAuth />}>
            <Route path="/" element={<RoleHomeRedirect />} />

            {/* ------------------------------------------------ admin --- */}
            <Route element={<RequireRole role="admin" />}>
              <Route path="/admin" element={<AdminLayout />}>
                <Route index element={<DashboardPage />} />
                <Route path="clienti" element={<ClientsPage />} />
                <Route path="programmazioni" element={<ProgramsPage />} />
                <Route path="programmazioni/nuova" element={<ProgramEditorPage />} />
                <Route path="programmazioni/:programId" element={<ProgramEditorPage />} />
                <Route path="programmazioni/:programId/assegna" element={<AssignProgramPage />} />
                <Route path="assegna" element={<AssignProgramPage />} />
              </Route>
            </Route>

            {/* ----------------------------------------------- client --- */}
            <Route element={<RequireRole role="client" />}>
              <Route path="/app" element={<MobileLayout />}>
                <Route index element={<SessionePage />} />
                <Route path="dieta" element={<DietPage />} />
                <Route path="impostazioni" element={<SettingsPage />} />
              </Route>
              {/* The workout runs full-screen, outside the tab bar chrome. */}
              <Route path="/app/allenamento/:sessionId" element={<WorkoutPage />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      <UpdatePrompt />
    </BrowserRouter>
  );
}
