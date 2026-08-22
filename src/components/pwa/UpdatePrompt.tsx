import { useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import styles from './UpdatePrompt.module.css';

/**
 * Surfaces a new service worker instead of swapping it silently mid-workout —
 * a reload while the client is logging sets would lose unsaved input.
 */
export function UpdatePrompt() {
  const [dismissed, setDismissed] = useState(false);

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisterError: (error) => console.error('[pwa] registrazione fallita', error),
  });

  if (!needRefresh || dismissed) return null;

  return (
    <div className={styles.toast} role="status">
      <span className={styles.text}>È disponibile una nuova versione di Nora.</span>
      <div className={styles.actions}>
        <button
          type="button"
          className={`${styles.action} ${styles.dismiss}`}
          onClick={() => {
            setNeedRefresh(false);
            setDismissed(true);
          }}
        >
          Più tardi
        </button>
        <button
          type="button"
          className={styles.action}
          onClick={() => void updateServiceWorker(true)}
        >
          Aggiorna
        </button>
      </div>
    </div>
  );
}
