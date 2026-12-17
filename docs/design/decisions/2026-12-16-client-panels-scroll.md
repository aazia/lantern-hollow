---
date: 2026-12-16
session: client
topic: Short windows - the ⚙ panel and the bug card scroll instead of running off the screen
files: []
---
At 480×270 (CI's window, and any short browser window) the ⚙ panel, grown with Privacy and Report a bug, and the bug
card ran past the bottom of the screen, so their last buttons could not be clicked. Both now stop 12 px above the
bottom and scroll. This was failing bug.spec on every CI-gated PR since #355 and #360 went in [skip ci].
