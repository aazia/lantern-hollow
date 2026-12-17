---
date: 2026-12-17
session: client
topic: The Hank slice, end to end
files: [CLAUDE.md]
---
tests/game-e2e/hank-slice.spec.ts plays the first milestone (CLAUDE.md §0) against wrangler dev with mock AI, at
walking pace: arrival, the first settler, the tent, Hank's knife and greeting, a hunt, cooking at the town fire, a
meal, and five turns of talk with Hank. Each stage runs even if one before it broke, and reports what broke. Fixes it
found on the client: a local test account's `&create=1` now reaches the socket (it never did, so no first settler could
be made there); an NPC's opener bubble goes once you open the talk (its line was on screen twice); A offers Hunt only
within 2.0 m, half a metre inside the server's 2.5 m reach, because a moving creature left reach between the offer and
the server's check ("Too far.").
