# Status: client (branch `client`)

**Done (PR 1, controls):** CLAUDE.md §3 controls. Arrows only. Double-tap ↑ jumps (rises underwater when held). ↓ crouches on land and dives in the river. Pointer lock, mouse-look, WASD, Space-jump, C, E and the touch joystick are gone. Space opens a talk stub for the nearest person in front within 3 m; it closes on a click outside, walking away, Space or Esc. Enter opens a local chat box. The cursor states are CSS variables with system fallbacks (never `none`). Real clicks reach the Quality button. Tests: 12 unit (`tests/unit/controls.test.ts`), 12 new Playwright in `tests/e2e/controls.spec.mjs` + 1 in `quality.spec.mjs`. The riverbank screenshot is pixel-identical to main.

**Done (PR 2, A-key actions, branch `client-p4-actions`, stacked on `client`):** `src/ui/actions.ts` registry + menu (Dive here, Surface; "Nothing to do here… yet." otherwise), mouse or 1–9, closes on A/Esc/click outside, follows you while open. 6 Playwright tests in `tests/e2e/actions.spec.mjs`. Opened after #43 merged.

**Done (PR 3, inventory + journal, branch `client-p4-inventory`, stacked on PR 2):** I/J + Bag/Journal buttons, 16-slot bag rendering `Inventory { capacity, items }` with names/descriptions on hover, counts, stale/rotten, unknown ids as text. Journal hidden until you have one. Types and spoilage come from shared/items.ts (#49); the tent-kit stand-in is parsed with the shared schema. Tests: `tests/e2e/inventory.spec.mjs` (5), `tests/unit/client-items.test.ts` (2).

**Done (PR 4, branch `client-p4-fullscreen`, stacked on PR 3 and visuals-cursors):** fullscreen (F + ⤢ button, remembered, restored on the first click or key press), ⚙ settings (cursor size normal/big/huge, cursor sparkles), the cursor effects layer (trail, hover glow, click burst, idle bob; off with reduced motion), the hand-painted cursor set wired from visuals' cursors.json (64/96/128 px, hotspots, system fallbacks; talk cursor when someone is in reach). Tent frog: fullscreen and settings answers updated, new `cursor` entry (content/cast/frog/help.json, PM asked). Tests: `tests/e2e/fullscreen.spec.mjs` (7). Stacked on visuals-cursors; opens after #57 merges.

**Next:** wire the server `chat` broadcast (bubble within ~10 m, log the rest) and the `inventory` message once the client connects through src/net/; the §16.10 alert banner for the admin view (backend1, after #46); then src/net hookup.

**Blocked:** nothing.

**Requests to other areas:**
- Backend: a `chat` client message (text ≤ 300) and a `chat` server broadcast in `shared/messages.ts` (whisper later); item definitions + an inventory snapshot message in `shared/` for PR 3. The game client doesn't connect through `src/net/client.ts` yet; tell me when it should.
- Characters (tent frog help, npcs.md §5.9; the folder is your call: `content/cast/frog/` or `src/content/frog/`). Topic **Controls**, player-facing text:
  - "← and → turn you. ↑ walks forward; hold Shift to run. Tap ↑ twice quickly to jump. ↓ crouches, and in the river ↓ dives into the reef below."
  - "Underwater: ↑ swims forward, ← → turn, ↓ sinks. Tap ↑ twice and keep holding to rise. Swim up to the top to surface."
  - "A shows what you can do right where you stand (dive in the river for now; pitching your tent, planting and more later). Pick with the mouse or the number keys."
  - "I opens your bag; hover over a thing to see what it is. Food goes stale, then rotten, so eat it while it's fresh. J opens your journal, once a friend has given you one."
  - "Space talks to whoever is right in front of you. Enter opens the chat with other settlers; Enter again sends it. Click outside or walk away to close either one."
  - "The mouse is only for clicking things. It never turns your view."
  - "M turns the sound on or off. The Quality button (bottom right) switches High and Low. F, or the corner button, goes fullscreen (Esc leaves). The ⚙ button has the cursor size and the cursor sparkles."
  - Keywords: fullscreen, settings, cursor, sparkles, bag, inventory, items, journal, food, stale, rotten, actions, A key, what can I do, walk, move, turn, jump, crouch, dive, swim, surface, talk, chat, mouse, keys, controls, sound, quality.
  - Remove any WASD / mouse-look / Space-jump answers if you drafted them.
- Visuals: the cursor sheet (default, hover, talk, grab, busy; 32/64/128 px); the client sets html[data-cursor-size] = normal | big | huge and reads --cur-default/hover/talk/grab/busy, so the hookup is CSS only.

**Needs from Azia:** nothing right now (both controls defaults accepted, #43 merged).
