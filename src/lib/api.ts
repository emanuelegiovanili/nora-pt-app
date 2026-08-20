/**
 * Data access. Every function works against Supabase when configured and
 * against the in-memory demo fixtures otherwise, so screens never branch.
 */
import { supabase, hasSupabaseConfig } from './supabase';
import * as demo from './demo';
import type { DraftPayload } from '../components/program/programDraft';
import type {
  Assignment,
  Exercise,
  Profile,
  Program,
  ProgramDay,
  ProgramExercise,
  Progression,
  Session,
  SessionFeedback,
  SetLog,
} from '../types/database';

/* ------------------------------------------------------------- demo state --- */

const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

const db = {
  profiles: clone(demo.DEMO_CLIENTS),
  exercises: clone(demo.DEMO_EXERCISES),
  programs: clone(demo.DEMO_PROGRAMS),
  days: clone(demo.DEMO_DAYS),
  programExercises: clone(demo.DEMO_PROGRAM_EXERCISES),
  progressions: clone(demo.DEMO_PROGRESSIONS),
  assignments: [clone(demo.DEMO_ASSIGNMENT)],
  sessions: clone(demo.DEMO_SESSIONS),
  setLogs: clone(demo.DEMO_SET_LOGS),
};

const delay = () => new Promise((resolve) => setTimeout(resolve, 120));

/* ------------------------------------------------------------ view models --- */

export interface ExerciseWithDetail extends ProgramExercise {
  exercise: Exercise;
  /** Target values for the requested week, progression applied. */
  target: { sets: number; reps: string; weight: number | null };
  logs: SetLog[];
}

/** A superset group, or a single standalone exercise. */
export interface ExerciseBlock {
  key: string;
  isSuperset: boolean;
  items: ExerciseWithDetail[];
}

export interface DayDetail {
  day: ProgramDay;
  session: Session | null;
  blocks: ExerciseBlock[];
}

export interface ClientOverview {
  assignment: Assignment;
  program: Program;
  days: ProgramDay[];
  sessions: Session[];
}

/* ---------------------------------------------------------------- helpers --- */

function groupIntoBlocks(items: ExerciseWithDetail[]): ExerciseBlock[] {
  const blocks: ExerciseBlock[] = [];
  const bySuperset = new Map<string, ExerciseBlock>();

  for (const item of [...items].sort((a, b) => a.order_index - b.order_index)) {
    if (!item.superset_group) {
      blocks.push({ key: item.id, isSuperset: false, items: [item] });
      continue;
    }

    const existing = bySuperset.get(item.superset_group);
    if (existing) {
      existing.items.push(item);
      existing.items.sort((a, b) => a.superset_order - b.superset_order);
    } else {
      const block: ExerciseBlock = {
        key: item.superset_group,
        isSuperset: true,
        items: [item],
      };
      bySuperset.set(item.superset_group, block);
      blocks.push(block);
    }
  }

  return blocks;
}

function applyProgression(
  exercise: ProgramExercise,
  progression: Progression | undefined,
): ExerciseWithDetail['target'] {
  return {
    sets: progression?.sets ?? exercise.sets,
    reps: progression?.reps ?? exercise.reps,
    weight: progression?.weight ?? exercise.weight,
  };
}

/* ------------------------------------------------------------------ client --- */

