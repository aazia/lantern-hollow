---
date: 2026-12-16
session: client
topic: Bug reports and the first-login notices reach the server
files: []
---
With backend1's #373: ⚙ → Report a bug sends `bugReport` when online (a report kept offline goes on connecting; a
sent one is resent after a reconnect until `bugReported`). A refusal says so in words ("too many today" or "couldn't be
sent"). The first-login notices are now per account: seen on another device (the welcome's `noticesSeen`) counts on
this one, and seeing them here tells the server (`noticesSeen`); the device's own memory stays as the fallback.
