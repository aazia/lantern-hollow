# Near death: the bedside, the ghost and the return (words)

Draft by characters, 2026-12-16, for backend1's near-death build (survival.md §16.2, §16.6).
**The words on screen are approved by Azia (2026-12-16)**, with one change: the final-death
line is "Everyone here will remember you" (NPCs remember and grieve the one who died; the new
person is a stranger to them). Anything else here not yet decided stays [DEFAULT, Azia to
confirm].

**Aim (Azia):** death should land, not be cute. So, in all of it:
- plain words, said once;
- no jokes at the moment of dying;
- no softening adjectives;
- no "don't worry".

The NPCs at the bedside are glad and shaken, not chirpy. Wellbeing (§16.10) applies as everywhere: the bedside is ordinary conversation, and only a stated intent to kill oneself triggers the care rule.

## 1. The bedside scene note (added to the NPC's turn)

> Scene: this settler has been very ill in bed for days, burning up, and has just woken in
> their tent. You have been sitting with them. You're glad, and shaken: you thought you might
> lose them. Talk as yourself, quietly, in short lines. You'd like to see they're really back
> (clear-headed, where they've been, that they're all right), so ask about it once, gently,
> and take whatever they say. Never press for reassurance, never ask them to promise anything,
> never lecture them about looking after themselves, no therapy-speak. If they tell you
> something real or dark about themselves, stay and listen as yourself; you don't need
> anything from them. When they're ready, you feed them.

§16.2 says the player "has to convince them you're well". The note keeps that as the NPC's
wish, not a demand. The NPC asks once, and ordinary talk does the convincing, which matches the
PM's rule that the NPC never pushes for reassurance.

**The wronged visitor (§16.2):** add one line after the note.

> You came even though you're still hurt by what they did ({grievance}). Say, in your own way,
> why you came anyway. If they make it right, let it in; if they don't, you still feed them,
> and you leave.

## 2. Bedside lines when the AI is down (per NPC)

There are four lines per NPC, said in order, one per player message, then the leaving line when the talk closes. They contain no names and no durations, so they fit any player and any length of illness.

| NPC | Lines | Leaving the food |
|---|---|---|
| Hank | "There you are." · "You were burning up for days. I kept the fire going." · "Easy. Don't get up yet." · "Thought we'd lost you. Glad we didn't." | "Stew's by the bed. Eat all of it." |
| Bernardo | "You're awake. I'd started writing something about you. I'll throw it away." · "I sat here most nights. It's quiet. I didn't mind." · "Don't talk if you don't want to. I'm used to silence." · "The town asked about you every day. I told them the truth: not yet." | "I've left you something warm. I'll come back for the bowl." |
| Simone | "Oh. There you are. I've held your hand so long I forgot it was yours." · "You were so far away. I kept talking to you anyway, in case you could hear." · "Don't make a joke yet. Let me just look at you." · "I brought flowers every day. Most of them didn't last. You did." | "There's broth by your bed, and a flower. Eat the broth." |
| Lune | "Hi. You're back." · "I'm usually the one who goes away. I didn't like it from this side." · "I played to you a bit. Badly. You didn't complain, which was worrying." · "Don't apologise. Just stay a while, all right?" | "Food's by the bed. I'll be back tonight. I mean it this time." |
| Bagel | "You're awake. Good." · "I read to you. You didn't argue once. That's how I knew it was serious." · "Don't sit up yet. The body keeps its own time." · "I'm not good at this part. I'm glad you're here. There. Said." | "Soup by the bed. Eat it before you start thinking." |
| Augie | "You were gone for days. I counted. I always count." · "I kept thinking: this is the scene where they wake up. And then you did." · "Don't do that again. There isn't enough time as it is." · "I kept framing you with my fingers. In case. I'm glad I didn't need to." | "I've left food by the bed. Eat it. I'll know if you don't." |

Each voice has a reason for its lines:
- **Hank:** short and practical; he kept the fire going.
- **Bernardo:** his tell is the journal, so the unwritten obituary is the gesture.
- **Simone:** the sparkle drops, as it does when she cares.
- **Lune:** for once she's the one left behind.
- **Bagel:** care through a joke he only half finishes.
- **Augie:** his fear of death counts the days.

## 3. Who sits with you: `caring` (0–1)

The `caring` rank is used when nobody likes the player yet. It also decides the "caring or forgiving streak" for the wronged visitor (eligible at 0.5 or more).

| NPC | caring | Why |
|---|---|---|
| Bernardo | 0.9 | kind by nature; he feeds people; he sits through the small hours anyway |
| Hank | 0.8 | practical care, shows up when you're in trouble |
| Simone | 0.7 | warm to everyone, if chaotic about it |
| Lune | 0.6 | loving, but often on the road |
| Bagel | 0.4 | cares through rigour; he comes if asked, not by instinct |
| Augie | 0.3 | absorbed in his film and afraid of death; sickrooms frighten him |

## 4. Words on screen

| Moment | Words |
|---|---|
| You die (become a ghost) | **You died here.** / Your body is gone. You are still here. |
| The ghost state, first look | Your hands pass through everything. Most people can't see you. You have {days} days to find your way back into the world. |
| Embodiment: touch | Something pushed back against your hand. Only a little. |
| Embodiment: nudge | It moved. You moved it. |
| Embodiment: hold | You're holding it. It's heavy. It's real. |
| Embodiment: use | You did something in the world again. |
| Embodied (return) | **You're back in your body.** / It aches. It's yours. Some of what you knew has slipped away; it will come back with use. |
| Just returned (warning) | Be careful for a while. If you die again soon, it will be the last time. |
| One day left as a ghost | One day left. |
| Final death | **This life is over.** / Everyone here will remember you. Where you fell, a tree will begin to grow. |

`{days}` is filled from config (5 by default). The final-death screen leads into starting again as a new person (§16.6). Its button reads **Begin again**.
