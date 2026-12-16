Hills and dells (landscape PR 1; Azia: more ups and downs, slopes walkable; the shapes are the visuals session's call).

The ground now has 15 hand-placed hills and dells (content/world/terrain.json): smooth bumps from −1.5 m to +3.6 m (a settler is 1 m), 7–12 m across. Each one adds h·(1 − t²)² to the ground, in core heightAt (src/core/terrain.ts `lift`, its data generated into src/core/terrain-data.ts by tools/world/terrain.mjs), so the server and the client share one ground. They sit on the walkable valley floor, about 20 m from the river line, not on the valley's sides, which already rise steeply.

What stays as it was: the river and its banks (the lift is 0 within 3 m of the water and full by 9 m), so the bridges, deck ends and swimming don't change; every place in places.json (0 within 6 m, full by 12 m), so the village, market, glade, Palm Court, the well and the arrival stay flat. A unit test pins both promises to 1e-9 (tests/unit/hills.test.ts). Slopes stay under about 0.55 (29°), so every hill is walkable; no new water anywhere. Tents: pitchProblem already refuses steep spots when pitching.

Why hills like this (references, as Azia asked): A Short Hike (gentle, walkable rises that reward climbing with a view), The Legend of Zelda: Breath of the Wild (its "triangle rule": rises that hide what's behind them until you top them), and Journey (soft rolling dunes that you crest to see the next place). From the hilltops you look out over the river and the caps.

The pond (landscape PR 3) stays wade-only; diving from the pond into a new world is post-launch (Azia).
