---
date: 2026-12-16
session: client
topic: How hunger, meals, finds and gifts show on screen
files: [src/ui/survival.ts, src/player/body.ts, src/ui/inventory.ts, src/ui/items.ts, src/config.ts]
---
- **Hunger is never a number** (Azia via the PM). The stomach shows in words only when it isn't fed ("Peckish",
  "Hungry", "Starving: eat soon"). Below `CONFIG.hunger.cuesBelow` (30, the server's 0–100 value), the body shows
  it: the screen edges blur and desaturate, and walking and running slow, down to 60% at zero (survival.md §16.3).
  Both are tunable.
- **What happened shows as short notes** at the bottom: a meal (and when it sits badly), finds, a full bag, an NPC's
  gift (with a small chime: Hank's welcome knife), and on arrival after an hour or more away, how long you were gone
  (with "eat soon" if you're hungry). Skill xp isn't shown here: skills never show as numbers either.
- **Item names** in content are singular, plural or mass nouns, so lists have no articles ("Found: duskberries
  (3)."). If characters want "a twig" / "some stew", items need an article field; until then, plain lists.
- **The bag** offers Eat (food) and Drop (anything tradable) when connected. Solo, it only shows. The server
  decides; a refusal shows its reason as a note.
- **Item definitions** now come from content/items.json, the same file the server loads, instead of the client's
  stand-in.
