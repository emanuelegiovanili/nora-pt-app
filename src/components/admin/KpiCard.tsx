import type { ReactNode } from 'react';
import styles from './KpiCard.module.css';

/** Positive deltas are green, descriptive captions grey, drops red. */
export type KpiTone = 'positive' | 'neutral' | 'negative';

export interface KpiCardProps {
  label: string;
  value: ReactNode;
  caption: string;
  tone?: KpiTone;
}

export function KpiGrid({ children }: { children: ReactNode }) {
  return <div className={styles.grid}>{children}</div>;
}

export function KpiCard({ label, value, caption, tone = 'neutral' }: KpiCardProps) {
  return (
    <article className={styles.card}>
      <span className={styles.label}>{label}</span>
      <span className={styles.value}>{value}</span>
      <span className={`${styles.caption} ${styles[tone]}`}>{caption}</span>
    </article>
  );
}

/** Same footprint as a real card, so the grid does not jump while loading. */
export function KpiSkeleton() {
  return (
    <article className={styles.card} aria-hidden="true">
      <span className={`${styles.ghost} ${styles.ghostLabel}`} />
      <span className={`${styles.ghost} ${styles.ghostValue}`} />
      <span className={`${styles.ghost} ${styles.ghostCaption}`} />
    </article>
  );
}
