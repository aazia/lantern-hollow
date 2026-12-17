// The writing buddies' banks (arcs.md §6.1; characters' content/cast/journal/<npc>.json): the lines an NPC says when it
// gives a player their journal, its daily prompts (each on one of its cast file's journalThemes), and the lines it says
// when a shared piece needs time. Characters' words; the schema is ours.
import { z } from 'zod';

const line = z.string().trim().min(1).max(240);

export const JournalBank = z.strictObject({
  id: z.string().min(1).max(40),
  /** Said when the NPC gives the journal, right after its reply: each stands alone after any reply. */
  offer: z.array(line).min(1).max(10),
  /** Daily prompts: at least 20, so 60 days without a repeat cycles through them about three times. */
  prompts: z
    .array(z.strictObject({ theme: z.string().min(1).max(80), text: z.string().trim().min(1).max(200) }))
    .min(20)
    .max(200)
    .refine((ps) => new Set(ps.map((p) => p.text)).size === ps.length, 'prompts must be unique'),
  /** When a shared piece needs time (J4): never implies the piece was read. */
  sitWithIt: z.array(line).min(1).max(10),
  /**
   * When the model finds a stated intent in a shared piece (§16.10, J4): the buddy's only response, and Azia is alerted. In voice, with care, never out of the world, never a helpline; true even if the piece is fiction.
   * [Azia to confirm]. Fires only on the model's stated intent (dialogue's rule): the buddy's only words then.
   */
  careShared: z.array(line).min(1).max(10),
});
export type JournalBank = z.infer<typeof JournalBank>;
