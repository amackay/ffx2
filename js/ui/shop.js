// Shop: buy (and sell back at half price) using SHOPS / ITEMS.
import { G } from '../core/state.js';
import { S } from '../core/game.js';
import { D, audio, loadData } from '../core/deps.js';
import { el, html, button, layer, escapeHtml, toast, guardLayer, navHandler, scrollCue } from './dom.js';
import { pushHandler } from '../core/input.js';
import { TOUCH } from '../core/view.js';

const FALLBACK = { fens: ['tonic'], lanthorn: ['tonic'], stair: ['tonic'], hushed: ['tonic'], mouth: ['tonic'] };

const statTxt = it => it && it.stats ? Object.entries(it.stats).map(([k, v]) => `${k.replace('Pct', '%').toUpperCase()} ${v > 0 ? '+' : ''}${v}`).join(' · ') : (it && it.desc) || '';
const nameOf = id => (D.CHARS && D.CHARS[id] && D.CHARS[id].name) || id;
const gearScore = it => !it ? -1 : Object.values(it.stats || {}).reduce((a, b) => a + b, 0) + (it.effect ? 4 : 0);
// party members who could wear this and would be better off for it
function upgradeWho(id) {
  const it = D.ITEMS && D.ITEMS[id]; if (!it || (it.type !== 'weapon' && it.type !== 'charm')) return [];
  return G.party.filter(p => {
    const c = G.chars[p]; if (!c) return false;
    if (it.for && !(Array.isArray(it.for) ? it.for.includes(p) : it.for === p)) return false;
    const cur = c[it.type] ? D.ITEMS[c[it.type]] : null;
    return gearScore(it) > gearScore(cur) && !(G.inv[id] > 0);
  });
}

// After buying gear: "Equip on <name> now?" with what it replaces (default yes)
function offerEquip(id, it) {
  const who = G.party.filter(p => G.chars[p] && (!it.for || (Array.isArray(it.for) ? it.for.includes(p) : it.for === p)));
  if (!who.length) return;
  const slot = it.type;
  const lay = layer('sub-modal modal equip-offer', 85);
  const box = el('div', 'panel pick-box confirm');
  box.append(html('div', 'pick-title sc', escapeHtml(it.name)), html('p', 'eq-new', escapeHtml(statTxt(it))));
  const list = el('div', 'pick-list');
  for (const p of who) {
    const cur = G.chars[p][slot] ? (D.ITEMS[G.chars[p][slot]] || null) : null;
    const b = button(`<span class="pi-t"><b>Equip on ${escapeHtml(nameOf(p))} now</b><small>${cur ? 'replaces ' + escapeHtml(cur.name) + (cur.stats ? ' (' + escapeHtml(statTxt(cur)) + ')' : '') : 'nothing equipped there yet'}</small></span>`, 'pick-item' + (p === who[0] ? ' primary' : ''), () => {
      try { if (D.equip(G, p, id)) { audio.sfx('equip'); toast(`${nameOf(p)} equips *${it.name}*`); } } catch (e) { console.warn(e); }
      close();
    });
    list.append(b);
  }
  box.append(list, button('Keep it in the pack', 'ghost', () => close()));
  lay.append(box);
  const ready = guardLayer(lay), nav = navHandler(box, ready);
  const pop = pushHandler(a => { if (a === 'cancel' || a === 'menu') { close(); return true; } return nav(a) || 'block'; });
  setTimeout(() => list.querySelector('button')?.focus({ preventScroll: true }), 40);   // after the shop re-renders
  function close() { pop(); lay.remove(); }
}

