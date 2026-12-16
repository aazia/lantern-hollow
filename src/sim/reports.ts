// Reports to the wishing well (specs/trials.md §1–2): who may report whom, how often, and what a report keeps.
// Pure; the server stores and looks things up.
import { mayStateIntent } from './wellbeing.ts';

export const REPORTS = {
  reasonMax: 500,
  /** Only about someone you shared a place with this recently (trials §2). */
  togetherWithinMs: 7 * 86_400_000,
  /** "Shared a place": online and within this far at some tick. [DEFAULT, PM] */
  togetherRadiusM: 20,
  /** Record a pair at most this often. */
  togetherEveryMs: 60_000,
  perReporterPerWeek: 3,
  /** Public chat kept for report snapshots, then purged. [DEFAULT, Azia to confirm] */
  chatKeepMs: 7 * 86_400_000,
  /** The snapshot: public chat either could hear in the last 30 minutes. */
  snapshotMs: 30 * 60_000,
  /** How far a `say` carries, for "could hear" (both directions). */
  hearM: 25,
  /** A reporter found reporting in bad faith can't report for this long (trials §8). */
  badFaithPauseMs: 30 * 86_400_000,
} as const;

export interface ReportCheck {
  reporter: string;
  reported: string;
  reason: string;
  now: number;
  /** When they last shared a place, if ever. */
  lastTogether: number | null;
  /** The reporter's reports in the last 7 days. */
  recent: number;
  /** An open report by this reporter about this player exists. */
  openAboutThem: boolean;
  /** The reporter's reporting is paused until then (bad faith), if it is. */
  pausedUntil: number | null;
  reportedExists: boolean;
}

/** Why this report can't go in, in plain words for the reporter; null if it can. */
export function reportProblem(c: ReportCheck): string | null {
  if (c.reporter === c.reported) return "you can't report yourself";
  if (!c.reportedExists) return 'nobody by that name';
  if (!c.reason.trim()) return 'say what happened';
  if (c.reason.length > REPORTS.reasonMax) return 'that is too long for the well';
  if (c.pausedUntil !== null && c.pausedUntil > c.now) return 'the well is not taking your notes for now';
  if (c.lastTogether === null || c.now - c.lastTogether > REPORTS.togetherWithinMs)
    return "you haven't been near them lately";
  if (c.openAboutThem) return 'your last note about them is still in the well';
  if (c.recent >= REPORTS.perReporterPerWeek) return "you've sent enough notes this week";
  return null;
}

export interface ChatLine {
  at: number;
  playerId: string;
  name: string;
  x: number;
  z: number;
  text: string;
}

/** Chat either of them could hear, from lines said near where they were. */
export function heardBy(lines: readonly ChatLine[], where: readonly { x: number; z: number }[]): ChatLine[] {
  return lines.filter((l) => where.some((w) => Math.hypot(w.x - l.x, w.z - l.z) <= REPORTS.hearM));
}

export const HIDDEN = '[hidden: wellbeing]';

/** Wider than the stated-intent check: anything about wanting to die or self-harm stays out of a report, stated
 *  plan or not (§16.10 is never a report or a trial). */
const DARK =
  /\b(kill(ing)? (my ?self|me)|suicid\w*|self[- ]harm\w*|hurt(ing)? myself|want(ed)? to die|wish (i|i'd) (was|were|had) (dead|never been born)|end(ing)? (it all|my life)|not (want|wanting) to (be alive|live))\b/i;
const touchesWellbeing = (text: string): boolean => mayStateIntent(text) || DARK.test(text);

/**
 * What Azia sees: anything that might be about someone's wellbeing is hidden (§16.10 is never a report or a trial).
 * A line is hidden when it sounds like wanting to die or self-harm (stated plan or not), or its speaker had a
 * wellbeing alert in the window.
 */
export function hideWellbeing<T extends { text: string; playerId?: string }>(
  items: readonly T[],
  alerted: ReadonlySet<string>,
): { items: T[]; hid: boolean } {
  let hid = false;
  const out = items.map((i) => {
    if (touchesWellbeing(i.text) || (i.playerId !== undefined && alerted.has(i.playerId))) {
      hid = true;
      return { ...i, text: HIDDEN };
    }
    return i;
  });
  return { items: out, hid };
}
