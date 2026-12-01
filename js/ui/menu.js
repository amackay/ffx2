// Pause menu: Party, Carillon, Items, Bonds, Save/Load, Settings, Log. Plus a standalone save/load picker.
import { G, settings, saveSettings, bond, maxStats, save, readSlot, SLOTS, fmtTime, deleteSlot } from '../core/state.js';
import { S, Jump } from '../core/game.js';
import { D, audio, loadData } from '../core/deps.js';
import { el, html, button, layer, portraitCanvas, toast, escapeHtml, markup, bellIcon, HEART, guardLayer, navHandler, scrollCue } from './dom.js';
import { pushHandler } from '../core/input.js';
import { TOUCH } from '../core/view.js';
import { NAMES } from './dialogue.js';

export const CHAPTERS = ['Prologue', 'Chapter One', 'Chapter Two', 'Chapter Three', 'Chapter Four', 'Chapter Five'];
const TABS = [
  ['party', 'Party'], ['carillon', 'Carillon'], ['items', 'Items'], ['bonds', 'Bonds'],
  ['save', 'Save'], ['settings', 'Settings'], ['log', 'Log'],
];
const ROLE = { orrin: 'The Toll · Tones', hal: 'Warden · Vanguard', jas: 'Guide · Knives', ilyas: 'Archivist · Mage', lucan: 'First Voice · Archer' };
const nm = id => (D.CHARS && D.CHARS[id] && D.CHARS[id].name) || NAMES[id] || id;
const itemInfo = id => (D.ITEMS && D.ITEMS[id]) || { name: id.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()), desc: '', type: 'consumable' };
const skillName = id => (D.SKILLS && D.SKILLS[id] && D.SKILLS[id].name) || id;

// ---------------------------------------------------------------------------------------------
export function openMenu(startTab = 'party') {
  return new Promise(async (resolve, reject) => {
    await loadData();
    const prevMode = S.mode; S.mode = 'menu'; S.menuOpen = true;
    audio.sfx('confirm');
    const lay = layer('menu-layer modal', 50);
    const shell = el('div', 'panel menu-shell');
    const nav = el('nav', 'menu-nav');
    const body = el('div', 'menu-body');
    const close = button('<span aria-hidden="true">✕</span>', 'menu-close', () => done());
    close.setAttribute('aria-label', 'Close menu');
    const foot = el('div', 'menu-foot');
    shell.append(nav, body, close);
    const cue = scrollCue(body);
    if (!TOUCH) shell.append(el('span', 'esc-hint menu-esc', 'Esc to close'));
    lay.append(shell);
    const ready = guardLayer(lay);
    let tab = startTab;
    const tabBtns = {};
    for (const [id, label] of TABS) {
      const b = button(label, 'nav-btn', () => show(id));
      tabBtns[id] = b; nav.append(b);
    }
    nav.append(foot);
    const refreshFoot = () => { foot.innerHTML = `<div class="mf-line"><span class="coin-dot"></span>${G.coin || 0} coin</div>${fmtTime(G.playMs) ? `<div class="mf-line muted">${fmtTime(G.playMs)} played</div>` : ''}`; };
    function show(id) {
      tab = id;
      for (const k in tabBtns) tabBtns[k].classList.toggle('on', k === id);
      tabBtns.carillon.classList.toggle('badge', anyBuyable());
      tabBtns.party.classList.toggle('badge', anyUpgrade()); tabBtns.party.dataset.badge = '▲';
      body.innerHTML = ''; body.scrollTop = 0;
      const ctx = { rerender: () => show(tab), jump: j => { finish(); reject(new Jump(j)); } };
      try { RENDER[id](body, ctx); } catch (e) { console.error('[menu]', id, e); body.append(el('p', 'muted', 'This page could not be drawn.')); }
      refreshFoot(); cue();
      audio.sfx('cursor');
    }
    const order = TABS.map(t => t[0]);
    const pop = pushHandler(a => {
      if (document.querySelector('.sub-modal')) return false;
      if (a === 'menu' || a === 'cancel') { done(); return true; }
      if (a === 'confirm') { if (ready() && document.activeElement && shell.contains(document.activeElement)) document.activeElement.click(); return true; }
      // left/right: tabs · up/down: every button on the page and then Close (wrapping) · Enter acts · Esc closes
      if (a === 'right') { show(order[(order.indexOf(tab) + 1) % order.length]); return true; }
      if (a === 'left') { show(order[(order.indexOf(tab) + order.length - 1) % order.length]); return true; }
      if (a === 'up' || a === 'down') {
        const all = [...body.querySelectorAll('button:not(:disabled)'), close].filter(b => b.offsetParent !== null);
        let i = all.indexOf(document.activeElement);
        i = i < 0 ? (a === 'down' ? 0 : all.length - 1) : (i + (a === 'down' ? 1 : -1) + all.length) % all.length;
        all[i].focus({ preventScroll: false }); return true;
      }
      return 'block';
    });
    lay.addEventListener('click', e => { if (e.target === lay) done(); });
    function finish() { pop(); lay.classList.add('out'); setTimeout(() => lay.remove(), 200); S.mode = prevMode; S.menuOpen = false; }
    function done() { audio.sfx('cancel'); finish(); resolve({ kind: 'end' }); }
    show(tab);
  });
}

