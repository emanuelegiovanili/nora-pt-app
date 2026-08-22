/**
 * Demo fixtures — used only when Supabase credentials are absent.
 * The content mirrors the Figma frames so the UI can be reviewed 1:1.
 *
 * Every id and every date is derived from a fixed base, so two runs of the app
 * produce byte-identical fixtures and screenshots/tests stay comparable.
 */
import type {
  ClientDiet,
  ClientNotification,
  ExerciseInstance,
  ExerciseTemplate,
  FeedbackTag,
  InstanceDay,
  Program,
  ProgramDay,
  ProgramInstance,
  Session,
  SessionExercise,
  SessionFeedback,
  SessionFeedbackTag,
  SessionStatus,
  SupersetGroup,
  User,
  WeekProgression,
} from '../types/database';

const NOW = new Date('2026-08-20T09:00:00Z');
const NOW_ISO = NOW.toISOString();

/** ISO timestamp `days` away from the fixed base date. */
function at(days: number, hour = 9): string {
  const date = new Date(NOW);
  date.setUTCDate(date.getUTCDate() + days);
  date.setUTCHours(hour, 0, 0, 0);
  return date.toISOString();
}

/** `YYYY-MM-DD` for a `date` column. */
function on(days: number): string {
  return at(days).slice(0, 10);
}

/* ---------------------------------------------------------------- users --- */

export const DEMO_ADMIN: User = {
  id: 'demo-user-admin',
  email: 'admin@nora.it',
  first_name: 'Eleonora',
  last_name: 'Giovanili',
  role: 'admin',
  created_at: at(-400),
  last_login_at: NOW_ISO,
};

export const DEMO_CLIENT: User = {
  id: 'demo-user-client',
  email: 'cliente@nora.it',
  first_name: 'Marco',
  last_name: 'Rossi',
  role: 'client',
  created_at: at(-120),
  last_login_at: at(-1, 18),
};

function client(
  id: string,
  first_name: string,
  last_name: string,
  email: string,
  createdDaysAgo: number,
  lastLoginDaysAgo: number | null,
): User {
  return {
    id,
    email,
    first_name,
    last_name,
    role: 'client',
    created_at: at(-createdDaysAgo),
    last_login_at: lastLoginDaysAgo === null ? null : at(-lastLoginDaysAgo, 18),
  };
}

export const DEMO_USERS: User[] = [
  DEMO_ADMIN,
  DEMO_CLIENT,
  client('demo-user-3', 'Giulia', 'Bianchi', 'giulia.bianchi@esempio.it', 110, 2),
  client('demo-user-4', 'Luca', 'Ferrari', 'luca.ferrari@esempio.it', 96, 5),
  client('demo-user-5', 'Sara', 'Conti', 'sara.conti@esempio.it', 74, 1),
  client('demo-user-6', 'Davide', 'Moretti', 'davide.moretti@esempio.it', 40, 12),
  client('demo-user-7', 'Chiara', 'Ricci', 'chiara.ricci@esempio.it', 18, null),
  client('demo-user-8', 'Andrea', 'Gallo', 'andrea.gallo@esempio.it', 6, null),
];

export const DEMO_CREDENTIALS: { email: string; password: string; profile: User }[] = [
  { email: 'admin@nora.it', password: 'nora1234', profile: DEMO_ADMIN },
  { email: 'cliente@nora.it', password: 'nora1234', profile: DEMO_CLIENT },
];

/* ------------------------------------------------------------- programs --- */

const MAIN_PROGRAM_ID = 'demo-prog-1';

export const DEMO_PROGRAMS: Program[] = [
  {
    id: MAIN_PROGRAM_ID,
    name: 'Fase Forza — Template',
    description: 'Blocco di forza su 8 settimane, 4 sessioni a settimana.',
    status: 'published',
    created_by: DEMO_ADMIN.id,
    assigned_clients_count: 3,
    created_at: at(-90),
    updated_at: at(-6),
  },
  {
    id: 'demo-prog-2',
    name: 'Ipertrofia — Upper/Lower',
    description: 'Split upper/lower su 6 settimane, volume progressivo.',
    status: 'published',
    created_by: DEMO_ADMIN.id,
    assigned_clients_count: 1,
    created_at: at(-60),
    updated_at: at(-14),
  },
  {
    id: 'demo-prog-3',
    name: 'Ricomposizione — Full body',
    description: 'Bozza full body per rientro dopo pausa.',
    status: 'draft',
    created_by: DEMO_ADMIN.id,
    assigned_clients_count: 0,
    created_at: at(-12),
    updated_at: at(-2),
  },
  {
    id: 'demo-prog-4',
    name: 'Preparazione Gara — Inverno',
    description: 'Programma archiviato della scorsa stagione.',
    status: 'archived',
    created_by: DEMO_ADMIN.id,
    assigned_clients_count: 0,
    created_at: at(-300),
    updated_at: at(-180),
  },
];

