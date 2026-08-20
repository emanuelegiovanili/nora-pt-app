/**
 * NOTE: every row shape below is a `type`, not an `interface`. Supabase constrains
 * schema rows to `Record<string, unknown>`, and only type aliases get an implicit
 * index signature — as interfaces these silently resolve to `never` at every call site.
 *
 * Hand-written mirror of supabase/migrations/001_initial.sql.
 * Regenerate with `npx supabase gen types typescript` once the project is linked.
 */

export type UserRole = 'admin' | 'client';
export type AssignmentStatus = 'active' | 'paused' | 'completed' | 'archived';
export type SessionStatus = 'pending' | 'in_progress' | 'completed' | 'skipped';
export type SessionFeedback = 'none' | 'positive' | 'pain';

export type Profile = {
  id: string;
  role: UserRole;
  full_name: string;
  email: string;
  phone: string | null;
  birth_date: string | null;
  level: string | null;
  notes: string | null;
  trainer_id: string | null;
  created_at: string;
  updated_at: string;
}

export type Exercise = {
  id: string;
  name: string;
  muscle_group: string | null;
  video_url: string | null;
  notes: string | null;
  owner_id: string | null;
  is_global: boolean;
  created_at: string;
}

export type Program = {
  id: string;
  name: string;
  description: string | null;
  owner_id: string;
  is_template: boolean;
  weeks: number;
  assigned_clients_count: number;
  created_at: string;
  updated_at: string;
}

export type ProgramDay = {
  id: string;
  program_id: string;
  label: string;
  order_index: number;
  notes: string | null;
  created_at: string;
}

export type ProgramExercise = {
  id: string;
  program_day_id: string;
  exercise_id: string;
  order_index: number;
  superset_group: string | null;
  superset_order: number;
  sets: number;
  reps: string;
  weight: number | null;
  /** Week-over-week load progression as a percentage delta (e.g. 5 = +5%). */
  load_percent: number;
  rest_seconds: number;
  tempo: string | null;
  rpe: number | null;
  notes: string | null;
  created_at: string;
}

export type Progression = {
  id: string;
  program_exercise_id: string;
  week_number: number;
  sets: number | null;
  reps: string | null;
  weight: number | null;
  load_percent: number | null;
  rest_seconds: number | null;
  rpe: number | null;
  notes: string | null;
  created_at: string;
}

export type Assignment = {
  id: string;
  program_id: string;
  client_id: string;
  assigned_by: string;
  start_date: string;
  end_date: string | null;
  status: AssignmentStatus;
  current_week: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export type Session = {
  id: string;
  assignment_id: string;
  program_day_id: string;
  client_id: string;
  week_number: number;
  status: SessionStatus;
  started_at: string | null;
  completed_at: string | null;
  duration_seconds: number | null;
  feedback: SessionFeedback;
  feedback_note: string | null;
  perceived_effort: number | null;
  created_at: string;
}

export type SetLog = {
  id: string;
  session_id: string;
  program_exercise_id: string;
  set_number: number;
  reps: number | null;
  weight: number | null;
  rpe: number | null;
  completed: boolean;
  completed_at: string | null;
  note: string | null;
}

/**
 * Insert/Update helpers. A column may be omitted on insert when it is
 * server-generated, nullable, or carries a DB default — the last of which a row
 * type cannot express, so each table lists its defaulted columns explicitly.
 */
type Generated = 'id' | 'created_at' | 'updated_at';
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
}

export type Database = {
  public: {
    Tables: {
      profiles: TableDef<Profile, 'role' | 'full_name' | 'email'>;
      exercises: TableDef<Exercise, 'is_global'>;
      programs: TableDef<Program, 'is_template' | 'weeks' | 'assigned_clients_count'>;
      program_days: TableDef<ProgramDay, 'order_index'>;
      program_exercises: TableDef<
        ProgramExercise,
        'order_index' | 'superset_order' | 'sets' | 'reps' | 'load_percent' | 'rest_seconds'
      >;
      progressions: TableDef<Progression>;
      assignments: TableDef<Assignment, 'start_date' | 'status' | 'current_week'>;
      sessions: TableDef<Session, 'status' | 'feedback'>;
      set_logs: TableDef<SetLog, 'completed'>;
    };
    Views: Record<never, never>;
    Functions: Record<never, never>;
    Enums: {
      user_role: UserRole;
      assignment_status: AssignmentStatus;
      session_status: SessionStatus;
      session_feedback: SessionFeedback;
    };
    CompositeTypes: Record<never, never>;
  };
}
