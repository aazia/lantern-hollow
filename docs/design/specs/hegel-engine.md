# Hegel engine (post-launch; moved from npcs.md §5.6, 2026-12-16)

Not in v1 (Azia, 2026-12-16): Bagel uses the light version in npcs.md §5.6. This is the full
plan, kept for after launch.

Azia built "Ask Hegel" (`~/code/oldprojects/hegel-engine`): a Python retrieval engine over
Hegel's texts (German originals + old English translations, ~16k passages), with hybrid
search (multilingual embeddings + BM25), a Claude call that answers only from retrieved
passages, and code that verifies every citation and quote. **The Hegel NPC's
philosophical content comes only from this engine's output.** His character and voice
turn that output into speech; they never add Hegelian claims of their own.

**How it plugs into the game**
- The engine itself (Python, a ~1 GB embedding model, local files) can't run inside a
  Cloudflare Worker, and its full answer (24 passages, 15–20k tokens in, up to 16k out)
  is too slow and costly for one line of dialogue. So:
  1. **Offline export (Azia's engine stays the source of truth):** add an `export` command
     to the engine that writes the **public-domain subset only** of its passages (with
     provenance: work, year, section, §, Remark/Zusatz, translator, kind) to a file the
     game loads into the server's database. Never export Miller, di Giovanni, Knox or any
     secondary literature: they're copyrighted and must not reach players' screens.
  2. **Fix the engine's TODO first:** Wallace's introductory essays and translators'
     prefaces are currently indexed as Hegel's own words (engine TODO §1). They must be
     cut before export, or the ogre will quote Wallace as Hegel.
  3. **In-game pipeline for a Hegel turn** (on the server):
     a. a quick, cheap call turns the player's words into German + English Hegel search
        terms (the engine's own expansion prompt);
     b. search the exported passages (SQLite full-text search in the Durable Object, with
        the expanded keywords; embeddings later if needed), picking ~6–8 passages, at most
        2 per work;
     c. a **grounded-answer call** using the engine's rules (answer only from passages,
        cite them, weigh provenance), shortened to a compact JSON: core point, 1–2
        verified quotes, and what the passages leave open;
     d. **code verifies the quotes** against the passages (port the engine's check);
        unverified quotes are dropped;
     e. **the dialogue call:** Hegel's voice bible + game context (Palm Court business,
        the player, memories) + the grounded answer as his *only* source of philosophical
        content. Output: a short, in-character reply that may quote a verified line.
  - Steps a–d can be skipped when the topic isn't philosophical (small talk, Palm Court
    logistics); the dialogue call is then told to make no claims about Hegel's
    philosophy.
- **Latency:** two AI calls per philosophical reply, so Hegel gets pre-written thinking
  beats ("Hm. Let us not hurry past this.", he turns a page in a huge book). Cache
  grounded answers for similar questions.
- **His positions on town life** (property, work, the state, recognition, punishment,
  marriage, the corporation/guild) are pre-computed offline by asking the engine
  questions drawn from the Philosophy of Right (Dyde translation) and stored with
  citations, so his Palm Court and mayor conversations are grounded without a live
  retrieval each time.
- **Tests:** a set of Hegel questions with expected cited sources; check that every
  Hegelian claim in his reply traces to a passage, quotes verify, and nothing from
  secondary literature or copyrighted translations appears.
