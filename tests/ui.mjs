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
    await page.locator('.shop-list .item-row', { hasText: /^Tonic/ }).first().getByRole('button', { name: /Buy/ }).click();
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
    await page.locator('.shop-list .item-row', { hasText: /^Tonic/ }).first().getByRole('button', { name: /Buy/ }).click();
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

// ---- regression checks from the code review (each opens its own page from a seeded save) ----
async function reviewChecks(browser, base) {
  const mkSave = G => JSON.stringify({ v: 1, meta: { chapter: G.chapter || 0, area: G.area, areaName: G.area, playMs: 0, time: Date.now(), party: G.party, lv: 1 }, G });
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  async function open(G, { fast = true, extra = {} } = {}) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    await ctx.addInitScript(([sv, ex]) => { if (!sessionStorage.seeded) { localStorage.clear(); if (sv) localStorage.setItem('sbn.save.v1.auto', sv); localStorage.setItem('sbn.diffAsked', '1'); for (const [k, v] of Object.entries(ex)) localStorage.setItem(k, v); sessionStorage.seeded = 1; } }, [G ? mkSave(G) : null, extra]);
    const page = await ctx.newPage();
    const errors = watch(page);
    await page.goto(base + (fast ? '?fast=1' : ''));
    await until(page, () => window.__t && __t.state().mode === 'title', null, 30000, 'title');
    if (G) { await pressTitle(page, /Continue/); await until(page, () => __t.state().mode === 'road' && !__t.state().road.busy, null, 20000, 'road'); await sleep(300); }
    return { ctx, page, errors };
  }
  const st = page => page.evaluate(() => __t.state());
  const talkTo = async (page, x) => { await page.evaluate(x => __t.walkTo(x), x); await until(page, x => { const r = __t.state().road; return r && r.near && Math.abs(r.near.x - x) < 90 && Math.abs(r.x - (x - 8)) < 60; }, x, 20000, 'near ' + x); await page.evaluate(() => __t.interact()); };
  const cald = extra => ({ area: 'caldmere', x: 470, flags: { met_hal: true, ...extra }, party: ['orrin', 'hal'], chars: {}, aff: {}, inv: { tonic: 2 } });

  // 1. key auto-repeat never picks a choice / buys twice
  try {
    const { ctx, page, errors } = await open(cald());
    await talkTo(page, 520);
    await until(page, () => !!__t.state().dialogue, null, 10000, 'tam dialogue');
    let sawChoice = false;
    await page.keyboard.down('Enter');
    for (let i = 0; i < 160; i++) { await page.keyboard.down('Enter'); const s = await st(page); if (s.choices) sawChoice = true; if (s.mode === 'road') break; await sleep(25); }
    await page.keyboard.up('Enter');
    const picked = await page.evaluate(() => __t.G.log.filter(l => /^» /.test(l.t)).length);
    const still = !!(await st(page)).choices;
    ok('held Enter rushes dialogue but never picks a choice', sawChoice && still && picked === 0 && !errors.length, `choice shown ${sawChoice} · still open ${still} · picked ${picked}`);
    await ctx.close();
  } catch (e) { ok('held Enter vs choices', false, e.message.split('\n')[0]); }
  try {
    const { ctx, page } = await open({ area: 'fens_road', chapter: 1, x: 2100, coin: 500, flags: { met_hal: true, met_jas: true, 'trig:fens_arrive': true }, party: ['orrin', 'hal', 'jas'], chars: {}, aff: {}, cleared: { fens_1: true }, inv: {} });
    await talkTo(page, 2180);
    await page.locator('.shop-box').waitFor({ timeout: 10000 }); await sleep(500);
    await page.keyboard.down('Enter'); for (let i = 0; i < 30; i++) { await page.keyboard.down('Enter'); await sleep(30); } await page.keyboard.up('Enter');
    const tonic = await page.evaluate(() => Object.values(__t.G.inv).reduce((a, b) => a + b, 0));
    ok('held Enter in the shop buys once', tonic === 1, `items bought ${tonic}`);
    await ctx.close();
  } catch (e) { ok('held Enter in shop', false, e.message.split('\n')[0]); }

  // 2. Return to title from the pause panel on a scene's last line takes effect at once
  try {
    const { ctx, page } = await open(cald({ met_tam: true }));
    await talkTo(page, 520);
    await until(page, () => !!__t.state().dialogue, null, 10000, 'dialogue');
    await page.evaluate(() => __t.advance()); await sleep(200);
    await page.keyboard.press('Escape'); await sleep(500);
    await page.locator('.pause-layer button', { hasText: 'Return to title' }).click(); await sleep(500);
    await page.locator('.sub-modal button', { hasText: 'Return' }).first().click(); await sleep(1500);
    const mode = (await st(page)).mode, pend = await page.evaluate(() => __t.S.pendingJump);
    ok('pause → Return to title on the last line goes to the title at once', mode === 'title' && !pend, `mode ${mode} · pending ${JSON.stringify(pend)}`);
    await ctx.close();
  } catch (e) { ok('pause return to title', false, e.message.split('\n')[0]); }

  // 3. bell puzzle: Esc asks first; Esc after solving cannot turn it into a skip
  try {
    const { ctx, page } = await open({ area: 'fens_shrine', chapter: 1, x: 1960, flags: { met_hal: true, met_jas: true, 'trig:fens_arrive': true }, party: ['orrin', 'hal', 'jas'], chars: {}, aff: {}, cleared: { fens_3: true } });
    await talkTo(page, 2040);
    for (let i = 0; i < 200; i++) { const s = await st(page); if (s.mode === 'puzzle') break; await page.evaluate(() => __t.advance()); await sleep(60); }
    await until(page, () => __t.state().puzzle && __t.state().puzzle.phase === 'input', null, 10000, 'puzzle input');
    await page.keyboard.press('Escape'); await sleep(400);
    const asked = await page.locator('.sub-modal').count() > 0 && (await st(page)).mode === 'puzzle';
    await page.keyboard.press('Escape'); await sleep(300);
    await page.evaluate(() => { for (const n of __t.state().puzzle.phrase) __t.puzzlePress(n); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); });
    await sleep(1500);
    const f = await page.evaluate(() => [__t.G.flags.puzzle_bell2, __t.G.flags.bell2_puzzle]);
    ok('bell puzzle: Esc asks first; a solved phrase stays solved', asked && f[0] === 'win' && f[1] === true, `asked ${asked} · flags ${JSON.stringify(f)}`);
    await ctx.close();
  } catch (e) { ok('bell puzzle esc', false, e.message.split('\n')[0]); }

  // 4. scripted tutorial battle offers no Flee
  try {
    const { ctx, page } = await open({ area: 'caldmere', x: 2380, flags: { met_hal: true }, party: ['orrin', 'hal'], chars: {}, aff: {} });
    await page.evaluate(() => __t.setAuto(false));
    await talkTo(page, 2440);
    for (let i = 0; i < 300; i++) { const s = await st(page); if (s.mode === 'battle') break; if (s.choices) await page.evaluate(() => __t.choose(0)); else await page.evaluate(() => __t.advance()); await sleep(50); }
    const fl = page.locator('.bt-cmd .bt-cbtn', { hasText: /^Flee/ });
    await fl.first().waitFor({ timeout: 20000 });
    const dis = await fl.first().evaluate(b => b.classList.contains('dis') || b.disabled);
    ok('tutorial battle: Flee is not offered', dis, `flee disabled ${dis}`);
    await ctx.close();
  } catch (e) { ok('tutorial flee', false, e.message.split('\n')[0]); }

  // 5. Auto does not advance behind the pause panel
  try {
    const { ctx, page } = await open(cald(), { fast: false });
    await talkTo(page, 520);
    await until(page, () => !!__t.state().dialogue, null, 10000, 'dialogue');
    await page.locator('.dlg-tools button', { hasText: 'Auto' }).click();
    await page.locator('.dlg-tools .pause-btn').click(); await sleep(400);
    const a = (await st(page)).dialogue?.text;
    await sleep(6000);
    const b = (await st(page)).dialogue?.text;
    await page.keyboard.press('Escape'); await sleep(7000);
    const c = (await st(page)).dialogue?.text || (await st(page)).choices?.length;
    ok('Auto waits while paused and resumes after', a === b && c !== a, `same while paused ${a === b} · moved after ${c !== a}`);
    await ctx.close();
  } catch (e) { ok('pause vs auto', false, e.message.split('\n')[0]); }

  // 6. Cooper Ness gives his honey-cake once
  try {
    const { ctx, page } = await open(cald());
    for (let k = 0; k < 2; k++) {
      await talkTo(page, 1080);
      for (let i = 0; i < 100; i++) { const s = await st(page); if (s.mode === 'road' && !s.road.busy) break; if (s.choices) await page.evaluate(() => __t.choose(0)); else await page.evaluate(() => __t.advance()); await sleep(40); }
      await page.evaluate(() => __t.walkTo(900)); await sleep(700);
    }
    const cakes = await page.evaluate(() => __t.G.inv.honeycake || 0);
    ok('Cooper Ness gives one honey-cake, however often you talk', cakes === 1, `honeycakes ${cakes}`);
    await ctx.close();
  } catch (e) { ok('ness cake', false, e.message.split('\n')[0]); }

  // 7. checkpoints: the command autosaves; a checkpointed bell scene skips puzzle and boss
  try {
    const { ctx, page } = await open({ area: 'fens_shrine', chapter: 1, x: 1960, flags: { met_hal: true, met_jas: true, 'trig:fens_arrive': true, cp_bell2: true }, party: ['orrin', 'hal', 'jas'], chars: {}, aff: {}, cleared: { fens_3: true } });
    const saved = await page.evaluate(async () => {
      const { SCRIPTS } = await import('/js/data/script/index.js'); const { runScene } = await import('/js/core/script.js');
      SCRIPTS.__cp = [{ checkpoint: 'cp_test' }];
      await runScene('__cp', { noAutosave: true });
      return JSON.parse(localStorage.getItem('sbn.save.v1.auto')).G.flags.cp_test === true;
    });
    await talkTo(page, 2040);
    let sawPuzzle = false, sawBattle = false;
    for (let i = 0; i < 400; i++) { const s = await st(page); if (s.mode === 'puzzle') sawPuzzle = true; if (s.mode === 'battle') sawBattle = true; if (s.area === 'lanthorn_road') break; if (s.choices) await page.evaluate(() => __t.choose(0)); else await page.evaluate(() => __t.advance()); await sleep(30); }
    const area = (await st(page)).area;
    ok('checkpoint: autosaves, and a reload replays only the post-boss lines', saved && !sawPuzzle && !sawBattle && area === 'lanthorn_road', `saved ${saved} · puzzle ${sawPuzzle} · battle ${sawBattle} · ended in ${area}`);
    await ctx.close();
  } catch (e) { ok('checkpoint', false, e.message.split('\n')[0]); }

  // 8. New Game over the only (auto)save warns and offers to keep it
  try {
    const { ctx, page } = await open(null, { extra: { 'sbn.save.v1.auto': mkSave(cald()), 'sbn.meta.v1': JSON.stringify({ v: 1, routes: [], cgs: [], tracks: [], names: [], endings: 0, lines: '' }) } });
    await page.waitForTimeout(450);
    await page.getByRole('button', { name: 'New Game' }).click(); await sleep(500);
    const txt = await page.locator('.newgame-box').textContent();
    await sleep(400);
    await page.locator('.newgame-box .keep-begin').click(); await sleep(800);
    const kept = await page.evaluate(() => !!localStorage.getItem('sbn.save.v1.1'));
    ok('New Game over the only save warns and can keep it in Slot 1', /only save/.test(txt) && kept, `warned ${/only save/.test(txt)} · slot 1 kept ${kept}`);
    await ctx.close();
  } catch (e) { ok('new game only save', false, e.message.split('\n')[0]); }
}

