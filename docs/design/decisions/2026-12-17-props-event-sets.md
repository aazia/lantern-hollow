# Set dressing for the town project's gatherings (props, plan approved by the PM)

The lantern evening and the reading circle get their props; the river swim's follow once visuals' swim-bend beach
lands (the place, east bank (10.5, 98), is approved).

- **Data:** content/world/event-sets.json (schema in shared/event-sets.ts). Per event kind, at its place: the pieces,
  each in a phase, plus lantern strings between poles, lights, the floated lanterns, and `stands`.
  - Phases: `always` (part of the place; the only phase that may be solid), `setup` (from the event day's `setupAt`,
    06:00 New York, until it ends) and `live` (from its start).
  - `stands`: open ground beside the seats for the NPCs who come. The server switch to them is a separate PR, with
    backend2's OK.
- **Rules:** src/sim/event-sets.ts (pure, unit-tested) reads the server's `townEvents`.
  - An event announced or happening shows its set-up from setupAt to endsAt.
  - Done or fizzled shows nothing.
  - The floated lanterns are let go in the last 20 minutes of a happening lantern evening and drift downstream (−z),
    following the stream's middle.
  - Offline, solo or with an older server, only the `always` pieces show.
- **Lantern evening, at the cooking fire:**
  - Five lantern poles on a 4.5 m arc round the fire's open side, three sagging strings of paper lanterns, and a
    lantern on each pole's hook.
  - A crate of paper lanterns by Bernardo's stall.
  - 14 lanterns floated from the west bank by the fire, drawn at 1.6× to read beside the lily pads.
  - Spots avoid the giant's stem west of the fire and the bringer's bottle north of it.
- **Reading circle:**
  - A permanent reading stone at its centre, solid r 0.55, with the ground round it worn bare to 3.4 m (clearClaims),
    so the place reads as a gathering place without palms. Palms are Azia's call.
  - On its days: seven seats on a 2.6 m ring (the tent kit's stools and mats), copied pages on the stone, and two
    small lanterns.
- **Stand-ins until Astra's Batch 9:** her ids are paper-lantern, lantern-pole, lantern-crate, reading-stone,
  sitting-rock, towel-pile, towel-line and palm-small. They swap in place.
- **Lights:** each set's lights join the light pool's anchors only while it shows, so nothing changes on an ordinary
  night. Nothing draws from the seeded stream or adds to glowPts.
- **Colliders:** event-only pieces are walk-through, so an event never changes the world's solids. The reading stone
  is the only new circle.
- **`?props=old`:** draws none of it, but the stone stays solid.
