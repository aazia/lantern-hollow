---
date: 2026-12-17
session: client
topic: The invite screen and Azia's invite codes panel
files: [docs/design/accounts.md]
---
With backend1's #477 (accounts.md §17 step 3). A new account the server closes with 4008 `invite_needed` sees one
card, "An invitation", with a code field that is forgiving: case, spaces and dashes don't matter, and it shows the code
grouped as XXXX-XXXX-XX. The code goes in the body of `POST /me/invite`, never a URL. It is never logged or stored, and
the field is cleared once the server holds it. Then the game connects again, once; after a 4008 it never reconnects by
itself. A wrong code and too many tries ("You can try again at 4:20 pm", the player's own time) are said in characters'
words [DEFAULT, Azia to confirm]. The 18+ question (4005) comes first if it's needed.

Azia's "Invites" button (after `adminWelcome`, beside Ops) opens a panel. She makes a code with a label (required) and
optional days to expiry (at most 90), and the code shows once with Copy. Closing the panel drops it, and nothing else
keeps it. The list shows who each code is for, when it was made, and whether it was used (by which settler), revoked or
expired; unused ones can be revoked. The tent frog's "bring a friend" answer is characters'.
