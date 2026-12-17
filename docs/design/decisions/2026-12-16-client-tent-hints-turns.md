---
date: 2026-12-16
session: client
topic: Tent-spot hints say where to turn; after marking a spot, A offers to move it
files: [docs/design/survival.md]
---
From the Hank-slice playthrough:
- When a spot won't do, the hint points to room nearby in words relative to where you face ("about 6 m ahead and to
  your left", "behind you"), never a compass point: players can only turn and have no compass. The server's own
  refusals (rarely seen; the client checks first) keep compass words.
- Once you've marked a spot, A offers "Move your tent spot" (the server re-claims) with "Your tent goes up at dawn
  where you mark it", instead of "Pitch your tent here" again; once the tent stands, neither.