export async function getClientOverview(clientId: string): Promise<ClientOverview | null> {
  if (!hasSupabaseConfig) {
    await delay();
    const assignment = db.assignments.find((a) => a.client_id === clientId && a.status === 'active');
    if (!assignment) return null;
    const program = db.programs.find((p) => p.id === assignment.program_id)!;
    return {
      assignment,
      program,
      days: db.days
        .filter((d) => d.program_id === program.id)
        .sort((a, b) => a.order_index - b.order_index),
      sessions: db.sessions.filter((s) => s.assignment_id === assignment.id),
    };
  }

  const { data: assignment, error } = await supabase
    .from('assignments')
    .select('*')
    .eq('client_id', clientId)
    .eq('status', 'active')
    .order('start_date', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  if (!assignment) return null;

  const [{ data: program }, { data: days }, { data: sessions }] = await Promise.all([
    supabase.from('programs').select('*').eq('id', assignment.program_id).single(),
    supabase
      .from('program_days')
      .select('*')
      .eq('program_id', assignment.program_id)
      .order('order_index'),
    supabase.from('sessions').select('*').eq('assignment_id', assignment.id),
  ]);

  if (!program) return null;

  return { assignment, program, days: days ?? [], sessions: sessions ?? [] };
}

export async function getDayDetail(
  assignmentId: string,
  dayId: string,
  week: number,
): Promise<DayDetail | null> {
  if (!hasSupabaseConfig) {
    await delay();
    const day = db.days.find((d) => d.id === dayId);
    if (!day) return null;

    const session =
      db.sessions.find(
        (s) => s.assignment_id === assignmentId && s.program_day_id === dayId && s.week_number === week,
      ) ?? null;

    const items: ExerciseWithDetail[] = db.programExercises
      .filter((e) => e.program_day_id === dayId)
      .map((e) => ({
        ...e,
        exercise: db.exercises.find((x) => x.id === e.exercise_id)!,
        target: applyProgression(
          e,
          db.progressions.find((p) => p.program_exercise_id === e.id && p.week_number === week),
        ),
        logs: session
          ? db.setLogs
              .filter((l) => l.session_id === session.id && l.program_exercise_id === e.id)
              .sort((a, b) => a.set_number - b.set_number)
          : [],
      }));

    return { day, session, blocks: groupIntoBlocks(items) };
  }

  const [{ data: day }, { data: session }, { data: rows }] = await Promise.all([
    supabase.from('program_days').select('*').eq('id', dayId).single(),
    supabase
      .from('sessions')
      .select('*')
      .eq('assignment_id', assignmentId)
      .eq('program_day_id', dayId)
      .eq('week_number', week)
      .maybeSingle(),
    supabase
      .from('program_exercises')
      .select('*, exercise:exercises(*), progressions(*)')
      .eq('program_day_id', dayId)
      .order('order_index'),
  ]);

  if (!day) return null;

  const logs = session
    ? ((await supabase.from('set_logs').select('*').eq('session_id', session.id)).data ?? [])
    : [];

  type Row = ProgramExercise & { exercise: Exercise; progressions: Progression[] };

  // Embedded selects can't be inferred from a hand-written schema (no
  // Relationships metadata), so the shape is asserted here.
  const items: ExerciseWithDetail[] = ((rows ?? []) as unknown as Row[]).map((row) => ({
    ...row,
    exercise: row.exercise,
    target: applyProgression(
      row,
      row.progressions.find((p) => p.week_number === week),
    ),
    logs: logs
      .filter((l) => l.program_exercise_id === row.id)
      .sort((a, b) => a.set_number - b.set_number),
  }));

  return { day, session: session ?? null, blocks: groupIntoBlocks(items) };
}

/** Creates the session row if it does not exist yet, then marks it in progress. */
export async function startSession(
  assignmentId: string,
  dayId: string,
  week: number,
  clientId: string,
): Promise<Session> {
  if (!hasSupabaseConfig) {
    await delay();
    let session = db.sessions.find(
      (s) => s.assignment_id === assignmentId && s.program_day_id === dayId && s.week_number === week,
    );

    if (!session) {
      session = {
        id: `demo-session-${crypto.randomUUID()}`,
        assignment_id: assignmentId,
        program_day_id: dayId,
        client_id: clientId,
        week_number: week,
        status: 'in_progress',
        started_at: new Date().toISOString(),
        completed_at: null,
        duration_seconds: null,
        feedback: 'none',
        feedback_note: null,
        perceived_effort: null,
        created_at: new Date().toISOString(),
      };
      db.sessions.push(session);
    } else if (session.status === 'pending') {
      session.status = 'in_progress';
      session.started_at = new Date().toISOString();
    }

    return session;
  }

  const { data, error } = await supabase
    .from('sessions')
    .upsert(
      {
        assignment_id: assignmentId,
        program_day_id: dayId,
        client_id: clientId,
        week_number: week,
        status: 'in_progress',
        started_at: new Date().toISOString(),
      },
      { onConflict: 'assignment_id,program_day_id,week_number' },
    )
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function upsertSetLog(input: {
  sessionId: string;
  programExerciseId: string;
  setNumber: number;
  reps: number | null;
  weight: number | null;
  completed: boolean;
}): Promise<SetLog> {
  if (!hasSupabaseConfig) {
    const existing = db.setLogs.find(
      (l) =>
        l.session_id === input.sessionId &&
        l.program_exercise_id === input.programExerciseId &&
        l.set_number === input.setNumber,
    );

    if (existing) {
      Object.assign(existing, {
        reps: input.reps,
        weight: input.weight,
        completed: input.completed,
        completed_at: input.completed ? new Date().toISOString() : null,
      });
      return existing;
    }

    const created: SetLog = {
      id: `demo-log-${crypto.randomUUID()}`,
      session_id: input.sessionId,
      program_exercise_id: input.programExerciseId,
      set_number: input.setNumber,
      reps: input.reps,
      weight: input.weight,
      rpe: null,
      completed: input.completed,
      completed_at: input.completed ? new Date().toISOString() : null,
      note: null,
    };
    db.setLogs.push(created);
    return created;
  }

  const { data, error } = await supabase
    .from('set_logs')
    .upsert(
      {
        session_id: input.sessionId,
        program_exercise_id: input.programExerciseId,
        set_number: input.setNumber,
        reps: input.reps,
        weight: input.weight,
        completed: input.completed,
        completed_at: input.completed ? new Date().toISOString() : null,
      },
      { onConflict: 'session_id,program_exercise_id,set_number' },
    )
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function completeSession(
  sessionId: string,
  feedback: SessionFeedback,
  note: string | null,
  perceivedEffort: number | null,
): Promise<void> {
  if (!hasSupabaseConfig) {
    await delay();
    const session = db.sessions.find((s) => s.id === sessionId);
    if (session) {
      session.status = 'completed';
      session.completed_at = new Date().toISOString();
      session.feedback = feedback;
      session.feedback_note = note;
      session.perceived_effort = perceivedEffort;
    }
    return;
  }

  const { error } = await supabase
    .from('sessions')
    .update({
      status: 'completed',
      completed_at: new Date().toISOString(),
      feedback,
      feedback_note: note,
      perceived_effort: perceivedEffort,
    })
    .eq('id', sessionId);

  if (error) throw error;
}

/* ------------------------------------------------------------------- admin --- */

export async function listClients(trainerId: string): Promise<Profile[]> {
  if (!hasSupabaseConfig) {
    await delay();
    return db.profiles.filter((p) => p.role === 'client');
  }

  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('role', 'client')
    .eq('trainer_id', trainerId)
    .order('full_name');

  if (error) throw error;
  return data ?? [];
}

export async function listPrograms(ownerId: string): Promise<Program[]> {
  if (!hasSupabaseConfig) {
    await delay();
    return db.programs;
  }

  const { data, error } = await supabase
    .from('programs')
    .select('*')
    .eq('owner_id', ownerId)
    .order('updated_at', { ascending: false });

  if (error) throw error;
  return data ?? [];
}

export interface ProgramDetail {
  program: Program;
  days: ProgramDay[];
  exercises: ProgramExercise[];
  progressions: Progression[];
  catalogue: Exercise[];
}

export async function getProgramDetail(programId: string): Promise<ProgramDetail | null> {
  if (!hasSupabaseConfig) {
    await delay();
    const program = db.programs.find((p) => p.id === programId);
    if (!program) return null;
    const days = db.days
      .filter((d) => d.program_id === programId)
      .sort((a, b) => a.order_index - b.order_index);
    const dayIds = new Set(days.map((d) => d.id));
    const exercises = db.programExercises.filter((e) => dayIds.has(e.program_day_id));
    const exerciseIds = new Set(exercises.map((e) => e.id));
    return {
      program,
      days,
      exercises,
      progressions: db.progressions.filter((p) => exerciseIds.has(p.program_exercise_id)),
      catalogue: db.exercises,
    };
  }

  const [{ data: program }, { data: days }, { data: catalogue }] = await Promise.all([
    supabase.from('programs').select('*').eq('id', programId).maybeSingle(),
    supabase.from('program_days').select('*').eq('program_id', programId).order('order_index'),
    supabase.from('exercises').select('*').order('name'),
  ]);

  if (!program) return null;

  const dayIds = (days ?? []).map((d) => d.id);
  const { data: exercises } = dayIds.length
    ? await supabase
        .from('program_exercises')
        .select('*')
        .in('program_day_id', dayIds)
        .order('order_index')
    : { data: [] as ProgramExercise[] };

  const exerciseIds = (exercises ?? []).map((e) => e.id);
  const { data: progressions } = exerciseIds.length
    ? await supabase.from('progressions').select('*').in('program_exercise_id', exerciseIds)
    : { data: [] as Progression[] };

  return {
    program,
    days: days ?? [],
    exercises: exercises ?? [],
    progressions: progressions ?? [],
    catalogue: catalogue ?? [],
  };
}

export async function assignProgram(
  programId: string,
  clientId: string,
  assignedBy: string,
  startDate: string,
): Promise<Assignment> {
  if (!hasSupabaseConfig) {
    await delay();
    const created: Assignment = {
      id: `demo-assignment-${crypto.randomUUID()}`,
      program_id: programId,
      client_id: clientId,
      assigned_by: assignedBy,
      start_date: startDate,
      end_date: null,
      status: 'active',
      current_week: 1,
      notes: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    db.assignments.push(created);
    const program = db.programs.find((p) => p.id === programId);
    if (program) program.assigned_clients_count += 1;
    return created;
  }

  const { data, error } = await supabase
    .from('assignments')
    .insert({
      program_id: programId,
      client_id: clientId,
      assigned_by: assignedBy,
      start_date: startDate,
      status: 'active',
      current_week: 1,
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}

export interface DashboardStats {
  activeClients: number;
  activePrograms: number;
  sessionsThisWeek: number;
  completionRate: number;
}

export async function getDashboardStats(trainerId: string): Promise<DashboardStats> {
  if (!hasSupabaseConfig) {
    await delay();
    return {
      activeClients: db.profiles.filter((p) => p.role === 'client').length,
      activePrograms: db.programs.filter((p) => p.assigned_clients_count > 0).length,
      sessionsThisWeek: db.sessions.filter((s) => s.week_number === 4).length,
      completionRate: 84,
    };
  }

  const [clients, programs, sessions] = await Promise.all([
    supabase
      .from('profiles')
      .select('id', { count: 'exact', head: true })
      .eq('role', 'client')
      .eq('trainer_id', trainerId),
    supabase
      .from('programs')
      .select('id', { count: 'exact', head: true })
      .eq('owner_id', trainerId),
    supabase.from('sessions').select('status'),
  ]);

  const rows = sessions.data ?? [];
  const completed = rows.filter((r) => r.status === 'completed').length;

  return {
    activeClients: clients.count ?? 0,
    activePrograms: programs.count ?? 0,
    sessionsThisWeek: rows.length,
    completionRate: rows.length ? Math.round((completed / rows.length) * 100) : 0,
  };
}

/** Recent sessions for a client, newest first — powers the admin client detail. */
export async function getClientSessions(clientId: string): Promise<Session[]> {
  if (!hasSupabaseConfig) {
    await delay();
    return db.sessions
      .filter((s) => s.client_id === clientId && s.status === 'completed')
      .sort((a, b) => b.week_number - a.week_number);
  }

  const { data, error } = await supabase
    .from('sessions')
    .select('*')
    .eq('client_id', clientId)
    .order('completed_at', { ascending: false })
    .limit(50);

  if (error) throw error;
  return data ?? [];
}

/* --------------------------------------------------------- program editor --- */

/**
 * Persists a whole draft in one go: the program row, its days, exercises and
 * per-week progressions. Rows dropped in the editor are deleted, so the saved
 * program always mirrors the draft exactly.
 */
export async function saveProgramDraft(
  payload: DraftPayload,
  ownerId: string,
): Promise<string> {
  if (!hasSupabaseConfig) {
    await delay();

    const programId = payload.program.id ?? `demo-program-${crypto.randomUUID()}`;
    const existing = db.programs.find((p) => p.id === programId);

    if (existing) {
      existing.name = payload.program.name;
      existing.weeks = payload.program.weeks;
      existing.updated_at = new Date().toISOString();
    } else {
      db.programs.push({
        id: programId,
        name: payload.program.name,
        description: null,
        owner_id: ownerId,
        is_template: true,
        weeks: payload.program.weeks,
        assigned_clients_count: 0,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
    }

    const dayIds = new Set(payload.days.map((d) => d.id));
    const staleDays = db.days.filter((d) => d.program_id === programId && !dayIds.has(d.id));
    for (const day of staleDays) {
      db.programExercises = db.programExercises.filter((e) => e.program_day_id !== day.id);
    }
    db.days = db.days.filter((d) => d.program_id !== programId || dayIds.has(d.id));

    for (const day of payload.days) {
      const current = db.days.find((d) => d.id === day.id);
      if (current) {
        current.label = day.label;
        current.order_index = day.order_index;
      } else {
        db.days.push({
          id: day.id,
          program_id: programId,
          label: day.label,
          order_index: day.order_index,
          notes: null,
          created_at: new Date().toISOString(),
        });
      }
    }

    const exerciseIds = new Set(payload.exercises.map((e) => e.id));
    db.programExercises = db.programExercises.filter(
      (e) => !dayIds.has(e.program_day_id) || exerciseIds.has(e.id),
    );
    db.progressions = db.progressions.filter((p) => exerciseIds.has(p.program_exercise_id));

    for (const exercise of payload.exercises) {
      const current = db.programExercises.find((e) => e.id === exercise.id);
      if (current) {
        Object.assign(current, exercise);
      } else {
        db.programExercises.push({
          ...exercise,
          weight: null,
          rest_seconds: 90,
          tempo: null,
          rpe: null,
          created_at: new Date().toISOString(),
        });
      }
    }

    for (const progression of payload.progressions) {
      const current = db.progressions.find(
        (p) =>
          p.program_exercise_id === progression.program_exercise_id &&
          p.week_number === progression.week_number,
      );
      if (current) {
        Object.assign(current, progression);
      } else {
        db.progressions.push({
          id: `demo-progression-${crypto.randomUUID()}`,
          ...progression,
          weight: null,
          rest_seconds: null,
          rpe: null,
          notes: null,
          created_at: new Date().toISOString(),
        });
      }
    }

    return programId;
  }

  const { data: program, error: programError } = await supabase
    .from('programs')
    .upsert({
      ...(payload.program.id ? { id: payload.program.id } : {}),
      name: payload.program.name,
      weeks: payload.program.weeks,
      owner_id: ownerId,
      is_template: true,
    })
    .select('id')
    .single();

  if (programError) throw programError;
  const programId = program.id;

  // Days: upsert the survivors, then drop whatever the editor removed.
  const { error: daysError } = await supabase
    .from('program_days')
    .upsert(payload.days.map((day) => ({ ...day, program_id: programId })));
  if (daysError) throw daysError;

  const keptDayIds = payload.days.map((d) => d.id);
  const { error: staleDaysError } = await supabase
    .from('program_days')
    .delete()
    .eq('program_id', programId)
    .not('id', 'in', `(${keptDayIds.join(',')})`);
  if (staleDaysError) throw staleDaysError;

  if (payload.exercises.length > 0) {
    const { error: exercisesError } = await supabase
      .from('program_exercises')
      .upsert(payload.exercises);
    if (exercisesError) throw exercisesError;
  }

  const keptExerciseIds = payload.exercises.map((e) => e.id);
  const { error: staleExercisesError } = await supabase
    .from('program_exercises')
    .delete()
    .in('program_day_id', keptDayIds)
    .not('id', 'in', `(${keptExerciseIds.length > 0 ? keptExerciseIds.join(',') : 'null'})`);
  if (staleExercisesError) throw staleExercisesError;

  if (keptExerciseIds.length > 0) {
    const { error: clearError } = await supabase
      .from('progressions')
      .delete()
      .in('program_exercise_id', keptExerciseIds);
    if (clearError) throw clearError;
  }

  if (payload.progressions.length > 0) {
    const { error: progressionsError } = await supabase
      .from('progressions')
      .insert(payload.progressions);
    if (progressionsError) throw progressionsError;
  }

  return programId;
}
