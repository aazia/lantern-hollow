---
date: 2026-12-16
session: client
topic: ⚙ → Privacy and data offers "Export my data"
files: [docs/design/accounts.md, docs/design/drafts/account-delete.md]
---
With backend1's GET /me/export (#396): the privacy screen (⚙ → Privacy and data) now ends with characters' export
section: what the file holds, "Export my data", "Gathering your things…", then "Your file is ready." and a Download
link. Solo it waits ("You can export when you're online."). Lines not in characters' draft, [DEFAULT, Azia to confirm]:
too soon (429) "One export an hour. Try again later."; no account yet (404) "There's nothing to export yet.";
unreachable "Couldn't reach the hollow just now. Try again in a moment." Deleting the account follows when the server
half lands.
