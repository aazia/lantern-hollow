# Backend status (branch p3-server-skeleton, PR #1)

**Done:** P3 server skeleton (Town DO, sockets, AI client, budgets, jobs); NPC manners, openers, inner life; wishing
well; the Well-keeper (plan with Haiku → Opus writes the Claude Code prompt → Azia approves → filed as an issue →
cloud run builds a PR). Azia's first approved prompt is issue #2.

**Next:** merge main into this branch (team rule 7); add the build-within-minutes trigger once the GitHub App is in.

**Blocked:** issue #2 can't be built until PR #1 is merged (the runner branches from main, where this code isn't).

**Needs from Azia:**
- [Azia] Merge PR #1, or say the runner should build on p3-server-skeleton until it's merged.
- [Azia] GitHub token `GITHUB_ISSUES_TOKEN` (fine-grained, Issues read/write, this repo) in `.dev.vars`.
- [Azia] Install the Claude GitHub App on aazia/lantern-hollow (for builds within minutes).
- [Azia] Confirm: Well-keeper budget $15/month; sociability 0.6; busy wrap-up after 2 exchanges; petition caps.

**Requests to other areas / PM:** ownership of files I've been editing outside the listed areas: dev/ (test page),
src/sim/ and src/net/ (pure sim + net client the server shares), tools/sim/ and tools/petitions/ (listed under
Visuals as tools/), tests/, docs/petitions/, and §14.12a in docs/design/living-npcs.md. Proposed: all backend.
