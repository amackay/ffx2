// Battle view smoke/regression test (Playwright, harness): every encounter in fast auto, plus manual starts at
// desktop/phone sizes with telegraph + exposed states forced on the first render. Fails on any page error,
// console.error, or a battle that does not finish. Usage: node tests/battle-view.mjs
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { ENCOUNTERS } from '../js/data/encounters.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
async function loadPlaywright() {
  try { return await import('/opt/node-tools/node_modules/playwright/index.mjs'); } catch (e) { /* */ }
  return createRequire(import.meta.url)('playwright');
}
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml' };
const srv = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  fs.readFile(p, (err, d) => { if (err) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); res.end(d); });
});
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${srv.address().port}/tests/battle-harness.html`;
const { chromium } = await loadPlaywright();
const browser = await chromium.launch();
let fails = 0;
async function check(label, url, viewport, during) {
  const page = await browser.newPage({ viewport });
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push('console.error: ' + m.text()); });
  await page.goto(url);
  try {
    if (during) await during(page);
    else for (let t = 0; ; t += 100) { if (errs.length || await page.evaluate(() => !!window.__result)) break; if (t > 20000) throw new Error('timeout'); await page.waitForTimeout(100); }
  }
  catch (e) { errs.push('did not finish: ' + e.message.split('\n')[0]); }
  if (errs.length) { fails++; console.log(`FAIL ${label}\n  ${errs.slice(0, 4).join('\n  ')}`); }
  await page.close();
}
for (const id of Object.keys(ENCOUNTERS)) await check(`auto ${id}`, `${base}?enc=${id}&auto&fast=1&noctl`, { width: 1280, height: 720 });
// manual first render with a telegraph and an exposed foe, at desktop, phone portrait and phone landscape
const force = async page => {
  await page.waitForFunction(() => window.__battle && window.__battle.battle && document.querySelector('.bt-cbtn'), null, { timeout: 20000 });
  await page.evaluate(() => { const b = window.__battle.battle; const f = b.livingFoes()[0]; f.st.windup = 2; f.mem.windNext = 'b_greattoll'; f.mem.windName = 'Great Toll'; if (f.tags[0]) f.st[b.EXPOSE[f.tags[0]] || 'broken'] = 2; });
  await page.keyboard.press('ArrowRight'); await page.waitForTimeout(400);
  await page.keyboard.press('ArrowLeft'); await page.keyboard.press('Enter'); await page.waitForTimeout(400);
  await page.keyboard.press('Enter'); await page.waitForTimeout(1500);
};
for (const vp of [{ width: 1280, height: 720 }, { width: 390, height: 844 }, { width: 844, height: 390 }]) {
  for (const id of ['tut_1', 'fens_1', 'boss_fenwarden', 'boss_choirkite', 'mouth_3']) await check(`manual ${id} ${vp.width}x${vp.height}`, `${base}?enc=${id}&noctl`, vp, force);
}
await browser.close(); srv.close();
console.log(fails ? `battle view: ${fails} FAILED` : 'battle view: all passed');
process.exit(fails ? 1 : 0);
