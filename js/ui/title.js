// Title screen. Resolves with {newGame:true} | {load:slot}.
import { S } from '../core/game.js';
import { A, audio } from '../core/deps.js';
import { hasSave, latestSlot, readSlot, fmtTime, storageOK } from '../core/state.js';
import { el, html, button, layer, fadeInstant, fade, bellIcon, escapeHtml, guardLayer, navHandler, toast } from './dom.js';
import { pushHandler, onFirstGesture } from '../core/input.js';
import { openSaveMenu, settingsPanel, CHAPTERS, confirmBox, DIFFS } from './menu.js';
import { FAST, TOUCH } from '../core/view.js';
import { meta, hasAnything } from '../core/meta.js';
import { settings, saveSettings } from '../core/state.js';
import { openKeepsakes, ENDINGS } from './keepsakes.js';

// New Game confirmation: warns about the autosave, and after a first ending offers to skip read text.
function newGameBox(hasSave, offerSkip, onGo, askDiff = false) {
  const lay = layer('sub-modal modal', 85);
  const box = el('div', 'panel pick-box confirm newgame-box');
  // only the autosave exists: starting over really does lose the journey, so say so and offer a slot
  const onlyAuto = hasSave && !['1', '2', '3'].some(k => readSlot(k));
  const parts = [html('p', onlyAuto ? 'warn' : '', onlyAuto ? 'This will overwrite your only save. Your current journey will be lost. Save it to a slot first?' : hasSave ? 'Begin a new pilgrimage? Your saves are kept, but the autosave will be overwritten as you play.' : askDiff && !offerSkip ? 'How hard should the road be? You can change this any time in Settings.' : 'Walk the road again?')];
  if (askDiff) {
    // first New Game only: a compact difficulty pick (Standard preselected)
    const g = el('div', 'seg diff-seg');
    const d = el('small', 'set-desc diff-desc');
    const paint = () => { g.querySelectorAll('.seg-b').forEach(b => b.classList.toggle('on', b.dataset.v === settings.difficulty)); d.textContent = (DIFFS.find(x => x[0] === settings.difficulty) || [])[2] || ''; };
    for (const [v, t] of DIFFS) { const b = button(t, 'seg-b', () => { settings.difficulty = v; saveSettings(); paint(); }); b.dataset.v = v; g.append(b); }
    paint();
    parts.push(el('div', 'diff-pick', [g, d]));
  }
  if (offerSkip) {
    const t = button('', 'toggle-row' + (settings.skipRead ? ' on' : ''), () => { settings.skipRead = !settings.skipRead; saveSettings(); t.classList.toggle('on', settings.skipRead); });
    t.innerHTML = '<span class="tick"></span><span>Skip what I\'ve already read<small>new lines and every choice still stop</small></span>';
    parts.push(t);
  }
  const begin = (keep) => {
    try { localStorage.setItem('sbn.diffAsked', '1'); } catch (e) { /* */ }
    if (keep) { try { localStorage.setItem('sbn.save.v1.1', localStorage.getItem('sbn.save.v1.auto')); } catch (e) { /* */ } }
    close(); onGo();
  };
  const row = onlyAuto
    ? [button('Save to Slot 1 and begin', 'primary keep-begin', () => begin(true)), button('Begin anew anyway', 'danger', () => begin(false)), button('Cancel', 'ghost', () => close())]
    : [button(askDiff && !hasSave && !offerSkip ? 'Begin' : 'Begin anew', 'primary', () => begin(false)), button('Cancel', 'ghost', () => close())];
  parts.push(el('div', 'go-row', row));
  box.append(...parts);
  lay.append(box);
  const ready = guardLayer(lay), nav = navHandler(box, ready);
  const pop = pushHandler(a => { if (a === 'cancel' || a === 'menu') { close(); return true; } return nav(a) || 'block'; });
  requestAnimationFrame(() => box.querySelector('.btn.primary')?.focus({ preventScroll: true }));
  function close() { pop(); lay.remove(); }
}

