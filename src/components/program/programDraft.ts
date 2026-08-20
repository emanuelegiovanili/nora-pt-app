/**
 * Editable in-memory model behind the admin program editor.
 *
 * The draft mirrors the database shape closely enough that persisting it is a
 * mechanical mapping (see `toDraftPayload`), while staying convenient for the
 * UI: exercises live in a flat, visually-ordered list per day and a superset is
 * nothing more than a shared `supersetGroup` key on contiguous exercises.
 */
import type { ProgramDetail } from '../../lib/api';
import type { Exercise } from '../../types/database';

/* -------------------------------------------------------------- draft types --- */

/** One `progressions` row: a per-week override of the exercise defaults. */
export interface DraftWeek {
  sets: number | null;
  reps: string | null;
  loadPercent: number | null;
}

export type WeekField = 'sets' | 'reps' | 'loadPercent';

export interface DraftExercise {
  /** `program_exercises.id`, or a client-side id for rows not yet persisted. */
  id: string;
  exerciseId: string;
  name: string;
  /** Exercises sharing this key form one superset; `null` means standalone. */
  supersetGroup: string | null;
  sets: number;
  reps: string;
  loadPercent: number;
  notes: string | null;
  /** Per-week overrides keyed by 1-based week number. */
  weeks: Record<number, DraftWeek>;
}

export interface DraftDay {
  id: string;
  label: string;
  /** Visual order. Members of a superset are always contiguous. */
  exercises: DraftExercise[];
}

export interface ProgramDraft {
  /** `null` until the program has been persisted for the first time. */
  id: string | null;
  name: string;
  weeks: number;
  days: DraftDay[];
  /** Notes shared by every exercise of a superset, keyed by superset key. */
  supersetNotes: Record<string, string>;
}

export interface EditorState {
  draft: ProgramDraft;
  selectedDayId: string;
  /** Bumped by every mutating action — drives the debounced autosave. */
  revision: number;
}

/** A day's list rendered as top-level, drag-sortable blocks. */
export type DraftBlock =
  | { kind: 'exercise'; key: string; dragId: string; exercise: DraftExercise }
  | { kind: 'superset'; key: string; dragId: string; group: string; items: DraftExercise[] };

export const MIN_WEEKS = 1;
export const MAX_WEEKS = 52;
export const DEFAULT_WEEKS = 8;

/* ------------------------------------------------------------------ helpers --- */

const uid = (prefix: string) =>
  `${prefix}-${typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2)}`;

/** "Giorno A", "Giorno B", … then "Giorno 27" once the alphabet runs out. */
export function nextDayLabel(count: number): string {
  return count < 26 ? `Giorno ${String.fromCharCode(65 + count)}` : `Giorno ${count + 1}`;
}

/** Keeps superset members contiguous, anchored at the group's first member. */
function normalizeOrder(list: DraftExercise[]): DraftExercise[] {
  const out: DraftExercise[] = [];
  const emitted = new Set<string>();

  for (const item of list) {
    if (!item.supersetGroup) {
      out.push(item);
      continue;
    }
    if (emitted.has(item.supersetGroup)) continue;
    emitted.add(item.supersetGroup);
    out.push(...list.filter((e) => e.supersetGroup === item.supersetGroup));
  }

  return out;
}

/** Groups the flat day list into the blocks the editor renders. */
export function toBlocks(exercises: DraftExercise[]): DraftBlock[] {
  const blocks: DraftBlock[] = [];
  const seen = new Set<string>();

  for (const exercise of exercises) {
    const group = exercise.supersetGroup;
    if (!group) {
      blocks.push({
        kind: 'exercise',
        key: exercise.id,
        dragId: `block:ex:${exercise.id}`,
        exercise,
      });
      continue;
    }
    if (seen.has(group)) continue;
    seen.add(group);
    blocks.push({
      kind: 'superset',
      key: group,
      dragId: `block:ss:${group}`,
      group,
      items: exercises.filter((e) => e.supersetGroup === group),
    });
  }

  return blocks;
}

export function memberDragId(exerciseId: string): string {
  return `member:${exerciseId}`;
}

export type DragRef =
  | { kind: 'block-exercise'; id: string }
  | { kind: 'block-superset'; group: string }
  | { kind: 'member'; id: string };

export function parseDragId(dragId: string): DragRef | null {
  if (dragId.startsWith('block:ex:')) return { kind: 'block-exercise', id: dragId.slice(9) };
  if (dragId.startsWith('block:ss:')) return { kind: 'block-superset', group: dragId.slice(9) };
  if (dragId.startsWith('member:')) return { kind: 'member', id: dragId.slice(7) };
  return null;
}

