import type { ReactNode } from 'react';
import styles from './Badge.module.css';

type Tone = 'neutral' | 'success' | 'warning' | 'danger' | 'accent';

export interface BadgeProps {
  tone?: Tone;
  icon?: ReactNode;
  medium?: boolean;
  children: ReactNode;
  className?: string;
}

export function Badge({ tone = 'neutral', icon, medium = false, children, className }: BadgeProps) {
  const classes = [styles.badge, styles[tone], medium ? styles.medium : '', className ?? '']
    .filter(Boolean)
    .join(' ');

  return (
    <span className={classes}>
      {icon}
      {children}
    </span>
  );
}
