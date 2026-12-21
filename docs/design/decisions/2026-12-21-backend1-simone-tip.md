# Simone's tip (backend1, plan B6)

- Once you have found a mushroom, when Simone opens a conversation she would have opened anyway (never a forced one), she may add a tip: where something you haven't found grows, and what it looks like, never its name. At most one every 20 hours, never a species you have found or been pointed at.
- The spot is **real and showing now** (the server chooses it from the spots you can see, seeded by the day). The words are prewritten in `content/cast/tips/v1.json` (backend1, while Characters is paused) with the place and time from `content/rules/field-guide.json`. No AI call.
- The tip is also written into your field guide as told by Simone, unconfirmed, until you pick it yourself.
- Migration 42 `tips` (who, species, spot, place, when, followed). In the export; removed with the account.
- Not built: Simone offering to lead you there. NPC walks already exist (errands `lead`), but agreeing needs a reply, and a prewritten opener has none; a player who asks her in conversation can already get a walk to a place she knows.
