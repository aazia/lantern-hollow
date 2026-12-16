---
date: 2026-12-16
session: visuals
topic: People's levels of detail, and welding merged people meshes
files: [src/assembly/merge.js, src/assembly/lod.js, src/creatures/lod.js, src/creatures/assemble.js, content/plans/index.json, tools/sheet/crowd.html]
---
- Measured first (tools/sheet/crowd.html, 28 people): the crowd is limited by GPU vertex skinning and per-draw
  cost, not by CPU draw submission (about 1 ms a frame), animation (none) or pixels. The merge left clothes and parts
  as triangle soup; welding them into indexed meshes cut people from 7.7 to 4.9 ms on High with no visual change.
- Levels of detail are index ranges into one buffer per merged mesh (meshoptimizer over the same vertices: skin
  weights, colours and UVs untouched): level 1 past 7 m keeps 35% and drops small pieces; level 2 past 16 m keeps
  20% (clothes 35%: layers simplified harder let the one beneath show through); level 3 past 40 m is not drawn or
  animated. Glows never drop (lights carry), eyes never drop (checked at 16 m on the riverbank camera: without them
  people read as blank faces, PM's concern). Hysteresis 1.5 m. [DEFAULT] in content/plans/index.json lod.
- People outside the camera's view are not drawn (their merged meshes had no culling of their own).
- Callers (client: townsfolk, others) call person.update(dt, camera) instead of mixer.update(dt); positions stay
  theirs and keep updating at every level, so someone walking back out of the fog is where they should be.
- crowd.html now matches the game's High (pixel ratio 1.5, 4x MSAA target) and reports peopleMs against the same
  frames without people, so the 4 ms budget check doesn't drift with the machine: High about 3.2 ms, Low 2.8 ms.
