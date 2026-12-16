// Content levels (Azia, 2026-12-16): adults and young players (13–17) share one hollow; young players never get drug or
// sex content, from NPCs, the Forum, overheard talk, news or other players. Pure rules; the server stores the level
// (server/core/levels.ts). Fail safe: anything unknown is young.
export type ContentLevel = 'adult' | 'young';
export type AgeBand = '13-17' | '18+';

/** The youngest age that may sign up (US COPPA: under 13 needs parental consent, so no account and nothing stored). */
export const MIN_AGE = 13;
export const ADULT_AGE = 18;

/** The band for a stated age, or null if they're too young to sign up (store nothing). */
export function ageBand(age: number): AgeBand | null {
  if (!Number.isInteger(age) || age < MIN_AGE || age > 130) return null;
  return age >= ADULT_AGE ? '18+' : '13-17';
}

/**
 * A player's level (Azia): from the age they gave at sign-up only. Adult only with an '18+' band and no override from
 * Azia; her override can only make someone stricter. No age stated, or anything unknown: young.
 */
export function levelOf(
  row: { content_level: string | null; age_band: string | null } | undefined,
): ContentLevel {
  return row?.age_band === '18+' && row.content_level !== 'young' ? 'adult' : 'young';
}

export const isLevel = (s: unknown): s is ContentLevel => s === 'adult' || s === 'young';