// ---------------------------------------------------------------------------------------------
function bar(cls, v, max, label) {
  const p = Math.max(0, Math.min(1, max ? v / max : 0));
  return `<div class="bar ${cls}"><div class="bar-l">${label}</div><div class="bar-t"><i style="width:${(p * 100).toFixed(1)}%"></i></div><div class="bar-v">${Math.round(v)}<small>/${Math.round(max)}</small></div></div>`;
}

const RENDER = {
  party(body, ctx) {
    body.append(html('h2', 'tab-title sc', 'Party'));
    const grid = el('div', 'party-grid');
    G.party.forEach((id, idx) => {
      const c = G.chars[id] || {}; const s = maxStats(id);
      const card = el('div', 'pcard' + (idx < 3 ? ' active' : ' reserve'));
      const pc = portraitCanvas(id, 'neutral', 88, { cls: 'pc-port' });
      const head = el('div', 'pc-head');
      head.innerHTML = `<div class="pc-name">${escapeHtml(nm(id))}</div><div class="pc-role">${escapeHtml((D.CHARS?.[id]?.role) || ROLE[id] || '')}</div><div class="pc-lv">Lv ${c.lv || 1}${idx >= 3 ? ' · <span class="muted">reserve</span>' : ''}</div>`;
      const bars = html('div', 'pc-bars', bar('hp', c.hp ?? s.mhp, s.mhp, 'HP') + bar('mp', c.mp ?? s.mmp, s.mmp, 'MP'));
      const stats = html('div', 'pc-stats', ['str', 'mag', 'def', 'res', 'spd'].map(k => `<div><span>${k.toUpperCase()}</span><b>${s[k] ?? '–'}</b></div>`).join(''));
      const eq = el('div', 'pc-eq');
      for (const slot of ['weapon', 'charm']) {
        const cur = c[slot];
        const row = el('div', 'eq-row');
        row.innerHTML = `<span class="eq-k sc">${slot}</span><span class="eq-v">${cur ? escapeHtml(itemInfo(cur).name) : '<i class="muted">none</i>'}</span>`;
        const opts = Object.keys(G.inv).filter(k => G.inv[k] > 0 && itemInfo(k).type === slot && fitsChar(itemInfo(k), id));
        if (!(opts.length && D.equip)) { const nb = button('Change', 'mini', null); nb.disabled = true; nb.title = 'Nothing else to equip'; nb.setAttribute('aria-label', 'Nothing else to equip'); row.append(nb); }
        else row.append(button(upgradeFor(id, slot) ? 'Change ▲' : 'Change', 'mini' + (upgradeFor(id, slot) ? ' primary' : ''), () => pickList(`${nm(id)} — ${slot}`, opts.map(k => ({ id: k, label: itemInfo(k).name, sub: statLine(itemInfo(k)) })), k => {
          try { D.equip(G, id, k); audio.sfx('confirm'); } catch (e) { console.warn(e); }
          ctx.rerender();
        })));
        eq.append(row);
      }
      const sk = el('div', 'pc-skills');
      const skills = (s.skills || []).slice(0, 12);
      sk.innerHTML = skills.length ? skills.map(k => `<span class="chip" title="${escapeHtml(D.SKILLS?.[k]?.desc || '')}">${escapeHtml(skillName(k))}</span>`).join('') : '';
      const left = el('div', 'pc-left', [pc]);
      const right = el('div', 'pc-right', [head, bars, stats, eq, sk]);
      card.append(left, right);
      grid.append(card);
    });
    body.append(grid);
    if (G.party.length > 3) body.append(el('p', 'hint', 'The first three walk in front and start each battle. Swap freely during a fight.'));
  },

  carillon(body, ctx) {
    body.append(html('h2', 'tab-title sc', 'The Carillon'));
    if (!D.CARILLON || !D.buyNode) { body.append(el('p', 'muted', 'The carillon is still being hung. Come back after the next bell.')); return; }
    const sel = el('div', 'who-row');
    const cur = RENDER._carWho && G.party.includes(RENDER._carWho) ? RENDER._carWho : G.party[0];
    RENDER._carWho = cur;
    for (const id of G.party) {
      const b = button('', 'who' + (id === cur ? ' on' : ''), () => { RENDER._carWho = id; ctx.rerender(); });
      const ch = G.chars[id]?.chimes || 0;
      b.append(portraitCanvas(id, 'neutral', 46), el('span', '', nm(id)), html('span', 'who-ch' + (ch ? ' some' : ''), `♪${ch}`));
      if (ch > 0 && hasBuyable(id)) b.append(el('i', 'dot'));
      sel.append(b);
    }
    body.append(sel);
    const c = G.chars[cur] || {}, car = D.CARILLON[cur];
    const chimes = c.chimes || 0;
    const chRow = html('div', 'chimes', `<span>${bellIcon(true)} <b>${chimes}</b> chime${chimes === 1 ? '' : 's'} to spend <span class="muted">· earned on level-up</span></span>`);
    if (D.autoSpend && anyBuyable()) chRow.append(button('Let the bells choose', 'mini auto-spend', () => {
      const n = autoSpendAll(true);   // the Carillon page itself shows what was rung
      audio.sfx(n ? 'bell' : 'cancel');
      ctx.rerender();
    }));
    body.append(chRow);
    if (!car) { body.append(el('p', 'muted', 'No strands for this man yet.')); return; }
    const owned = new Set(c.nodes || []);
    const cols = el('div', 'strands');
    const detail = el('div', 'node-detail panel-inset');
    detail.innerHTML = '<span class="muted">Tap a bell for details. Strands are rung top to bottom; the glowing bell is ready to ring.</span>';
    car.strands.forEach((st, si) => {
      const col = el('div', 'strand');
      col.append(html('div', 'strand-h', `<div class="sc">${escapeHtml(st.name)}</div><div class="strand-d">${escapeHtml(st.desc || '')}</div>`));
      const line = el('div', 'strand-line');
      let nextFound = false;
      st.nodes.forEach((n) => {
        const isOwned = owned.has(n.id);
        let state = 'locked';
        if (isOwned) state = 'owned';
        else if (!nextFound) { nextFound = true; state = chimes >= (n.cost || 0) ? 'buyable' : 'next'; }
        const b = button(`<span class="nb">${bellIcon(state === 'owned')}</span><span class="nn">${escapeHtml(n.name)}<small class="ne">${escapeHtml(nodeEffect(n))}</small></span><span class="nc">${state === 'owned' ? 'rung' : (n.cost || 0) + '♪'}</span>`, 'node ' + state, () => {
          cols.querySelectorAll('.node.sel').forEach(x => x.classList.remove('sel')); b.classList.add('sel');
          detail.innerHTML = `<div class="nd-name">${escapeHtml(n.name)}</div><div class="nd-desc">${escapeHtml(n.desc || (n.skill ? 'Teaches ' + skillName(n.skill) : ''))}</div>`;
          if (state === 'buyable') detail.append(button(`Ring this bell · ${n.cost || 0} chime${n.cost === 1 ? '' : 's'}`, 'primary', () => {
            let ok = false; try { ok = D.buyNode(G, cur, n.id); } catch (e) { console.warn(e); }
            if (ok) { audio.sfx('bell'); toast(`${nm(cur)}: *${n.name}*`, 2000, 'gold'); ctx.rerender(); } else audio.sfx('cancel');
          }));
          else if (state === 'next') detail.append(html('div', 'nd-note', `Needs ${n.cost} chimes.`));
          else if (state === 'locked') detail.append(html('div', 'nd-note', 'Ring the bells above it first.'));
          else detail.append(html('div', 'nd-note gold', 'Already rung.'));
        });
        line.append(b);
      });
      col.append(line);
      cols.append(col);
    });
    body.append(detail, cols);
  },

  items(body, ctx) {
    body.append(html('h2', 'tab-title sc', 'Items'));
    const keys = Object.keys(G.inv).filter(k => G.inv[k] > 0);
    if (!keys.length) { body.append(el('p', 'muted', 'Your pack is empty but for a heel of bread.')); return; }
    const groups = { consumable: [], weapon: [], charm: [], key: [] };
    for (const k of keys) (groups[itemInfo(k).type] || groups.consumable).push(k);
    const labels = { consumable: 'Supplies', weapon: 'Weapons', charm: 'Charms', key: 'Keepsakes' };
    for (const g of Object.keys(groups)) {
      if (!groups[g].length) continue;
      body.append(html('h3', 'grp sc', labels[g]));
      const list = el('div', 'item-list');
      for (const k of groups[g]) {
        const it = itemInfo(k);
        const row = el('div', 'item-row');
        row.innerHTML = `<div class="it-main"><div class="it-name">${escapeHtml(it.name)} <span class="it-n">×${G.inv[k]}</span></div><div class="it-desc">${escapeHtml(it.desc || statLine(it))}</div></div>`;
        if (g === 'consumable' && D.useItem) row.append(button('Use', 'mini', () => pickList(`Use ${it.name} on…`, G.party.map(id => { const c = G.chars[id] || {}, s = maxStats(id); return { id, label: nm(id), sub: `HP ${c.hp ?? s.mhp}/${s.mhp} · MP ${c.mp ?? s.mmp}/${s.mmp}`, port: id }; }), id => {
          let ok = false; try { ok = D.useItem(G, k, id); } catch (e) { console.warn(e); }
          if (ok) { audio.sfx('heal'); toast(`${nm(id)} used ${it.name}`); } else { audio.sfx('cancel'); toast('It would do no good right now.'); }
          ctx.rerender();
        })));
        list.append(row);
      }
      body.append(list);
    }
  },

  bonds(body) {
    body.append(html('h2', 'tab-title sc', 'Bonds'));
    const men = ['hal', 'jas', 'ilyas', 'lucan'].filter(m => G.flags['met_' + m] || G.party.includes(m));
    if (!men.length) { body.append(el('p', 'muted', 'You have not met anyone worth writing down. Yet.')); return; }
    const grid = el('div', 'bond-grid');
    for (const m of men) {
      const a = G.aff[m] || 0, lv = bond(m);
      const card = el('div', 'bond-card' + (G.route === m ? ' heart' : ''));
      const pips = [];
      for (let i = 0; i < 9; i++) pips.push(`<span class="pip ${i < a ? 'f' : ''} ${i % 3 === 2 ? 'gap' : ''}">${bellIcon(i < a)}</span>`);
      card.append(portraitCanvas(m, lv >= 2 ? 'soft' : lv === 1 ? 'smile' : 'neutral', 84));
      card.append(html('div', 'bond-info', `
        <div class="bond-name">${escapeHtml(nm(m))}${G.route === m ? ' ' + HEART : ''}</div>
        <div class="bond-lv sc">${BOND_LV[lv]}${lv === 3 ? ' <span class="gold">♥</span>' : ''}</div>
        <div class="pips">${pips.join('')}</div>
        <div class="bond-line">${markup(BOND_TEXT[m][lv])}</div>`));
      grid.append(card);
    }
    body.append(grid);
    const names = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(n => G.flags['name_' + n]).length;
    if (names) body.append(html('div', 'lost-names', `<span class="sc">Lost names</span> <b>${names}</b>/9 <span class="muted">${names === 9 ? '· every one of them, remembered' : '· found by the road'}</span>`));
    body.append(el('p', 'hint', G.route ? (G.route === 'none' ? 'You kept your own counsel. They walk with you all the same.' : 'Your heart has chosen its road.') : 'Bonds grow from what you say and where you sit at night.'));
  },

  save(body, ctx) {
    body.append(html('h2', 'tab-title sc', 'Save & Load'));
    body.append(slotList('both', slot => ctx.jump({ load: slot }), ctx.rerender));
  },

  settings(body, ctx) {
    body.append(html('h2', 'tab-title sc', 'Settings'));
    body.append(settingsPanel(ctx));
    const back = button('Return to title', 'danger', () => confirmBox('Return to the title screen? Unsaved progress since the last autosave is lost.', 'Return', () => ctx.jump({ title: true })));
    body.append(el('div', 'set-foot', [back]));
  },

  log(body) {
    body.append(html('h2', 'tab-title sc', 'Log'));
    const box = el('div', 'log-body inline');
    const items = G.log.slice(-150);
    if (!items.length) box.append(el('p', 'muted', 'Nothing has been said yet.'));
    for (const it of items) box.append(html('div', 'log-line' + (it.n ? '' : ' nar'), (it.n ? `<span class="log-n">${escapeHtml(it.n)}</span>` : '') + `<span class="log-t">${markup(it.t)}</span>`));
    body.append(box);
    requestAnimationFrame(() => { box.scrollTop = box.scrollHeight; });
  },
};
// ---- gear upgrades the player owns but hasn't put on ----
const gearScore = it => !it ? -1 : Object.values(it.stats || {}).reduce((a, b) => a + b, 0) + (it.effect ? 4 : 0);
export function upgradeFor(id, slot) {
  const c = G.chars[id]; if (!c) return null;
  const cur = c[slot] ? itemInfo(c[slot]) : null;
  let best = null;
  for (const k of Object.keys(G.inv)) {
    if (!(G.inv[k] > 0)) continue;
    const it = itemInfo(k);
    if (it.type !== slot || !fitsChar(it, id)) continue;
    if (gearScore(it) > gearScore(cur) && (!best || gearScore(it) > gearScore(itemInfo(best)))) best = k;
  }
  return best;
}
export function anyUpgrade() { return G.party.some(id => upgradeFor(id, 'weapon') || upgradeFor(id, 'charm')); }
export function anyBuyable() { return G.party.some(id => hasBuyable(id)); }
// Spends every chime it can; tells the player exactly what was rung. Returns the number of nodes bought.
export function autoSpendAll(quiet = false) {
  const before = Object.fromEntries(G.party.map(id => [id, new Set(G.chars[id]?.nodes || [])]));
  let n = 0; try { n = D.autoSpend ? D.autoSpend(G) : 0; } catch (e) { console.warn(e); }
  if (!quiet) {
    const parts = [];
    for (const id of G.party) {
      const nodes = (G.chars[id]?.nodes || []).filter(x => !before[id].has(x));
      if (!nodes.length) continue;
      const all = (D.CARILLON?.[id]?.strands || []).flatMap(st => st.nodes);
      parts.push(`${nm(id)}: ${nodes.map(x => (all.find(z => z.id === x) || {}).name || x).join(', ')}`);
    }
    const msg = 'The bells chose — ' + parts.join(' · ');
    if (parts.length) toast(parts.length > 2 || msg.length > 90 ? `The bells chose ${n} bell${n === 1 ? '' : 's'} — see the Carillon` : msg, 3200, 'gold');
    else toast('Nothing to ring yet: no strand has a bell you can afford.', 2600);
  }
  return n;
}

