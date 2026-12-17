---
date: 2026-12-16
session: client
topic: A "Beta" label and an in-game bug report (launch checklist)
files: [docs/LAUNCH-PLAN.md]
---
- A small "Beta" pill sits by the gear; it and ⚙ → "Report a bug" open one card with a text box (≤1000 chars) and
  Send. Esc, a click outside or the pill close it; keys typed in it never move you. Text is set with textContent only.
- A report attaches context that names nobody (backend1's `bugReport` schema): the build (the bundle's file name),
  quality, browser and GPU strings, position rounded to a metre, which panel is open, the connection, the last 20
  console errors (≤200 chars each) and the time. Never a screenshot.
- With no server listening (solo, offline, or until backend's message lands) a report is kept on this device (up to
  five) and sent on the next connection; the card says so.
- The pill is hidden in screenshot mode (?shot) so the goldens don't change, and `BETA` in src/ui/bug.ts turns it off
  after the beta.
