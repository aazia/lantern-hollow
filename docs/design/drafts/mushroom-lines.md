# Mushrooms: names, Hank's lines and the requests, in voice (draft)

Draft by characters, 2026-12-16, for backend2's field guide (drafts/mushrooms.md). Everything is
**[DEFAULT, Azia to confirm]**. Hollow species only: no line names a real species or gives
real-world identification, dosing or preparation. Young players (13–17) share the hollow
(npcs.md §5.3b): where a line differs for them, it's marked **young**.

## 1. Names
The working names are good hollow names, so most stay. Two renames (a third, slumphat, went with
the melting hat, which Azia cut), for sound and for what the
mushroom does:

| # | Working name | Name | Why |
|---|---|---|---|
| 10 | Drip-shelf | **Waxshelf** | the strands look like candle wax, and they make wicks |
| 12 | Climbing greenlight | **Stairlight** | it climbs a trunk like steps, and you follow it at night |

All the others keep their working names (glowcap and hushcap keep their ids). The looks in the
guide are right as written; I have nothing to add.

**Item text fixes (items.json, for the data PR):**
- **bittercap:** "Grey and bitter. Fills you right up, and sometimes turns your stomach over. Hank
  can tell the bad ones."
- **hushcap**, the young version: "Deep violet, with no smell at all. Eat one and you'll feel sleepy
  and dizzy for a while." (The adult text stays.)
