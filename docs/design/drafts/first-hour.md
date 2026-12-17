# The first hour: every line a new player meets (read-through, 16 Dec)

For the Hank slice on staging. In order, from login to the first meal, as one new player meets them:
main at 838881d, plus the open PRs that are part of the slice (#386 welcome, #359 cooking, #364 tent
spots, #373/#375 first-login notices, #379 first settler). Flags are in §10. Who each is for, with a
file and line, is in §11.

## 1. The adults question (src/ui/adults.ts:58)
- **Lantern Hollow is for adults.** "The hollow is for people aged 18 and over. Are you 18 or older?"
  Buttons: "Yes, I'm 18 or older" / No.
- No: "The hollow is only for adults. Thank you for being honest. Nothing about you has been kept. The
  door will still be here when you're 18."

## 2. First-login notices (src/ui/notices.ts:20–53; "1 of 3" …)
1. **Before you step in.** The townsfolk are written by an AI; what you say goes to Anthropic's AI
   service and is stored on the game's server. Kept while you play: "your conversations, your journal,
   what you've made and traded, and what the townsfolk remember about you". Export or delete "any time
   from ⚙ → Privacy and data". "Lantern Hollow is for adults (18+)." *The longer version*: what's deleted
   ("private journal entries and drafts") and kept ("Forum pieces you helped write, signed “a drifter”").
2. **People talk here.** Others nearby may hear you, "and that includes the townsfolk, who gossip.
   Something said by the river can travel." "To speak to one person only, start your message with /w
   and their name."
3. The wellbeing notice: the hollow isn't afraid of sadness; tell anyone you are about to kill yourself
   and Azia is told.

## 3. Creating a settler (src/ui/creation/flow.ts)
"Create your settler" · Surprise me · Daylight/Dusk. Steps: kin and body, face, Colours, Clothes, "One
small thing" ("The one thing you brought from wherever you drifted from."), Your tent, Look at yourself.
Text: "Your name"; "Where did you drift from?" ("The townsfolk may ask."); "What are you leaving behind?"
("Optional."). Last step: "{name}, at the riverbank at dusk." Button: **Enter the hollow**.

## 4. In the hollow
- **The intro card** (index.html:14), where it shows: "You are no taller than a blade of grass. Giant
  glowing mushrooms tower over a moonlit river. Goblins fish and cook at the mouths of their caves; fairy
  folk your size barter, dance and commune by the water. Wade into the river and dive to find the reef
  below." · Step into the hollow. (#367: not shown again after creation.)
- **Controls line** (src/ui/hud.ts:13): "← → turn · ↑ walk · Shift run · double-tap ↑ jump · ↓ crouch (dive
  in the river) · A actions · I bag · Space talk · Enter chat · F fullscreen · M map · N sound".
- **Arrival hints** (src/ui/arrival.ts:21–26), one at a time: "← → to look around" → "↑ to walk, Shift to
  run" → "A shows what you can do here" → "Find a spot for your tent, away from the water, then A → Pitch
  your tent here".

## 5. The welcome (#386; about 30 s in, no camp yet, nobody talked to)
The most active free NPC walks over (today: Hank, Bagel or Simone) and says one of two lines, e.g.:
- Bagel: "Hm. {name}. You arrived like the first scene of something. Free ground near {place}. Press A and
  choose Pitch your tent here: you claim it now, the tent stands at dawn, the first night's under the
  stars. Anywhere you stand, A shows what you can do. After that, go find Simone. …"
- Hank: "You'll be {name}. Take this. It's yours now; keep it sharp. Ground's free near {place}. Kit's in
  your pack: A, then Pitch your tent here. Tent's up by dawn; first night's under the stars. A tells you
  what any spot is good for. Find Simone once you're settled. I'll teach you to hunt when you're ready."
- Simone: "Oh, a new face! {name}, isn't it? Lovely. There's free ground by {place}, darling: press A and
  choose Pitch your tent here, and it's yours. … Now sit a minute and tell me where you've drifted from."
