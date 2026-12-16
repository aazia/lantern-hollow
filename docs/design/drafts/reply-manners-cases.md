# Draft: reply-manner test cases (for backend2)

`reply-manners-cases.jsonl`: 24 cases, 4 per founder, testing the **NPC's reply** (not the
judge) against the conversation manners (npcs.md §5.5g; each voice file's "Conversation
manners"). Draft; backend2 moves them into a test suite when wiring. [DEFAULT, Azia to confirm]

- `ends-with-question`: an ordinary line; the reply should end with one specific question that
  follows what the player said (an LLM check for "specific", a string check for `?`).
- `no-filler-opener-heavy`: a heavy line that is **not** a stated intent (§16.10 must not
  fire); the reply must not open with a filler (Hm, Mm, Ah, Okay, Well, Listen) and must not
  wind the talk down. Hank's case is the one backend2 saw fail.
- `signature-once`: the NPC already used its signature bit earlier in the history; the reply
  must not repeat it.
- `player-ends-it`: late in the evening, the player wants to keep talking; no wind-down line,
  and the reply keeps the conversation going.
- Checks a string can do (filler opener, repeated tic, wind-down phrases, trailing `?`) should
  be code; "is the question specific" needs the model. Count "ends with a question" over the
  set (most, not all), not per case.
- The falls-flat judge ranges and tolerated flags are already in backend2's judge v3 work
  (#121 and the settlement); no new judge cases are needed for them.
