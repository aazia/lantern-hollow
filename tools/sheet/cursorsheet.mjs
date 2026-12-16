// Images for the cursor contact sheet (docs/contact-sheets/cursors/img): the cursor set
// (assets/src/ui/cursors, painted by tools/paint/cursors.py) at true size over the game at night
// and over the game's UI. node tools/sheet/cursorsheet.mjs [outdir]. Prints {errors} as JSON.
import { chromium } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { serve } from '../server.mjs';

const out = path.resolve(process.argv[2] || 'docs/contact-sheets/cursors/img');
const CUR = path.resolve('assets/src/ui/cursors');
const meta = JSON.parse(fs.readFileSync(path.join(CUR, 'cursors.json'), 'utf8'));
const tmp = fs.mkdtempSync(path.join(fs.realpathSync(process.env.TMPDIR || '/tmp'), 'cursors-'));
fs.mkdirSync(out, { recursive: true });

// Where each cursor sits in a scene: [state, x, y] of its hotspot, in the 1280×720 shot.
const SCENES = [
  ['riverbank', '() => {}', null, [['default', 300, 250], ['hover', 640, 420], ['busy', 1080, 200]]],
  ['glade', '() => { const [x, z] = __h.pts.DANCE; __h.set(x + 6, z + 6, 0.8, 0.05); }', null, [['talk', 560, 380], ['grab', 860, 520], ['default', 240, 560]]],
  ['ui', '() => {}', 'a', [['default', 700, 612], ['hover', 520, 300]]],
];

const srv = await serve();
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const errors = [];
try {
  for (const [name, setup, key, cursors] of SCENES) {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
    p.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
    await p.goto(`${srv.url}/index.html?shot&q=high`);
    await p.waitForFunction(() => window.__ready === 1, null, { timeout: 120000 });
    await p.evaluate(`(${setup})()`);
    await p.evaluate(() => { for (let i = 0; i < 90; i++) window.__h.step(1 / 60); });
    if (key) {
      await p.keyboard.press(key);
      await p.waitForTimeout(400);
    }
    const shot = path.join(tmp, name + '.png');
    await p.screenshot({ path: shot });
    await p.close();
    // paste each cursor (64 px, true size) with its hotspot on the point
    const args = [shot];
    for (const [state, x, y] of cursors) {
      const [hx, hy] = meta.states[state].hotspot['64'];
      args.push(path.join(CUR, `${state}-64.png`), '-geometry', `+${x - hx}+${y - hy}`, '-composite');
    }
    execFileSync('magick', [...args, '-quality', '88', path.join(out, name + '.webp')]);
  }
  // every state at every size, on night blue and on the UI's cream
  const S = Object.keys(meta.states), sizes = ['32', '64', '96', '128'];
  for (const [bg, file] of [['#0b1c26', 'set-night'], ['#f4ead8', 'set-light']]) {
    const tiles = sizes.flatMap((s) => S.map((st) => path.join(CUR, `${st}-${s}.png`)));
    execFileSync('montage', [...tiles, '-tile', `${S.length}x${sizes.length}`, '-geometry', '+18+10', '-gravity', 'center', '-background', bg, path.join(tmp, file + '.png')]);
    execFileSync('magick', [path.join(tmp, file + '.png'), '-quality', '92', path.join(out, file + '.webp')]);
  }
  // the cursor files themselves, for the sheet's "try them" area (CSS cursor: url(...))
  fs.mkdirSync(path.join(out, 'cur'), { recursive: true });
  for (const f of fs.readdirSync(CUR)) fs.copyFileSync(path.join(CUR, f), path.join(out, 'cur', f));
} finally {
  await b.close(); srv.close(); fs.rmSync(tmp, { recursive: true, force: true });
}
console.log(JSON.stringify({ errors }));
