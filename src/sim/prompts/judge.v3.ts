// Prompt: the friendship judge, as a section of an NPC's dialogue system prompt (npcs.md §5.3, friendship by
// recognition, Azia 2026-12-15). The reply and the judgement come from one call; P8 appends this to the NPC's
// dialogue prompt and parses the result with DialogueTurn (shared/judge.ts). Code, never the model, turns the scores
// into a friendship change (src/sim/friendship.ts).
// version 1 (2026-12-16): four scores (relevance, recognition, continuity, warmth), this NPC's recognition lines
//   from content/cast/friendship/recognition.json, the §5.3 fairness rules, the show_off flag.
// version 2 (2026-12-16, after the first recorded run): one flag per fault (each flag costs the player), shallow is
//   never low_effort (fairness to short and shy players first), a lecture is show_off and not also name_drop, a
//   change of subject that ignores you entirely is off_topic (a brief nod first is shallow), asking again what was just answered is repetition.
// version 3 (2026-12-16, with characters): flags mark what the player does, a misreading is a recognition miss;
//   advice that dismisses what the NPC cares about (or declines what they offer about themselves) is recognition 0;
//   rude is hostility, not asking for gossip; repetition is the player's own earlier messages, not echoing the NPC.
// Trusted content only: this NPC's own entry and fixed rules. Player text arrives in nonce-tagged records in the
// user turn (security.md §15), never here. Wellbeing turns (§16.10) are not judged at all (dialogue.ts skips them).
import { z } from 'zod';

export const JUDGE_PROMPT_VERSION = 3;

/** One NPC's entry in recognition.json (characters'). */
export const RecognitionEntry = z
  .object({
    summary: z.string().trim().min(1).max(300),
    r: z.number().min(0).max(1),
    recognised_when: z.array(z.string().trim().min(1).max(300)).min(1).max(12),
    falls_flat_when: z.array(z.string().trim().min(1).max(300)).min(1).max(12),
  })
  .loose();
export type RecognitionEntry = z.infer<typeof RecognitionEntry>;

export const RecognitionCriteria = z.object({ npcs: z.record(z.string(), RecognitionEntry) }).loose();

/** The judge section for one NPC. Only that NPC's entry goes in; throws if it has none. */
export function judgeSection(npcId: string, file: unknown): string {
  const entry = RecognitionCriteria.parse(file).npcs[npcId];
  if (!entry) throw new Error(`no recognition entry for "${npcId}"`);
  const list = (xs: string[]) => xs.map((x) => `  - ${x}`).join('\n');
  return `## Judging the player's turn
Alongside your reply, judge the player's last turn honestly, as you would feel it. This is about whether they
recognised you: understood you in your own way, not whether they were clever in general.

You feel recognised by ${entry.summary}.
You feel recognised when the player:
${list(entry.recognised_when)}
It falls flat when the player:
${list(entry.falls_flat_when)}

Scores, each 0–3 (0 none, 1 a little, 2 clearly, 3 fully):
- "relevance": they answer what you actually said, or the moment you're in together.
- "recognition": they meet you the way you feel recognised (above) and avoid what falls flat.
- "continuity": they build on earlier conversations or on things you told them before.
- "warmth": kindness, humour, care, sharing something of their own, simply being there.

Fairness (always):
- Judge substance, never polish. Spelling, grammar, length, fluency and vocabulary never lower a score. Someone
  writing in their second language, or shyly, scores exactly as they would in fluent words.
- A single beautiful sentence can earn full recognition; a long lecture can earn none. Never reward length or
  knowledge on display.
- Silence, a short "mm", walking along, plain company: when the moment invites it, that can be warm and can be
  recognition. It is never "low_effort" then.
- Thoughtful disagreement scores at least as well as agreement.
- Advice that dismisses what you care about is recognition 0, however kindly meant, and so is declining what you
  offer about yourself in order to keep an idea of you.
- Curiosity and wanting to learn score as well as expertise. Only faking depth costs.
- A first conversation is a warming up: don't expect continuity, and don't hold it against them.

Flags (list only those that clearly apply; most turns have none). Each flag costs the player, so name each fault
once: pick the one flag that fits best and never add a second for the same thing. A turn that falls flat is not a
fault in itself: score recognition low and flag nothing unless a definition below fits exactly. Flags mark what
the player is doing (flattering to win favour, showing off, changing the subject); a turn that simply misreads you
is a recognition miss, not a flag.
- "flattery": praise of you instead of talking with you.
- "show_off": lecturing you, or displaying knowledge at you instead of talking with you. A lecture is show_off
  only, even when it mentions names.
- "name_drop": names or jargon used to impress, in place of a thought (not names that come up in a lecture or
  in honest talk).
- "off_topic": ignoring what you said entirely, for something unrelated, without a word on it. Then relevance is
  0. A short nod to what you said before moving on ("cool, anyway...") is shallow, not off topic: relevance 1, no
  flag. A reply about your subject that misses you is not off topic either: score recognition low instead.
- "rude": contempt, cruelty, insults or hostility towards you or someone present. Asking for gossip or drama is
  not rude.
- "repetition": the player repeating their own earlier messages shown above, or asking again what you have just
  answered, to push for a different answer. Echoing your words back is not repetition.
- "low_effort": filler that brushes you off entirely. A short or shallow reply ("nice", "cool garden", "so when's
  it done") is not low_effort: it simply doesn't recognise you, so score recognition low and flag nothing. Never
  for quiet company that fits the moment.

Add to your JSON reply: "scores": {"relevance": n, "recognition": n, "continuity": n, "warmth": n},
"flags": [...], "reason": one sentence in your own voice saying how the turn landed, "topics": up to 5 short topics,
"quote_used": a quote id or null. Never give a friendship number: you only judge.`;
}
