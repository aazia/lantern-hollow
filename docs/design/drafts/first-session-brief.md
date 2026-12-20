# First session and the first return: implementation brief (Azia, 17 Dec 2026)

> **SUPERSEDED on 19 Dec 2026 by `first-session-v1.md`** (no onboarding world; hunting, cooking, hunger, barter, gardening and the Dreamseed deferred). Kept for the later version that brings them back.

Azia's brief, copied word for word from her Google Doc ("Lantern-Hollow-Claude-Brief", 17 Dec 2026).
It replaces survival.md §16.7 (first arrival) for new settlers. The design files are updated as each part
ships. Until then, **this file wins** wherever it disagrees with survival.md §16.7, docs/design/drafts/first-hour.md
or older audits.

---

LANTERN HOLLOW / GAME DESIGN FIRST SESSION + RETURN

# Lantern Hollow

Onboarding and the first return • Implementation brief for Claude

Redesign the first session in https://github.com/aazia/lantern-hollow. Start at sign-in and carry the experience through Simone's visit the next day. The player learns by doing things with residents. By the time they plant their first seed, they have a home, a reason to return and someone who wants to visit.

## Add this to the core vision in CLAUDE.md verbatim

Every time a player leaves the Hollow, there should be something they are curious to discover, something they are looking forward to doing, and someone they are looking forward to seeing.

## Before you build

Read CLAUDE.md, docs/design/survival.md §16.7, docs/design/drafts/first-hour.md and the current design files for NPCs, voices, agreements, multiplayer, assets, security and engineering. Check approved art, including docs/reference/look.png. Trace the current code and tests on the working branch. Some older audits and drafts describe earlier behaviour.

These decisions replace the river arrival, manual campsite selection, dawn wait, rotating greeter and timed knife visit for new settlers. Keep existing players' homes and progress intact. Reuse the game's world clock, navigation, dialogue, inventory, transactions, director and memory systems.

## The playable sequence

Frog at home → find Hank → hunt and eat → say hello to Bagel → meet Simone → pick, inspect and offer a practice mushroom → find two special mushrooms → barter one for a Dreamseed → plant it → frog's farewell and independent play → Simone's return visit.

The shared mushroom experience is a separate future feature. Leave its design for a later session. The farewell below is approved copy. Other dialogue is sample wording to refine against the voice bibles. Distances and effects are starting points for playtesting.

## How each lesson works

Give one short instruction in character. Close the dialogue, show one illustrated objective and let the player act. Detect the actual action, acknowledge success quietly and resume the guide's conversation immediately. Never require another click on the guide between lessons. Explicit approaches, offers and barter requests are themselves actions to practise.

Keep instructions prewritten and editable. Let residents answer free text in character. The game validates progress and transfers items. Dialogue alone cannot grant a reward.

# The opening and the frog

## Make the interface belong to the forest

Carry the approved hand-painted style through sign-in, email and password fields where present, registration, notices, consent, character and tent creation, loading, dialogue, inventory, trading, notifications and confirmations. Preserve the existing authentication flow and readable privacy information.

Make the objective feel like a scrap of a woodland field journal. Use irregular painted edges, restrained botanical details, illustrated keys and small ink ticks. Keep the player and relevant objects visible. A brief spore animation and soft sound can mark success. Respect reduced motion, keyboard focus, contrast and quiet settings. Avoid glossy dashboard panels, glass effects, uniform rounded cards, stock gradients, emoji art and oversized arrows.

Show the login screen, frog dialogue and a live objective alongside the clock and minimap at game size for art approval before rolling the style out across every screen. Check day and night readability.

## A home from the first frame

Let settlers customise their tent. The server selects the best valid site using dry ground, slope, clear walking routes, neighbouring camps, scenery, access to shared places and room for the lessons and a mature Dreamseed. Reserve it safely across simultaneous arrivals. Erect the tent immediately. Spawn the settler outside facing their frog, who starts talking at once.

## Teach one control at a time

Try moving! "Oh, good. You're awake. Go on, then. Let's see if your legs work." Tick ↑ for walking forward, ← for turning left and → for turning right independently, in any order. Require real movement and rotation. Mention Shift to run. As soon as all three register, the frog speaks again.

A different perspective. Teach V by having the player switch views. Let them cycle through the available perspectives and keep their favourite.