- Two Earth animals to swap (the hollow's animals are its own): **pillowcap** "like a cushion
  for a beetle" → "like a cushion for a capcrab"; **freckled shelf** "spotted like a fawn" →
  "spotted like a puffhopper's back".

## 2. Hank names it (one line per species)
He names it, says if it's safe, and adds one thing. Used as written when the AI is down, and as
his seed when it isn't.

1. **Glowcap:** "Glowcap. Safe. Raw's fine if you're hungry in the dark."
2. **Hushcap:** "Hushcap. Eat it and the hollow goes quiet. Not always kindly. Your call."
   **Young:** "Hushcap. Leave it. Makes you sleepy and sick."
3. **Beadtuft:** "Beadtuft. Safe. Pick the orange beads, leave the tuft to grow."
4. **Lacepipe:** "Lacepipe. Not for supper. Simone's got her uses for it. Ask her, not me."
   **Young:** "Lacepipe. Not food. Simone makes lace and blue dye from it."
5. **Nettlecrown:** "Nettlecrown. Don't touch it bare. Knife. It's medicine, if you know how."
6. **Velvet trumpet:** "Velvet trumpet. Good. Cook it slow and it's better than meat."
7. **Bluewart:** "Bluewart. Don't. White warts. At night you look twice."
8. **Jellylamp:** "Jellylamp. Safe, tastes of nothing. Better as a light than a meal."
9. **Violet shelf:** "Violet shelf. Safe. Take a few tiers. Leave the rest on the tree."
10. **Waxshelf:** "Waxshelf. Not food. The strands make good cord. Good wicks too."
11. **Stumpwisp:** "Stumpwisp. Don't eat the bulbs. Hang them up. They glow for days."
12. **Stairlight:** "Stairlight. Safe, sour. Follow them up a trunk at night. They know the way."
13. **Thinking gourd:** "Thinking gourd. Where'd you find that? Don't eat it. Bagel will want to see it."
14. **Veil lace:** "Veil lace. Not food. Simone knows what it's for. I'll leave that to her."
    **Young:** "Veil lace. Not food. Makes a dye like a rainbow, though."
15. **Lantern giant:** "Lantern giant. Too big to eat. When one falls, it's the best wood there is."
16. **Honey spire:** "Honey spire. Safe, sweet. Sticky fingers for an hour."
17. **Curlwisp:** "Curlwisp. Safe to handle. The tendrils twist into cord."
18. **Weeping knob:** "Weeping knob. Safe. The sap's glue. Mind your fingers."
19. **Dusk rockets:** "Dusk rockets. Safe. Purple fingers for a day after."
20. **Glass garden:** "Glass garden. Don't eat it. Just look. Little things live in there."
21. **Pockmark:** "Pockmark. Safe, holes and all. Don't mix it up with hushcap."
22. **Candleflame:** "Candleflame. Not food. Warm in your hand on a cold night."
23. **Speckled sweetcap:** "Sweetcap. Good eating. Pink spots, not white. Check twice."
25. **Ghostbulb:** "Ghostbulb. Not food. Good light. Some folk don't like the faces."

The four that already exist:
- **Lanterngill:** "Lanterngill. Safe. Filling. Tastes a bit of smoke."
- **Pillowcap:** "Pillowcap. Safe. Better cooked."
- **Bittercap**, a good one: "Bittercap. This one's fine. Show me the next one first."
  A bad one: "Bittercap. Don't."
- **Freckled shelf:** "Freckled shelf. Usually fine. This one is."

**Before Hank names it** (what a player sees for an unknown mushroom; lookalikes stay close on
purpose, so bluewart and sweetcap differ only in the spots, and hushcap and pockmark are both
violet):

| Species | Unknown name |
|---|---|
| glowcap | a small glowing blue mushroom |
| hushcap | a violet mushroom with three caps |
| beadtuft | a green tuft with orange beads |
| lacepipe | a tall blue pipe with a gold cup |
| nettlecrown | a hairy pink stalk with purple feelers |
| velvet trumpet | a pair of fuzzy mauve trumpets |
| bluewart | a teal mushroom with white warts |
| jellylamp | a cluster of glowing jelly caps |
| violet shelf | lavender shelves on a trunk |
| waxshelf | white shelves hung with waxy strands |
| stumpwisp | glowing bulbs on a red stump |
| stairlight | small green lights climbing a trunk |
| thinking gourd | a yellow-green gourd with pink heads |
| veil lace | a rainbow lace cap on a bent stalk |
| lantern giant | a giant red-capped mushroom with glowing gills |
| honey spire | a glossy yellow cone with a pink skirt |
| curlwisp | blue caps curling into tendrils |
| weeping knob | pink caps dripping sap from old wood |
| dusk rockets | tall crimson-purple cones |
| glass garden | a bubble with tiny mushrooms inside |
| pockmark | a violet mushroom pitted with holes |
| candleflame | flame-shaped orange tips |
| speckled sweetcap | a teal mushroom with pink spots |
| ghostbulb | pale blue bulbs with faces |
| lanterngill | a mushroom with glowing salmon gills |
| pillowcap | a soft pale lavender cap |
| bittercap | a grey mushroom |
| freckled shelf | a spotted bracket on an old stem |

**Not ready yet** (gated by friendship, guide §2): "Not sure I know you well enough to tell you
about that one. Come back." For the thinking gourd: "Ask me again when we've had a few more
talks."

**Twenty at once:** "That's a whole sack. Pick two you're curious about." / "I'm not a sorting
table. Two. Go on." / "Tip the rest back where you found them. They'll grow again."

**Something that isn't a mushroom:** "That's not a mushroom. That's a rock."

## 3. The requests
Each has an **ask**, a **thanks** on delivery and an **outcome** line. `{helpers}` is filled by
code with the settler names of who brought something, as the Forum credits them.

### R1. Lune and Augie: the song at the lantern evening (town)
- **Ask (Lune):** "I'm doing a lantern evening by the river. I need twelve lights. Jellylamps,
  stumpwisp bulbs, anything that glows. Augie's doing the staging, so it'll be very serious."
- **Ask (Augie):** "Five dusk rockets and some stairlight to mark the path. The audience should
  walk in through the light. That's the first shot. I mean the first moment."
- **Ask, winter (Lune):** "And one ghostbulb for the last verse, if anyone finds one."
- **Thanks (Lune):** "You brought light! Set it by the water. Thank you, really."
- **Thanks (Augie):** "Good. That's exactly the colour. Put it a little left. No, my left."
- **Outcome (Forum):** "The lantern evening. At dusk by the river, twelve lights brought by
  {helpers}. Lune sang; Augie stood very still at the back and mouthed the cues. It was a clear
  night. Several people cried and said it was the smoke. — B.S."

**The song: "Bring a Light"** (Lune sings; Augie speaks the second verse, low)

> I came in on the river road
> with nothing much to show.
> You put a little light in my hand
> and said, now you can go.
> I didn't go.
>
> *So bring a light, bring a light,*
> *set it down by the water.*
> *Everyone who carried one*
> *gets to stay a little longer.*
>
> (Augie, spoken) Wide on the river. Slow push in.
> Twelve small lights, and the faces round them.
> Hold it. Hold it. Don't cut.
>
> *So bring a light, bring a light...*
>
> (winter, with the ghostbulb) And one for whoever's not here tonight,
> pale as the morning frost.
> We'll keep it lit till the river freezes
> and say their name across.
>
> *So bring a light, bring a light,*
> *set it down by the water.*
> *Everyone who carried one*
> *gets to stay a little longer.*

**Dedication (spoken, before the song):**
- **Lune:** "This one's for {helpers}, who walked the light here. We'd be singing in the dark
  without you."
- **Augie:** "Also, the light is very good. I wanted that on the record."

### R2. Simone: the dream (personal; ADULTS ONLY; the scene is after launch)
Never offered to, mentioned to or hinted at with a young player. **The dream scene comes after
launch (Azia); in v1 adults can pick the lacepipes and veil lace and keep them for her**, and she
mentions it:
- **v1, the ask:** "If you find lacepipes at the glade pond, keep a few for me. Not to sell. One
  night, when the time's right, we'll eat them together by the water. I'll tell you everything
  first."
- **v1, when you show her some:** "You kept some. Good. Not yet. Soon. I'll know when."
- **v1, if asked what they do:** "They take you somewhere. Beautiful, strange, sometimes
  frightening. Not tonight. When we do it, I'll be right there."

After launch: Written honestly as a drug
experience (Azia): the hollow's species, the hollow's effects. Walking away ends it at any time,
and the wellbeing rule (§16.10) overrides everything.

- **Ask:** "Bring me three lacepipes from the glade pond. The summer ones, with the gold cups. Not
  to sell. We eat them together, at night, by the water. I want to show you where I go."
- **Ask, honest part (said with it):** "It's beautiful, and it's strange, and for a while it might
  frighten you. I'll be there the whole time. You can say no. I'll still adore you."
- **Ask, spring:** "Two veil lace from the high stones, the morning ones. Same pond. Same
  promise."
- **Thanks:** "You brought them. Come on, then. The pond's best when the moon is on it."

**The dream, beat by beat** (on-screen text, then Simone):
1. **Eating.** "They taste of nothing, then of pond water, then of something you have no word
   for." / Simone: "Lie back. Nothing happens for a while. Then everything does."
2. **Coming on.** "The colours start to run at the edges. The sound of the water slows until you
   can hear each drop land." / Simone: "There it is. Don't chase it. Let it come to you."
3. **The middle.** "The caps overhead breathe. The light in the gills turns into slow writing you
   can almost read. For a moment you can't tell which hand is yours." / Simone: "I come here when
   I can't remember why I stayed. It always tells me."
4. **A bad turn (sometimes).** "Something in the dark past the pond is too big and too quiet.
   Your heart is going very fast." / Simone: "Look at me. Only me. It's the lace, not the world.
   It passes. I'm not going anywhere."
5. **Coming down.** "It ebbs out slowly. Everything is ordinary again, a little too bright, and
   very tired." / Simone: "There. Back. Stay lying down a while; your legs will lie to you."
6. **Dawn.** "You wake by the pond at dawn, cold, hungry and hollowed out. Simone is asleep beside
   you, one hand still on your sleeve."
- **Walking away partway:** "Going? All right. Walk slowly, stay off the bridges, and come and
  find me when it's worn off."
- **Afterwards (a later talk, once):** "Do you remember the writing in the gills? I never can,
  afterwards. I just know it was kind."
- **Outcome:** no Forum item, ever: it's private. Simone remembers it, and the next morning the
  player is tired and hungrier (backend2's numbers).

### R3. Bernardo: candleflames round the market fire (town)
- **Ask:** "Six candleflames, if anyone finds them. I'd like a ring of them round the fire for
  the winter. People stay longer when their feet are warm."
- **Thanks:** "Thank you. Set it by the stones. Mind the stew."
- **Outcome (Forum):** "**A warmer fire.** Six candleflames, brought by {helpers}, now ring the
  market fire. They will last the winter, or so the Weather Desk hopes. — B.S."

### R3b. Bagel: a commons bed by the well (town)
- **Ask:** "Four spore-pinches. I want a glowcap bed by the well that belongs to nobody. Anyone
  picks. Property is a stage. Let's see what comes after it."
- **Thanks:** "Good. Plant it yourself, then it's partly yours, which is the point. And also not."
- **Outcome (Forum):** "**A bed for everyone.** A glowcap bed by the well, planted with spores
  from {helpers}, belongs to nobody, Bagel says, and so to all of us. Please take only what you
  need. — Ambrose Quill"

### R4. Hank: mending the old wooden bridge (town, repair)
- **Ask:** "Old bridge is going. I need six waxshelf strands, three of weeping-knob sap and two
  gill-flakes off a lantern giant. Bring what you can."
- **Thanks:** "Good strands. Hold this end. Pull when I say."
- **Outcome (Hank):** "There. She'll hold. Walk it slow the first time."
- **Outcome (Forum):** "**The old bridge, mended.** Hank, with {helpers}, has relashed the old
  wooden bridge. The flakes in the lashings glow at night. Nobody fell in. — B.S."

### R4b. Other repairs of the same kind (town, repair)
- **The well rope (Hank):** "Well rope's fraying. Strands and a bit of sap. Won't take long."
  / Outcome: "New rope. Don't let it run when you drop the bucket."
- **The Forum board (Bernardo):** "The board's coming apart at the corners. Some sap and a few
  strands, and I can pin things again without them blowing to the river." / Outcome: "Thank you.
  It's straighter than I am now."
- **A tent wall after a storm (Hank):** "Storm took your wall? Bring strands. I'll show you the
  stitch." / Outcome: "It's not pretty. It'll keep the rain out."
- **Worn again, a season later (Hank):** "Bridge needs doing again. Things wear. That's fine."

### R5. Bagel: the reading-circle supper (town)
- **Ask:** "A reading circle, at the fire. We need supper or nobody comes, which says something
  about people. Velvet trumpets, a share of violet shelf, honey spires if the season's right."
- **Thanks:** "Bernardo will make something of it. Stay for the reading. You helped; you're
  obliged to argue."
- **Outcome (Bagel, at the circle):** "Eat first. Then we read one page and argue about it until
  the fire goes out."
- **Outcome (Forum):** "**The reading circle.** Supper by Bernardo from mushrooms brought by
  {helpers}. Bagel read one page. Opinions were held. — B.S. P.S. The stew was the best part."

### Later (one or two lines each)
- **R6, cordmaking (Hank):** "Bring me waxshelf strands. I'll show you how to twist cord. Takes a
  while to get it right." / "That'll hold. You've got the hands for it."
- **R7, violet ink (Bernardo):** "A few violet shelves, if you see them. I'd like to print an
  issue in violet. Just once." / "It's very purple. I'm delighted."
- **R8, the thinking gourd (Bagel):** "If you ever find the thinking gourd, bring it to me whole.
  I want to know what it thinks." / "Hm. It thinks slowly. Like me." (Augie also wants it, to
  film the light through it; the director can make that a quarrel.)
- **R9, capwood building (Hank):** "A lantern giant came down by the grove. That's a house in
  there, if we cut it right. Need hands." / "Stand back. Good. Now we've a roof."

## 4. The mycelium (v1: over-picking and flushes; Azia, 2026-12-16)
Draft lines ahead of backend2's plan; the keys and placeholders follow whatever they build.
`{place}` is where the flush began; `{days}` a word (see below). Nothing here is adult content,
so young players get the same lines, with one rule: **never point a young player toward an
adult-only species** (lacepipe, veil lace).

**Hank's lines, as backend2 will load them** (content/cast/mushrooms/hank.json, in their mycelium
PR; at most one over-picking line a day; `{days}` is a word: today, yesterday, two days back,
three days back):
- **overpick.last** (you took the last cap from a patch): "Last one? Leave the last one." / "You
  took the last cap off that patch. Leave one next time. It's how they come back."
- **overpick.again** (three or more patches stripped in a day): "You stripped the whole stand. The
  ground'll remember that." / "That's another patch bare. Leave some. They talk to each other
  under there, and you just told them something."
- **overpick.recovering** (asking about a resting patch): "That patch is resting. Somebody
  stripped it. Give it a few days." / "Those are coming back slow. Pick lighter there."
- **flush:** "Flush started by {place} {days}. It's spreading out from there." / "They came up by
  {place} {days}. Walk out from there and you'll find more." / "There's a flush on. Began by
  {place} {days}. Follow it outward."
