// Ambient chatter (CLAUDE.md §0, content/cast/ambient/): the bank of pre-written exchanges per pair of founders,
// validated when the module loads, and the choice of one for a pair, a time of day and the players who would hear it
// (no exchange repeats to the same listener within `AMBIENT.noRepeatDays`). Pure and seeded.
import { AmbientFile, type AmbientExchange, type AmbientWhen } from '../../shared/ambient.ts';
import { AMBIENT } from './config.ts';
import { pairKey } from './director.ts';
import type { Rng } from './rng.ts';
import augie_bagel from '../../content/cast/ambient/augie-bagel.json' with { type: 'json' };
import augie_bernardo from '../../content/cast/ambient/augie-bernardo.json' with { type: 'json' };
import augie_hank from '../../content/cast/ambient/augie-hank.json' with { type: 'json' };
import augie_lune from '../../content/cast/ambient/augie-lune.json' with { type: 'json' };
import augie_simone from '../../content/cast/ambient/augie-simone.json' with { type: 'json' };
import bagel_bernardo from '../../content/cast/ambient/bagel-bernardo.json' with { type: 'json' };
import bagel_hank from '../../content/cast/ambient/bagel-hank.json' with { type: 'json' };
import bagel_lune from '../../content/cast/ambient/bagel-lune.json' with { type: 'json' };
import bagel_simone from '../../content/cast/ambient/bagel-simone.json' with { type: 'json' };
import bernardo_hank from '../../content/cast/ambient/bernardo-hank.json' with { type: 'json' };
import bernardo_lune from '../../content/cast/ambient/bernardo-lune.json' with { type: 'json' };
import bernardo_simone from '../../content/cast/ambient/bernardo-simone.json' with { type: 'json' };
import hank_lune from '../../content/cast/ambient/hank-lune.json' with { type: 'json' };
import hank_simone from '../../content/cast/ambient/hank-simone.json' with { type: 'json' };
import lune_simone from '../../content/cast/ambient/lune-simone.json' with { type: 'json' };

/** Every pair's bank, by `pairKey`. Add a file's import above when characters adds a pair. */
export const AMBIENT_BANK: ReadonlyMap<string, readonly AmbientExchange[]> = loadAmbient([
  augie_bagel,
  augie_bernardo,
  augie_hank,
  augie_lune,
  augie_simone,
  bagel_bernardo,
  bagel_hank,
  bagel_lune,
  bagel_simone,
  bernardo_hank,
  bernardo_lune,
  bernardo_simone,
  hank_lune,
  hank_simone,
  lune_simone,
]);

export function loadAmbient(files: readonly unknown[]): Map<string, AmbientExchange[]> {
  const bank = new Map<string, AmbientExchange[]>();
  for (const raw of files) {
    const f = AmbientFile.parse(raw);
    const key = pairKey(f.pair[0], f.pair[1]);
    if (bank.has(key)) throw new Error(`ambient: pair ${key} listed twice`);
    bank.set(key, f.exchanges);
  }
  return bank;
}

/** The time of day an exchange is written for, by New York hour: day until 17:30, evening until 23:00, then night. */
export function ambientWhen(hour: number): Exclude<AmbientWhen, 'any'> {
  if (hour >= 5.5 && hour < 17.5) return 'day';
  if (hour >= 17.5 && hour < 23) return 'evening';
  return 'night';
}

/**
 * One exchange for this pair now. `heard` maps exchange id → when any of the listeners last heard it; one heard
 * within the no-repeat window is skipped. Null if the pair has no bank or nothing fresh fits.
 */
export function pickAmbient(
  a: string,
  b: string,
  hour: number,
  heard: ReadonlyMap<string, number>,
  now: number,
  rng: Rng,
  bank: ReadonlyMap<string, readonly AmbientExchange[]> = AMBIENT_BANK,
): AmbientExchange | null {
  const when = ambientWhen(hour);
  const window = AMBIENT.noRepeatDays * 86_400_000;
  const fits = (bank.get(pairKey(a, b)) ?? []).filter(
    (e) => (e.when === 'any' || e.when === when) && now - (heard.get(e.id) ?? -Infinity) >= window,
  );
  return fits.length ? (fits[rng.int(fits.length)] ?? null) : null;
}
