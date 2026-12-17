---
date: 2026-12-16
session: client
topic: Eye clearance wired into the land camera
files: [docs/design/decisions/2026-12-16-visuals-camera-eye.md]
---
Visuals' eyeClearance (camera part B) now moves the land camera. src/player/move.ts asks it each fixed step at the
eye (EYE_CLEAR standing, CROUCH_CLEAR crouched), eases its lift and tilt with camera.eyeEase (at once under reduced
motion), and adds them to the drawn eye's height and pitch. Your own pitch is untouched, the reef world never uses
it, and a teleport starts from none. src/core/move.ts eyeOf stays pure.
