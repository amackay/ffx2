// Title screen. Resolves with {newGame:true} | {load:slot}.
import { S } from '../core/game.js';
import { A, audio } from '../core/deps.js';
import { hasSave, latestSlot, readSlot, fmtTime } from '../core/state.js';
import { el, html, button, layer, fadeInstant, fade, bellIcon, escapeHtml, guardLayer, navHandler } from './dom.js';
import { pushHandler, onFirstGesture } from '../core/input.js';
import { openSaveMenu, settingsPanel, CHAPTERS, confirmBox } from './menu.js';
import { FAST, TOUCH } from '../core/view.js';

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
    const bells = Array.from({ length: 7 }, (_, i) => `<span style="--i:${i}">${bellIcon(true)}</span>`).join('');
    const logo = html('div', 'logo', `<div class="logo-bells">${bells}</div><h1 class="logo-t">Seven Bells <span>North</span></h1><div class="logo-sub">one road · five men · seven bells</div>`);
    const menu = el('div', 'title-menu');
    const latest = latestSlot();
    const items = [];
    const go = v => { audio.sfx('confirm'); cleanup(); resolve(v); };
    const newGame = button('New Game', 'tbtn' + (latest ? '' : ' primary'), () => {
      if (!latest) return go({ newGame: true });
      confirmBox('Begin a new pilgrimage? Your saves are kept, but the autosave will be overwritten as you play.', 'Begin anew', () => go({ newGame: true }));
    });
    if (latest) {
      const m = readSlot(latest).meta;
      items.push(button(`Continue<small>${escapeHtml(m.areaName || m.area)} · ${CHAPTERS[m.chapter] || ''} · ${fmtTime(m.playMs || 0)}</small>`, 'tbtn primary', () => go({ load: latest })));
      items.push(newGame);
      items.push(button('Load', 'tbtn', async () => { const s = await openSaveMenu('load'); if (s) go({ load: s }); }));
    } else items.push(newGame);
    items.push(button('Settings', 'tbtn', () => openSettings()));
    items.forEach((b, i) => { b.style.animationDelay = (300 + i * 90) + 'ms'; menu.append(b); });
    const foot = html('div', 'title-foot', TOUCH ? 'Tap to begin · the bell button opens the menu on the road' : 'Click or press Enter · Esc opens the menu on the road');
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
  });
}
