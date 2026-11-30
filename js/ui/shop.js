// Shop: buy (and sell back at half price) using SHOPS / ITEMS.
import { G } from '../core/state.js';
import { S } from '../core/game.js';
import { D, audio, loadData } from '../core/deps.js';
import { el, html, button, layer, escapeHtml, toast, guardLayer, navHandler } from './dom.js';
import { pushHandler } from '../core/input.js';

const FALLBACK = { fens: ['tonic'], lanthorn: ['tonic'], stair: ['tonic'], hushed: ['tonic'], mouth: ['tonic'] };

export function openShop(shopId, title = 'Stall') {
  return new Promise(async resolve => {
    await loadData();
    const prevMode = S.mode; S.mode = 'menu';
    const stock = (D.SHOPS && D.SHOPS[shopId]) || FALLBACK[shopId] || ['tonic'];
    const info = id => (D.ITEMS && D.ITEMS[id]) || { name: id, desc: '', price: 20, type: 'consumable' };
    const lay = layer('menu-layer modal', 50);
    const box = el('div', 'panel shop-box');
    const head = el('div', 'pane-head', [html('h2', 'sc', escapeHtml(title)), button('Leave', 'tool close', () => close())]);
    const purse = el('div', 'purse');
    const tabs = el('div', 'seg shop-tabs');
    let mode = 'buy';
    const tb = button('Buy', 'seg-b on', () => { mode = 'buy'; tb.classList.add('on'); ts.classList.remove('on'); render(); });
    const ts = button('Sell', 'seg-b', () => { mode = 'sell'; ts.classList.add('on'); tb.classList.remove('on'); render(); });
    tabs.append(tb, ts);
    const list = el('div', 'item-list shop-list');
    box.append(head, el('div', 'shop-bar', [tabs, purse]), list);
    lay.append(box);
    function render() {
      const focIdx = [...list.querySelectorAll('button')].indexOf(document.activeElement);
      requestAnimationFrame(() => { const b = list.querySelectorAll('button'); if (focIdx >= 0 && b.length) b[Math.min(focIdx, b.length - 1)].focus(); });
      purse.innerHTML = `<span class="coin-dot"></span><b>${G.coin || 0}</b> coin`;
      list.innerHTML = '';
      const ids = mode === 'buy' ? stock : Object.keys(G.inv).filter(k => G.inv[k] > 0 && info(k).type !== 'key' && info(k).price);
      if (!ids.length) list.append(el('p', 'muted', mode === 'buy' ? 'Nothing for sale today.' : 'Nothing worth selling.'));
      for (const id of ids) {
        const it = info(id);
        const price = mode === 'buy' ? (it.price || 0) : Math.floor((it.price || 0) / 2);
        const row = el('div', 'item-row');
        const stat = it.stats ? Object.entries(it.stats).map(([k, v]) => `${k.toUpperCase()} ${v > 0 ? '+' : ''}${v}`).join(' · ') : '';
        const forWho = it.for ? ` · for ${(Array.isArray(it.for) ? it.for : [it.for]).map(w => D.CHARS?.[w]?.name || w).join(', ')}` : '';
        row.innerHTML = `<div class="it-main"><div class="it-name">${escapeHtml(it.name)} <span class="it-n">owned ${G.inv[id] || 0}</span></div><div class="it-desc">${escapeHtml(it.desc || stat)}${stat && it.desc ? ' · ' + stat : ''}${escapeHtml(forWho)}</div></div>`;
        const b = button(`${mode === 'buy' ? 'Buy' : 'Sell'} · ${price}`, 'mini' + (mode === 'buy' ? ' primary' : ''), () => {
          if (mode === 'buy') {
            if ((G.coin || 0) < price) { audio.sfx('cancel'); toast('Not enough coin.'); return; }
            G.coin -= price; G.inv[id] = (G.inv[id] || 0) + 1; audio.sfx('coin');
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
    // keys: up/down move between items, left/right switch Buy/Sell, Enter buys/sells, Esc leaves
    const focusRow = d => {
      const btns = [...list.querySelectorAll('button')];
      if (!btns.length) return;
      let i = btns.indexOf(document.activeElement);
      i = i < 0 ? 0 : Math.max(0, Math.min(btns.length - 1, i + d));
      btns[i].focus(); btns[i].scrollIntoView({ block: 'nearest' });
    };
    const pop = pushHandler(a => {
      if (a === 'cancel' || a === 'menu') { close(); return true; }
      if (a === 'down') { focusRow(list.contains(document.activeElement) ? 1 : 0); return true; }
      if (a === 'up') { focusRow(-1); return true; }
      if (a === 'left') { tb.click(); requestAnimationFrame(() => focusRow(0)); return true; }
      if (a === 'right') { ts.click(); requestAnimationFrame(() => focusRow(0)); return true; }
      return nav(a) || 'block';
    });
    requestAnimationFrame(() => focusRow(0));
    function close() { if (!ready()) return; pop(); lay.remove(); S.mode = prevMode; resolve({ kind: 'end' }); }
  });
}
