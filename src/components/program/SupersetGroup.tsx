import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, X } from 'lucide-react';
import { AddChipButton } from './AddAction';
import { ExerciseCard, NoteField } from './ExerciseCard';
import { memberDragId, type DraftExercise, type WeekField } from './programDraft';
import styles from './SupersetGroup.module.css';

export interface SupersetGroupProps {
  /** `superset_groups.label` — "Superset" unless the trainer renamed it. */
  label: string;
  dragId: string;
  items: DraftExercise[];
  weeks: number;
  note: string | null;
  onAddMember: () => void;
  onUngroup: () => void;
  onNoteChange: (note: string) => void;
  onRenameExercise: (exerciseId: string, name: string) => void;
  onLoadTargetChange: (exerciseId: string, load: string) => void;
  onRemoveExercise: (exerciseId: string) => void;
  onWeekChange: (exerciseId: string, week: number, field: WeekField, value: string) => void;
}

/** Violet container wrapping the exercises that make up one superset. */
export function SupersetGroup({
  label,
  dragId,
  items,
  weeks,
  note,
  onAddMember,
  onUngroup,
  onNoteChange,
  onRenameExercise,
  onLoadTargetChange,
  onRemoveExercise,
  onWeekChange,
}: SupersetGroupProps) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id: dragId });

  const memberIds = items.map((item) => memberDragId(item.id));

  return (
    <div
      ref={setNodeRef}
      className={[styles.group, isDragging ? styles.dragging : ''].filter(Boolean).join(' ')}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      role="group"
      aria-label={label}
    >
      <div className={styles.header}>
        <div className={styles.headerLeft}>
          <span className={styles.chip}>
            <button
              type="button"
              ref={setActivatorNodeRef}
              className={styles.grip}
              aria-label="Riordina superset"
              {...attributes}
              {...listeners}
            >
              <GripVertical size={16} />
            </button>
            <span className={styles.title}>{label}</span>
          </span>
          <AddChipButton label="Aggiungi esercizio al superset" onClick={onAddMember} />
        </div>
        <button
          type="button"
          className={styles.ungroup}
          onClick={onUngroup}
          aria-label="Sciogli il superset"
        >
          <X size={14} />
        </button>
      </div>

      <div className={styles.body}>
        <SortableContext items={memberIds} strategy={verticalListSortingStrategy}>
          {items.map((item) => (
            <ExerciseCard
              key={item.id}
              exercise={item}
              weeks={weeks}
              variant="nested"
              dragId={memberDragId(item.id)}
              onRename={(name) => onRenameExercise(item.id, name)}
              onLoadTargetChange={(load) => onLoadTargetChange(item.id, load)}
              onRemove={() => onRemoveExercise(item.id)}
              onWeekChange={(week, field, value) => onWeekChange(item.id, week, field, value)}
            />
          ))}
        </SortableContext>

        {items.length === 0 && (
          <p className={styles.empty}>Nessun esercizio nel superset.</p>
        )}

        <NoteField value={note} onChange={onNoteChange} label="Aggiungi note" />
      </div>
    </div>
  );
}
