---
date: 2026-12-16
session: client
topic: A deal an NPC suggests in talk
files: [src/ui/talk.ts, src/ui/deal.ts, src/player/online.ts]
---
- **A button, never a card that opens by itself** (the PM): when the server's `dealSuggest` arrives (backend2's
  #264), the talk box with that NPC shows "Look at the deal". Clicking it asks the NPC what it has (`wares`), as
  "Make a deal" does, and the card opens filled in with the suggested terms and the NPC's line.
- **Only while you're talking with that NPC:** a suggestion that arrives while the talk box is closed, open with
  someone else, or while a deal card is open is dropped. A newer one replaces the button, and closing the talk box
  drops it. The 5 m rule applies at the click.
- **Agree still binds only what the NPC said yes to:** the suggestion's `ok` counts only if the card shows exactly
  its terms. The card leaves out what it can't show: things to give that aren't in your bag (on a trade), and things
  to get that aren't on the NPC's shelf. A due day that isn't one of the card's choices moves to the next one. In
  those cases the card asks the NPC about the terms it shows, and Agree waits for that answer. The server re-checks
  on Agree either way.