const BOND_LV = ['Acquaintance', 'Companion', 'Close', 'Known by heart'];
const BOND_TEXT = {
  hal: ['A wall of a man who walks half a step ahead of you.', 'He saves you the dry side of the fire and pretends he didn\'t.', 'He has stopped pretending not to watch you.', 'He would carry you the whole road, if you let him. You might.'],
  jas: ['He flirts with the ferryman, too.', 'The jokes have started landing softer.', 'He forgot to be clever, once. You both noticed.', 'He wrote your name in his ledger. *In ink.*'],
  ilyas: ['He corrects your pronunciation of everything.', 'He leaves you the warm end of the lamp.', 'He has stopped finishing arguments just to win them.', 'He reads aloud now — to you, and only to you.'],
  lucan: ['He has not forgiven you for being chosen.', 'He has stopped sharpening arrows in your direction.', 'He sings under his breath when you\'re near.', 'He was never chosen. So he chose. *You.*'],
};

function nodeEffect(n) {
  const SN = D.STAT_NAMES || {};
  const parts = [];
  for (const [k, v] of Object.entries(n.stat || {})) parts.push(`${v > 0 ? '+' : ''}${v}${/Pct$|^crit$/.test(k) ? '%' : ''} ${SN[k] || k.toUpperCase()}`);
  if (n.skill) parts.push(`learns ${skillName(n.skill)}`);
  return parts.join(' · ') || (n.desc || '');
}
export function hasBuyable(id) {
  const car = D.CARILLON?.[id]; const c = G.chars[id]; if (!car || !c) return false;
  const owned = new Set(c.nodes || []);
  return car.strands.some(st => { const n = st.nodes.find(n => !owned.has(n.id)); return n && (c.chimes || 0) >= (n.cost || 0); });
}
function fitsChar(it, id) { if (!it.for) return true; return Array.isArray(it.for) ? it.for.includes(id) : it.for === id; }
function statLine(it) { if (!it || !it.stats) return it?.desc || ''; return Object.entries(it.stats).map(([k, v]) => `${(D.STAT_NAMES && D.STAT_NAMES[k]) || k.toUpperCase()} ${v > 0 ? '+' : ''}${v}${/Pct$|^crit$/.test(k) ? '%' : ''}`).join(' · '); }

