---
date: 2026-12-16
session: backend1
topic: A new account makes its first settler before it plays
files: [shared/messages.ts, server/core/town-core.ts, server/town.ts]
---
- **The flow:** `welcome.needsSettler: true` tells the client to open settler creation after the first-login notices.
  The client sends `settle {settler}` (the same SettlerDraft as `rebirth`).
  - The answer is `settled {playerId, name}`, plus `joined` to everyone with the new name.
  - Or `error settle_refused`: `bad_settler`, `name_taken` (unique among the living, ignoring case) or
    `already_settled`.
  - It is the same person (same row and id), so there's no reconnect. Retries are safe (msgId).
- **The hold:** until then the server ignores the account's moves, so it waits at the arrival bank. talk, chat, act,
  ask, deal, chess and report get `error settle_first`. hello, ping, typing, settle, noticesSeen and bugReport pass.
- **Who is held:**
  - only accounts made after the switch first ran: `meta.settle_since`, set once when the platform boots this code;
  - existing accounts and testers are never held;
  - local dev identities (bots, e2e) take a default look unless the URL has `&create=1`;
  - staging, behind its gate, behaves like production.
- The unit-test harness leaves it off unless a test turns it on (`firstSettler`).
