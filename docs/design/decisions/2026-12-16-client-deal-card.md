---
date: 2026-12-16
session: client
topic: The deal card and the journal's Promises
files: [src/ui/deal.ts, src/ui/inventory.ts, src/ui/talk.ts, src/ui/actions.ts]
---
- **Opening it** (agreements.md §21.7, backend2's #245): "Make a deal" in the talk box, or A → "Make a deal with
  Hank" within 5 m of a town NPC. It asks the NPC what it has (`wares`) and opens only when that answer comes; a
  refusal (asleep, busy, too far, no deals) shows the NPC's line as a note and opens nothing.
- **The card:** tabs Trade, Borrow (a lend; the player is the one borrowing, the PM) and Promise; rows of items with −
  and + (at most 4 per side), from your bag (never the knife or the tent kit) and the NPC's shelf (Borrow: only what
  it lends). Promise adds "Something else…" for things you'll bring but don't have yet. **No text field anywhere**
  (security.md §15).
- **Due days** come from the server's clock in New York days: "until dawn" sends `dueTonight` (the tent rule's 05:30
  dawn), then "tomorrow" and weekdays up to 7 days (`dueBy`). The NPC's `too_long` and its line say when that's
  too long; the card doesn't mirror per-NPC limits.
- **The NPC's line is the only feedback**: no prices, values or trust (CLAUDE.md §0). Every change asks again
  (`offer`, 400 ms debounce, at most one a second); **Agree** is enabled only while the NPC's last answer was yes to
  exactly the terms on the card, and sends those terms.
- **Promises:** a page in the journal listing open, late and broken deals ("Hank Walden's outgrown cap, back by
  Friday"). **[DEFAULT, Azia to confirm]** While you owe anything and no friend has given you the journal yet
  (arcs.md §6), J opens a panel that is only "Promises" (button "Promises (J)"): no writing buddy, no other pages; once
  the journal is given, Promises becomes a page in it. Settle
  ("Hand back", "Bring it") works within 5 m; otherwise it says "Find Hank to settle". Due-date events become quiet
  notes.
- **Wordings are characters'** (notes, hints, Promises lines) [DEFAULT, Azia to confirm].
- **NetClient.deal**: agree and settle are resent after a reconnect with the same msgId (they bind; the server
  applies each once); offer and wares are not.