const DAY_KEYS = ['a', 'b', 'c', 'd'] as const;
const DAY_LABELS: Record<(typeof DAY_KEYS)[number], string> = {
  a: 'Giorno A',
  b: 'Giorno B',
  c: 'Giorno C',
  d: 'Giorno D',
};

export const DEMO_PROGRAM_DAYS: ProgramDay[] = DAY_KEYS.map((key, index) => ({
  id: `demo-day-${key}`,
  program_id: MAIN_PROGRAM_ID,
  label: DAY_LABELS[key],
  order_index: index,
}));

const SUPERSET_ID = 'demo-ss-a1';

export const DEMO_SUPERSET_GROUPS: SupersetGroup[] = [
  {
    id: SUPERSET_ID,
    program_day_id: 'demo-day-a',
    label: 'Superset',
    order_index: 0,
  },
];

/* --------------------------------------------------- exercise templates --- */

type TemplateSpec = {
  id: string;
  name: string;
  sets: number;
  reps: string;
  /** Base working load in kg; also drives `load_actual` in the logged sets. */
  loadKg: number;
  supersetGroupId?: string;
  notes?: string;
};

const TEMPLATES_BY_DAY: { dayId: string; specs: TemplateSpec[] }[] = [
  {
    dayId: 'demo-day-a',
    specs: [
      {
        id: 'demo-tpl-a1',
        name: 'Panca piana bilanciere',
        sets: 5,
        reps: '6',
        loadKg: 120,
        notes:
          'Scapole addotte e piedi ben piantati. Se il bilanciere rallenta a metà alzata, fermati una ripetizione prima del cedimento.',
      },
      { id: 'demo-tpl-a2', name: 'Rematore bilanciere', sets: 5, reps: '6', loadKg: 80 },
      { id: 'demo-tpl-a3', name: 'Squat bilanciere', sets: 5, reps: '6', loadKg: 140 },
      {
        id: 'demo-tpl-a4',
        name: 'Lat machine presa larga',
        sets: 4,
        reps: '10',
        loadKg: 55,
        supersetGroupId: SUPERSET_ID,
      },
      {
        id: 'demo-tpl-a5',
        name: 'Military press manubri',
        sets: 4,
        reps: '10',
        loadKg: 16,
        supersetGroupId: SUPERSET_ID,
        notes: 'Recupero 60 secondi fra i due esercizi del superset.',
      },
      { id: 'demo-tpl-a6', name: 'Curl bilanciere EZ', sets: 4, reps: '10', loadKg: 30 },
    ],
  },
  {
    dayId: 'demo-day-b',
    specs: [
      { id: 'demo-tpl-b1', name: 'Stacco da terra', sets: 5, reps: '5', loadKg: 150 },
      { id: 'demo-tpl-b2', name: 'Leg press 45°', sets: 4, reps: '10', loadKg: 200 },
      { id: 'demo-tpl-b3', name: 'Leg curl sdraiato', sets: 4, reps: '12', loadKg: 45 },
      { id: 'demo-tpl-b4', name: 'French press', sets: 4, reps: '12', loadKg: 25 },
    ],
  },
  {
    dayId: 'demo-day-c',
    specs: [
      { id: 'demo-tpl-c1', name: 'Panca inclinata manubri', sets: 5, reps: '8', loadKg: 34 },
      { id: 'demo-tpl-c2', name: 'Trazioni alla sbarra', sets: 4, reps: '8', loadKg: 10 },
      { id: 'demo-tpl-c3', name: 'Alzate laterali', sets: 4, reps: '12', loadKg: 10 },
      { id: 'demo-tpl-c4', name: 'Pulley basso', sets: 4, reps: '10', loadKg: 60 },
      { id: 'demo-tpl-c5', name: 'Curl manubri alternato', sets: 3, reps: '12', loadKg: 14 },
    ],
  },
  {
    dayId: 'demo-day-d',
    specs: [
      { id: 'demo-tpl-d1', name: 'Front squat', sets: 5, reps: '5', loadKg: 95 },
      { id: 'demo-tpl-d2', name: 'Affondi bulgari manubri', sets: 4, reps: '10', loadKg: 22 },
      { id: 'demo-tpl-d3', name: 'Calf raise in piedi', sets: 4, reps: '15', loadKg: 70 },
    ],
  },
];

