import { weekValues, type DraftExercise, type WeekField } from './programDraft';
import styles from './WeekStrip.module.css';

export interface WeekStripProps {
  exercise: DraftExercise;
  /** `Durata programmazione` — one pill per week. */
  weeks: number;
  onChange: (week: number, field: WeekField, value: string) => void;
}

interface WeekPillProps {
  week: number;
  exerciseName: string;
  sets: string;
  reps: string;
  loadPercent: string;
  onChange: (field: WeekField, value: string) => void;
}

function WeekPill({ week, exerciseName, sets, reps, loadPercent, onChange }: WeekPillProps) {
  const suffix = `settimana ${week} — ${exerciseName}`;

  return (
    <div className={styles.pill}>
      <span className={styles.week}>Sett. {week}</span>
      <div className={styles.values}>
        <input
          className={styles.field}
          type="number"
          inputMode="numeric"
          min={0}
          value={sets}
          onChange={(event) => onChange('sets', event.target.value)}
          aria-label={`Serie, ${suffix}`}
        />
        <span className={styles.separator} aria-hidden="true">
          x
        </span>
        <input
          className={styles.field}
          type="text"
          inputMode="numeric"
          value={reps}
          onChange={(event) => onChange('reps', event.target.value)}
          aria-label={`Ripetizioni, ${suffix}`}
        />
        <span className={styles.separator} aria-hidden="true">
          x
        </span>
        <span className={styles.load}>
          <span className={styles.affix} aria-hidden="true">
            +
          </span>
          <input
            className={styles.loadInput}
            type="number"
            inputMode="numeric"
            value={loadPercent}
            onChange={(event) => onChange('loadPercent', event.target.value)}
            aria-label={`Incremento carico in percentuale, ${suffix}`}
          />
          <span className={styles.affix} aria-hidden="true">
            %
          </span>
        </span>
      </div>
    </div>
  );
}

/**
 * Horizontal scroller holding one progression pill per program week.
 * Editing a pill materialises that week's `week_progressions` row.
 */
export function WeekStrip({ exercise, weeks, onChange }: WeekStripProps) {
  return (
    <div
      className={styles.strip}
      role="group"
      aria-label={`Progressione settimanale — ${exercise.name || 'esercizio'}`}
    >
      {Array.from({ length: weeks }, (_, index) => {
        const week = index + 1;
        const values = weekValues(exercise, week);
        return (
          <WeekPill
            key={week}
            week={week}
            exerciseName={exercise.name || 'esercizio'}
            sets={values.sets === null ? '' : String(values.sets)}
            reps={values.reps ?? ''}
            loadPercent={values.loadPercent === null ? '' : String(values.loadPercent)}
            onChange={(field, value) => onChange(week, field, value)}
          />
        );
      })}
    </div>
  );
}
