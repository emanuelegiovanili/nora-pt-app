import { useState } from 'react';
import { fullName } from '../../types/database';
import { useNavigate } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { Avatar } from '../../components/ui/Avatar';
import { Button } from '../../components/ui/Button';
import { isRemembered, setRemembered } from '../../lib/supabase';
import { useAuthStore } from '../../store/authStore';
import styles from './SettingsPage.module.css';

export default function SettingsPage() {
  const profile = useAuthStore((s) => s.profile);
  const profileName = profile ? fullName(profile) : '';
  const signOut = useAuthStore((s) => s.signOut);
  const navigate = useNavigate();

  const [remember, setRemember] = useState(isRemembered);

  const toggleRemember = (next: boolean) => {
    setRemember(next);
    // Moves the existing token between localStorage and sessionStorage, so the
    // choice takes effect immediately — not just at the next sign-in.
    setRemembered(next);
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/login', { replace: true });
  };

  return (
    <div className={styles.page}>
      <section className={styles.profile}>
        <Avatar name={profileName || 'Nora'} size="lg" />
        <div className={styles.profileText}>
          <span className={styles.name}>{profileName || 'Utente'}</span>
          <span className={styles.email}>{profile?.email}</span>
        </div>
      </section>

      <section className={styles.group}>
        <h2 className={styles.groupTitle}>Accesso</h2>

        <label className={styles.row}>
          <span className={styles.rowText}>
            <span className={styles.rowLabel}>Ricordami su questo dispositivo</span>
            <span className={styles.rowHint}>
              Resti collegato anche dopo aver chiuso l’app. Disattivalo su dispositivi condivisi.
            </span>
          </span>
          <input
            type="checkbox"
            role="switch"
            className={styles.switch}
            checked={remember}
            onChange={(event) => toggleRemember(event.target.checked)}
          />
        </label>
      </section>

      <section className={styles.group}>
        <h2 className={styles.groupTitle}>Account</h2>
        <Button variant="secondary" icon={<LogOut size={16} />} onClick={handleSignOut} block>
          Esci
        </Button>
      </section>
    </div>
  );
}
