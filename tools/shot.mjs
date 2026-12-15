// Fixed riverbank camera screenshot: node tools/shot.mjs [out.png] [label]
// Uses the installed Chrome; frames are stepped by hand (?shot freezes the clock).
import { chromium } from '@playwright/test';
import { serve } from './server.mjs';
const srv = await serve();
import path from 'node:path';
const out = process.argv[2] || 'shot.png';
const browser = await chromium.launch({ channel: 'chrome', args: process.env.SOFT ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !/GPU stall due to ReadPixels/.test(m.text())) errors.push(`${m.type()}: ${m.text()}`); });
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
const url = srv.url + '/index.html' + '?shot' + (process.env.Q ? '&q=' + process.env.Q : '');
await page.goto(url);
await page.waitForFunction(() => window.__ready === 1, null, { timeout: 120000 });
// fixed riverbank camera: the spawn point, looking downstream (the default view)
await page.evaluate(() => { for (let i = 0; i < 90; i++) window.__h.step(1 / 60); });
const data = await page.evaluate(() => document.querySelector('canvas').toDataURL('image/png'));
const fs = await import('node:fs');
fs.writeFileSync(out, Buffer.from(data.split(',')[1], 'base64'));
console.log(JSON.stringify({ out, errors }, null, 1));
await browser.close(); srv.close();
