import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, Dumbbell } from 'lucide-react';
import {
  completeSession,
  getClientOverview,
  getDayDetail,
  logSet,
  type ExerciseBlock,
  type ExerciseWithDetail,
} from '../../lib/api';
import { parseLoad } from '../../types/database';
import { useAsync } from '../../hooks/useAsync';
import { useAuthStore } from '../../store/authStore';
import { MobileTopBar } from '../../components/layout/MobileTopBar';
import { Button } from '../../components/ui/Button';
import { BottomSheet } from '../../components/ui/Sheet';
import { FeedbackModal, type FeedbackDraft } from '../../components/session/FeedbackModal';
import { WorkoutBlock } from '../../components/session/WorkoutBlock';
import {
  allSetsLogged,
  draftKey,
  formatNumber,
  numberBlocks,
  parseReps,
  prefillFromTarget,
  seedDrafts,
  setCountOf,
  toNumber,
  type DraftMap,
} from '../../components/session/sets';
import styles from './WorkoutPage.module.css';

interface OpenNotes {
  subtitle: string;
  body: string;
}

/** The set pills are 1-based; `logSet` indexes `reps_actual` from zero. */
const setIndexOf = (setNumber: number) => setNumber - 1;

/** `load_actual` is TEXT, but the input only ever takes a number. */
function loadOf(raw: string): string | null {
  const value = toNumber(raw);
  return value === null ? null : formatNumber(value);
}

/**
 * The active workout. It runs full-screen, outside `MobileLayout`, so it
 * renders the shared `MobileTopBar` itself. Everything the client types is
 * written straight through to `session_exercises`.
 */
