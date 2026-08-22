import { NavLink, Outlet } from 'react-router-dom';
import { Apple, Dumbbell, Settings } from 'lucide-react';
import { MobileTopBar } from './MobileTopBar';
import styles from './MobileLayout.module.css';

/**
 * Three tabs, exactly as designed. "Storico" is deliberately absent — the
 * history lives inside Sessione, where the week navigator and the day
 * accordions let the client browse the whole programme.
 */
const TABS = [
  { to: '/app', label: 'Sessione', icon: Dumbbell, end: true },
  { to: '/app/dieta', label: 'Dieta', icon: Apple, end: false },
  { to: '/app/impostazioni', label: 'Impostazioni', icon: Settings, end: false },
] as const;

export function MobileLayout() {
  return (
    <div className={styles.shell}>
      <MobileTopBar />

      <main className={styles.content}>
        <Outlet />
      </main>

      <nav className={styles.tabbar} aria-label="Navigazione principale">
        {TABS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              [styles.tab, isActive ? styles.tabActive : ''].filter(Boolean).join(' ')
            }
          >
            <Icon size={16} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
