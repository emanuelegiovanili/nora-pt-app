import { Plus } from 'lucide-react';
import styles from './AddAction.module.css';

export type AddActionTone = 'neutral' | 'superset';

export interface AddActionProps {
  label: string;
  tone?: AddActionTone;
  onClick: () => void;
}

/**
 * The ghost "chip + label" control the design reuses for
 * `Aggiungi esercizio`, `Aggiungi Superset` and `Aggiungi note`.
 */
export function AddAction({ label, tone = 'neutral', onClick }: AddActionProps) {
  return (
    <button
      type="button"
      className={`${styles.action} ${tone === 'superset' ? styles.superset : styles.neutral}`}
      onClick={onClick}
    >
      <span className={styles.chip} aria-hidden="true">
        <Plus size={13} />
      </span>
      <span className={styles.label}>{label}</span>
    </button>
  );
}

/** Icon-only sibling: the 20 × 20 "+" chip in the superset header. */
export function AddChipButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className={styles.chipButton} onClick={onClick} aria-label={label}>
      <Plus size={13} />
    </button>
  );
}
