import type { ReactNode } from 'react';
import { Copy, Pencil } from 'lucide-react';
import { Button } from '../ui/Button';
import styles from './ProgramRow.module.css';

export interface ProgramRowProps {
  name: string;
  meta: string;
  badge: ReactNode;
  onDuplicate: () => void;
  onEdit: () => void;
}

/** Inset divided list — rows sit 20px in from the card edge (Figma 182:389). */
export function ProgramList({ children }: { children: ReactNode }) {
  return <ul className={styles.list}>{children}</ul>;
}

export function ProgramRow({ name, meta, badge, onDuplicate, onEdit }: ProgramRowProps) {
  return (
    <li className={styles.row}>
      <span className={styles.text}>
        <span className={styles.name}>{name}</span>
        <span className={styles.meta}>{meta}</span>
      </span>

      <span className={styles.badge}>{badge}</span>

      <span className={styles.actions}>
        <Button
          variant="ghost"
          size="sm"
          iconOnly
          className={styles.iconButton}
          icon={<Copy size={14} />}
          onClick={onDuplicate}
          aria-label={`Duplica ${name}`}
          title="Duplica"
        />
        <Button
          variant="ghost"
          size="sm"
          iconOnly
          className={styles.iconButton}
          icon={<Pencil size={14} />}
          onClick={onEdit}
          aria-label={`Modifica ${name}`}
          title="Modifica"
        />
      </span>
    </li>
  );
}
