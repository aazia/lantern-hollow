---
date: 2026-12-16
session: client
topic: Whisper UI - /w name, completion, right-click, echo-only
files: [docs/design/multiplayer.md]
---
The client side of Azia's private, addressed whisper (backend1's #408):
- `/w name words` in the chat. The name is the longest online settler name the words start with (case ignored), so
  "Kip Moss" beats "Kip". After `/w ` the matching names are offered: Tab takes the first, a click takes any.
- A name with no words keeps the chat open on `/w Name `; no match says "Nobody awake by that name." and sends nothing.
- Right-click a settler: "Whisper" (above "Report to the wishing well") opens the chat on `/w Name `.
- A sent whisper is shown only from the server's echo ("you whisper to {name}: …"); a received one reads
  "{name} whispers to you: …". Both italic, in the log only, never a bubble.
- Refusals: offline "They're asleep just now.", unknown "Nobody here by that name.", not allowed "That whisper didn't
  reach them." (the last is a placeholder until characters word it).
