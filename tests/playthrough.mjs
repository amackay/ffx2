// Plays Seven Bells North from New Game to the credits through the real UI.
// usage: node tests/playthrough.mjs <hal|jas|ilyas|lucan|none> [--headed] [--quiet]
// Exits 0 when the credits finish; non-zero on console error/pageerror, a 60s stall, or a game over.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const route = process.argv[2] || 'none';
const HEADED = process.argv.includes('--headed');
const QUIET = process.argv.includes('--quiet');
const MEN = ['hal', 'jas', 'ilyas', 'lucan'];
if (![...MEN, 'none'].includes(route)) { console.error('route must be one of hal jas ilyas lucan none'); process.exit(2); }

async function loadPlaywright() {
  try { return await import('/opt/node-tools/node_modules/playwright/index.mjs'); } catch (e) { /* */ }
  const require = createRequire(import.meta.url);
  return require('playwright');
}

// ---------- static server ----------
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.wav': 'audio/wav' };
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

// Optional modules the game imports defensively; a 404 for these is expected while content is in progress.
const OPTIONAL = /\/js\/(data\/script\/[a-z0-9_]+\.js|battle\/view\.js|data\/[a-z]+\.js|art\/[a-z]+\.js|audio\/audio\.js)$/;

function score(o) {
  let s = 0;
  const aff = o.aff || {};
  if (route === 'none') {
    if (o.route && o.route !== 'none') s -= 1000;
    if (o.route === 'none') s += 1000;
    s += Object.values(aff).reduce((a, b) => a + b, 0) * 0.1;
  } else {
    if (o.route === route) s += 1000;
    else if (o.route) s -= 1000;
    s += (aff[route] || 0) * 10;
    for (const m of MEN) if (m !== route) s -= (aff[m] || 0) * 0.5;
  }
  return s;
}

const log = (...a) => { if (!QUIET) console.log(`[${route}]`, ...a); };

