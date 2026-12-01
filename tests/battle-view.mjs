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
// Text guard: no "undefined"/"NaN"/"null"/"[object" anywhere in the battle UI (text, titles, aria-labels),
// for every encounter × layout with every exposure state and every status forced on; plus tip cards, foe bar,
// queue hover text and the victory panel.
const BAD = /undefined|NaN|\bnull\b|\[object/;
async function scan(page, where) {
  return page.evaluate(({ src, where }) => {
    const re = new RegExp(src); const hits = [];
    const root = document.querySelector('#ui'); if (!root) return hits;
    const walk = el => {
      for (const a of ['title', 'aria-label', 'alt']) { const v = el.getAttribute && el.getAttribute(a); if (v && re.test(v)) hits.push(`${where} [${a}] ${v.slice(0, 120)}`); }
      for (const n of el.childNodes) { if (n.nodeType === 3) { if (re.test(n.textContent)) hits.push(`${where} text "${n.textContent.trim().slice(0, 120)}"`); } else if (n.nodeType === 1) walk(n); }
    };
    walk(root); return hits;
  }, { src: BAD.source, where });
}
const LAYOUTS = [{ width: 1280, height: 720 }, { width: 390, height: 844 }, { width: 844, height: 390 }];
for (const vp of LAYOUTS) for (const id of Object.keys(ENCOUNTERS)) {
  const label = `text ${id} ${vp.width}x${vp.height}`;
  const page = await browser.newPage({ viewport: vp });
  const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push('console.error: ' + m.text()); });
  try {
    await page.goto(`${base}?enc=${id}&noctl&route=hal&res=60`);
    await page.waitForFunction(() => window.__battle && window.__battle.battle && document.querySelector('.bt-cbtn'), null, { timeout: 20000 });
    const states = await page.evaluate(() => Object.keys(window.__battle.battle.EXPOSE).map(k => window.__battle.battle.EXPOSE[k]));
    const statuses = ['hushed', 'slow', 'haste', 'rust', 'ward', 'regen', 'taunt', 'guard', 'cover', 'unnamed', 'windup', 'stagger', ...states];
    for (const st of statuses) {
      await page.evaluate(st => {
        const b = window.__battle.battle;
        for (const u of b.units) { u.st[st] = 2; if (st === 'windup' && u.side === 'foe') { u.mem.windNext = 'b_greattoll'; u.mem.windName = 'Great Toll'; } }
        window.dispatchEvent(new Event('resize'));
      }, st);
      await page.waitForTimeout(60);
      errs.push(...await scan(page, `${st}:`));
    }
    // tip cards: each foe's plate / chip, and a tag badge if present
    for (const sel of ['.bt-plate', '.bt-fchip']) {
      const n = await page.locator(sel).count();
      for (let i = 0; i < n; i++) { const el = page.locator(sel).nth(i); if (await el.isVisible()) { await el.click({ force: true }).catch(() => {}); await page.waitForTimeout(80); errs.push(...await scan(page, `tip ${sel}#${i}:`)); } }
    }
    // menus: Skills, Item, Swap, Resonance (duet) — each list's descriptions
    for (const m of ['Skills', 'Item', 'Swap', 'Resonance']) {
      const b = page.locator('.bt-cbtn', { hasText: m }).first();
      if (await b.count() && !(await b.getAttribute('class')).includes('dis')) {
        await b.click({ force: true }).catch(() => {}); await page.waitForTimeout(150);
        const items = page.locator('.bt-clist .bt-cbtn'); const k = await items.count();
        for (let i = 0; i < k; i++) { await items.nth(i).hover({ force: true }).catch(() => {}); errs.push(...await scan(page, `${m}#${i}:`)); }
        await page.keyboard.press('Escape'); await page.waitForTimeout(120);
      }
    }
  } catch (e) { errs.push('did not finish: ' + e.message.split('\n')[0]); }
  const uniq = [...new Set(errs)];
  if (uniq.length) { fails++; console.log(`FAIL ${label}\n  ${uniq.slice(0, 6).join('\n  ')}`); }
  await page.close();
}
// default targets + focus reset (keyboard, with a resting mouse over the last button pressed)
{
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }); const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  await page.goto(`${base}?enc=fens_1&noctl&party=orrin,hal,jas`);
  const cur = () => page.evaluate(() => { const b = window.__battle && window.__battle.battle; const c = b && b.current(); return c && c.side === 'hero' && document.querySelector('.bt-cbtn') ? c.id : null; });
  try {
    await page.waitForFunction(() => window.__battle && window.__battle.battle && document.querySelector('.bt-cbtn'), null, { timeout: 20000 });
    await page.evaluate(() => { const b = window.__battle.battle; const j = b.byId('jas'); j.hp = Math.round(j.mhp * 0.5); });
    // press Guard with the mouse and leave it resting there; the next man's menu must start on Attack
    let checkedFocus = false, checkedHeal = false;
    for (let i = 0; i < 40 && !(checkedFocus && checkedHeal); i++) {
      await page.waitForTimeout(250); const id = await cur(); if (!id) continue;
      if (checkedFocus || i === 0) {
        if (id === 'orrin' && !checkedHeal) {
          await page.keyboard.press('ArrowRight'); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
          const k = await page.locator('.bt-clist .bt-cbtn').allTextContents(); const idx = k.findIndex(t => /Mending Hum/.test(t));
          await page.locator('.bt-clist .bt-cbtn').nth(idx).click(); await page.mouse.move(5, 5); await page.waitForTimeout(300);
          const f = await page.evaluate(() => document.querySelector('.bt-cbtn.focus')?.textContent || '');
          if (!/Jas/.test(f)) errs.push(`heal default target was "${f}", wanted the wounded Jas`);
          checkedHeal = true; await page.keyboard.press('Enter'); continue;
        }
      }
      const g = page.locator('.bt-cbtn', { hasText: 'Guard' }).first(); const box = await g.boundingBox();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await page.mouse.down(); await page.mouse.up();
      for (let w = 0; w < 30; w++) { await page.waitForTimeout(200); const nid = await cur(); if (nid) break; }
      const f = await page.evaluate(() => document.querySelector('.bt-cbtn.focus')?.textContent || '');
      if (!checkedFocus) { if (!/^Attack/.test(f.trim())) errs.push(`next hero's menu started on "${f}", wanted Attack`); checkedFocus = true; }
    }
    if (!checkedHeal) errs.push('never reached Orrin to test the heal default');
  } catch (e) { errs.push('did not finish: ' + e.message.split('\n')[0]); }
  if (errs.length) { fails++; console.log(`FAIL defaults\n  ${errs.join('\n  ')}`); }
  await page.close();
}
// "Swap in X (free)" only when X is actually in reserve and standing
for (const [party, wantSwap] of [['lucan,orrin,hal,jas,ilyas', false], ['orrin,hal,jas,ilyas,lucan', true]]) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }); const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  await page.goto(`${base}?enc=stair_echo&noctl&party=${party}`);
  try {
    await page.waitForFunction(() => window.__battle && window.__battle.battle && document.querySelector('.bt-cbtn'), null, { timeout: 20000 });
    const seen = [];
    for (let i = 0; i < 6; i++) { await page.waitForTimeout(300); const t = await page.evaluate(() => document.querySelector('.bt-hintbar')?.textContent || ''); if (t) seen.push(t); const x = page.locator('.bt-hintbar .bt-x'); if (await x.count() && await x.isVisible()) await x.click(); }
    const said = seen.some(t => /Swap in Lucan/.test(t));
    if (said !== wantSwap) errs.push(`party ${party}: hints ${JSON.stringify(seen)} — expected swap-in-Lucan ${wantSwap}`);
  } catch (e) { errs.push('did not finish: ' + e.message.split('\n')[0]); }
  if (errs.length) { fails++; console.log(`FAIL swap-hint\n  ${errs.join('\n  ')}`); }
  await page.close();
}
// victory panel (non-fast so it stays up a moment)
for (const vp of LAYOUTS) {
  const page = await browser.newPage({ viewport: vp }); const errs = [];
  page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  await page.goto(`${base}?enc=tut_1&auto&speed=3&noctl`);
  try { await page.waitForSelector('.bt-results', { timeout: 30000 }); await page.waitForTimeout(300); errs.push(...await scan(page, 'victory:')); }
  catch (e) { errs.push('no victory panel: ' + e.message.split('\n')[0]); }
  if (errs.length) { fails++; console.log(`FAIL victory ${vp.width}x${vp.height}\n  ${errs.slice(0, 6).join('\n  ')}`); }
  await page.close();
}
await browser.close(); srv.close();
console.log(fails ? `battle view: ${fails} FAILED` : 'battle view: all passed');
process.exit(fails ? 1 : 0);
