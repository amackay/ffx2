// UI checks through real input:
//  1. a manual (non-auto) scripted battle (tut_1) won with real mouse clicks / taps, through the results
//     "Continue" — at 1280x720 (mouse) and 390x844 (touch);
//  2. save -> reload -> Continue roundtrip mid-chapter keeps party/levels/flags/inv/cleared/opened/route;
//  3. the hushed_road exit refuses to open before camp4 has been made.
// usage: node tests/ui.mjs [--headed]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HEADED = process.argv.includes('--headed');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };

async function loadPlaywright() {
  try { return await import('/opt/node-tools/node_modules/playwright/index.mjs'); } catch (e) { /* */ }
  return createRequire(import.meta.url)('playwright');
}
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

const results = [];
const ok = (name, pass, detail = '') => { results.push({ name, pass, detail }); console.log(`  ${pass ? 'ok  ' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`); };

function watch(page) {
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(`console.error: ${m.text()}`); });
  page.on('pageerror', e => errors.push(`pageerror: ${e.message}`));
  page.on('response', r => { if (r.status() >= 400) errors.push(`HTTP ${r.status()} ${r.url()}`); });
  return errors;
}
const until = async (page, fn, arg, ms = 60000, what = 'condition') => {
  try { await page.waitForFunction(fn, arg, { timeout: ms, polling: 50 }); }
  catch (e) { throw new Error(`timed out waiting for ${what}: ${JSON.stringify(await page.evaluate(() => window.__t && window.__t.state())).slice(0, 400)}`); }
};
// Advance scenes (via the same hook a tap uses) until the road is free, or until `stop` mode.
async function playScenesUntil(page, stopMode, ms = 90000) {
  await page.evaluate(async ({ stopMode, ms }) => {
    const t0 = performance.now();
    while (performance.now() - t0 < ms) {
      const s = __t.state();
      if (stopMode && s.mode === stopMode) return;
      if (!stopMode && s.mode === 'road' && !s.road.busy) return;
      const cc = document.querySelector('.chime-confirm .auto-choose'); if (cc) cc.click();
      if (s.choices) __t.choose(0); else if (s.canAdvance) __t.advance();
      await new Promise(r => setTimeout(r, 15));
    }
    throw new Error('scene loop timed out in ' + JSON.stringify(__t.state()).slice(0, 300));
  }, { stopMode, ms });
}

// The title ignores input for 350 ms after it appears (ghost-tap guard), so retry the press.
async function pressTitle(page, name, touch = false) {
  for (let i = 0; i < 20; i++) {
    if (await page.evaluate(() => __t.state().mode) !== 'title') return;
    const box = page.locator('.newgame-box .btn.primary');
    const b = (await box.count()) ? box.first() : page.getByRole('button', { name }).first();
    try { if (touch) await b.tap({ timeout: 1000 }); else await b.click({ timeout: 1000 }); } catch (e) { /* layer leaving */ }
    await page.waitForTimeout(400);
  }
  throw new Error('title button ' + name + ' never took');
}

async function manualBattle(browser, base, vp) {
  const ctx = await browser.newContext(vp.touch
    ? { viewport: { width: vp.w, height: vp.h }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }
    : { viewport: { width: vp.w, height: vp.h } });
  await ctx.addInitScript(() => { try { localStorage.setItem('sbn.settings.v1', JSON.stringify({ textSpeed: 3, auto: false, battleSpeed: 3 })); } catch (e) { /* */ } });
  const page = await ctx.newPage();
  const errors = watch(page);
  const name = `manual tut_1 battle @${vp.w}x${vp.h}${vp.touch ? ' touch' : ''}`;
  try {
    await page.goto(base);
    await until(page, () => window.__t && __t.state().mode === 'title', null, 30000, 'title');
    await pressTitle(page, 'New Game', vp.touch);
    await playScenesUntil(page);
    await page.evaluate(() => { __t.setAuto(false); __t.walkTo(2440); });
    await until(page, () => { const r = __t.state().road; return r && r.near && r.near.type === 'exit'; }, null, 90000, 'exit');
    await page.evaluate(() => __t.interact());
    await playScenesUntil(page, 'battle');
    let clicks = 0;
    const t0 = Date.now();
    for (;;) {
      if (Date.now() - t0 > 180000) throw new Error('battle took over 3 minutes');
      if (errors.length) throw new Error(errors.join('\n'));
      const st = await page.evaluate(() => __t.state().mode);
      const res = page.locator('.bt-results .bt-rgo');
      if (await res.count() && await res.isVisible()) { if (vp.touch) await res.tap(); else await res.click(); break; }
      if (st !== 'battle') throw new Error('battle ended without a results screen (mode ' + st + ')');
      const btn = page.locator('.bt-cmd .bt-cbtn:not(.dis):not(.back)').first();
      if (await btn.count() && await btn.isVisible()) {
        try { if (vp.touch) await btn.tap({ timeout: 2000 }); else await btn.click({ timeout: 2000 }); clicks++; } catch (e) { /* menu re-rendered under us */ }
      }
      await page.waitForTimeout(250);
    }
    await until(page, () => __t.state().mode !== 'battle', null, 20000, 'leave battle');
    const won = await page.evaluate(() => __t.G.flags.won_tut_1);
    ok(name, !!won && !errors.length, `${clicks} clicks${errors.length ? ' · ' + errors[0] : ''}`);
  } catch (e) { ok(name, false, e.message.split('\n')[0]); }
  await ctx.close();
}

