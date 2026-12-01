// Keepsakes: the gallery reached from the title once anything is unlocked —
// Illustrations (CGs seen), Music (a jukebox of tracks heard), Endings (+ lost names).
import { meta } from '../core/meta.js';
import { A, audio } from '../core/deps.js';
import { view } from '../core/view.js';
import { el, html, button, layer, portraitCanvas, escapeHtml, guardLayer, navHandler, scrollCue } from './dom.js';
import { pushHandler } from '../core/input.js';

export const TRACK_TITLES = {
  title: 'Seven Bells North', caldmere: 'The Foundry Town', road_fens: 'Reed-Lamps', lanthorn: "Lamplighters' Round",
  stair: 'The Stair of Saints', hushed: 'Where Sound Goes', mouth: 'The Mouth of the World', camp: 'Kettle On',
  love: 'Say My Name', morning: 'Grey Dawn', battle: 'Hold the Line', boss: 'Bronze and Rust', final: 'The First Ringer', final2: 'Rung Open',
  shrine: 'The Bell Waits', theme_hal: 'What Strikes at Him', theme_jas: 'Ink in the Ledger', theme_ilyas: 'Marginalia',
  theme_lucan: 'First Voice', victory: 'Still Standing', sorrow: 'The Empty Chair', ending: 'Every Name Comes Home',
};
export const ENDINGS = [
  ['hal', 'Hal', 'He picked a direction. It was you.'],
  ['jas', 'Jas', 'Written in the ledger, in ink.'],
  ['ilyas', 'Ilyas', 'Right about everything, except needing no one.'],
  ['lucan', 'Lucan', 'Never chosen. So he chose.'],
  ['none', 'Companions', 'Five men, one road, all of them remembered.'],
];
const pretty = id => id.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
const CG_TITLES = {
  kiss_hal: 'Nobody Sent Him', kiss_jas: 'In Ink', kiss_ilyas: 'The Margin', kiss_lucan: 'Chosen',
  eve_hal: 'The Eve, with Hal', eve_jas: 'The Eve, with Jas', eve_ilyas: 'The Eve, with Ilyas', eve_lucan: 'The Eve, with Lucan',
  vigil: 'Vigil', bell_open: 'Rung Open', chair: 'The Empty Chair',
  epi_hal: 'After, with Hal', epi_jas: 'After, with Jas', epi_ilyas: 'After, with Ilyas', epi_lucan: 'After, with Lucan', epi_none: 'After, All of Us',
  hands_lanthorn: 'Are You Afraid?', lucan_fall: 'The Iced Rail', cloak_edric: 'So It Isn\'t Empty',
  morning_hal: 'The Heel of the Loaf', morning_jas: 'He Was Still There', morning_ilyas: 'Insufficient Data', morning_lucan: 'You Look Chosen', morning_none: 'Six',
  heart3_ilyas: 'Good Morning, Ilyas', heart3_jas: 'In the Margin',
  kiss_ilyas_off: 'Out of Arguments', bell_open_jas: 'Rung Open, with Jas', bell_open_ilyas: 'Rung Open, with Ilyas', bell_open_lucan: 'Rung Open, with Lucan', bell_open_none: 'Four Hands on One Rope',
  eve_none: 'The Eve, All of Us',
};

let cgMod = null;
async function cgModule() { if (!cgMod) { try { cgMod = await import('../art/cg.js'); } catch (e) { cgMod = {}; } } return cgMod; }

