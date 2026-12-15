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
wishing well and press Space. `core/wellkeeper.ts` talks to Haiku 5.5 (a messenger that relays Azia's requests) with the design docs (`docs-bundle.ts`,
bundled by the `[[rules]] Text` rule in wrangler.toml) and live state; proposed actions run only on
`adminConfirm`. Optional secret `GITHUB_ISSUES_TOKEN` (fine-grained, Issues read/write on this repo only)
lets it file agreed changes the moment Azia clicks Do it (retried from the alarm every 5 minutes if GitHub
fails); without it they wait. `npm run petitions:file -- --apply` remains as a manual fallback.
`GET /admin/changes` lists them.
