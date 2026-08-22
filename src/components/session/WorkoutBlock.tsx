import { Check, StickyNote } from 'lucide-react';
import type { ExerciseBlock, ExerciseWithDetail } from '../../lib/api';
import { parseLoad } from '../../types/database';
import {
  draftKey,
  firstOpenRound,
  formatNumber,
  isRoundDone,
  noteOf,
  parseReps,
  roundCountOf,
  setCountOf,
  type DraftMap,
} from './sets';
import styles from './WorkoutBlock.module.css';

type RowState = 'done' | 'current' | 'pending';

export interface WorkoutBlockProps {
  block: ExerciseBlock;
  /** Sequential exercise numbers for the whole day. */
  numbers: Map<string, number>;
  drafts: DraftMap;
  onValueChange: (
    exerciseInstanceId: string,
    setNumber: number,
    field: 'reps' | 'load',
    value: string,
  ) => void;
  onValueCommit: (exerciseInstanceId: string, setNumber: number) => void;
  onConfirmRound: (block: ExerciseBlock, round: number) => void;
  onUndoRound: (block: ExerciseBlock, round: number) => void;
  onOpenNotes: (subtitle: string, body: string) => void;
  /** The round currently being written, so its button can show as busy. */
  busyRound: number | null;
}

/**
 * One card of the active workout: either a standalone exercise or a whole
 * superset. A superset shares a single set pill and a single confirm button
 * per round, with one reps/load input stacked per member exercise.
 */
export function WorkoutBlock({
  block,
  numbers,
  drafts,
  onValueChange,
  onValueCommit,
  onConfirmRound,
  onUndoRound,
  onOpenNotes,
  busyRound,
}: WorkoutBlockProps) {
  const rounds = roundCountOf(block);
  const openRound = firstOpenRound(block, drafts);

  const groupLabel = block.label ?? 'Superset';
  const noted = block.items.filter((item) => noteOf(item) !== null);
  const notesSubtitle = block.isSuperset ? groupLabel : (block.items[0]?.name ?? '');
  const notesBody = block.isSuperset
    ? noted.map((item) => `${item.name}\n${noteOf(item)}`).join('\n\n')
    : (noteOf(block.items[0]) ?? '');

  return (
    <article className={styles.card}>
      {block.isSuperset ? (
        <header className={styles.supersetHeader}>
          <h2 className={styles.cardTitle}>{groupLabel}</h2>
          <div className={styles.chips}>
            {block.items.map((item, index) => (
              <span key={item.id} className={styles.chipGroup}>
                {index > 0 && <span className={styles.chipPlus}>+</span>}
                <span className={styles.chip}>{item.name}</span>
              </span>
            ))}
          </div>
        </header>
      ) : (
        <header className={styles.header}>
          <h2 className={styles.cardTitle}>{block.items[0].name}</h2>
          {/* The Figma header keeps an empty right slot; the exercise ordinal
              from the design placeholder ("Esercizio N") lives there. */}
          <span className={styles.ordinal}>Esercizio {numbers.get(block.items[0].id) ?? 0}</span>
        </header>
      )}

      <div className={styles.body}>
        {noted.length > 0 && (
          <button
            type="button"
            className={styles.notesBar}
            onClick={() => onOpenNotes(notesSubtitle, notesBody)}
          >
            <span className={styles.notesLeft}>
              <StickyNote size={16} aria-hidden="true" />
              Note
            </span>
            <span className={styles.notesView}>Visualizza</span>
          </button>
        )}

        <div className={styles.table}>
          <div className={styles.headRow} aria-hidden="true">
            <span className={styles.colSet}>Set</span>
            <span className={styles.colValue}>Ripetizioni</span>
            <span className={styles.colValue}>Peso</span>
            <span className={styles.colAction} />
          </div>

          {Array.from({ length: rounds }, (_, i) => {
            const round = i + 1;
            const done = isRoundDone(block, round, drafts);
            const state: RowState = done ? 'done' : round === openRound ? 'current' : 'pending';

            return (
              <SetRow
                key={round}
                block={block}
                round={round}
                state={state}
                drafts={drafts}
                busy={busyRound === round}
                onValueChange={onValueChange}
                onValueCommit={onValueCommit}
                onConfirm={() => onConfirmRound(block, round)}
                onUndo={() => onUndoRound(block, round)}
              />
            );
          })}
        </div>
      </div>
    </article>
  );
}

