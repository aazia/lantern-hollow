# Status: client

**Done (P4, all merged: #43, #48, #57, #77):** CLAUDE.md §3 controls (arrows only, double-tap ↑ jump, no pointer lock or mouse-look, cursor never hidden), A-key actions, bag + journal (shared/items.ts types), fullscreen (F + ⤢, remembered), ⚙ settings (cursor size, sparkles), cursor effects layer, the hand-painted cursor set. Tent frog help updated. The e2e speed-up (#67): CI client-e2e ≈ 2–4 min.

**Done (§16.10 alert banner, branch `client-wellbeing-banner`, needs-human):** the game's admin view shows wellbeing alerts as a red banner (src/ui/alerts.ts): player, time, NPC, the lines before, the message, keyword caveat. Only Seen removes a card (failure keeps it and says so); "−" shrinks it to a pill; Esc and clicks never close it; "(!)" in the tab title; a chime if sound is on. Nothing is stored or logged on the client. The game's first server connection (src/player/online.ts): connects only with `?as=<name>`; without it the game is solo exactly as before. Tests: `tests/e2e/alerts.spec.mjs` (6, fake message feed via `__h.net`), `tests/unit/identity.test.ts` (3). Live: `tests/game-e2e/banner.spec.ts` against wrangler dev (Azia's tab sees it, a player's doesn't, Seen clears it for good).

**Done (PR B, chat + bag over the wire, branch `client-net-chat`, stacked on #88):** Enter sends through the server when connected; every line in the log (yours as "You"), a bubble over where the speaker stood within 10 m for 6 s (`chat` tuning group); "not sent" note while reconnecting; solo unchanged. The server's `inventory` fills the bag (nothing sends it yet). Tent frog chat answer corrected (log for everyone, bubble nearby; NPC overhearing removed until it exists). Tests: `tests/e2e/chat-net.spec.mjs` (4), live `tests/game-e2e/chat.spec.ts` (two game tabs).

**Done (other settlers, branch `client-others`, stacked on #89):** other players drawn from welcome/snap/joined/left as visuals' biped settler (src/player/biped.ts → buildCreature), walking or idling, with a placeholder while the kit loads. They ease toward each snapshot, have a name over the head (text only, within 25 m) and hide underwater. Chat bubbles sit over the speaker's head and follow them. Tests: `tests/e2e/settlers.spec.mjs` (3), live check in `tests/game-e2e/chat.spec.ts` (each game sees the other, never itself).

**Done (settler creation, PR #126):** the ten-step flow (src/ui/creation/) on shared/settler.ts: kin and its parts, body, face, colours (stand-in swatches + clamped picker), hair, clothes, accessory, tent, name/drifted/leaving behind, look at yourself; Surprise me, Skip, 1–9 and Enter, cursor size on screen 1, live biped preview (daylight/dusk, no turntable under reduced motion). `?create` opens it; the result waits in memory for accounts. Tests: `tests/unit/creation.test.ts` (7; 1000 surprises all accepted by parseSettler), `tests/e2e/creation.spec.mjs` (7). Frog: new `appearance` answer.

**Done (3D NPC talk, branch `client-npc-talk`):** the town's NPCs drawn from the server (routine prediction, biped presets: Bagel's own with his evening lantern, Hank as a goblin for now). Space within 3 m opens a real talk box (thinking line, answer, `bye:` closes it; walk-away/click-outside/Esc). Town NPCs win Space over the world's goblins and fae. Opener bubbles say "Space to answer". Typing goes through NetClient.typing once backend1's helper lands. Tests: e2e 7, live Hank talk against wrangler dev.

**Done (look, branch `client-look`, stacked on #132):** drag to look (right button anywhere on the world, left on the bare world; eases back; pitch clamp; grab cursor; a drag is never a click-outside), talk framing (the view eases to the NPC's face with a little zoom), grass and flowers flatten round you both while talking (`setFlatten` in visuals' `sway()`, PM's one-off OK, visuals to review), the look-at card hides during a talk. Reduced motion snaps. Tests: e2e 4.

**Found:** three of Hank's route spots are inside colliders (nobody can reach him there); characters are moving them; a route check test is next.

**Done (the map, branch `client-map`, stacked on #162):** M opens visuals' painted map (#144) with every named place, you and your facing, NPCs and settlers from the snapshots (town-wide once backend's mapFeed lands); names never overlap; N is sound now. Tests: map e2e 4.

**Done (route check, PR #163):** NPC routes must stay within 2 m of open ground; 24 known problems listed for characters.

**Done (2026-12-16/17 night):** the map (#166, merged); architecture step 1 safety tests: layout fingerprint and movement golden trace (#178), riverbank screenshot with CI artifact upload (#188); no dolphins (#180, stacked on #178); creation uses visuals' swatches.json (#182); overheard NPC–NPC lines (#187); report-a-player UI (#191, server wiring when backend1's report lands); survival on screen: stomach in words, body cues, notes, Eat/Drop, items from content (#192); A → Eat (#193, stacked on #192).

**Done (2026-12-16, night):** step 2, the pure world module in src/core (#197); the reef built from its own seed (#206); live talk flake (#207); dolphins and A → Eat re-landed (#203, #202); tents: A → Pitch, camps drawn, A → Sleep (#208, merged); Hank's own model and evening banjo (#209); fix main's reef golden after #206 × #203 (#210); you arrive at shared/places.ts ARRIVAL (#211); the Forum at its board, A → Read the Forum (#212).

**Found (listed, not fixed):** dive/surface switch worlds on a real 650 ms timer (step 3); the knife's description says "It came with you" but Hank gives it (characters).

**Next (PM's order):** mapFeed → admin relationships panel (#167) → #205's `legs` one-liner when it lands → report wiring when backend1's `net.report` lands → scavenge/hunt as the server adds them → architecture step 3 (movement as a pure step; the dive timer in frames).

**Blocked:** nothing (#87 merged).

**Requests to other areas:**
- Backend1: `report` on the server and `NetClient.report` (shape agreed).
- Characters: frog help lines for overhearing, reporting, eating, pitching, sleeping and reading the Forum; the knife's description.
- Visuals: a Forum board model at `forum-board`; review places.json's arrival x in #211.
- Characters: please check my edit to the frog's `chat` answer (content/cast/frog/help.json).

**Needs from Azia:** review the alert banner PR (wellbeing): what it shows, and that only Seen removes it.
