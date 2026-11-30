// Generates restorable localStorage snapshots at late-game checkpoints for playtesters.
// usage: node tests/make-saves.mjs <outdir> [route ...]      (default: all five routes)
// Each <outdir>/<route>__<checkpoint>.json is {key: value} for every localStorage key the game uses.
// Load one: addInitScript that writes the keys, open the site (no ?fast=1), press Continue.
// See tests/saves-README.md.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = process.env.SBN_ROOT ? path.resolve(process.env.SBN_ROOT) : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const OUT = path.resolve(args[0] || 'saves');
const ROUTES = args.slice(1).length ? args.slice(1) : ['none', 'hal', 'jas', 'ilyas', 'lucan'];
fs.mkdirSync(OUT, { recursive: true });
// playthrough.mjs validates argv[2] as a route when imported: present it a valid one while importing
const savedArgv = process.argv.slice();
process.argv.splice(2, process.argv.length, 'none');
const { installDriver } = await import('./playthrough.mjs');
process.argv.splice(0, process.argv.length, ...savedArgv);

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };
function serve() {
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const f = path.join(ROOT, p);
    if (!f.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
    fs.readFile(f, (err, data) => {
      if (err) { res.writeHead(404); return res.end('not found'); }
      res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
      res.end(data);
    });
  });
  return new Promise(r => srv.listen(0, '127.0.0.1', () => r(srv)));
}
async function loadPlaywright() {
  try { return await import('/opt/node-tools/node_modules/playwright/index.mjs'); } catch (e) { /* */ }
  return createRequire(import.meta.url)('playwright');
}

// In-page checkpoint detector, chained in front of the playthrough driver's decisions.
function installCheckpoints(early) {
  const T = window.__t, D = window.__drv;
  const taken = new Set(), seenArea = new Set();
  const nearExit = (r, area) => {
    if (r.area !== area) return false;
    const ex = r.objects.find(o => o.type === 'exit' && !o.back && o.scene);
    return ex && r.x >= ex.x - 220 && r.x <= ex.x;
  };
  const nearCamp = (r, area) => {
    if (r.area !== area) return false;
    const c = r.objects.find(o => o.type === 'camp' && !o.done);
    return c && r.x >= c.x - 220 && r.x <= c.x;
  };
  const CP = [
    ['fens_shrine_before_boss', (s, r) => r && nearExit(r, 'fens_shrine'), true],
    ['lanthorn_start', (s, r) => r && r.area === 'lanthorn_road' && !seenArea.has('lanthorn_road'), true],
    ['archive_before_boss', (s, r) => r && nearExit(r, 'archive'), true],
    ['stair_before_boss', (s, r) => r && nearExit(r, 'highchoir'), true],
    ['hushed_start', (s, r) => r && r.area === 'hushed_road' && !seenArea.has('hushed_road'), true],
    ['camp4_before', (s, r) => r && nearCamp(r, 'hushed_road'), false],
    ['after_lock', (s, r) => r && r.area === 'hushed_road' && T.G.flags.camp4_done, false],
    ['shrine5_before_boss', (s, r) => r && nearExit(r, 'hushed_shrine'), false],
    ['mouth_start', (s, r) => r && r.area === 'mouth_road' && !seenArea.has('mouth_road'), false],
    ['camp5_before', (s, r) => r && nearCamp(r, 'mouth_road'), false],
    ['lastbell_before_ossian', (s, r) => r && nearExit(r, 'lastbell'), false],
  ];
  D.pre = (s) => {
    if (s.ended && !taken.has('after_credits')) { taken.add('after_credits'); return { status: 'checkpoint', msg: 'after_credits' }; }
    const r = s.mode === 'road' && s.road && !s.road.busy && !s.menu ? s.road : null;
    if (r) {
      for (const [id, cond, isEarly] of CP) {
        if (taken.has(id) || (isEarly && !early)) continue;
        let hit = false; try { hit = cond(s, r); } catch (e) { /* */ }
        if (hit) { taken.add(id); seenArea.add(r.area); return { status: 'checkpoint', msg: id }; }
      }
      seenArea.add(r.area);
    }
    return null;
  };
  D.cpMissing = () => CP.filter(c => early || !c[2]).map(c => c[0]).concat('after_credits').filter(id => !taken.has(id));
}