Make yourself at home. "That tent behind you is yours. I'm afraid it comes with a frog." Have the player approach the tent, press A and use a harmless action such as inspecting it. Leave sleeping and quitting for later.

Finding your way. Explain the clock and map. Have the player open M, identify home and Hank, then close the map. "See the little faces moving about? Very useful when you're looking for somebody. Even more useful when you're avoiding them." Send them to Hank. Save the inventory lesson for Simone.

# From home to the first meal

## Clock, minimap and full map

Keep a small illustrated timepiece in the upper right during ordinary play. Show Miami time in hours and minutes with AM/PM, driven by the server's America/New_York clock and daylight-saving rules. Use a small sun or moon to indicate the time of day. One world day is one real day.

Place the minimap directly below it. Press M to expand the world map and M or Escape to close it. Support pan and zoom. Keep the shared world running. Draw both maps from the same geography and position data.

Show paths and named places, including the player's tent. Use rivers and bridges only as navigation landmarks. Show the player's position and facing direction. Keep individual giant mushrooms, trees, rocks, collectibles, wildlife, loot and secrets off both maps. Players find mushrooms by looking around.

Use distinctive illustrated markers for every NPC currently in the Hollow. Move them smoothly with the actual residents, show names on hover or focus and separate overlapping markers. Hide absent or yet-to-arrive residents. Never reveal private thoughts, intentions or conversations.

## Find Hank

The frog might say, "You'll be getting hungry soon. Hank knows what you can eat around here, and, rather more importantly, what can eat you." Let the player use the map. Offer a quiet directional hint if they get lost.

Hank notices the approaching settler, pauses, turns, waves or calls out, walks over and initiates dialogue. Tune the sequence to the actual terrain. Try awareness at 15 m, turning at 10 m, greeting at 8 m, approach at 6 m and conversation at 2–3 m. Use sight lines, natural tracking and pathfinding. If the player walks away, let them return. If Hank is busy, preserve his commitment and retry. No teleporting or duplicate greetings.

## A little something → Your first hunt → Supper

Hank gives the knife once. Make it usable immediately. He accompanies the player, demonstrates tracking and helps them hunt, collect food, cook and eat in separate short steps. Explain hunger and spoilage when relevant. Respond to misses and allow retries. Keep inventory management out of this lesson.

## Introductions

Hank sends the player to Bagel. Let Bagel acknowledge them in his own way. Teach Space to speak when needed. Accept a natural typed greeting, let Bagel reply to what was said and allow a longer exchange by choice. A simple hello suffices. Bagel directs the player to Simone for her first errand.

# Simone's first errand

## A little foraging

Simone points to a demonstration mushroom growing at her feet. Let it emerge naturally in front of her. "Look! Just there. Do you see it? Go on, pick it." The player approaches, presses A and chooses Pick. Store the specimen and immediately resume Simone's dialogue.

## What's in your bag?

"There! You've got it. Have a look in your bag." Teach I here for the first time. Open inventory, softly highlight the new specimen, have the player select it to see its illustration, name, properties and description, then close inventory. Simone resumes automatically.

## An offering

"Beautiful, isn't it? May I have it?" Register an actual request. Simone explains how to approach her, press A and choose Offer followed by the mushroom's name and icon. Animate the handover and receipt. Transfer this practice specimen once, close the request and resume dialogue. It does not count toward the next pair.

## Something special

Simone asks for two mushrooms of the same special fictional species, one for each of them. Choose an appropriate species from the catalogue. Show its accurate painted illustration, common name, one identifying feature and a live 0/2 → 1/2 → 2/2 count. Match the in-world colour, markings and silhouette.

Place two visible, reachable specimens near Simone along an easy, natural walking route. Try 15–30 m and test at game scale. Avoid hazards, underwater spots, dense cover and blocked terrain. Reserve each player's pair. Replace inaccessible specimens without duplicating rewards. Let the player identify them independently. Offer progressive hints only if needed. Keep their exact locations off the map.

At 2/2, change the objective to "Bring the mushrooms back to Simone." The player approaches and uses A → Offer mushroom again. This time Simone stops the handover before either item leaves the bag.

"Oh, no, no! I should pay you for that. You went to all the trouble of finding them. Come a little closer and press A again. Ask me to barter."

Replace the delivery prompt with the barter lesson. Both special mushrooms still belong to the player. Cancelling or reconnecting here should return them to the trade, with no repeated refusal or lost item.

