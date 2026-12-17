---
date: 2026-12-17
session: backend1
topic: Invite codes, as built
files: [server/core/invites.ts, server/invite-hash.ts, server/migrations/0035_invites.ts, server/admin.ts, server/town.ts]
---
- **Gap (from backend2's v1 audit):** any email that passed Access got an account on first connect.
- **Decision (plan approved by the PM):** a new account needs an invite code (accounts.md §17), checked and marked used
  in the same transaction that makes the account. Returning players and rebirths never need one.
- **Secrecy:** only the code's hash is stored. A new code is shown once, in the admin view, and never logged, audited or
  alerted. The audit log records the invite's id, not the code.
- **Refusals:** close code 4008 with `invite_needed`, `invite_invalid` or `invite_wait`. Five wrong tries in an hour from
  one email means waiting, even with a good code; 50-bit codes make guessing hopeless anyway. Nothing is stored for a
  refusal, and the 18+ question is checked first.
- **Switch:** `INVITES=on` in production only. Dev, tests and the gated preview stay off unless a test is about invites.
- **Client:** an invite screen at sign-up step 3, sent as `invite=` with `adult=1`, with a message for each 4008 reason.
