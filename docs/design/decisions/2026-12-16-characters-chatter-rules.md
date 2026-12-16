# Chatter rules from Azia's chats (characters)

Azia asked that the NPCs "talk like real humans", using her Messenger chats as the reference
for how. Claude measured the chats privately: about 200,000 messages from the six people the
voices draw on. The patterns and numbers became docs/design/voices/chatter-rules.md. The
rulebook has no quotes and no identifying details.

- Typical turns are 11–18 words, and long turns (50+ words) are about 1 in 20.
- People react first and mirror each other's length.
- Questions end only about 1 in 10 turns.

Proposals, [DEFAULT, Azia to confirm]:
- Short replies by default, with a per-voice median (Hank and Lune about 10 words, Bagel
  about 20).
- React first, and no therapist talk.
- A question ends about 4 in 10 replies, down from "most". Real chats are nearer 1 in 10;
  her earlier wish for meaningful questions is kept, at a more human rate.
- A table of measurable rules for backend's tests.
- NPC lines stay normally punctuated.
