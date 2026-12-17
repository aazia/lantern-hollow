// The NPCs who come after launch (docs/design/drafts/arrivals.md; ARRIVALS in config): when each is due, the scene
// they arrive with, and the frog's answers as the town grows. Pure; the server runs it (server/core/arrivals.ts).
import type { ArrivalFile } from '../../shared/cast.ts';
import { atNewYork, hollowTime, localHour } from './clock.ts';
import { ARRIVALS } from './config.ts';

const DAY = 86_400_000;
const HOUR = 3_600_000;

/** The first arrival evening: the opening day's `hour`, or the next day's when the town opened after it. */
export function firstEvening(openedAt: number): number {
  const today = atNewYork(openedAt, ARRIVALS.hour);
  return openedAt < today ? today : atNewYork(openedAt + DAY, ARRIVALS.hour);
}

/** When the `i`th in the order is due: `i` evenings after the first. */
export function scheduledAt(openedAt: number, i: number): number {
  const first = firstEvening(openedAt);
  return i === 0 ? first : atNewYork(first + i * DAY + HOUR, ARRIVALS.hour);
}

/**
 * Who arrives now, if anyone: the next in the order, once its evening has come, inside tonight's window, and never on
 * the same evening as the one before it. `arrived` is id → when (the town's meta); `openedAt` null: nobody yet.
 */
export function arrivalDue(
  openedAt: number | null,
  arrived: ReadonlyMap<string, number>,
  now: number,
  order: readonly string[] = ARRIVALS.order,
): string | null {
  if (openedAt === null) return null;
  const i = order.findIndex((id) => !arrived.has(id));
  if (i < 0) return null;
  if (now < scheduledAt(openedAt, i)) return null;
  const h = localHour(now);
  if (h < ARRIVALS.hour || h >= ARRIVALS.lastHour) return null;
  const before = i > 0 ? arrived.get(order[i - 1] as string) : undefined;
  if (before !== undefined && hollowTime(before).dayKey === hollowTime(now).dayKey) return null;
  return order[i] as string;
}

export interface SceneLine {
  npcId: string;
  toNpcId: string;
  text: string;
}

/**
 * The scene, in order: the newcomer's lines at the fire, then each resident there reacts, then each welcomes them.
 * Only residents already in town speak, in the order given (lines for anyone else are left out).
 */
export function sceneLines(f: ArrivalFile, present: readonly string[]): SceneLine[] {
  const first = present[0] ?? f.id;
  const out: SceneLine[] = f.atFire.map((text) => ({ npcId: f.id, toNpcId: first, text }));
  for (const id of present)
    for (const text of f.reactions[id] ?? []) out.push({ npcId: id, toNpcId: f.id, text });
  for (const id of present) {
    const text = f.welcomes[id];
    if (text) out.push({ npcId: id, toNpcId: f.id, text });
  }
  return out;
}

/**
 * Whether a newcomer greets this settler with its own pre-written first words (ARRIVALS.firstWordsDays): it arrived
 * less than that long ago, and the two have never spoken (neither has the settler talked to it, nor has it opened
 * with them). Founders (no arrival time) never do.
 */
export function firstWordsDue(
  arrivedAt: number | undefined,
  now: number,
  contact: { talk: number; opener: number },
  days: number = ARRIVALS.firstWordsDays,
): boolean {
  if (arrivedAt === undefined || now < arrivedAt) return false;
  if (now - arrivedAt >= days * 86_400_000) return false;
  return contact.talk === 0 && contact.opener === 0;
}

/** Where the newcomer stands for its arrival scene: just beside its stage (the fire, or Bernardo's stand). */
export function arrivalSeat(stage: { x: number; z: number }): { x: number; z: number } {
  return { x: stage.x + 1.2, z: stage.z };
}

/** The newcomer's first words to a settler, {name} filled in one pass (a name is never read as a pattern). */
export function fillFirstWords(line: string, name: string): string {
  return line.replace(/\{name\}/g, () => name);
}

export interface FrogEntry {
  id: string;
  /** Shown only once this NPC has arrived. */
  after?: string;
  answer: string;
}

/**
 * The frog's help as the town is now: entries waiting on an NPC who hasn't come are left out, and the "people" answer
 * is the one from the last arrival in the order (characters' frog.people), else the file's own.
 */
export function frogEntries<T extends FrogEntry>(
  entries: readonly T[],
  arrived: ReadonlySet<string>,
  files: readonly ArrivalFile[],
  order: readonly string[] = ARRIVALS.order,
): T[] {
  const latest = [...order].reverse().find((id) => arrived.has(id));
  const people = files.find((f) => f.id === latest)?.frog?.people;
  return entries
    .filter((e) => e.after === undefined || arrived.has(e.after) || !order.includes(e.after))
    .map((e) => (e.id === 'people' && people ? { ...e, answer: people } : e));
}
