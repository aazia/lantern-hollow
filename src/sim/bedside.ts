// Waking from near death: the bedside scene (survival.md §16.2). Who sits with you, when they feed you, and how weak
// you are after. Pure; the server keeps the visit (server/core/bedside.ts). Words are characters'
// (content/cast/<id>.json `bedside`, specs/near-death-words.md), [Azia to confirm].
import type { Judgement } from '../../shared/judge.ts';
import { WORLD } from '../../shared/world.ts';

export const BEDSIDE = {
  /** The meal they bring: safe, no risk, enough to lift hunger above the hungry band (which clears near death). */
  food: 'coil-squash',
  /** Player turns before they feed you; a warm turn counts 1.5. [DEFAULT] */
  turnsNeeded: 3,
  warmCounts: 1.5,
  /** A rude or low-effort turn: two more turns, never past the cap (never trapped, PM). */
  coldExtra: 2,
  maxTurns: 6,
  /** How far from the bed they sit, metres. */
  sitM: 1.4,
  /** Weak after: this long, recovering gradually (§16.2: "e.g. 10 real minutes"). [DEFAULT] */
  weakMs: 10 * 60_000,
  /** The client's speed share at the start (walking only, no running or jumping). */
  weakSpeed: 0.5,
  /** The server's move cap while weak, m/s: walking with jitter headroom, easing back to WORLD.maxSpeed. */
  weakMaxSpeed: 4,
  /**
   * Who is most caring, until every cast file has `caring` (characters' numbers, #229). [Azia to confirm]
   */
  caringFallback: { bernardo: 0.9, hank: 0.8, simone: 0.7, lune: 0.6, bagel: 0.4, augie: 0.3 } as Record<
    string,
    number
  >,
} as const;

/**
 * The scene note added to each turn during the visit (characters' draft in specs/near-death-words.md, [Azia to
 * confirm]). It never asks the NPC to push for reassurance (§16.10: the normal wellbeing path runs unchanged).
 */
export const BEDSIDE_SCENE =
  'Scene: this settler has been very ill in bed for days and has only just woken; you have been sitting with them. ' +
  "You'd like to see they're really back (clear-headed, where they've been, that they're all right), so ask about it " +
  'once, gently, and take whatever they say. Never press for reassurance, never ask them to promise anything, never ' +
  'lecture them about looking after themselves, no therapy-speak. If they tell you something real or dark about ' +
  "themselves, stay and listen as yourself; you don't need anything from them. When they're ready, you feed them.";

/** Placeholder lines until characters' bank lands (one per player message when the AI is down). */
export const BEDSIDE_PLACEHOLDER = {
  lines: [
    '[placeholder] There you are. We thought we had lost you.',
    "[placeholder] You've been burning up for days. Don't sit up too fast.",
    '[placeholder] Here. Eat something.',
  ],
  leave: "[placeholder] I'll leave this by your bed.",
} as const;

export interface Candidate {
  id: string;
  /** Their friendship with this settler (0–100; 0 if none). */
  bond: number;
  /** Not talking with someone else right now. */
  free: boolean;
  caring?: number;
}

const caringOf = (c: Candidate): number => c.caring ?? BEDSIDE.caringFallback[c.id] ?? 0;

/** Whoever likes you most among those free; if nobody does, the most caring. Null if everyone is busy. */
export function chooseVisitor(cands: readonly Candidate[]): string | null {
  const free = cands.filter((c) => c.free);
  if (free.length === 0) return null;
  const byBond = [...free].sort(
    (a, b) => b.bond - a.bond || caringOf(b) - caringOf(a) || a.id.localeCompare(b.id),
  );
  if ((byBond[0]?.bond ?? 0) > 0) return byBond[0]?.id ?? null;
  const byCare = [...free].sort((a, b) => caringOf(b) - caringOf(a) || a.id.localeCompare(b.id));
  return byCare[0]?.id ?? null;
}

export interface Visit {
  /** Weighted player turns so far. */
  turns: number;
  /** Turns needed before they feed you. */
  need: number;
  /** Player messages so far (caps the scene: never trapped). */
  said: number;
}

export const newVisit = (): Visit => ({ turns: 0, need: BEDSIDE.turnsNeeded, said: 0 });

/** One player turn, with the judge's view if there was one. `feed` once they're ready (or the cap is reached). */
export function afterTurn(v: Visit, j: Judgement | null): { visit: Visit; feed: boolean } {
  const cold = !!j && j.flags.some((f) => f === 'rude' || f === 'low_effort');
  const warm = !!j && !cold && (j.scores.warmth >= 2 || j.scores.recognition >= 2);
  const said = v.said + 1;
  const need = cold ? Math.min(BEDSIDE.maxTurns, v.need + BEDSIDE.coldExtra) : v.need;
  const turns = v.turns + (warm ? BEDSIDE.warmCounts : 1);
  const visit = { turns, need, said };
  return { visit, feed: turns >= need || said >= BEDSIDE.maxTurns };
}

/** 0 (just fed, weakest) … 1 (recovered). */
export function recovery(weakSince: number | null, now: number): number {
  if (weakSince === null) return 1;
  return Math.min(1, Math.max(0, (now - weakSince) / BEDSIDE.weakMs));
}

/** The server's move cap now, m/s. */
export function weakMaxSpeed(weakSince: number | null, now: number): number {
  const r = recovery(weakSince, now);
  return r >= 1 ? WORLD.maxSpeed : BEDSIDE.weakMaxSpeed + (WORLD.maxSpeed - BEDSIDE.weakMaxSpeed) * r;
}

/** Where the visitor sits: beside the bed, a little toward the clearer side (the server snaps it to open ground). */
export function sitSpot(bed: { x: number; z: number; rotY?: number }): { x: number; z: number } {
  const a = (bed.rotY ?? 0) + Math.PI / 2;
  return { x: bed.x + Math.sin(a) * BEDSIDE.sitM, z: bed.z + Math.cos(a) * BEDSIDE.sitM };
}