export function openShop(shopId, title = 'Stall') {
  return new Promise(async resolve => {
    await loadData();
    const prevMode = S.mode; S.mode = 'menu';
    const stock = (D.SHOPS && D.SHOPS[shopId]) || FALLBACK[shopId] || ['tonic'];
    const info = id => (D.ITEMS && D.ITEMS[id]) || { name: id, desc: '', price: 20, type: 'consumable' };
    const lay = layer('menu-layer modal', 50);
    const box = el('div', 'panel shop-box');
    const leaveBtn = button('Leave', 'tool close', () => close());
    const head = el('div', 'pane-head', [html('h2', 'sc', escapeHtml(title)), el('div', 'head-r', [TOUCH ? null : el('span', 'esc-hint', 'Esc to leave'), leaveBtn])]);
    const purse = el('div', 'purse');
    const tabs = el('div', 'seg shop-tabs');
    let mode = 'buy';
    const tb = button('Buy', 'seg-b on', () => { mode = 'buy'; tb.classList.add('on'); ts.classList.remove('on'); render(); });
    const ts = button('Sell', 'seg-b', () => { mode = 'sell'; ts.classList.add('on'); tb.classList.remove('on'); render(); });
    tabs.append(tb, ts);
    const list = el('div', 'item-list shop-list');
    box.append(head, el('div', 'shop-bar', [tabs, purse]), list);
    const cue = scrollCue(list);
    lay.append(box);
    function render() {
      setTimeout(() => cue && cue(), 0);
      const focIdx = [...list.querySelectorAll('button')].indexOf(document.activeElement);
      requestAnimationFrame(() => { const b = list.querySelectorAll('button'); if (focIdx >= 0 && b.length) b[Math.min(focIdx, b.length - 1)].focus({ preventScroll: true }); });
      purse.innerHTML = `<span class="coin-dot"></span><b>${G.coin || 0}</b> coin`;
      list.innerHTML = '';
      const ids = mode === 'buy' ? stock : Object.keys(G.inv).filter(k => G.inv[k] > 0 && info(k).type !== 'key' && !info(k).keep && info(k).price);
      if (!ids.length) list.append(el('p', 'muted', mode === 'buy' ? 'Nothing for sale today.' : 'Nothing worth selling.'));
      // buying: "For your party" first — gear someone can wear that beats what he has — then everything else
      let order = ids, ups = {};
      if (mode === 'buy') {
        ups = Object.fromEntries(ids.map(id => [id, upgradeWho(id)]).filter(x => x[1].length));
        const gear = ids.filter(id => ups[id]), rest = ids.filter(id => !ups[id]);
        order = [...(gear.length ? ['#For your party'] : []), ...gear, ...(gear.length ? ['#Supplies & more'] : []), ...rest];
      }
      for (const id of order) {
        if (id.startsWith('#')) { list.append(el('div', 'shop-sec sc', id.slice(1))); continue; }
        const it = info(id);
        const price = mode === 'buy' ? (it.price || 0) : Math.floor((it.price || 0) / 2);
        const row = el('div', 'item-row');
        const stat = it.stats ? Object.entries(it.stats).map(([k, v]) => `${k.toUpperCase()} ${v > 0 ? '+' : ''}${v}`).join(' · ') : '';
        const forWho = it.for ? ` · for ${(Array.isArray(it.for) ? it.for : [it.for]).map(w => D.CHARS?.[w]?.name || w).join(', ')}` : '';
        const up = ups[id] ? `<span class="it-up">▲ better for ${ups[id].map(nameOf).join(', ')}</span>` : '';
        row.innerHTML = `<div class="it-main"><div class="it-name">${escapeHtml(it.name)} <span class="it-n">owned ${G.inv[id] || 0}</span> ${up}</div><div class="it-desc">${escapeHtml(it.desc || stat)}${stat && it.desc ? ' · ' + stat : ''}${escapeHtml(forWho)}</div></div>`;
        const b = button(`${mode === 'buy' ? 'Buy' : 'Sell'} · ${price}`, 'mini' + (mode === 'buy' ? ' primary' : ''), () => {
          if (mode === 'buy') {
            if ((G.coin || 0) < price) { audio.sfx('cancel'); toast('Not enough coin.'); return; }
            G.coin -= price; G.inv[id] = (G.inv[id] || 0) + 1; audio.sfx('coin');
            if ((it.type === 'weapon' || it.type === 'charm') && D.equip) offerEquip(id, it);
          } else {
            G.inv[id]--; if (G.inv[id] <= 0) delete G.inv[id]; G.coin = (G.coin || 0) + price; audio.sfx('coin');
          }
          render();
        });
        if (mode === 'buy' && (G.coin || 0) < price) b.classList.add('poor');
        row.append(b);
        list.append(row);
      }
    }
    render();
    const ready = guardLayer(lay), nav = navHandler(box, ready);
    lay.addEventListener('click', e => { if (e.target === lay) close(); });
    // keys: up/down walk Buy · Sell · every item · Leave (wrapping); left/right switch Buy/Sell; Enter acts; Esc leaves
    const order = () => [tb, ts, ...list.querySelectorAll('button'), leaveBtn];
    const focusRow = (d, abs) => {
      const all = order();
      let i = all.indexOf(document.activeElement);
      i = abs != null ? abs : i < 0 ? 2 : (i + d + all.length) % all.length;
      i = Math.min(i, all.length - 1);
      const b = all[i]; b.focus({ preventScroll: true });
      if (list.contains(b)) { const r = b.closest('.item-row') || b; const top = r.offsetTop - list.offsetTop; if (top < list.scrollTop) list.scrollTop = top; else if (top + r.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = top + r.offsetHeight - list.clientHeight; }
    };
    const pop = pushHandler(a => {
      if (document.querySelector('.equip-offer')) return false;
      if (a === 'cancel' || a === 'menu') { close(true); return true; }
      if (a === 'down') { focusRow(1); return true; }
      if (a === 'up') { focusRow(-1); return true; }
      if (a === 'left') { tb.click(); requestAnimationFrame(() => focusRow(0, 2)); return true; }
      if (a === 'right') { ts.click(); requestAnimationFrame(() => focusRow(0, 2)); return true; }
      if (a === 'confirm') { if (ready() && document.activeElement && box.contains(document.activeElement)) document.activeElement.click(); return true; }
      return 'block';
    });
    requestAnimationFrame(() => focusRow(0, 2));
    function close(force) { if (!force && !ready()) return; pop(); lay.remove(); S.mode = prevMode; resolve({ kind: 'end' }); }
  });
}