// ---------------------------------------------------------------------------------------------
// Small modal list picker
export function pickList(title, items, onPick) {
  const lay = layer('sub-modal modal', 80);
  const box = el('div', 'panel pick-box');
  box.append(html('div', 'pick-title sc', escapeHtml(title)));
  const list = el('div', 'pick-list');
  for (const it of items) {
    const b = button('', 'pick-item', () => { close(); onPick(it.id); });
    if (it.port) b.append(portraitCanvas(it.port, 'neutral', 40));
    b.append(html('span', 'pi-t', `<b>${escapeHtml(it.label)}</b>${it.sub ? `<small>${escapeHtml(it.sub)}</small>` : ''}`));
    list.append(b);
  }
  box.append(list, button('Cancel', 'ghost', () => close()));
  lay.append(box);
  const ready = guardLayer(lay), nav = navHandler(box, ready);
  lay.addEventListener('click', e => { if (e.target === lay) close(); });
  const pop = pushHandler(a => { if (a === 'cancel' || a === 'menu') { close(); return true; } return nav(a) || 'block'; });
  requestAnimationFrame(() => { const f = box.querySelector('button'); if (f) f.focus({ preventScroll: true }); });
  function close() { pop(); lay.remove(); }
}
export function confirmBox(text, yes, onYes) {
  const lay = layer('sub-modal modal', 85);
  const box = el('div', 'panel pick-box confirm');
  box.append(html('p', '', escapeHtml(text)), el('div', 'go-row', [button(yes, 'primary', () => { close(); onYes(); }), button('Cancel', 'ghost', () => close())]));
  lay.append(box);
  const ready = guardLayer(lay), nav = navHandler(box, ready);
  const pop = pushHandler(a => { if (a === 'cancel' || a === 'menu') { close(); return true; } return nav(a) || 'block'; });
  requestAnimationFrame(() => box.querySelector('.btn.ghost')?.focus({ preventScroll: true }));
  function close() { pop(); lay.remove(); }
}