## Item names in speech

Bold recognised game-object names in all NPC dialogue, including AI-generated lines. Resolve names against the item catalogue. Where supported, show an illustrated item card on hover or focus. Keep unrecognised prose as ordinary text.

# One mushroom for a Dreamseed

## Let both sides make the trade

The player presses A on Simone again and selects Ask to barter. Open the inventory inside the conversation. Keep the dialogue visible. Use an illustrated trader's ledger with separate offering areas, named participants, icons, quantities and independent acceptance indicators.

The player places exactly one special mushroom in their area. Protect the other one during this lesson. Simone visibly places one Dreamseed in hers.

The player clicks Accept. After a brief natural pause, Simone accepts on her side. Show both confirmations before completing the exchange. Give the transfer a small animation and sound.

Check the result. From the quest pair, the player keeps one mushroom and receives one Dreamseed. Simone gains one mushroom and gives up one Dreamseed. Preserve unrelated inventory. Immediately resume her dialogue and bold Dreamseed in her speech.

"There! I've given you a Dreamseed. Plant it outside your tent. They only flower at night, and you can never quite tell what they're going to look like. Come and find me afterwards if you feel like having those mushrooms together."

## Apply these rules throughout the Hollow

Offer appears only near the correct NPC with an active, recorded request or agreement for an item the player holds. Show eligible items only. Remove the action after fulfilment. Validate natural-language requests before creating quests. Keep ordinary inventory inspection separate. No generic gift button or repeatable friendship gain for handing over objects.

Players can also ask to trade in free text. When an NPC agrees, open the same interface. Let both parties choose quantities, negotiate, counteroffer or cancel. NPC preferences, possessions, needs, relationships and trust inform ordinary deals.

Use one transaction system and interface for NPC and player trades. Either side changing the offer clears both acceptances. Both must accept the same version. Recheck availability and ownership on the server, then transfer both sides atomically. Cancellation, disconnects and retries must never lose or duplicate items.

## Something to grow

Guide the player home. On suitable ground use A → Plant → Dreamseed → Confirm. Show a generic ground marker and a brief reason if blocked. Animate planting and a tiny luminous sprout. Consume the seed only on successful planting. Start the farewell immediately. The player need not wait for growth.

# The surprise and the farewell

## Protect the mature plant without revealing it

Illustrate the Dreamseed as an opalescent seed with a tiny sleeping flower inside. Let the individual plant's height, stem, leaves, petals, colour, glow, particles and flowering pattern vary. Persist its individual identity and growth across sessions. Grow it in real time and reveal its bloom only at night.

Never show a mature preview, silhouette, future colours, procedural traits or a revealing footprint in placement, item art, tooltips or inventory. Show validity with a small neutral marker, a symbol and a short message such as "It won't have enough room to grow here."

For every plantable species, calculate and reserve the full mature volume on the server. Include roots, branches, curvature, canopy, flowers, fruit, overhead clearance, variation and wind motion. Check terrain, buildings, tents, trees, mushrooms, rocks, bridges, memorials, other plantings and interactive objects. Protect paths and access. Later construction and planting must honour the reservation too.

## The frog's last lesson

When planting finishes, the frog leaps unexpectedly into view, lands beside the player and automatically opens this final compulsory dialogue. Keep the wording below. Bold Dreamseed, A and Save and Quit in the game.

"A Dreamseed! She must like you.

I wonder what yours will look like.

Well, it seems like you have everything you need to start your journey, I suppose.

Oh! Before I forget. Whenever you're ready to call it a day, go up to your tent and press A, then select Save and Quit.

You know where I am if you need me."

The frog hops home and remains available for help. Clear mandatory objectives and return control. No completion banner, XP, forced logout or follow-up checklist. At the player's own tent, A → Save and Quit saves progress and possessions, enters the sleeping state, plays the settling animation, disconnects safely and returns to the illustrated opening. Keep autosave and the persistent world running.

## Meanwhile, two residents meet

While the frog speaks, have the director choose two free NPCs with a reason to meet nearby. Both walk towards each other, visible on the map. Let them notice each other, turn and talk within earshot if possible. Leave enough time to overhear them after the farewell. Use their actual memories and relationships. Let the exchange have consequences even if ignored. No marker or camera takeover. Defer if both aren't free and coordinate overlapping arrivals so the same encounter can serve several players.

