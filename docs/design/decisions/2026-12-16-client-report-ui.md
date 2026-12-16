---
date: 2026-12-16
session: client
topic: The report button (v1, specs/trials.md §1–2)
files: [src/ui/report.ts, src/ui/notes.ts, src/player/others.ts, src/player/input.ts]
---
- **Opening:** a right-click on a settler (one that stays put; a right-drag is looking around) opens a small menu
  with their name and **Report to the wishing well**.
- **The box:** "Say what happened. Only Azia reads this; the other player is never told." A required reason, at
  most 500 characters; "Drop it in the well" / "Never mind". Esc and a click outside close it.
- **Replies:** the only one is a quiet note to you: "Your note is in the well. Only Azia reads it.", or the well's
  reason for refusing. Nothing shows in the world.
- **Who:** solo there is nobody to send it to, so no menu. The server decides who may report whom and how often.
- **Server side:** proposed to backend1: `report {playerId, reason}` → `reportDone` or
  `error report_refused {reason}`. The client's real connection is wired once that lands. Until then the UI is
  tested through the fake connection.
- **Notes:** short notes at the bottom of the screen are now their own module (src/ui/notes.ts), shared with the
  survival notes.