/**
 * Values shown in a week pill: the week's own progression row when it exists,
 * otherwise the exercise defaults it would inherit.
 */
export function weekValues(exercise: DraftExercise, week: number): DraftWeek {
  return (
    exercise.weeks[week] ?? {
      sets: exercise.sets,
      reps: exercise.reps,
      loadPercent: exercise.loadPercent,
    }
  );
}

function parseWeekField(field: WeekField, raw: string): string | number | null {
  if (field === 'reps') return raw;
  if (raw.trim() === '') return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : null;
}

function mapDay(
  draft: ProgramDraft,
  dayId: string,
  fn: (exercises: DraftExercise[]) => DraftExercise[],
): ProgramDraft {
  return {
    ...draft,
    days: draft.days.map((day) =>
      day.id === dayId ? { ...day, exercises: normalizeOrder(fn(day.exercises)) } : day,
    ),
  };
}

function mapExercise(
  draft: ProgramDraft,
  dayId: string,
  exerciseId: string,
  fn: (exercise: DraftExercise) => DraftExercise,
): ProgramDraft {
  return mapDay(draft, dayId, (exercises) =>
    exercises.map((exercise) => (exercise.id === exerciseId ? fn(exercise) : exercise)),
  );
}

/* --------------------------------------------------------------- move logic --- */

/**
 * Single entry point for every reorder: block↔block, member↔member (same or
 * across groups), member→standalone and standalone→group. The chunk being
 * dragged is a whole superset when the drag started on the group handle.
 */
function moveWithin(
  list: DraftExercise[],
  activeDragId: string,
  overDragId: string,
): DraftExercise[] {
  const active = parseDragId(activeDragId);
  const over = parseDragId(overDragId);
  if (!active || !over || activeDragId === overDragId) return list;

  const movingIds =
    active.kind === 'block-superset'
      ? list.filter((e) => e.supersetGroup === active.group).map((e) => e.id)
      : [active.id];
  if (movingIds.length === 0) return list;

  // A superset cannot be nested inside another superset.
  if (active.kind === 'block-superset' && over.kind === 'member') return list;

  const targetGroup =
    active.kind === 'block-superset'
      ? active.group
      : over.kind === 'member'
        ? (list.find((e) => e.id === over.id)?.supersetGroup ?? null)
        : null;

  const anchorId =
    over.kind === 'block-superset'
      ? (list.find((e) => e.supersetGroup === over.group)?.id ?? null)
      : over.id;
  if (!anchorId || movingIds.includes(anchorId)) return list;

  const oldIndex = list.findIndex((e) => e.id === movingIds[0]);
  const newIndex = list.findIndex((e) => e.id === anchorId);
  if (oldIndex === -1 || newIndex === -1) return list;

  const movingSet = new Set(movingIds);
  const moving = list
    .filter((e) => movingSet.has(e.id))
    .map((e) => (e.supersetGroup === targetGroup ? e : { ...e, supersetGroup: targetGroup }));
  const rest = list.filter((e) => !movingSet.has(e.id));

  const anchorIndex = rest.findIndex((e) => e.id === anchorId);
  const insertAt = oldIndex < newIndex ? anchorIndex + 1 : anchorIndex;

  return [...rest.slice(0, insertAt), ...moving, ...rest.slice(insertAt)];
}

/* -------------------------------------------------------------- hydration --- */

export function emptyDraft(name = 'Nuova programmazione'): ProgramDraft {
  return {
    id: null,
    name,
    weeks: DEFAULT_WEEKS,
    days: [{ id: uid('day'), label: nextDayLabel(0), exercises: [] }],
    supersetNotes: {},
  };
}

