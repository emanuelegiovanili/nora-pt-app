/**
 * Derives the admin-facing view model behind every "Clienti recenti" row:
 * avatar tone, meta line, expiry warning, level meter and feedback chip.
 *
 * Everything is computed from the data `src/lib/api.ts` already exposes —
 * there is no dedicated endpoint for it.
 */
import { getClientOverview, listClients, type ClientOverview } from '../../lib/api';
import type { Profile, SessionFeedback, Session } from '../../types/database';
import type { Level } from './LevelMeter';

const DAY_MS = 24 * 60 * 60 * 1000;

/** Sessions carry a coarse feedback enum; it drives both meter and chip. */
const FEEDBACK: Record<SessionFeedback, { level: Level; label: string }> = {
  positive: { level: 3, label: 'Sessione percepita positivamente' },
  none: { level: 2, label: 'Nessun feedback per questa sessione' },
  pain: { level: 1, label: 'Dolore/fastidio durante la sessione' },
};

/** A programme ending within this many days raises the amber warning. */
export const EXPIRY_WARNING_DAYS = 7;

export interface ClientInsight {
  client: Profile;
  overview: ClientOverview | null;
  /** Green for clients actively training, neutral for idle/new ones. */
  tone: 'success' | 'neutral';
  meta: string;
  /** e.g. "scade tra 5 gg" — rendered in the warning colour. */
  warning: string | null;
  level: Level | null;
  feedbackLabel: string | null;
  isNew: boolean;
  /** Epoch ms of the last completed session; 0 when the client never trained. */
  lastActivity: number;
}

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

function parseDate(value: string | null): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** "oggi" / "ieri" / "3 gg fa" — never a raw timestamp. */
export function relativeDay(value: string | null, now = new Date()): string | null {
  const date = parseDate(value);
  if (!date) return null;

  const days = Math.round((startOfDay(now) - startOfDay(date)) / DAY_MS);
  if (days <= 0) return 'oggi';
  if (days === 1) return 'ieri';
  return `${days} gg fa`;
}

/**
 * Whole days left before the assignment ends. Falls back to
 * `start_date + weeks × 7` when the row has no explicit end date.
 */
export function daysUntilEnd(overview: ClientOverview, now = new Date()): number | null {
  const explicit = parseDate(overview.assignment.end_date);
  const start = parseDate(overview.assignment.start_date);

  const end =
    explicit ?? (start ? new Date(start.getTime() + overview.program.weeks * 7 * DAY_MS) : null);
  if (!end) return null;

  return Math.round((startOfDay(end) - startOfDay(now)) / DAY_MS);
}

function lastCompletedSession(sessions: Session[]): Session | null {
  const completed = sessions.filter((s) => s.status === 'completed' && s.completed_at);
  if (completed.length === 0) return null;

  return completed.reduce((latest, session) =>
    new Date(session.completed_at!).getTime() > new Date(latest.completed_at!).getTime()
      ? session
      : latest,
  );
}

export function buildInsight(
  client: Profile,
  overview: ClientOverview | null,
  now = new Date(),
): ClientInsight {
  if (!overview) {
    return {
      client,
      overview: null,
      tone: 'neutral',
      meta: 'Nessuna programmazione attiva',
      warning: null,
      level: null,
      feedbackLabel: null,
      isNew: true,
      lastActivity: 0,
    };
  }

  const daysLeft = daysUntilEnd(overview, now);
  const warning =
    daysLeft !== null && daysLeft >= 0 && daysLeft <= EXPIRY_WARNING_DAYS
      ? daysLeft === 0
        ? 'scade oggi'
        : `scade tra ${daysLeft} gg`
      : null;

  const session = lastCompletedSession(overview.sessions);

  if (!session) {
    return {
      client,
      overview,
      tone: 'neutral',
      meta: `Scheda assegnata ${relativeDay(overview.assignment.start_date, now) ?? 'di recente'}`,
      warning,
      level: null,
      feedbackLabel: null,
      isNew: true,
      lastActivity: 0,
    };
  }

  const day = overview.days.find((d) => d.id === session.program_day_id);
  const when = relativeDay(session.completed_at, now);
  const feedback = FEEDBACK[session.feedback] ?? FEEDBACK.none;

  return {
    client,
    overview,
    tone: 'success',
    meta: [day?.label, when].filter(Boolean).join(' · '),
    warning,
    level: feedback.level,
    feedbackLabel: feedback.label,
    isNew: false,
    lastActivity: new Date(session.completed_at!).getTime(),
  };
}

/** Loads every client of a trainer plus the context each row needs. */
export async function loadClientInsights(trainerId: string): Promise<ClientInsight[]> {
  const clients = await listClients(trainerId);

  // One overview per client: the API has no batched variant yet.
  const overviews = await Promise.all(
    clients.map((client) => getClientOverview(client.id).catch(() => null)),
  );

  const now = new Date();
  return clients
    .map((client, index) => buildInsight(client, overviews[index], now))
    .sort((a, b) => b.lastActivity - a.lastActivity || a.client.full_name.localeCompare(b.client.full_name));
}

export function expiringSoon(insights: ClientInsight[]): number {
  return insights.filter((insight) => insight.warning !== null).length;
}

export function filterInsights(insights: ClientInsight[], query: string): ClientInsight[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return insights;

  return insights.filter(
    ({ client }) =>
      client.full_name.toLowerCase().includes(needle) ||
      client.email.toLowerCase().includes(needle),
  );
}

/* ------------------------------------------------------------------ chart --- */

export interface WeeklyPoint {
  week: number;
  label: string;
  completate: number;
}

/**
 * Completed sessions per programme week, across every client of the trainer.
 * Trailing empty weeks (not reached yet) are dropped so the curve ends on data.
 */
export function weeklySessions(insights: ClientInsight[]): WeeklyPoint[] {
  const byWeek = new Map<number, number>();

  for (const { overview } of insights) {
    if (!overview) continue;
    for (const session of overview.sessions) {
      const current = byWeek.get(session.week_number) ?? 0;
      byWeek.set(session.week_number, current + (session.status === 'completed' ? 1 : 0));
    }
  }

  const weeks = [...byWeek.keys()].sort((a, b) => a - b);
  const points = weeks.map((week) => ({
    week,
    label: `S${week}`,
    completate: byWeek.get(week) ?? 0,
  }));

  while (points.length > 0 && points[points.length - 1].completate === 0) points.pop();
  return points;
}

/** Percentage delta between the last two weeks; null when there is no history. */
export function sessionsTrend(points: WeeklyPoint[]): number | null {
  if (points.length < 2) return null;

  const previous = points[points.length - 2].completate;
  const current = points[points.length - 1].completate;
  if (previous === 0) return null;

  return Math.round(((current - previous) / previous) * 100);
}
