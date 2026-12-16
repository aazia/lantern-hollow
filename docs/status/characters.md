# Status: characters
**Done:** cast files for all six NPCs (#69 Hank, #73 Simone, #74 Bernardo, #78 Bagel, #79 Lune, #81 Augie; stacked on #53, merge in that order); the ancient hall with its never-stated truth (#70); creature colour forms (#68); conversation depth docs (#75); Messenger found lines for Lune, Simone, Bernardo, Augie and Hank, with Hank's belonging arc and motorhome (#59–#64).
**Next:** draft 15 more judge calibration cases per NPC in #76's format, under docs/ for backend2 to move into tests/judge/.
**Blocked:** nothing.
**Requests to other areas:**
- Backend: place the Town Hall; cast spots at (-26.7, 110) are placeholders for it (Bagel, Bernardo's steps, Lune, Augie's rafters).
- Backend: enforce Augie's invention-gated words (camera, film, movie, photo, lens, footage, screen) against world.inventions; they are a voice section, not in `banned`.
- Backend: Hank's spiral and his tender gossip seed (cast-profiles.md, Hank); load content/cast/goblins/pip.json.
- Backend: wire content/cast/eval/voice-attribution.jsonl into `npm run test:voice`; a zod schema for content/cast/quotes/*.jsonl.
- Visuals: new parts and clips in §7 of each character sheet; recolours of warden-b and Moss; exclude the tent frog from glitch effects.
- Secret designs live in subfolders of docs/design/ (hall/), kept out of the admin docs bundle.
**Needs from Azia:**
- Hall defaults: pieces from awakening 40, town-wide pieces, dusk gathering, a piece passes on at NPC death, +5 awakening on opening.
- Lune: 29 more ticked found lines than the cap of 60 allows; swap any in. Her recognition entry is still Claude's draft.
- Bagel's quoted tics wait for the Hegel engine export.
