---
date: 2026-12-16
session: client
topic: The 18+ question, asked only when a new account is made
files: [src/ui/adults.ts, src/player/online.ts, src/net/client.ts]
---
- **Asked only when needed:** the game connects as usual; a returning player is never asked. When the server
  closes with 4005 `adults_only` (a new account without `adult=1`; nothing was stored, backend1's #314), a card asks
  "Are you 18 or older?".
- **Yes** is remembered on this device (`localStorage`), and the game connects again with `adult=1`; later visits
  send it from the start. **No** shows a kind "not yet" card; the game doesn't connect again and keeps nothing.
- The card blocks movement keys while it's up. Its words are the client's for now; characters review them.
- This stands in for accounts.md §17 step 4's "18+ only" notice until the sign-up screens (invite code, notices)
  are built.
