# Status: client (branch `client`)

**Done (PR 1, controls):** CLAUDE.md §3 controls. Arrows only. Double-tap ↑ jumps (rises underwater when held). ↓ crouches on land and dives in the river. Pointer lock, mouse-look, WASD, Space-jump, C, E and the touch joystick are gone. Space opens a talk stub for the nearest person in front within 3 m; it closes on a click outside, walking away, Space or Esc. Enter opens a local chat box. The cursor states are CSS variables with system fallbacks (never `none`). Real clicks reach the Quality button. Tests: 12 unit (`tests/unit/controls.test.ts`), 12 new Playwright in `tests/e2e/controls.spec.mjs` + 1 in `quality.spec.mjs`. The riverbank screenshot is pixel-identical to main.

**Done (PR 2, A-key actions, branch `client-p4-actions`, stacked on `client`):** `src/ui/actions.ts` registry + menu (Dive here, Surface; "Nothing to do here… yet." otherwise), mouse or 1–9, closes on A/Esc/click outside, follows you while open. 6 Playwright tests in `tests/e2e/actions.spec.mjs`. Waiting for #43 to merge before opening it.

**Next:** PR 3 inventory (I) + journal (J), PR 4 fullscreen + cursor art + effects layer.

**Blocked:** the cursor art (PR 4) waits on visuals' §18.1b sheet and Azia's approval.

**Requests to other areas:**
- Backend: a `chat` client message (text ≤ 300) and a `chat` server broadcast in `shared/messages.ts` (whisper later); item definitions + an inventory snapshot message in `shared/` for PR 3. The game client doesn't connect through `src/net/client.ts` yet; tell me when it should.
- Characters (tent frog help, npcs.md §5.9; the folder is your call: `content/cast/frog/` or `src/content/frog/`). Topic **Controls**, player-facing text:
  - "← and → turn you. ↑ walks forward; hold Shift to run. Tap ↑ twice quickly to jump. ↓ crouches, and in the river ↓ dives into the reef below."
  - "Underwater: ↑ swims forward, ← → turn, ↓ sinks. Tap ↑ twice and keep holding to rise. Swim up to the top to surface."
  - "A shows what you can do right where you stand (dive in the river for now; pitching your tent, planting and more later). Pick with the mouse or the number keys."
  - "Space talks to whoever is right in front of you. Enter opens the chat with other settlers; Enter again sends it. Click outside or walk away to close either one."
  - "The mouse is only for clicking things. It never turns your view."
  - "M turns the sound on or off. The Quality button (bottom right) switches High and Low."
  - Keywords: actions, A key, what can I do, walk, move, turn, jump, crouch, dive, swim, surface, talk, chat, mouse, keys, controls, sound, quality.
  - Remove any WASD / mouse-look / Space-jump answers if you drafted them.
- Visuals: the cursor sheet (default, hover, talk, grab, busy; 32/64/128 px) for PR 4.

**Needs from Azia:** confirm two defaults: touch controls removed (phones see "best on a computer"), and underwater rise = double-tap ↑ and hold.