let storageWarned = false;
export function runTitle() {
  return new Promise(resolve => {
    S.mode = 'title'; S.bg = 'title';
    S.update = null;
    S.draw = (c, w, h, t) => {
      try { A.drawBackdrop(c, 'title', Math.sin(t * 0.05) * 40 + 40, w, h, t); }
      catch (e) { c.fillStyle = '#0d1020'; c.fillRect(0, 0, w, h); }
      const g = c.createRadialGradient(w / 2, h * 0.42, 10, w / 2, h * 0.42, Math.max(w, h) * 0.75);
      g.addColorStop(0, 'rgba(10,12,30,0.05)'); g.addColorStop(1, 'rgba(6,7,18,0.6)');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
    };
    onFirstGesture(() => audio.music('title'));
    const lay = layer('title-layer', 30);
    const splash = document.getElementById('splash');
    if (splash) { splash.classList.add('gone'); setTimeout(() => splash.remove(), 700); }
    const bells = Array.from({ length: 7 }, (_, i) => `<span style="--i:${i}">${bellIcon(true)}</span>`).join('');
    const done5 = ENDINGS.map(e => meta.routes.includes(e[0]));
    const pips = done5.some(Boolean) ? `<div class="end-pips" title="${done5.filter(Boolean).length} of 5 endings">${done5.map((d, i) => `<i class="${d ? 'on' : ''}" title="${d ? ENDINGS[i][1] : '?'}"></i>`).join('')}</div>` : '';
    const logo = html('div', 'logo', `<div class="logo-bells">${bells}</div><h1 class="logo-t">Seven Bells <span>North</span></h1><div class="logo-sub">one road · five men · seven bells</div>${pips}`);
    const menu = el('div', 'title-menu');
    const latest = latestSlot();
    const items = [];
    const go = v => { audio.sfx('confirm'); cleanup(); resolve(v); };
    const newGame = button('New Game', 'tbtn' + (latest ? '' : ' primary'), () => {
      let asked = false; try { asked = !!localStorage.getItem('sbn.diffAsked'); } catch (e) { /* */ }
      if (!latest && !meta.routes.length && asked) return go({ newGame: true });
      newGameBox(!!latest, meta.routes.length > 0, () => go({ newGame: true }), !asked);
    });
    if (latest) {
      const m = readSlot(latest).meta;
      items.push(button(`Continue<small>${[escapeHtml(m.areaName || m.area), CHAPTERS[m.chapter] || '', fmtTime(m.playMs)].filter(Boolean).join(' · ')}</small>`, 'tbtn primary', () => go({ load: latest })));
      items.push(newGame);
      items.push(button('Load', 'tbtn', async () => { const s = await openSaveMenu('load'); if (s) go({ load: s }); }));
    } else items.push(newGame);
    if (hasAnything()) items.push(button('Keepsakes', 'tbtn keepsakes-btn', () => openKeepsakes()));
    items.push(button('Settings', 'tbtn', () => openSettings()));
    items.forEach((b, i) => { b.style.animationDelay = (300 + i * 90) + 'ms'; menu.append(b); });
    const foot = html('div', 'title-foot', TOUCH ? 'Tap to begin · the bell button opens the menu on the road' : 'Click or press Enter · Esc opens the menu on the road');
    lay.classList.toggle('many', items.length >= 4);
    lay.append(logo, menu, foot);
    const ready = guardLayer(lay);
    let sel = 0;
    const setSel = i => { sel = (i + items.length) % items.length; items.forEach((b, j) => b.classList.toggle('sel', j === sel)); };
    setSel(sel);
    items.forEach((b, i) => b.addEventListener('pointerenter', () => setSel(i)));
    const pop = pushHandler(a => {
      if (a === 'up' || a === 'left') { setSel(sel - 1); audio.sfx('cursor'); return true; }
      if (a === 'down' || a === 'right') { setSel(sel + 1); audio.sfx('cursor'); return true; }
      if (a === 'confirm') { if (ready()) items[sel].click(); return true; }
      return 'block';
    });
    function cleanup() { pop(); lay.classList.add('out'); setTimeout(() => lay.remove(), 400); }
    function openSettings() {
      const l2 = layer('menu-layer modal sub-modal', 60);
      const box = el('div', 'panel save-box');
      const close = () => { p2(); l2.remove(); };
      box.append(el('div', 'pane-head', [html('h2', 'sc', 'Settings'), button('Close', 'tool close', close)]), settingsPanel());
      l2.append(box);
      const r2 = guardLayer(l2), nav2 = navHandler(box, r2);
      l2.addEventListener('click', e => { if (e.target === l2) close(); });
      const p2 = pushHandler(a => { if (a === 'cancel' || a === 'menu') { close(); return true; } return nav2(a) || 'block'; });
    }
    fadeInstant(true); fade('in', FAST ? 50 : 900);
    if (!storageOK && !storageWarned) { storageWarned = true; setTimeout(() => toast('This browser isn\'t letting the game save (private browsing or blocked site data). You can play — but progress won\'t be kept when the page closes.', 7000), FAST ? 0 : 1200); }
  });
}
