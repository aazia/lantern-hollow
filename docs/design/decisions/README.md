# Decisions, one file each

Write each decision as its own file here, never in `../decisions.md` (engineering.md §19.12):

- Name: `<YYYY-MM-DD>-<session>-<topic>.md`, lower case with hyphens, e.g. `2026-12-16-backend-decisions-files.md`.
  The session is your area (backend, backend2, characters, client, visuals, pm).
- Body: the decision in plain words, one short paragraph (no leading "- date [session]:"; the name gives those).
- After the PR merges, a workflow joins every file, in date order, below the marker at the end of
  `decisions.md`. Nobody edits `decisions.md` by hand; CI fails a PR that does.
- `node tools/decisions/join.ts` rebuilds the joined section locally if you want to read it; don't commit that.
