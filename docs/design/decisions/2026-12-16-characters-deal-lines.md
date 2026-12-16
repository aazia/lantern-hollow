Deal lines: what each NPC says when trading, lending and keeping promises

For v1's simple deals (agreements.md §21.7; backend2 #237), each of the six NPCs has a small
line bank in content/cast/deals/<npc>.json, keyed by the server's codes: accept, each refusal,
remind, late, kept, broken and mended, with {items} and {due} filled by code. The lines are in
each voice and short. A broken promise is said once, to the player who broke it, in the NPC's
own way: Hank names the day and stops; Simone is very polite and says she noticed; Bernardo has
written it down and closed the page; Bagel asks why; Augie counted the days; Lune says it's fine
and then that it isn't. Mended lines let the relationship turn around. No gossip about broken
promises until Azia decides. [DEFAULT, Azia to confirm]
