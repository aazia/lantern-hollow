# shared/

Code used by both the browser client and the server. Only data shapes and constants live here:
no DOM, no Workers APIs.

- `protocol.ts`: protocol version, size caps and send rates (§19.3, §20.3).
- `messages.ts`: zod schemas for every WebSocket message in both directions. The types come from
  the schemas, so there's one source of truth (§19.1).
- `judge.ts`: zod schema for the friendship judge's output (npcs.md §5.3): all nine scores 0–3, flags,
  reason, topics, quote used. No delta: code computes it (`src/sim/friendship.ts`).
- `items.ts`: items as data: `ItemDef` (what an item is), `ItemStack` and `Inventory` (what a player
  carries), `checkItems` / `checkInventory` validators and `freshness` (spoilage, survival.md §16.5).
- `quotes.ts`: zod schemas for the NPC quote banks (`content/cast/quotes/*.jsonl` and
  `*.paraphrase.jsonl`, npcs.md §5.2) and `checkBanks()`, which also enforces the bank-wide rules:
  copyrighted quotes under two sentences, at most 5 per copyrighted author, unique ids, file ↔ npc ↔ kind.
- `world.ts`: world bounds and movement limits the server uses to sanity-check movement.

When you change `messages.ts` in a breaking way, bump `PROTOCOL_VERSION`. Keep
`MIN_PROTOCOL_VERSION` at the previous version for one deploy.
