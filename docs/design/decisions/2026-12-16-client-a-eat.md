---
date: 2026-12-16
session: client
topic: A → Eat
files: [src/ui/actions.ts, src/ui/inventory.ts]
---
- The A menu offers **Eat the {food}** when you're connected and carry food (survival.md §16.2, "A → Eat"). It
  picks for you: what's going stale first, then the biggest fresh meal.
- Rotten food is never offered there; it stays in the bag, where you can still choose to eat it.
- The bag's own Eat stays for choosing something else. The server decides what eating does.
