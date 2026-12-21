# NPCs notice what a mushroom did to you (backend1, plan B5)

- When a settler uses a mushroom whose effect others can see, every NPC within 15 m (and not on an errand) **saw it**: it writes an episode ("Saw them glowing for a while.", code-made: no name, no player text, §15) and **owes the settler one line** the next time they meet.
- The line is **prewritten**, one per NPC per kind of sight (size, light, giddy, trail), in `content/cast/witness/v1.json`, written by backend1 while Characters is paused (Characters may rewrite in each voice). No AI call. It is said once, in the NPC's opener, mood or not, within 24 hours; a second sight inside two hours of the first adds no second line. A private effect (veil lace) is seen by nobody.
- Nobody explains the mushroom: they only say what they saw. This keeps §15 and means no NPC teaches mushroom effects before the field guide does.
- Migration 41: `effect_events` (who, effect, mushroom, when, where) and `follow_ups`. In the export, removed with the account.
- Field-guide facts told by NPCs (B2's open item) arrive with B6's tip, so those lines are written once.
