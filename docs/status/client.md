# Status: client

**Done (P4, all merged: #43, #48, #57, #77):** CLAUDE.md §3 controls (arrows only, double-tap ↑ jump, no pointer lock or mouse-look, cursor never hidden), A-key actions, bag + journal (shared/items.ts types), fullscreen (F + ⤢, remembered), ⚙ settings (cursor size, sparkles), cursor effects layer, the hand-painted cursor set. Tent frog help updated. The e2e speed-up (#67): CI client-e2e ≈ 2–4 min.

**Done (§16.10 alert banner, branch `client-wellbeing-banner`, needs-human):** the game's admin view shows wellbeing alerts as a red banner (src/ui/alerts.ts): player, time, NPC, the lines before, the message, keyword caveat. Only Seen removes a card (failure keeps it and says so); "−" shrinks it to a pill; Esc and clicks never close it; "(!)" in the tab title; a chime if sound is on. Nothing is stored or logged on the client. The game's first server connection (src/player/online.ts): connects only with `?as=<name>`; without it the game is solo exactly as before. Tests: `tests/e2e/alerts.spec.mjs` (6, fake message feed via `__h.net`), `tests/unit/identity.test.ts` (3). Live: `tests/game-e2e/banner.spec.ts` against wrangler dev (Azia's tab sees it, a player's doesn't, Seen clears it for good).

**Next:** PR B: chat over the wire (bubble within ~10 m, log the rest) and the server `inventory` message.

**Blocked:** nothing (#87 merged).

**Requests to other areas:** none.

**Needs from Azia:** review the alert banner PR (wellbeing): what it shows, and that only Seen removes it.
