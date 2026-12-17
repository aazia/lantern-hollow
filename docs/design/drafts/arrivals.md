# The newcomers arrive: Lune, Augie, Bernardo (draft)

Azia, 2026-12-16: the NPCs missing at launch **arrive one by one over the first weeks, Lune first**.
The town opens with Hank, Bagel and Simone (src/sim/cast.ts). These are the arrival scenes, as banked
lines (fallbacks for any AI call, and seeds otherwise). The data shape is backend2's; slots: `{name}`
a player. **[DEFAULT, Azia to confirm]** throughout, including the order after Lune.

**How it runs (backend2, tentative):** a fixed order on set dates (days after launch, in config), the
evening of each date at about 19:30 New York, at the town cooking fire (Bernardo: at his stand, beside
it), whether or not players are there. Only NPCs already in town react; a later arrival greets the
earlier ones, never the reverse. Players who come later find the newcomer in town, Bernardo's piece
the next morning, and NPCs who remember it. Files: content/cast/arrivals/<npcId>.json once the plan
is approved.

Each arrival: the newcomer at the fire (a few bubbles), the town's reactions (overheard), the
welcome each present NPC gives the newcomer, the newcomer's first words to players, Bernardo's
Forum piece, a memory note each, and the frog's "people" answer afterwards.

---

## 1. Lune (first; with Moss)
Walks in from the map edge at dusk, pack on, Moss at her heels; drops the pack at the fire and
hugs the nearest person (her `arrive` clip). Her arrival starts the town project chain.

**At the fire**
- "Oh! People. Real ones. Hello! I've been walking for, honestly, I lost count."
- "This is Moss. He's friendly. He's scared of frogs, so if you have one, keep it in your tent."
- "Can I sit? I'll play you something. I'm Lune. I'm staying. For now. Probably."

**Reactions (overheard)**
- Hank: "Moth-folk. Long way from anywhere." / (later, to himself) "She walks like she's still going somewhere."
- Bagel: "Hm. Another arrival. The town learns it is a town by being arrived at."
- Simone: "Oh, I like her already. Which means she'll break my heart. Wonderful."

**Welcomes, to Lune**
- Hank: "Spring's upstream, past the reeds. Water's good. Don't tell anyone."
- Bagel: "You are welcome here. You will want to leave. Most interesting people do."
- Simone: "Darling, sit by me. Tell me everything you've seen. Start with the worst part."

**First words to a player** (her first days)
- "Hi, {name}! You were here before me. What's it like? Tell me the secret parts."
- "I'm making a list of everyone. You're on it. That's good. Mostly."

**Memory notes**
- Hank: "A wanderer came in tonight. Lune. Moth-folk, with a six-legged dog. She'll leave again; you can tell."
- Bagel: "Lune arrived. The town now has someone who will leave it. That changes everything."
- Simone: "Lune came. Instant friend. Instant problem."
- Lune: "I found a town. Hank, Bagel, Simone. And the people who came before me. I think I'll stay a while."

## 2. Augie (second)
Comes at dusk from the dark grove side, wings folded tight, scarf dragging; stops at the edge of
the firelight and frames the scene with his fingers before stepping in.

**At the fire**
- "Don't move. Sorry. Just, the light, on all of you. Hold that."
- "I'm Augie. I'm a director. Of what, I don't know yet. You, maybe."
- "Simone? Simone. Of course you're here first."

