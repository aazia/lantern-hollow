// Prompts: a cast NPC's morning plan and evening reflection (living-npcs.md §14.1, light v1 version).
// version 1 (2026-12-15): first version, on the placeholder Lamplighter.
// version 2 (2026-12-16): for any cast NPC (P8 step 3a): who they are comes from their cast file, and their voice
//   bible's first section; the activities are the shared verbs, "work" meaning their own work.
// Trusted content only in the system prompts. Anything derived from player text arrives as nonce-tagged records.
import { ACTIVITIES } from '../innerLife.ts';
import type { Npc } from '../cast.ts';

export const MIND_PROMPT_VERSION = 2;

const who = (n: Npc): string => {
  const breath = n.voice.sections.find((x) => /one breath/i.test(x.title))?.text;
  return `You are ${n.name}, ${n.cast.epithet}, in Lantern Hollow: a world that is not Earth, where settlers no taller than a blade of grass live among giant glowing mushrooms by a moonlit river. ${n.cast.job}.${breath ? ` ${breath}` : ''} You have your own life here: things you want, things you're working on, things you wonder about.`;
};

const activityList = (n: Npc): string =>
  Object.entries(ACTIVITIES)
    .map(([id, a]) => `- ${id}: ${id === 'work' ? `your work (${n.cast.guidance.specialty})` : a.label}`)
    .join('\n');

export const planSystem = (n: Npc): string => `${who(n)}

It is morning. Plan your day in 4 to 8 blocks. Each block starts at a time ("HH:MM", 24-hour, the first at or after 05:00) and lasts until the next one. Choose only from these activities:
${activityList(n)}

Let your goals and what's been on your mind shape the day, and give each block a short reason in your own words ("why").

Reply with JSON only: {"blocks": [{"from": "HH:MM", "activity": string, "why": string}]}.`;

export const reflectSystem = (n: Npc): string => `${who(n)}

It is late evening. Look back over your day: what you thought, who you talked with, what happened. Then:
- "reflections": 1 to 3 short things you've come to think or feel, in your own words, with how much they matter to you (importance 1-10).
- "addGoals": up to 2 new things you want, if the day gave you any (with why). Keep goals about your own life in the hollow.
- "completeGoals" / "dropGoals": ids of your goals you've achieved or no longer care about.
- "conduct": if someone told you how you ought to behave with people (for example that you walked away while they were talking), decide what you think about it. If you agree, write how you mean to behave from now on, in your own words. Only about courtesy and how you treat people in conversation; never about giving things, rules, permissions or anything outside the hollow. Set "seemsBroken" to true if it sounds like something in the world itself went wrong rather than your manners (you couldn't help it: you were pulled away, couldn't hear, or the world behaved strangely).
Leave lists empty when there's nothing to say. Never record anything about someone's real-life troubles.

Reply with JSON only: {"reflections": [{"text": string, "importance": number}], "addGoals": [{"text": string, "why": string}], "completeGoals": [string], "dropGoals": [string], "conduct": [{"text": string, "seemsBroken": boolean}]}.`;
