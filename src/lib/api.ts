/**
 * Data access. Every function works against Supabase when configured and
 * against the in-memory demo fixtures otherwise, so screens never branch.
 *
 * The schema separates a program TEMPLATE from the INSTANCE assigned to one
 * client (see src/types/database.ts). Client-facing reads go through the
 * `effective_exercises` view, which resolves per-client overrides over the
 * template; admin-facing writes target the template tables directly.
 */
import { supabase, hasSupabaseConfig } from './supabase';
import * as demo from './demo';
import { formatSetReps, parseSetReps } from '../components/session/sets';
import type { DraftPayload } from '../components/program/programDraft';
import type {
  ClientDiet,
  EffectiveExercise,
  EnergyLevel,
  ExerciseTemplate,
  FeedbackTag,
  InstanceDay,
  Program,
  ProgramDay,
  ProgramInstance,
  RecoveryLevel,
  Session,
  SessionExercise,
  SessionFeedback as SessionFeedbackRow,
  SupersetGroup,
  User,
  WeekProgression,
} from '../types/database';
import { applyLoadIncrease } from '../types/database';

/* ------------------------------------------------------------- demo state --- */

const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

const db = {
  users: clone(demo.DEMO_USERS),
  programs: clone(demo.DEMO_PROGRAMS),
  programDays: clone(demo.DEMO_PROGRAM_DAYS),
  supersetGroups: clone(demo.DEMO_SUPERSET_GROUPS),
  exerciseTemplates: clone(demo.DEMO_EXERCISE_TEMPLATES),
  weekProgressions: clone(demo.DEMO_WEEK_PROGRESSIONS),
  programInstances: clone(demo.DEMO_PROGRAM_INSTANCES),
  instanceDays: clone(demo.DEMO_INSTANCE_DAYS),
  exerciseInstances: clone(demo.DEMO_EXERCISE_INSTANCES),
  sessions: clone(demo.DEMO_SESSIONS),
  sessionExercises: clone(demo.DEMO_SESSION_EXERCISES),
  sessionFeedbacks: clone(demo.DEMO_SESSION_FEEDBACKS),
  feedbackTags: clone(demo.DEMO_FEEDBACK_TAGS),
  sessionFeedbackTags: clone(demo.DEMO_SESSION_FEEDBACK_TAGS),
  clientDiets: clone(demo.DEMO_CLIENT_DIETS),
  clientNotifications: clone(demo.DEMO_CLIENT_NOTIFICATIONS),
};

const delay = () => new Promise((resolve) => setTimeout(resolve, 120));
const uid = (prefix: string) => `${prefix}-${db.sessions.length}-${Math.random().toString(36).slice(2, 9)}`;

/** The demo mirror of the `effective_exercises` view. */
function demoEffective(instanceDayId: string): EffectiveExercise[] {
  return db.exerciseInstances
    .filter((ei) => ei.instance_day_id === instanceDayId)
    .map((ei) => {
      const tpl = db.exerciseTemplates.find((t) => t.id === ei.exercise_template_id)!;
      return {
        id: ei.id,
        instance_day_id: ei.instance_day_id,
        exercise_template_id: ei.exercise_template_id,
        order_index: ei.order_index,
        name: ei.name_override ?? tpl.name,
        sets: ei.sets_override ?? tpl.sets,
        reps: ei.reps_override ?? tpl.reps,
        load_target: ei.load_override ?? tpl.load_target,
        notes: ei.notes_override ?? tpl.notes,
        superset_group_id: tpl.superset_group_id,
      };
    })
    .sort((a, b) => a.order_index - b.order_index);
}

/* ------------------------------------------------------------ view models --- */

export interface ExerciseWithDetail {
  /** `exercise_instances.id` — the handle everything downstream writes against. */
  id: string;
  exerciseTemplateId: string;
  name: string;
  notes: string | null;
  orderIndex: number;
  supersetGroupId: string | null;
  /** Prescription for the requested week, progression already applied. */
  target: { sets: number; reps: string; load: string | null };
  /** Per-set reps logged so far; index 0 is set 1. */
  loggedReps: (number | null)[];
  loggedLoad: string | null;
  completed: boolean;
}