const SPEC_BY_TEMPLATE_ID = new Map<string, TemplateSpec>(
  TEMPLATES_BY_DAY.flatMap(({ specs }) => specs.map((spec) => [spec.id, spec] as const)),
);

export const DEMO_EXERCISE_TEMPLATES: ExerciseTemplate[] = TEMPLATES_BY_DAY.flatMap(
  ({ dayId, specs }) =>
    specs.map((spec, index) => ({
      id: spec.id,
      program_day_id: dayId,
      superset_group_id: spec.supersetGroupId ?? null,
      name: spec.name,
      sets: spec.sets,
      reps: spec.reps,
      load_target: `${spec.loadKg} kg`,
      notes: spec.notes ?? null,
      order_index: index,
    })),
);

/** Week-over-week load ramp shared by every exercise of the main program. */
const LOAD_RAMP = [0, 2.5, 5, 7.5, 10, 12, 15, 17.5];

export const DEMO_WEEK_PROGRESSIONS: WeekProgression[] = DEMO_EXERCISE_TEMPLATES.flatMap(
  (template) =>
    LOAD_RAMP.map((pct, index) => ({
      id: `demo-wp-${template.id.replace('demo-tpl-', '')}-w${index + 1}`,
      exercise_template_id: template.id,
      week_number: index + 1,
      sets_override: null,
      reps_override: null,
      load_increase_pct: pct,
    })),
);

/* ------------------------------------------------------------ instances --- */

const MAIN_INSTANCE_ID = 'demo-inst-1';
/** The demo client is three full weeks in — week 4 is the current one. */
const MAIN_INSTANCE_START = -25;

function instance(
  id: string,
  program_id: string,
  client_id: string,
  startDaysAgo: number,
  duration_weeks: number,
): ProgramInstance {
  return {
    id,
    program_id,
    client_id,
    custom_name: null,
    duration_weeks,
    started_at: at(-startDaysAgo),
    ended_at: null,
    is_active: true,
    alert_sent_at: null,
    created_at: at(-startDaysAgo - 1),
  };
}

export const DEMO_PROGRAM_INSTANCES: ProgramInstance[] = [
  instance(MAIN_INSTANCE_ID, MAIN_PROGRAM_ID, DEMO_CLIENT.id, -MAIN_INSTANCE_START, 8),
  instance('demo-inst-2', MAIN_PROGRAM_ID, 'demo-user-3', 46, 8),
  instance('demo-inst-3', MAIN_PROGRAM_ID, 'demo-user-4', 11, 8),
  instance('demo-inst-4', 'demo-prog-2', 'demo-user-5', 32, 6),
];

export const DEMO_INSTANCE_DAYS: InstanceDay[] = DEMO_PROGRAM_DAYS.map((day, index) => ({
  id: `demo-iday-${DAY_KEYS[index]}`,
  program_instance_id: MAIN_INSTANCE_ID,
  program_day_id: day.id,
  label_override: null,
  order_index: day.order_index,
}));

const INSTANCE_DAY_BY_PROGRAM_DAY = new Map<string, string>(
  DEMO_INSTANCE_DAYS.map((day) => [day.program_day_id, day.id] as const),
);

export const DEMO_EXERCISE_INSTANCES: ExerciseInstance[] = DEMO_EXERCISE_TEMPLATES.map(
  (template) => ({
    id: `demo-einst-${template.id.replace('demo-tpl-', '')}`,
    instance_day_id: INSTANCE_DAY_BY_PROGRAM_DAY.get(template.program_day_id) ?? '',
    exercise_template_id: template.id,
    name_override: null,
    sets_override: null,
    reps_override: null,
    // One override so the COALESCE path of `effective_exercises` is exercised.
    load_override: template.id === 'demo-tpl-a1' ? '125 kg' : null,
    notes_override: null,
    order_index: template.order_index,
  }),
);

/* ------------------------------------------------------------- sessions --- */

const CURRENT_WEEK = 4;

/** Week 4 is live: A and B done, C running, D not started at all. */
function statusFor(week: number, dayKey: string): SessionStatus | null {
  if (week < CURRENT_WEEK) return 'completed';
  if (dayKey === 'a' || dayKey === 'b') return 'completed';
  if (dayKey === 'c') return 'in_progress';
  return null;
}

