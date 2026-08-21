/**
 * Mirrors the live Supabase schema of project `icgcezhsklwrfptdqiyf`.
 *
 * NOTE: every row shape is a `type`, not an `interface`. Supabase constrains
 * schema rows to `Record<string, unknown>`, and only type aliases get an
 * implicit index signature — as interfaces these silently resolve to `never`
 * at every call site while still compiling.
 *
 * Shape of the model, in three layers:
 *
 *   TEMPLATE   programs → program_days → exercise_templates → week_progressions
 *                                     ↘ superset_groups
 *   INSTANCE   program_instances → instance_days → exercise_instances
 *              (an instance is one program assigned to one client; every
 *               *_override column lets the trainer tweak it for that client)
 *   EXECUTION  sessions → session_exercises
 *                       ↘ session_feedbacks → session_feedback_tags
 *
 * `effective_exercises` is a view that COALESCEs instance overrides over the
 * template, and is what the client-facing screens read.
 */

export type UserRole = 'admin' | 'client';
export type ProgramStatus = 'draft' | 'published' | 'archived';
export type SessionStatus = 'in_progress' | 'completed' | 'partial';
export type EnergyLevel = 'low' | 'medium' | 'high';
export type RecoveryLevel = 'full' | 'partial' | 'none';

/** `users.id` is `auth.users.id` — there is no FK, the ids simply match. */
export type User = {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  role: UserRole;
  created_at: string;
  last_login_at: string | null;
};

/* ------------------------------------------------------------- template --- */

export type Program = {
  id: string;
  name: string;
  description: string | null;
  status: ProgramStatus;
  created_by: string;
  /** Maintained by the `update_assigned_clients_count` trigger. */
  assigned_clients_count: number;
  created_at: string;
  updated_at: string;
};

export type ProgramDay = {
  id: string;
  program_id: string;
  label: string;
  order_index: number;
};

export type SupersetGroup = {
  id: string;
  program_day_id: string;
  label: string;
  order_index: number;
};

export type ExerciseTemplate = {
  id: string;
  program_day_id: string;
  superset_group_id: string | null;
  name: string;
  sets: number | null;
  reps: string | null;
  /** Free text, e.g. "120 kg" or "RPE 8". */
  load_target: string | null;
  notes: string | null;
  order_index: number;
};

export type WeekProgression = {
  id: string;
  exercise_template_id: string;
  week_number: number;
  sets_override: number | null;
  reps_override: string | null;
  /** Week-over-week load delta in percent; drives the Δ strip in the editor. */
  load_increase_pct: number;
};

/* ------------------------------------------------------------- instance --- */

export type ProgramInstance = {
  id: string;
  program_id: string;
  client_id: string;
  custom_name: string | null;
  duration_weeks: number;
  started_at: string;
  ended_at: string | null;
  is_active: boolean;
  alert_sent_at: string | null;
  created_at: string;
};

export type InstanceDay = {
  id: string;
  program_instance_id: string;
  program_day_id: string;
  label_override: string | null;
  order_index: number;
};

export type ExerciseInstance = {
  id: string;
  instance_day_id: string;
  exercise_template_id: string;
  name_override: string | null;
  sets_override: number | null;
  reps_override: string | null;
  load_override: string | null;
  notes_override: string | null;
  order_index: number;
};

/** View: instance overrides COALESCEd over the template. Read-only. */
export type EffectiveExercise = {
  /** This is the `exercise_instances.id`, not a template id. */
  id: string;
  instance_day_id: string;
  exercise_template_id: string;
  order_index: number;
  name: string;
  sets: number | null;
  reps: string | null;
  load_target: string | null;
  notes: string | null;
  superset_group_id: string | null;
};

/* ------------------------------------------------------------ execution --- */

export type Session = {
  id: string;
  program_instance_id: string;
  instance_day_id: string;
  week_number: number;
  date: string;
  status: SessionStatus;
  duration_minutes: number | null;
};

/**
 * One row per exercise, NOT per set — the schema has no per-set table.
 * `reps_actual` therefore carries the per-set reps as a comma-separated list
 * ("8,8,7"), which is what `parseSetReps` / `formatSetReps` in `lib/sets.ts`
 * encode and decode. `completed` flips true once every set has been logged.
 */
export type SessionExercise = {
  id: string;
  session_id: string;
  exercise_instance_id: string;
  load_actual: string | null;
  load_suggested: number | null;
  completed: boolean;
  reps_actual: string | null;
};

