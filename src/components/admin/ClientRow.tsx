import type { ReactNode } from 'react';
import { Avatar } from '../ui/Avatar';
import { LevelMeter, type Level } from './LevelMeter';
import styles from './ClientRow.module.css';

export interface ClientRowProps {
  name: string;
  /** Green for active clients, neutral for idle/new ones (Figma 182:332). */
  tone?: 'success' | 'neutral';
  meta: string;
  /** Amber suffix such as "scade tra 5 gg". */
  warning?: string | null;
  level?: Level | null;
  /** Feedback chip or "Nuovo" badge; hidden on narrow viewports. */
  chip?: ReactNode;
  /** Trailing control (e.g. the "Assegna" button); never hidden. */
  action?: ReactNode;
  /** When set the whole row becomes a button. Omit it when `action` is used. */
  onSelect?: () => void;
}

/** Divided list shell shared by the dashboard, Clienti and Assegna screens. */
export function ClientList({ children }: { children: ReactNode }) {
  return <ul className={styles.list}>{children}</ul>;
}

export function ClientRow({
  name,
  tone = 'neutral',
  meta,
  warning,
  level,
  chip,
  action,
  onSelect,
}: ClientRowProps) {
  const content = (
    <>
      <Avatar name={name} tone={tone} size="lg" />

      <span className={styles.text}>
        <span className={styles.name}>{name}</span>
        <span className={styles.meta}>
          <span className={styles.metaText}>{meta}</span>
          {warning && <span className={styles.warning}>{warning}</span>}
        </span>
      </span>

      {level != null && <LevelMeter level={level} />}
      {chip && <span className={styles.chip}>{chip}</span>}
      {action && <span className={styles.action}>{action}</span>}
    </>
  );

  return (
    <li>
      {onSelect ? (
        <button type="button" className={`${styles.row} ${styles.clickable}`} onClick={onSelect}>
          {content}
        </button>
      ) : (
        <div className={styles.row}>{content}</div>
      )}
    </li>
  );
}
