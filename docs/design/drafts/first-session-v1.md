# Revised v1 scope and tutorial (Azia, 19 Dec 2026)

Azia's text, word for word. It **replaces** `first-session-brief.md` (17 Dec) and survival.md §16.7 for new
settlers: where they disagree, this file wins. Design files are updated as each part ships.

---

# Lantern Hollow — Revised V1 Scope and Tutorial

## 1. V1 scope reduction

Defer the following systems until a later version:

- Hunting and tracking
- Cooking and eating
- Hunger and starvation
- Food spoilage
- Bartering between players and NPCs
- Player-to-player bartering
- Gardening and planting
- The Dreamseed and its associated friendship storyline

Preserve existing code and assets for future development, but disable these systems and remove their associated interfaces, objectives and dependencies from V1.

The primary focus of V1 is mushroom foraging, exploration, autonomous NPC behaviour, conversation, memory, recognition and friendship.

## 2. Arrival

There is no separate onboarding world.

The player enters the actual persistent multiplayer world of Lantern Hollow.

The game automatically selects their tent location.

Their customised tent is already erected.

The player spawns beside their tent.

The frog immediately initiates the diegetic tutorial.

## 3. The frog's tutorial

Each lesson follows the same structure: dialogue, illustrated objective, practical demonstration and automatic return to dialogue.

**Quest 1 — Try moving!** The frog teaches movement using the arrow keys. Require the player to demonstrate forward and sideways movement before proceeding. *(Read as: forward and turning left/right; there is no strafe. PM/backend1, 19 Dec.)*

**Quest 2 — A different perspective.** The frog teaches the player to switch camera perspectives using V.

**Quest 3 — Finding your way.** The frog introduces the small clock displaying Miami time in the upper-right corner of the screen and the minimap beneath it. The player learns to press M to open the expanded map. Both maps display paths, named places, the player's location and live NPC locations. NPC portraits move as the residents move through the world. Do not display individual mushrooms, trees, collectible resources or hidden discoveries.

**Quest 4 — Find Simone.** The frog directs the player to Simone. The player independently locates her using the map. When the player approaches within an appropriate distance, Simone notices them, reacts, walks towards them and automatically initiates conversation, similar to Animal Crossing. There are no compulsory introductions to Hank or Bagel.

## 4. Simone's tutorial

**Quest 5 — A little foraging.** Simone welcomes the player and introduces mushroom picking. A tutorial mushroom grows in front of her. She explains how to approach it, press A and pick it. Once the player successfully collects the mushroom, Simone automatically resumes conversation.

**Quest 6 — What's in your bag?** Simone teaches the player to press I to open their inventory and inspect the mushroom they just collected. The mushroom's illustrated item card displays its name, appearance and relevant properties. Once the player closes their inventory, Simone resumes conversation.

**Quest 7 — Something special.** Simone asks the player to find two specimens of a particular mushroom species. One is for the player and one is for Simone. The illustrated objective popup contains an accurate hand-painted illustration of the mushroom, its name, a short identifying characteristic, and a collection counter starting at 0/2. Guarantee that two specimens appear in nearby, accessible locations where the player can reasonably discover them. The player must independently identify, locate and collect both mushrooms. Once collected, the objective changes to Return to Simone.

**Quest 8 — An offering.** Simone teaches the player how to offer a requested item. The player approaches Simone, presses A and selects the contextual option to offer her one mushroom. Simone accepts it. There is no barter interface, payment or material reward. The player retains one mushroom, and Simone receives the other. Items can only be offered to NPCs when they have explicitly requested them through an active quest or recorded agreement. Do not introduce unrestricted gift-giving as a friendship mechanic. Simone thanks the player and suggests that they take the mushrooms together sometime. Unlock the contextual interaction **Take mushrooms together** when the player approaches Simone and presses A.

## 5. Conclusion of onboarding

After the player completes Simone's mushroom quest, the frog appears unexpectedly and automatically initiates his final tutorial conversation.

Suggested dialogue:

> Well, you've certainly been busy.
>
> It seems like you have everything you need to start your journey, I suppose.
>
> Oh! Whenever you're ready to call it a day, go up to your tent, press A and select Save and Quit.
>
> You know where I am if you need me.

The frog subsequently returns to the player's tent.

At the conclusion of this conversation, two available NPCs should naturally walk towards one another and begin a conversation using the existing autonomous NPC systems. Their encounter should be observable by the player but should not become another objective.

Remove all mandatory tutorial objectives. There should be no tutorial completion banner, experience points or artificial rewards.

## 6. Independent play

The player is now free to: discover new mushroom species; explore the Hollow; meet and befriend residents; observe autonomous NPC conversations; discover relationships between residents; participate in communal activities; meet other players; play chess; visit the Forum; develop meaningful memories and relationships.

Introduce additional mechanics contextually rather than through an extended compulsory tutorial.

## 7. Visual direction

Retain all previously agreed interface requirements. The login screen, character creation, dialogue windows, objective popups, inventory, clock and maps must share Lantern Hollow's distinctive hand-painted, organic, atmospheric artistic identity. Avoid generic modern application interfaces, glassmorphism, cookie-cutter rounded panels and corporate typography. (Astra's approved interface, 19 Dec, is the visual authority.)

## 8. Foundational design principle

Retain the following principle verbatim in CLAUDE.md:

Every time a player leaves the Hollow, there should be something they are curious to discover, something they are looking forward to doing, and someone they are looking forward to seeing.

Update the roadmap, tutorial specifications and automated tests to reflect the reduced V1 scope.

---

## Open items (PM, 19 Dec)

- "Take mushrooms together": default is one line from Simone that consumes nothing, until the scene is designed.
- With hunger, eating and hunting off, nothing in v1 can kill a settler: near death, ghost and final death stay built but unreachable unless Azia decides otherwise.
- NPC talk: Hank (and the cast) must only explain what exists in the game, and an agreement to go somewhere together makes the NPC follow or lead (backend1, P3).
