// Every NPC's journal bank (shared/journal.ts), parsed once. An NPC without one never gives a journal.
import { JournalBank } from '../../shared/journal.ts';
import augie from '../../content/cast/journal/augie.json' with { type: 'json' };
import bagel from '../../content/cast/journal/bagel.json' with { type: 'json' };
import bernardo from '../../content/cast/journal/bernardo.json' with { type: 'json' };
import hank from '../../content/cast/journal/hank.json' with { type: 'json' };
import lune from '../../content/cast/journal/lune.json' with { type: 'json' };
import simone from '../../content/cast/journal/simone.json' with { type: 'json' };

export const JOURNAL_BANKS: ReadonlyMap<string, JournalBank> = new Map(
  [augie, bagel, bernardo, hank, lune, simone].map((f) => {
    const b = JournalBank.parse(f);
    return [b.id, b] as const;
  }),
);