async function saveRoundtrip(browser, base) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  const errors = watch(page);
  try {
    await page.goto(base + '?fast=1');
    await until(page, () => window.__t && __t.state().mode === 'title', null, 30000, 'title');
    await page.evaluate(() => __t.setAuto(true));
    await pressTitle(page, 'New Game');
    await playScenesUntil(page);
    await page.evaluate(() => __t.walkTo(2440));
    await until(page, () => { const r = __t.state().road; return r && r.near && r.near.type === 'exit'; }, null, 90000, 'caldmere exit');
    await page.evaluate(() => __t.interact());
    // play on to the fens road (tutorial battle on auto)
    await page.evaluate(async () => {
      for (let i = 0; i < 20000; i++) {
        const s = __t.state();
        if (s.mode === 'road' && s.area === 'fens_road' && !s.road.busy && s.road.x > 120) return;
        if (s.mode === 'road' && s.area === 'fens_road' && !s.road.busy) __t.walkTo(600);
        const cc = document.querySelector('.chime-confirm .auto-choose'); if (cc) cc.click();
        if (s.choices) __t.choose(0); else if (s.canAdvance) __t.advance();
        await new Promise(r => setTimeout(r, 15));
      }
    });
    // beat the first foe and open the first chest
    await page.evaluate(() => __t.walkTo(1460));
    await page.evaluate(async () => {
      for (let i = 0; i < 20000; i++) {
        const s = __t.state();
        if (s.mode === 'road' && !s.road.busy) { if (s.road.near && s.road.near.type === 'chest') { __t.interact(); return; } __t.walkTo(1460); }
        if (s.choices) __t.choose(0); else if (s.canAdvance) __t.advance();
        await new Promise(r => setTimeout(r, 15));
      }
    });
    await until(page, () => __t.G.opened.fens_c1 && __t.state().mode === 'road' && !__t.state().road.busy, null, 20000, 'chest');
    // open the Barge Stall with Enter and buy something with a real click
    await page.evaluate(() => { __t.G.coin = 100; __t.walkTo(2180); });
    await until(page, () => { const r = __t.state().road; return r && r.near && r.near.type === 'shop'; }, null, 60000, 'fens shop');
    await page.keyboard.press('Enter');
    await page.locator('.shop-box').waitFor({ timeout: 10000 });
    await page.waitForTimeout(450);
    const before0 = await page.evaluate(() => ({ coin: __t.G.coin, tonic: __t.G.inv.tonic || 0 }));
    await page.locator('.shop-list .item-row').first().getByRole('button', { name: /Buy/ }).click();
    await page.waitForTimeout(200);
    const after0 = await page.evaluate(() => ({ coin: __t.G.coin, tonic: __t.G.inv.tonic || 0 }));
    await page.keyboard.press('Escape');
    await until(page, () => __t.state().mode === 'road' && !document.querySelector('.shop-box'), null, 10000, 'shop closed');
    ok('shop opens with Enter and a click buys', after0.coin < before0.coin && after0.tonic === before0.tonic + 1, `coin ${before0.coin}→${after0.coin}, tonic ${before0.tonic}→${after0.tonic}`);
    await page.waitForTimeout(300);

    // keyboard only: open the stall with Enter, arrow up from the first item reaches Leave, Enter leaves
    await page.evaluate(() => __t.walkTo(2180));
    await until(page, () => { const r = __t.state().road; return r && !r.busy && r.near && r.near.type === 'shop'; }, null, 60000, 'fens shop (keys)');
    await page.keyboard.press('Enter');
    await page.locator('.shop-box').waitFor({ timeout: 10000 });
    await page.waitForTimeout(450);
    let onLeave = false, presses = 0;
    for (; presses < 4 && !onLeave; presses++) { await page.keyboard.press('ArrowUp'); await page.waitForTimeout(60); onLeave = await page.evaluate(() => document.activeElement && /Leave/.test(document.activeElement.textContent)); }
    const coinBefore = await page.evaluate(() => __t.G.coin);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(300);
    const closedK = await page.locator('.shop-box').count() === 0;
    const coinAfter = await page.evaluate(() => __t.G.coin);
    ok('shop by keyboard: arrows reach Leave, Enter leaves', onLeave && closedK && coinAfter === coinBefore, `Leave focused after ${presses} up-presses · closed ${closedK}`);
    await page.waitForTimeout(300);

    // save to slot 1 through the menu
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
    await page.locator('.menu-nav .nav-btn', { hasText: 'Save' }).click();
    await page.waitForTimeout(400);
    await page.locator('.slot').nth(1).getByRole('button', { name: 'Save' }).click();
    await page.waitForTimeout(300);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(500);
    const snap = () => page.evaluate(() => { const G = __t.G; return JSON.stringify({ area: G.area, party: G.party, lv: Object.fromEntries(Object.entries(G.chars).map(([k, c]) => [k, [c.lv, c.xp, (c.nodes || []).length]])),
      flags: G.flags, inv: G.inv, cleared: G.cleared, opened: G.opened, route: G.route, aff: G.aff, coin: G.coin }); });
    const before = await snap();
    await page.reload();
    await until(page, () => window.__t && __t.state().mode === 'title', null, 30000, 'title after reload');
    await pressTitle(page, /Continue/);
    await until(page, () => __t.state().mode === 'road', null, 20000, 'road after continue');
    const after = await snap();
    ok('save → reload → Continue keeps state', before === after && !errors.length, before === after ? (errors[0] || '') : `before ${before.slice(0, 200)} / after ${after.slice(0, 200)}`);

    // 3. hushed_road exit refuses without camp4
    await page.evaluate(() => {
      const G = JSON.parse(JSON.stringify(__t.G));
      Object.assign(G, { area: 'hushed_road', chapter: 4, x: 4200 });
      for (const e of ['hush_1', 'hush_2']) G.cleared[e] = true;
      for (const k of Object.keys(G.flags)) if (/^trig:/.test(k)) delete G.flags[k];
      G.flags['trig:hush_arrive'] = true; G.flags['trig:hush_edric'] = true;
      delete G.flags.camp4_done;
      localStorage.setItem('sbn.save.v1.2', JSON.stringify({ v: 1, meta: { chapter: 4, area: 'hushed_road', areaName: 'The Hushed Lands', playMs: G.playMs, time: Date.now() + 60000, lv: 1 }, G }));
    });
    await page.reload();
    await until(page, () => window.__t && __t.state().mode === 'title', null, 30000, 'title');
    await pressTitle(page, /Continue/);
    await until(page, () => __t.state().mode === 'road' && __t.state().area === 'hushed_road', null, 20000, 'hushed road');
    await page.evaluate(() => __t.walkTo(4440));
    await until(page, () => { const r = __t.state().road; return r && r.near && r.near.type === 'exit'; }, null, 60000, 'hushed exit');
    await page.evaluate(() => { window.__toasts = []; new MutationObserver(m => m.forEach(r => r.addedNodes.forEach(n => n.classList && n.classList.contains('toast') && __toasts.push(n.textContent)))).observe(document.getElementById('ui'), { childList: true, subtree: true }); });
    await page.keyboard.press('Enter');
    await page.waitForTimeout(800);
    const st = await page.evaluate(() => ({ area: __t.state().area, mode: __t.state().mode, toast: (window.__toasts || []).join(' | ') }));
    ok('hushed_road exit refused before camping', st.area === 'hushed_road' && st.mode === 'road' && /camp/i.test(st.toast), `${st.area} ${st.mode} “${st.toast}”`);

    // 4. Lanthorn Lamp-Market: open with Enter, buy with a click
    await page.evaluate(() => {
      const G = JSON.parse(JSON.stringify(__t.G));
      Object.assign(G, { area: 'lanthorn_road', chapter: 2, x: 1950, coin: 200 });
      for (const e of ['lan_1']) G.cleared[e] = true;
      G.flags['trig:lan_arrive'] = true;
      localStorage.setItem('sbn.save.v1.3', JSON.stringify({ v: 1, meta: { chapter: 2, area: 'lanthorn_road', areaName: 'Lanthorn', playMs: G.playMs, time: Date.now() + 120000, lv: 1 }, G }));
    });
    await page.reload();
    await until(page, () => window.__t && __t.state().mode === 'title', null, 30000, 'title');
    await pressTitle(page, /Continue/);
    await until(page, () => __t.state().mode === 'road' && __t.state().area === 'lanthorn_road', null, 20000, 'lanthorn road');
    await page.evaluate(() => __t.walkTo(2100));
    await until(page, () => { const r = __t.state().road; return r && !r.busy && r.near && r.near.type === 'shop'; }, null, 60000, 'lamp-market');
    await page.keyboard.press('Enter');
    await page.locator('.shop-box').waitFor({ timeout: 10000 });
    await page.waitForTimeout(450);
    const b1 = await page.evaluate(() => ({ coin: __t.G.coin, tonic: __t.G.inv.tonic || 0 }));
    await page.locator('.shop-list .item-row').first().getByRole('button', { name: /Buy/ }).click();
    await page.waitForTimeout(200);
    const a1 = await page.evaluate(() => ({ coin: __t.G.coin, tonic: __t.G.inv.tonic || 0 }));
    await page.keyboard.press('Escape');
    ok('Lanthorn Lamp-Market opens and sells', a1.coin < b1.coin && a1.tonic === b1.tonic + 1, `coin ${b1.coin}→${a1.coin}`);
  } catch (e) { ok('save roundtrip / exit refusal / shops', false, e.message.split('\n')[0]); }
  if (errors.length) ok('no console errors (save tests)', false, errors[0]);
  await ctx.close();
}

