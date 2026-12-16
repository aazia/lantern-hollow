Decisions are written one per file in docs/design/decisions/ (<date>-<session>-<topic>.md) instead of
editing decisions.md, so parallel PRs no longer conflict there. After each merge to main a workflow runs
tools/decisions/join.ts, which writes them in date order below a marker at the end of decisions.md; the
log above the marker stays as it was. CI fails a PR that edits decisions.md by hand (Azia asked, via the PM).
