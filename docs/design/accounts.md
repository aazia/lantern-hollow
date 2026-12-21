# Lantern Hollow — Accounts, login, invite codes, sign-up flow

Part of the design docs. Section numbers (§) match across all files; CLAUDE.md has the map.

## 17. Accounts, sign-up and first launch
- **Login is Cloudflare Access with email one-time codes:** the player enters their email,
  gets a code, and is in. No passwords are stored by the game.
- **Who can join: invite codes.** Access lets anyone with an email authenticate, but the
  game server only creates an account with a valid invite code. Azia generates codes in the
  admin view (single-use, optional expiry, labelled with who it's for). Later, trusted
  players could get codes to invite friends [DEFAULT off].
  Note: Access's free plan covers up to 50 users; past that, revisit.
  **As built (2026-12-17):** codes look like `XXXX-XXXX-XX` (Crockford base32, 50 bits;
  typing is forgiving about case, dashes and O/I/L). Only a code's SHA-256 is kept
  (`invites`, migration 35). A new code appears once, in the admin view's response, and is
  never logged, audited or alerted (the audit log has its id). The client sends what was
  typed in a request body, never a URL (URLs end up in edge logs): `POST /me/invite {code}`
  answers 200, 400 `invite_invalid`, or 429 `invite_wait` with `retryAt` (after 5 wrong tries
  an hour from one email). A valid code is held for that email for 10 minutes; the socket
  that follows uses it, in the same transaction that makes the account. A new account with no
  code held gets close code 4008 `invite_needed`, and nothing is stored. Returning players and rebirths never need one.
  `INVITES=on` turns it on (production); dev, tests and the gated preview leave it off.
  Admin: `GET/POST /admin/invites` (label required, `expiresDays` optional, at most 90),
  `DELETE /admin/invites/:id` (unused codes only). A deleted account's invite stays used and
  linked to no one.
- **First open, no account yet (sign-up flow):**
  1. Title screen with the game's art and music → "Enter the hollow".
  2. Access login (email → code).
  3. Invite code.
  - **Adults only (Azia, 2026-12-16):** before connecting, the client asks "Are you 18 or older?". No shows a kind
    "not yet" and sends nothing. Yes connects with `adult=1`; the server makes a new account only with it and
    otherwise closes the socket with 4005 `adults_only`, storing nothing. Existing accounts are all adults.
  4. Short notices, one screen each, plain language: 18+ only; privacy (your messages go
     to an AI service and are stored on the game's server; what's kept, how to export or
     delete); the hollow has ears (NPCs overhear and gossip; use /w to whisper); if you tell an NPC you
     are about to kill yourself, the game alerts Azia so a real person knows (§16.10).
  5. **Create your settler:** name (unique in the world, checked; no apostrophes), skin, eyes, hair, clothes and tent
     (settler-creation.md §2). Kin, body, face and glow are the same for everyone. There is no keepsake, "drifted from" or
     "leaving behind", so NPCs never see any of them (nor kin), including on older records.
     Until the settler is made, the server holds the new account at the arrival bank: it can't
     move, talk or act (`welcome.needsSettler`, then `settle`; decision
     2026-12-16-backend1-first-settler). Local test accounts take a default look unless `&create=1`.
  6. → First arrival onboarding (§16.7).
- **Returning players** go straight from login to their tent (or wherever the game says:
  ghost state, bedside scene).
- **After final death (§16.6),** the player goes through step 5 again (new settler), not
  the notices or invite code.
- Account settings: change display preferences, export my data (journal, conversation
  history), delete my account (with confirmation). The deletion screen explains in plain
  language that NPCs will remember them only anonymously, as "a drifter", and offers the
  export first (backend.md §20.10).

