# Lantern Hollow — Multiplayer: scale, chat, overhearing, eavesdropping, group talk, trust

Part of the design docs. Section numbers (§) match across all files; CLAUDE.md has the map.

## 12. Multiplayer (shared town, many players)
- **Scale target:** realistically **4–8 players online at once** (design and budget for
  this). Must stay smooth with up to 12 online (headroom for a busy night); hard cap
  configurable, and the design must allow scaling up later (no
  hard-coded limits; shard by area if ever needed). **At most 50 accounts, on purpose** (Azia, 2026-12-15: intimacy is the point). Test with 12 simulated clients. AI budgets in
  §13.4 are sized for 4–8 concurrent players.
- Client performance with many players: distance-based detail for other avatars, only
  nearby players animated at full rate, network updates throttled by distance.
- One shared world. Every player sees the others as a small character (chosen look and
  name), moving and animating smoothly. Network state is absolute snapshots (position,
  heading, animation) about 10×/s, interpolated on other clients. Messages can drop and the
  game must not care.
  **Looks, as built (2026-12-17):** the look made at settler creation (shared/settler.ts
  `SettlerLook`, one schema for creation, storage and the wire) goes out once per arrival, not
  in snapshots: your own in `welcome.look` and `settled.look`, everyone's on their entry in
  `welcome.players` and `joined`. A first settler or a rebirth re-sends `joined`. A stored look
  that no longer checks out is never forwarded (the drifter default is drawn), and a deleted
  account's look is never sent again.
- **Player chat (typing only):** speech bubbles above heads, readable within ~10 m
  (proximity), plus a global channel in a chat log. **Voice (v1, Azia 2026-12-20):** proximity voice
  for players only, on Cloudflare Realtime: audible within ~12 m, push to talk, block a voice, Azia's voice
  ban, no recording and no listening, NPCs ignore it (decisions 2026-12-21-backend1-voice.md and
  -voice-moderation.md; docs/runbook.md for secrets and the usage alert). Off until `VOICE=on` and the secrets.
- **NPCs overhear and react:**
  - Any NPC within the overhearing radius (~8 m, tunable) "hears" player chat.
  - A cheap first pass in code (keywords from the NPC's interests, their name, topics from
    the gossip log) decides whether it's worth an LLM call. Only then the NPC gets the last
    few chat lines and decides whether to chime in. The decision call returns
    `{ "action": "ignore" | "approach" | "eavesdrop", "line": "...", "quote_used": ...,
       "juiciness": 0-3, "gossip": "..." }`.
  - Reactions must be relevant to BOTH the conversation and the character (the goblin
    chimes in on the land or self-reliance, with Thoreau; the fairy on dreams, nature or
    desire; Hegel on freedom and recognition; the Chronicler on a book it reminds him of). Most
    of the time the answer should be `ignore`.
  - **`approach`:** the NPC stops its routine, walks over to the players (steering to
    ~2 m, avoiding obstacles), turns to face them, and only then speaks its line as a
    speech bubble, joining the conversation. Players can answer it (it becomes a group
    conversation, §12). It goes back to its routine when ignored for a while or the talk
    moves on.
  - **`eavesdrop`:** when the conversation is juicy (high `juiciness`) and the NPC is
    nosy (gossip disposition or a `nosy` trait), it does NOT engage. It sneaks to a hiding
    spot nearby (behind a mushroom stem, in tall ferns, under a cap), with a crouched,
    peeking animation, and keeps listening with a larger hearing radius. Players can
    spot it (rustling sound, a peeking head, occasional giggle). If a player walks up to it
    or says its name, it's caught: an embarrassed in-character excuse, then it scurries
    off. Whatever it heard goes into the gossip log under its name.
  - Discreet or disdainful NPCs never eavesdrop; they might leave the area if the talk gets
    too juicy for their taste.
  - **Whisper (private and addressed, Azia 2026-12-16; replaces the ~2 m radius):** `/w <name> words`
    reaches **only the named player, at any distance**, plus the sender's own echo. **No other player
    ever receives it**, however close, and it can't be eavesdropped by players. Refused (`whisper_refused`):
    `unknown_player` (no such living settler, or yourself), `offline`, `not_allowed`. Everyone may whisper
    (adults only). Kept for reports and moderation exactly like chat.
    - **NPCs can overhear it:** any NPC within ~3 m (`WORLD.whisperM`) of the sender **or** the recipient
      keeps the words as an untrusted, tainted memory about the whisperer (kind `overheard`; they only ever
      reach a prompt as a nonce record, security.md §15). Gossip and memory may pass it on **paraphrased,
      never verbatim** (backend2's gossip rules); the Forum never prints a whisper (Bernardo's voice file).
    - A whisper that may state an intent to die (§16.10 pre-filter) is never overheard.
  - Limits: at most one NPC reaction per ~20 s per area, a per-NPC cooldown, and never
    interrupting a player who is mid-conversation with that NPC.
  - What NPCs overhear can enter the gossip log ("I heard you two talking about
    Spinoza by the river").
  - Overheard remarks don't change friendship by default (tunable later).
  - **Built, part A (backend2, 2026-12-17):** the cheap pass (`src/sim/chat-react.ts`), the `overhear`
    decision job, and approach through the visit errand. Limits are in `CHAT_REACT` [DEFAULT, Azia to
    confirm]. Never toward a settler in their first 10 minutes, one mid-talk, or one with an open report
    from someone nearby (never revealed). Nothing is overheard near §16.10 words. Only public chat, never
    whispers. What it keeps is a tainted paraphrase. Part B, eavesdropping, hiding and being caught,
    comes next.
- **Group conversations:** if two players stand by the same NPC, both can join, and the
  NPC answers both (one LLM call per NPC turn, not per player). Each player's lines are
  scored for that player.
  - **Built (backend2, 2026-12-17):** up to 4 together [DEFAULT, Azia to confirm]; one turn at a time;
    the speaker's private notes never enter what the others hear; `talkHeard` and `talkGroup` on the
    wire; a leaving host hands the talk on; the lull's goodbye is heard by all. **§16.10 (Azia,
    2026-12-17):** a care turn is never heard by the group; the speaker then talks with the NPC alone,
    still listed, so the others see no leave and no gap. A care or bedside talk can't be joined.
- **Who makes the AI call:** always the server (Town Durable Object), once, then it
  broadcasts the result. An NPC handles one exchange at a time (busy state in the DO);
  others queue or get a pre-written "one moment, love" line.
- **Trust:** anything received from other players is untrusted. Escape all text, validate
  all state, cap message length and rate. Never let player text reach an NPC's
  instructions (prompt injection between players).
- **Late joiners** get the current world state from the server on connect.

