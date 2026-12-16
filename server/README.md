# server/

The Cloudflare Worker and Durable Objects (hosting.md §13, backend.md §20).

- `worker.ts`: stateless edge router. Serves static files; `/ws` and `/admin/*` need an identity
  (`identity.ts`: Cloudflare Access JWT, or the dev identity picker when `DEV_IDENTITY=true`) and
  are forwarded to the world's Town DO with a signed identity header.
- `town.ts`: the Town Durable Object: a thin shell with hibernating WebSockets, alarms and admin.
- `core/`: the Town's rules, platform-free (`town-core.ts`, `dialogue.ts`, `jobs.ts`, `net.ts`).
  It sees storage only through `sql.ts`, so the same code runs in the DO (`do-sql.ts`) and in Node
  (`tools/sim/node-sql.ts`) for tests and fast-forward.
- `llm/`: the only way to the AI. Modes (`LLM_MODE`): `mock` (canned, free), `replay` (recorded
  fixtures, free, fails loudly on a miss), `record` (live + save fixtures), `live`.
- `migrations/`: numbered schema migrations, run on DO start. Never edit a released one.
- `library.ts`: Library DO stub for large read-only content (P7–P9).

## Run it

```sh
npm run dev:server            # http://127.0.0.1:8787/net?as=Kip — open a second tab as someone else
npm run test:unit             # pure sim + Town core robustness tests (Node)
npm run test:server           # Durable Object boundary tests (workerd)
npx playwright test -c playwright.server.config.mjs   # two tabs, talk, resume, abuse
npm run sim -- --days 7 --llm mock                    # fast-forward week → reports/
```

Local secrets go in `.dev.vars` (gitignored): `INTERNAL_SECRET=<random>` and, only for
`LLM_MODE=live` or `record`, `ANTHROPIC_API_KEY`. Admin locally: `?as=admin`.

**The Well-keeper** (living-npcs.md §14.12a): as `?as=admin` on `/net`, walk to the violet figure by the
wishing well and press Space. Plan a change (Haiku), click **Write the prompt** (Opus writes a Claude Code prompt),
then **Approve** or **Keep planning**. `core/wellkeeper.ts` holds the flow; the design docs come from
`docs-bundle.ts` (the `[[rules]] Text` rule in wrangler.toml), generated from the folders by
`npm run docs:bundle` (gitignored; the npm scripts run it first; `docs:bundle:check` says if it's stale). Optional secret `GITHUB_ISSUES_TOKEN` (fine-grained,
Issues read/write on this repo only) lets approved prompts be filed and followed on GitHub; without it they wait.
Only a game with `LLM_MODE=live` ever calls GitHub (`githubFor` in server/github.ts); mock, replay and record never do,
and the server tests and e2e blank the token (vitest.server.config.ts, playwright.server.config.mjs).
`GET /admin/changes` lists requests and drafts.