// Snapshot every localStorage key, with settings reset to a human's defaults (normal speed, no auto-battle).
async function snapshot(page, file, atTitle) {
  const data = await page.evaluate(async (atTitle) => {
    if (!atTitle) {
      const r = __t.state().road;
      if (r) __t.walkTo(r.x);                          // stand still where we are
      await new Promise(res => setTimeout(res, 120));
      const st = await import('/js/core/state.js');
      st.autosave();
    }
    // checkpoints "before" something: step back a little so the tester walks up to it themselves
    try {
      const a = JSON.parse(localStorage.getItem('sbn.save.v1.auto'));
      const r = __t.state().road;
      if (a && r && /before/.test(window.__cpName || '')) {
        const obj = r.objects.filter(o => (o.type === 'exit' && !o.back && o.scene) || (o.type === 'camp' && !o.done)).find(o => Math.abs(o.x - r.x) <= 240);
        if (obj) { a.G.x = Math.max(60, obj.x - 200); localStorage.setItem('sbn.save.v1.auto', JSON.stringify(a)); }
      }
    } catch (e) { /* */ }
    const out = {};
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); out[k] = localStorage.getItem(k); }
    try {
      const s = JSON.parse(out['sbn.settings.v1'] || '{}');
      Object.assign(s, { textSpeed: 1, battleSpeed: 1, auto: false, difficulty: 'standard', skipRead: false });
      out['sbn.settings.v1'] = JSON.stringify(s);
    } catch (e) { /* */ }
    out['sbn.diffAsked'] = '1';
    return out;
  }, atTitle);
  fs.writeFileSync(file, JSON.stringify(data, null, 1));
}

async function runRoute(browser, base, route) {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const made = [];
  try {
    await page.goto(base + '?fast=1');
    await page.waitForFunction(() => window.__t && __t.state().mode === 'title', null, { timeout: 30000 });
    await page.evaluate(() => { __t.setAuto(true); __t.setSpeed(3); });
    for (let i = 0; i < 20 && await page.evaluate(() => __t.state().mode) === 'title'; i++) {
      await page.waitForTimeout(450);
      const box = page.locator('.newgame-box .btn.primary');
      if (await box.count()) await box.click().catch(() => {}); else await page.click('text=New Game').catch(() => {});
    }
    await page.evaluate(installDriver, route);
    await page.evaluate(installCheckpoints, route === 'none');
    const t0 = Date.now();
    for (;;) {
      const res = await page.evaluate(ms => window.__drv.run(ms), 2500);
      if (res.status === 'checkpoint') {
        const file = path.join(OUT, `${route}__${res.msg}.json`);
        await page.evaluate(n => { window.__cpName = n; }, res.msg);
        await snapshot(page, file, res.msg === 'after_credits');
        made.push(path.basename(file));
        console.log(`  [${route}] ${res.msg}`);
        if (res.msg === 'after_credits') break;
        continue;
      }
      if (res.status === 'ended') {        // credits seen before the hook caught it
        const file = path.join(OUT, `${route}__after_credits.json`);
        await page.waitForTimeout(800);
        await snapshot(page, file, true); made.push(path.basename(file)); break;
      }
      if (res.status === 'fail') { console.log(`  [${route}] driver stopped: ${res.msg}`); break; }
      if (Date.now() - t0 > 20 * 60000) { console.log(`  [${route}] timeout`); break; }
    }
    const missing = await page.evaluate(() => window.__drv.cpMissing ? window.__drv.cpMissing() : []).catch(() => []);
    if (missing.length) console.log(`  [${route}] missing: ${missing.join(', ')}`);
  } finally { await page.close(); }
  if (errors.length) console.log(`  [${route}] page errors: ${[...new Set(errors)].slice(0, 3).join(' | ')}`);
  return made;
}

const { chromium } = await loadPlaywright();
const srv = await serve();
const base = `http://127.0.0.1:${srv.address().port}/`;
const browser = await chromium.launch();
console.log(`making saves into ${OUT} for ${ROUTES.join(', ')}`);
const queue = ROUTES.slice(), all = [];
await Promise.all(Array.from({ length: Math.min(3, queue.length) }, async () => {
  while (queue.length) { const r = queue.shift(); all.push(...await runRoute(browser, base, r)); }
}));
await browser.close(); srv.close();
console.log(`${all.length} snapshots:\n  ${all.sort().join('\n  ')}`);
