# Genome spec: Hank's rabbit

Visual design for the creature generator. The rabbit is **not** a biped: it's a preset of
the creature generator's **hopper** plan, so visuals can turn this into
`content/creatures/hanks-rabbit.json`. Field names are the genome's
(`src/creatures/schema.js`, `content/plans/hopper.json`); anything the kit doesn't have yet is
marked **new**. Who it belongs to: `cast-profiles.md` (Hank, Home) and
`voices/hank.found-lines.md` ("The rabbit with a whole room of hay").

**What it is:** Hank's rabbit, which he would never hunt and won't discuss. Part of Hank's
tribute (cast-profiles.md): every living creature has equal dignity, and this one has a whole
room of hay. It lives in a hay pile in his tent at first, then in the hay room of his hut
(Homes over time). It has no name anyone has heard; Hank calls it "the rabbit".
**Size:** body length **0.3** next to a settler (1.0); sits about 0.2 tall. Below the hopper
plan's random range (0.5–1.1), so the preset sets its own size (the schema allows 0.05–5).
**Reads as:** a round, soft, white, long-eared rabbit, very calm, usually in hay or at Hank's feet.

---

## 1. Genome
| Field | Value | Why |
|---|---|---|
| `plan` | `hopper` | |
| `size` | `0.3` | rabbit-sized |
| `morphs.round` | `0.5` | round and well fed |
| `morphs.long` | `0.1` | |
| `morphs.legs` | `0.2` | big hind feet |
| `morphs.head` | `0.3` | |
| `morphs.snout` | `-0.2` | short, twitchy nose |
| `morphs.tail` | `-0.6` | a short tail, under the puff |
| `coats` | `[{ "type": "fur", "density": 1, "length": 1.0 }]` | dense, soft |
| `pattern` | `{ "type": "none" }` | plain, or Azia's choice (§2) |
| `glow.strength` | `0.15` | only a faint warmth inside the ears (the hollow touch) |

**Parts**
| Part | Socket | Notes |
|---|---|---|
| `eye.round` | `eyeA` | scale 1.0, dark |
| **new** `ear.long` | `head_top` (pair) | long rabbit ears, one sometimes flopped; if the kit prefers, `frond.leaf` reshaped as an ear |
| `tail.puff` | `tail_tip` | scale 0.8 |
| `nose.button` | `nose` | twitches (clip) |

## 2. Colour palette
**White** (decided by Azia, 2026-12-15).

| Key | Default |
|---|---|
| `back` | `#f4f0ea` |
| `belly` | `#fbf8f4` |
| `pattern` | `#e0d8cc` |
| `accent` | `#e8a8a0` (inner ears, nose) |
| `coat` | `#ffffff` |
| `glow` | `#ffd8b0` (very faint, inside the ears) |
| `eye` | `#2a2020` |

## 3. Animations
Hopper clips: `idle`, `hop`, `puff`. **New clips:**
- `nose_twitch` (additive, constant).
- `nibble`: eating hay.
- `groom`: washing its face with its front paws.
- `flop`: suddenly rolling onto its side, fully relaxed (a rabbit's sign it feels safe).
- `binky`: a rare joyful twist-jump in the air: the thing that makes Hank smile.
- `sit_with_hank`: settles against Hank's boot when he sits; pairs with his `read` and
  `whittle` clips.
- `sleep`: loaf shape in the hay, eyes half closed.

## 4. Behaviour notes
- **A companion, never a wild species:** no ecology, no population, never huntable, not in
  the food web, never a variant target (same `companion: true` request as Moss).
- Stays at Hank's camp. Players who visit may see it; Hank changes the subject if asked about
  it, and that's part of him.
- Its hay room is Hank's "signature room" in Homes over time.

## 5. Change over time
- Ages gently over Hank's life (more `flop`, fewer `binky`).

## 5a. After Hank dies (decided by Azia, 2026-12-15)
- **It wanders the hollow.** No longer kept to Hank's camp: it hops around the whole town on
  a slow scripted route, and anyone may come across it.
- **It poops on things, and sometimes something grows.** Where it leaves droppings, there is a
  **very rare** chance (a code roll, in config, capped per real week) that a rare plant from
  the existing rare-plant table appears, or, rarer still, a **new plant variant** through the
  ecosystem's capped variant rules (survival.md §16.4). The AI decides nothing here.
- **Talk to it and it gives you one of Hank's lines, only after Hank dies** (decided by Azia
  2026-12-15; while he lives it's just his quiet rabbit). Space near the rabbit shows one line,
  picked at random, from Hank's **ticked** found lines (`voices/hank.found-lines.md`), the
  deep or beautiful ones. **Once a day:** each player gets one line per real day (New York
  time, decided by Azia 2026-12-15); after that it won't reply that day, only twitches its
  nose and hops a little way off. **No AI** (like the tent frog): instant, free, can't be
  prompt-injected, and it can only ever say lines Azia approved. The friend's own chats never
  enter the repo or the game; Azia distils lines from them into the found-lines file and ticks
  them.
- New clips: `wander` (the town route), `poop` (discreet: a pause and a hop away), `listen`
  (sits up, ears forward, when a player talks to it), and the line shown in a small speech
  bubble with no voice.

## 6. Preset sketch (creature genome format)
```json
{
  "id": "hanks-rabbit",
  "name": "Hank's rabbit",
  "plan": "hopper",
  "size": 0.3,
  "companion": true,
  "morphs": { "round": 0.5, "long": 0.1, "legs": 0.2, "head": 0.3, "snout": -0.2, "tail": -0.6 },
  "palette": { "back": "#f4f0ea", "belly": "#fbf8f4", "pattern": "#e0d8cc", "accent": "#e8a8a0",
               "coat": "#ffffff", "glow": "#ffd8b0", "eye": "#2a2020" },
  "pattern": { "type": "none", "scale": 3, "contrast": 0.3 },
  "parts": [
    { "type": "eye.round", "socket": "eyeA", "scale": 1.0 },
    { "type": "ear.long", "socket": "head_top", "scale": 1.0 },
    { "type": "tail.puff", "socket": "tail_tip", "scale": 0.8 },
    { "type": "nose.button", "socket": "nose", "scale": 1.0 }
  ],
  "coats": [ { "type": "fur", "density": 1, "length": 1.0 } ],
  "layers": [],
  "glow": { "strength": 0.15 },
  "anim": { "speed": 0.9, "default": "idle",
            "special": ["nose_twitch", "nibble", "groom", "flop", "binky", "sit_with_hank", "sleep", "wander", "poop", "listen"] }
}
```

## 7. For the contact sheet
Turnaround; the rabbit next to Hank (1.3) and a settler (1.0); `flop` and `binky`; in the
hay. **Don'ts:** never shown hurt or as food; not a puffhopper (no fronds, no glow cap).

## 8. Decisions (Azia, 2026-12-15)
- A **real rabbit** (an Earth animal on purpose; the faint glow in its ears stays).
- **White.**
- After Hank dies: it wanders, its droppings very rarely grow a rare or new plant, and talking
  to it gives a random approved line of Hank's (§5a).

- Talking to it works only after Hank dies, once per player per day.
