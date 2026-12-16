# Tents and sleep on the server (backend1, 2026-12-17)

survival.md §16.2, approved by the PM. [DEFAULT, Azia to confirm] where marked.
- **Tent kit:** a new settler finds one in the bag on arrival (recorded once, as a gift from `arrival`). The onboarding welcomer hands it over when §16.7 lands. [DEFAULT]
- **Pitching:** `act {pitch {x, z, shape, colour}}` where you stand. Refused: no kit, not a shape in content/rules/tents.json, within **6 units** of another camp [DEFAULT], or within 4 of a named place (water places aside). Water and clearings come with client's shared world module (#197).
- **One camp per player.** Pitching elsewhere moves the claim; the old tent stays until that dawn, then the new one stands. [DEFAULT]
- **Dawn:** a claim stands at the next 05:30 New York (the clock's dawn; an hour off on clock-change days). The first night is tentless, as Azia accepted. Everyone gets `camps` on join and on every change.
- **Sleep:** `act {sleep}` only inside your own standing tent's claim circle: saved, put on the bedroll, `slept` sent, the client closes. Near death and the ghost (§16.6) don't exist yet; sleep will refuse or defer there (TODO).
- **Closing the browser elsewhere:** conversations end first (their write-up is queued, no turn lost), then you are put to bed in your tent if one stands; otherwise you stay where you were.
- **Pantry:** only inside your standing tent's claim circle.
- Migration 16: `camps`, `players.asleep_at`.
