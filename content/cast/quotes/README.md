# Quote banks (characters)

One file per NPC: `<id>.jsonl` (verified quotes) and, where needed,
`<id>.paraphrase.jsonl` (ideas from copyrighted writers the NPC may talk about, never quote).
Rules: npcs.md §5.2; sources and status: docs/design/library.md.

- **Quotes** (`kind: "quote"`): copied **exactly** from the source text, with author, work,
  translator, year and a locator. Public-domain-in-the-US sources first (Project Gutenberg,
  with the ebook number; `"pd"` says why). **Short quotes from copyrighted works are allowed**
  (Azia, 2026-12-15; npcs.md §5.2): each under two sentences; verified word for word against
  Azia's own copy (read-only); with author, work, year and a locator (edition and page); at
  most 5 per copyrighted author (public-domain authors unlimited); marked
  `"rights": "copyrighted"` so config can switch them off at once; on at launch. Their
  `locator.pdf_page` is the page in Azia's file and `source.copy` names the file; check
  against a print edition before any public release. Public-domain lines are marked `"rights": "public-domain"`.
- Every quote is checked by script as an exact match (whitespace collapsed) against the
  source text, on the date in `verified`. Never from memory: if it can't be checked, it's
  left out.
- **Paraphrases** (`kind: "paraphrase"`): for works we don't quote (or quote very little).
  No quoted text at all, only a plain summary of the idea to guide the NPC, who must say it in their own words and label it as paraphrase.
- Bagel's bank (16 Dec) uses only public-domain translations (Sibree, Loewenberg, Wallace, Haldane, Bosanquet) for npcs.md §5.6's light dialectic; the full Hegel engine (post-launch) brings its own verified passages.
- Schema: requested from backend (zod), see docs/status/characters.md.