async function toastPlacement(browser, base, vp) {
  const ctx = await browser.newContext(vp.touch ? { viewport: { width: vp.w, height: vp.h }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: vp.w, height: vp.h } });
  const page = await ctx.newPage();
  const name = `toasts never cover scene UI @${vp.w}x${vp.h}`;
  try {
    await page.goto(base + '?fast=1');
    await until(page, () => window.__t && __t.state().mode === 'title', null, 30000, 'title');
    const r = await page.evaluate(async () => {
      document.querySelectorAll('.title-layer').forEach(l => l.remove());
      const { SCRIPTS } = await import('/js/data/script/index.js'); const { runScene } = await import('/js/core/script.js'); const { toast } = await import('/js/ui/dom.js');
      SCRIPTS.__toast = [{ bg: 'camp' }, { say: 'hal', t: 'A line long enough to fill most of the dialogue box, so that any toast placed low would surely sit on top of it somewhere.' }, { nar: 'Lead-in line before the choice.' }, { choice: [{ t: 'Sit with Hal at the edge of the light, where the long first option text runs on.' }, { t: 'Second option.' }] }];
      runScene('__toast', { noAutosave: true });
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      const box = sel => { const e = document.querySelector(sel); if (!e) return null; const b = e.getBoundingClientRect(); return b.width ? b : null; };
      const hit = (a, b) => a && b && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
      const check = (sels) => { const t = box('.toast.in'); if (!t) return 'no toast'; const bad = sels.filter(s => hit(t, box(s))); return bad.length ? 'overlaps ' + bad.join(',') : 'ok'; };
      await sleep(400);
      toast('Received: Bell-Rope Braid · Tonic ×2 · 80 coin', 5000); await sleep(500);
      const a = check(['.dlg-layer.open .dlg', '.dlg-name', '.dlg-tools']);
      __t.advance(); await sleep(200); __t.advance(); await sleep(500);
      toast('Found: Tonic · 80 coin', 5000); await sleep(500);
      const b = check(['.choices', '.choice-lead', '.dlg-tools']);
      return { a, b };
    });
    ok(name, r.a === 'ok' && r.b === 'ok', JSON.stringify(r));
  } catch (e) { ok(name, false, e.message.split('\n')[0]); }
  await ctx.close();
}

