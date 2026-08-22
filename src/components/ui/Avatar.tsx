import styles from './Avatar.module.css';

type Tone = 'dark' | 'success' | 'neutral';
type Size = 'sm' | 'md' | 'lg';

export interface AvatarProps {
  name: string;
  tone?: Tone;
  size?: Size;
  className?: string;
}

/** "Eleonora Giovanili" -> "EG"; single-word names fall back to one letter. */
export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function Avatar({ name, tone = 'dark', size = 'md', className }: AvatarProps) {
  const classes = [
    styles.avatar,
    size !== 'md' ? styles[size] : '',
    tone !== 'dark' ? styles[tone] : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <span className={classes} aria-hidden="true" title={name}>
      {initialsOf(name)}
    </span>
  );
}
