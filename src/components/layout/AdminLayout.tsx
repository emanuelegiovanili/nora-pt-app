import type { ReactNode } from 'react';
import { fullName } from '../../types/database';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { CalendarDays, LayoutDashboard, LogOut, Users } from 'lucide-react';
import { Avatar } from '../ui/Avatar';
import { useAuthStore } from '../../store/authStore';
import styles from './AdminLayout.module.css';

const NAV_ITEMS = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/clienti', label: 'Clienti', icon: Users, end: false },
  { to: '/admin/programmazioni', label: 'Programmazioni', icon: CalendarDays, end: false },
] as const;

export interface AdminHeaderProps {
  breadcrumb?: string[];
  title?: string;
  actions?: ReactNode;
}

/** Pages render their own header via <AdminHeader/> inside the outlet context. */
export function AdminHeader({ breadcrumb, title, actions }: AdminHeaderProps) {
  return (
    <header className={styles.header}>
      {breadcrumb ? (
        <nav className={styles.breadcrumb} aria-label="Percorso">
          {breadcrumb.map((crumb, index) => {
            const isLast = index === breadcrumb.length - 1;
            return (
              <span key={crumb} className={isLast ? styles.breadcrumbCurrent : undefined}>
                {crumb}
                {!isLast && ' ›'}
              </span>
            );
          })}
        </nav>
      ) : (
        <h1 className={styles.headerTitle}>{title}</h1>
      )}
      <div className={styles.headerActions}>{actions}</div>
    </header>
  );
}

/** Padded page body that sits under <AdminHeader/>. */
export function AdminContent({ children }: { children: ReactNode }) {
  return <div className={styles.content}>{children}</div>;
}

export function AdminLayout() {
  const profile = useAuthStore((s) => s.profile);
  const profileName = profile ? fullName(profile) : '';
  const signOut = useAuthStore((s) => s.signOut);
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await signOut();
    navigate('/login', { replace: true });
  };

  return (
    <div className={styles.shell}>
      <aside className={styles.sidebar}>
        <div className={styles.brand}>
          <span className={styles.brandName}>Nora</span>
          <span className={styles.brandTagline}>Coaching &amp; Nutrition</span>
        </div>

        <div className={styles.navGroup}>
          <span className={styles.groupLabel}>Gestionale</span>
          <nav className={styles.nav}>
            {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  [styles.navItem, isActive ? styles.navItemActive : ''].filter(Boolean).join(' ')
                }
              >
                <Icon size={16} />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>
        </div>

        <div className={styles.user}>
          <Avatar name={profileName || 'Nora'} />
          <div className={styles.userText}>
            <span className={styles.userName}>{profileName || 'Admin'}</span>
            <span className={styles.userRole}>Admin</span>
          </div>
          <button
            type="button"
            className={styles.signOut}
            onClick={handleSignOut}
            aria-label="Esci"
            title="Esci"
          >
            <LogOut size={16} />
          </button>
        </div>
      </aside>

      <div className={styles.main}>
        <Outlet />
      </div>
    </div>
  );
}

export { styles as adminLayoutStyles };
