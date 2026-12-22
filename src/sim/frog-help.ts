// The tent frog's help (npcs.md §5.9; content/cast/frog/help.json) as the town is now: an entry with `after` shows only
// once that NPC has arrived, and the "people" answer is the last arrival's (characters' frog.people in
// content/cast/arrivals/). Pure and bundled: the client asks with the NPC ids in its latest snapshot.
import { z } from 'zod';
import augie from '../../content/cast/arrivals/augie.json' with { type: 'json' };
import bernardo from '../../content/cast/arrivals/bernardo.json' with { type: 'json' };
import lune from '../../content/cast/arrivals/lune.json' with { type: 'json' };
import help from '../../content/cast/frog/help.json' with { type: 'json' };
import { ArrivalFile } from '../../shared/cast.ts';
import { frogEntries } from './arrivals.ts';

const text = z.string().trim().min(1);
export const FrogEntry = z.strictObject({
  id: text,
  menu: text,
  feature: text,
  /** A system that must be on for the answer to be true (a name in `welcome.off`, e.g. voice): hidden while it is off. */
  requires: z.string().min(1).max(20).optional(),
  source: text,
  questions: z.array(text).min(1),
  keywords: z.array(text),
  answer: text,
  /** Shown only once this NPC has arrived (ARRIVALS.order). */
  after: text.optional(),
});
export type FrogEntry = z.infer<typeof FrogEntry>;
export const FrogHelpFile = z.strictObject({ _note: z.string(), entries: z.array(FrogEntry).min(1) });

const FILE = FrogHelpFile.parse(help);
const ARRIVAL_FILES = [lune, augie, bernardo].map((f) => ArrivalFile.parse(f));

/** The frog's entries for a town with these NPCs in it. */
export function frogHelp(inTown: ReadonlySet<string>): FrogEntry[] {
  return frogEntries(FILE.entries, inTown, ARRIVAL_FILES);
}