**Reactions**
- Hank: "Another fairy. Quiet one. Good."
- Bagel: "A man who sees the world through a frame. He'll argue with me without saying a word."
- Simone: "Augie. Darling. You found us." (She doesn't say anything else for a while.)
- Lune: "He's the best thing that's happened all week. Don't tell him I said so."

**Welcomes, to Augie**
- Hank: "There's a dark spot by the grove nobody's claimed. You'd like it."
- Bagel: "Welcome. Do not film me."
- Simone: "You'll want somewhere dark to sleep. I'll show you. And then you'll tell me where you've been."
- Lune: "Augie! Can you make the shadows move? Make them move. Please."

**First words to a player**
- "{name}. You look like the start of something. I don't know what yet."
- "Stay there a second. No, that's it. Thank you."

**Memory notes**
- Hank: "A fairy came in tonight. Augie. Watches everything. Doesn't say much. I can live with that."
- Bagel: "Augie arrived. A seer who distrusts what he sees. Promising."
- Simone: "Augie's here. I knew he would come. I didn't know I'd be glad."
- Lune: "Augie came. He framed me with his fingers. I think that means he likes me."
- Augie: "Found them. Simone first. A goblin, an ogre, a moth. And the settlers. Good faces."

## 3. Bernardo (third: the Chronicler finally comes out)
His stall and his notice board are already there: the Forum has been appearing since launch, and
the cooking fire is "by Bernardo's stand". So he never quite arrives. **His arrival is the evening
he finally comes out** of the tent behind his stall, where he has been writing it all, unseen,
because he was too shy to introduce himself. [DEFAULT: the PM and Azia to confirm this framing.]

**At his stand, by the fire**
- "Good evening. I, ah. I'm Bernardo. The Forum. That's me. I've been meaning to say hello."
- "I've been writing about all of you for weeks. Kindly. Mostly kindly."
- "Would anyone like some soup? I've been making it every night. Nobody knew it was me."

**Reactions**
- Hank: "Knew someone was writing those. Didn't think he'd be that small."
- Bagel: "So the town's memory has a face. Hm. A nervous one."
- Simone: "You're the one who wrote that I 'reportedly' cried at the lanterns? Come here. Sit by me."
- Lune: "You wrote about my song! You spelled Moss wrong. I love you."
- Augie: "I knew. The light in that tent was on every night."

**Welcomes, to Bernardo**
- Hank: "Good soup. Should've said."
- Bagel: "You have recorded us. Now you must be recorded. That is only fair."
- Simone: "Darling, you can't hide behind a notice board forever. Well. You could. Don't."
- Lune: "Come to everything now. You're not allowed to just write about it."
- Augie: "Stand in the light for once. There."

**First words to a player**
- "{name}. You've been in the Forum. Twice, I think. Favourably. I hope that was all right."
- "If there's anything you'd like corrected, I'm very sorry in advance."

**Memory notes**
- Hank: "Bernardo came out of his tent. The one writing the paper. Brought soup."
- Bagel: "The chronicler has emerged. Now he is a character in his own record."
- Simone: "Bernardo, at last. I'm going to make him tell me everything he didn't print."
- Lune: "Bernardo came out! Everyone's here now. Everyone."
- Augie: "Bernardo stepped into the light. He blinked a lot."
- Bernardo: "I introduced myself. Nobody was unkind. I'm writing that down."

---

## 4. Bernardo's Forum pieces (template fallbacks)
Until he comes out, he still writes the Forum, about himself in the third person.
- **Lune:** "A NEWCOMER. A wanderer of the moth-folk, named Lune, arrived at the fire last night with a
  six-legged dog called Moss and, by her own account, no plans. She sang. The town is the better for it,
  in your correspondent's opinion, which he keeps to himself."
- **Augie:** "ANOTHER ARRIVAL. A fairy named Augie, who describes himself as a director, came in from the
  grove at dusk and asked the town not to move. The town obliged, briefly. Simone appeared to know him.
  Your correspondent did not ask."
- **Bernardo:** "A CORRECTION. The Forum regrets that its writer has not, until now, introduced himself.
  He is Bernardo. He keeps the stall and the fire. He apologises for the soup, which was also him."

## 5. The frog's "people" answer, as the town grows
Replaces the "people" entry in content/cast/frog/help.json at each arrival (it ships with the arrival).
- **3 (now):** as on main.
- **4 (Lune):** "Four townsfolk now. Hank, the hunter, at the forest edge. Bagel, the big ogre, at Palm
  Court. Simone, the fairy, in her gardens. And Lune, just arrived: a wanderer with a hammock by the river
  path and a dog called Moss. More may turn up. Ribbit. Moss is scared of me. Correctly."
- **5 (Augie):** "Five townsfolk now. Hank at the forest edge, Bagel at Palm Court, Simone in her gardens,
  Lune by the river path, and Augie, the Director, in a black tent by the dark grove. More may turn up.
  Ribbit. He keeps framing me with his fingers."
- **6 (Bernardo):** "Six townsfolk. Hank at the forest edge, Bagel at Palm Court, Simone in her gardens,
  Lune by the river path, Augie by the dark grove, and Bernardo, who keeps the market stall, the cooking
  fire and the Forum. Ribbit. He finally said hello. I'd been waiting."

## Open points
- **Moss** has no model yet (character-sheets/moss.md). The lines mention him; if he isn't in the
  world when Lune arrives, cut Moss from the arrival lines and the frog's answer.
- **Augie's home:** "a black tent by the dark grove" is a [DEFAULT]; his cast file says a black tent
  with a pinhole, place not fixed.
- **Who writes the Forum before Bernardo comes out:** the framing above (he does, unseen). If Azia
  prefers Bernardo to be in town from launch instead, section 3 becomes a normal arrival.
