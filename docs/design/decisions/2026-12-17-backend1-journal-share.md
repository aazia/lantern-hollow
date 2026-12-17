### 2026-12-17 · backend1 · Sharing a journal page with the buddy (J4)
- **How sharing works:** the player shares one page with **Share with {buddy}** (`journalShare {entryId}`), and pasting
  it into a conversation is no longer how it's done. Only that page leaves the journal. From then on it is final (no
  edits), and a page written for the day's prompt answers it. Not while dead or at the bedside. Rate limit 3, refilling
  0.02/s.
- **The buddy's response** is a background job (prompt journalResponse.v1, the buddy's full voice, the page as a nonce
  record, §15). It writes what moved them, one craft note, a question and at most one verified quote, saved under the
  page and sent in `journal`.
- **§16.10, exactly as in conversation** (PM correction, 2026-12-17): the model's `intent` decides, and dark writing
  or fiction is not special.
  - **Stated intent:** Azia is alerted (`model`), and the buddy's only words are a `careShared` line. Nothing is
    scored, remembered or gossiped.
  - **No model** (mock, outage, budget): nothing is invented, and the keyword pre-filter alone alerts Azia
    (`keyword`, once per page).
- **careShared:** characters' 18 lines, 3 per NPC (content/cast/journal/*.json), now required in the bank schema.
  **Azia approved 2026-12-17.**
- **While the response waits:** the buddy, meeting the player, says one of their `sitWithIt` lines (once per page). A
  daily sweep re-tries for 7 days (`JOURNAL.respondWithinDays`), then the page stays as it is.
- **Not yet:** the prompt is unrecorded (the API key is at its limit until 2027-01-01). Its recordings and wellbeing
  cases (characters' draft #482, journal scene) are on the re-record batch. Scoring the discussion and the buddy raising
  the page in conversation come later.
