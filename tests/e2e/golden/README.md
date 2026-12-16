# Golden files

Recorded results that the safety tests compare against. They guard the architecture refactor (moving game logic into
`src/core/`), which must not change behaviour.

- `layout.json` (tests/e2e/layout.spec.mjs): a fingerprint of the world as built: colliders, ground heights, places,
  and every placed mesh and instance on land.
- `movetrace.json` (tests/e2e/movetrace.spec.mjs): your pose every 10 frames through a fixed key script.

**If one of these tests fails,** something about the world or movement changed. If that was not the point of your
change, it's a bug. If it was the point (a new tree, a new movement rule), regenerate the golden and say why in the PR:

```sh
UPDATE_GOLDEN=1 npx playwright test tests/e2e/layout.spec.mjs tests/e2e/movetrace.spec.mjs
```
