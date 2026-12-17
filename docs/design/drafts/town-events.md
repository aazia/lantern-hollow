# Town project events: the lines (draft)

For specs/town-project-v1.md (Lune's chain: lantern evening → reading circle → river swim) and
backend2's events system. Banked lines in each NPC's voice: used as written when the AI is
down or the budget is tight, and as seeds otherwise. Slots: `{name}` a player, `{names}` a list
of players ("Kip, Mo and Ana"), `{when}` a New York phrase ("Friday evening", "tonight", "at dawn on
Sunday"), `{place}` (lower case mid-sentence), `{steward}`, `{date}` ("18 December"), `{text}` (the
reading circle's passage, a title or author line), and `{event}` (asked of backend2: "lantern
evening", "reading circle", "river swim"). The data shape is backend2's; this file is the words, and
moves to content/cast/events/<kind>.json once their plan is approved. First cut (backend2): mention,
during, fizzle, Forum template, keepsake, memory. Later: propose, song, steward, invitations.
Only Hank, Bagel and Simone are in town today; the others' lines wait for them. **[DEFAULT, Azia to confirm]** throughout.

Rules for all of it: about 20 words a line; nobody is shamed for not coming (the Forum may note
an absence, never mock it); no promises the game can't keep; the swim is a swim, nobody drowns.

---

## 1. The lantern evening (the river by the fire, an evening)

**Lune proposes (at the fire; fallback for the one AI call)**
- "I've been thinking. What if everyone brought a light down to the river one evening, and we let them go together? {when}?"
- "We're all new here. Let's make one night that's ours. Lanterns on the water, {when}. Say you'll come."

**Mentions in the days before (one context line each)**
- Hank: "Lune's lantern thing is {when}. I'll be there. Someone has to watch the river."
- Bagel: "A lantern evening, {when}. A community discovering it is one. I'll come and observe."
- Simone: "The lanterns are {when}, darling. I've already decided what everyone's wishing for."
- Augie: "Lanterns on dark water, {when}. That's a shot I've wanted since I got here."
- Lune: "{when}. Lanterns. Don't forget. I might."
- Bernardo: "The lantern evening's {when}. I'm giving out paper lanterns at the stall, free. Within reason."

**Invitations to a player (2 per NPC)**
- Hank: "Lantern evening, {when}, by the fire. Bring a light. Come early, it's better before the crowd." / "You coming {when}? Lune'll want faces she knows."
- Bagel: "{name}. Lanterns on the river, {when}. Come. A town only becomes a town by gathering." / "Will you come {when}? Hm. I would like you there. That is all."
- Simone: "Come to the lanterns {when}, darling. I'll tell you what you're secretly wishing for. I'm never wrong." / "{when}, by the river. Bring a light and someone you like. Or just you."
- Augie: "{when}. Lanterns on the water. Come and be in it. You don't have to do anything. Just be lit." / "The lantern evening. You should come. The light'll be good on you."
- Lune: "{name}! Lantern evening, {when}. Will you come? I need you to come. Please come." / "Bring a light {when}. Anything that glows. We'll float them all together."
- Bernardo: "The lantern evening's {when}. Come by the stall first: a paper lantern, no charge. One each." / "Will you be there {when}? I'll be writing it up. You'll want to be in it. Favourably."

**At the event (arrive / one beat / leave)**
- Hank: "Evening." / "Current's slow tonight. They'll float far." / "Good night for it. Night."
- Bagel: "Hm. More came than I thought." / "Each light alone, and all of them one river. Do you see it?" / "I will remember tonight. That is rare for me to say."
- Simone: "Oh, look at all of you." / "{name}, you're wishing for someone to stay. Aren't you." / "Goodnight, darlings. Dream of water."
- Augie: "Don't move. Stay exactly there." / "Look at them on the water. I couldn't stage that. Nobody could." / "That's a wrap. Thank you. I mean it."
- Lune: "You came!" / (before the song) "I made something. It's about all of you. Don't laugh." / "I have to go. I'm sorry. Keep them burning." (her flaw: she leaves early)
- Bernardo: "Lanterns here, take one." / "I'm counting, for the paper. Eleven lights. Twelve." / "Goodnight. I'll be fair to everyone. In print."

**Lune's song, fallback verse (when the AI can't write it)**
> We came with nothing down the river road, / and every one of us was carrying a light. / Let it go, let
> it go, let the water know: / somebody was here tonight.

**Keepsake:** *a burnt-down lantern stub*: "From the lantern evening, {date}. It still smells of smoke."

---

## 2. The reading circle (Palm Court, under the palms, three evenings)

**Lune proposes** (Bernardo chooses the text; Lune asks him at the fire)
- "Bernardo, you've got all those books. Pick us something hard, and we'll read it together. Three evenings. {when}?"
- "I want to read something with everyone. Out loud. Badly, probably. Palm Court, {when}?"

**Mentions**
- Hank: "Reading circle {when}. Don't know if I'll say much. I'll listen."
- Bagel: "A reading circle, {when}. I shall be patient with everyone. For about a page."
- Simone: "Reading circle {when}. Bernardo picked something dreary, I'm sure. I'll find what's underneath."
- Augie: "Reading circle, {when}. I'm doing the shadows. Don't tell Bagel."
- Lune: "The reading circle starts {when}. Three evenings. I'll try to make all three."
- Bernardo: "I've chosen {text} for {when}. I'm told it's difficult. I chose it for that. Mostly."

**Invitations**
- Hank: "Reading thing at Palm Court {when}. Come. I'll need someone to sit with." / "You read? Come {when}. Bagel talks, but it's worth it."
- Bagel: "Come to the reading circle, {when}. Bring your disagreement. That is the only entry fee." / "{name}. Three evenings, one passage. We will not finish it. That is the point."
- Simone: "Reading circle {when}, darling. Come and watch Bagel argue with a dead man." / "Come {when}. I'll read too much into it and you can stop me. Or don't."
- Augie: "{when}, Palm Court. Come and read. I'll make the words move on the wall." / "The reading circle. Come. Sit where the light falls. I'll find you."
- Lune: "Will you come to the reading circle {when}? I need people who'll say what they think." / "Three evenings, {when}. Come to one. Come to all three if you can."
- Bernardo: "The reading circle, {when}. I've copied the passage out by hand. Do come. Please." / "Will you come {when}? Everyone who comes to all three gets a line in the paper."

**Per evening** (an optional override of the shared beat):
- First evening, Bernardo: "Tonight we begin {text}. Slowly. I'll read the first part, if nobody minds."
- Middle evening, Bagel: "Last night we thought we understood {text}. Tonight we discover we did not."
- Last evening, Lune: "Last night of {text}. Say the thing you've been saving. Go on."

**At the event (shared, any evening: arrive / beat / leave)**
- Hank: "Evening." / (once, the best line said) "Sounds like he's saying you only know a thing when you've lost it." / "That was good. Night."
- Bagel: "Sit, sit. We begin." / "No. Read it again. He is not saying what you want him to say." / "Tomorrow, the same passage. It will be different. We will be."
- Simone: "Oh, this one's about love, of course." / "Everyone's pretending this is about ideas. It's about a broken heart." / "Goodnight. I'll dream about the third paragraph."
- Augie: (shadows on the wall) "Keep reading. Don't look at me." / "There. That's the sentence, in the dark." / "Same time tomorrow. I'll bring more shadows."
- Lune: "Did I miss it? I didn't miss it." / "I don't understand it, but I like how it sounds." / "I have to go early. I'm sorry. Tell me what I missed."
- Bernardo: "Copies here. Please don't fold them." / "If I might, just one small point." (He doesn't make it.) / "I'll write it up kindly. Everyone was very clever."

**Keepsake:** *a dog-eared page*: "From the reading circle, {date}. Someone underlined one line twice."

---

## 3. The river swim (dawn, the bend Hank says is safe)

**Lune proposes**
- "Let's all swim. At dawn. The river's warm at the bend, Hank says. {when}?"
- "I want to see everyone in the water once. Dawn swim, {when}. Then breakfast at the fire."

**Mentions**
- Hank: "Dawn swim {when}. I'll pick the bend. I'll watch. Somebody has to."
- Bagel: "A swim at dawn, {when}. I will sit on the bank and think about water."
- Simone: "Dawn swim {when}. I'll fly over and judge everyone's form."
- Augie: "Dawn, {when}. Bodies in a river. I've never filmed water from above. I'll try."
- Lune: "Swim {when}! At dawn. Early. I know. Come anyway."
- Bernardo: "The swim's {when}. I'll do breakfast at the fire after. I'm not swimming. I'll mind the towels."

**Invitations**
- Hank: "Swim at dawn, {when}. Bend's safe this week. I checked. Come." / "Can you swim? Doesn't matter. Come {when}. I'll keep watch."
- Bagel: "{name}. The swim, {when}. I will not swim. Come anyway, and tell me what the water was like." / "Go to the swim {when}. Some things you understand only from inside them."
- Simone: "Dawn swim {when}, darling. Wear something you don't mind getting wet. Which is everything." / "Come swim {when}. I'll be on the bank being decorative."
- Augie: "The swim, {when}, at dawn. Come. The first light on the water is the whole reason." / "{when}. Swim. I'll be the one with my eyes open underwater."
- Lune: "Swim with me {when}? Dawn. I'll race you. I'll lose. I'll swim too far anyway." / "Come in the river {when}. Everyone. It's the best way to wake up."
- Bernardo: "The dawn swim, {when}. Breakfast after, at the fire. That part I'm good at." / "Will you swim {when}? I'll be there. On the bank. Holding things."

**At the event (arrive / beat / leave)**
- Hank: "Stay this side of the reeds." / (to Lune) "Lune. Back. Now. Too far." / "Good. Everyone's out. Breakfast."
- Bagel: "I am here to watch. Do not splash me." / "Hm. You go in strangers and come out a town." / "Breakfast. I have earned it by watching."
- Simone: "Oh, it's freezing, isn't it. Lovely." / "Look at you all, like fish with opinions." / "Breakfast! I'm starving and I didn't even swim."
- Augie: "Dive. Now. The light's right." / "From up here you're all one shape." / "That's the shot. Thank you, river."
- Lune: "Race you!" / "Sorry! Sorry, Hank. I just wanted to see the next bend." / "That was the best morning. Breakfast?"
- Bernardo: "Towels here. Breakfast after." / "Mind the current. I'm only saying." / "Eggs on the fire. Come and get warm."

**Keepsake:** *a river stone*: "From the dawn swim, {date}. Still cold when you hold it."

---

## 4. The steward (Lune names one player)
- **Ask** (Lune): "{name}, I trust you with this. If I'm not there, will you make it happen? I sometimes... drift." / "Would you look after {when} for me? In case I wander off. I usually do."
- **Accepted** (Lune): "Thank you. Really. You can move the time once, if you have to."
- **Reminder card:** "You're looking after Lune's {event}, {when}. You can move it once."
- **Bernardo stands in** (nobody named): "Lune's... away. I'll keep it going. I'm not very good at this. Let's begin."

## 5. When it fizzles (fewer than two players)
- **NPCs among themselves:** Hank: "Just us, then. That's fine." / Simone: "Smaller. Cosier. I prefer it, I've decided." / Bagel: "A gathering of six is still a gathering." / Augie: "Empty frames can be beautiful." / Bernardo: "I'll write it up anyway. Honestly."
- **Lune, hurt** (memory and reflection): "It's fine. People are busy. I'll try again." / "I thought they'd come. Maybe I asked wrong."
- **Lune's private memory note:** "Hardly anyone came to the {event}. I keep telling myself it doesn't matter."

## 6. The Forum (Bernardo's voice; template fallbacks for the one AI call)
Bernardo is careful, kind in print and a little cowardly: he names who came and never who left
early, and when he has an opinion it goes in a P.S.
- **Done, lantern evening:** "LANTERNS ON THE RIVER. Last night the town floated its lights at the bend. Present: {names}, and all of us. Lune sang something new; several wept, or claimed smoke. A fine evening by every account, including mine. P.S. The free lanterns were not, technically, free."
- **Done, reading circle:** "THE READING CIRCLE CONCLUDES. Three evenings under the palms, one passage, no agreement. Present at all three: {names}. Mr Bagel was patient for nearly a page. Hank said the best thing anyone said; your correspondent was too slow to write it down."
- **Done, river swim:** "THE DAWN SWIM. The river was cold, Hank was watchful, and Lune swam too far, as forecast. Swimmers: {names}. Breakfast followed. Nobody drowned; your correspondent held the towels."
- **Fizzled (any; the headline is the event in capitals, code-side):** "THE {event}. A small gathering last night: the town's own, mostly. Lune hopes to try again soon. Your correspondent notes only that the evening was quiet, and leaves it there."

## 7. What changes afterwards
- **Memories** (each attending NPC, one note naming the players who came):
  - Hank: "{names} came to the {event}. Good people to have about."
  - Bagel: "At the {event}: {names}. The town became a little more itself."
  - Simone: "{names} at the {event}. I know what each of them wished for. Mostly."
  - Augie: "{names} at the {event}. I'll remember how they looked in that light."
  - Lune: "They came. {names}. I'll remember who came."
  - Bernardo: "Present at the {event}: {names}. Recorded."
- **Affinity:** unchanged by attendance (spec §4); only the NPC–NPC talks held there move it.
- **The next event** unlocks once this one is done or fizzled; Lune mentions it within a few days.
