# Mushrooms of the hollow: field guide and picking loop (DRAFT)

Status: answered by Azia (2026-12-16). Lead: backend2. Names and lines: characters (#294,
`docs/design/drafts/mushroom-lines.md`). Look: visuals.
Nothing here is in the game yet. Data (`content/rules/fungi.json`, items in `content/items.json`), the A-key wiring
and the tent frog's help come after approval, as separate changes.

Source: Azia's board, `~/Desktop/Mushroom Inspiration.rtfd/` (16 images, third-party, **references only**; never
copied into the game). Every image gets at least one species; the fantasy sheet (558243669) gets one row for each of
its 10 mushrooms. A local contact sheet shows each species beside its picture:
`/Users/applecider/Desktop/mushroom-field-guide.html` (not committed).

**Hollow species only.** Some sources are photos of real fungi. These are the hollow's species on another world:
the guide never names a real species, and never gives real-world identification, dosing or preparation. Nothing in
it is advice about real mushrooms.

**Launch is adults only (18+, Azia, #314).** The **[adult]** tags, and what young players would get instead, stay in
this guide and in the data in case younger players are ever let in; nothing young-only is being built. The
content-level system is backend1's.

## How to read a row

- **Names are working names.** The characters session renames them; nothing Earth-branded.
- **Size:** you are no taller than a blade of grass, so "knee-high" means knee-high to you.
- **Seasons** follow real New York months. Winter is Dec–Feb, spring Mar–May, summer Jun–Aug, autumn Sep–Nov.
- **Rarity:** common (most walks), uncommon (most days, if you look in the right place), rare (a few times a month),
  very rare (a handful of times a year, a story when it happens).
- **"Stands"** is how long it lasts in the ground before it rots. **"Keeps"** is how long it lasts once picked
  (stale, then rotten, like today's food).
- **Hunger** is on today's scale: glowcap 10, pillowcap 14, lanterngill 18, bittercap 30. A full day's eating is about 100.
- **Fits look.png:** how well it suits the target look (teal haze, amber light, lavender caps, salmon-orange gills,
  pale stems, coral and violet). Good / Okay / Weak, so Azia can cut.
- **v1 / later:** eating, glow you carry, risk and trading are v1. Dyes, medicine, crafting and building are
  after launch (building is not in v1), but each row still says what they will be.
- **Places** are today's (riverbank, meadow, cap litter under the giant mushrooms, the reef) plus three from Azia's
  boards (visuals' names): **the glade pond** (`glade-pond`, wade only), **the dark grove** (`dark-grove`, the darker
  wooden back part of the map round the wishing well and bridge B3) and **the old logs and wooden bridges**:
  wood-only species grow on bridge B2 (`b2-planks`, the overgrown detailed-wood one Azia chose) and on the new mossy
  logs that come with the hills and grove work.

## At a glance

| # | Working name | Image | Where | Rarity | When | Main use | Fits |
|---|---|---|---|---|---|---|---|
| 1 | Glowcap (exists) | 12.37.17 | old wood, cap litter | common | all year, best at night | food, faint light | Good |
| 2 | Hushcap (exists) | 12.35.52 | mossy ground in shade | uncommon | autumn–winter | strange food (risky) | Good |
| 3 | Beadtuft | 12.36.17 | wet stones, river edge | uncommon | spring–autumn | food, orange dye | Good |
| 4 | Lacepipe | 12.36.13 | fairy glade pond | rare | summer nights | glow, blue dye, lace | Good |
| 5 | Nettlecrown | 12.36.09 | meadow edge | uncommon | late spring–summer | danger, medicine | Okay |
| 6 | Velvet trumpet | 12.36.05 | mossy logs only | uncommon | autumn–winter | good cooked food | Good |
| 7 | Bluewart (poison) | 12.37.59 | under giant mushrooms | uncommon | autumn | poison, blue-green dye | Good |
| 8 | Jellylamp | 12.35.57 | rotting wood, wet | uncommon | all year, nights | light, mild food | Good |
| 9 | Violet shelf | 12.37.50 | living giant stems | common in season | autumn–early winter | big food harvest, violet dye | Good |
| 10 | Waxshelf | 12.36.55 | dark grove trunks | rare | winter, foggy days | cord, wicks | Okay |
| 11 | Stumpwisp | 12.35.30 | red stumps, dark grove | uncommon | all year, night | light | Good |
| 12 | Stairlight | 12.36.37 | dark grove trunks | uncommon | summer–autumn nights | light, green dye | Okay |
| 13 | Thinking gourd | 12.36.28 | deep dark grove | very rare | late winter | knowledge, medicine | Weak |
| 14 | Veil lace | 2f1d54 | moss on high stones | rare | spring mornings | lace, rainbow dye | Good |
| 15 | Lantern giant (variety) | 12.33.12 | among the giants | rare (as a new giant) | grows over years | building wood, light | Good |
| 16 | Honey spire | sheet 1 | sunny meadow | uncommon | summer | sweet food | Okay |
| 17 | Curlwisp | sheet 2 | riverbank reeds | uncommon | spring | glow, cord | Okay |
| 18 | Weeping knob | sheet 3 | old stumps | rare | autumn–winter | glue, food | Okay |
| 19 | Dusk rockets | sheet 4 | cap litter | uncommon | autumn evenings | food, purple dye | Good |
| 20 | Glass garden | sheet 5 | fairy glade | very rare | midsummer | wonder, a keepsake | Good |
| 21 | Pockmark | sheet 6 | cap litter, shade | common | all year | food | Good |
| 22 | Candleflame | sheet 7 | warm stones, near fires | rare | winter | warmth, light | Good |
| 23 | Speckled sweetcap (edible twin) | sheet 8 | under giant mushrooms | uncommon | autumn | good food | Good |
| 24 | ~~Melting hat~~ (cut) | sheet 9 | — | — | — | — | — |
| 25 | Ghostbulb | sheet 10 | dark grove, by the well | rare | winter nights | light, unease | Good |

The four existing mushrooms not tied to an image (lanterngill, pillowcap, bittercap, freckled-shelf) stay as they are.

**Lookalike pairs** (the core of the risk):
- Bluewart (#7, poison) and Speckled sweetcap (#23, good food) grow in the same place in the same months. You tell
  them apart by the spots: white warts versus pink spots, which is hard to see at night.
- Hushcap (#2) and Pockmark (#21): both violet. Pockmark is safe; hushcap is not always kind.

**Every month has something.** Winter (now) has glowcap, hushcap, velvet trumpet, jellylamp, violet shelf (early),
waxshelf, stumpwisp, the thinking gourd (late), weeping knob, pockmark, candleflame and ghostbulb.

## The species

Each species answers Azia's five questions in the same order: **where**, **how rare**, **how many in one place**,
**when and for how long**, and **what it's for** (eating, light, dye, medicine, danger, crafting, building).

### 1. Glowcap (exists) — 12.37.17
Small blue glassy caps on a thin pale stem, and round blue buttons when young.
- **Where:** cracks in old wood and in the cap litter under the giants.
- **How rare:** common.
- **How many:** clusters of 3–8, a hand apart; a patch every 20–30 m.
- **When:** all year; easiest to find at night, when it glows. Stands 4 days. Keeps 2 days fresh, rotten by day 5;
  it goes dark as it goes off (a free freshness check).
- **For:** raw food (hunger 10), a little sweet. A faint light if you carry a few. Grows from a spore-pinch in a garden (exists).
- **Wanted by:** nobody in particular; it's everyday food. Hank names it for you first, as a lesson.
- **Fits look.png:** Good.

### 2. Hushcap (exists) — 12.35.52
Three violet caps forked from one pale lilac stem.
- **Where:** shaded mossy ground under the giants, never in sun.
- **How rare:** uncommon.
- **How many:** usually one forked stem alone, sometimes 2–3 within a step.
- **When:** autumn and winter (Oct–Feb). Stands 3 days. Keeps 1 day, rotten by day 3.
- **For:** risky food (hunger 12; risk 0.5): the hollow goes very quiet for a while **[adult]**; for young players it
  only makes you sleepy. Later: a deep violet dye.
- **Wanted by:** Hank won't name it lightly: he tells you what it is and what it does, and that's all.
- **Fits look.png:** Good (the lavender caps).

### 3. Beadtuft — 12.36.17
A pale green, soft tuft like a sea anemone, every strand ending in an orange bead.
- **Where:** on wet stones at the river's edge and in the reef shallows; needs splash.
- **How rare:** uncommon.
- **How many:** 1–3 tufts on a stone; a good stone every 40–60 m of bank.
- **When:** spring to autumn (Apr–Oct). The beads ripen over a day and fall into the water at dusk. Stands 5 days.
  Picked beads keep 1 day (they dry out).
- **For:** beads raw as a snack (hunger 6 each pinch, tart). Later: a bright orange dye. Fish and capcrabs eat the
  fallen beads (ecology hook).
- **Wanted by:** Lune and Augie, for the song's stage (R1).
- **Fits look.png:** Good (salmon-orange on teal water).

### 4. Lacepipe — 12.36.13
Tall pale-blue pipes with a lace-like net skin, each with a golden scalloped cup on top.
- **Where:** the fairy glade, around the little pond; ankle-deep in damp moss.
- **How rare:** rare.
- **How many:** a stand of 5–12 pipes, packed close (a pipe's width apart); one stand in the glade at a time.
- **When:** summer nights (Jun–Aug). The cups open after dusk and glow gold until sunrise. Stands 3 nights.
  Picked, it glows for 12 hours, then dries and **keeps for 30 days** (dark, papery, still good for Simone later).
- **For:** a good light. Not food: eaten alone it tastes of nothing and fills nothing. One of Simone's dream mushrooms:
  **[adult]** pickable and keepable in v1, for her dream later (R2, after launch); young players can't pick it. Later: the net skin peels into **lace**
  (for clothes and lanterns) and gives a pale blue dye.
- **Wanted by:** Simone, for the dream by the pond (R2, after launch). In v1 she mentions she'll want some someday.
  Picking a whole stand annoys her.
- **Fits look.png:** Good.

### 5. Nettlecrown — 12.36.09
A coral-pink stalk covered in fine stinging hairs, topped by yellow beads and purple feelers.
- **Where:** the edge of the meadow, where it meets the cap litter.
- **How rare:** uncommon.
- **How many:** loose groups of 2–5, a step or two apart.
- **When:** late spring and summer (May–Aug), opening in the afternoon. Stands 4 days. Keeps 2 days.
- **For:** **danger:** picking it bare-handed stings (a small health or comfort hit; v1). With the knife you can cut
  the crown cleanly. Cooked crowns are edible (hunger 12). Later: **medicine**, a salve against stings and the
  bittercap's stomach-turn.
- **Wanted by:** Hank, cut cleanly with the knife, for his salve (later).
- **Fits look.png:** Okay (the purple feelers are louder than our palette).

### 6. Velvet trumpet — 12.36.05
Two mauve trumpets with a soft fuzzy skin, the stem thick and pale at the foot.
- **Where:** **wood only:** mossy fallen logs, the old wooden bridges, and stumps.
- **How rare:** uncommon.
- **How many:** pairs or threes, a hand apart; a log carries 1–3 groups.
- **When:** autumn and winter (Oct–Feb), coming up after rain. Stands 6 days. Keeps 3 days, rotten by day 7.
- **For:** food, poor raw (hunger 8) and very good cooked (hunger 26, in a broth or roasted). Later: the fuzz is
  felted into soft wicks and padding.
- **Wanted by:** Bagel, for the reading-circle supper (R5).
- **Fits look.png:** Good.

### 7. Bluewart (POISON) — 12.37.59
A teal-blue cap covered in white warts, with a pale stem, a ring and a cup at the foot.
- **Where:** the cap litter under the giant mushrooms, in the same places as its twin, the Speckled sweetcap (#23).
- **How rare:** uncommon.
- **How many:** 1–3 together, often growing right beside sweetcaps.
- **When:** autumn (Sep–Nov). Stands 7 days (it lasts suspiciously well). Keeps 5 days.
- **For:** **poison, and it can kill** (Azia). Eating one makes you very ill (a large hunger and health hit). It
  kills (§16.6) if you eat **3** (counted over a day), or if you eat **one while already weak** (near death or low
  health). Cooking does not help. Later: a blue-green dye (safe to handle), and trap bait.
- **Wanted by:** nobody. Hank will ask if you've been picking near the sweetcaps.
- **Fits look.png:** Good.

### 8. Jellylamp — 12.35.57
Three clear, jelly-like caps glowing yellow-green, on stems that fade from gold to pink, rising from a green moss foot.
- **Where:** on wet, rotting wood: fallen stems, the bottoms of logs, under the bridges.
- **How rare:** uncommon.
- **How many:** 2–4 from one foot; feet scattered a few metres apart along a log.
- **When:** all year, but it only lights up at night and after rain. Stands 3 days. Keeps 1 day (it slumps).
- **For:** **light**: a carried jellylamp lights your feet for the night. Edible but thin (hunger 5). Later: a lamp
  jelly that sets into a lamp.
- **Wanted by:** Lune, for the lantern evening (R1).
- **Fits look.png:** Good.

### 9. Violet shelf — 12.37.50
Tier after tier of lavender shelves, layered up a living trunk.
- **Where:** the stems of living giant mushrooms and the big trees of the dark grove.
- **How rare:** common in its season, absent otherwise.
- **How many:** big: 20–60 shelves climbing one trunk, and only one or two trunks in a district carry them at once.
- **When:** autumn to early winter (Sep–Dec). A trunk flushes all at once and stands 8 days. Picked shelves keep
  3 days fresh.
- **For:** the hollow's **harvest mushroom:** good food (hunger 16 raw, 24 cooked) in quantity; a whole town can eat
  from one trunk. Later: a strong violet dye; dried shelves keep for weeks.
- **Wanted by:** Bagel, for the reading-circle supper (R5); Bernardo, for Forum ink (later, R7).
- **Fits look.png:** Good (it is the lavender of the caps).

### 10. Waxshelf — 12.36.55
Wide white shelves on a trunk, hung with long white strands like candle wax.
- **Where:** the dark grove only, on old trunks, in fog.
- **How rare:** rare.
- **How many:** one trunk at a time carries 8–15 shelves.
- **When:** winter (Dec–Feb), coming up on foggy mornings. Stands 10 days. Strands keep for weeks (they dry rather
  than rot); shelves keep 2 days.
- **For:** not good food (chewy; hunger 6). The strands are the point. Later: **cord and rope** (lashings, nets,
  snares), and **wicks** for lamps and candles.
- **Wanted by:** Hank, for the bridge (R4) and to teach cordmaking (later, R6).
- **Fits look.png:** Okay (the white strands want a little warm rim light to belong).

### 11. Stumpwisp — 12.35.30
Thin teal stems rising from a coral-red stump, ending in clear blue-green bulbs that glow with floating specks.
- **Where:** red, hollowed stumps in the dark grove and at the edges of the cap litter.
- **How rare:** uncommon.
- **How many:** 4–8 stems from one stump; one stump every 50–80 m.
- **When:** all year, glowing only at night. The stems last a season; a bulb picked regrows in 2 days. Picked bulbs
  glow for 1 night and then go out.
- **For:** **light** (the best carried light in v1). Not food. Later: bulbs in a jar make a lantern.
- **Wanted by:** Lune, for the lantern evening (R1).
- **Fits look.png:** Good (teal glow on red is the whole palette).

### 12. Stairlight — 12.36.37
Small bright-green glowing caps climbing a dark trunk in a winding line.
- **Where:** the dark grove, on dead standing trunks.
- **How rare:** uncommon.
- **How many:** 20–40 caps strung up one trunk; a few such trunks in the grove.
- **When:** summer and autumn nights (Jun–Nov). Stands 4 days. Picked caps glow for a few hours and keep 1 day.
- **For:** **light**, and a path marker (people leave a cap on a stone to show the way home). Not food (bitter,
  hunger 3). Later: a green dye.
- **Wanted by:** Augie, to mark the stage path (R1).
- **Fits look.png:** Okay (pure green is outside our palette; tint it teal-lime).

### 13. Thinking gourd — 12.36.28
A yellow-green gourd-shaped body sprouting many long stalks, each topped with a small pink, folded head like a brain.
- **Where:** deep in the dark grove, alone, in the same spot it was the year before.
- **How rare:** very rare.
- **How many:** one. Ever, as far as anyone knows, in one place at a time.
- **When:** late winter (Feb–Mar). It stands for weeks. A head picked keeps 1 day.
- **For:** **knowledge** and **medicine**. Eating a head is risky and strange (a hushcap-like effect, stronger) **[adult]**; for young
  players it only turns your stomach. The
  director could use it as a story moment: Bagel and Augie both want it for very different reasons. Later: medicine
  for the worst sicknesses. Not food in any sensible amount.
- **Wanted by:** Bagel, who wants to know what it thinks (R8, later).
- **Fits look.png:** Weak (yellow-green and pink brains read alien, not cosy). Azia may want to cut it or tone it
  towards lavender.

### 14. Veil lace — 2f1d54
Bent pale stalks, fringed with fine hairs, each topped by a cap that is only an open lace net in rainbow colours.
- **Where:** on moss on high stones and the tops of old logs: places that catch the first sun.
- **How rare:** rare.
- **How many:** 2–4 from one mossy patch.
- **When:** spring (Mar–May) mornings. The lace opens at dawn and collapses by noon. Picked lace,
  pressed flat, **keeps for 30 days**.
- **For:** a gift: NPCs love being given one (Simone above all). One of Simone's dream mushrooms: **[adult]**
  pickable and keepable in v1, for her dream later (R2, after launch); young players can't pick it. Later: **lace** for clothes, and a rainbow dye. Not food.
- **Wanted by:** Simone, for the dream by the pond (R2, after launch); in v1 she mentions she'll want some someday.
- **Fits look.png:** Good.

### 15. Lantern giant (a giant variety) — 12.33.12
A giant mushroom, 9–12 m tall, with a broad brown cap, glowing teal veins in its gills, and a twisted, root-footed trunk.
Shape cue only: the source is another studio's game art, so we design our own.
- **Where:** among the existing giant mushrooms. One of the giants, not a pickable.
- **How rare:** rare as a new giant; a district has one or two.
- **How many:** one.
- **When:** grows over years; its gills glow brightest on winter nights. It drops gill-flakes after storms.
- **For:** gill-flakes are a light and a dye (teal). Later: **building.** A fallen lantern giant gives **capwood**,
  the main building timber for mushroom houses (survival.md §16.2 look), which keeps its glow in its grain.
- **Wanted by:** the town, for building (later); its fallen flakes for the bridge (R4).
- **Fits look.png:** Good (it is look.png's giant, with teal instead of salmon gills).

### From the fantasy sheet (558243669), one per mushroom

The sheet is bright cartoon art; every one of these needs repainting in our hand-painted style.

#### 16. Honey spire — sheet top row, 1st (yellow cone)
A tall glossy yellow cone on a pink, skirted foot.
- **Where:** the sunny meadow.
- **How rare:** uncommon.
- **How many:** one or two, standing apart.
- **When:** summer (Jun–Aug), opening at noon. Stands 3 days. Keeps 2 days.
- **For:** sweet food (hunger 14); cooked with berries, it's a treat (gift value).
- **Wanted by:** Bagel, for the reading-circle supper (R5).
- **Fits look.png:** Okay (the yellow wants to be amber).

#### 17. Curlwisp — sheet top row, 2nd (blue curling caps)
Blue cap tips that curl into tendrils, on twisting red stems.
- **Where:** among the riverbank reeds.
- **How rare:** uncommon.
- **How many:** 3–5 from one root.
- **When:** spring (Mar–May). Stands 4 days. Keeps 2 days.
- **For:** a soft glow, and food (hunger 8). Later: the dried stems twist into cord.
- **Wanted by:** Simone, as a gift; nobody asks for it.
- **Fits look.png:** Okay.

#### 18. Weeping knob — sheet top row, 3rd (pink drips on a brown knob)
Pink caps that drip a sticky sap, growing out of a brown, pitted knob of old wood.
- **Where:** very old stumps.
- **How rare:** rare.
- **How many:** 3–4 caps on one knob.
- **When:** autumn and winter (Oct–Jan). Stands 10 days. Caps keep 2 days; the sap keeps weeks.
- **For:** food (hunger 10). Later: the sap is **glue** for building and mending.
- **Wanted by:** Hank, for the bridge (R4).
- **Fits look.png:** Okay.

#### 19. Dusk rockets — sheet top row, 4th (tall purple cones)
Three tall cones shading from crimson to purple, on short orange feet.
- **Where:** the cap litter.
- **How rare:** uncommon.
- **How many:** a group of 3–5, close together.
- **When:** autumn evenings (Sep–Nov). They come up at dusk and stand 2 days. Keep 2 days.
- **For:** food (hunger 15 cooked). Later: a purple dye.
- **Wanted by:** Augie, for the song's stage (R1).
- **Fits look.png:** Good.

#### 20. Glass garden — sheet top row, 5th (orange tiers under a glass dome)
Orange trumpet-tiers topped by a clear bubble dome, with tiny mushrooms growing inside the bubble.
- **Where:** the fairy glade.
- **How rare:** very rare.
- **How many:** one.
- **When:** midsummer (late June to July). Stands 5 days; the bubble pops if you pick it, but a picked one keeps as
  a keepsake.
- **For:** wonder. A **keepsake** you can place in your tent (v1 if tent décor lands, else later). Not food.
- **Wanted by:** Simone, who would rather it stayed where it is. Bringing her one is a mistake she remembers.
- **Fits look.png:** Good (glass under moss is in style: Azia loves the moss-covered glass bottle house for the Upper
  Years; visuals).

#### 21. Pockmark — sheet bottom row, 1st (purple pitted cap)
A dark-violet cap pitted with holes, on a pale stem that glows faintly blue, with one or two small ones beside it.
- **Where:** shady cap litter.
- **How rare:** common.
- **How many:** 2–3 together; very common.
- **When:** all year. Stands 4 days. Keeps 2 days.
- **For:** everyday food (hunger 12). Safe. Its lookalike worry is hushcap (#2).
- **Wanted by:** nobody in particular; it's everyday food.
- **Fits look.png:** Good.

#### 22. Candleflame — sheet bottom row, 2nd (flame-shaped clusters)
Orange and gold flame-shaped tips rising from a teal, swirled base.
- **Where:** warm stones, near the communal fire and Bernardo's stand.
- **How rare:** rare.
- **How many:** one cluster of 5–7 flames.
- **When:** winter (Dec–Feb). Stands 6 days. Keeps 2 days.
- **For:** **warmth and light**: it is warm to the touch. Edible but spicy (hunger 10). Later: a slow fire-starter.
- **Wanted by:** Bernardo, for the market fire on public ground (R3).
- **Fits look.png:** Good (warm amber flame on stone is look.png's amber light pools; visuals).

#### 23. Speckled sweetcap (the edible twin) — sheet bottom row, 3rd (teal cap, pink spots)
A teal cap with pink spots on a striped, swollen, pink-orange foot.
- **Where:** under the giants, in the same places as the bluewart (#7).
- **How rare:** uncommon.
- **How many:** 1–3 together, often among bluewarts.
- **When:** autumn (Sep–Nov). Stands 4 days. Keeps 3 days.
- **For:** **very good food** (hunger 22 raw, 30 cooked), the reward that makes the risk worth taking.
- **Wanted by:** Bernardo buys them, but only after Hank has named them for you.
- **Fits look.png:** Good.

#### 24. Melting hat (characters: slumphat) — CUT (sheet bottom row, 4th)
Cut by Azia's choice to shorten the list (2026-12-16). The honey spire (#16) has no poison twin. The number stays
unused so the other numbers don't move.

#### 25. Ghostbulb — sheet bottom row, 5th (blue bulbs with faces)
Pale blue bulbs with dark hollows like faces, on a twisting purple trunk.
- **Where:** the dark grove, near the well.
- **How rare:** rare.
- **How many:** one trunk with 4–6 bulbs.
- **When:** winter nights (Dec–Feb). Stands a season; picked bulbs keep one night.
- **For:** a cold light. Unsettling to carry (NPCs comment). Later: something for the well.
- **Wanted by:** Lune and Augie, for the song's last verse (R1).
- **Fits look.png:** Good.

## The picking loop

Mushroom picking should be a big, everyday part of the game: a reason to walk, to come back at night, to learn, and
to talk to the people who know.

### 1. Find (v1)
- Each species is a **mushroom spot** on the map (like today's A-key nodes), placed in its habitat. A spot shows
  mushrooms only in its season and at its time of day, and refills after picking (regrow time per species).
- Glowing species are easiest to find at night; some only exist at night.
- **Flushes:** after rain, the wood species come up all at once (the server already knows the weather).
- **Shared world:** a spot picked bare is bare for everyone until it regrows. Picking all of a rare stand is noticed
  (Simone).

### 2. Identify (v1): Hank is the one who knows (Azia)
- **An unknown mushroom has no name.** You see "a blue mushroom with white warts", not "bluewart".
- **Hank names mushrooms.** Bring one to him (or carry it while you talk) and ask. He names it, says whether it's
  safe, and says one thing about it, in his voice. Every species he names for you is yours to know.
  - It is a reason to visit Hank often, and a slow way into his friendship. Asking well (curious, not lazy) counts
    as recognition (§5.3); dumping a sack of twenty on him does not, and he'll say so.
  - Hank's knowledge is gated by friendship [DEFAULT]: commons from the start, rares once he trusts you a little,
    the thinking gourd (#13) only once he trusts you a lot.
  - If Hank is away or the AI is down, his stall still answers from a short pre-written line per species.
- **Slower ways, proposed so they don't undercut Hank:**
  - **Eat one and live:** you don't learn its name, only a hunch: "this one didn't hurt you" (or did). The name and
    the whole story still come from Hank. Lookalikes make a hunch dangerous: you might have eaten the sweetcap.
  - **Picking three times: dropped.** It would let players skip Hank, which is the point of him.
- **Knowledge is per player.** It stays through near death and the ghost (same person). When you **die for good**
  (§16.6), a **faint hunch** stays with your new settler (Azia): for each species your old life knew, the new one
  gets a feeling, safe or not, but never the name. The name still comes from Hank. He notices.
- A known poison shows a small warning on pick.
- Later: a field-guide page in the journal, in Hank's words, that fills in as he names things for you.

### 3. Pick (v1)
- A-key: **Pick** at a mushroom spot. Some need the knife (nettlecrown, waxshelf strands) or sting without it.
- Later: a **woven basket** (slows spoilage, holds more).

### 4. Spoil (v1)
- Today's food spoilage (fresh, stale, rotten), with each species' own hours. Some glow out as they go off (a free
  check).

### 5. Cook (v1)
- Today's cooking: most mushrooms are better cooked. Cap broth (exists) takes any edible mushroom. Cooking never makes
  a poison safe.

### 6. Trade (v1)
- Mushrooms join the trading lists in deals.json: Bernardo buys and sells (only what Hank has named for you; he
  won't take a mushroom you can't name), Hank trades for wood mushrooms, Simone won't sell what grows in the glade.
- Most mushroom deals are **requests** (next section).

### 7. Risk (v1)
- Today's food `risk` field, plus the lookalike pairs above. A risky mushroom eaten unknown can go wrong; known, you
  can choose.

## Mushroom requests (Azia)

Hank tells you what a mushroom is; **the others ask you to bring them mushrooms, to make something happen.** This is
where picking turns into the town's life. Characters writes every request and every outcome in voice; below are the
shape and the mechanics.

### Two kinds of request
- **Personal request (v1, uses existing deals):** one NPC asks one player, as the existing **promise with a due date**
  (§21): "Bring me three lacepipes by Saturday." Delivering completes the deal (trust up, as today); not delivering
  breaks it (as today). Then the outcome happens.
- **Town request (v1, small new piece):** an NPC asks the whole town for a **needs list** ("twelve lights for the
  lantern evening"), shown on The Forum board and in their talk. Anyone can bring part of it to that NPC; nothing
  breaks if you don't. When the list is full (or its date comes) the outcome happens, and the NPC and The Forum
  remember who brought what. Town requests **are the steps of the v1 town project** (the chain of social events,
  npcs.md §5.5d) plus repairs.
- **Pacing:** the director (living-npcs.md §14.6) issues requests: at most one open town request at a time, at most
  one personal request per NPC per week, and only for mushrooms in season. Requests are seasonal by design: a
  summer request can't be asked in winter.
- **AI down:** each request has a pre-written ask, thanks and outcome line (characters).

### The requests

| # | Who | Asks for | Why | What happens on delivery | Kind | v1? |
|---|---|---|---|---|---|---|
| R1 | Lune and Augie | 12 lights: jellylamps (#8) or stumpwisp bulbs (#11); Augie adds 5 dusk rockets (#19) and stairlight caps (#12) to mark the path; in winter, a ghostbulb (#25) for the last verse | A song: Lune's lantern evening, with Augie staging it | At dusk by the river the lights people brought are set out; Lune and Augie perform their song (pre-written by characters, with a spoken dedication naming who helped). The Forum reports it. | town (town project step) | **v1** |
| R2 | Simone | 3 lacepipes (#4) in summer, or 2 veil lace (#14) in spring; **eaten, together** | To take you into a dream with her: a drug experience (Azia). **[adult]**: never offered to young players. **After launch** (Azia); in v1 the mushrooms can already be picked and kept for it | At night at the fairy-glade pond you both eat them, and the hollow changes: colours run, sound slows, the screen swims; she leads you through the dream as you lie by the water, and you wake at the pond at dawn. She remembers it and may bring it up later. Walking away ends it at any time. | personal, needs some friendship | **later** |
| R3 | Bernardo | 6 candleflames (#22), winter | Something on public ground: a warm ring around the communal cooking fire | The candleflames are set around the market fire and glow there for the rest of the winter, for everyone. | town | **v1** (visuals: placed lights from a list in world state are cheap) |
| R3b | Bagel | 4 spore-pinches (exist) | A commons mushroom bed on public ground by the well that anyone may pick ("property is a stage of spirit") | A shared glowcap bed appears (the existing garden crop, on a public plot). | town | **v1** (gardens exist) |
| R4 | Hank | 6 waxshelf strands (#10, cord), 3 weeping-knob sap (#18, glue), 2 lantern-giant gill-flakes (#15, light) | **Repair the old wooden bridge** (Azia's example) | Hank and whoever helps mend bridge B2 (`b2-planks`): broken, it is a slow scramble (planks missing, about 40% speed, a wobble; nobody is stranded or dropped in the river); mended, it has cord lashings with glowing flakes. The Forum names the helpers. | town (repair) | **v1** (visuals: two looks swapped by a world flag; a small movement change in client and the server's move check) |
| R4b | Hank or Bernardo | strands and sap again | **Other repairs of the same shape:** the well's rope, The Forum board, a tent wall after a storm | The place goes from worn to mended. Repairs wear out over a season and can be asked for again. | town (repair) | the well rope and the board in v1 (same flag mechanism); the rest later |
| R5 | Bagel | 6 velvet trumpets (#6), 1 violet-shelf flush share (#9), 3 honey spires (#16) in season (whichever is in season) | The reading-circle supper (v1 chain step) | Bernardo cooks what was brought at the communal fire; Bagel reads; people talk. | town (town project step) | **v1** |
| R6 | Hank | waxshelf strands (#10) | To teach you cordmaking: a skill | You gain the skill. | personal | later (skills) |
| R7 | Bernardo | violet shelves (#9) | Violet ink for The Forum | That week's issue is printed in violet. | personal | later (dyes) |
| R8 | Bagel | the thinking gourd (#13), brought whole | He wants to know what it thinks | A Bagel story arc; the director can make it a town moment. | personal | later |
| R9 | Hank | a fallen lantern giant's capwood (#15) | Building: a shelter, a table, a house | The structure goes up. | town | later (building) |

### Notes
- **Content (§5.3b, §16.10):** adult content is gated by player age (above). Simone's dream (R2) is a drug experience (Azia), with
  the hollow's own species only: no real-world identification, dosing or preparation, here or in any NPC line
  (characters' rule). Walking away ends it at any time. The wellbeing rule (§16.10) applies as everywhere.
- **[adult] items in this guide:** R2 (Simone's dream: not offered to young players at all), the hushcap's effect and
  the thinking gourd's effect (young players get a mild version: sleepy, or a turned stomach; characters' lines).
- **Credit matters:** who brought what goes into each NPC's memory and The Forum, so a request is also a way of being
  known (§1).
- **What v1 needs that isn't built:** the town request (a needs list per NPC, contributions, an outcome) and hooks
  from outcomes into the town project steps; world state for bridge looks (`bridges: { 'b2-planks': 'broken' |
  'mended' }`) and placed lights (`{ kind, x, z }` or a named spot), sent to clients; broken-bridge speed in client and
  `checkMove`. Visuals: about half a day each for the bridge looks and the placed lights. Personal requests reuse deals
  as they are.

### Later (after launch)
- Dyes, medicine, crafting (cord, wicks, lace, glue, lamps) and building (capwood).
- Mushrooms with DNA, like creatures (§16.4): varieties drifting over seasons.
- Mushroom gardens beyond glowcap.

## Azia's answers (2026-12-16)
1. Cuts: keep the thinking gourd (she loves it); the melting hat is cut. The list must stay open: adding a species
   later is data only (`content/rules/fungi.json` + an item), no code.
2. The bluewart can kill: eat 3, or eat one while already weak.
3. When you die for good, a faint hunch of your mushroom knowledge stays with your new settler (no names).
4. Simone's dream (R2) is after launch. In v1, lacepipe and veil lace are pickable and keepable (adults only), and
   Simone mentions she'll want them someday.

Settled (following Azia's decision that Hank is the identifier): "pick it three times" is dropped, eating one
gives only a hunch, and the bittercap's item text ("Bernardo can tell the bad ones") becomes Hank in the data
change (characters to reword).
