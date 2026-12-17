# Bernardo's and Augie's tents

Bernardo and Augie live in regular tents for now (Azia), listed in content/world/npc-tents.json. The PM approved the
plan, agreed with backend2. Each door faces the river, like every tent.

- **Bernardo:** a ridge tent at (−13.4, 93.05), behind his stall (−8.9, 99.3) and a little south. The cooking fire
  and bottle home H3 take the ground directly behind the stall. His old cast spot, (−16.8, 101), was inside H3's
  footprint.
  - It stands from the start, even solo: he has been inside it writing the Forum all along.
  - He steps out at (−12.52, 93.05).
- **Augie:** a dome tent at the dark grove's north edge (Azia), (15.75, −34.75): flat, dry ground among the grove's
  first mushrooms.
  - The grove edge at (15, −25) itself is a hump about 3.5 m high.
  - His tent stands from his arrival, and he steps out at (14.88, −34.75).
  - Visuals builds the grove round it later. No trail reaches it yet, and the long walks are accepted.
- **Looks:** like a settler's tent, with furniture and the claim stake but no frog (the frog is the settlers'
  helper).
- **Solid only while standing:** `npcTentColliders(arrived)` in src/core/npc-tents.ts gives the boxes. The client
  adds them to its tent solids, and the server adds them in refreshTents (backend2). Static colliders.json boxes
  would have been an invisible wall before Augie arrives.
- **Who has arrived:** backend2's `townsfolk {npcIds}` message (#410) will say. Until then the client marks an NPC
  arrived the first time it sees them in a snapshot, and keeps it.
- **Cast spots and arrival entries** for both moved to these doors (characters, #411).
- **Comparing:** `?props=old` draws neither tent, but keeps their solids.