export function draftFromDetail(detail: ProgramDetail): ProgramDraft {
  const catalogue = new Map(detail.catalogue.map((e) => [e.id, e]));

  const weeksByExercise = new Map<string, Record<number, DraftWeek>>();
  for (const row of detail.progressions) {
    const bucket = weeksByExercise.get(row.program_exercise_id) ?? {};
    bucket[row.week_number] = {
      sets: row.sets,
      reps: row.reps,
      loadPercent: row.load_percent,
    };
    weeksByExercise.set(row.program_exercise_id, bucket);
  }

  const supersetNotes: Record<string, string> = {};
  for (const row of detail.exercises) {
    if (row.superset_group && row.notes && !supersetNotes[row.superset_group]) {
      supersetNotes[row.superset_group] = row.notes;
    }
  }

  const days: DraftDay[] = [...detail.days]
    .sort((a, b) => a.order_index - b.order_index)
    .map((day) => ({
      id: day.id,
      label: day.label,
      exercises: normalizeOrder(
        detail.exercises
          .filter((e) => e.program_day_id === day.id)
          .sort((a, b) => a.order_index - b.order_index || a.superset_order - b.superset_order)
          .map((e) => ({
            id: e.id,
            exerciseId: e.exercise_id,
            name: catalogue.get(e.exercise_id)?.name ?? 'Esercizio',
            supersetGroup: e.superset_group,
            sets: e.sets,
            reps: e.reps,
            loadPercent: e.load_percent,
            notes: e.superset_group ? null : e.notes,
            weeks: weeksByExercise.get(e.id) ?? {},
          })),
      ),
    }));

  return {
    id: detail.program.id,
    name: detail.program.name,
    weeks: detail.program.weeks || DEFAULT_WEEKS,
    days: days.length ? days : emptyDraft().days,
    supersetNotes,
  };
}

function draftExerciseFrom(source: Exercise, supersetGroup: string | null): DraftExercise {
  return {
    id: uid('pe'),
    exerciseId: source.id,
    name: source.name,
    supersetGroup,
    sets: 4,
    reps: '8',
    loadPercent: 0,
    notes: null,
    weeks: {},
  };
}

/* ------------------------------------------------------------------ reducer --- */

export type EditorAction =
  | { type: 'hydrate'; detail: ProgramDetail }
  | { type: 'set-name'; name: string }
  | { type: 'set-weeks'; weeks: number }
  | { type: 'select-day'; dayId: string }
  | { type: 'add-day' }
  | { type: 'remove-day'; dayId: string }
  | { type: 'move-day'; dayId: string; offset: number }
  | { type: 'add-exercises'; dayId: string; sources: Exercise[]; group: string | null }
  | { type: 'create-superset'; dayId: string; sources: Exercise[] }
  | { type: 'remove-exercise'; dayId: string; exerciseId: string }
  | { type: 'rename-exercise'; dayId: string; exerciseId: string; name: string }
  | { type: 'set-exercise-note'; dayId: string; exerciseId: string; note: string }
  | { type: 'set-superset-note'; group: string; note: string }
  | { type: 'ungroup'; dayId: string; group: string }
  | { type: 'move'; dayId: string; activeDragId: string; overDragId: string }
  | {
      type: 'set-week-value';
      dayId: string;
      exerciseId: string;
      week: number;
      field: WeekField;
      value: string;
    };

export function initEditorState(draft: ProgramDraft): EditorState {
  return { draft, selectedDayId: draft.days[0]?.id ?? '', revision: 0 };
}

/** Any action other than `hydrate`/`select-day` counts as a user edit. */
function bump(state: EditorState, draft: ProgramDraft): EditorState {
  const selectedDayId = draft.days.some((d) => d.id === state.selectedDayId)
    ? state.selectedDayId
    : (draft.days[0]?.id ?? '');
  return { draft, selectedDayId, revision: state.revision + 1 };
}