async function keepsakes(browser, base) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  await ctx.addInitScript(() => { try { if (!localStorage.getItem('sbn.meta.v1')) localStorage.setItem('sbn.meta.v1', JSON.stringify({ v: 1, routes: ['jas'], cgs: ['kiss_jas', 'vigil'], tracks: ['title', 'road_fens', 'love'], names: [1, 2, 3], endings: 1, lines: '' })); } catch (e) { /* */ } });
  const page = await ctx.newPage();
  const errors = watch(page);
  try {
    await page.goto(base + '?fast=1');
    await until(page, () => window.__t && __t.state().mode === 'title', null, 30000, 'title');
    await page.waitForTimeout(450);
    const pips = await page.locator('.end-pips i.on').count();
    await page.getByRole('button', { name: 'Keepsakes' }).click();
    await page.locator('.keep-box').waitFor({ timeout: 5000 });
    await page.waitForTimeout(400);
    const artCount = await page.locator('.keep-count').first().textContent();
    const unlocked = await page.locator('.cg-tile:not(.locked)').count();
    await page.locator('.cg-tile[data-cg="kiss_jas"]').click();
    await page.locator('.cg-viewer').waitFor({ timeout: 3000 });
    await page.waitForTimeout(400);
    await page.locator('.cg-viewer').click();
    await page.waitForTimeout(200);
    const viewerGone = await page.locator('.cg-viewer').count() === 0;
    await page.locator('.keep-tabs .seg-b', { hasText: 'Music' }).click();
    await page.waitForTimeout(200);
    const heard = await page.locator('.jukebox .item-row:not(.locked)').count();
    await page.locator('[data-track="road_fens"]').click();
    await page.waitForTimeout(600);
    await page.locator('.keep-tabs .seg-b', { hasText: 'Endings' }).click();
    await page.waitForTimeout(200);
    const endTxt = await page.locator('.keep-count').first().textContent();
    const namesTxt = await page.locator('.keep-count.names').textContent();
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    const closed = await page.locator('.keep-box').count() === 0;
    const pass = pips === 1 && /2 of \d+ illustrations/.test(artCount) && unlocked === 2 && viewerGone && heard === 3 && /1 of 5/.test(endTxt) && /3\s*\/9/.test(namesTxt) && closed && !errors.length;
    ok('keepsakes gallery (art viewer, jukebox, endings)', pass, `pips ${pips} · "${artCount}" · tiles ${unlocked} · viewer closed ${viewerGone} · heard ${heard} · "${endTxt}" · "${namesTxt.trim()}"${errors.length ? ' · ' + errors[0] : ''}`);
  } catch (e) { ok('keepsakes gallery', false, e.message.split('\n')[0]); }
  await ctx.close();
}