/** A superset group, or a single standalone exercise. */
export interface ExerciseBlock {
  key: string;
  isSuperset: boolean;
  label: string | null;
  items: ExerciseWithDetail[];
}

export interface DayDetail {
  day: InstanceDay;
  label: string;
  session: Session | null;
  blocks: ExerciseBlock[];
}

export interface ClientOverview {
  instance: ProgramInstance;
  program: Program;
  /** Instance days, ordered, with the label the client actually sees. */
  days: (InstanceDay & { label: string })[];
  sessions: Session[];
  /** Feedback rows for those sessions; drives the admin level meter and chip. */
  feedbacks: SessionFeedbackRow[];
}

/* ---------------------------------------------------------------- helpers --- */

function groupIntoBlocks(items: ExerciseWithDetail[], groups: SupersetGroup[]): ExerciseBlock[] {
  const blocks: ExerciseBlock[] = [];
  const seen = new Set<string>();

  for (const item of items) {
    const group = item.supersetGroupId;

    if (!group) {
      blocks.push({ key: item.id, isSuperset: false, label: null, items: [item] });
      continue;
    }
    if (seen.has(group)) continue;
    seen.add(group);

    blocks.push({
      key: group,
      isSuperset: true,
      label: groups.find((g) => g.id === group)?.label ?? 'Superset',
      items: items.filter((i) => i.supersetGroupId === group),
    });
  }

  return blocks;
}

/** Week 1 uses the template as-is; later weeks apply their progression row. */
function targetForWeek(
  exercise: EffectiveExercise,
  progression: WeekProgression | undefined,
): ExerciseWithDetail['target'] {
  return {
    sets: progression?.sets_override ?? exercise.sets ?? 3,
    reps: progression?.reps_override ?? exercise.reps ?? '10',
    load: progression
      ? applyLoadIncrease(exercise.load_target, progression.load_increase_pct)
      : exercise.load_target,
  };
}

function toDetail(
  exercise: EffectiveExercise,
  progression: WeekProgression | undefined,
  log: SessionExercise | undefined,
): ExerciseWithDetail {
  const target = targetForWeek(exercise, progression);
  return {
    id: exercise.id,
    exerciseTemplateId: exercise.exercise_template_id,
    name: exercise.name,
    notes: exercise.notes,
    orderIndex: exercise.order_index,
    supersetGroupId: exercise.superset_group_id,
    target,
    loggedReps: parseSetReps(log?.reps_actual ?? null, target.sets),
    loggedLoad: log?.load_actual ?? null,
    completed: log?.completed ?? false,
  };
}

function instanceDayLabel(day: InstanceDay, programDays: ProgramDay[]): string {
  return day.label_override ?? programDays.find((d) => d.id === day.program_day_id)?.label ?? 'Giorno';
}

/* ------------------------------------------------------------ client side --- */