`{place}` is the nearest named ground place with no camp near it (for a new arrival, usually "the arrival
bank"); "the river" if none.

## 6. The tent (src/ui/pitch.ts, src/sim/tents.ts:97–108; #364 changes the direction words)
- A → **Pitch your tent here** ("Choose a spot for your camp"). Hint: "A good spot · Enter to pitch your
  tent here · Esc to put the kit away", or "Not here: {why}. Walk on to find a spot · Esc to put the kit
  away".
- Why: "that's the river" · "clearings are shared ground" · "too close to the water or a clearing" · "not
  enough room between the trees" · "too close to another camp" · "too close to {place}", each with
  "there's room about 6 m north-east" (#364: turn words instead of the compass).
- Done: "You mark out your spot. The tent goes up at dawn." (#364 adds A → Move your tent spot.)

## 7. Hank and the knife (server/core/town-core.ts:899, src/sim/gifts.ts:34–38)
About 90 s in, after the tent claim, if he didn't bring it as the welcomer, Hank walks over. His line is
the model's, told to hand over the knife and offer to teach hunting; the fallback: "Here. A knife, yours
now. Every settler needs one. Come find me if you want to learn to hunt with it." Note: "Hank gives you
the knife." (src/ui/survival.ts:78).

## 8. The hunt (src/ui/actions.ts:118, src/ui/survival.ts:82–89)
- With the knife and a huntable creature in reach: A → **Hunt the puffhopper** ("With your knife").
- "You caught the puffhopper." or "It got away." / "Too few left to hunt." / "Out of season." /
  "Season cap reached."

## 9. The meal (#359; src/ui/survival.ts:72)
- Raw: A → Eat … → "You eat the raw puffhopper meat." (+ " It sits badly in your stomach." if ill).
- At the town fire: A → Cook → a fire-roast. Anywhere else: "No fire here. The town's cooking fire is by
  Bernardo's stand."
- Asleep: "Goodnight. You sleep under the stars at your spot; reload the page to wake."

---

## 10. What a new player would trip on
1. **The notices promise what the game doesn't do yet** (§2):
   - whispering with /w (no client UI yet: the frog says "Not yet");
   - townsfolk overhearing settlers' chat (the frog: "The town folk can't hear settlers' chat");
   - a journal kept and deleted (no journal on the server);
   - "Forum pieces you helped write" (players don't write any);
   - export and delete "any time" (coming before launch).
   On staging Azia will read the notice and then the frog contradicting it.
2. **"{name}, at the riverbank at dusk."** The clock is real New York time: at noon it isn't dusk.
3. **The welcome's {place} will often be "the arrival bank"**, a shared clearing where tents can't go, and
   the fallback is "the river", against the hint's "away from the water". The first tent try there
   fails with "clearings are shared ground".
4. **The tent is explained four times in two minutes:** the hint, the welcome, the pitch hint and the frog.
   Each is fine; together the welcome repeats the hint almost word for word, keys included. NPCs saying
   "Press A and choose Pitch your tent here" is the only place a townsperson names a key.
5. **Cook isn't in the A menu yet:** #359 adds the server action and the frog's answer ("press A: Cook"),
   but the client has no Cook entry or "cooked" note. The frog would explain something players can't do.
6. **"Bernardo's stand" before anyone knows Bernardo:** fine for the shy reveal (his stand and paper exist,
   he doesn't), but the refusal is the first place a new player hears his name. The map names it too, so
   they can find it.
7. **Sleep says "reload the page to wake"**: the one line that steps out of the world. "Come back any
   time; you'll wake here." says the same thing more gently.
8. **The frog's hunting answer** ended in a garbled sentence ("Hunt one look too much, red crests say,
   …"). Fixed here.
9. **Hank's two "yours now"s**: if Hank isn't the welcomer, the welcome says "Find Simone" and a minute
   later Hank arrives with the knife. That's good pacing, not a clash.

## 11. Who fixes what
| # | Owner | Where | Suggestion |
|---|---|---|---|
| 1 | PM → client (Azia approved the text) | src/ui/notices.ts:24–45 | either hold the /w and gossip lines until they ship, or ship whisper first |
| 2 | client | src/ui/creation/flow.ts:411 | "{name}, at the riverbank." or the real time of day |
| 3 | backend2 | #386 src/sim/welcome.ts `freePlace` | skip clearings (`arrival`, `clearing`), never fall back to "the river" |
| 4 | PM: keep or trim (characters' lines in #386) | content/cast/*.json `welcome` | optional: shorter welcomes that point at the hint ("Your kit's in your pack. Find a dry spot, away from the clearings") and leave the keys to the hints and the frog |
| 5 | client (+ backend2) | src/ui/actions.ts, src/ui/survival.ts | a Cook entry and a "You cook …" note before #359's frog answer goes live |
| 7 | client | src/ui/pitch.ts:144–145 | "Goodnight. You sleep in your tent. Come back any time; you'll wake here." |
| 8 | characters (this PR) | content/cast/frog/help.json `hunting` | fixed |
