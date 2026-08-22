import { useState } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, X } from 'lucide-react';
import { AddAction } from './AddAction';
import { WeekStrip } from './WeekStrip';
import type { DraftExercise, WeekField } from './programDraft';
import styles from './ExerciseCard.module.css';

export interface NoteSlot {
  value: string | null;
  onChange: (note: string) => void;
  /** Copy differs between an exercise note and a shared superset note. */
  label?: string;
}

export interface ExerciseCardProps {
  exercise: DraftExercise;
  weeks: number;
  /** `nested` = inside a superset: white fill, no own note row. */
  variant: 'standalone' | 'nested';
  dragId: string;
  onRename: (name: string) => void;
  /** Base `load_target`; the week pills only carry the percentage on top of it. */
  onLoadTargetChange: (load: string) => void;
  onRemove: () => void;
  onWeekChange: (week: number, field: WeekField, value: string) => void;
  note?: NoteSlot;
}

/** Inline note editor behind the shared `Aggiungi note` control. */
export function NoteField({ value, onChange, label = 'Aggiungi note' }: NoteSlot) {
  const [open, setOpen] = useState(false);
  const hasNote = Boolean(value && value.trim());

  if (!open && !hasNote) {
    return (
      <div className={styles.noteRow}>
        <AddAction label={label} onClick={() => setOpen(true)} />
      </div>
    );
  }

  return (
    <div className={styles.noteRow}>
      <textarea
        className={styles.note}
        value={value ?? ''}
        rows={2}
        placeholder="Note per il cliente…"
        aria-label={label}
        autoFocus={open}
        onChange={(event) => onChange(event.target.value)}
        onBlur={() => setOpen(false)}
      />
    </div>
  );
}

export function ExerciseCard({
  exercise,
  weeks,
  variant,
  dragId,
  onRename,
  onLoadTargetChange,
  onRemove,
  onWeekChange,
  note,
}: ExerciseCardProps) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id: dragId });

  const name = exercise.name || 'Esercizio';

  return (
    <div
      ref={setNodeRef}
      className={[
        styles.card,
        variant === 'nested' ? styles.nested : styles.standalone,
        isDragging ? styles.dragging : '',
      ]
        .filter(Boolean)
        .join(' ')}
      style={{ transform: CSS.Translate.toString(transform), transition }}
    >
      <div className={styles.header}>
        <div className={styles.headerLeft}>
          <button
            type="button"
            ref={setActivatorNodeRef}
            className={styles.grip}
            aria-label={`Riordina ${name}`}
            {...attributes}
            {...listeners}
          >
            <GripVertical size={16} />
          </button>
          <input
            className={styles.name}
            value={exercise.name}
            placeholder="Nome esercizio"
            aria-label="Nome esercizio"
            onChange={(event) => onRename(event.target.value)}
          />
        </div>
        <input
          className={styles.load}
          value={exercise.loadTarget}
          placeholder="Carico"
          aria-label={`Carico di partenza, ${name}`}
          onChange={(event) => onLoadTargetChange(event.target.value)}
        />
        <button
          type="button"
          className={styles.remove}
          onClick={onRemove}
          aria-label={`Rimuovi ${name}`}
        >
          <X size={14} />
        </button>
      </div>

      <WeekStrip exercise={exercise} weeks={weeks} onChange={onWeekChange} />

      {note && <NoteField {...note} />}
    </div>
  );
}
