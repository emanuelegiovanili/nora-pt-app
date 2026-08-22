/**
 * Derives the admin-facing view model behind every "Clienti recenti" row:
 * avatar tone, meta line, expiry warning, level meter and feedback chip.
 *
 * Everything is computed from the data `src/lib/api.ts` already exposes —
 * there is no dedicated endpoint for it.
 */
import { getClientOverview, listClients, type ClientOverview } from '../../lib/api';
import type { EnergyLevel, Session, User } from '../../types/database';
import { fullName } from '../../types/database';
import type { Level } from './LevelMeter';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The client rates each session's energy; that is the closest thing the schema
 * has to an overall impression, so it drives both the meter and the chip.
 */
const ENERGY: Record<EnergyLevel, { level: Level; label: string }> = {
  high: { level: 3, label: 'Sessione percepita positivamente' },
  medium: { level: 2, label: 'Sessione nella norma' },
  low: { level: 1, label: 'Sessione percepita come faticosa' },
};

const NO_FEEDBACK = 'Nessun feedback per questa sessione';

/** A programme ending within this many days raises the amber warning. */
export const EXPIRY_WARNING_DAYS = 7;

export interface ClientInsight {
  client: User;
  name: string;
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
 * Whole days left before the instance ends. Falls back to
 * `started_at + duration_weeks × 7` when the row has no explicit end date.
 */
export function daysUntilEnd(overview: ClientOverview, now = new Date()): number | null {
  const explicit = parseDate(overview.instance.ended_at);
  const start = parseDate(overview.instance.started_at);

  const end =
    explicit ??
    (start ? new Date(start.getTime() + overview.instance.duration_weeks * 7 * DAY_MS) : null);
  if (!end) return null;

  return Math.round((startOfDay(end) - startOfDay(now)) / DAY_MS);
}

function lastCompletedSession(sessions: Session[]): Session | null {
  const completed = sessions.filter((s) => s.status === 'completed');
  if (completed.length === 0) return null;

  return completed.reduce((latest, session) =>
    new Date(session.date).getTime() > new Date(latest.date).getTime() ? session : latest,
  );
}

export function buildInsight(
  client: User,
  overview: ClientOverview | null,
  now = new Date(),
): ClientInsight {
  const name = fullName(client);

  if (!overview) {
    return {
      client,
      name,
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
      name,
      overview,
      tone: 'neutral',
      meta: `Scheda assegnata ${relativeDay(overview.instance.started_at, now) ?? 'di recente'}`,
      warning,
      level: null,
      feedbackLabel: null,
      isNew: true,
      lastActivity: 0,
    };
  }

  const day = overview.days.find((d) => d.id === session.instance_day_id);
  const when = relativeDay(session.date, now);
  const feedback = overview.feedbacks.find((f) => f.session_id === session.id);
  const rated = feedback ? ENERGY[feedback.energy_level] : null;

  return {
    client,
    name,
    overview,
    tone: 'success',
    meta: [day?.label, when].filter(Boolean).join(' · '),
    warning,
    level: rated?.level ?? null,
    feedbackLabel: rated?.label ?? NO_FEEDBACK,
    isNew: false,
    lastActivity: new Date(session.date).getTime(),
  };
}

/** Loads every client plus the context each row needs. */
export async function loadClientInsights(): Promise<ClientInsight[]> {
  const clients = await listClients();

  // One overview per client: the API has no batched variant yet.
  const overviews = await Promise.all(
    clients.map((client) => getClientOverview(client.id).catch(() => null)),
  );

  const now = new Date();
  return clients
    .map((client, index) => buildInsight(client, overviews[index], now))
    .sort((a, b) => b.lastActivity - a.lastActivity || a.name.localeCompare(b.name));
}

export function expiringSoon(insights: ClientInsight[]): number {
  return insights.filter((insight) => insight.warning !== null).length;
}

export function filterInsights(insights: ClientInsight[], query: string): ClientInsight[] {
  const needle = query.trim().toLowerCase();
  if (!needle) return insights;

  return insights.filter(
    (insight) =>
      insight.name.toLowerCase().includes(needle) ||
      insight.client.email.toLowerCase().includes(needle),
  );
}

/* ------------------------------------------------------------------ chart --- */

export interface WeeklyPoint {
  week: number;
  label: string;
  completate: number;
}

/**
 * Completed sessions per programme week, across every client.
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
