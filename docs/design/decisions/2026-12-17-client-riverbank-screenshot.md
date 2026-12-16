---
date: 2026-12-17
session: client
topic: Architecture step 1(c), the riverbank screenshot test
files: [tests/e2e/riverbank.spec.mjs, .github/workflows/ci.yml]
---
- The fixed riverbank camera (CLAUDE.md §10) is now a test: the world after 90 stepped frames from spawn must match a
  stored picture to within 0.1% of pixels. HUD, buttons and panels are hidden for the capture: they have their own
  tests. A 2% change in eye height fails it.
- One baseline per platform and window size, since GPUs differ: `-darwin` from a Mac (1280×720, and 480×270 for
  `CI=1` runs), `-linux` from CI's software renderer (480×270).
- When the client tests fail, CI keeps Playwright's results (screenshots, diffs) as a run artifact for 7 days; a
  new platform's baseline is taken from there.
- Regenerate a baseline only on purpose (`--update-snapshots`), and say why in the PR.