export const DEMO_SESSIONS: Session[] = (() => {
  const rows: Session[] = [];
  for (let week = 1; week <= CURRENT_WEEK; week += 1) {
    DAY_KEYS.forEach((key, dayIndex) => {
      const status = statusFor(week, key);
      if (!status) return;
      const offset = MAIN_INSTANCE_START + (week - 1) * 7 + dayIndex * 2;
      rows.push({
        id: `demo-session-w${week}-${key}`,
        program_instance_id: MAIN_INSTANCE_ID,
        instance_day_id: `demo-iday-${key}`,
        week_number: week,
        date: on(offset),
        status,
        duration_minutes: status === 'completed' ? 54 + dayIndex : null,
      });
    });
  }
  return rows;
})();

/** Base load progressed to `week`, rounded to the nearest half kilo. */
function loadForWeek(baseKg: number, week: number): number {
  const pct = LOAD_RAMP[week - 1] ?? 0;
  return Math.round(baseKg * (1 + pct / 100) * 2) / 2;
}

/**
 * Per-set reps as the comma-separated list the schema stores. The closing set
 * of a fully logged exercise drops one rep, which is what the Figma cards show.
 */
function repsSeries(reps: string, sets: number, loggedSets: number): string | null {
  if (loggedSets <= 0) return null;
  const base = Number(reps);
  return Array.from({ length: loggedSets }, (_, i) =>
    Number.isFinite(base) && i === sets - 1 ? String(Math.max(1, base - 1)) : reps,
  ).join(',');
}

export const DEMO_SESSION_EXERCISES: SessionExercise[] = DEMO_SESSIONS.flatMap((session) => {
  const instances = DEMO_EXERCISE_INSTANCES.filter(
    (row) => row.instance_day_id === session.instance_day_id,
  );

  return instances.map((row) => {
    const spec = SPEC_BY_TEMPLATE_ID.get(row.exercise_template_id);
    const sets = spec?.sets ?? 4;
    const reps = spec?.reps ?? '10';
    const load = loadForWeek(spec?.loadKg ?? 0, session.week_number);
    const completed = session.status === 'completed';
    // The in-progress session has only the first two sets logged.
    const loggedSets = completed ? sets : 2;

    return {
      id: `demo-sx-${session.id.replace('demo-session-', '')}-${row.id.replace('demo-einst-', '')}`,
      session_id: session.id,
      exercise_instance_id: row.id,
      load_actual: String(load),
      load_suggested: load,
      completed,
      reps_actual: repsSeries(reps, sets, loggedSets),
    };
  });
});

/* ------------------------------------------------------------- feedback --- */

/** These five rows mirror the production `feedback_tags` table exactly. */
export const DEMO_FEEDBACK_TAGS: FeedbackTag[] = [
  { id: 'demo-tag-1', emoji: '💪', label: 'Gambe/braccia distrutte', order_index: 0 },
  { id: 'demo-tag-2', emoji: '😴', label: 'Ho dormito poco', order_index: 1 },
  { id: 'demo-tag-3', emoji: '🧠', label: 'Stress fuori dalla palestra', order_index: 2 },
  { id: 'demo-tag-4', emoji: '🩹', label: 'Qualcosa mi faceva male', order_index: 3 },
  { id: 'demo-tag-5', emoji: '✨', label: 'Mi sono sentita bene', order_index: 4 },
];

export const DEMO_SESSION_FEEDBACKS: SessionFeedback[] = [
  {
    id: 'demo-feedback-1',
    session_id: 'demo-session-w4-a',
    energy_level: 'high',
    submitted_at: at(MAIN_INSTANCE_START + 21, 19),
    recovery_level: 'full',
  },
];

export const DEMO_SESSION_FEEDBACK_TAGS: SessionFeedbackTag[] = [
  { id: 'demo-sft-1', session_feedback_id: 'demo-feedback-1', feedback_tag_id: 'demo-tag-1' },
  { id: 'demo-sft-2', session_feedback_id: 'demo-feedback-1', feedback_tag_id: 'demo-tag-5' },
];

/* ---------------------------------------------------------------- extra --- */

export const DEMO_CLIENT_DIETS: ClientDiet[] = [
  {
    id: 'demo-diet-1',
    client_id: DEMO_CLIENT.id,
    file_url: '/demo/piano-alimentare-marco-rossi.pdf',
    file_name: 'Piano alimentare — Marco Rossi.pdf',
    uploaded_at: at(-18, 11),
    uploaded_by: DEMO_ADMIN.id,
  },
];

export const DEMO_CLIENT_NOTIFICATIONS: ClientNotification[] = [
  {
    id: 'demo-notification-1',
    client_id: DEMO_CLIENT.id,
    type: 'program_update',
    message: 'Eleonora ha aggiornato i carichi del Giorno C: controlla la scheda prima di allenarti.',
    read_at: null,
    created_at: at(-1, 8),
  },
];