export function editorReducer(state: EditorState, action: EditorAction): EditorState {
  const { draft } = state;

  switch (action.type) {
    case 'hydrate': {
      const next = draftFromDetail(action.detail);
      return { draft: next, selectedDayId: next.days[0]?.id ?? '', revision: 0 };
    }

    case 'select-day':
      return { ...state, selectedDayId: action.dayId };

    case 'set-name':
      return bump(state, { ...draft, name: action.name });

    case 'set-weeks': {
      const weeks = Math.min(MAX_WEEKS, Math.max(MIN_WEEKS, Math.round(action.weeks)));
      return bump(state, { ...draft, weeks });
    }

    case 'add-day': {
      const day: DraftDay = {
        id: uid('day'),
        label: nextDayLabel(draft.days.length),
        exercises: [],
      };
      return {
        ...bump(state, { ...draft, days: [...draft.days, day] }),
        selectedDayId: day.id,
      };
    }

    case 'remove-day': {
      if (draft.days.length <= 1) return state;
      return bump(state, { ...draft, days: draft.days.filter((d) => d.id !== action.dayId) });
    }

    case 'move-day': {
      const from = draft.days.findIndex((d) => d.id === action.dayId);
      const to = from + action.offset;
      if (from === -1 || to < 0 || to >= draft.days.length) return state;
      const days = [...draft.days];
      const [moved] = days.splice(from, 1);
      days.splice(to, 0, moved);
      return bump(state, { ...draft, days });
    }

    case 'add-exercises': {
      if (action.sources.length === 0) return state;
      const added = action.sources.map((source) => draftExerciseFrom(source, action.group));
      return bump(
        state,
        mapDay(draft, action.dayId, (exercises) => [...exercises, ...added]),
      );
    }

    case 'create-superset': {
      if (action.sources.length === 0) return state;
      const group = uid('ss');
      const added = action.sources.map((source) => draftExerciseFrom(source, group));
      return bump(
        state,
        mapDay(draft, action.dayId, (exercises) => [...exercises, ...added]),
      );
    }

    case 'remove-exercise':
      return bump(
        state,
        mapDay(draft, action.dayId, (exercises) =>
          exercises.filter((e) => e.id !== action.exerciseId),
        ),
      );

    case 'rename-exercise':
      return bump(
        state,
        mapExercise(draft, action.dayId, action.exerciseId, (exercise) => ({
          ...exercise,
          name: action.name,
        })),
      );

    case 'set-exercise-note':
      return bump(
        state,
        mapExercise(draft, action.dayId, action.exerciseId, (exercise) => ({
          ...exercise,
          notes: action.note,
        })),
      );

    case 'set-superset-note':
      return bump(state, {
        ...draft,
        supersetNotes: { ...draft.supersetNotes, [action.group]: action.note },
      });

    case 'ungroup': {
      const next = mapDay(draft, action.dayId, (exercises) =>
        exercises.map((e) => (e.supersetGroup === action.group ? { ...e, supersetGroup: null } : e)),
      );
      const supersetNotes = { ...next.supersetNotes };
      delete supersetNotes[action.group];
      return bump(state, { ...next, supersetNotes });
    }

    case 'move':
      return bump(
        state,
        mapDay(draft, action.dayId, (exercises) =>
          moveWithin(exercises, action.activeDragId, action.overDragId),
        ),
      );

    case 'set-week-value': {
      const parsed = parseWeekField(action.field, action.value);
      return bump(
        state,
        mapExercise(draft, action.dayId, action.exerciseId, (exercise) => ({
          ...exercise,
          weeks: {
            ...exercise.weeks,
            [action.week]: { ...weekValues(exercise, action.week), [action.field]: parsed },
          },
        })),
      );
    }
  }
}

/* ------------------------------------------------------------ serialisation --- */

export interface DraftPayload {
  program: { id: string | null; name: string; weeks: number };
  days: { id: string; label: string; order_index: number }[];
  exercises: {
    id: string;
    program_day_id: string;
    exercise_id: string;
    order_index: number;
    superset_group: string | null;
    superset_order: number;
    sets: number;
    reps: string;
    load_percent: number;
    notes: string | null;
  }[];
  progressions: {
    program_exercise_id: string;
    week_number: number;
    sets: number | null;
    reps: string | null;
    load_percent: number | null;
  }[];
}

/** Flattens the draft back into the row shapes the database expects. */
export function toDraftPayload(draft: ProgramDraft): DraftPayload {
  const payload: DraftPayload = {
    program: { id: draft.id, name: draft.name.trim(), weeks: draft.weeks },
    days: [],
    exercises: [],
    progressions: [],
  };

  draft.days.forEach((day, dayIndex) => {
    payload.days.push({ id: day.id, label: day.label, order_index: dayIndex });

    const supersetCounters = new Map<string, number>();

    day.exercises.forEach((exercise, index) => {
      const group = exercise.supersetGroup;
      const supersetOrder = group ? (supersetCounters.get(group) ?? 0) : 0;
      if (group) supersetCounters.set(group, supersetOrder + 1);

      payload.exercises.push({
        id: exercise.id,
        program_day_id: day.id,
        exercise_id: exercise.exerciseId,
        order_index: index,
        superset_group: group,
        superset_order: supersetOrder,
        sets: exercise.sets,
        reps: exercise.reps,
        load_percent: exercise.loadPercent,
        notes: group ? (draft.supersetNotes[group] ?? null) : exercise.notes,
      });

      for (let week = 1; week <= draft.weeks; week += 1) {
        const values = weekValues(exercise, week);
        payload.progressions.push({
          program_exercise_id: exercise.id,
          week_number: week,
          sets: values.sets,
          reps: values.reps,
          load_percent: values.loadPercent,
        });
      }
    });
  });

  return payload;
}
