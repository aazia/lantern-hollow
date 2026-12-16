# Trials at Palm Court (post-launch; v1 is only the report button)

Spec by the characters session from Azia's design-review answers (decisions/2026-12-16-pm-design-review-answers.md):
"Report a player: right-click → report to the wishing well with a reason; Azia can ban, or a
trial is held at Palm Court (Upper Years state the facts, NPCs and players are the jury, an AI
judge may be needed)." Every number is **[DEFAULT, Azia to confirm]**. Kept in specs/ for the
docs-bundle cap. CLAUDE.md §0 points to `docs/design/trials.md`; this is the same doc at a new
path (only Azia edits CLAUDE.md).

## 1. What's in v1, and what waits
- **v1:** the report only. Right-click a player → **Report to the wishing well** → a reason
  (required, ≤ 500 characters) → submit. Azia reviews in the admin view and can dismiss, warn,
  or ban. No trial exists in v1, and nothing in the world shows that a report was made.
- **After launch:** trials, as below. They are rare, public, theatrical and slow; they are
  the town judging itself, which is why they exist (CLAUDE.md §1: being known changes what is
  possible). Bans stay Azia's and need no trial.

## 2. The report (v1, kept after launch)
- Who: any signed-in player about any other player they have **shared a place with** in the
  last 7 days (code checks proximity history; no reports about strangers).
- Limits: 3 reports per reporter per 7 days; one open report per reporter about the same
  player. Reports are private: the reported player isn't told, nobody else sees them.
- What's stored: reporter, reported, reason, time, and a **snapshot of what was public**
  around it (§4): the last 30 minutes of public chat both were in range of, positions, and
  any world changes either made. Never whispers, journals or NPC conversations.
- Azia's options: **dismiss**, **warn** (a short in-world note from the Upper Years, worded by
  her), **ban** (account off; the settler leaves the hollow at the next night, §5), or, after
  launch, **send it to trial**.
- **Never a report, never a trial:** anything covered by wellbeing (§16.10). A report whose
  reason or snapshot touches a wellbeing alert is shown to Azia with that part hidden, and the
  trial option is disabled for it.