export type SessionFeedback = {
  id: string;
  session_id: string;
  energy_level: EnergyLevel;
  submitted_at: string;
  recovery_level: RecoveryLevel | null;
};

export type FeedbackTag = {
  id: string;
  label: string;
  emoji: string;
  order_index: number;
};

export type SessionFeedbackTag = {
  id: string;
  session_feedback_id: string;
  feedback_tag_id: string;
};

/* ---------------------------------------------------------------- extra --- */

export type ClientDiet = {
  id: string;
  client_id: string;
  file_url: string;
  file_name: string;
  uploaded_at: string;
  uploaded_by: string;
};

export type ClientNotification = {
  id: string;
  client_id: string;
  type: string;
  message: string;
  read_at: string | null;
  created_at: string;
};

/* ------------------------------------------------------ schema plumbing --- */

/**
 * A column may be omitted on insert when it is server-generated, nullable, or
 * carries a DB default — the last of which a row type cannot express, so each
 * table lists its defaulted columns explicitly.
 */
type Generated = 'id' | 'created_at';
type NullableKeys<T> = { [K in keyof T]-?: null extends T[K] ? K : never }[keyof T];
type OptionalOnInsert<T, D extends keyof T> = Extract<keyof T, Generated> | NullableKeys<T> | D;

export type Insert<T, D extends keyof T = never> = Omit<T, OptionalOnInsert<T, D>> &
  Partial<Pick<T, OptionalOnInsert<T, D>>>;
export type Update<T> = Partial<Omit<T, 'id' | 'created_at'>>;

type TableDef<Row, Defaults extends keyof Row = never> = {
  Row: Row;
  Insert: Insert<Row, Defaults>;
  Update: Update<Row>;
  Relationships: [];
};

type ViewDef<Row> = { Row: Row; Relationships: [] };

export type Database = {
  public: {
    Tables: {
      users: TableDef<User, 'first_name' | 'last_name' | 'role'>;
      programs: TableDef<Program, 'status' | 'assigned_clients_count' | 'updated_at'>;
      program_days: TableDef<ProgramDay, 'order_index'>;
      superset_groups: TableDef<SupersetGroup, 'label' | 'order_index'>;
      exercise_templates: TableDef<ExerciseTemplate, 'order_index'>;
      week_progressions: TableDef<WeekProgression, 'load_increase_pct'>;
      program_instances: TableDef<
        ProgramInstance,
        'duration_weeks' | 'started_at' | 'is_active'
      >;
      instance_days: TableDef<InstanceDay, 'order_index'>;
      exercise_instances: TableDef<ExerciseInstance, 'order_index'>;
      sessions: TableDef<Session, 'date' | 'status'>;
      session_exercises: TableDef<SessionExercise, 'completed'>;
      session_feedbacks: TableDef<SessionFeedback, 'submitted_at'>;
      feedback_tags: TableDef<FeedbackTag, 'order_index'>;
      session_feedback_tags: TableDef<SessionFeedbackTag>;
      client_diets: TableDef<ClientDiet, 'uploaded_at'>;
      client_notifications: TableDef<ClientNotification, 'created_at'>;
    };
    Views: {
      effective_exercises: ViewDef<EffectiveExercise>;
    };
    Functions: Record<never, never>;
    Enums: {
      user_role: UserRole;
      program_status: ProgramStatus;
      session_status: SessionStatus;
      energy_level: EnergyLevel;
      recovery_level: RecoveryLevel;
    };
    CompositeTypes: Record<never, never>;
  };
};

/* ------------------------------------------------------------- helpers --- */

export function fullName(user: Pick<User, 'first_name' | 'last_name'>): string {
  return [user.first_name, user.last_name].filter(Boolean).join(' ').trim();
}

/** "120 kg" → 120. Returns null when the target is not numeric (e.g. "RPE 8"). */
export function parseLoad(load: string | null): number | null {
  if (!load) return null;
  const match = load.replace(',', '.').match(/-?\d+(\.\d+)?/);
  return match ? Number(match[0]) : null;
}

/** Applies a week progression's percentage delta to a base load. */
export function applyLoadIncrease(load: string | null, pct: number): string | null {
  const base = parseLoad(load);
  if (base === null) return load;
  const next = Math.round(base * (1 + pct / 100) * 100) / 100;
  const unit = load?.replace(/-?\d+([.,]\d+)?/, '').trim() || 'kg';
  return `${next} ${unit}`.trim();
}
