import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Dumbbell } from 'lucide-react';
import { getClientOverview, getDayDetail, startSession } from '../../lib/api';
import type { DayDetail } from '../../lib/api';
import type { Session, SessionStatus } from '../../types/database';
import { useAsync } from '../../hooks/useAsync';
import { useAuthStore } from '../../store/authStore';
import { Button } from '../../components/ui/Button';
import { DayAccordion } from '../../components/session/DayAccordion';
import styles from './SessionePage.module.css';

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

type DetailMap = Record<string, DayDetail | null>;

/**
 * The client home. The week navigator at the top is the whole history
 * control: stepping back to a past week reloads that week's sessions and set
 * logs into the day accordions, which is why there is no separate "Storico"
 * tab any more.
 */
export default function SessionePage() {
  const profile = useAuthStore((s) => s.profile);
  const clientId = profile?.id ?? null;
  const navigate = useNavigate();

  const overviewState = useAsync(
    () => (clientId ? getClientOverview(clientId) : Promise.resolve(null)),
    [clientId],
  );
  const overview = overviewState.data;

  const totalWeeks = Math.max(1, overview?.instance.duration_weeks ?? 1);

  // There is no `current_week` column: the week in progress is the latest one
  // the client has already opened a session in.
  const currentWeek = useMemo(() => {
    const weeks = (overview?.sessions ?? []).map((s) => s.week_number);
    return weeks.length > 0 ? Math.max(...weeks) : 1;
  }, [overview]);

  const [weekOverride, setWeekOverride] = useState<number | null>(null);
  const week = clamp(weekOverride ?? currentWeek, 1, totalWeeks);

  const days = useMemo(() => overview?.days ?? [], [overview]);
  const daysKey = days.map((d) => d.id).join(',');

  const detailsState = useAsync<DetailMap>(async () => {
    if (!clientId || days.length === 0) return {};
    const details = await Promise.all(days.map((d) => getDayDetail(d.id, week, clientId)));
    return Object.fromEntries(days.map((d, i) => [d.id, details[i]]));
  }, [clientId, daysKey, week]);

  const details = detailsState.data ?? {};

  const sessionByDay = useMemo(() => {
    const map = new Map<string, Session>();
    for (const session of overview?.sessions ?? []) {
      if (session.week_number === week) map.set(session.instance_day_id, session);
    }
    return map;
  }, [overview, week]);

  /** Null when the day has no session row yet — nothing has been started. */
  const statusOf = useCallback(
    (dayId: string): SessionStatus | null => sessionByDay.get(dayId)?.status ?? null,
    [sessionByDay],
  );

  /** The first day of the week that still has work left, if any. */
  const nextDay = days.find((d) => statusOf(d.id) !== 'completed') ?? null;

  // `undefined` means "follow the next session"; an explicit value (including
  // null) means the client has taken control of the accordions.
  const [openDay, setOpenDay] = useState<string | null | undefined>(undefined);
  useEffect(() => setOpenDay(undefined), [week]);
  const expandedDay = openDay === undefined ? (nextDay?.id ?? null) : openDay;

  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  const handleStart = async () => {
    if (!overview || !nextDay || !clientId) return;
    setStarting(true);
    setStartError(null);
    try {
      const session = await startSession(nextDay.id, week, overview.instance.id);
      navigate(`/app/allenamento/${session.id}`);
    } catch (error) {
      console.error('[sessione] avvio non riuscito', error);
      setStartError('Non è stato possibile avviare la sessione. Riprova.');
      setStarting(false);
    }
  };

  /* --------------------------------------------------------- loading --- */
  if (overviewState.loading && !overview) {
    return (
      <div className={styles.page}>
        <p className={styles.state} role="status">
          Caricamento della programmazione…
        </p>
      </div>
    );
  }

  if (overviewState.error) {
    return (
      <div className={styles.page}>
        <div className={styles.state}>
          <p>Non è stato possibile caricare la tua programmazione.</p>
          <Button variant="secondary" size="sm" onClick={overviewState.reload}>
            Riprova
          </Button>
        </div>
      </div>
    );
  }

  if (!overview) {
    return (
      <div className={styles.page}>
        <div className={styles.state}>
          <Dumbbell size={24} aria-hidden="true" />
          <p className={styles.emptyTitle}>Nessuna programmazione attiva</p>
          <p className={styles.emptyText}>
            Appena il tuo coach ti assegnerà una scheda, la troverai qui.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <h1 className={styles.programName}>{overview.program.name}</h1>

      <div className={styles.weekNav}>
        <button
          type="button"
          className={styles.weekArrow}
          onClick={() => setWeekOverride(clamp(week - 1, 1, totalWeeks))}
          disabled={week <= 1}
          aria-label="Settimana precedente"
        >
          <ChevronLeft size={16} aria-hidden="true" />
        </button>
        <span className={styles.weekLabel} aria-live="polite">
          Settimana {week}
        </span>
        <button
          type="button"
          className={styles.weekArrow}
          onClick={() => setWeekOverride(clamp(week + 1, 1, totalWeeks))}
          disabled={week >= totalWeeks}
          aria-label="Settimana successiva"
        >
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      </div>

      {nextDay && (
        <section className={styles.nextCard} aria-labelledby="prossima-sessione">
          <h2 className={styles.nextTitle} id="prossima-sessione">
            Prossima sessione
          </h2>
          <p className={styles.nextDay}>{nextDay.label}</p>
          <Button
            variant="primary"
            icon={<Dumbbell size={16} aria-hidden="true" />}
            loading={starting}
            onClick={handleStart}
          >
            Inizia allenamento
          </Button>
          {startError && <p className={styles.error}>{startError}</p>}
        </section>
      )}

      {detailsState.error && (
        <div className={styles.state}>
          <p>Non è stato possibile caricare la settimana {week}.</p>
          <Button variant="secondary" size="sm" onClick={detailsState.reload}>
            Riprova
          </Button>
        </div>
      )}

      {days.length === 0 ? (
        <p className={styles.emptyText}>La programmazione non ha ancora giorni di allenamento.</p>
      ) : (
        <div className={styles.days}>
          {days.map((day) => (
            <DayAccordion
              key={day.id}
              label={day.label}
              status={statusOf(day.id)}
              expanded={expandedDay === day.id}
              onToggle={() => setOpenDay(expandedDay === day.id ? null : day.id)}
              detail={details[day.id] ?? null}
              loading={detailsState.loading}
            />
          ))}
        </div>
      )}
    </div>
  );
}
