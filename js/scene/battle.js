// Battle hand-off. Loads js/battle/view.js dynamically; if it is missing or fails to load, a
// tiny built-in placeholder auto-wins so the game stays playable.
import { G, settings, snapshot, restore, maxStats } from '../core/state.js';
import { S, Jump } from '../core/game.js';
import { A, D, audio, loadData } from '../core/deps.js';
import { view, canvas, ctx, ui, FAST, TS, resetTransform } from '../core/view.js';
import { el, layer, button, sleep, toast, guardLayer, navHandler } from '../ui/dom.js';
import { pushHandler } from '../core/input.js';
import { openSaveMenu } from '../ui/menu.js';
import { autoSpend, nextNodes } from '../data/carillon.js';

const chimesAffordable = () => (G.party || []).some(id => G.chars[id] && nextNodes(G, id).some(n => n && n.cost <= (G.chars[id].chimes || 0)));

// Before a boss: unspent Chimes that could buy something? Offer to let the bells choose (primary) or go as you are.
function preBossChimes() {
  return new Promise(resolve => {
    const lay = layer('gameover modal chime-prebattle', 70);
    const box = el('div', 'panel gameover-box');
    box.innerHTML = '<div class="go-title">Unrung bells</div><p class="go-sub">You have Chimes to spend on the Carillon before this fight. Let the bells choose for you?</p>';
    const row = el('div', 'go-row');
    const done = v => { pop(); lay.remove(); resolve(v); };
    row.append(
      button('Let the bells choose', 'primary', () => { const n = autoSpend(G); if (n) toast(`The bells chose ${n} node${n === 1 ? '' : 's'} for the company.`, 2200, 'gold'); done(true); }),
      button('Go as we are', '', () => done(false)),
    );
    box.append(row); lay.append(box);
    const ready = guardLayer(lay), nav = navHandler(box, ready);
    const pop = pushHandler(a => nav(a) || 'block');
    requestAnimationFrame(() => row.querySelector('button')?.focus({ preventScroll: true }));
  });
}

let viewMod = null, viewTried = false;
async function getView() {
  if (viewMod) return viewMod;
  try { const m = await import('../battle/view.js'); if (m && typeof m.runBattle === 'function') viewMod = m; }
  catch (e) { if (!viewTried) console.warn('[battle] view.js unavailable — using placeholder battles.', e && e.message); }
  viewTried = true;
  return viewMod;
}
export function battleModule() { return viewMod; }

function encLooks(encId) {
  const E = D.ENCOUNTERS && D.ENCOUNTERS[encId];
  const list = (E && (E.enemies || E.foes)) || [];
  return list.map(x => typeof x === 'string' ? x : (x.id || x.look)).map(id => (D.ENEMIES && D.ENEMIES[id] && D.ENEMIES[id].look) || id).filter(Boolean);
}

async function placeholderBattle(encId) {
  const looks = encLooks(encId);
  if (!looks.length) looks.push('hollow');
  const lay = layer('ph-battle', 15);
  lay.innerHTML = `<div class="ph-card panel"><div class="sc">A skirmish</div><p>The road clears. <span class="muted">(${encId})</span></p></div>`;
  const prevDraw = S.draw;
  let t = 0;
  S.draw = (c, w, h, tt, dt) => {
    t += dt;
    try { A.drawBackdrop(c, G.area && G.area.includes('fens') ? 'fens' : 'camp', 0, w, h, tt); } catch (e) { c.fillStyle = '#111'; c.fillRect(0, 0, w, h); }
    const gy = A.GROUND_Y(h);
    looks.forEach((lk, i) => { try { A.drawEnemy(c, lk, w * 0.68 + i * 90, gy, 0.8, { pose: t > 0.6 ? 'down' : 'idle', t: tt, facing: -1 }); } catch (e) { /* */ } });
    G.party.slice(0, 3).forEach((p, i) => { try { A.drawFigure(c, p, w * 0.28 - i * 70, gy, 0.8, { pose: t > 0.6 ? 'victory' : 'idle', t: tt, facing: 1 }); } catch (e) { /* */ } });
  };
  audio.sfx('slash');
  await sleep(FAST ? 400 : 1100);
  try { if (D.grantXp) D.grantXp(G, 20); } catch (e) { /* */ }
  G.coin = (G.coin || 0) + 10;
  lay.remove(); S.draw = prevDraw;
  return 'win';
}

