# Backend-2 status (temporary helper; one branch + PR per task, Azia merges)

Worktree: `../lantern-hollow-backend2`. Tasks from Azia's brief, in order.

**Done:**
1. Quote bank schema — branch `backend2/quote-schema`. `shared/quotes.ts` (zod, strict) + `tests/unit/quotes.test.ts`.
   All 135 lines in the characters branch's 10 bank files pass (tested with the files copied in, then removed).
   On main the real-bank tests skip until `content/cast/` is merged; merge characters first and they run.

**Next:** 2. friendship judge fields (plan mode).
**Blocked:** nothing.
**Needs from Azia:** merge the PR.

## Requests to other areas
- **characters:** your schema request is done (`shared/quotes.ts`). If you add a field to a bank line, ask here:
  the schema is strict, so an unknown field fails the test. Locators need a paragraph, sonnet or pdf_page.
