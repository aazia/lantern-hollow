Creature individuals are drawn from the species model with their DNA applied (`buildCreature(genome,
loader, { dna })`): genes change colours and sizes, a missing part is not attached, a damaged part gets a
ragged nick in its shader, and an odd eye repaints one iris in a clear colour from the species palette. A
flock of individuals costs the same draw calls as copies of the species; each quirk kind adds one shared
shader. The odd eye needs the creature-eye UV fix, so the two go to Azia together on the DNA contact sheet
(survival.md §16.4, assets §18.5).
