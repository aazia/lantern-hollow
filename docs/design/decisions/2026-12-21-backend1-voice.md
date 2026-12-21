# Proximity voice: rules and media server (backend1, plan A1 and A2)

Azia said go on 20 Dec: voice in v1 at about $0, push to talk by default, no clip for reporters, NPCs ignore voice, a one-line "voice is not recorded or monitored" notice.

- **Media server:** Cloudflare Realtime SFU, audio only, relay-only TURN. Each settler has a publishing session and a receiving session. The browser never talks to Cloudflare's API: it calls our `/voice/start`, `/publish`, `/pull`, `/renegotiate`, `/leave` (Worker → Town DO), so the app secret and TURN key stay on the server and the server decides who may pull whom.
- **Who hears whom** (`src/sim/voice.ts`): within 12 m, staying until 15 m, at most 6 voices, nearest first; recomputed every second by the Town. Ghosts and the dead neither speak nor hear; a block hides both ways; a voice ban removes you. The client is told `voice { hear }` and may pull only those; a pull of anyone else is refused, and a track the server no longer allows is closed on the media server (so a modified client cannot keep listening).
- **Push to talk:** `voiceTalk` messages; those who hear you get `voiceTalking` (a speaking ring). Nothing is recorded.
- **What is written down** (migration 43): `voice_log` (join, leave, talk, stop; on talk, the ids in earshot) for 14 days, for reports; `voice_blocks`; `voice_bans`. Blocks and log rows about you are in your export and removed with your account. No audio is stored or listened to, so the notice stays true.
- **Off by default:** `VOICE=on` and four secrets (docs/runbook.md). The Permissions-Policy now allows the microphone for the page itself; camera and location stay off.
- **Cost:** checked Cloudflare's pricing on 21 Dec 2026: $0.05/GB egress after 1,000 GB a month, shared by SFU and TURN. Usage alert at 100 GB (runbook).
- **Still open for Azia (§16.10):** someone saying aloud that they will hurt themselves reaches nobody, because voice is neither recorded nor monitored. The text path (care lines, alert) is unchanged. A5's notice says so plainly; whether anything more is wanted is Azia's call.
- **Next:** A4 moderation (mute, block, voice ban, the report timeline), A5 copy and docs, then the client (A3) once this has merged.
