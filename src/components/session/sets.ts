/**
 * Pure helpers shared by the "Sessione" summary and the active "Allenamento"
 * screen. Everything here derives from `ExerciseWithDetail` — the target
 * (programme + weekly progression) and the set logs already written.
 */
import type { ExerciseBlock, ExerciseWithDetail } from '../../lib/api';
import type { SetLog } from '../../types/database';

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

export function logOf(item: ExerciseWithDetail, setNumber: number): SetLog | undefined {
  return item.logs.find((l) => l.set_number === setNumber);
}

export function isSetDone(item: ExerciseWithDetail, setNumber: number): boolean {
  return logOf(item, setNumber)?.completed ?? false;
}

/** The values to show as the exercise summary: last logged set, else target. */
export function summaryOf(item: ExerciseWithDetail): {
  reps: number | null;
  weight: number | null;
} {
  const last = [...item.logs].reverse().find((l) => l.completed);
  return {
    reps: last?.reps ?? parseReps(item.target.reps),
    weight: last?.weight ?? item.target.weight,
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

/** A trainer note lives on the assignment row first, then on the catalogue. */
export function noteOf(item: ExerciseWithDetail): string | null {
  return item.notes?.trim() || item.exercise.notes?.trim() || null;
}

/* ------------------------------------------------------- workout drafts --- */

/** The in-flight value of one set row, before/after it is persisted. */
export interface SetDraft {
  reps: string;
  weight: string;
  completed: boolean;
}

export type DraftMap = Record<string, SetDraft>;

export const draftKey = (programExerciseId: string, setNumber: number): string =>
  `${programExerciseId}:${setNumber}`;

/** Seeds one draft per set from the logs, prefilling the first open set. */
export function seedDrafts(blocks: ExerciseBlock[]): DraftMap {
  const drafts: DraftMap = {};

  for (const block of blocks) {
    for (const item of block.items) {
      for (let setNumber = 1; setNumber <= setCountOf(item); setNumber += 1) {
        const log = logOf(item, setNumber);
        drafts[draftKey(item.id, setNumber)] = {
          reps: log?.reps != null ? formatNumber(log.reps) : '',
          weight: log?.weight != null ? formatNumber(log.weight) : '',
          completed: log?.completed ?? false,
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

/** Writes the prescribed reps/weight into an empty draft row. */
export function prefillFromTarget(
  drafts: DraftMap,
  item: ExerciseWithDetail,
  setNumber: number,
): void {
  const key = draftKey(item.id, setNumber);
  const draft = drafts[key];
  if (!draft || draft.completed) return;

  const reps = parseReps(item.target.reps);
  drafts[key] = {
    ...draft,
    reps: draft.reps || (reps != null ? String(reps) : ''),
    weight: draft.weight || (item.target.weight != null ? formatNumber(item.target.weight) : ''),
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
