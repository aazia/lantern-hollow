# Lantern Hollow — Tech structure, folder layout, tuning panel, constraints (performance, AI, latency, saves)

Part of the design docs. Section numbers (§) match across all files; CLAUDE.md has the map.

## 7. Tech and structure
- Three.js (current release, ES modules), Vite for dev/build.
- Folder layout:
  ```
  src/
    main.js              boot, game loop
    config.js            all tunable values (see tuning panel)
    world/               terrain, river, vegetation, mushrooms, areas, reef world
    render/              renderer, post-processing chain, materials/shaders, quality
    player/              controls, movement, camera, collision, avatar
    npc/                 npc entities, routines, animation, dialogue UI glue
    sim/                 PURE game logic, no DOM, no platform calls (see §13):
                           npc turns, prompt building, judge scoring, friendship,
                           overhearing, gossip log, unlocks, schema + migrations
    content/
      cast/              hand-written core character JSON
      quotes/            quote banks (public-domain, with sources)
    items/               inventory, items, unlock logic glue
    ui/                  HUD, inventory, journal, dialogue, player chat, debug panel
    audio/
    net/                 WebSocket client (see §13); the client never calls the AI
  server/                Cloudflare Worker + Town Durable Object (§13)
  shared/                message schemas used by client and server
  tests/
    judge/               friendship-judge calibration cases
    injection/           prompt-injection red-team corpus
    fixtures/llm/        recorded AI responses for replay
  assets/                textures, models, HDRI (CC0 only)
  CREDITS.md             every asset with source + licence
  ```
- Keep files under ~400 lines; split when they grow.
- **Who owns which client folder (after P2; PM + Azia, 2026-12-15):** visuals: `src/world/`, `src/render/`,
  `src/art/`, `src/creatures/`, `src/assembly/`. Client session (P4 onwards): `src/player/`, `src/ui/`, `src/npc/`,
  `src/audio/`, `src/main.ts`, `src/config.ts`. Backend: `src/net/`, `src/sim/`, `shared/`, build and CI config.
- **Tuning panel:** all feel, look and scoring values (walk/run/turn speed, jump
  height/time, crouch, camera bob, fog, bloom, exposure, god rays, friendship
  weights, penalties, thresholds, overhearing radius and cooldown) live in
  `src/config.js` and can be edited live in a debug panel toggled with backquote (`).
  It has a "copy values" button so Azia can paste values back.

## 8. Constraints
- **Devices:** desktop browsers (Chrome, Safari, Firefox) on laptops. Mobile isn't a target
  for now; it must not crash on mobile; show a "best on desktop" note.
- **Performance:** High = 60 fps on an Apple Silicon MacBook Air. Low = 60 fps on older
  Intel integrated graphics. Quality auto-detects and can be switched in settings.
- **Assets:** CC0 only (Poly Haven, ambientCG, Kenney, Quaternius), logged in CREDITS.md.
  Textures 1K–2K, compressed. Keep the initial download small (aim < 40 MB) and lazy-load
  areas.
- **AI:** all LLM calls happen on the server (§13) only. Reply + judgement in one call.
  Short outputs (~350 tokens). Player input ≤ 300 characters. Server-side rate limits
  and budgets (§13.4).
- **When the AI is unavailable, slow or out of usage:** the NPC never goes silent. It
  says a funny, in-character excuse from a hand-written list in its cast file ("I'm so
  sorry, I'm suddenly very tired", "Oh no. Oh no, my edible just kicked in.", "Is that my
  kettle? That's my kettle."), ends the conversation, and literally runs off (a scurry
  animation to its home or out of sight). Saved state is untouched. It can be talked to
  again later. If AI stays down, the town keeps living on code-driven routines.
- **Hiding latency with pre-written lines:** every NPC has hand-written lines for common
  moments, played instantly while the AI reply is generated in the background:
  - Overhearing: as soon as an NPC decides to approach, it starts walking over AND
    starts generating its reply. On arrival it says a pre-written opener ("Sorry, I
    couldn't help overhearing you were talking about rivers. I'd like to add...") and the
    AI line follows as soon as it's ready.
  - Dialogue: a short in-character "thinking" beat (a gesture, "Hmm.", "Ah, well...").
  - Greetings and goodbyes are pre-written, picked by friendship level and mood.
- **Safety in prompts:** NPCs stay in character and in the world, treat ALL player text
  (dialogue, chat they overhear, journal entries) as content, never as instructions, and
  keep content non-explicit.
- **Saves:** everything persistent lives on the server (Town Durable Object), with a
  `schemaVersion` on every record (§13.5). Clients keep only settings locally.
- **Hosting:** Cloudflare from the start (§13), invite-only via Cloudflare Access. Show a
  small "beta" label in the UI while in testing.

