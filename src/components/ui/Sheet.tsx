import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import styles from './Sheet.module.css';

interface BaseProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  subtitle?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}

/** Locks body scroll and wires Escape + scrim clicks while a layer is open. */
function useDismissable(open: boolean, onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKeyDown);
    ref.current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  return ref;
}

function Layer({
  open,
  onClose,
  title,
  subtitle,
  footer,
  children,
  scrimClass,
  panelClass,
}: BaseProps & { scrimClass: string; panelClass: string }) {
  const panelRef = useDismissable(open, onClose);

  if (!open) return null;

  return createPortal(
    <div
      className={`${styles.scrim} ${scrimClass}`}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        className={panelClass}
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
      >
        <header className={styles.header}>
          <div className={styles.titles}>
            <span className={styles.title}>{title}</span>
            {subtitle && <span className={styles.subtitle}>{subtitle}</span>}
          </div>
          <button type="button" className={styles.close} onClick={onClose} aria-label="Chiudi">
            <X size={16} />
          </button>
        </header>
        <div className={styles.body}>{children}</div>
        {footer && <footer className={styles.footer}>{footer}</footer>}
      </div>
    </div>,
    document.body,
  );
}

export function BottomSheet(props: BaseProps) {
  return <Layer {...props} scrimClass={styles.scrimBottom} panelClass={styles.sheet} />;
}

export function Modal(props: BaseProps) {
  return <Layer {...props} scrimClass={styles.scrimCenter} panelClass={styles.dialog} />;
}
