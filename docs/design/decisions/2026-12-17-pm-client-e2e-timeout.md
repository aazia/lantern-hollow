# Client e2e job timeout raised to 40 minutes

**Date:** 2026-12-17 · **Session:** pm

The client e2e suite now takes about 20 minutes on GitHub runners (157+ specs on SwiftShader). #359's run was
cancelled at the old 25-minute limit without any failing test. The limit is raised to 40 minutes so
slow runners don't cancel green work. If the suite passes 30 minutes, split it into shards instead of
raising the limit again.
