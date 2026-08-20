import { useState } from 'react';
import { Dumbbell } from 'lucide-react';
import type { SessionFeedback } from '../../types/database';
import { Modal } from '../ui/Sheet';
import { Button } from '../ui/Button';
import styles from './FeedbackModal.module.css';

// NOTE: inferred, not from Figma. The four "Allenamento" frames contain no
// end-of-session UI, but `sessions.feedback` / `feedback_note` /
// `perceived_effort` are written by this flow and the admin dashboard renders
// the resulting chips, so a step has to exist. The layout, copy and tokens
// below follow the rest of the system; replace it as soon as the screen is
// designed.

const OPTIONS: { value: SessionFeedback; label: string }[] = [
  { value: 'positive', label: 'Sessione percepita positivamente' },
  { value: 'pain', label: 'Dolore/fastidio durante la sessione' },
  { value: 'none', label: 'Nessun feedback' },
];

const EFFORT = Array.from({ length: 10 }, (_, i) => i + 1);

export interface FeedbackModalProps {
  open: boolean;
  submitting: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: (
    feedback: SessionFeedback,
    note: string | null,
    perceivedEffort: number | null,
  ) => void;
}

export function FeedbackModal({
  open,
  submitting,
  error,
  onClose,
  onConfirm,
}: FeedbackModalProps) {
  const [feedback, setFeedback] = useState<SessionFeedback>('positive');
  const [note, setNote] = useState('');
  const [effort, setEffort] = useState<number | null>(null);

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
          onClick={() => onConfirm(feedback, note.trim() || null, effort)}
        >
          Concludi sessione
        </Button>
      }
    >
      <div className={styles.body}>
        <fieldset className={styles.group}>
          <legend className={styles.legend}>Feedback</legend>
          {OPTIONS.map((option) => (
            <label
              key={option.value}
              className={[
                styles.option,
                feedback === option.value ? styles.optionSelected : '',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              <input
                type="radio"
                name="session-feedback"
                value={option.value}
                checked={feedback === option.value}
                onChange={() => setFeedback(option.value)}
              />
              <span>{option.label}</span>
            </label>
          ))}
        </fieldset>

        <fieldset className={styles.group}>
          <legend className={styles.legend}>Sforzo percepito (1–10)</legend>
          <div className={styles.effort} role="radiogroup" aria-label="Sforzo percepito">
            {EFFORT.map((value) => (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={effort === value}
                className={[styles.effortDot, effort === value ? styles.effortActive : '']
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => setEffort(effort === value ? null : value)}
              >
                {value}
              </button>
            ))}
          </div>
        </fieldset>

        <label className={styles.group}>
          <span className={styles.legend}>Note per il coach</span>
          <textarea
            className={styles.textarea}
            rows={3}
            value={note}
            maxLength={500}
            placeholder="Aggiungi un dettaglio, se ti va."
            onChange={(event) => setNote(event.target.value)}
          />
        </label>

        {error && <p className={styles.error}>{error}</p>}
      </div>
    </Modal>
  );
}
