---
date: 2026-12-17
session: client
topic: Ops alerts in the admin view
files: [docs/design/engineering.md]
---
Backend1's ops alerts (#444, engineering.md §19.10) get their own admin panel beside Relationships, apart from the
wellbeing banner (which is about a person, and stays as it is): an "Ops" button, only after `adminWelcome`, that shows
how many are unseen ("Ops (2)", warm when any wait); the panel lists them unseen first, newest first, each with what it
means in a line ("The world stopped ticking", "A prompt-injection attempt"…; an unknown kind shows as it is), when, how
many times, its numbers-and-ids detail as text, and Seen (POST …/:id/seen; a failure says so and keeps it). Fetched on
adminWelcome, on opening and on Refresh; never stored.
