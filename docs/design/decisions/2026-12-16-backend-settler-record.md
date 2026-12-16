The settler record lives in `shared/settler.ts`, one source for the creation screens and the server: every range, kin part, garment, hair type, accessory, tent option and the reserved parts are exported data. The client calls `clampSettler` live and the server calls `parseSettler`, which rejects anything outside them. Options visuals hasn't made yet are listed with `new: true`, so the screens can show them greyed out. `driftedFrom` and `leavingBehind` are kept with the life, never in the preset. The doc gives no numbers for these, so they are [DEFAULT, Azia to confirm]:
- the free-colour clamp: saturation 0.12–0.8 and brightness 0.18–0.95; glow is warm, hue 15–65°, brightness 0.6–1;
- the freckle and spot scale: 2–10;
- the tent canvas hexes;
- part sockets and the moth-kin ruff's part name, `ruff.small` (visuals may rename once the biped plan exists).