function gameOverMenu(encId, failed = false, losses = 0) {
  return new Promise(resolve => {
    S.gameover = !failed;
    S.battleError = failed;
    const lay = layer('gameover modal', 70);
    const box = el('div', 'panel gameover-box');
    box.innerHTML = failed
      ? '<div class="go-title">The bell-rope slipped</div><p class="go-sub">Something went wrong in that fight — nothing was lost. Try it again?</p>'
      : '<div class="go-title">The Hush closes in</div><p class="go-sub">Every road has its bad nights. Try again?</p>';
    const row = el('div', 'go-row');
    const done = v => { pop(); lay.remove(); S.gameover = false; S.battleError = false; resolve(v); };
    if (!failed && losses >= 2) box.querySelector('.go-sub').textContent = 'This one is hard. The bells can lend you their favour for the next try — more strength, lighter blows. No cost, no mark against you.';
    row.append(
      ...(!failed && chimesAffordable() ? [button('Let the bells choose, then retry', 'primary', () => done('spend'))] : []),
      ...(!failed && losses >= 2 ? [button('Retry with the bells\' favour', chimesAffordable() ? '' : 'primary', () => done('favour'))] : []),
      button('Retry the battle', !failed && (losses >= 2 || chimesAffordable()) ? '' : 'primary', () => done('retry')),
      button('Load a save', '', async () => { const slot = await openSaveMenu('load', { pickOnly: true }); if (slot) done({ load: slot }); }),
      button('Return to title', '', () => done('title')),
    );
    box.append(row); lay.append(box);
    const ready = guardLayer(lay), nav = navHandler(box, ready);
    const pop = pushHandler(a => nav(a) || 'block');
    requestAnimationFrame(() => row.querySelector('button')?.focus({ preventScroll: true }));
  });
}

export async function runBattle(encId, opts = {}) {
  await loadData();
  let snap = snapshot();
  const prev = { mode: S.mode, draw: S.draw };
  let losses = 0, favour = false, attempt = 0;
  if ((opts.boss || /^boss_/.test(encId)) && !FAST && chimesAffordable()) { await preBossChimes(); snap = snapshot(); }
  for (;;) {
    S.mode = 'battle';
    S.battleSummary = { enc: encId, active: true, result: null };
    document.body.classList.add('in-battle');
    audio.hush(0);
    let result;
    const mod = await getView();
    if (mod) {
      S.draw = null; // battle owns the canvas
      resetTransform();
      const bl = layer('battle-root', 12);
      try {
        result = await mod.runBattle(encId, {
          G, settings, view, canvas, ctx, ui, layer: bl, audio, art: A, data: D, fast: FAST || !!S.battleFast, timeScale: TS,
          boss: !!opts.boss || /^boss_/.test(encId), canLose: !!opts.lose, favour, attempt: attempt++,
        });
      } catch (e) {
        console.error('[battle] runBattle threw', e && e.stack ? e.stack : e);
        S.battleErrorDetail = String((e && e.stack) || e); window.__lastBattleError = S.battleErrorDetail;
        result = 'error';
      }
      bl.remove();
      // make sure nothing of the battle survives (stray roots, focus, transforms)
      ui.querySelectorAll('.bt-root, .bt-results, .bt-banner, .bt-cutin, .toast').forEach(n => n.remove());
      resetTransform();
    } else {
      result = await placeholderBattle(encId);
    }
    document.body.classList.remove('in-battle');
    S.battleSummary = { enc: encId, active: false, result };
    S.draw = prev.draw; S.mode = prev.mode;
    // nobody stays down after a fight
    for (const id of Object.keys(G.chars)) { const c = G.chars[id]; if (!(c.hp > 0)) c.hp = 1; }
    if (result === 'error') {
      toast('That battle hit a snag. Nothing was lost.', 3000);
      const r = await gameOverMenu(encId, true);
      restore(snap);
      if (r === 'retry') continue;
      if (r === 'title') throw new Jump({ title: true });
      if (r && r.load) throw new Jump({ load: r.load });
    }
    if (result === 'lose' && !opts.lose) {
      losses++;
      const r = await gameOverMenu(encId, false, losses);
      if (r === 'favour') { favour = true; try { audio.sfx('favour'); } catch (e) { /* no audio */ } restore(snap); continue; }
      if (r === 'retry') { restore(snap); try { if (S.retryHook) S.retryHook(G, encId); } catch (e) { /* review-tool hook */ } continue; }
      if (r === 'title') throw new Jump({ title: true });
      if (r && r.load) throw new Jump({ load: r.load });
    }
    if (result === 'win') G.flags['won_' + encId] = true;
    return result || 'win';
  }
}
export { maxStats };
