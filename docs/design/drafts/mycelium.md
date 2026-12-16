# The mycelium (draft, backend2, 2026-12-16)

Azia's idea: the hollow's mushrooms are linked underground and pass things along, so the patches behave like one
living thing rather than a set of separate pickups. It builds on the mushroom field guide (`mushrooms.md`) and the
server wiring (#306). It's hollow biology, loosely inspired by real fungal networks. It's fiction, and it never
teaches real-world foraging.

**Built (v1):** `src/sim/mycelium.ts`, the `network` block in `content/rules/fungi.json`, Hank's `overpick` and `flush` lines in `content/cast/mushrooms/hank.json`, and the `fungi` message's `stressed` and `flush` fields. Flushes start at a season's opening and at hunts (the only creature deaths with a place for now).

**v1 = (1) over-picking warnings + a small part of (3) flushes.** Later: (2) memory, (4) fungal DNA, and the rest of
(3). Decision: `docs/design/decisions/2026-12-16-backend2-mycelium.md`.

## The network

- Each mushroom spot links to nearby spots of the **same species**: within a link distance, and to a few neighbours at
  most. The links are built from the spots' positions (visuals places them), so a new spot joins the network with
  no hand-wiring. `fungi.json` may add or cut a link by hand where the ground says otherwise, for example across the
  river.
- Players never see the links directly; they see what travels along them. Hank sees more (below).

## (1) Over-picking warnings: **v1**

- A patch holds a few caps (its species' cluster size). Picking takes some. A patch with caps left regrows in hours;
  a patch **picked bare** sends "we're being taken" along its links.
- Patches that hear it **fruit less and regrow more slowly** for a while: about two days, and less with each hop.
  Picking bare again inside that window stacks, up to a limit, so stripping a whole grove empties it for most of a
  week. The picked patch itself is slowest.
- Leave a patch with something on it and nothing is sent. **Take some, leave some** is the whole lesson.
- **Hank tells you.** He notices when you've been stripping patches (characters write his lines): a dry remark the
  first time; a plainer warning if you keep doing it. Asking him about a mushroom from a stressed grove can draw the
  same line. Nobody else lectures you. You can also see it: a stressed patch's glow dims (a visuals request).
- No punishment beyond less food nearby for a while, and no loss of friendship. Hank isn't a game warden.

## (3) Flushes: **small part in v1**

- A **flush** is a burst of fruiting that starts at one patch and spreads to linked patches over a few days, one hop
  at a time (about half a day per hop [DEFAULT]). Patches in the wave carry extra caps and refill quickly while it
  passes.
- **v1 triggers:** a species' season opening (the first days of its months), at one patch chosen by the seeded
  random stream; and a **creature that died near a patch** (a fallen puffhopper feeds the ground), once the server
  reports creature deaths with a place.
- **Later triggers:** rain (once the weather reaches the server; `rainFlush` species already wait for it), a feast or
  a gathering at a place, and moonlight on certain nights.
- Following the pattern is the reward: someone who notices the wave moving down the riverbank finds food ahead of it.
  Hank can say where one began ("Those caps by the logs started it, two days back"), in banked lines.
- **Limits:** at most one flush per species at a time, a few in the whole hollow at once, and none from a stressed
  patch (over-picking and flushes cancel). All numbers live in `fungi.json` as [DEFAULT]s.

## (2) Memory: **later**

- Events near a patch (a death, a fight, a feast, a long conversation) change its **glow pattern**, and the change
  travels along the network and fades over days.
- **Hank and Lune can read it.** Hank reads it practically ("Something died up the slope"); Lune reads it
  poetically. Through them the hollow remembers what happened where, as gossip-like news with a place.
- **The memorial tree's roots join the network**, so a dead settler's tree is linked to the patches around it, and
  their death is one of the things the ground remembers.
- **Needs:** events with a place, an NPC skill to read patterns, characters' lines, and visuals' glow patterns. Every
  reading is code-made or banked, and no model sees raw events (§15).

## (4) Fungal DNA: **later (after launch: plants and fungi DNA, CLAUDE.md §0)**

- Each patch carries a few inherited traits: glow colour, size, potency and taste, like creature DNA (`src/sim/dna.ts`).
- Where two networks meet, new patches mix the parents' traits with small mutations. Over weeks, **new varieties**
  appear, which Hank can name once he's seen them (a living field guide).
- Selection: over-picked lines shrink, and flush-favoured lines spread. Adult species stay adult; a mutation never
  makes a young-safe species adult-only, or the other way round.
- **Needs:** the creature DNA machinery generalised, visuals' per-trait looks, and characters' naming lines for new
  varieties.

## Rest of (3): **later**

- Rain flushes, feast and gathering triggers, moonlit flushes.
- Flushes that cross species (one species' wave wakes another).
- A flush visible on the map M once Hank has taught you to read it.

## Requests

- **visuals:** patch positions (your spots PR); a dimmed glow for a stressed patch; a brighter, fuller look for a
  patch in a flush; later, glow patterns for memory.
- **characters:** Hank's lines: the first over-picking remark, a plainer second warning, a flush's origin ("where it
  started"), and a young version where needed.
- **client:** show the stressed and flushing states from the `fungi` message (new optional fields); the frog's help
  answer about leaving some.
