// Skill progression in code, no AI (living-npcs.md §14.5e): XP from practice, a level 0–100 on a curve that gets
// steeper (diminishing gains), slow decay without practice down to a floor of half the peak (§14.5c). Players and
// NPCs use the same meters.
import { SURVIVAL } from '../config.ts';

const S = SURVIVAL.skills;
const DAY = 86_400_000;

export const SKILL_IDS = ['scavenging', 'gardening', 'hunting'] as const;
export type SkillId = (typeof SKILL_IDS)[number];

export interface Skill {
  xp: number;
  /** Highest level reached: the decay floor is a fraction of it. */
  peak: number;
  /** Last practice (ms). */
  last: number;
}
export type Skills = Partial<Record<SkillId, Skill>>;

/** XP needed to reach a level. */
export const xpFor = (level: number): number => S.xpBase * Math.max(0, level) ** S.xpExp;

/** Level from XP alone (no decay). */
export const levelFromXp = (xp: number): number =>
  Math.min(S.maxLevel, Math.floor((Math.max(0, xp) / S.xpBase) ** (1 / S.xpExp) + 1e-9));

/** A skill's level now, after any decay. Unknown skills are level 0. */
export function level(skill: Skill | undefined, now: number): number {
  if (!skill) return 0;
  const base = levelFromXp(skill.xp);
  const idleDays = (now - skill.last) / DAY - S.decayAfterDays;
  if (idleDays <= 0) return base;
  const floor = Math.floor(skill.peak * S.decayFloor);
  return Math.max(Math.min(base, floor), Math.floor(base - idleDays * S.decayPerDay));
}

/**
 * Coming back to life (survival.md §16.6): each skill loses `share` of its level now (−20% by default). XP drops to the
 * new level; the peak is kept (they once knew it), so the decay floor doesn't fall with it.
 */
export function loseSkills(skills: Skills, now: number, share: number = S.returnLoss): Skills {
  const out: Skills = {};
  for (const id of Object.keys(skills) as SkillId[]) {
    const sk = skills[id];
    if (!sk) continue;
    const lv = Math.floor(level(sk, now) * (1 - Math.min(1, Math.max(0, share))));
    out[id] = { ...sk, xp: xpFor(lv), last: now };
  }
  return out;
}

/**
 * Practising: decay so far sticks (XP drops to the decayed level), then the XP is added. Returns the new skill, its
 * level, and whether it went up a level.
 */
export function practise(
  skill: Skill | undefined,
  xp: number,
  now: number,
): { skill: Skill; level: number; levelUp: boolean } {
  const before = level(skill, now);
  const base = skill && before < levelFromXp(skill.xp) ? xpFor(before) : (skill?.xp ?? 0);
  const total = base + Math.max(0, xp);
  const after = levelFromXp(total);
  return {
    skill: { xp: total, peak: Math.max(skill?.peak ?? 0, after), last: now },
    level: after,
    levelUp: after > before,
  };
}

/** Adds XP to one skill in a skills record (returns a new record). */
export function gain(
  skills: Skills,
  id: SkillId,
  xp: number,
  now: number,
): { skills: Skills; level: number; levelUp: boolean } {
  const r = practise(skills[id], xp, now);
  return { skills: { ...skills, [id]: r.skill }, level: r.level, levelUp: r.levelUp };
}