export function openKeepsakes() {
  return new Promise(async resolve => {
    const cg = await cgModule();
    const lay = layer('menu-layer modal keepsakes', 60);
    const box = el('div', 'panel keep-box');
    const tabs = el('div', 'seg keep-tabs');
    const body = el('div', 'keep-body');
    const head = el('div', 'pane-head', [html('h2', 'sc', 'Keepsakes'), button('Close', 'tool close', () => close())]);
    box.append(head, tabs, body);
    const cue = scrollCue(body);
    lay.append(box);
    const ready = guardLayer(lay), nav = navHandler(box, ready);
    let playing = null, viewer = null, raf = 0;
    const T = [['art', 'Illustrations'], ['music', 'Music'], ['endings', 'Endings']];
    const tabBtns = {};
    for (const [id, label] of T) { const b = button(label, 'seg-b', () => show(id)); tabBtns[id] = b; tabs.append(b); }

    function show(id) {
      for (const k in tabBtns) tabBtns[k].classList.toggle('on', k === id);
      body.innerHTML = ''; body.dataset.tab = id; body.scrollTop = 0;
      if (id === 'art') renderArt(); else if (id === 'music') renderMusic(); else renderEndings();
      cue();
    }
    function renderArt() {
      const all = Array.isArray(cg.CG_IDS) ? cg.CG_IDS : [];
      // unlocked first (story order kept within each group), the count on top
      const ids = [...all.filter(i => meta.cgs.includes(i)), ...all.filter(i => !meta.cgs.includes(i))];
      const seen = ids.filter(i => meta.cgs.includes(i)).length;
      body.append(html('p', 'keep-count', `${seen} of ${ids.length} illustrations`));
      const grid = el('div', 'cg-grid');
      for (const id of ids) {
        const unlocked = meta.cgs.includes(id) && typeof cg.drawCG === 'function';
        const tile = button('', 'cg-tile' + (unlocked ? '' : ' locked'), unlocked ? () => openViewer(id) : null);
        if (unlocked) {
          const k = Math.min(2, view.k || 1), w = 240, h = 135;
          const c = el('canvas'); c.width = w * k; c.height = h * k; c.style.width = '100%';
          const x = c.getContext('2d'); x.setTransform(k * w / 960, 0, 0, k * h / 540, 0, 0);
          try { cg.drawCG(x, id, 960, 540, 2); } catch (e) { /* */ }
          tile.append(c, el('span', 'cg-name', CG_TITLES[id] || pretty(id)));
          tile.dataset.cg = id;
        } else { tile.innerHTML = '<span class="cg-q">?</span>'; tile.disabled = true; tile.setAttribute('aria-label', 'Not yet seen'); }
        grid.append(tile);
      }
      body.append(grid);
    }
    // full-stage viewer: follows the stage size (rotation), ‹ › / swipe / arrow keys step through unlocked
    // illustrations, a tap on the picture or Esc closes
    let vStep = null;
    function openViewer(id) {
      const ids = (Array.isArray(cg.CG_IDS) ? cg.CG_IDS : []).filter(i => meta.cgs.includes(i));
      let idx = Math.max(0, ids.indexOf(id));
      viewer = layer('cg-viewer', 70);
      const c = el('canvas'), cap = html('div', 'cg-caption', '');
      const prev = button('‹', 'cg-nav prev', () => step(-1)), next = button('›', 'cg-nav next', () => step(1));
      prev.setAttribute('aria-label', 'Previous illustration'); next.setAttribute('aria-label', 'Next illustration');
      if (ids.length < 2) { prev.hidden = true; next.hidden = true; }
      viewer.append(c, cap, prev, next);
      const x = c.getContext('2d');
      let t0 = performance.now(), size = '';
      // the illustration is 16:9: fit it whole inside the stage (letterboxed), never crop it
      let cw = view.W, ch = view.H;
      const fit = () => {
        const k = view.k || 1, key = `${view.W}x${view.H}x${k}`;
        if (key === size) return; size = key;
        cw = Math.min(view.W, view.H * 16 / 9); ch = cw * 9 / 16;
        c.width = Math.round(cw * k); c.height = Math.round(ch * k); c.style.width = cw + 'px'; c.style.height = ch + 'px';
      };
      const show1 = () => { cap.textContent = CG_TITLES[ids[idx]] || pretty(ids[idx]); t0 = performance.now(); };
      const step = d => { if (ids.length < 2) return; idx = (idx + d + ids.length) % ids.length; show1(); };
      vStep = step;
      show1();
      const loop = now => { fit(); const k = view.k || 1; x.setTransform(k, 0, 0, k, 0, 0); try { cg.drawCG(x, ids[idx], cw, ch, (now - t0) / 1000); } catch (e) { /* */ } raf = requestAnimationFrame(loop); };
      raf = requestAnimationFrame(loop);
      const ready2 = guardLayer(viewer, 250);
      let sx = null, sy = 0;
      c.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY; });
      c.addEventListener('pointerup', e => {
        if (sx == null) return;
        const dx = e.clientX - sx, dy = e.clientY - sy; sx = null;
        if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) step(dx < 0 ? 1 : -1);
        else if (ready2()) closeViewer();
      });
    }
    function closeViewer() { cancelAnimationFrame(raf); if (viewer) viewer.remove(); viewer = null; vStep = null; }
    function renderMusic() {
      const ids = Object.keys(TRACK_TITLES);
      const heard = ids.filter(i => meta.tracks.includes(i));
      body.append(html('p', 'keep-count', `${heard.length} of ${ids.length} pieces heard`));
      const list = el('div', 'item-list jukebox');
      for (const id of ids) {
        const ok = meta.tracks.includes(id);
        const row = el('div', 'item-row' + (ok ? '' : ' locked'));
        row.innerHTML = `<div class="it-main"><div class="it-name">${ok ? escapeHtml(TRACK_TITLES[id]) : '<span class="muted">— not yet heard —</span>'}</div></div>`;
        if (ok) {
          const b = button(playing === id ? 'Stop' : 'Play', 'mini' + (playing === id ? ' primary' : ''), () => {
            audio.init();
            if (playing === id) { playing = null; audio.music(null); } else { playing = id; audio.music(id); }
            // update the buttons in place (no rebuild, no scroll jump)
            body.querySelectorAll('[data-track]').forEach(x => { const on = x.dataset.track === playing; x.textContent = on ? 'Stop' : 'Play'; x.classList.toggle('primary', on); });
          });
          b.dataset.track = id;
          row.append(b);
        }
        list.append(row);
      }
      body.append(list);
    }
    function renderEndings() {
      body.append(html('p', 'keep-count', `${ENDINGS.filter(e => meta.routes.includes(e[0])).length} of 5 endings found`));
      const grid = el('div', 'end-grid');
      for (const [id, name, line] of ENDINGS) {
        const ok = meta.routes.includes(id);
        const card = el('div', 'end-card' + (ok ? '' : ' locked'));
        if (ok) {
          card.append(id === 'none' ? html('div', 'end-five', ['hal', 'jas', 'ilyas', 'lucan'].map(() => '').join('')) : portraitCanvas(id, 'soft', 76));
          if (id === 'none') { const f = card.querySelector('.end-five'); for (const m of ['orrin', 'hal', 'jas', 'ilyas', 'lucan']) f.append(portraitCanvas(m, 'smile', 34)); }
          card.append(html('div', 'end-name sc', escapeHtml(name)), html('div', 'end-line', escapeHtml(line)));
        } else card.append(html('div', 'end-q', '?'), html('div', 'end-name sc muted', escapeHtml(name)));
        grid.append(card);
      }
      body.append(grid);
      body.append(html('p', 'keep-count names', `<span class="sc">Lost names found</span> <b>${meta.names.length}</b>/9`));
    }
    lay.addEventListener('click', e => { if (e.target === lay) close(); });
    const pop = pushHandler(a => {
      if (viewer) {
        if (a === 'left' || a === 'up') { vStep && vStep(-1); return true; }
        if (a === 'right' || a === 'down') { vStep && vStep(1); return true; }
        if (a === 'cancel' || a === 'menu' || a === 'confirm') closeViewer();
        return true;
      }
      if (a === 'cancel' || a === 'menu') { close(); return true; }
      return nav(a) || 'block';
    });
    function close() {
      closeViewer(); pop(); lay.remove();
      if (playing) audio.music('title');
      resolve();
    }
    show('art');
  });
}
