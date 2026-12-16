# Relationship values are never shown: how the server keeps them hidden (backend1, 2026-12-16)

Azia decided relationship values are never shown to players (PM, #161). How the server does that:

- **Never sent.** No server message carries friendship, affinity, trust, respect, a band or the judge's scores.
  tests/unit/never-sent.test.ts checks every server message schema for such field names, and a town scenario's
  outgoing messages to players.
- **Behaviour, not numbers.** The turn gets 3–4 of the NPC's tells (content/cast/tells/<npc>.json, characters') for
  the current band, as behaviour to show, never a band name or a number. NPCs without a tells file keep the old
  plain wording.
- **Bands (internal names only):** stranger <20, acquaintance 20–39, friend 40–59, close 60–99, known 100. Home (80)
  stays an unlock inside close. [DEFAULT, Azia to confirm]
- **Gradual unlocks:** stories, secrets and next-band `leak` tells start appearing 10 points before their threshold,
  with a chance rising from 0 to 1 (ramp width 10, [DEFAULT]). The roll is seeded per conversation, so it holds for a
  whole talk and differs between talks.
- **Cooled states:** `slight` = a judged loss in the last 3 days [DEFAULT]; `neglect` = now a band below the highest
  ever reached. Both fade on their own: the slight after 3 days, neglect once warmth climbs back to that band.
- **Admin only:** bond_events is the change log (migration 14: kind, turn id, scores, flags, daily-cap hit).
  `GET /admin/relationships` shows every player × NPC's value, highest, band, cooled state and last 20 changes.
  Non-admins get 403, like the other admin routes.
