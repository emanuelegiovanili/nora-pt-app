import { useState } from 'react';
import { Dumbbell } from 'lucide-react';
import { listFeedbackTags, type SessionFeedbackInput } from '../../lib/api';
import type { EnergyLevel, FeedbackTag, RecoveryLevel } from '../../types/database';
import { useAsync } from '../../hooks/useAsync';
import { Modal } from '../ui/Sheet';
import { Button } from '../ui/Button';
import styles from './FeedbackModal.module.css';

const ENERGY: { value: EnergyLevel; label: string }[] = [
  { value: 'low', label: 'Bassa' },
  { value: 'medium', label: 'Media' },
  { value: 'high', label: 'Alta' },
];

const RECOVERY: { value: RecoveryLevel; label: string }[] = [
  { value: 'full', label: 'Completo' },
  { value: 'partial', label: 'Parziale' },
  { value: 'none', label: 'Assente' },
];

/** The duration is measured by the workout screen, not asked of the client. */
export type FeedbackDraft = Omit<SessionFeedbackInput, 'durationMinutes'>;

export interface FeedbackModalProps {
  open: boolean;
  submitting: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: (feedback: FeedbackDraft) => void;
}

/**
 * End-of-session feedback: one energy level, one optional recovery level and
 * any number of tags from `feedback_tags`, which is what the admin dashboard
 * renders as chips.
 */
export function FeedbackModal({
  open,
  submitting,
  error,
  onClose,
  onConfirm,
}: FeedbackModalProps) {
  const [energy, setEnergy] = useState<EnergyLevel>('medium');
  const [recovery, setRecovery] = useState<RecoveryLevel | null>(null);
  const [tagIds, setTagIds] = useState<string[]>([]);

  // The tag list is small and stable, but it only matters once the sheet opens.
  const tagsState = useAsync<FeedbackTag[]>(
    () => (open ? listFeedbackTags() : Promise.resolve([])),
    [open],
  );
  const tags = tagsState.data ?? [];

  const toggleTag = (id: string) =>
    setTagIds((previous) =>
      previous.includes(id) ? previous.filter((value) => value !== id) : [...previous, id],
    );

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Come è andata?"
      subtitle="Facoltativo"
      footer={
        <Button
          variant="primary"
          icon={<Dumbbell size={16} aria-hidden="true" />}
          loading={submitting}
          onClick={() => onConfirm({ energy, recovery, tagIds })}
        >
          Concludi sessione
        </Button>
      }
    >
      <div className={styles.body}>
        <fieldset className={styles.group}>
          <legend className={styles.legend}>Livello di energia</legend>
          <div className={styles.choices} role="radiogroup" aria-label="Livello di energia">
            {ENERGY.map((option) => (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={energy === option.value}
                className={[styles.choice, energy === option.value ? styles.choiceActive : '']
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => setEnergy(option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className={styles.group}>
          <legend className={styles.legend}>Recupero</legend>
          <div className={styles.choices} role="radiogroup" aria-label="Recupero">
            {RECOVERY.map((option) => (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={recovery === option.value}
                className={[styles.choice, recovery === option.value ? styles.choiceActive : '']
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => setRecovery(recovery === option.value ? null : option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className={styles.group}>
          <legend className={styles.legend}>Come ti sei sentita?</legend>
          {tagsState.loading && tags.length === 0 && (
            <p className={styles.hint}>Caricamento…</p>
          )}
          {tags.map((tag) => (
            <label
              key={tag.id}
              className={[styles.option, tagIds.includes(tag.id) ? styles.optionSelected : '']
                .filter(Boolean)
                .join(' ')}
            >
              <input
                type="checkbox"
                name="session-feedback-tags"
                value={tag.id}
                checked={tagIds.includes(tag.id)}
                onChange={() => toggleTag(tag.id)}
              />
              <span aria-hidden="true">{tag.emoji}</span>
              <span>{tag.label}</span>
            </label>
          ))}
        </fieldset>

        {error && <p className={styles.error}>{error}</p>}
      </div>
    </Modal>
  );
}
