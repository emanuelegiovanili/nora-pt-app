import { useNavigate } from 'react-router-dom';
import { fullName } from '../../types/database';
import { Avatar } from '../ui/Avatar';
import { useAuthStore } from '../../store/authStore';
import styles from './MobileTopBar.module.css';

/**
 * The dark chrome that sits above every client screen: Nora wordmark, avatar
 * and "Esci". Extracted so `MobileLayout` (tabbed screens) and the full-screen
 * workout route render the exact same bar instead of two drifting copies.
 */
export function MobileTopBar() {
  const profile = useAuthStore((s) => s.profile);
  const profileName = profile ? fullName(profile) : '';
  const signOut = useAuthStore((s) => s.signOut);
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await signOut();
    navigate('/login', { replace: true });
  };

  return (
    <header className={styles.topbar}>
      <div className={styles.brand}>
        <span className={styles.brandName}>Nora</span>
        <span className={styles.brandTagline}>Coaching &amp; Nutrition</span>
      </div>
      <div className={styles.account}>
        <Avatar name={profileName || 'Cliente'} />
        <button type="button" className={styles.signOut} onClick={handleSignOut}>
          Esci
        </button>
      </div>
    </header>
  );
}