// camp ring: with 3, 4 or 5 round the fire, no two seated figures overlap by more than a quarter of the narrower
async function ringSpacing(browser, base, vp) {
  const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h } });
  const page = await ctx.newPage();
  const name = `camp ring keeps figures apart (3/4/5) @${vp.w}x${vp.h}`;
  try {
    await page.goto(base + '?fast=1');
    await until(page, () => window.__t && __t.state().mode === 'title', null, 30000, 'title');
    const r = await page.evaluate(async () => {
      document.querySelectorAll('.title-layer').forEach(l => l.remove());
      const st = await import('/js/core/state.js'); const { SCRIPTS } = await import('/js/data/script/index.js');
      const { runScene } = await import('/js/core/script.js'); const { stageLayout } = await import('/js/scene/stage.js'); const { A } = await import('/js/core/deps.js');
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      const span = o => {   // the figure's drawn horizontal extent
        const cv = document.createElement('canvas'); cv.width = 800; cv.height = 400; const c = cv.getContext('2d');
        A.drawFigure(c, o.look, 400, 380, o.s, { pose: o.pose, t: 0, facing: o.facing, lean: 0 });
        const d = c.getImageData(0, 0, 800, 400).data; let x0 = 800, x1 = 0;
        for (let x = 0; x < 800; x++) for (let y = 0; y < 400; y += 2) if (d[(y * 800 + x) * 4 + 3] > 40) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); break; }
        return [o.x + x0 - 400, o.x + x1 - 400];
      };
      const out = [];
      for (const size of [3, 4, 5]) {
        st.newGame(); const men = ['hal', 'jas', 'ilyas', 'lucan'].slice(0, size - 1); men.forEach(m => st.join(m));
        __t.G.party = ['orrin', ...men];
        SCRIPTS.__ring = [{ bg: 'camp' }, { say: 'hal', t: 'The fire is good tonight.' }];
        runScene('__ring', { noAutosave: true }); await sleep(500);
        const L = stageLayout.map(o => ({ ...o })); const b = L.map(span);
        let worst = 0;
        for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) {
          const ov = Math.min(b[i][1], b[j][1]) - Math.max(b[i][0], b[j][0]);
          worst = Math.max(worst, ov / Math.min(b[i][1] - b[i][0], b[j][1] - b[j][0]));
        }
        const inside = b.every(s => s[0] >= 0 && s[1] <= (L[0] ? L[0].w : 0));
        out.push({ size, n: L.length, worst: Math.round(worst * 100), inside });
        __t.advance(); await sleep(300);
      }
      return out;
    });
    ok(name, r.every(x => x.n === x.size && x.worst <= 25 && x.inside), JSON.stringify(r));
  } catch (e) { ok(name, false, e.message.split('\n')[0]); }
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
  reviewChecks(browser, base),
  toastPlacement(browser, base, { w: 1280, h: 720 }),
  toastPlacement(browser, base, { w: 390, h: 844, touch: true }),
  ringSpacing(browser, base, { w: 1280, h: 720 }),
  ringSpacing(browser, base, { w: 390, h: 844 }),
]);
await browser.close(); srv.close();
const failed = results.filter(r => !r.pass);
console.log(failed.length ? `ui: ${failed.length} FAILED` : `ui: all ${results.length} passed`);
process.exit(failed.length ? 1 : 0);
