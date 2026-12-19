# Lantern Hollow — Special arcs: journal and writing buddy, language coach, educational secrets

Part of the design docs. Section numbers (§) match across all files; CLAUDE.md has the map.

## 6. Special arcs

### 6.1 The journal and the writing buddy (one per player)
**Off for now (Azia, 2026-12-17):** `JOURNAL.enabled = false` (src/sim/journal.ts). No buddy offers a journal, no
prompts are made, nothing is sent, saves are refused, and the client has no J key or journal button. The code and the
data stay (migration 33), so it can come back by flipping the flag. Sharing (J4, #501) is parked.
- There are as many journals as players. **Every player gets exactly one**, from whichever
  NPC they connect with best.
- **Trigger:** the journal is offered *during a conversation*, when that conversation
  reaches real depth: the running "conversation depth" (average of recognition + continuity
  over the last ~5 player turns, plus intimacy: the player sharing something personal and
  genuine; Azia, 2026-12-15) crosses a threshold (tunable), AND friendship with that NPC is at
  least 40. The NPC offers it in character, in the moment ("Here. You should be writing
  these thoughts down."). The first NPC to reach this moment with a player is the one.
  The player can't decline-and-shop; the moment is the point.
  - **As built (J2, 2026-12-17):** depth is recognition + continuity averaged over the last 5 judged
    turns of this conversation (from 3 turns on), **without the intimacy bonus**: the judge doesn't
    mark intimacy yet. Journal at depth ≥ 4 (`GATES.depth.journal`) and friendship ≥ 40. The NPC says
    one of its offer lines (characters' `content/cast/journal/<npc>.json`) right after its reply,
    and the journal arrives. Never on a care turn or at the bedside.
- **That NPC becomes the player's writing buddy** for the rest of the game.
- **Daily prompt:** once per real-world day (player's local date; tunable), the buddy has
  a new writing prompt drawn from their world and their `journal_themes` (Bernardo
  → character, narrative, the strange and obscure; Simone → dreams, the unconscious,
  nature, longing, and screenplays (she prompts scenes and talks through your script); the goblin → land, self-reliance, wildness; Hegel → recognition,
  freedom, history), shaped by what the two of them have talked about.
  The buddy gives it in conversation and it's also written into the journal (J).
  - **As built (J3, 2026-12-17):** one prompt per **New York** day (the world clock), made the
    first time the journal is sent that day. It comes from characters' bank for the buddy
    (`content/cast/journal/<npc>.json`, at least 20 each), and yesterday's unanswered one lapses.
    No repeats within min(60 days, bank size − 1), so a bank of 20 goes round as a shuffled cycle.
    For now it appears in the journal only. The buddy mentioning it in conversation changes the
    dialogue prompt, so it waits until replay fixtures can be recorded again.
- **Writing and handing it in:**
  - The player writes in the journal (J) at any time. Drafts are saved.
  - To share, the player pastes the piece into the conversation with the buddy. If the
    player is still in the conversation where the prompt was given, they can paste it
    right there.
  - Or the player can leave, come back later (hours or days), and tell the buddy it's
    ready ("I finished the piece you asked for"). The buddy remembers the pending prompt
    (stored as `pendingPrompt` on the player's buddy record) and asks to read it.
  - If the player comes back without it, the buddy may ask how it's going, in character.
- **Discussion:** the buddy reads the piece, responds in character (what moved them, one
  craft note, a question about it, a fitting quote from their quote bank), and the two
  discuss it. Scored with the same rubric as conversation. Finished pieces are saved in
  the journal with the buddy's response.
- Players with the same buddy can be invited to a shared writing-club meeting at the
  NPC's home.
- **Drafts are private and unread (Azia, 2026-12-16):** nothing reads a draft, neither AI nor code
  (no scoring, no keyword checks, no logging). It is stored, sent back to its owner, exported with
  their data and deleted with their account. Only a piece the player chooses to share with their
  buddy is read, and only that piece.
- **Storage (J1, 2026-12-17):** `journals` (one per player: the buddy, when given), `journal_entries`
  (title ≤ 120 and body ≤ 20,000 characters; up to 200 entries; a shared piece is final but can be
  deleted), and `journal_prompts` (the buddy's daily prompts). The whole journal is sent only to its
  owner (`journal`); `journalSave` and `journalDelete` change it. A draft may be up to 64 KB on the
  wire (every other message stays at 4 KB).

### 6.2 The language coach
- If a player brings up wanting to learn a language, a coach NPC reveals they come from a
  place where it's spoken and offers lessons.
- After accepting, the coach **only speaks that language to that player** and expects
  replies in it. Difficulty adapts. Gentle corrections are shown in a side note. Friendship
  comes from effort and progress, not perfection (the fairness rules in §5.3 apply
  doubly).

### 6.3 Hidden educational gifts and unlocks
- Some NPC secrets are educational (a lesson, a reading list, a philosophical
  puzzle, a public-domain poem); others are game-mechanical (a key, a map fragment, a boat,
  a password that opens a sealed area).
- Every unlock is tied to an item or a known secret, never to a random roll.

## Arcs for Lune and Augie (drafts, 2026-12-15)
- **Lune and Simone: the leaver and the left.** Simone's fear of being left meets the one who
  always leaves. Starts as instant friendship; Lune's first long absence breaks it; repaired
  only if Lune stays through one whole festival (a project she leads to the end).
- **Lune and Hank: the spring.** Hank's 100 hope is someone who'll come to the spring and
  stay. Lune would come, and leave the next day; he knows it and never asks. If a player
  reaches Lune's 100 secret *and* Hank's, a rare scene: Lune asks to come to the spring and
  promises nothing. Hank says yes anyway.
- **Lune and Bernardo: the memory keeper.** She asks him to write down what she did because
  she'll forget. Over time the Forum becomes the record of who she is.
- **Augie and Hank: the goblin film.** Augie asks Hank to star forty times. The day Hank
  says yes is the day the image chain reaches film (or Hank's elder year, whichever first).
- **Augie and Simone: two script doctors, the only two of their people.** Allies who
  bicker; never romance (Azia's rule). The fairy film (their own people's grime) stings her
  and she forgives it; she wants the lead;
  premiere night is when she tells him what the film meant to her.
- **Augie's clock.** If he dies before film exists, Bernardo's Forum and Lune's song
  finish his film for him (players vote on the ending). If film exists in time, his
  premiere is a town holiday.
- **Lune and Augie at awakening.** He feels the lens; she feels the world being made. They
  reach Knowing together: "Someone's filming us." / "Or we're making it. Same thing?"
