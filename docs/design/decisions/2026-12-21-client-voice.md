---
date: 2026-12-21
session: client
topic: Proximity voice, the client (plan A3)
files: [src/voice/rules.ts, src/voice/controller.ts, src/voice/browser.ts, src/ui/voice.ts]
---
- Voice is offered only when the server's welcome says `voice: true` (and "voice" is not in `welcome.off`), on a desktop (not a coarse pointer) whose browser has the microphone API, WebRTC and Web Audio.
- Push to talk only, hold **B** (V, T, Enter, A, I, J, M, N, F, Space are taken). The key is released by key-up, window blur, or focusing a text field. It does nothing before you have joined.
- A "Join voice" button by the quality button asks for the microphone (a click, so the browser may ask) and joins; clicking again leaves. First join says "Voice is not recorded or monitored." Settings has the microphone choice (remembered on this device, swapped under a live call).
- The browser calls our `/voice/start|publish|pull|renegotiate|leave` (relay-only TURN), pulls only who `voice { hear }` lists, never itself or someone blocked, and lets go of those who leave earshot.
- Sound: Web Audio per voice, full volume inside 2.5 m, fading smoothly to nothing at 14 m, panned left/right by where they stand relative to where you face. Voices play whether or not the game's own sound (N) is on.
- Speaking marker: a ring and ♪ on the name of whoever the server says is talking. Right-click menu: "Mute their voice" (for you only, this visit) and "Block their voice" (the server's, both ways, kept); the block label follows the server's list.
- A reconnect while joined starts the call again with the same open microphone. Closing the page leaves.
- Not done: reconnecting audio after a media-server drop that the page cannot see (the browser's connection state is not watched yet); a mute that is remembered between visits.