// ---------------------------------------------------------------------------------------------
// mode: 'save' | 'load' | 'both'
function slotList(mode, onLoad, rerender) {
  const wrap = el('div', 'slots');
  for (const slot of SLOTS) {
    const d = readSlot(slot);
    const row = el('div', 'slot' + (d ? '' : ' empty'));
    const label = slot === 'auto' ? 'Autosave' : `Slot ${slot}`;
    const m = d && d.meta;
    row.innerHTML = `<div class="slot-k sc">${label}</div>` + (m
      ? `<div class="slot-main"><div class="slot-place">${escapeHtml(m.areaName || m.area)}</div><div class="slot-sub">${[CHAPTERS[m.chapter] || '', 'Lv ' + (m.lv || 1), fmtTime(m.playMs)].filter(Boolean).join(' · ')}</div><div class="slot-date muted">${new Date(m.time).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</div></div>`
      : `<div class="slot-main muted">— empty —</div>`);
    const acts = el('div', 'slot-acts');
    if ((mode === 'save' || mode === 'both') && slot !== 'auto') acts.append(button('Save', 'mini primary', () => {
      const doIt = () => { if (save(slot)) { audio.sfx('save'); toast(`Saved to ${label}.`); } else toast('Could not save — storage may be full or blocked.'); rerender(); };
      if (d) confirmBox(`Overwrite ${label}?`, 'Overwrite', doIt); else doIt();
    }));
    if ((mode === 'load' || mode === 'both') && d) acts.append(button('Load', 'mini', () => onLoad(slot)));
    row.append(acts);
    wrap.append(row);
  }
  return wrap;
}

