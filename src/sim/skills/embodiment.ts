// Embodiment, the ghost's one skill (survival.md §16.6, living-npcs.md §14.5e): code-only, no AI. Each practice
// attempt (reaching for the shovel, the cup, the door) earns one attempt's worth; the steps are touch → nudge →
// hold → use → embodied, each beginning at a share of SURVIVAL.embodiment.attempts. It never decays: a ghost has
// at most 5 days before death is final. The server rate-limits attempts (attemptEveryS) so it takes real play.
import { SURVIVAL } from '../config.ts';

const EMBODIMENT = SURVIVAL.embodiment;

export const EMBODIMENT_STEPS = ['touch', 'nudge', 'hold', 'use', 'embodied'] as const;
export type EmbodimentStep = (typeof EMBODIMENT_STEPS)[number];

/** The step reached after `attempts` practice attempts. */
export function embodimentStep(attempts: number): EmbodimentStep {
  const done = Math.max(0, attempts) / EMBODIMENT.attempts;
  let step: EmbodimentStep = 'touch';
  for (const s of EMBODIMENT_STEPS) if (done >= EMBODIMENT.steps[s]) step = s;
  return step;
}

/** How far through embodiment (0..1), for a progress hint. */
export const embodimentProgress = (attempts: number): number =>
  Math.min(1, Math.max(0, attempts) / EMBODIMENT.attempts);

/**
 * One practice attempt at `now`. Attempts closer than attemptEveryS to the last one count for nothing (holding a key
 * down isn't practice). Returns the new count, its step, and whether this attempt reached a new step.
 */
export function practiseEmbodiment(
  e: { attempts: number; last: number },
  now: number,
): { attempts: number; last: number; step: EmbodimentStep; stepUp: boolean; counted: boolean } {
  const before = embodimentStep(e.attempts);
  const counted = now - e.last >= EMBODIMENT.attemptEveryS * 1000 || e.attempts === 0;
  const attempts = counted ? Math.min(EMBODIMENT.attempts, e.attempts + 1) : e.attempts;
  const step = embodimentStep(attempts);
  return { attempts, last: counted ? now : e.last, step, stepUp: step !== before, counted };
}
