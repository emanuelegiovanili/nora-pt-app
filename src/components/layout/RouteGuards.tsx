import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import type { UserRole } from '../../types/database';
import styles from './RouteGuards.module.css';

/** Shown while the persisted session is being restored. */
export function AuthSplash() {
  return (
    <div className={styles.splash}>
      <span className={styles.brand}>Nora</span>
      <span className={styles.spinner} aria-label="Caricamento" />
    </div>
  );
}

export function homeFor(role: UserRole | null | undefined): string {
  return role === 'admin' ? '/admin' : '/app';
}

/**
 * Blocks rendering until `initialized` flips. Without this the guard would run
 * on the very first paint — before getSession() resolves — and bounce a
 * perfectly valid session to /login, which is what made "ricordami" look broken.
 */
export function RequireAuth() {
  const initialized = useAuthStore((s) => s.initialized);
  const session = useAuthStore((s) => s.session);
  const location = useLocation();

  if (!initialized) return <AuthSplash />;

  if (!session) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  return <Outlet />;
}

/** Role gate. Sits inside <RequireAuth/>, so a session is already guaranteed. */
export function RequireRole({ role }: { role: UserRole }) {
  const initialized = useAuthStore((s) => s.initialized);
  const profile = useAuthStore((s) => s.profile);

  if (!initialized) return <AuthSplash />;

  // The session exists but the profile row has not landed yet.
  if (!profile) return <AuthSplash />;

  if (profile.role !== role) {
    return <Navigate to={homeFor(profile.role)} replace />;
  }

  return <Outlet />;
}

/** Sends "/" to the right home for the signed-in role. */
export function RoleHomeRedirect() {
  const initialized = useAuthStore((s) => s.initialized);
  const session = useAuthStore((s) => s.session);
  const profile = useAuthStore((s) => s.profile);

  if (!initialized) return <AuthSplash />;
  if (!session) return <Navigate to="/login" replace />;
  if (!profile) return <AuthSplash />;

  return <Navigate to={homeFor(profile.role)} replace />;
}
