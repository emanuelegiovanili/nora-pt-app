import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  horizontalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { X } from 'lucide-react';
import type { DraftDay } from './programDraft';
import styles from './DayTabs.module.css';

export interface DayTabsProps {
  days: DraftDay[];
  selectedDayId: string;
  onSelect: (dayId: string) => void;
  onAdd: () => void;
  onRemove: (dayId: string) => void;
  /** `offset` is -1 / +1 — used by both drag and Alt+Arrow. */
  onMove: (dayId: string, offset: number) => void;
}

interface DayTabProps {
  day: DraftDay;
  index: number;
  total: number;
  selected: boolean;
  onSelect: () => void;
  onRemove: () => void;
  onMove: (offset: number) => void;
}

function DayTab({ day, index, total, selected, onSelect, onRemove, onMove }: DayTabProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: day.id,
  });

  // dnd-kit's own key handling would swallow Enter/Space, which must keep
  // selecting the day; Alt+Arrow is the keyboard equivalent of dragging.
  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (!event.altKey) return;
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      onMove(-1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      onMove(1);
    }
  };

  return (
    <div
      ref={setNodeRef}
      className={styles.tabWrap}
      style={{ transform: CSS.Translate.toString(transform), transition }}
    >
      <button
        type="button"
        id={`day-tab-${day.id}`}
        aria-selected={selected}
        aria-controls={`day-panel-${day.id}`}
        className={[styles.tab, selected ? styles.tabActive : '', isDragging ? styles.tabDragging : '']
          .filter(Boolean)
          .join(' ')}
        onClick={onSelect}
        {...attributes}
        {...listeners}
        // After the spread: dnd-kit sets role="button", but this is a tab.
        role="tab"
        onKeyDown={handleKeyDown}
        title={`${day.label} — trascina o usa Alt + frecce per riordinare (${index + 1} di ${total})`}
      >
        {day.label}
      </button>
      {selected && total > 1 && (
        <button
          type="button"
          className={styles.removeDay}
          onClick={onRemove}
          aria-label={`Elimina ${day.label}`}
        >
          <X size={12} />
        </button>
      )}
    </div>
  );
}

/** `Giorno A` / `Giorno B` / … plus the dashed `+ Giorno` tab. */
export function DayTabs({ days, selectedDayId, onSelect, onAdd, onRemove, onMove }: DayTabsProps) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor),
  );

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const from = days.findIndex((d) => d.id === active.id);
    const to = days.findIndex((d) => d.id === over.id);
    if (from === -1 || to === -1) return;
    onMove(String(active.id), to - from);
  };

  return (
    <div className={styles.tabs} role="tablist" aria-label="Giorni della programmazione">
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={days.map((d) => d.id)} strategy={horizontalListSortingStrategy}>
          {days.map((day, index) => (
            <DayTab
              key={day.id}
              day={day}
              index={index}
              total={days.length}
              selected={day.id === selectedDayId}
              onSelect={() => onSelect(day.id)}
              onRemove={() => onRemove(day.id)}
              onMove={(offset) => onMove(day.id, offset)}
            />
          ))}
        </SortableContext>
      </DndContext>

      <button type="button" className={styles.addDay} onClick={onAdd}>
        + Giorno
      </button>
    </div>
  );
}
