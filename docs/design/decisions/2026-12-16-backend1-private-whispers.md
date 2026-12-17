---
date: 2026-12-16
session: backend1
topic: Whispers are private and addressed; NPCs nearby can overhear
files: [server/core/town-core.ts, shared/messages.ts, shared/world.ts, server/core/mind.ts, docs/design/multiplayer.md]
---
Azia (via the PM), superseding the ~2 m proximity whisper:
- **Addressed:** `chat {mode: 'whisper', to: <playerId>}` reaches only that player, at any distance, plus the
  sender's echo (`to`, `toName` on the line). No other player ever receives it.
- **Refused** with `error whisper_refused`: `unknown_player` (no `to`, yourself, or no living settler with that id),
  `offline`, `not_allowed` (canWhisper; everyone is an adult, so always allowed today).
- **NPCs overhear:** every NPC within `WORLD.whisperM` (now 3 m) of the sender or the recipient gets one tainted
  memory about the whisperer: "Overheard <from> whisper to <to>: <words>", kind `overheard`, rendered only as a nonce
  record (§15). Paraphrase before any repetition, gossip candidates and the Forum exclusion are backend2's
  (agreed 2026-12-16); NPCs never quote it to other players verbatim.
- **§16.10:** a whisper that trips the intent pre-filter (`mayStateIntent`) is still delivered but never overheard,
  so it can't become gossip.
- **Moderation:** whispers are logged for report snapshots like chat (7 days).
