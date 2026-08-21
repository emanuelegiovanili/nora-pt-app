import { useId } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import type { DayDetail, ExerciseBlock, ExerciseWithDetail } from '../../lib/api';
import type { SessionStatus } from '../../types/database';
import { isSetDone, numberBlocks, setCountOf, summaryOf, formatNumber } from './sets';
import styles from './DayAccordion.module.css';

export interface DayAccordionProps {
  label: string;
  /** Null when no session row exists yet — the day has not been started. */
  status: SessionStatus | null;
  expanded: boolean;
  onToggle: () => void;
  /** Null while the week's detail is still loading. */
  detail: DayDetail | null;
  loading: boolean;
}

const STATUS_CLASS: Record<SessionStatus, string> = {
  completed: styles.headerCompleted,
  in_progress: styles.headerOutlined,
  partial: styles.headerOutlined,
};

/**
 * One programme day on the "Sessione" screen. Collapsed it is a status row;
 * expanded it shows every exercise with its set pills and the values actually
 * logged for the selected week — which is what makes the week navigator a
 * complete replacement for the old "Storico" page.
 */
export function DayAccordion({
  label,
  status,
  expanded,
  onToggle,
  detail,
  loading,
}: DayAccordionProps) {
  const bodyId = useId();
  const headerId = useId();

  return (
    <div className={styles.day}>
      <button
        type="button"
        id={headerId}
        className={[
          styles.header,
          status ? STATUS_CLASS[status] : styles.headerOutlined,
          expanded ? styles.headerExpanded : '',
        ]
          .filter(Boolean)
          .join(' ')}
        aria-expanded={expanded}
        aria-controls={bodyId}
        onClick={onToggle}
      >
        <span className={styles.headerLeft}>
          <span className={styles.dayLabel}>{label}</span>
          {status === 'completed' && (
            <span className={styles.statusDone}>
              Completato
              <Check size={16} aria-hidden="true" />
            </span>
          )}
          {status === 'in_progress' && <span className={styles.statusProgress}>In corso</span>}
          {status === 'partial' && <span className={styles.statusProgress}>Parziale</span>}
        </span>
        <ChevronDown
          size={16}
          aria-hidden="true"
          className={[styles.chevron, expanded ? styles.chevronOpen : ''].filter(Boolean).join(' ')}
        />
      </button>

      {expanded && (
        <div className={styles.body} id={bodyId} role="region" aria-labelledby={headerId}>
          {loading && !detail && <p className={styles.hint}>Caricamento…</p>}
          {!loading && detail && detail.blocks.length === 0 && (
            <p className={styles.hint}>Nessun esercizio previsto per questo giorno.</p>
          )}
          {detail && <BlockList blocks={detail.blocks} />}
        </div>
      )}
    </div>
  );
}

function BlockList({ blocks }: { blocks: ExerciseBlock[] }) {
  const numbers = numberBlocks(blocks);

  return (
    <>
      {blocks.map((block) =>
        block.isSuperset ? (
          <div key={block.key} className={styles.superset}>
            <span className={styles.supersetLabel}>{block.label ?? 'Superset'}</span>
            {block.items.map((item) => (
              <ExerciseSummary key={item.id} item={item} index={numbers.get(item.id) ?? 0} />
            ))}
          </div>
        ) : (
          <ExerciseSummary
            key={block.items[0].id}
            item={block.items[0]}
            index={numbers.get(block.items[0].id) ?? 0}
          />
        ),
      )}
    </>
  );
}

function ExerciseSummary({ item, index }: { item: ExerciseWithDetail; index: number }) {
  const total = setCountOf(item);
  const done = Array.from({ length: total }, (_, i) => isSetDone(item, i + 1));
  const doneCount = done.filter(Boolean).length;
  const { reps, load } = summaryOf(item);

  return (
    <div className={styles.exercise}>
      <div className={styles.exerciseHead}>
        <span className={styles.caption}>Esercizio {index}</span>
        <span className={styles.exerciseName}>{item.name}</span>
      </div>

      <div className={styles.exerciseRow}>
        <div className={styles.pills}>
          <span className="sr-only">{`${doneCount} serie completate su ${total}`}</span>
          {done.map((isDone, i) => (
            <span
              key={i}
              aria-hidden="true"
              className={[styles.pill, isDone ? styles.pillDone : ''].filter(Boolean).join(' ')}
            >
              {i + 1}
            </span>
          ))}
        </div>

        <div className={styles.values}>
          <span className={styles.value}>
            <span className={styles.valueNumber}>{formatNumber(reps)}</span>
            <span className={styles.valueUnit}>Ripetizioni</span>
          </span>
          <span className={styles.value}>
            <span className={styles.valueNumber}>{formatNumber(load)}</span>
            <span className={styles.valueUnit}>Kg</span>
          </span>
        </div>
      </div>
    </div>
  );
}
