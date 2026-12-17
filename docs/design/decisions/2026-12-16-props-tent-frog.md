# The tent frog in the world (tent insides PR T3)

The third of the three approved tent-insides PRs.

- **What:** Astra's tent frog (made by Azia with Astra) sits on its lily pad beside the door of every standing tent,
  at her layout's spot: just outside the door, on the opposite side from the claim stake. A bare claim has no frog.
- **Size:** the frog is 15 cm, its own size whatever the tent's.
- **Motion:** it idles and blinks now and then. Its croak and hop clips play on request (`playFrog`).
- **Cost:** three levels, switching at 8 m and 20 m. Only the level on screen animates, and only within 30 m.
- **Not solid.**
- **Client's frog card:** agreed with client.
  - `tentFrogOf(playerId)` (src/player/camps.ts) gives the player's own frog;
  - the frog group carries userData.kind 'tent-frog' and userData.owner;
  - `setFrogName` and `setFrogAwake` keep their values for naming and awakening later, and show nothing yet.
  - Client's placeholder frog stands in with `?props=old`, or if the frog model can't load.
- **The claim stake keeps Astra's size** (Azia, on PR T2): the pegs and cord mark the claim.
