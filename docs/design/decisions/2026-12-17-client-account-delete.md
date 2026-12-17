---
date: 2026-12-17
session: client
topic: Delete my account in ⚙
files: [docs/design/accounts.md]
---
⚙ → Privacy and data now has "Delete my account" beside "Export my data" (accounts.md §17, backend.md §20.10, on
backend1's #433). The screen uses characters' wording (docs/design/drafts/account-delete.md) [DEFAULT, Azia to confirm]:
what is lost in five plain lines (memorial trees stay, without a name), the export offered first, then one typed
confirmation: the living settler's name (case and spaces ignored, as the server checks), or DELETE between lives and
before a first settler. "Keep my account" sits beside it, focused first; Esc does the same. A refusal says nothing was
deleted. Once the server answers `accountDeleted`, the client stops reconnecting and shows only the closing line, and
the game is held. Online only: in solo play the screen explains it waits until you're connected.
