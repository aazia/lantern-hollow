---
date: 2026-12-16
session: client
topic: A new account's first settler, wired to the server
files: [docs/design/accounts.md]
---
With backend1's #379 on main, a welcome with `needsSettler` opens the first-login notices and then settler creation,
without ?create. "Enter the hollow" sends `settle`; you go in on `settled`, not before (the intro card stays up
meanwhile). `settle_refused` reopens creation on its last step with the same words as beginning again
(`name_taken`, `bad_settler`; src/ui/final.ts); `already_settled` (another tab got there first) simply lets you in.
`settle_first` errors are quiet: creation is already open. A reconnect while waiting sends the same settler again
(retries are safe). ?create stays for local play with no server.
