import { Apple } from 'lucide-react';
import styles from './DietPage.module.css';

/**
 * The nutrition plan is not part of the current Figma scope — the tab exists in
 * the bottom bar, so it gets an honest placeholder rather than a stub screen.
 */
export default function DietPage() {
  return (
    <div className={styles.page}>
      <div className={styles.icon} aria-hidden="true">
        <Apple size={28} />
      </div>
      <h1 className={styles.title}>Dieta</h1>
      <p className={styles.body}>
        Il tuo piano alimentare non è ancora disponibile in app. Appena Nora lo pubblica lo trovi
        qui, con i pasti della giornata e le quantità.
      </p>
    </div>
  );
}