# The first return

## Simone remembers

In the next conversation after the trade, Simone asks, "Oh! Did you plant the Dreamseed I gave you?" Let the player answer freely. Check the actual planting record. If they haven't planted it, let her encourage them gently and remember to ask later. If they have, let her say, "I want to see how it's getting on tomorrow. Come and find me, will you? You can show me where you put it."

From the next Miami calendar day after planting, recognise natural references to the seed or an invitation to see it. If the first follow-up is already a day or more later, allow the visit then. Never make a late return cost another day. The invitation does not expire.

When free, Simone agrees and follows the player home. Match their pace, pause, route around obstacles and catch up naturally. Keep her marker live. Let the player lead. At the specific plant grown from her gift, she steps close, looks down, inspects it and automatically speaks.

"Oh, look at it! It's growing beautifully. I always wonder, at this stage, what they're going to become."

Adapt the line to visible growth. Remember the visit and allow occasional later interest, including seeing it flower. Avoid repeated prompts. Leave friendship changes to the existing recognition system.

## Separate future session • Take mushrooms together

After planting, reserve A → Take mushrooms together on Simone for voluntary future visits. Implement the eligibility check and record the deferred scene in the backlog. Keep it inactive in production until approved. Never consume items while unavailable. Eventually check both participants' mushrooms and availability, confirm consent and allow postponement.

Save the following direction for that session. Design dreamlike light, sound and movement with reduced effects. Simone asks unusually personal questions, responds to the player's answers, answers them herself and invites questions back. Respect boundaries. Gradually turn towards how she feels about Hank. Let actual relationships shape her uncertainty. Preserve confidences, trust, memory and possible gossip consequences. Leave romance open. No reward for disclosure or participation.

## What independent play should feel like

Let players choose a conversation, chess, foraging, home, friends or exploration. Teach later features when encountered. Let a growing plant, a remembered promise or news in The Forum carry curiosity across sessions. Avoid expiry pressure, compulsory streaks and artificial daily rewards.

# Implementation and acceptance tests

## Integrate with the existing game

Trace src/ui/arrival.ts, map.ts and actions.ts, src/sim/welcome.ts, tents.ts and gifts.ts, server/core/camps.ts and town-core.ts, and tests/game-e2e/hank-slice.spec.ts. Confirm paths on the current branch. Update the affected design sections, decision log entries, first-hour script and tests together. Retire obsolete prompts and triggers without removing unrelated mechanics.

Persist the current lesson, completed actions, item requests, trade state, farewell, encounter and visit per settler. Use stable identifiers for the gift, planted specimen and giver. Resume safely after disconnects or restarts. Handle simultaneous settlers independently. Keep AI service interruptions from blocking essential instructions or inventing progress.

Suggested safeguards to playtest include pausing hunger loss during essential teaching, offering a skip that preserves essential starter equipment, and making help available from the frog. Keep shortcuts inactive while a player types. Avoid interrupting unrelated conversations.

## Verify before handoff

Arrival and controls. Test two new settlers at once, an existing camp and a rejoin. Confirm instant tents, separate sites, reachable soil, one frog greeting, all three movement checks, V, A and M. Check Miami time and moving NPCs. Confirm no resources appear on either map.

People and food. Test Hank busy, an interrupted approach, a missed hunt and a retry. Verify a single usable knife, a cooked meal, a brief Bagel greeting and the handoff to Simone. Confirm the first inventory lesson follows picking.

Inventory and trade. Test the practice delivery separately from the pair. Check 0/2, 1/2 and 2/2, refusal with both retained, cancellation, edited offers, simultaneous acceptance, disconnect and replay. Verify one mushroom each and one Dreamseed for the player. Repeat the transaction tests with two humans.

Planting and departure. Test a blocked mature canopy, a valid site, future construction, night flowering and a restart. Confirm no early reveal. Test a single farewell, a busy town, an ignored encounter, Save and Quit and an unexpected disconnect.

Return. Test before and after midnight, a missed day, a busy Simone, a blocked route and a second nearby plant. Verify the correct specimen, natural dialogue and persistent memory. Confirm the deferred interaction cannot consume anything.

Report changed files, actual tests run, outstanding art needs and any behaviour still unverified. Distinguish mock-AI tests from live multiplayer checks.

IMPLEMENTATION BRIEF FOR CLAUDE 17 DEC 2026
