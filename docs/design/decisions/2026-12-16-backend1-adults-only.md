---
date: 2026-12-16
session: backend1
topic: Adults only on the server: the 18+ gate for new accounts, everyone may whisper
files: [server/core/town-core.ts, server/town.ts, shared/messages.ts, shared/world.ts]
---
- **Adults only for launch** (Azia; CLAUDE.md §1 in #311). The young-player plan is dropped: the content-level code
  from #298 (`levels`, age bands, the admin hold) is removed, and #308 (ratings and filters) is parked as a draft
  for a possible future kids' hollow. Migration 25's `players.age_band` and `players.content_level` stay, unused.
- **New accounts need the adult answer:** the client asks "Are you 18 or older?" before it connects; Yes connects
  with `adult=1`. Without it the server makes no account, stores nothing, and closes the socket with 4005
  `adults_only`. Existing accounts are all adults. Dev identities (`?as=`, local and test) are test adults.
- **Everyone may whisper** (`welcome.you.canWhisper` is always true). A whisper (`chat.mode: 'whisper'`, `/w`)
  reaches only players within `WORLD.whisperM` (2 m) of the speaker, and the speaker. NPCs don't react to whispers
  in v1.
- This supersedes 2026-12-16-backend1-content-level.md.