export default function WorkoutPage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const profile = useAuthStore((s) => s.profile);
  const clientId = profile?.id ?? null;
  const navigate = useNavigate();

  const state = useAsync(async () => {
    if (!clientId || !sessionId) return null;
    const overview = await getClientOverview(clientId);
    if (!overview) return null;

    const session = overview.sessions.find((s) => s.id === sessionId);
    if (!session) return null;

    const detail = await getDayDetail(session.instance_day_id, session.week_number, clientId);
    if (!detail) return null;

    return { session, detail };
  }, [clientId, sessionId]);

  const detail = state.data?.detail ?? null;
  const session = state.data?.session ?? null;
  const blocks = useMemo(() => detail?.blocks ?? [], [detail]);

  const [drafts, setDrafts] = useState<DraftMap>({});
  const draftsRef = useRef<DraftMap>(drafts);
  draftsRef.current = drafts;

  // `sessions` stores a duration but no start time, so the session is timed
  // from the moment this screen opens.
  const openedAt = useRef(Date.now());

  useEffect(() => {
    if (detail) setDrafts(seedDrafts(detail.blocks));
  }, [detail]);

  const [busy, setBusy] = useState<{ key: string; round: number } | null>(null);
  const [writeError, setWriteError] = useState<string | null>(null);
  const [notes, setNotes] = useState<OpenNotes | null>(null);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [completeError, setCompleteError] = useState<string | null>(null);

  const numbers = useMemo(() => numberBlocks(blocks), [blocks]);
  // Every write needs the exercise's set count, so keep a handle by id.
  const itemsById = useMemo(() => {
    const map = new Map<string, ExerciseWithDetail>();
    for (const block of blocks) {
      for (const item of block.items) map.set(item.id, item);
    }
    return map;
  }, [blocks]);

  const exerciseCount = blocks.reduce((total, block) => total + block.items.length, 0);
  const finished = session?.status === 'completed';
  const ready = !finished && blocks.length > 0 && allSetsLogged(blocks, drafts);

  /* ---------------------------------------------------------- editing --- */

  const handleValueChange = useCallback(
    (exerciseInstanceId: string, setNumber: number, field: 'reps' | 'load', value: string) => {
      // Digits, one separator — anything else would never survive toNumber().
      if (!/^\d*[.,]?\d*$/.test(value)) return;
      setDrafts((previous) => {
        const key = draftKey(exerciseInstanceId, setNumber);
        const draft = previous[key] ?? { reps: '', load: '', completed: false };
        return { ...previous, [key]: { ...draft, [field]: value } };
      });
    },
    [],
  );

  /**
   * Persists a correction on blur. Only already-confirmed rows are written:
   * a set exists in `reps_actual` exactly when it has reps, so writing an
   * unconfirmed row would mark it as done.
   */
  const handleValueCommit = useCallback(
    (exerciseInstanceId: string, setNumber: number) => {
      if (!sessionId) return;
      const item = itemsById.get(exerciseInstanceId);
      const draft = draftsRef.current[draftKey(exerciseInstanceId, setNumber)];
      if (!item || !draft?.completed) return;

      logSet({
        sessionId,
        exerciseInstanceId,
        setIndex: setIndexOf(setNumber),
        reps: toNumber(draft.reps),
        load: loadOf(draft.load),
        totalSets: setCountOf(item),
      }).catch((error: unknown) => {
        console.error('[allenamento] salvataggio serie non riuscito', error);
        setWriteError('Alcune modifiche non sono state salvate. Controlla la connessione.');
      });
    },
    [itemsById, sessionId],
  );

  const handleConfirmRound = useCallback(
    async (block: ExerciseBlock, round: number) => {
      if (!sessionId) return;
      setBusy({ key: block.key, round });
      setWriteError(null);

      const next: DraftMap = { ...draftsRef.current };

      try {
        for (const item of block.items) {
          if (round > setCountOf(item)) continue;

          const key = draftKey(item.id, round);
          const draft = next[key] ?? { reps: '', load: '', completed: false };
          // An untouched row confirms at the prescribed values.
          const reps = toNumber(draft.reps) ?? parseReps(item.target.reps);
          const load = loadOf(draft.load) ?? item.loggedLoad ?? item.target.load;
          const loadNumber = parseLoad(load);

          await logSet({
            sessionId,
            exerciseInstanceId: item.id,
            setIndex: setIndexOf(round),
            reps,
            load,
            totalSets: setCountOf(item),
          });

          next[key] = {
            reps: reps != null ? formatNumber(reps) : '',
            load: loadNumber != null ? formatNumber(loadNumber) : '',
            completed: true,
          };
        }

        for (const item of block.items) {
          if (round + 1 <= setCountOf(item)) prefillFromTarget(next, item, round + 1);
        }

        setDrafts(next);
      } catch (error) {
        console.error('[allenamento] conferma serie non riuscita', error);
        setWriteError('Serie non salvata. Riprova.');
      } finally {
        setBusy(null);
      }
    },
    [sessionId],
  );

  /** Undo, so a mistap does not strand the client on the wrong row. */
  const handleUndoRound = useCallback(
    async (block: ExerciseBlock, round: number) => {
      if (!sessionId) return;
      setBusy({ key: block.key, round });
      setWriteError(null);

      const next: DraftMap = { ...draftsRef.current };

      try {
        for (const item of block.items) {
          if (round > setCountOf(item)) continue;

          const key = draftKey(item.id, round);
          const draft = next[key] ?? { reps: '', load: '', completed: false };

          // Clearing the reps is what un-logs the set: the encoded list keeps
          // an empty slot for it and `completed` flips back to false.
          await logSet({
            sessionId,
            exerciseInstanceId: item.id,
            setIndex: setIndexOf(round),
            reps: null,
            load: loadOf(draft.load),
            totalSets: setCountOf(item),
          });

          next[key] = { ...draft, completed: false };
        }

        setDrafts(next);
      } catch (error) {
        console.error('[allenamento] annullamento serie non riuscito', error);
        setWriteError('Modifica non salvata. Riprova.');
      } finally {
        setBusy(null);
      }
    },
    [sessionId],
  );

  const handleComplete = async (feedback: FeedbackDraft) => {
    if (!sessionId) return;
    setCompleting(true);
    setCompleteError(null);
    try {
      const elapsed = Math.round((Date.now() - openedAt.current) / 60000);
      await completeSession(sessionId, {
        ...feedback,
        durationMinutes: Math.max(1, elapsed),
      });
      navigate('/app', { replace: true });
    } catch (error) {
      console.error('[allenamento] chiusura sessione non riuscita', error);
      setCompleteError('Non è stato possibile concludere la sessione. Riprova.');
      setCompleting(false);
    }
  };

  /* ------------------------------------------------------------ views --- */

  if (state.loading && !state.data) {
    return (
      <Frame>
        <p className={styles.state} role="status">
          Caricamento della sessione…
        </p>
      </Frame>
    );
  }

  if (state.error) {
    return (
      <Frame>
        <div className={styles.state}>
          <p>Non è stato possibile caricare la sessione.</p>
          <Button variant="secondary" size="sm" onClick={state.reload}>
            Riprova
          </Button>
        </div>
      </Frame>
    );
  }

  if (!state.data || !detail || !session) {
    return (
      <Frame>
        <div className={styles.state}>
          <p className={styles.stateTitle}>Sessione non trovata</p>
          <p>Questa sessione non è più disponibile.</p>
          <Button variant="secondary" size="sm" onClick={() => navigate('/app')}>
            Torna alla sessione
          </Button>
        </div>
      </Frame>
    );
  }

  return (
    <Frame>
      <nav className={styles.breadcrumb} aria-label="Contesto della sessione">
        <div className={styles.crumbLeft}>
          <button
            type="button"
            className={styles.back}
            onClick={() => navigate('/app')}
            aria-label="Torna alla sessione"
          >
            <ChevronLeft size={16} aria-hidden="true" />
          </button>
          <LabelPair label={`Settimana ${session.week_number}`} />
          <LabelPair label={detail.label} />
        </div>
        <span className={styles.crumbCount}>
          {exerciseCount} {exerciseCount === 1 ? 'Esercizio' : 'Esercizi'}
        </span>
      </nav>

      {finished && (
        <p className={styles.banner}>
          Sessione già conclusa. Qui vedi i valori che hai registrato.
        </p>
      )}

      {writeError && (
        <p className={styles.banner} role="alert">
          {writeError}
        </p>
      )}

      {blocks.length === 0 ? (
        <p className={styles.state}>Questo giorno non ha esercizi.</p>
      ) : (
        <div className={styles.list}>
          {blocks.map((block) => (
            <WorkoutBlock
              key={block.key}
              block={block}
              numbers={numbers}
              drafts={drafts}
              onValueChange={handleValueChange}
              onValueCommit={handleValueCommit}
              onConfirmRound={(b, round) => void handleConfirmRound(b, round)}
              onUndoRound={(b, round) => void handleUndoRound(b, round)}
              onOpenNotes={(subtitle, body) => setNotes({ subtitle, body })}
              busyRound={busy?.key === block.key ? busy.round : null}
            />
          ))}
        </div>
      )}

      {ready && (
        <button type="button" className={styles.fab} onClick={() => setFeedbackOpen(true)}>
          <Dumbbell size={16} aria-hidden="true" />
          Concludi sessione
        </button>
      )}

      <BottomSheet
        open={notes !== null}
        onClose={() => setNotes(null)}
        title="Note"
        subtitle={notes?.subtitle}
      >
        <p className={styles.noteText}>{notes?.body}</p>
      </BottomSheet>

      <FeedbackModal
        open={feedbackOpen}
        submitting={completing}
        error={completeError}
        onClose={() => (completing ? undefined : setFeedbackOpen(false))}
        onConfirm={(feedback) => void handleComplete(feedback)}
      />
    </Frame>
  );
}

/** Page chrome shared by every state of this route. */
function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div className={styles.shell}>
      <MobileTopBar />
      <main className={styles.content}>{children}</main>
    </div>
  );
}

/** "Settimana 4" → regular "Settimana" + medium "4", as drawn in Figma. */
function LabelPair({ label }: { label: string }) {
  const parts = label.trim().split(/\s+/);
  const value = parts.length > 1 ? parts.pop() : undefined;

  return (
    <span className={styles.pair}>
      <span>{parts.join(' ')}</span>
      {value && <span className={styles.pairValue}>{value}</span>}
    </span>
  );
}