async function skipRead(browser, base) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  const errors = watch(page);
  try {
    await page.goto(base + '?fast=1');
    await until(page, () => window.__t && __t.state().mode === 'title', null, 30000, 'title');
    const r = await page.evaluate(async () => {
      const { SCRIPTS } = await import('/js/data/script/index.js');
      const meta = await import('/js/core/meta.js');
      const { runScene } = await import('/js/core/script.js');
      const A = 'Skip-read test: a line read in an earlier life.', B = 'Skip-read test: another old line.', C = 'Skip-read test: a line never read before ' + Math.random();
      meta.markLine(A); meta.markLine(B);
      __t.settings.skipRead = true;
      SCRIPTS.__skiptest = [{ bg: 'camp' }, { nar: A }, { nar: B }, { nar: C }, { choice: [{ t: 'One', go: 'x' }, { t: 'Two', go: 'x' }] }, { label: 'x' }, { nar: A }];
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      let ended = false;
      runScene('__skiptest', { noAutosave: true }).then(() => { ended = true; });
      await sleep(1200);
      const atC = __t.state().dialogue && __t.state().dialogue.text === C;      // A and B flicked past, C stopped
      __t.advance();
      await sleep(1200);
      const atChoice = (__t.choices() || []).length === 2 && !ended;            // the choice stops the skip
      __t.choose(0);
      await sleep(1200);
      const done = ended;                                                       // the read line after it skipped by itself
      __t.settings.skipRead = false;
      return { atC, atChoice, done };
    });
    ok('skip read text (read lines skip, unread line and choice stop)', r.atC && r.atChoice && r.done && !errors.length, JSON.stringify(r) + (errors[0] ? ' · ' + errors[0] : ''));
  } catch (e) { ok('skip read text', false, e.message.split('\n')[0]); }
  await ctx.close();
}

