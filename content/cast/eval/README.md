# Voice evaluation sets (characters)

- `voice-attribution.jsonl`: the blind attribution test set (living-npcs.md §14.8a, PROMPTS P9).
  60 short lines, 10 per AI NPC (Bagel, Simone, Hank, Bernardo, Lune, Augie), each answering
  one of 10 shared neutral prompts (weather, a stranger's question, bad news, a gift, ...).
  Lines are shuffled and carry no speaker. Fields: `id`, `prompt_id`, `prompt`, `line`.
- `voice-attribution.key.json`: the answer key (`id` → NPC id). **Never give it to the judge.**

Use: the judge gets the lines plus all voice bibles and guesses each speaker; target ≥ 85%
correct per NPC. This hand-written set is the baseline: if the judge can't tell these apart,
the voice bibles need work before the sim's lines are tested. Lines avoid naming the speaker
or their companions, so the judge has to go by voice. Written by Claude from the voice bibles;
Azia edits.

- `voice-attribution-newcomers.jsonl` and `.key.json`: a second, harder set (16 Dec) for the NPCs who
  arrive after launch (Lune, Augie, Bernardo), aimed at the pairs most likely to blur: Augie and Simone
  (both fairy-folk now), Lune and Simone, Bernardo and Bagel. 36 lines, 6 per NPC, all six NPCs on the
  same 6 prompts (someone new in town, leaving, being written about, a secret, a quarrel, music). Run
  with `npm run test:voice -- --set content/cast/eval/voice-attribution-newcomers.jsonl --key
  content/cast/eval/voice-attribution-newcomers.key.json`.
