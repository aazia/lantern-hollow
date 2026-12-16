// Each NPC's relationship tells (content/cast/tells/<npc>.json, characters'), validated when the module loads so a
// bad file fails the build and the tests. Kept apart from the cast registry: an NPC may join before its tells exist,
// and then the prompt falls back to plain wording (src/sim/standing.ts).
import { TellsFile } from '../../shared/cast.ts';
import hank from '../../content/cast/tells/hank.json' with { type: 'json' };

const FILES: readonly unknown[] = [hank];

export const TELLS: ReadonlyMap<string, TellsFile> = new Map(
  FILES.map((f) => {
    const t = TellsFile.parse(f);
    return [t.npc, t] as const;
  }),
);
