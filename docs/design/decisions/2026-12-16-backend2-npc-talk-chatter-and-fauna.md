NPC–NPC talk (`npcTalk.v2`) follows characters' chatter rules (docs/design/voices/chatter-rules.md §4, §6, as updated in #215). In the prompt, a talk is two to four short lines, each one or two sentences, talking past each other, with no neat ending and no invented canon.

**Code, per line:** it trims any line to its first two sentences, because two quick fragments are one chat turn. Refusing the whole talk instead threw away half of the recorded talks. A line is never cut mid-thought: if the kept part ends on a question that its speaker went on to answer, or the cut part starts with a connective ("But…"), that line is dropped instead. A talk still needs at least two lines and both voices. Trims and dropped lines are logged (`npc_talk_trimmed`).

**Code refuses a talk with:**
- a line over 50 words;
- a per-talk median over 15 words;
- more than one filler opener;
- Hank saying "Hm";
- therapist phrases.

**The recorded cases also check:** a batch median of 12 words or fewer, and every line at two sentences or fewer.

**No Earth animals:** both the talk and Forum prompts (`forum.v3`) name the hollow's own animals (src/sim/fauna.ts, from content/creatures). Code refuses any talk or Forum item that names an Earth animal. Quoted text, Minerva's owl and Hank's white rabbit pass.
