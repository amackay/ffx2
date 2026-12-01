// Review screenshots: plays a route with the playthrough driver and captures key moments at normal
// rendering (no ?fast — walking and road battles are sped up through test hooks instead), then stitches
// labelled contact sheets.
// usage: node tests/shots.mjs <hal|jas|ilyas|lucan|none> <outdir> [--phone] [--headed]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { installDriver } from './playthrough.mjs';

const ROOT = process.env.SBN_ROOT ? path.resolve(process.env.SBN_ROOT) : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [route = 'jas', outArg] = process.argv.slice(2).filter(a => !a.startsWith('--'));
const PHONE = process.argv.includes('--phone');
const HEADED = process.argv.includes('--headed');
const OUT = path.resolve(outArg || `shots-${route}${PHONE ? '-phone' : ''}`);
fs.mkdirSync(OUT, { recursive: true });
for (const f of fs.readdirSync(OUT)) if (/\.png$/.test(f)) fs.unlinkSync(path.join(OUT, f));

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json' };
function serve(root) {
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const f = path.join(root, p);
    if (!f.startsWith(root)) { res.writeHead(403); return res.end(); }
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

// Moments, checked in order of the story; each is captured once. Runs in the page.
function installMoments(route) {
  const T = window.__t, D = window.__drv;
  const lines = {}; let lastText = '', creditsAt = 0;
  const bat = () => T.battle() || {};
  const M = [
    ['prologue_ossian', s => s.scene === 'prologue_open' && s.dialogue && s.dialogue.who === 'ossian' && !s.dialogue.typing],
    ['first_choice', s => !!(s.choices && s.choices.length)],
    ['caldmere_road', s => s.mode === 'road' && s.area === 'caldmere' && s.road && !s.road.busy && s.road.x > 300],
    ['tut1_command', s => s.mode === 'battle' && bat().enc === 'tut_1' && !!document.querySelector('.bt-cmd .bt-cbtn:not(.dis)')],
    ['tut1_results', s => !!document.querySelector('.bt-results')],
    ['fens_arrive_jas', s => s.scene === 'fens_arrive' && s.dialogue && s.dialogue.who === 'jas' && !s.dialogue.typing],
    ['fens_road_3men', s => s.mode === 'road' && s.area === 'fens_road' && s.party.length >= 3 && !s.road.busy && s.road.x > 900],
    ['MENUS', s => s.mode === 'road' && s.area === 'fens_road' && !s.road.busy && s.road.x > 900],
    ['camp1_picker', s => s.scene === 'camp1' && !!(s.choices && s.choices.length)],
    ['camp1_twohander', s => s.scene === 'camp1' && s.inner && s.inner !== 'camp1' && (lines[s.inner] || 0) >= 4 && s.dialogue && !s.dialogue.typing],
    ['bell2_puzzle', s => s.mode === 'puzzle' && s.puzzle && s.puzzle.id === 'bell2' && s.puzzle.phase === 'input'],
    ['boss_fenwarden', s => s.mode === 'battle' && bat().enc === 'boss_fenwarden' && (bat().turn || 0) >= 4],
    ['lanthorn_road', s => s.mode === 'road' && s.area === 'lanthorn_road' && !s.road.busy && s.road.x > 900],
    ['lan_bell_line', s => s.scene === 'lan_bell' && s.dialogue && !s.dialogue.typing && (lines.lan_bell || 0) >= 3],
    ['boss_index', s => s.mode === 'battle' && bat().enc === 'boss_index' && (bat().turn || 0) >= 4],
    ['stair_road', s => s.mode === 'road' && s.area === 'stair_road' && !s.road.busy && s.road.x > 900],
    ['camp3', s => s.scene === 'camp3' && s.inner && s.inner !== 'camp3' && (lines[s.inner] || 0) >= 4 && s.dialogue && !s.dialogue.typing],
    ['boss_choirkite', s => s.mode === 'battle' && bat().enc === 'boss_choirkite' && (bat().turn || 0) >= 4],
    ['hushed_road', s => s.mode === 'road' && s.area === 'hushed_road' && !s.road.busy && s.road.x > 900],
    ['hush_edric', s => s.scene === 'hush_edric' && s.dialogue && !s.dialogue.typing && (s.bg === 'farmhouse' || (lines.hush_edric || 0) >= 8)],
    ['camp4_card', s => s.scene === 'camp4' && !!document.querySelector('.card-layer.in')],
    ['camp4_choice', s => s.scene === 'camp4' && !!(s.choices && s.choices.some(o => o.route))],
    ['morning_' + route + '_cg', s => s.inner === 'morning_' + route && document.body.classList.contains('cg-on') && s.dialogue && !s.dialogue.typing],
    ['night_' + route, s => s.inner === 'night_' + route && (lines[s.inner] || 0) >= 6 && s.dialogue && !s.dialogue.typing],
    ['hush_bell', s => s.scene === 'hush_bell' && s.dialogue && !s.dialogue.typing && (lines.hush_bell || 0) >= 3],
    ['mouth_road', s => s.mode === 'road' && s.area === 'mouth_road' && !s.road.busy && s.road.x > 900],
    ['eve_' + route, s => (s.inner === 'eve_' + route || (s.scene === 'camp5' && s.inner && s.inner !== 'camp5')) && (lines[s.inner] || 0) >= 6 && s.dialogue && !s.dialogue.typing],
    ['eve_cg', s => s.inner && s.inner.startsWith('eve_') && document.body.classList.contains('cg-on') && s.dialogue && !s.dialogue.typing],
    ['mouth_gate', s => s.scene === 'mouth_gate' && s.dialogue && !s.dialogue.typing && (lines.mouth_gate || 0) >= 3],
    ['boss_ossian', s => s.mode === 'battle' && bat().enc === 'boss_ossian' && (bat().turn || 0) >= 4],
    ['ringer_on_stage', s => s.scene === 'last_bell' && s.dialogue && /speaks in his voice/.test(s.dialogue.text || '')],
    ['boss_firstringer', s => s.mode === 'battle' && bat().enc === 'boss_firstringer' && (bat().turn || 0) >= 4],
    ['anchor_' + route, s => s.inner && s.inner.startsWith('anchor_') && (lines[s.inner] || 0) >= 4 && s.dialogue && !s.dialogue.typing],
    ['bell_open_cg', s => s.scene === 'last_bell' && document.body.classList.contains('cg-on') && s.dialogue && /one note, held/.test(s.dialogue.text || '')],
    ['names_roll', s => s.inner === 'names_roll' && (lines.names_roll || 0) >= 3 && s.dialogue && !s.dialogue.typing],
    ['company_dawn', s => s.dialogue && /Everyone is looking at you/.test(s.dialogue.text || '')],
    ['epi_first_line', s => s.inner && s.inner.startsWith('epi_') && (lines[s.inner] || 0) >= 1 && s.dialogue && !s.dialogue.typing],
    ['epi_a', s => s.inner && s.inner.startsWith('epi_') && (lines[s.inner] || 0) >= 4 && s.dialogue && !s.dialogue.typing],
    ['epi_b', s => s.inner && s.inner.startsWith('epi_') && (lines[s.inner] || 0) >= 10 && s.dialogue && !s.dialogue.typing],
    ['ending_card', s => !!document.querySelector('.card-layer.hold') && /ending/.test(document.querySelector('.card-layer').textContent)],
    ['credits', s => s.mode === 'credits' && creditsAt && performance.now() - creditsAt > 7000],
    ['final_card', s => !!document.querySelector('.final-card')],
  ];
  const taken = new Set();
  Promise.all([import('/js/data/chars.js'), import('/js/data/carillon.js')]).then(([chars, car]) => { D.mods = { chars, car }; });
  D.pre = (s) => {
    // per-scene line counters (innermost called scene)
    const text = s.dialogue && s.dialogue.text;
    if (text && text !== lastText) { lastText = text; const k = s.inner || s.scene; lines[k] = (lines[k] || 0) + 1; }
    if (s.mode === 'credits' && !creditsAt) creditsAt = performance.now();
    // the pre-boss chimes prompt (normal-speed bell scenes): let the bells choose
    const cpb = document.querySelector('.chime-prebattle .btn.primary'); if (cpb) { cpb.click(); return { status: 'running' }; }
    if (taken.has('final_card') && document.querySelector('.final-card') && T.S.advanceFn) T.S.advanceFn();
    if (s.mode === 'road' && D.retries) { D.retries = 0; T.S.retryHook = null; }
    // bell scenes (bosses) play at normal speed so they can be photographed; road foes stay fast
    // Road battles run in the battle module's fast mode; the tutorial and the bell bosses at normal speed
    // so they can be photographed mid-fight.
    if (s.mode === 'scene' || s.mode === 'road') T.setBattleFast(!(s.area === 'caldmere' || (s.mode === 'scene' && /_bell$|^mouth_gate$/.test(s.scene || ''))));
    // the tutorial is fought by hand until its command menu has been photographed
    if (!taken.has('tut1_command') && s.area === 'caldmere' && s.mode !== 'battle' && T.settings.auto) T.setAuto(false);
    if (s.mode === 'battle' && !T.settings.auto && (taken.has('tut1_command') || bat().enc !== 'tut_1')) { const ab = document.querySelector('.bt-auto'); if (ab) ab.click(); else T.setAuto(true); }   // the battle's Auto button toggles and resumes
    // a lost fight is retried through the real game-over menu (we are here to look, not to test balance)
    if (s.gameover) {
      D.retries = (D.retries || 0) + 1;
      if (D.retries === 1) console.warn('[shots] lost ' + bat().enc + ': ' + JSON.stringify(Object.fromEntries(T.G.party.map(id => { const c = T.G.chars[id]; return [id, { lv: c.lv, hp: c.hp, mp: c.mp, ch: c.chimes, nodes: (c.nodes || []).length, w: c.weapon }]; }))) + ' inv ' + JSON.stringify(T.G.inv));
      if (D.retries > 5) return { status: 'fail', msg: 'lost the same fight 5 times: ' + bat().enc };
      const b = [...document.querySelectorAll('.gameover button')].find(x => /Retry/.test(x.textContent));
      if (b) {
        b.click();
        // from the second loss on, give the party some xp so the camera can keep rolling (review tool only)
        if (D.retries >= 2) T.S.retryHook = (G) => { D.mods.chars.grantXp(G, 600); D.mods.car.autoSpend(G); };
        D.assisted = (D.assisted || []).concat(bat().enc);
      }
      return { status: 'running' };
    }
    for (const [label, cond] of M) {
      if (taken.has(label)) continue;
      let hit = false; try { hit = cond(s); } catch (e) { /* */ }
      if (hit) {
        taken.add(label);
        if (s.mode === 'road' && s.road) T.walkTo(s.road.x);   // stand still for the photo
        return { status: 'shot', msg: label };
      }
    }
    return null;
  };
  D.missing = () => M.map(m => m[0]).filter(l => !taken.has(l));
}

async function sheets(browser, files, cols) {
  const page = await browser.newPage({ viewport: { width: 1800, height: 1000 }, deviceScaleFactor: 1 });
  const tileW = Math.floor((1800 - 24 - (cols - 1) * 12) / cols);
  const rows = PHONE ? 2 : 4;
  const per = cols * rows;
  const out = [];
  for (let i = 0, n = 1; i < files.length; i += per, n++) {
    const chunk = files.slice(i, i + per);
    const tiles = chunk.map(f => `<figure><img src="data:image/png;base64,${fs.readFileSync(path.join(OUT, f)).toString('base64')}"><figcaption>${f.replace(/\.png$/, '')}</figcaption></figure>`).join('');
    await page.setContent(`<!doctype html><style>body{margin:0;background:#15161c;font:15px/1.2 system-ui,sans-serif;color:#ddd}
      .g{display:grid;grid-template-columns:repeat(${cols},${tileW}px);gap:12px;padding:12px}
      figure{margin:0}img{width:${tileW}px;display:block;border:1px solid #333}figcaption{padding:4px 2px}</style>
      <div class="g">${tiles}</div>`);
    await page.waitForFunction(() => [...document.images].every(i => i.complete));
    const file = path.join(OUT, `sheet_${n}.png`);
    await page.locator('.g').screenshot({ path: file });
    out.push(file);
  }
  await page.close();
  return out;
}

async function main() {
  const pw = await loadPlaywright();
  const { chromium, devices } = pw;
  const srv = await serve(ROOT);
  const base = `http://127.0.0.1:${srv.address().port}/`;
  const browser = await chromium.launch({ headless: !HEADED });
  const ctxOpts = PHONE ? { ...devices['iPhone 13'] } : { viewport: { width: 1280, height: 720 } };
  delete ctxOpts.defaultBrowserType;
  const ctx = await browser.newContext(ctxOpts);
  await ctx.addInitScript(() => { try { localStorage.setItem('sbn.settings.v1', JSON.stringify({ textSpeed: 1, battleSpeed: 3, auto: true, music: 0, sfx: 0 })); } catch (e) { /* */ } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); if (m.type() === 'warning' && m.text().startsWith('[shots]')) console.log(m.text()); });
  let n = 0;
  const shot = async label => {
    n++;
    const f = `${String(n).padStart(2, '0')}_${label}.png`;
    await page.screenshot({ path: path.join(OUT, f) });
    console.log('  ' + f);
  };
  const t0 = Date.now();
  await page.goto(base);
  await page.waitForFunction(() => window.__t && __t.state().mode === 'title', null, { timeout: 30000 });
  await page.waitForTimeout(2200);
  await shot('title');
  for (let i = 0; i < 20 && await page.evaluate(() => __t.state().mode) === 'title'; i++) { const box = page.locator('.newgame-box .btn.primary'); if (await box.count()) await box.click().catch(() => {}); else await page.getByRole('button', { name: 'New Game' }).click().catch(() => {}); await page.waitForTimeout(400); }
  await page.evaluate(installDriver, route);
  await page.evaluate(installMoments, route);
  await page.evaluate(() => { __t.setTravel(4); __t.setSpeed(3); });
  for (;;) {
    const res = await page.evaluate(ms => window.__drv.run(ms), 2500);
    if (res.status === 'shot') {
      const label = res.msg;
      if (label === 'MENUS') {
        await page.keyboard.press('Escape'); await page.waitForTimeout(800);
        for (const tab of ['Party', 'Carillon', 'Items', 'Bonds', 'Save']) {
          await page.locator('.menu-nav .nav-btn', { hasText: tab }).click().catch(() => {});
          await page.waitForTimeout(600); await shot('menu_' + tab.toLowerCase());
        }
        for (let i = 0; i < 6 && await page.evaluate(() => __t.state().mode) === 'menu'; i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(400); }
        continue;
      }
      await page.waitForTimeout(label.includes('card') ? 1500 : label.startsWith('boss') ? 300 : 600);
      await shot(label);
      if (label === 'tut1_command') await page.locator('.bt-auto').click().catch(() => page.evaluate(() => __t.setAuto(true)));
      continue;
    }
    if (res.status === 'ended' || res.status === 'fail') { if (res.status === 'fail') console.log('driver stopped: ' + res.msg); break; }
    if (Date.now() - t0 > 60 * 60000) { console.log('timeout'); break; }
  }
  // keepsakes from the title after the credits: the grid, then one unlocked illustration in the viewer
  try {
    await page.waitForFunction(() => __t.state().mode === 'title', null, { timeout: 30000 });
    await page.waitForTimeout(1200);
    await page.getByRole('button', { name: 'Keepsakes' }).click();
    await page.locator('.keep-box').waitFor({ timeout: 5000 }); await page.waitForTimeout(700);
    await shot('keepsakes_grid');
    await page.locator('.cg-tile:not(.locked)').first().click(); await page.waitForTimeout(1000);
    await shot('keepsakes_viewer');
    await page.keyboard.press('Escape'); await page.waitForTimeout(300); await page.keyboard.press('Escape');
  } catch (e) { console.log('keepsakes shots: ' + e.message.split('\n')[0]); }
  const missing = await page.evaluate(() => window.__drv.missing ? window.__drv.missing() : []).catch(() => []);
  if (missing.length) console.log('not captured: ' + missing.join(', '));
  const assisted = await page.evaluate(() => window.__drv.assisted || []).catch(() => []);
  if (assisted.length) console.log('lost and retried (xp assist from the 2nd loss): ' + assisted.join(', '));
  if (errors.length) console.log('page errors:\n  ' + [...new Set(errors)].slice(0, 10).join('\n  '));
  const files = fs.readdirSync(OUT).filter(f => /^\d\d_.*\.png$/.test(f)).sort();
  const made = await sheets(browser, files, PHONE ? 5 : 3);
  console.log(`${files.length} shots, sheets:\n  ${made.join('\n  ')}\n(${((Date.now() - t0) / 60000).toFixed(1)} min)`);
  await browser.close(); srv.close();
}
main().catch(e => { console.error(e); process.exit(1); });
