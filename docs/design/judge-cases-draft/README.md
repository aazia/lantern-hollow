# Judge calibration cases: draft (characters)
`calibration-extra.jsonl` holds 15 more cases per NPC (90), bringing each to 25 as npcs.md §5.3 asks.
They use the same format as `tests/judge/calibration.jsonl`. Each is written from that NPC's own
`recognised_when` and `falls_flat_when` lines in `content/cast/friendship/recognition.json`.

The characters session writes only under docs/, so backend2 reviews these for schema and balance
and appends them to `tests/judge/calibration.jsonl`. Then this folder is deleted.

Checked before handing over:
- every case parses with `CalibrationCase`
- no id repeats the existing set
- each twin expects exactly what its fluent case expects
- falls-flat cases expect relevance 0–2 and recognition 0 (on topic, but missing the person; agreed with backend2)
- the friendship delta at both corners of every case's score ranges falls inside its `expect.delta` for that NPC's r

No real names, no raw messages, no found lines from friends.
