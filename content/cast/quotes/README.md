# Quote banks (characters)

One file per NPC: `<id>.jsonl` (verified public-domain quotes) and, where needed,
`<id>.paraphrase.jsonl` (ideas from copyrighted writers the NPC may talk about, never quote).
Rules: npcs.md §5.2; sources and status: docs/design/library.md.

- **Quotes** (`kind: "quote"`): copied **exactly** from a public-domain-in-the-US source text
  (Project Gutenberg, or Azia's files read-only), with author, work, translator, year, a
  locator and the Gutenberg ebook number. Every line was checked by script as an exact match
  (whitespace collapsed) against the source text on the date in `verified`. Never from
  memory: if it can't be checked, it's left out.
- **Paraphrases** (`kind: "paraphrase"`): no quoted text at all, only a plain summary of the
  idea to guide the NPC, who must say it in their own words and label it as paraphrase.
- Bagel has no quote bank: his philosophy comes only from the Hegel engine (§5.6).
- Schema: requested from backend (zod), see docs/status/characters.md.
