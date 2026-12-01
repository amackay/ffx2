// The first fetch of js/battle/view.js fails (flaky connection); the game must retry with a fresh URL and still
// start a real battle — never a placeholder, never the failure panel. Usage: node tests/battle-load-retry.mjs
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { installDriver } from './playthrough.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
async function loadPlaywright() {
  try { return await import('/opt/node-tools/node_modules/playwright/index.mjs'); } catch (e) { /* */ }
  return createRequire(import.meta.url)('playwright');
}
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json' };
const srv = http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  fs.readFile(f, (err, d) => { if (err) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); res.end(d); });
});
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const { chromium } = await loadPlaywright();
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
let aborted = 0, viewRequests = 0;
await page.route('**/js/battle/view.js*', route => { viewRequests++; if (!aborted) { aborted++; return route.abort('failed'); } return route.continue(); });
let ok = false, msg = '';
try {
  await page.goto(`http://127.0.0.1:${srv.address().port}/?fast=1`);
  await page.waitForFunction(() => window.__t && window.__t.state().mode === 'title', null, { timeout: 30000 });
  await page.evaluate(() => { window.__t.setAuto(true); window.__t.setSpeed(3); });
  for (let i = 0; i < 20; i++) {
    await page.waitForTimeout(450);
    if (await page.locator('.newgame-box .btn.primary').count()) await page.click('.newgame-box .btn.primary').catch(() => {});
    else await page.click('text=New Game').catch(() => {});
    if (await page.evaluate(() => window.__t.state().mode !== 'title')) break;
  }
  await page.evaluate(installDriver, 'none');
  const t0 = Date.now();
  for (;;) {
    await page.evaluate(ms => window.__drv.run(ms), 500);
    const st = await page.evaluate(() => ({ mode: window.__t.state().mode, root: !!document.querySelector('.bt-root'), failed: !!window.__t.battleLoadFailed, ph: !!document.querySelector('.ph-battle') }));
    if (st.failed) { msg = 'the load-failed panel appeared'; break; }
    if (st.ph) { msg = 'a placeholder battle ran'; break; }
    if (st.mode === 'battle' && st.root) { ok = true; break; }
    if (Date.now() - t0 > 90000) { msg = 'no battle within 90 s'; break; }
  }
} catch (e) { msg = e.message; }
if (ok && aborted !== 1) { ok = false; msg = `the first view.js request was not aborted (requests ${viewRequests})`; }
console.log(ok ? `battle load retry: ok (view.js requested ${viewRequests}×, first aborted)` : `battle load retry: FAIL — ${msg}`);
await browser.close(); srv.close();
process.exit(ok ? 0 : 1);