async function flakyLoad(browser, base) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const hits = {};
  // drop the first request for two art modules and a data module, as a flaky connection would
  await page.route(/\/js\/(art\/figures|art\/portraits|data\/items)\.js(\?.*)?$/, r => {
    const k = new URL(r.request().url()).pathname; hits[k] = (hits[k] || 0) + 1;
    if (hits[k] === 1) r.abort(); else r.continue();
  });
  try {
    await page.goto(base + '?fast=1');
    await until(page, () => window.__t && __t.state().mode === 'title', null, 30000, 'title after flaky load');
    const real = await page.evaluate(async () => { const d = await import('/js/core/deps.js'); return { fig: typeof d.A.FIGURE_LOOKS === 'function', port: (d.A.PORTRAIT_IDS || []).length > 5, items: !!(d.D.ITEMS && d.D.ITEMS.tonic) }; });
    ok('flaky connection: retried modules load real art and data', real.fig && real.port && real.items && !errors.length, JSON.stringify(real) + ' hits ' + JSON.stringify(hits) + (errors[0] ? ' · ' + errors[0] : ''));
  } catch (e) { ok('flaky connection', false, e.message.split('\n')[0]); }
  await ctx.close();
}

const { chromium } = await loadPlaywright();
const srv = await serve();
const base = `http://127.0.0.1:${srv.address().port}/`;
const browser = await chromium.launch({ headless: !HEADED });
console.log('ui checks …');
await Promise.all([
  manualBattle(browser, base, { w: 1280, h: 720 }),
  manualBattle(browser, base, { w: 390, h: 844, touch: true }),
  saveRoundtrip(browser, base),
  keepsakes(browser, base),
  skipRead(browser, base),
  flakyLoad(browser, base),
]);
await browser.close(); srv.close();
const failed = results.filter(r => !r.pass);
console.log(failed.length ? `ui: ${failed.length} FAILED` : `ui: all ${results.length} passed`);
process.exit(failed.length ? 1 : 0);
