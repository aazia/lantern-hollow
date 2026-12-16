// Writes content/world/colliders.json: the world's colliders as data (src/core/collide.ts), for the server and any
// other code that needs the ground without three.js. They come from the world as the game builds it (the builders
// push them while placing things, from the seeded stream), so after visuals move or add anything solid, run:
//   node tools/world/colliders.mjs
// tests/e2e/layout.spec.mjs fails until the file matches the game again. Later, placement itself becomes data and
// this file stops being generated (architecture plan, decisions 2026-12-17-client-core-world).
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import { serve } from '../server.mjs';

export const OUT = 'content/world/colliders.json';
/** Rounded to 0.1 mm: equal on every machine, and nowhere near a difference anyone could walk into. */
export const round = (list) =>
  list.map((c) => Object.fromEntries(Object.entries(c).map(([k, v]) => [k, typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : v])));

const srv = await serve();
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 480, height: 270 } });
await page.goto(srv.url + '/index.html?shot');
await page.waitForFunction(() => window.__ready === 1, null, { timeout: 120000 });
const list = round(await page.evaluate(() => window.__h.colliders()));
fs.writeFileSync(OUT, JSON.stringify(list, null, 0).replace(/\},\{/g, '},\n{') + '\n');
console.log(`${OUT}: ${list.length} colliders`);
await browser.close();
srv.close();
