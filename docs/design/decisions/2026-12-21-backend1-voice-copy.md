# Voice copy and docs (backend1, plan A5)

- The one-line notice, shown the first time you join voice: **"Voice is not recorded or monitored."** (`content/cast/voice/v1.json`, with the how-to, block hint and refusal lines; backend1 wrote them while Characters is paused). It is true because no audio is kept or listened to; docs/runbook.md says not to add either without changing it first.
- The frog's voice answers carry `requires: "voice"` and are hidden while voice is off. The server lists `voice` in `welcome.off` until `VOICE=on` and the secrets exist, the same way it lists the deferred systems.
- Docs: multiplayer.md (voice is now in v1), security.md (voice paragraph, including the §16.10 gap: nothing hears a spoken threat, so the care path is the text one), runbook.md (secrets, the 100 GB alert).
- Open for Azia: whether anything more is wanted for someone who says aloud they will hurt themselves.
