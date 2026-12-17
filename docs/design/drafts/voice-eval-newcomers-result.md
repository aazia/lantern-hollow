# Voice eval, newcomers set: result and the three misses (16 Dec)

Set `content/cast/eval/voice-attribution-newcomers.jsonl` (#390), judge `claude-sonnet-5-5`, one recorded
call, $0.1208 (run by the PM). Target ≥ 85% per NPC.

| NPC | Correct | Mistaken for |
|---|---|---|
| Bagel | 5/6 (83%) ✗ | Bernardo ×1 |
| Simone | 5/6 (83%) ✗ | Bagel ×1 |
| Hank | 5/6 (83%) ✗ | Bernardo ×1 |
| Bernardo | 6/6 | |
| Lune | 6/6 | |
| Augie | 6/6 | |

Overall 92%. **The newcomers are distinct**: Lune, Augie and Bernardo were never mistaken, and Augie
was never taken for Simone, the pair this set was built to test.

## The three misses: the eval lines, not the bibles
- **vn-004, Bagel → Bernardo** (a secret): "You may. I will keep it. But know that a secret shared is
  already half a confession, and you chose me. Why?" No "Hm.", no dialectic move, no turning the
  other person's view; a neat aphorism about confession reads as Bernardo the diarist. Bagel's bible
  is fine; the line didn't use it.
- **vn-023, Hank → Bernardo** (a quarrel): "Give it a few days. Feed them both. People talk easier with
  their hands full." Feeding people is Bernardo's soup and stall in his bible, so the judge followed
  the food. Hank's markers (the land, walking, plain outdoor advice) are missing.
- **vn-029, Simone → Bagel** (being written about): "I did, and it was cowardly and very kind, which is
  how he writes. …" A verdict on someone else with no "darling", no flirt and no seeing through
  *you*: it reads as Bagel's judgement. Simone's bible is fine; the line is under-voiced.

No bible borrows another's register: Bernardo scored 6/6, and none of his lines was taken for Hank
or Bagel. All three misses are short lines that left out the speaker's signature.

## Proposed fixes (need a re-record, ~$0.12, one call)
- vn-004 (Bagel): "Hm. You may. But a secret told is already half given away, and you chose me to give it
  to. Before you tell it, tell me: why me?"
- vn-023 (Hank): "Leave 'em be a few days. Then take each one out walking, separate. Hard to stay angry
  with your boots wet."
- vn-029 (Simone): "I did, darling. Cowardly and very kind, which is how he writes. You came off better than
  you deserve. So did I. Shall I tell you what he left out?"

No voice-bible changes proposed. The baseline fixture of this run stays as the record of the
first result; a re-record replaces it.
