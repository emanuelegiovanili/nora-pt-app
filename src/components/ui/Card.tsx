import type { ReactNode } from 'react';
import styles from './Card.module.css';

export interface CardProps {
  title?: ReactNode;
  actions?: ReactNode;
  flush?: boolean;
  children: ReactNode;
  className?: string;
}

export function Card({ title, actions, flush = false, children, className }: CardProps) {
  return (
    <section className={[styles.card, className ?? ''].filter(Boolean).join(' ')}>
      {(title || actions) && (
        <header className={styles.header}>
          {typeof title === 'string' ? <h2 className={styles.title}>{title}</h2> : title}
          {actions}
        </header>
      )}
      <div className={[styles.body, flush ? styles.flush : ''].filter(Boolean).join(' ')}>
        {children}
      </div>
    </section>
  );
}

export function CardRows({ children }: { children: ReactNode }) {
  return <div className={styles.rows}>{children}</div>;
}

export function CardRow({ children }: { children: ReactNode }) {
  return <div className={styles.row}>{children}</div>;
}
