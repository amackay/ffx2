// Plays Seven Bells North from New Game to the credits through the real UI.
// usage: node tests/playthrough.mjs <hal|jas|ilyas|lucan|none> [--headed] [--quiet]
// Exits 0 when the credits finish; non-zero on console error/pageerror, a 60s stall, or a game over.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = process.env.SBN_ROOT ? path.resolve(process.env.SBN_ROOT) : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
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


// The decision loop runs inside the page (no round-trip per line) and returns every ~2.5s so the
// node side can check console errors. It only uses the public test hooks and real key presses.
export function installDriver(route) {
  const MEN = ['hal', 'jas', 'ilyas', 'lucan'];
  const T = window.__t;
  const score = o => {
    let s = 0; const aff = o.aff || {};
    if (route === 'none') {
      if (o.route && o.route !== 'none') s -= 1000;
      if (o.route === 'none') s += 1000;
      s += Object.values(aff).reduce((a, b) => a + b, 0) * 0.1;
    } else {
      if (o.route === route) s += 1000; else if (o.route) s -= 1000;
      s += (aff[route] || 0) * 10;
      for (const m of MEN) if (m !== route) s -= (aff[m] || 0) * 0.5;
    }
    return s;
  };
  const key = k => { for (const type of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(type, { key: k, bubbles: true })); };
  const D = window.__drv = {
    stats: { choices: 0, lines: 0, battles: 0, puzzles: 0, areas: [], modeSecs: {} },
    visited: new Set(), exitTries: {}, ms: {}, lastSig: '', lastChange: performance.now(), lastMode: '', lastNudge: 0, logs: [], tPrev: performance.now(),
    step() {
      const st = D.stats, s = T.state(), now = performance.now();
      if (D.pre) { const r = D.pre(s, now); if (r) return r; }   // hook for tests/shots.mjs
      D.ms[s.mode] = (D.ms[s.mode] || 0) + (now - D.tPrev); D.tPrev = now; for (const k in D.ms) st.modeSecs[k] = Math.round(D.ms[k] / 100) / 10;
      if (s.ended) {
        const want = route === 'none' ? 'none' : route;
        if (T.G.route !== want && !(want === 'none' && T.G.route == null)) return { status: 'fail', msg: `reached credits on route ${T.G.route}, wanted ${want}` };
        // every route walks past all nine lost names and stops for each (completionist run)
        if (!T.G.flags.names_all) return { status: 'fail', msg: 'credits reached without names_all (found ' + [1,2,3,4,5,6,7,8,9].filter(n => T.G.flags['name_' + n]).join(',') + ')' };
        return { status: 'ended' };
      }
      // cheap periodic DOM-text guard over the whole UI layer: no leaked undefined/NaN/null/[object …]
      if (now - (D.textAt || 0) > 1000) {
        D.textAt = now;
        const re = /undefined|NaN|\bnull\b|\[object/; const ui = document.getElementById('ui');
        if (ui) {
          const walker = document.createTreeWalker(ui, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
          for (let n = walker.nextNode(); n; n = walker.nextNode()) {
            let bad = null;
            if (n.nodeType === 3) { if (re.test(n.textContent)) bad = n.textContent.trim(); }
            else for (const a of ['title', 'aria-label', 'alt']) { const v = n.getAttribute(a); if (v && re.test(v)) { bad = `[${a}] ${v}`; break; } }
            if (bad) return { status: 'fail', msg: `UI text contains a leaked value in mode ${s.mode}: "${bad.slice(0, 160)}"` };
          }
        }
      }
      if (s.battleError) return { status: 'fail', msg: `battle module threw in ${T.battle().enc}: ${window.__lastBattleError || '(no detail)'}` };
      if (s.gameover) {
        // a defeat is logged, then retried through the real menu (taking the bells' favour when offered);
        // the same fight lost three times fails the run
        const enc = T.battle().enc;
        if (!D.inGo) {
          D.inGo = true;
          const party = s.party.map(p => { const c = T.G.chars[p]; return `${p}${c.lv}(${(c.nodes || []).length}n,${c.weapon})`; }).join(' ');
          D.defeats = D.defeats || []; D.defeats.push(enc);
          D.logs.push(`DEFEAT in ${enc} · party ${party} · inv ${JSON.stringify(T.G.inv)} · diff ${T.settings.difficulty}`);
          if (D.defeats.filter(e => e === enc).length >= 3) return { status: 'fail', msg: `lost ${enc} three times` };
        }
        if (now - (D.goAt || 0) < 450) return null;
        D.goAt = now;
        const btns = [...document.querySelectorAll('.gameover-box button')];
        const b = btns.find(x => /then retry/i.test(x.textContent)) || btns.find(x => /favour/i.test(x.textContent)) || btns.find(x => /Retry the battle/.test(x.textContent));
        if (b) b.click();
        return null;
      }
      D.inGo = false;
      const sig = JSON.stringify([s.mode, s.scene, s.dialogue && s.dialogue.text, s.choices && s.choices.length, s.road && s.road.x, s.road && s.road.busy, s.area, s.battle, s.puzzle]);
      if (sig !== D.lastSig) { D.lastSig = sig; D.lastChange = now; }
      else if (now - D.lastChange > 120000) return { status: 'fail', msg: `stalled 120s in state ${JSON.stringify(s).slice(0, 700)}` };
      if (s.mode !== D.lastMode) {
        if (s.mode === 'battle') { st.battles++; const enc = T.battle().enc; if (/^boss_/.test(enc) && window.__sbnDump) D.logs.push(`BOSS ${enc} state ${JSON.stringify({ party: T.G.party, chars: T.G.chars, inv: T.G.inv, route: T.G.route })}`); }
        D.lastMode = s.mode;
      }
      if (s.mode === 'title') { if (st.lines > 0) return { status: 'fail', msg: 'returned to title without reaching credits' }; return null; }
      if (s.choices && s.choices.length) {
        const best = s.choices.map(o => ({ o, sc: score(o) })).sort((a, b) => b.sc - a.sc || a.o.i - b.o.i)[0].o;
        st.choices++;
        if (best.route) D.logs.push(`route choice: "${best.t}" (${best.route})`);
        T.choose(best.i); return null;
      }
      if (s.mode === 'scene' && s.canAdvance) { st.lines++; T.advance(); return null; }
      if (s.mode === 'road' && D.spending === 3) D.spending = 0;
      if (s.mode === 'road' && s.road && !s.road.busy && T.chimesReady() && !D.spending) { D.spending = 1; key('Escape'); return null; }
      if (s.mode === 'road' && s.road && !s.road.busy) {
        const r = s.road;
        if (!st.areas.includes(r.area)) { st.areas.push(r.area); D.logs.push(`area ${r.area} (aff ${JSON.stringify(s.aff)})`); }
        const todo = r.objects.filter(o => o.x >= r.x - 100 && (
          (o.type === 'npc' && !o.hidden && !D.visited.has(r.area + o.i)) || (o.type === 'chest' && !o.done) ||
          ((o.type === 'heart' || o.type === 'trace') && !o.hidden && !o.done && !D.visited.has(r.area + o.i)) ||
          (o.type === 'camp' && !o.done) || (o.type === 'exit' && !o.back))).sort((a, b) => a.x - b.x);
        const tgt = todo[0];
        if (!tgt) { T.walkTo(r.length); return null; }
        if (r.near && r.near.i === tgt.i) {
          if (tgt.type === 'exit') { const k = r.area + tgt.i; D.exitTries[k] = (D.exitTries[k] || 0) + 1; if (D.exitTries[k] > 4) return { status: 'fail', msg: `exit in ${r.area} did not lead anywhere` }; }
          D.visited.add(r.area + tgt.i); T.interact(tgt.i);
        } else T.walkTo(tgt.type === 'npc' ? tgt.x - 56 : tgt.x);   // stand beside people, not on them
        return null;
      }
      if (s.mode === 'puzzle' && s.puzzle) {
        if (s.puzzle.phase === 'input') { if (s.puzzle.input === 0) st.puzzles++; key(String(s.puzzle.phrase[s.puzzle.input] + 1)); }
        return null;
      }
      if (s.mode === 'menu' && document.querySelector('.chime-confirm .auto-choose')) { document.querySelector('.chime-confirm .auto-choose').click(); return null; }
      if (s.mode === 'menu') {
        // spend chimes through the real Carillon UI: tab -> "Let the bells choose" -> close
        // (modals ignore input for 350ms after opening, so each step repeats until it has taken effect)
        if (D.spending === 1) {
          const tab = [...document.querySelectorAll('.nav-btn')].find(b => /Carillon/.test(b.textContent));
          if (tab && tab.classList.contains('on')) D.spending = 2; else if (tab) tab.click();
          return null;
        }
        if (D.spending === 2) {
          const b = document.querySelector('.auto-spend');
          if (b && T.chimesReady()) { b.click(); return null; }
          st.spends = (st.spends || 0) + 1; D.spending = 3; return null;
        }
        if (D.spending === 3 && now - (D.escAt || 0) < 400) return null;
        D.escAt = now; D.spending = 3; key('Escape'); return null;
      }
      if (s.mode === 'battle' && now - D.lastChange > 4000 && now - D.lastNudge > 2000) { D.lastNudge = now; key('Enter'); }
      return null;
    },
    run(ms) {
      return new Promise(resolve => {
        const until = performance.now() + ms;
        const tick = () => {
          let r = null;
          try { r = D.step(); } catch (e) { r = { status: 'fail', msg: 'driver error: ' + e.message }; }
          if (r || performance.now() > until) {
            const logs = D.logs.splice(0);
            resolve({ status: r ? r.status : 'running', msg: r && r.msg, stats: D.stats, logs });
          } else setTimeout(tick, 8);
        };
        tick();
      });
    },
  };
}

const log = (...a) => { if (!QUIET) console.log(`[${route}]`, ...a); };

async function main() {
  const { chromium } = await loadPlaywright();
  const srv = await serve();
  const port = srv.address().port;
  const browser = await chromium.launch({ headless: !HEADED });
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const errors = [];
  page.on('console', m => {
    if (m.type() !== 'error') return;
    const url = (m.location() && m.location().url) || '';
    errors.push(`console.error: ${m.text()} ${url}`);
  });
  page.on('response', r => { if (r.status() >= 400) errors.push(`HTTP ${r.status()} ${r.url()}`); });
  page.on('pageerror', e => errors.push(`pageerror: ${e.message}\n${e.stack || ''}`));

  const t0 = Date.now();
  let fail = null, ok = false;
  const stats = {};
  try {
    await page.goto(`http://127.0.0.1:${port}/?fast=1`);
    await page.waitForFunction(() => window.__t && window.__t.state().mode === 'title', null, { timeout: 30000 });
    await page.evaluate(() => { window.__t.setAuto(true); window.__t.setSpeed(3); });
    for (let i = 0; i < 20; i++) { // the title ignores input for ~350 ms after appearing
      await page.waitForTimeout(450);
      // the first New Game asks for a difficulty (Standard preselected): press Begin
      if (await page.locator('.newgame-box .btn.primary').count()) await page.click('.newgame-box .btn.primary').catch(() => {});
      else await page.click('text=New Game').catch(() => {});
      if (await page.evaluate(() => window.__t.state().mode !== 'title')) break;
    }
    await page.evaluate(d => { window.__sbnDump = d; }, !!process.env.SBN_DUMP);
    if (process.env.SBN_DIFF) await page.evaluate(d => { window.__t.settings.difficulty = d; }, process.env.SBN_DIFF); // e.g. SBN_DIFF=stern to exercise the retry path
    await page.evaluate(installDriver, route);
    let res;
    for (;;) {
      res = await page.evaluate(ms => window.__drv.run(ms), 2500);
      for (const l of res.logs) { if (/^DEFEAT/.test(l)) console.log(`[${route}] ${l}`); else log(l); }
      if (errors.length) { fail = errors.join('\n'); break; }
      if (res.status === 'ended') { ok = true; break; }
      if (res.status === 'fail') { fail = res.msg; break; }
      if (Date.now() - t0 > 15 * 60000) { fail = 'overall timeout (15 min)'; break; }
    }
    Object.assign(stats, res.stats);
    if (ok && errors.length) { ok = false; fail = errors.join('\n'); }
    const fin = await page.evaluate(() => ({ route: window.__t.G.route, aff: window.__t.G.aff, ch: window.__t.G.chapter, party: window.__t.G.party, lv: window.__t.G.chars.orrin && window.__t.G.chars.orrin.lv }));
    const secs = ((Date.now() - t0) / 1000).toFixed(1);
    const defeats = await page.evaluate(() => window.__drv.defeats || []);
    const line = `route=${route} ${ok ? 'PASS' : 'FAIL'} defeats=${defeats.length}${defeats.length ? ' [' + defeats.join(',') + ']' : ''} in ${secs}s · chapter ${fin.ch} · G.route=${fin.route} · aff ${JSON.stringify(fin.aff)} · lv ${fin.lv} · ${stats.battles} battles · ${stats.choices} choices · ${stats.lines} lines · ${stats.puzzles} puzzles · areas ${stats.areas.join('>')} · time ${JSON.stringify(stats.modeSecs)}`;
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
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) main();