## 3. Who can call a trial
- **Only Azia opens one**, from a report (by anyone) or a petition at the wishing well. NPCs
  and players can **ask** for one (an NPC's petition: "Someone should answer for the bridge"),
  but nothing starts without her OK. This is the main safeguard against griefing by trial.
- At most **one open trial at a time**, and at most **one a fortnight**.
- **Never for:** wellbeing matters; anything only said in a whisper or a journal; disputes a
  deal card already settles (§21.7: broken promises have their own consequences); or
  anything older than 30 days.
- Trials are about **things done in the hollow** (stealing from a tent, wrecking a garden,
  breaking a public promise, harassing someone in chat), never about who someone is.

## 4. Evidence: only what the town saw
- **Admissible:** the report text; public chat that other settlers or NPCs were in earshot of;
  world events in the log (an item taken from a tent, a plot trampled, a structure broken);
  **NPC testimony from their own memories** (what they saw or heard in public); and statements
  from players who were present.
- **Never admissible:** whispers; journals; private NPC conversations (an NPC may say "they
  told me something in confidence" but never what); anything kept out of the game by §16.10;
  anything the accused or a witness wasn't present for. Code builds the evidence pack;
  the AI never searches for more.
- The pack is shown to the accused **before** the trial (at least 24 hours before).

## 5. The steps
1. **Summons.** Azia approves; the Forum posts the trial notice (who, what for, when) for an
   evening at least **2 days** ahead (ET evening, when players are online). The accused gets a
   private note from the Upper Years with the evidence pack. If the accused can't come, they
   can send a written statement, or ask once for a new date (up to 7 days later).
2. **Palm Court is set.** Benches in a ring under the palms; the Upper Years hover at the foot
   of the ancient hall's stair. Anyone may watch; watchers can't speak unless called.
3. **The facts (the Upper Years).** One short, flat statement built only from the evidence
   pack: what happened, when, who was there. No judgement words. One AI call, checked against
   the pack (every claim must point to an evidence item, or it's cut).
4. **The accuser speaks**, then **witnesses** (players who were present; NPCs with relevant
   memories, in character, one turn each, at most 4 NPC witnesses).
5. **The accused speaks**, always, last before the jury, for as long as they need (soft limit
   10 minutes), and can ask any witness one question.
6. **The judge sums up** (§5a): what each side showed, what the evidence does and doesn't
   say, in plain words, taking no side.
7. **The jury deliberates** (§6) and **the verdict** is read by the Upper Years (§7).
- **The judge presides throughout** (§5a): opens and closes each stage, keeps time and order.
- Total running time aimed at **about 30 minutes**; a time limit per stage keeps it there.

## 5a. The judge (Azia, 2026-12-16: there is an AI judge)
- **Role:** presides, keeps order, **checks every claim** made in the hearing against the
  evidence pack (a claim with no item behind it is marked "not in the evidence" aloud), **rules
  evidence out** when it breaks §4 (anything private, wellbeing, or not witnessed; the accused
  may object to any item and the judge rules), and **sums up** for the jury. It **never votes
  and never chooses the sentence** (code does, §7).
- **Order:** it can warn a disruptive watcher once, then mute them for the rest of the trial
  (code action). It can't remove the accused, and the accused always gets their turn.
- **Who it is (Azia, 2026-12-16): the Eldest of the Upper Years.** A fairy so old she's
  mostly light, the one who chairs the wardens. The Upper Years are scripted, not AI (npcs.md
  §5.8); she's the one exception, and **only at trials**: the rest of the year she drifts with
  the others and says nothing. She stands at the foot of the hall's stair, staff planted.
  - **Voice:** slow, formal, impartial, very old. Few words, each set down like a stone. Names
    everyone by settler name; never "little one", never jokes, never cruel, never warm. "Not
    in the evidence." / "That was said in private. It is not ours to hear." / "The time is
    yours." (to the jury, when she hands over). After the verdict she turns away first.
- **When she dies, she becomes a palm of Palm Court, and goes on judging** (Azia). It echoes
  the rule that the dead become trees (survival.md §16.6), with one difference: hers is not
  shaped like her. She becomes the court's own kind of tree, which is the point.
  - **How she dies:** of age, when her time comes (director, rare; never before the town has
    held a trial with her, and never as a result of one). She goes to Palm Court at dusk and
    stands among the palms; by morning there is one palm more than there was, and the Upper
    Years don't dance for a week. The Forum prints it without a slant.
  - **How a palm judges (eerie, not cute):** at a trial the wind drops across the whole court,
    except in her crown. Her fronds move against the air that isn't moving. Her voice comes in
    the dry rattle of the leaves, slower than before, from higher up and further away, as if
    each word had to travel. She says even less: "Not in the evidence." comes as a single
    rustle and a held silence. When she hands over to the jury, every other palm goes still.
    At the verdict, one frond falls. Nobody sees her move outside a trial; Space beside her the
    rest of the year gets only the sound of leaves, and sometimes a settler's name.
  - She keeps her memory of every trial (a core memory, §14.2). NPCs from *Uncanny* on find her
    unbearable to stand near between trials; Bagel goes there to think.
  - **Code:** the same judge role and checks; only the voice, the place (her palm) and the
    effects change. The palm is permanent and can't be cleared, like any memorial tree.
- **Cost:** about 4–6 calls (opening, rulings, summing up), each checked against the pack.

## 6. The jury
- **Twelve seats:** up to **6 players** and the rest **NPCs** (at least 6), so the town's
  own people always weigh in.
- **Players:** chosen by lot from settlers who were online at least once in the last 7 days,
  excluding the accused, the accuser, witnesses and anyone who shares a tent with either; each
  may decline. Fewer than 3 available → NPCs fill the seats.
- **NPCs:** the six founders plus town NPCs, excluding witnesses (and the accused, §7a). **NPCs
  may sit even when they love or hate the accused** (Azia, 2026-12-16): their bias is part of
  the drama and they vote in character. The judge **declares it openly** at the start, from
  affinity (code: |affinity| ≥ 60): "Simone is known to be fond of the accused." / "Hank and the
  accused have not spoken since the bridge." If there are more NPCs than seats, code picks by
  lot.
- **NPC votes in character:** one AI call per NPC juror with its voice file, its memories of
  the accused (public only), the evidence pack and the hearing transcript. It returns a vote
  (guilty / not guilty / abstain) and a one-sentence reason in its voice. Their known leanings
  show: Bagel weighs whether the act denied another's standing as a person; Simone weighs
  motive and story; Hank weighs harm to living things; Bernardo hesitates, then votes with
  the room (and writes about it later); Lune votes for whoever seems more alone; Augie asks
  what the scene is really about.
- **Players vote** secretly in a short form, with an optional sentence.
- **Verdict:** **8 of 12** guilty votes needed. Abstentions count as not guilty. A hung jury
  is not guilty.

## 7. Verdicts and what code enforces
The jury only says guilty or not; **the sentence is chosen by code from a fixed list**, by
the severity Azia set when she opened the trial (minor / serious / grave). No AI chooses a
punishment.
- **Not guilty:** the report closes; the accuser isn't penalised (unless Azia, separately,
  sees bad faith; see §8).
- **Minor:** **restitution**: return or replace what was taken or broken (code lists the items
  from the evidence pack; the accused has 7 days). Not done → becomes serious.
- **Serious:** restitution plus **a public mark** for 14 days (the Forum names it; NPCs know,
  and trust drops: −20 affinity with every NPC, recovering normally), and **no trades with
  NPCs** for 7 days.
- **Grave:** **exile**: the settler walks out of the hollow and the account is banned until
  Azia lifts it. Only with **10 of 12** guilty votes **and** Azia's confirmation after the
  verdict.
- **Always:** NPCs remember the trial (who testified, how they voted); it goes into the gossip
  log and the Forum. Witnesses and jurors never lose friendship for how they voted, but NPCs
  may feel things about it in character.
- **Appeal:** one, to Azia, within 7 days. She can overturn anything.

## 7a. NPCs on trial (Azia, 2026-12-16: yes)
- **Who can accuse an NPC:** any player, by a report about the NPC's public doings, or another
  NPC, by a petition at the wishing well. **Only Azia opens it**, as for players.
- **Evidence for NPCs:** their **public doings** (the event log: things taken, broken, said
  aloud in company), other NPCs' and players' public memories. **Never** their private thoughts,
  evening reflections, plans or journals (those are their whispers), nor anything a player
  told them in confidence.
- **The accused NPC** defends itself in character (one longer turn), may ask one witness one
  question, and a player may speak for it.
- **Sentences for a founder** (by the severity Azia chose; code applies them):
  - **minor:** restitution (return or replace, from the evidence pack);
  - **serious:** a public mark for 14 days (the Forum, −20 affinity from the town's NPCs,
    recovering normally) and the loss of one role for 7 days (Bagel's Palm Court business, the
    Forum to Bernardo's invented writers only, Lune's events, Augie's shows; someone else covers);
  - **grave:** **exile from Palm Court** for 30 days (it can't attend meetings, trials or the
    events held there; it still lives, talks and works).
  - **Never** death, deletion, memory loss or a change to its character file; never anything
    that breaks a v1 duty (Bernardo's stall and fire stay open).
- **What it does to them:** the trial becomes a core memory (§14.2) with who accused, who
  testified and how each juror voted; it adds a goal in character (make amends, prove them
  wrong, leave for a while); it shapes their evening reflections and their affinity with
  everyone involved; and being judged by the town gives a small rise in awareness (§14.4): it's
  the kind of strange thing that makes a mind look at itself.
- **Safeguards:** Azia's OK; never about wellbeing matters, never about being made or the
  game, never about an NPC's private writing; one NPC trial per month at most, and the same NPC
  at most once in 60 days; Azia's kill switch and appeal apply as for players.

## 8. Safeguards against griefing
- No trial without Azia's OK (§3). One open trial at a time; one per fortnight.
- A player who has been the **accused in a not-guilty trial** can't be put on trial again for
  the same act. A player can be accused at most **twice in 90 days**.
- Reports in bad faith (Azia's call) cost the reporter their reporting for 30 days.
- The accused always gets the evidence first, always speaks, and can always appeal.
- Nothing from §16.10, whispers or journals can ever reach a trial.
- Jurors can't be the accuser, a witness, or a tent-mate of either; jury chat is closed to
  watchers.
- An Azia kill switch ends any trial at once with no verdict.

## 9. Cost
- Per trial: 1 call for the facts, 4–6 for the judge, up to 4 NPC witness turns, ~6–12 NPC
  juror calls, 1 call for the Forum's report. **About 25 calls**, at most one trial a fortnight: negligible against
  the daily budget (hosting.md §13). If the AI is down, the trial is postponed; it never runs
  on canned lines.

## 10. Decided (Azia, 2026-12-16: "yes, yes, yes")
- There is an AI judge (§5a): the Eldest of the Upper Years, who after her death judges on as
  a palm of Palm Court.
- NPCs sit on juries even with strong feelings about the accused; the judge declares it (§6).
- NPCs can be put on trial (§7a).
