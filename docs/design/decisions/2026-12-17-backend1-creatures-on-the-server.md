# Creatures and hunting on the server (backend1, 2026-12-17)

survival.md §16.4, approved by the PM. backend2's rules (population.ts, dna.ts, creatures.ts, survival hunt) are used
as they are; this is storage and wiring. [DEFAULT, Azia to confirm] where marked.
- **Species from the creature files** (src/sim/species.ts): ecology.role, diet and population map onto the population's species. Roles it doesn't have: seed eater and filter feeder → grazer, flier → pollinator, hunter → predator. Every species with a hunt entry in harvests.json is a food source (never dies out); no hunting seasons yet. [DEFAULT, agreed with backend2]
- **Storage:** migration 17, one `population` row (counts and every individual's DNA). Saved by the hourly ecology step (catching up after gaps) and by every hunt, in the hunt's transaction. Which creatures are out, and where, is in memory and rebuilt as players come.
- **Plants:** no plant data exists yet, so each plant in a diet gets room for its eaters at their cap (20× their caps), regrowing a third a day. [DEFAULT, stopgap] Without it every grazer starved to its floor in a week. backend2 to supply real plants and look at four species that still crash (gillfinch, luna moth, petalfish, puffhopper).
- **Out near players:** spawned and moved by backend2's rules in visuals' content/world/spawns.json zones (by biome), at most once a second and on every tick. Each player's snapshot has `serverTime` and the creatures within 60 m (DNA on first sight); changed paths between snapshots come as `creatures`; losses as reliable `gone {id, why: hunted|left|died}`. Reef creatures stay in the population but never come out on land.
- **Hunt:** `act {hunt {creatureId}}`, within **2.5 m** (server poses) [DEFAULT], with the knife. Refusals: "it got away", "too far", "no knife", or the population's own reason. The creature vanishes for everyone and you get its meat: no carcass, nothing gory (§5.3b, §18). No hit or death events.
- **Light selection:** what settlers hunt gets rarer (test: hunting ember-crested gillfinches takes that form's gene from 2.1% to 0 over 8 weeks, 6 seeds).
- **Hunting floor:** backend2 is moving food sources' floor up to minViable in population.ts.
- **Dangerous creatures** (thistlehound danger 3, whistlewhorl 1): no damage yet; TODO with near death (§16.6).