// Standalone save/load window. Resolves with a slot id (load picked) or null.
export function openSaveMenu(mode = 'save', opts = {}) {
  return new Promise(resolve => {
    const prevMode = S.mode; S.mode = 'menu';
    const lay = layer('menu-layer modal', opts.z || 75);
    const box = el('div', 'panel save-box');
    const close = (v = null) => { pop(); lay.remove(); S.mode = prevMode; resolve(v); };
    const head = el('div', 'pane-head', [html('h2', 'sc', mode === 'load' ? 'Load' : 'Save'), button('Close', 'tool close', () => close())]);
    const holder = el('div');
    const render = () => { holder.innerHTML = ''; holder.append(slotList(mode, slot => close(slot), render)); };
    render();
    box.append(head, holder);
    lay.append(box);
    const ready = guardLayer(lay), nav = navHandler(box, ready);
    lay.addEventListener('click', e => { if (e.target === lay) close(); });
    const pop = pushHandler(a => { if (document.querySelector('.sub-modal')) return false; if (a === 'cancel' || a === 'menu') { close(); return true; } return nav(a) || 'block'; });
  });
}

// ---------------------------------------------------------------------------------------------
export const DIFFS = [['gentle', 'Gentle', 'Gentle: for the story'], ['standard', 'Standard', 'Standard: the road as intended'], ['stern', 'Stern', 'Stern: bosses demand the right man']];
export function settingsPanel() {
  const wrap = el('div', 'settings');
  const seg = (label, key, opts, descs) => {
    const row = el('div', 'set-row');
    const k = el('div', 'set-k', label);
    row.append(k);
    const g = el('div', 'seg');
    const d = descs ? el('small', 'set-desc row-desc', descs[settings[key]] || '') : null;
    opts.forEach(([v, t]) => {
      const b = button(t, 'seg-b' + (settings[key] === v ? ' on' : ''), () => { settings[key] = v; saveSettings(); g.querySelectorAll('.seg-b').forEach(x => x.classList.remove('on')); b.classList.add('on'); if (d) d.textContent = descs[v] || ''; audio.sfx('cursor'); });
      g.append(b);
    });
    row.append(g); if (d) row.append(d); return row;
  };
  const slider = (label, key) => {
    const row = el('div', 'set-row');
    row.append(el('div', 'set-k', label));
    const r = el('input', 'range'); r.type = 'range'; r.min = 0; r.max = 100; r.value = Math.round((settings[key] ?? 0.7) * 100);
    r.setAttribute('aria-label', label);
    const v = el('span', 'set-v', r.value);
    r.addEventListener('input', () => { settings[key] = r.value / 100; v.textContent = r.value; audio.setVolumes({ music: settings.music, sfx: settings.sfx }); saveSettings(); });
    r.addEventListener('change', () => { if (key === 'sfx') audio.sfx('bell'); });
    row.append(r, v); return row;
  };
  const tog = (label, key, sub) => {
    const row = el('div', 'set-row');
    row.append(html('div', 'set-k', `${label}${sub ? `<small>${sub}</small>` : ''}`));
    const b = button(settings[key] ? 'On' : 'Off', 'toggle' + (settings[key] ? ' on' : ''), () => { settings[key] = !settings[key]; b.textContent = settings[key] ? 'On' : 'Off'; b.classList.toggle('on', settings[key]); saveSettings(); audio.sfx('cursor'); });
    row.append(b); return row;
  };
  wrap.append(
    seg('Text speed', 'textSpeed', [[0, 'Slow'], [1, 'Normal'], [2, 'Fast'], [3, 'Instant']]),
    seg('Battle speed', 'battleSpeed', [[1, '1×'], [2, '2×'], [3, '3×']]),
    seg('Difficulty', 'difficulty', DIFFS.map(x => [x[0], x[1]]), Object.fromEntries(DIFFS.map(x => [x[0], x[2]]))),
    slider('Music', 'music'),
    slider('Sound', 'sfx'),
    tog('Auto-battle', 'auto', 'Your party fights sensibly on its own.'),
    tog('Skip read text', 'skipRead', 'Lines you have read before, in any playthrough, flick past; new lines and choices stop.'),
  );
  return wrap;
}
