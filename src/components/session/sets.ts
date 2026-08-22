/**
 * Pure helpers shared by the "Sessione" summary and the active "Allenamento"
 * screen. Everything here derives from `ExerciseWithDetail` — the target
 * (programme + weekly progression) and the reps already logged.
 *
 * The database keeps ONE row per exercise, not per set (`session_exercises`),
 * so the per-set reps are encoded as a comma-separated list in `reps_actual`
 * and the load is a single per-exercise value. `parseSetReps` / `formatSetReps`
 * are the only places that know about that encoding.
 */
import type { ExerciseBlock, ExerciseWithDetail } from '../../lib/api';
import { parseLoad } from '../../types/database';

/* ----------------------------------------------------------- encoding --- */

/**
 * `"8,8,7"` → `[8, 8, 7, null, null]` for a 5-set exercise.
 * A blank entry means the set has not been logged yet.
 */
export function parseSetReps(encoded: string | null, totalSets: number): (number | null)[] {
  const parts = (encoded ?? '').split(',');
  const list: (number | null)[] = [];

  for (let index = 0; index < Math.max(totalSets, 0); index += 1) {
    const raw = parts[index]?.trim();
    const value = raw ? Number(raw.replace(',', '.')) : NaN;
    list.push(Number.isFinite(value) ? value : null);
  }

  return list;
}

/** Inverse of `parseSetReps`; trailing unlogged sets are kept as empty slots. */
export function formatSetReps(list: (number | null)[]): string {
  return list.map((value) => (value === null ? '' : String(value))).join(',');
}

/* -------------------------------------------------------------- reading --- */

/** `"8"` → 8, `"8-10"` → 8, `"10 per lato"` → 10. Null when nothing numeric. */
export function parseReps(reps: string | null | undefined): number | null {
  if (!reps) return null;
  const match = reps.match(/\d+(?:[.,]\d+)?/);
  return match ? Number(match[0].replace(',', '.')) : null;
}

/** How many set rows an exercise shows. Always at least one. */
export function setCountOf(item: ExerciseWithDetail): number {
  return Math.max(1, item.target.sets || 0);
}

/** Rounds in a block — a superset is confirmed one whole round at a time. */
export function roundCountOf(block: ExerciseBlock): number {
  return block.items.reduce((max, item) => Math.max(max, setCountOf(item)), 1);
}

/** `setNumber` is 1-based, matching the pills in the design. */
export function repsOf(item: ExerciseWithDetail, setNumber: number): number | null {
  return item.loggedReps[setNumber - 1] ?? null;
}

export function isSetDone(item: ExerciseWithDetail, setNumber: number): boolean {
  return repsOf(item, setNumber) !== null;
}

/** How many sets of this exercise have been logged. */
export function doneCountOf(item: ExerciseWithDetail): number {
  return item.loggedReps.filter((value) => value !== null).length;
}

/** The values to show as the exercise summary: last logged set, else target. */
export function summaryOf(item: ExerciseWithDetail): {
  reps: number | null;
  load: number | null;
} {
  const logged = [...item.loggedReps].reverse().find((value) => value !== null) ?? null;
  return {
    reps: logged ?? parseReps(item.target.reps),
    load: parseLoad(item.loggedLoad) ?? parseLoad(item.target.load),
  };
}

/** Trailing zeros hurt on a 64px input: 122.5 stays, 120.0 becomes 120. */
export function formatNumber(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return String(Math.round(value * 100) / 100);
}

/** Parses a user-typed value; accepts the Italian decimal comma. */
export function toNumber(raw: string): number | null {
  const trimmed = raw.trim().replace(',', '.');
  if (!trimmed) return null;
  const value = Number(trimmed);
  return Number.isFinite(value) ? value : null;
}

/** Sequential 1-based numbering of every exercise inside a day. */
export function numberBlocks(blocks: ExerciseBlock[]): Map<string, number> {
  const numbers = new Map<string, number>();
  let counter = 0;
  for (const block of blocks) {
    for (const item of block.items) {
      counter += 1;
      numbers.set(item.id, counter);
    }
  }
  return numbers;
}

/** The trainer note attached to this exercise, instance override included. */
export function noteOf(item: ExerciseWithDetail): string | null {
  return item.notes?.trim() || null;
}

/* ------------------------------------------------------- workout drafts --- */

/** The in-flight value of one set row, before/after it is persisted. */
export interface SetDraft {
  reps: string;
  load: string;
  completed: boolean;
}

export type DraftMap = Record<string, SetDraft>;

export const draftKey = (exerciseInstanceId: string, setNumber: number): string =>
  `${exerciseInstanceId}:${setNumber}`;

/** Seeds one draft per set from the logged reps, prefilling the first open set. */
export function seedDrafts(blocks: ExerciseBlock[]): DraftMap {
  const drafts: DraftMap = {};

  for (const block of blocks) {
    for (const item of block.items) {
      // The load is stored per exercise, so every set row starts from it.
      const load = item.loggedLoad ?? item.target.load;

      for (let setNumber = 1; setNumber <= setCountOf(item); setNumber += 1) {
        const reps = repsOf(item, setNumber);
        drafts[draftKey(item.id, setNumber)] = {
          reps: reps != null ? formatNumber(reps) : '',
          load: load != null ? formatNumber(parseLoad(load)) : '',
          completed: reps !== null,
        };
      }
    }
  }

  // The row the client is about to perform opens with the prescribed values,
  // so a set that goes exactly to plan is a single tap.
  for (const block of blocks) {
    const round = firstOpenRound(block, drafts);
    if (round === null) continue;
    for (const item of block.items) {
      if (round > setCountOf(item)) continue;
      prefillFromTarget(drafts, item, round);
    }
  }

  return drafts;
}

/** Writes the prescribed reps/load into an empty draft row. */
export function prefillFromTarget(
  drafts: DraftMap,
  item: ExerciseWithDetail,
  setNumber: number,
): void {
  const key = draftKey(item.id, setNumber);
  const draft = drafts[key];
  if (!draft || draft.completed) return;

  const reps = parseReps(item.target.reps);
  const load = parseLoad(item.loggedLoad ?? item.target.load);

  drafts[key] = {
    ...draft,
    reps: draft.reps || (reps != null ? String(reps) : ''),
    load: draft.load || (load != null ? formatNumber(load) : ''),
  };
}

/** True when every exercise of the block has that round logged. */
export function isRoundDone(block: ExerciseBlock, round: number, drafts: DraftMap): boolean {
  return block.items.every((item) => {
    if (round > setCountOf(item)) return true;
    return drafts[draftKey(item.id, round)]?.completed ?? false;
  });
}

/** The lowest round that is not yet fully logged, or null when the block is done. */
export function firstOpenRound(block: ExerciseBlock, drafts: DraftMap): number | null {
  const rounds = roundCountOf(block);
  for (let round = 1; round <= rounds; round += 1) {
    if (!isRoundDone(block, round, drafts)) return round;
  }
  return null;
}

/** The floating "Concludi sessione" CTA appears only when this is true. */
export function allSetsLogged(blocks: ExerciseBlock[], drafts: DraftMap): boolean {
  if (blocks.length === 0) return false;
  return blocks.every((block) => firstOpenRound(block, drafts) === null);
}