interface SetRowProps {
  block: ExerciseBlock;
  round: number;
  state: RowState;
  drafts: DraftMap;
  busy: boolean;
  onValueChange: WorkoutBlockProps['onValueChange'];
  onValueCommit: WorkoutBlockProps['onValueCommit'];
  onConfirm: () => void;
  onUndo: () => void;
}

function SetRow({
  block,
  round,
  state,
  drafts,
  busy,
  onValueChange,
  onValueCommit,
  onConfirm,
  onUndo,
}: SetRowProps) {
  const members = block.items.filter((item) => round <= setCountOf(item));

  return (
    <div className={styles.row}>
      <span
        className={[styles.pill, state === 'current' ? styles.pillCurrent : '']
          .filter(Boolean)
          .join(' ')}
      >
        {round}
      </span>

      <div className={styles.colValue}>
        <div className={styles.stack}>
          {members.map((item) => (
            <SetInput
              key={item.id}
              item={item}
              round={round}
              field="reps"
              drafts={drafts}
              onValueChange={onValueChange}
              onValueCommit={onValueCommit}
            />
          ))}
        </div>
      </div>

      <div className={styles.colValue}>
        <div className={styles.stack}>
          {members.map((item) => (
            <SetInput
              key={item.id}
              item={item}
              round={round}
              field="load"
              drafts={drafts}
              onValueChange={onValueChange}
              onValueCommit={onValueCommit}
            />
          ))}
        </div>
      </div>

      <button
        type="button"
        className={[
          styles.confirm,
          state === 'done' ? styles.confirmDone : '',
          state === 'current' ? styles.confirmCurrent : '',
          state === 'pending' ? styles.confirmPending : '',
        ]
          .filter(Boolean)
          .join(' ')}
        disabled={state === 'pending' || busy}
        aria-pressed={state === 'done'}
        aria-label={
          state === 'done' ? `Annulla la serie ${round}` : `Conferma la serie ${round}`
        }
        onClick={state === 'done' ? onUndo : onConfirm}
      >
        <Check size={16} aria-hidden="true" />
      </button>
    </div>
  );
}

interface SetInputProps {
  item: ExerciseWithDetail;
  round: number;
  field: 'reps' | 'load';
  drafts: DraftMap;
  onValueChange: WorkoutBlockProps['onValueChange'];
  onValueCommit: WorkoutBlockProps['onValueCommit'];
}

function SetInput({
  item,
  round,
  field,
  drafts,
  onValueChange,
  onValueCommit,
}: SetInputProps) {
  const draft = drafts[draftKey(item.id, round)];
  // `target.load` is free text ("120 kg", "RPE 8"); the input only takes numbers.
  const target =
    field === 'reps' ? parseReps(item.target.reps) : parseLoad(item.target.load);
  const placeholder = target != null ? formatNumber(target) : '—';
  const unit = field === 'reps' ? 'ripetizioni' : 'peso in kg';
  const value = (field === 'reps' ? draft?.reps : draft?.load) ?? '';

  return (
    <input
      className={styles.input}
      type="text"
      inputMode={field === 'reps' ? 'numeric' : 'decimal'}
      autoComplete="off"
      value={value}
      placeholder={placeholder}
      aria-label={`${item.name} — serie ${round}, ${unit}`}
      onChange={(event) => onValueChange(item.id, round, field, event.target.value)}
      onBlur={() => onValueCommit(item.id, round)}
    />
  );
}
