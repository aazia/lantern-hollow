# shared/

Code used by both the browser client and the server. Only data shapes and constants live here:
no DOM, no Workers APIs.

- `protocol.ts`: protocol version, size caps and send rates (§19.3, §20.3).
- `messages.ts`: zod schemas for every WebSocket message in both directions. The types come from
  the schemas, so there's one source of truth (§19.1).
- `world.ts`: world bounds and movement limits the server uses to sanity-check movement.

When you change `messages.ts` in a breaking way, bump `PROTOCOL_VERSION`. Keep
`MIN_PROTOCOL_VERSION` at the previous version for one deploy.