export async function getClientOverview(clientId: string): Promise<ClientOverview | null> {
  if (!hasSupabaseConfig) {
    await delay();
    const instance = db.programInstances.find((i) => i.client_id === clientId && i.is_active);
    if (!instance) return null;

    const program = db.programs.find((p) => p.id === instance.program_id);
    if (!program) return null;

    const days = db.instanceDays
      .filter((d) => d.program_instance_id === instance.id)
      .sort((a, b) => a.order_index - b.order_index)
      .map((d) => ({ ...d, label: instanceDayLabel(d, db.programDays) }));

    const sessions = db.sessions.filter((s) => s.program_instance_id === instance.id);
    const sessionIds = sessions.map((s) => s.id);

    return {
      instance,
      program,
      days,
      sessions,
      feedbacks: db.sessionFeedbacks.filter((f) => sessionIds.includes(f.session_id)),
    };
  }

  const { data: instance, error } = await supabase
    .from('program_instances')
    .select('*')
    .eq('client_id', clientId)
    .eq('is_active', true)
    .order('started_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  if (!instance) return null;

  const [{ data: program }, { data: instanceDays }, { data: sessions }] = await Promise.all([
    supabase.from('programs').select('*').eq('id', instance.program_id).maybeSingle(),
    supabase
      .from('instance_days')
      .select('*')
      .eq('program_instance_id', instance.id)
      .order('order_index'),
    supabase.from('sessions').select('*').eq('program_instance_id', instance.id),
  ]);

  if (!program) return null;

  const { data: programDays } = await supabase
    .from('program_days')
    .select('*')
    .eq('program_id', instance.program_id);

  const days = (instanceDays ?? []).map((d) => ({
    ...d,
    label: instanceDayLabel(d, programDays ?? []),
  }));

  const sessionIds = (sessions ?? []).map((s) => s.id);
  const { data: feedbacks } = sessionIds.length
    ? await supabase.from('session_feedbacks').select('*').in('session_id', sessionIds)
    : { data: [] as SessionFeedbackRow[] };

  return { instance, program, days, sessions: sessions ?? [], feedbacks: feedbacks ?? [] };
}

export async function getDayDetail(
  instanceDayId: string,
  week: number,
  clientId: string,
): Promise<DayDetail | null> {
  if (!hasSupabaseConfig) {
    await delay();
    const day = db.instanceDays.find((d) => d.id === instanceDayId);
    if (!day) return null;

    const session =
      db.sessions.find((s) => s.instance_day_id === instanceDayId && s.week_number === week) ?? null;
    const logs = session
      ? db.sessionExercises.filter((l) => l.session_id === session.id)
      : [];

    const items = demoEffective(instanceDayId).map((ex) =>
      toDetail(
        ex,
        db.weekProgressions.find(
          (p) => p.exercise_template_id === ex.exercise_template_id && p.week_number === week,
        ),
        logs.find((l) => l.exercise_instance_id === ex.id),
      ),
    );

    return {
      day,
      label: instanceDayLabel(day, db.programDays),
      session,
      blocks: groupIntoBlocks(items, db.supersetGroups),
    };
  }

  const { data: day } = await supabase
    .from('instance_days')
    .select('*')
    .eq('id', instanceDayId)
    .maybeSingle();
  if (!day) return null;

  const [{ data: session }, { data: exercises }] = await Promise.all([
    supabase
      .from('sessions')
      .select('*')
      .eq('instance_day_id', instanceDayId)
      .eq('week_number', week)
      .maybeSingle(),
    supabase
      .from('effective_exercises')
      .select('*')
      .eq('instance_day_id', instanceDayId)
      .order('order_index'),
  ]);

  const list = exercises ?? [];
  const templateIds = list.map((e) => e.exercise_template_id);
  const groupIds = list.map((e) => e.superset_group_id).filter((g): g is string => Boolean(g));

  const [{ data: progressions }, { data: groups }, { data: logs }] = await Promise.all([
    templateIds.length
      ? supabase
          .from('week_progressions')
          .select('*')
          .in('exercise_template_id', templateIds)
          .eq('week_number', week)
      : Promise.resolve({ data: [] as WeekProgression[] }),
    groupIds.length
      ? supabase.from('superset_groups').select('*').in('id', groupIds)
      : Promise.resolve({ data: [] as SupersetGroup[] }),
    session
      ? supabase.from('session_exercises').select('*').eq('session_id', session.id)
      : Promise.resolve({ data: [] as SessionExercise[] }),
  ]);

  const items = list.map((ex) =>
    toDetail(
      ex,
      (progressions ?? []).find((p) => p.exercise_template_id === ex.exercise_template_id),
      (logs ?? []).find((l) => l.exercise_instance_id === ex.id),
    ),
  );

  // clientId is not needed for the query — RLS already scopes it — but keeping
  // it in the signature documents that this is a per-client read.
  void clientId;

  return {
    day,
    label: instanceDayLabel(day, []),
    session,
    blocks: groupIntoBlocks(items, groups ?? []),
  };
}

export async function startSession(
  instanceDayId: string,
  week: number,
  programInstanceId: string,
): Promise<Session> {
  if (!hasSupabaseConfig) {
    await delay();
    const existing = db.sessions.find(
      (s) => s.instance_day_id === instanceDayId && s.week_number === week,
    );
    if (existing) {
      existing.status = 'in_progress';
      return existing;
    }

    const session: Session = {
      id: uid('demo-session'),
      program_instance_id: programInstanceId,
      instance_day_id: instanceDayId,
      week_number: week,
      date: new Date().toISOString().slice(0, 10),
      status: 'in_progress',
      duration_minutes: null,
    };
    db.sessions.push(session);
    return session;
  }

  const { data: existing } = await supabase
    .from('sessions')
    .select('*')
    .eq('instance_day_id', instanceDayId)
    .eq('week_number', week)
    .maybeSingle();

  if (existing) return existing;

  const { data, error } = await supabase
    .from('sessions')
    .insert({
      program_instance_id: programInstanceId,
      instance_day_id: instanceDayId,
      week_number: week,
      status: 'in_progress',
    })
    .select()
    .single();

  if (error) throw error;
  return data;
}

/**
 * Logs one set. The schema stores a single row per exercise, so the per-set
 * reps ride along as a comma-separated list in `reps_actual`.
 */
export async function logSet(input: {
  sessionId: string;
  exerciseInstanceId: string;
  setIndex: number;
  reps: number | null;
  load: string | null;
  totalSets: number;
}): Promise<void> {
  const { sessionId, exerciseInstanceId, setIndex, reps, load, totalSets } = input;

  const merge = (previous: string | null): string => {
    const list = parseSetReps(previous, totalSets);
    list[setIndex] = reps;
    return formatSetReps(list);
  };

  const isComplete = (encoded: string): boolean =>
    parseSetReps(encoded, totalSets).every((value) => value !== null);

  if (!hasSupabaseConfig) {
    await delay();
    const existing = db.sessionExercises.find(
      (l) => l.session_id === sessionId && l.exercise_instance_id === exerciseInstanceId,
    );

    if (existing) {
      existing.reps_actual = merge(existing.reps_actual);
      existing.load_actual = load ?? existing.load_actual;
      existing.completed = isComplete(existing.reps_actual);
      return;
    }

    const encoded = merge(null);
    db.sessionExercises.push({
      id: uid('demo-log'),
      session_id: sessionId,
      exercise_instance_id: exerciseInstanceId,
      load_actual: load,
      load_suggested: null,
      completed: isComplete(encoded),
      reps_actual: encoded,
    });
    return;
  }

  const { data: existing } = await supabase
    .from('session_exercises')
    .select('*')
    .eq('session_id', sessionId)
    .eq('exercise_instance_id', exerciseInstanceId)
    .maybeSingle();

  const encoded = merge(existing?.reps_actual ?? null);

  if (existing) {
    const { error } = await supabase
      .from('session_exercises')
      .update({
        reps_actual: encoded,
        load_actual: load ?? existing.load_actual,
        completed: isComplete(encoded),
      })
      .eq('id', existing.id);
    if (error) throw error;
    return;
  }

  const { error } = await supabase.from('session_exercises').insert({
    session_id: sessionId,
    exercise_instance_id: exerciseInstanceId,
    load_actual: load,
    reps_actual: encoded,
    completed: isComplete(encoded),
  });
  if (error) throw error;
}

export interface SessionFeedbackInput {
  energy: EnergyLevel;
  recovery: RecoveryLevel | null;
  tagIds: string[];
  durationMinutes: number | null;
}

export async function completeSession(
  sessionId: string,
  feedback: SessionFeedbackInput,
): Promise<void> {
  if (!hasSupabaseConfig) {
    await delay();
    const session = db.sessions.find((s) => s.id === sessionId);
    if (session) {
      session.status = 'completed';
      session.duration_minutes = feedback.durationMinutes;
    }

    const row = {
      id: uid('demo-feedback'),
      session_id: sessionId,
      energy_level: feedback.energy,
      submitted_at: new Date().toISOString(),
      recovery_level: feedback.recovery,
    };
    db.sessionFeedbacks.push(row);
    for (const tagId of feedback.tagIds) {
      db.sessionFeedbackTags.push({
        id: uid('demo-sft'),
        session_feedback_id: row.id,
        feedback_tag_id: tagId,
      });
    }
    return;
  }

  const { error: sessionError } = await supabase
    .from('sessions')
    .update({ status: 'completed', duration_minutes: feedback.durationMinutes })
    .eq('id', sessionId);
  if (sessionError) throw sessionError;

  const { data: row, error: feedbackError } = await supabase
    .from('session_feedbacks')
    .insert({
      session_id: sessionId,
      energy_level: feedback.energy,
      recovery_level: feedback.recovery,
    })
    .select()
    .single();
  if (feedbackError) throw feedbackError;

  if (feedback.tagIds.length > 0) {
    const { error: tagError } = await supabase.from('session_feedback_tags').insert(
      feedback.tagIds.map((feedback_tag_id) => ({
        session_feedback_id: row.id,
        feedback_tag_id,
      })),
    );
    if (tagError) throw tagError;
  }
}

export async function listFeedbackTags(): Promise<FeedbackTag[]> {
  if (!hasSupabaseConfig) {
    await delay();
    return [...db.feedbackTags].sort((a, b) => a.order_index - b.order_index);
  }

  const { data, error } = await supabase.from('feedback_tags').select('*').order('order_index');
  if (error) throw error;
  return data ?? [];
}

export async function getClientDiet(clientId: string): Promise<ClientDiet | null> {
  if (!hasSupabaseConfig) {
    await delay();
    return db.clientDiets.find((d) => d.client_id === clientId) ?? null;
  }

  const { data, error } = await supabase
    .from('client_diets')
    .select('*')
    .eq('client_id', clientId)
    .order('uploaded_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  return data;
}

export async function getClientSessions(clientId: string): Promise<Session[]> {
  if (!hasSupabaseConfig) {
    await delay();
    const instanceIds = db.programInstances
      .filter((i) => i.client_id === clientId)
      .map((i) => i.id);
    return db.sessions.filter((s) => instanceIds.includes(s.program_instance_id));
  }

  const { data: instances } = await supabase
    .from('program_instances')
    .select('id')
    .eq('client_id', clientId);

  const ids = (instances ?? []).map((i) => i.id);
  if (ids.length === 0) return [];

  const { data, error } = await supabase
    .from('sessions')
    .select('*')
    .in('program_instance_id', ids);

  if (error) throw error;
  return data ?? [];
}

/* ------------------------------------------------------------- admin side --- */

export async function listClients(): Promise<User[]> {
  if (!hasSupabaseConfig) {
    await delay();
    return db.users.filter((u) => u.role === 'client');
  }

  const { data, error } = await supabase
    .from('users')
    .select('*')
    .eq('role', 'client')
    .order('first_name');

  if (error) throw error;
  return data ?? [];
}

export async function listPrograms(): Promise<Program[]> {
  if (!hasSupabaseConfig) {
    await delay();
    return [...db.programs].sort((a, b) => a.name.localeCompare(b.name));
  }

  const { data, error } = await supabase
    .from('programs')
    .select('*')
    .order('updated_at', { ascending: false });

  if (error) throw error;
  return data ?? [];
}

export interface ProgramDetail {
  program: Program;
  days: ProgramDay[];
  groups: SupersetGroup[];
  exercises: ExerciseTemplate[];
  progressions: WeekProgression[];
  /** Longest instance duration, or 8 — the editor's week count. */
  weeks: number;
}

export async function getProgramDetail(programId: string): Promise<ProgramDetail | null> {
  if (!hasSupabaseConfig) {
    await delay();
    const program = db.programs.find((p) => p.id === programId);
    if (!program) return null;

    const days = db.programDays
      .filter((d) => d.program_id === programId)
      .sort((a, b) => a.order_index - b.order_index);
    const dayIds = days.map((d) => d.id);
    const exercises = db.exerciseTemplates.filter((e) => dayIds.includes(e.program_day_id));
    const exerciseIds = exercises.map((e) => e.id);

    return {
      program,
      days,
      groups: db.supersetGroups.filter((g) => dayIds.includes(g.program_day_id)),
      exercises,
      progressions: db.weekProgressions.filter((p) =>
        exerciseIds.includes(p.exercise_template_id),
      ),
      weeks:
        db.programInstances.find((i) => i.program_id === programId)?.duration_weeks ?? 8,
    };
  }

  const { data: program } = await supabase
    .from('programs')
    .select('*')
    .eq('id', programId)
    .maybeSingle();
  if (!program) return null;

  const { data: days } = await supabase
    .from('program_days')
    .select('*')
    .eq('program_id', programId)
    .order('order_index');

  const dayIds = (days ?? []).map((d) => d.id);

  const [{ data: groups }, { data: exercises }, { data: instance }] = await Promise.all([
    dayIds.length
      ? supabase.from('superset_groups').select('*').in('program_day_id', dayIds).order('order_index')
      : Promise.resolve({ data: [] as SupersetGroup[] }),
    dayIds.length
      ? supabase
          .from('exercise_templates')
          .select('*')
          .in('program_day_id', dayIds)
          .order('order_index')
      : Promise.resolve({ data: [] as ExerciseTemplate[] }),
    supabase
      .from('program_instances')
      .select('duration_weeks')
      .eq('program_id', programId)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  const exerciseIds = (exercises ?? []).map((e) => e.id);
  const { data: progressions } = exerciseIds.length
    ? await supabase.from('week_progressions').select('*').in('exercise_template_id', exerciseIds)
    : { data: [] as WeekProgression[] };

  return {
    program,
    days: days ?? [],
    groups: groups ?? [],
    exercises: exercises ?? [],
    progressions: progressions ?? [],
    weeks: instance?.duration_weeks ?? 8,
  };
}

export async function assignProgram(
  programId: string,
  clientId: string,
  weeks: number,
  startDate?: string,
): Promise<ProgramInstance> {
  if (!hasSupabaseConfig) {
    await delay();
    const instance: ProgramInstance = {
      id: uid('demo-instance'),
      program_id: programId,
      client_id: clientId,
      custom_name: null,
      duration_weeks: weeks,
      started_at: startDate ?? new Date().toISOString().slice(0, 10),
      ended_at: null,
      is_active: true,
      alert_sent_at: null,
      created_at: new Date().toISOString(),
    };
    db.programInstances.push(instance);

    // Mirror the template days and exercises into the new instance.
    for (const day of db.programDays.filter((d) => d.program_id === programId)) {
      const instanceDay: InstanceDay = {
        id: uid('demo-iday'),
        program_instance_id: instance.id,
        program_day_id: day.id,
        label_override: null,
        order_index: day.order_index,
      };
      db.instanceDays.push(instanceDay);

      for (const tpl of db.exerciseTemplates.filter((e) => e.program_day_id === day.id)) {
        db.exerciseInstances.push({
          id: uid('demo-einst'),
          instance_day_id: instanceDay.id,
          exercise_template_id: tpl.id,
          name_override: null,
          sets_override: null,
          reps_override: null,
          load_override: null,
          notes_override: null,
          order_index: tpl.order_index,
        });
      }
    }

    return instance;
  }

  const { data: instance, error } = await supabase
    .from('program_instances')
    .insert({
      program_id: programId,
      client_id: clientId,
      duration_weeks: weeks,
      ...(startDate ? { started_at: startDate } : {}),
    })
    .select()
    .single();
  if (error) throw error;

  const { data: days } = await supabase
    .from('program_days')
    .select('*')
    .eq('program_id', programId)
    .order('order_index');

  for (const day of days ?? []) {
    const { data: instanceDay, error: dayError } = await supabase
      .from('instance_days')
      .insert({
        program_instance_id: instance.id,
        program_day_id: day.id,
        order_index: day.order_index,
      })
      .select()
      .single();
    if (dayError) throw dayError;

    const { data: templates } = await supabase
      .from('exercise_templates')
      .select('*')
      .eq('program_day_id', day.id)
      .order('order_index');

    if ((templates ?? []).length > 0) {
      const { error: exError } = await supabase.from('exercise_instances').insert(
        (templates ?? []).map((tpl) => ({
          instance_day_id: instanceDay.id,
          exercise_template_id: tpl.id,
          order_index: tpl.order_index,
        })),
      );
      if (exError) throw exError;
    }
  }

  return instance;
}

export interface DashboardStats {
  activeClients: number;
  activePrograms: number;
  sessionsThisWeek: number;
  expiringSoon: number;
}

export async function getDashboardStats(): Promise<DashboardStats> {
  if (!hasSupabaseConfig) {
    await delay();
    return {
      activeClients: db.programInstances.filter((i) => i.is_active).length,
      activePrograms: db.programs.filter((p) => p.status === 'published').length,
      sessionsThisWeek: db.sessions.filter((s) => s.status !== 'completed').length,
      expiringSoon: 0,
    };
  }

  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const [instances, programs, sessions] = await Promise.all([
    supabase
      .from('program_instances')
      .select('id', { count: 'exact', head: true })
      .eq('is_active', true),
    supabase
      .from('programs')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'published'),
    supabase.from('sessions').select('id', { count: 'exact', head: true }).gte('date', since),
  ]);

  return {
    activeClients: instances.count ?? 0,
    activePrograms: programs.count ?? 0,
    sessionsThisWeek: sessions.count ?? 0,
    expiringSoon: 0,
  };
}

/**
 * Persists the editor draft. Days, superset groups, exercises and progressions
 * are replaced wholesale for the program: the draft is the source of truth and
 * partial diffing would not survive reordering.
 */
export async function saveProgramDraft(payload: DraftPayload, ownerId: string): Promise<string> {
  if (!hasSupabaseConfig) {
    await delay();
    const id = payload.program.id ?? uid('demo-program');

    const existing = db.programs.find((p) => p.id === id);
    if (existing) {
      existing.name = payload.program.name;
      existing.updated_at = new Date().toISOString();
    } else {
      db.programs.push({
        id,
        name: payload.program.name,
        description: null,
        status: 'draft',
        created_by: ownerId,
        assigned_clients_count: 0,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
    }

    const oldDays = db.programDays.filter((d) => d.program_id === id).map((d) => d.id);
    const oldExercises = db.exerciseTemplates
      .filter((e) => oldDays.includes(e.program_day_id))
      .map((e) => e.id);

    db.programDays = db.programDays.filter((d) => d.program_id !== id);
    db.supersetGroups = db.supersetGroups.filter((g) => !oldDays.includes(g.program_day_id));
    db.exerciseTemplates = db.exerciseTemplates.filter(
      (e) => !oldDays.includes(e.program_day_id),
    );
    db.weekProgressions = db.weekProgressions.filter(
      (p) => !oldExercises.includes(p.exercise_template_id),
    );

    db.programDays.push(...payload.days.map((d) => ({ ...d, program_id: id })));
    db.supersetGroups.push(...payload.groups);
    db.exerciseTemplates.push(...payload.exercises);
    db.weekProgressions.push(
      ...payload.progressions.map((p) => ({ ...p, id: uid('demo-prog') })),
    );

    return id;
  }

  let programId = payload.program.id;

  if (programId) {
    const { error } = await supabase
      .from('programs')
      .update({ name: payload.program.name, updated_at: new Date().toISOString() })
      .eq('id', programId);
    if (error) throw error;
  } else {
    const { data, error } = await supabase
      .from('programs')
      .insert({ name: payload.program.name, created_by: ownerId, status: 'draft' })
      .select()
      .single();
    if (error) throw error;
    programId = data.id;
  }

  // Deleting the days cascades to groups, exercises and progressions.
  const { error: wipeError } = await supabase
    .from('program_days')
    .delete()
    .eq('program_id', programId);
  if (wipeError) throw wipeError;

  if (payload.days.length > 0) {
    const { error } = await supabase
      .from('program_days')
      .insert(payload.days.map((d) => ({ ...d, program_id: programId })));
    if (error) throw error;
  }

  if (payload.groups.length > 0) {
    const { error } = await supabase.from('superset_groups').insert(payload.groups);
    if (error) throw error;
  }

  if (payload.exercises.length > 0) {
    const { error } = await supabase.from('exercise_templates').insert(payload.exercises);
    if (error) throw error;
  }

  if (payload.progressions.length > 0) {
    const { error } = await supabase.from('week_progressions').insert(payload.progressions);
    if (error) throw error;
  }

  return programId;
}
