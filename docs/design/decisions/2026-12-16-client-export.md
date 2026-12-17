---
date: 2026-12-16
session: client
topic: ⚙ → Privacy and data offers "Export my data"
files: [docs/design/accounts.md, docs/design/drafts/account-delete.md]
---
With backend1's GET /me/export (#396): the privacy screen (⚙ → Privacy and data) now ends with characters' export
section: what the file holds, "Export my data", "Gathering your things…", then "Your file is ready." and a Download
link. Solo it waits ("You can export once you're connected to the hollow."). Lines added with characters, [DEFAULT, Azia to
confirm]: too soon (429) "You made a copy not long ago. You can make another in an hour." ("in {n} minutes" when the
server says); no account yet (404) "There's nothing to export yet.";
unreachable "Couldn't reach the hollow just now. Try again in a moment." Deleting the account follows when the server
half lands.
