/**
 * Hand-written mirror of supabase/migrations/001_initial.sql.
 * Regenerate with `npx supabase gen types typescript` once the project is linked.
 */

export type UserRole = 'admin' | 'client';
export type AssignmentStatus = 'active' | 'paused' | 'completed' | 'archived';
export type SessionStatus = 'pending' | 'in_progress' | 'completed' | 'skipped';
export type SessionFeedback = 'none' | 'positive' | 'pain';

export interface Profile {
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

export interface Exercise {
  id: string;
  name: string;
  muscle_group: string | null;
  video_url: string | null;
  notes: string | null;
  owner_id: string | null;
  is_global: boolean;
  created_at: string;
}

export interface Program {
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

export interface ProgramDay {
  id: string;
  program_id: string;
  label: string;
  order_index: number;
  notes: string | null;
  created_at: string;
}

export interface ProgramExercise {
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

export interface Progression {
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

export interface Assignment {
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

export interface Session {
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

export interface SetLog {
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

/** Insert/Update helpers: server-defaulted columns become optional. */
type Generated = 'id' | 'created_at' | 'updated_at';
export type Insert<T> = Omit<T, Extract<keyof T, Generated>> &
  Partial<Pick<T, Extract<keyof T, Generated>>>;
export type Update<T> = Partial<Omit<T, 'id' | 'created_at'>>;

interface TableDef<Row> {
  Row: Row;
  Insert: Insert<Row>;
  Update: Update<Row>;
  Relationships: [];
}

export interface Database {
  public: {
    Tables: {
      profiles: TableDef<Profile>;
      exercises: TableDef<Exercise>;
      programs: TableDef<Program>;
      program_days: TableDef<ProgramDay>;
      program_exercises: TableDef<ProgramExercise>;
      progressions: TableDef<Progression>;
      assignments: TableDef<Assignment>;
      sessions: TableDef<Session>;
      set_logs: TableDef<SetLog>;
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
