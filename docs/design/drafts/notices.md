# First-login notices: DRAFT wording for Azia

The short screens a new player sees once, after "Are you 18 or older?" and before creating a settler
(accounts.md §17 step 4; LAUNCH-PLAN checklist). One screen each, one **Continue** button each. Plain words, no
legalese. Everything here is a draft for Azia to rewrite: [Azia] marks what only she can decide.

Facts are quoted from backend.md §20.10. Where the docs give no number, the line says so in **[OPEN]** rather than
inventing one.

---

## Screen 1: Your words and where they go

**Title:** Before you step in

> The townsfolk here are written by an AI. When you talk to them, what you say is sent to Anthropic's AI service so
> they can answer you, and it's stored on the game's server so they remember you.
>
> Kept while you play: your conversations, your journal, what you've made and traded, and what the townsfolk
> remember about you.
>
> You can export all of it, or delete your account, any time from ⚙ → Privacy and data. If you leave, the town keeps
> the shape of what you did but not who you were: the townsfolk remember "a drifter", in their own words, never yours,
> and your name, settler, journal and chats are deleted.
>
> Lantern Hollow is for adults (18+).

- [OPEN] How long are conversations and the AI-cost records kept while an account exists? §20 says the audit log
  and AI ledger stay in the game for 90 days and then move to long-term storage (R2), but gives no end date for
  conversations. Azia: "for as long as you have an account" is the honest default if that's the intent.
- [OPEN, Azia] Whether to name what Anthropic itself keeps, and for how long. That's the provider's policy, not
  ours. Suggest a link to their privacy page instead of restating it.
- Link under the text: "The longer version" → /privacy.html (the same facts, a little more detail).

## Screen 2: The hollow has ears

**Title:** People talk here

> This is a small town. If others are near when you speak, they may hear you, and that includes the townsfolk, who
> gossip. Something said by the river can travel.
>
> To speak to one person only, start your message with /w and their name.

## Screen 3: If things get dark

**Title:** One promise

> The hollow isn't afraid of sadness, and you can talk about hard things here.
>
> But if you tell anyone here that you are about to kill yourself, Azia (who made this place) is told, so that a real
> person knows and can reach out. Nothing else you say is ever passed on like this.

- [Azia] The last sentence is true of the design (§16.10: only that case alerts her). Keep it only if she's happy to
  promise it.
- [Azia] Whether this screen should list a crisis line for the player's country, and which one.

---

## Elsewhere

- **The title card**, under "Step into the hollow": "18+ · Beta" in small letters. [Azia: "Beta", "Early" or
  "Preview"?]
- **⚙ → Privacy and data**: Screen 1 again, plus "Export my data" and "Delete my account" when they exist.
- **Bug report card**: "Something wrong? Tell us what happened." / placeholder "What were you doing, and what went
  wrong?" / "Send" → "Sent. Thank you." (offline: "Saved. It will go when you're online.")
