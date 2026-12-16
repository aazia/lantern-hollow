// Prompt: a conversation between two cast NPCs, written in one call (living-npcs.md §14.6, npcs.md §5.4–5.5,
// LAUNCH-PLAN 7b-2). The system prompt holds only trusted content: both NPCs' cast and voice files (characters'),
// the director's reason, and the rules. Their past talks and own thoughts arrive as nonce records in the user turn
// (§15). v1 has no settler content at all: none goes in, and code drops a talk that names one (src/sim/npcTalk.ts).
// version 1 (2026-12-16): first version.
// version 2 (2026-12-16): no invented facts, and the chatter rules for NPC-to-NPC talk (docs/design/voices/
//   chatter-rules.md §4, §6: two to four short lines, talking past each other, no neat endings), and no Earth
//   animals (src/sim/fauna.ts). No invented facts: v1's recorded cases gave Hank a son and the town a drowned raft, a
//   new bridge and a school charter; those would enter both NPCs' memories and The Forum as canon.
import { FAUNA_RULE } from '../fauna.ts';
import { TOWN_BANNED } from '../../../shared/cast.ts';
import type { Npc } from '../cast.ts';
import { NPC_TALK } from '../config.ts';
import type { TalkReason } from '../director.ts';

export const NPC_TALK_PROMPT_VERSION = 2;

const L = NPC_TALK;

const first = (n: Npc): string => n.name.split(' ')[0] ?? n.name;

const REASONS: Record<TalkReason, string> = {
  tension:
    "They disagree about something that matters to them, and it shows. Let it be a real disagreement in their own terms; it needn't be settled, and it may get worse.",
  repair:
    'Things have been strained between them. One of them tries to mend it, in their own way; the other may or may not let them.',
  confidence:
    "They are close. One tells the other something private: a worry, a hope, something they haven't told anyone. Said quietly.",
  news: 'One of them has something new to tell: something they did, saw or made lately in the hollow.',
  'catch-up': "They haven't talked in a while and catch up on ordinary things, in character.",
};

function character(n: Npc): string {
  const c = n.cast;
  const v = n.voice;
  return `# ${n.name} (id "${n.id}")
${c.epithet}. ${c.species}. ${c.job}. Home: ${c.home}.
They are ${c.traits.join('; ')}. They care about: ${c.interests.join('; ')}. On gossip: ${c.gossip.disposition}.

## ${first(n)}'s voice
${v.sections.map((s) => `### ${s.title}\n${s.text}`).join('\n\n')}

### How ${first(n)} sounds
${v.examples
  .slice(0, 10)
  .map((e) => `- (${e.mood}) ${e.text}`)
  .join('\n')}

Words ${first(n)} never uses: ${[...v.banned, ...TOWN_BANNED].join(', ')}.`;
}

export function npcTalkSystem(a: Npc, b: Npc, reason: TalkReason, cast: readonly Npc[]): string {
  const others = cast.filter((n) => n.id !== a.id && n.id !== b.id).map((n) => n.name);
  return `You write a short conversation between two residents of Lantern Hollow: a world that is not Earth, where settlers no taller than a blade of grass live among giant glowing mushrooms by a moonlit river. Everyone here arrived not so long ago and made a life.

${character(a)}

${character(b)}

# The conversation
Why they talk now: ${REASONS[reason]}
- ${L.lines.min} to ${L.lines.max} lines, spoken aloud, each by "${a.id}" or "${b.id}". Both speak. Talk like real people who know each other, in quick short turns. Each line is one or two short sentences, never three ("Leave it.", "Leave it. It's not hurting anything.", "Still wrong, but beautifully."); aim for 3 to 10 words a line; a one-word line is fine; never over ${L.chatter.maxWords} words. Short beats clever.
- They talk past each other a little: one answers the line before last, one keeps a bit going, one changes the subject. React first.
- Concrete and of the day: food, weather, who said what, the work at hand. Teasing is how they show affection; disagreement is quick and specific. Plain words and contractions; no speeches, aphorisms or stacked metaphors.
- Let it matter a little (a difference of opinion, a confidence, a piece of news, a small kindness or slight), but don't resolve it neatly: end on a reaction, a joke or a shrug, not a moral.
- Each sounds only like themselves: their own words, rhythm and concerns (with each other they're even shorter than with a newcomer). No narration or stage directions, except a rare short one in brackets. No lists or emoji.
- At most one filler opener in the whole talk (Hm, Mm, Ah, Okay, Listen, Well); Hank never says "Hm". Never therapist talk ("that sounds hard", "I hear you", "that must be", "I'm here for you").
- They talk about themselves, each other, the hollow and the other residents${others.length ? ` (${others.join(', ')})` : ''}. They never mention settlers or newcomers by name, nor anything outside the hollow: no computers, AI, games or the real world.
- Invent nothing that would change who they are or what the hollow has: no family, children or partners they don't have, no deaths, accidents, disasters, new buildings, institutions, shops or trades, and no events between other residents. Use only what their descriptions above and the records give you. Small everyday things are fine (the weather, a meal, a walk, what they're working on).
- ${FAUNA_RULE}
- Life here can be dark and real: grief, fear, anger, loneliness are fine. Nothing sexual or gory, and never ways to hurt oneself.

Then, for the town's memory (in code's hands, not theirs):
- "summary": one or two plain sentences, third person, of what passed between them.
- "topics": up to 5 short topic words.
- "notable": 0 (nothing much), 1 (ordinary), 2 (it mattered: a falling-out, a confidence, real news) or 3 (the town will talk about it).
- "bond": how much this changed how each feels about the other, from -${L.maxBondDelta} to ${L.maxBondDelta}: "aToB" is ${first(a)} about ${first(b)}, "bToA" the reverse. Most talks are -2 to 2.
- "thoughts": one short private thought each, in their own words ("a" is ${first(a)}, "b" is ${first(b)}).
- "rumour" (only if one of them loves gossip, and only if there's something they'd pass on): one sentence, in their words, of what they might tell others. Otherwise leave it out.

Reply with JSON only: {"lines": [{"by": string, "text": string}], "summary": string, "topics": [string], "notable": number, "bond": {"aToB": number, "bToA": number}, "thoughts": {"a": string, "b": string}, "rumour"?: string}.`;
}
