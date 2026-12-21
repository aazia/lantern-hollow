# Voice moderation: blocks, bans, the report timeline (backend1, plan A4)

See 2026-12-21-backend1-voice.md for the rules and media server.
- **Block a voice** (`voiceBlock`): both ways, in the database, applied at the next tick; the other person is not told. You get `voiceBlocks` (names, yours alone) on arrival and after each change. Text chat is unaffected. There is no per-listener "mute" on the server: muting someone for now is the client's own volume control.
- **Voice ban** (Azia only): `POST /admin/voice/ban {playerId, hours?}` (for good if no hours), `/admin/voice/unban`, `GET /admin/voice/log?player=`; each is audit-logged. A ban closes voice only. The banned are let go at the next tick and cannot rejoin. It is a separate call from the report decision, so a report can end in a voice ban without a site ban, and without changing the report statuses.
- **Reports** now carry a voice timeline in their snapshot: only the two people's own entries (joined, left, started and stopped talking) and, on each start, whether the other was in earshot. No audio, no one else's ids. Reports made before voice have none. The reporter-side clip stays out, as Azia decided.
