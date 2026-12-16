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
6. **The jury deliberates** (§6) and **the verdict** is read by the Upper Years (§7).
- Total running time aimed at **about 30 minutes**; a time limit per stage keeps it there.

## 6. The jury
- **Twelve seats:** up to **6 players** and the rest **NPCs** (at least 6), so the town's
  own people always weigh in.
- **Players:** chosen by lot from settlers who were online at least once in the last 7 days,
  excluding the accused, the accuser, witnesses and anyone who shares a tent with either; each
  may decline. Fewer than 3 available → NPCs fill the seats.
- **NPCs:** the six founders plus town NPCs, excluding witnesses; if more than needed, those
  with the least affinity to either side.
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
- Per trial: 1 call for the facts, up to 4 NPC witness turns, ~6–12 NPC juror calls, 1 call
  for the Forum's report. **About 20 calls**, at most one trial a fortnight: negligible against
  the daily budget (hosting.md §13). If the AI is down, the trial is postponed; it never runs
  on canned lines.

## 10. Open questions for Azia
- Is an AI judge needed at all? This spec says **no**: the Upper Years state facts, the jury
  decides, code sentences. If she wants a judge figure, the Upper Years could chair.
- Should NPCs be jurors when the accused is a player they love or hate? (Default: yes, they
  vote in character; affinity only excludes them when there are spare NPCs.)
- Can an NPC be put on trial? (Default: no; NPC misdeeds are drama and the director's, not
  the court's.)
