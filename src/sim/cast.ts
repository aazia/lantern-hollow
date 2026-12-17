// The NPC registry (npcs.md §5.1, P8): every core NPC in the town, from characters' cast and voice files
// (content/cast/<id>.json, <id>.voice.json), validated against shared/cast.ts when the module loads, so a bad file
// fails the build and the tests, never a live conversation. Pure; bundled into the Worker as JSON.
import { CastFile, VoiceFile } from '../../shared/cast.ts';
import augieCast from '../../content/cast/augie.json' with { type: 'json' };
import augieVoice from '../../content/cast/augie.voice.json' with { type: 'json' };
import bagelCast from '../../content/cast/bagel.json' with { type: 'json' };
import bagelVoice from '../../content/cast/bagel.voice.json' with { type: 'json' };
import bernardoCast from '../../content/cast/bernardo.json' with { type: 'json' };
import bernardoVoice from '../../content/cast/bernardo.voice.json' with { type: 'json' };
import hankCast from '../../content/cast/hank.json' with { type: 'json' };
import hankVoice from '../../content/cast/hank.voice.json' with { type: 'json' };
import luneCast from '../../content/cast/lune.json' with { type: 'json' };
import luneVoice from '../../content/cast/lune.voice.json' with { type: 'json' };
import simoneCast from '../../content/cast/simone.json' with { type: 'json' };
import simoneVoice from '../../content/cast/simone.voice.json' with { type: 'json' };

export interface Npc {
  id: string;
  name: string;
  cast: CastFile;
  voice: VoiceFile;
}

/**
 * Add an NPC here when characters adds its two files. Bagel's light dialectic (npcs.md §5.6) is prompt lines in his
 * voice file: no engine. Every NPC with files is here; who is in town is the server's (ARRIVALS: the founders from the
 * start, the rest arriving one an evening).
 */
const FILES: readonly { cast: unknown; voice: unknown }[] = [
  { cast: hankCast, voice: hankVoice },
  { cast: bagelCast, voice: bagelVoice },
  { cast: simoneCast, voice: simoneVoice },
  { cast: luneCast, voice: luneVoice },
  { cast: augieCast, voice: augieVoice },
  { cast: bernardoCast, voice: bernardoVoice },
];

export function loadCast(files: readonly { cast: unknown; voice: unknown }[]): Npc[] {
  const npcs = files.map((f) => {
    const cast = CastFile.parse(f.cast);
    const voice = VoiceFile.parse(f.voice);
    if (voice.id !== cast.id) throw new Error(`voice file ${voice.id} paired with cast ${cast.id}`);
    return { id: cast.id, name: cast.name, cast, voice };
  });
  // Whether redirects name real NPCs is checked over every cast file by tests/unit/cast.test.ts; the town may run
  // fewer NPCs than have files (they join one at a time, P8 step 4), so that's not a reason to refuse to start.
  const ids = new Set<string>();
  for (const n of npcs) {
    if (ids.has(n.id)) throw new Error(`cast: ${n.id} listed twice`);
    ids.add(n.id);
  }
  return npcs;
}

/** Every NPC with files: the founders and the newcomers who arrive one an evening (ARRIVALS). */
export const ALL_CAST: readonly Npc[] = loadCast(FILES);

/**
 * The founders: the town at launch, before anyone arrives (ARRIVALS.founders). What tools, recorded fixtures (the
 * wellbeing and voice replays) and most tests run against; the server's residents start from these.
 */
export const CAST: readonly Npc[] = ALL_CAST.filter((n) => ['hank', 'bagel', 'simone'].includes(n.id));

export function npcById(id: string): Npc | undefined {
  return CAST.find((n) => n.id === id);
}

/** The first NPC: the default where a single NPC is meant (dev page, tests). */
export const FIRST_NPC: Npc = CAST[0] as Npc;

/** A name for use inside prompts: the cast name, nothing else from it. */
export const shortName = (n: Npc): string => n.name.split(' ')[0] ?? n.name;