async function main() {
  const { chromium } = await loadPlaywright();
  const srv = await serve();
  const port = srv.address().port;
  const browser = await chromium.launch({ headless: !HEADED });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('console', m => {
    if (m.type() !== 'error') return;
    const url = (m.location() && m.location().url) || '';
    if (/Failed to load resource/.test(m.text()) && OPTIONAL.test(url)) return;
    errors.push(`console.error: ${m.text()} ${url}`);
  });
  page.on('pageerror', e => errors.push(`pageerror: ${e.message}\n${e.stack || ''}`));

  const t0 = Date.now();
  let fail = null, ok = false;
  const stats = { choices: 0, lines: 0, battles: 0, areas: new Set(), puzzles: 0, scenes: new Set() };
  try {
    await page.goto(`http://127.0.0.1:${port}/?fast=1`);
    await page.waitForFunction(() => window.__t && window.__t.state().mode === 'title', null, { timeout: 30000 });
    await page.evaluate(() => { window.__t.setAuto(true); window.__t.setSpeed(3); });
    await page.click('text=New Game');
    let lastSig = '', lastChange = Date.now(), lastMode = '';
    const visited = new Set();
    const exitTries = {};
    let battleEnterAt = 0, lastNudge = 0;
    for (;;) {
      if (errors.length) { fail = errors.join('\n'); break; }
      const s = await page.evaluate(() => window.__t.state());
      if (s.ended) { ok = true; break; }
      if (s.gameover) { fail = `game over in ${s.battle && s.battle.enc} (area ${s.area})`; break; }
      const sig = JSON.stringify([s.mode, s.scene, s.dialogue && s.dialogue.text, s.choices && s.choices.length, s.road && s.road.x, s.road && s.road.busy, s.area, s.battle, s.puzzle]);
      if (sig !== lastSig) { lastSig = sig; lastChange = Date.now(); }
      else if (Date.now() - lastChange > 60000) { fail = `stalled 60s in state ${JSON.stringify(s).slice(0, 600)}`; break; }
      if (s.mode !== lastMode) { if (s.mode === 'battle') { stats.battles++; battleEnterAt = Date.now(); } lastMode = s.mode; }
      if (s.scene && !stats.scenes.has(s.scene)) { stats.scenes.add(s.scene); if (process.env.DEBUG) log('scene', s.scene); }

      if (s.mode === 'title') {
        if (stats.lines > 0) { fail = 'returned to title without reaching credits'; break; }
        await page.waitForTimeout(100);
        continue;
      }
      if (s.mode === 'scene' || ((s.mode === 'road') && (s.choices || s.canAdvance) && s.road && s.road.busy)) {
        if (s.choices && s.choices.length) {
          const best = s.choices.map(o => ({ o, sc: score(o) })).sort((a, b) => b.sc - a.sc || a.o.i - b.o.i)[0].o;
          stats.choices++;
          if (best.route) log(`route choice: "${best.t}" (${best.route})`);
          await page.evaluate(i => window.__t.choose(i), best.i);
        } else if (s.canAdvance) {
          stats.lines++;
          await page.evaluate(() => window.__t.advance());
        }
        await page.waitForTimeout(15);
        continue;
      }
      if (s.mode === 'road' && s.road && !s.road.busy) {
        const r = s.road;
        if (!stats.areas.has(r.area)) { stats.areas.add(r.area); log(`area ${r.area} (aff ${JSON.stringify(s.aff)})`); }
        const todo = r.objects.filter(o => o.x >= r.x - 100 && (
          (o.type === 'npc' && !visited.has(r.area + o.i)) ||
          (o.type === 'chest' && !o.done) ||
          (o.type === 'camp' && !o.done) ||
          o.type === 'exit')).sort((a, b) => a.x - b.x);
        const tgt = todo[0];
        if (!tgt) { await page.evaluate(x => window.__t.walkTo(x), r.length); await page.waitForTimeout(40); continue; }
        if (r.near && r.near.i === tgt.i) {
          if (tgt.type === 'exit') {
            const k = r.area + tgt.i; exitTries[k] = (exitTries[k] || 0) + 1;
            if (exitTries[k] > 4) { fail = `exit in ${r.area} did not lead anywhere`; break; }
          }
          visited.add(r.area + tgt.i);
          if (process.env.DEBUG) log('interact', tgt.type, tgt.x, 'at', r.x);
          await page.evaluate(i => window.__t.interact(i), tgt.i);
          await page.waitForTimeout(60);
        } else {
          await page.evaluate(x => window.__t.walkTo(x), tgt.x);
          await page.waitForTimeout(40);
        }
        continue;
      }
      if (s.mode === 'puzzle' && s.puzzle) {
        if (s.puzzle.phase === 'input') {
          const n = s.puzzle.phrase[s.puzzle.input];
          await page.keyboard.press(String(n + 1));
          if (s.puzzle.input === 0) stats.puzzles++;
        }
        await page.waitForTimeout(30);
        continue;
      }
      if (s.mode === 'menu') { await page.keyboard.press('Escape'); await page.waitForTimeout(80); continue; }
      if (s.mode === 'battle') {
        // auto-battle plays itself; nudge result screens that wait for a confirm
        if (Date.now() - lastChange > 4000 && Date.now() - lastNudge > 2000) { lastNudge = Date.now(); await page.keyboard.press('Enter'); }
        await page.waitForTimeout(100);
        continue;
      }
      await page.waitForTimeout(50);
    }
    if (ok && errors.length) { ok = false; fail = errors.join('\n'); }
    const fin = await page.evaluate(() => ({ route: window.__t.G.route, aff: window.__t.G.aff, ch: window.__t.G.chapter, party: window.__t.G.party, lv: window.__t.G.chars.orrin && window.__t.G.chars.orrin.lv }));
    const secs = ((Date.now() - t0) / 1000).toFixed(1);
    const line = `route=${route} ${ok ? 'PASS' : 'FAIL'} in ${secs}s · chapter ${fin.ch} · G.route=${fin.route} · aff ${JSON.stringify(fin.aff)} · lv ${fin.lv} · ${stats.battles} battles · ${stats.choices} choices · ${stats.lines} lines · ${stats.puzzles} puzzles · areas ${[...stats.areas].join('>')}`;
    console.log(line);
    if (!ok) console.log(`[${route}] FAILURE: ${fail}`);
  } catch (e) {
    console.log(`route=${route} FAIL: ${e.message}`);
    if (errors.length) console.log(errors.join('\n'));
    ok = false;
  } finally {
    await browser.close();
    srv.close();
  }
  process.exit(ok ? 0 : 1);
}
main();
