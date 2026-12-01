// Seven Bells North — battle scene (canvas stage + DOM overlay).
// runBattle(encId, ctx) owns the screen until the fight is over; returns 'win' | 'lose' | 'fled'.
import { battleFromGame, makeRng, settleBattle } from './engine.js';
import { chooseEnemyAction, chooseAutoAction } from './ai.js';
import { SKILLS, STATUS_INFO } from '../data/skills.js';
import { ITEMS } from '../data/items.js';
import { ENCOUNTERS } from '../data/encounters.js';
import { TAG_INFO, ELEM_INFO } from '../data/enemies.js';
import { CHARS, grantXp, grantChimes, computeStats } from '../data/chars.js';
import { autoSpend, nextNodes } from '../data/carillon.js';

const FASTQ = (() => { try { return new URLSearchParams(location.search).has('fast'); } catch (e) { return false; } })();

let cssLoaded = false;
function loadCss() {
  if (cssLoaded || typeof document === 'undefined') return; cssLoaded = true;
  if (document.querySelector('link[data-battle-css]')) return;
  const l = document.createElement('link'); l.rel = 'stylesheet'; l.dataset.battleCss = '1';
  l.href = new URL('./battle.css', import.meta.url).href; document.head.appendChild(l);
}

async function loadArt(ctx) {
  if (ctx.art && ctx.art.drawFigure) return ctx.art;
  const A = {};
  for (const f of ['portraits', 'figures', 'backdrops', 'fx']) {
    try { Object.assign(A, await import(`../art/${f}.js`)); } catch (e) { console.warn('[battle] art', f, e); }
  }
  A.GROUND_Y = A.GROUND_Y || (h => h * 0.78);
  for (const k of ['spawnFx', 'updateFx', 'drawFx']) A[k] = A[k] || (() => {});
  return A;
}
async function loadAudio(ctx) {
  if (ctx.audio) return ctx.audio;
  try { return (await import('../audio/audio.js')).audio; } catch (e) { return { music() {}, sfx() {}, init() {}, hush() {} }; }
}

const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const hashStr = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

const NOTE_TEXT = { sure: 'Sure hit!', weak: 'Weak spot ×1.5!', resist: 'Resisted ×0.5', armored: 'Armor ×0.35', pierce: 'Armor pierced!', warded: 'Ward ×0.4', cracked: 'Ward cracked ×1.3!', airborne: 'Airborne ×0.5', downed: 'Brought down ×1.5!', tone: 'Tone bites ×1.6!', hollow: 'Hollow ×0.6', rust: 'Rust', exposed: 'Exposed!', blunted: 'Blunted ×0.55' };
const DARK_BG = new Set(['lanthorn', 'archive', 'mouth', 'lastbell', 'hushed_night']);
const ELEM_FX = { flame: 'flame', frost: 'frost', storm: 'storm', tone: 'tone' };

export async function runBattle(encId, ctx = {}) {
  loadCss();
  const enc = ENCOUNTERS[encId] || ENCOUNTERS.tut_1;
  const G = ctx.G, settings = ctx.settings || { battleSpeed: 1, auto: false };
  const A = await loadArt(ctx);
  const audio = await loadAudio(ctx);
  const FAST = FASTQ || !!ctx.fast;
  const prevAuto = settings.auto; let autoTouched = false;
  if (enc.boss && !FAST && settings.auto) settings.auto = false; // a boss is the player's to start
  const coarse = (() => { try { return matchMedia('(pointer: coarse)').matches; } catch (e) { return false; } })();
  const canvas = ctx.canvas;
  const c2 = canvas.getContext('2d');
  const V = () => ctx.view || { W: 960, H: 540 };

  G.battleN = (G.battleN || 0) + 1;
  const rng = typeof ctx.rng === 'function' ? ctx.rng : makeRng(((G.seedN || 1) ^ hashStr(encId) ^ (G.battleN * 7919) ^ ((ctx.attempt || 0) * 104729)) >>> 0); // every retry is a fresh fight
  const b = battleFromGame(encId, G, rng, { favour: !!ctx.favour, difficulty: settings.difficulty || 'standard', noFlee: !!ctx.noFlee });
  const music = enc.music || (enc.boss ? 'boss' : 'battle');
  try { audio.music(music); } catch (e) { /* */ }
  const sfx = id => { try { if (id) audio.sfx(id); } catch (e) { /* */ } };

  // ---------- DOM ----------
  const host = ctx.layer || ctx.ui || document.body;
  const root = el('div', 'bt-root');
  let running = true, onKey = null, onResize = null;
  const timers = new Set();
  try {
  root.innerHTML = `
    <div class="bt-top"><div class="bt-queue" aria-label="Turn order"></div>
      <div class="bt-toggles">${ctx.favour ? '<span class="bt-favour" title="The bells\' favour: +20% max HP, 15% less damage taken">✦ Favour</span>' : ''}<button class="bt-tog bt-speed" title="Battle speed"></button><button class="bt-tog bt-auto" title="Auto-battle"></button></div></div>
    <div class="bt-banner"></div>
    <div class="bt-foebar" aria-label="Foes"></div>
    <div class="bt-plates"></div>
    <div class="bt-bottom"><div class="bt-hintbar" hidden></div><div class="bt-party"></div><div class="bt-cmd"></div></div>
    <div class="bt-tip" hidden></div>`;
  host.appendChild(root);
  const $ = s => root.querySelector(s);
  const qEl = $('.bt-queue'), bannerEl = $('.bt-banner'), platesEl = $('.bt-plates'), partyEl = $('.bt-party'), cmdEl = $('.bt-cmd'), hintsEl = $('.bt-hintbar'), foebarEl = $('.bt-foebar'), tipEl = $('.bt-tip');
  const speedBtn = $('.bt-speed'), autoBtn = $('.bt-auto');
  const saveSettings = () => { try { const k = 'sbn.settings.v1'; const o = JSON.parse(localStorage.getItem(k) || '{}'); Object.assign(o, { battleSpeed: settings.battleSpeed, auto: settings.auto }); localStorage.setItem(k, JSON.stringify(o)); } catch (e) { /* */ } };
  const renderToggles = () => { speedBtn.textContent = `${settings.battleSpeed || 1}×`; autoBtn.innerHTML = settings.auto ? 'AUTO <b>ON</b>' : 'Auto'; autoBtn.title = settings.auto ? 'Auto-battle is on — tap to take control' : 'Turn on auto-battle'; autoBtn.classList.toggle('on', !!settings.auto); root.classList.toggle('auto', !!settings.auto); };
  speedBtn.onclick = () => { settings.battleSpeed = ((settings.battleSpeed || 1) % 3) + 1; renderToggles(); saveSettings(); sfx('cursor'); };
  autoBtn.onclick = () => { autoTouched = true; settings.auto = !settings.auto; renderToggles(); saveSettings(); sfx('confirm'); if (settings.auto && pending) pending.autoNow(); else renderIdle(); };
  renderToggles();

  // ---------- timing ----------
  const speedK = () => (FAST ? 20 : 1) * (settings.battleSpeed || 1);
  const later = (f, ms) => { const id = setTimeout(() => { timers.delete(id); if (running) f(); }, ms); timers.add(id); return id; };
  let yieldN = 0;
  // ?fast=1: no waiting at all, but yield to the event loop now and then so tests can poll window.__battle.
  const wait = ms => {
    if (FAST) return (++yieldN % 30 === 0) ? new Promise(r => setTimeout(r, 0)) : Promise.resolve();
    return new Promise(r => setTimeout(r, Math.max(0, ms * 0.75 / speedK())));
  };

  // ---------- visual state ----------
  const vis = new Proxy({}, { get(o, k) { if (!(k in o) && typeof k === 'string') { const u = b.unit(k); o[k] = { pose: 'idle', poseT: 0, dx: 0, alpha: u && (u.active || u.side === 'foe') ? 1 : 0, flash: 0, x: 0, y: 0, scale: 1, shake: 0 }; } return o[k]; } });
  for (const u of b.units) void vis[u.uid];
  let shakeT = 0, flashT = 0, targetSel = null, hoverUid = null, t0 = performance.now(), last = t0, frameN = 0;
  let layout = {}, drawnSet = new Set(), stilledN = 0, stripEase = 0, shownQueue = null;

  function computeLayout() {
    const { W, H } = V();
    const portrait = H > W;
    const bottomH = root.querySelector('.bt-bottom').offsetHeight || 170;
    let topH = 62;
    if (portrait) {
      // banner strip (eased so figures glide rather than jump) + the foe bar
      const bs = bannerEl.classList.contains('on') ? (bannerEl.offsetHeight || 0) + 6 : 0;
      stripEase = bs; // the foe bar sits straight under the banner (no overlap while it animates)
      bannerEl.style.top = topH + 'px';
      foebarEl.style.top = (topH + stripEase) + 'px';
      topH += stripEase + (foebarEl.offsetHeight || 0) + 4;
    }
    const feetY = H - bottomH - (portrait ? 18 : 12);
    const avail = Math.max(90, feetY - topH - (portrait ? 14 : 46));
    const s = Math.max(0.5, Math.min(portrait ? (W < 500 ? 0.98 : 1.1) : 1.05, avail / 175));
    const heroes = b.activeHeroes().sort((a, c) => a.slot - c.slot);
    const hs = portrait ? [[0.40, 0], [0.255, 14], [0.11, 28]] : [[0.31, 0], [0.19, 24], [0.09, 50]];
    const depthK = portrait ? Math.min(1, avail / 300) : 1;
    heroes.forEach((u, i) => { const v = vis[u.uid]; const [fx, dy0] = hs[i] || hs[0]; const dy = dy0 * depthK; v.x = W * fx; v.y = feetY - dy * s; v.scale = s * (1 - Math.min(dy, 120) / 600); });
    const foes = b.foes().filter(f => f.hp > 0 || vis[f.uid].alpha > 0.02);
    const n = foes.length;
    const fsl = portrait
      ? (n <= 1 ? [[0.73, 6]] : n === 2 ? [[0.64, 0], [0.86, 22]] : n === 3 ? [[0.60, 0], [0.90, 14], [0.75, 44]] : [[0.58, 0], [0.88, 10], [0.70, 40], [0.92, 60]])
      : (n <= 1 ? [[0.72, 10]] : n === 2 ? [[0.67, 28], [0.83, 0]] : n === 3 ? [[0.66, 34], [0.80, 0], [0.90, 60]] : [[0.62, 30], [0.74, 0], [0.86, 40], [0.93, 70]]);
    foes.forEach((u, i) => {
      const v = vis[u.uid]; const [fx, dy0] = fsl[Math.min(i, fsl.length - 1)]; const dy = dy0 * depthK;
      const sz = esize(u.look);
      const maxH = u.boss ? avail * 0.86 : 170 * s;
      const maxW = u.boss ? W * 0.42 : W * (portrait ? (n >= 3 ? 0.2 : 0.24) : 0.17);
      v.scale = Math.max(0.15, Math.min(u.boss ? 1.6 * s : s, maxH / Math.max(1, sz.h), maxW / Math.max(1, sz.w))) || 0.5;
      v.x = W * fx; v.y = feetY - dy * s;
    });
    layout = { W, H, portrait, feetY, topH, s, mini: !portrait && H <= 460 };
    root.classList.toggle('mini', layout.mini);
  }
  function esize(look) { try { const z = A.enemySize ? A.enemySize(look) : null; if (z && z.w > 0 && z.h > 0 && isFinite(z.w) && isFinite(z.h)) return z; } catch (e) { /* */ } return { w: 120, h: 140 }; }
  const unitBox = u => {
    const v = vis[u.uid];
    if (u.side === 'hero') { const h = 150 * v.scale, w = 70 * v.scale; return { x: v.x - w / 2, y: v.y - h, w, h }; }
    const sz = esize(u.look); const h = sz.h * v.scale, w = sz.w * v.scale; return { x: v.x - w / 2, y: v.y - h, w, h };
  };

  // ---------- render loop ----------
  function draw() {
    if (!running) return;
    requestAnimationFrame(draw);
    frameN++;
    if (FAST && frameN % 8) return; // fast mode: paint rarely
    try { paint(); } catch (e) { try { c2.restore(); c2.restore(); } catch (e2) { /* */ } if (!draw.warned) { draw.warned = true; console.warn('[battle] paint', e); } }
  }
  function paint() {
    const now = performance.now(); const dt = Math.min(0.1, (now - last) / 1000) * (FAST ? 4 : 1) * Math.min(2, settings.battleSpeed || 1); last = now;
    const t = (now - t0) / 1000;
    computeLayout();
    const { W, H, feetY } = layout;
    const k = canvas.width / W;
    c2.setTransform(k, 0, 0, k, 0, 0); c2.globalAlpha = 1; c2.globalCompositeOperation = 'source-over';
    c2.save();
    if (shakeT > 0) { shakeT -= dt; c2.translate((Math.random() - 0.5) * 10 * shakeT * 3, (Math.random() - 0.5) * 6 * shakeT * 3); }
    // backdrop: align its ground line to our feet line
    const gy = A.GROUND_Y(H);
    c2.save(); c2.translate(0, Math.min(0, feetY - gy));
    try { A.drawBackdrop(c2, enc.backdrop || 'fens', 0, W, H, t); } catch (e) { c2.fillStyle = '#141832'; c2.fillRect(0, 0, W, H); }
    c2.restore();
    // vignette + floor shade
    const g = c2.createLinearGradient(0, feetY - 40, 0, H); g.addColorStop(0, 'rgba(8,8,20,0)'); g.addColorStop(0.35, 'rgba(8,8,20,0.55)'); g.addColorStop(1, 'rgba(6,6,16,0.92)');
    c2.fillStyle = g; c2.fillRect(0, feetY - 40, W, H);
    if (b.finale) {
      const fr = b.foes().find(f => f.ai === 'firstringer'); const fx0 = fr ? vis[fr.uid].x : W * 0.7;
      const rg = c2.createRadialGradient(fx0, feetY * 0.55, 10, fx0, feetY * 0.55, Math.max(W, H) * 0.7);
      rg.addColorStop(0, `rgba(255,226,150,${0.28 + 0.08 * Math.sin(t * 2.4)})`); rg.addColorStop(0.5, 'rgba(240,200,120,0.10)'); rg.addColorStop(1, 'rgba(240,200,120,0)');
      c2.fillStyle = rg; c2.fillRect(0, 0, W, H);
      for (let i = 0; i < 14; i++) { const a = t * 0.3 + i * 0.45; const r = (t * 60 + i * 47) % (W * 0.6); c2.fillStyle = `rgba(255,236,180,${0.5 * (1 - r / (W * 0.6))})`; c2.beginPath(); c2.arc(fx0 + Math.cos(a) * r, feetY * 0.55 + Math.sin(a) * r * 0.5, 2.5, 0, Math.PI * 2); c2.fill(); }
    }
    // units (back to front)
    const list = b.units.filter(u => (u.side === 'hero' && u.active) || vis[u.uid].alpha > 0.01).sort((a, c) => vis[a.uid].y - vis[c.uid].y);
    const cur = b.current();
    drawnSet = new Set();
    for (const u of list) {
      try { drawUnit(u, dt, t, cur); if (vis[u.uid].alpha > 0.02) drawnSet.add(u.uid); } catch (e) { if (!drawUnit.warned) { drawUnit.warned = true; console.warn('[battle] drawUnit', u.look, e); } }
    }
    try { A.updateFx(dt); A.drawFx(c2); } catch (e) { /* */ }
    c2.restore();
    if (flashT > 0) { flashT -= dt; c2.fillStyle = `rgba(255,240,210,${Math.max(0, flashT) * 0.8})`; c2.fillRect(0, 0, W, H); }
    try { placePlates(); } catch (e) { console.warn('[battle] plates', e); }
  }
  const pos = v => (isFinite(v) && v > 0 ? v : 0.1);
  function drawUnit(u, dt, t, cur) {
    {
      const v = vis[u.uid];
      if (u.side === 'hero' && !u.active) { v.alpha = Math.max(0, v.alpha - dt * 4); if (v.alpha <= 0) return; }
      if (u.side === 'hero' && u.active && v.alpha < 1) v.alpha = Math.min(1, Math.max(0.05, v.alpha) + dt * 4);
      if (u.side === 'foe' && u.hp <= 0) v.alpha = Math.max(0, v.alpha - dt * (v.stilled ? 0.6 : 1.4));
      if (v.poseT > 0) { v.poseT -= dt; if (v.poseT <= 0) v.pose = 'idle'; }
      v.dx *= Math.pow(0.002, dt);
      const pose = u.hp <= 0 ? 'down' : (v.pose !== 'idle' ? v.pose : (b.has(u, 'guard') || b.has(u, 'cover') ? 'guard' : 'idle'));
      let x = v.x + v.dx + (v.shake > 0 ? Math.sin(t * 90) * 5 * v.shake : 0);
      if (u.side === 'hero' && u.hp <= 0) x = Math.max(x, 80 * v.scale + 8); // a fallen man lies down inside the frame
      if (v.shake > 0) v.shake = Math.max(0, v.shake - dt * 3);
      // shadow / selection ring
      const box = unitBox(u);
      const sel = targetSel && targetSel.valid.includes(u.uid);
      const hov = hoverUid === u.uid || (targetSel && targetSel.cursor === u.uid) || (targetSel && targetSel.all && sel);
      c2.save(); c2.globalAlpha = v.alpha * 0.55; c2.fillStyle = '#000';
      c2.beginPath(); c2.ellipse(x, v.y + 2, pos(box.w * 0.45), pos(8 * v.scale + 3), 0, 0, Math.PI * 2); c2.fill(); c2.restore();
      if (sel) {
        c2.save(); c2.globalAlpha = hov ? 0.95 : 0.45 + 0.2 * Math.sin(t * 6); c2.strokeStyle = hov ? '#ffe7a3' : '#e9c77b'; c2.lineWidth = hov ? 3 : 2;
        c2.beginPath(); c2.ellipse(x, v.y + 2, pos(box.w * 0.55 + 6), pos(12 * v.scale + 6), 0, 0, Math.PI * 2); c2.stroke(); c2.restore();
      }
      if (cur && cur.uid === u.uid && !b.over) {
        c2.save(); c2.globalAlpha = 0.7 + 0.3 * Math.sin(t * 5); c2.fillStyle = u.side === 'hero' ? '#ffd27a' : '#ff8a7a';
        const ay = box.y - 14 + Math.sin(t * 4) * 3; c2.beginPath(); c2.moveTo(x - 8, ay - 10); c2.lineTo(x + 8, ay - 10); c2.lineTo(x, ay); c2.closePath(); c2.fill(); c2.restore();
      }
      c2.save(); c2.globalAlpha = v.alpha;
      try {
        if (u.side === 'hero') A.drawFigure(c2, u.id, x, v.y, v.scale, { pose, t, facing: 1 });
        else {
          const air = b.tagsOf(u).includes('airborne') ? Math.sin(t * 2 + v.x) * 6 - 10 * v.scale : 0;
          if (DARK_BG.has(enc.backdrop)) { c2.shadowColor = 'rgba(200, 220, 255, 0.85)'; c2.shadowBlur = 10; }
          A.drawEnemy(c2, u.look, x, v.y + air, v.scale, { pose: u.hp <= 0 ? 'down' : (v.pose === 'attack' || v.pose === 'hurt' ? v.pose : 'idle'), t, facing: -1 });
        }
      } catch (e) { /* art may be mid-rewrite */ }
      if (v.flash > 0) { v.flash = Math.max(0, v.flash - dt * 4); }
      c2.restore();
    }
  }

  // ---------- nameplates + hit targets ----------
  const plates = {};
  function plateFor(u) {
    if (plates[u.uid]) return plates[u.uid];
    const p = el('div', 'bt-plate ' + (u.side === 'hero' ? 'hero' : 'foe') + (u.boss ? ' boss' : ''));
    const hit = el('button', 'bt-hit'); hit.setAttribute('aria-label', u.name);
    hit.onclick = e => { e.stopPropagation(); if (carried(e)) return; onUnitTap(u); };
    hit.onpointerenter = () => { hoverUid = u.uid; if (targetSel) targetSel.cursor = u.uid; };
    hit.onpointerleave = () => { if (hoverUid === u.uid) hoverUid = null; };
    platesEl.append(hit);
    if (u.side === 'foe') {
      p.innerHTML = `<div class="bt-pname"></div><div class="bt-pbar"><i></i></div><div class="bt-ptags"></div>`;
      p.setAttribute('role', 'button'); p.tabIndex = -1;
      p.onclick = e => { e.stopPropagation(); if (carried(e)) return; if (targetSel && targetSel.valid.includes(u.uid)) onUnitTap(u); else showFoeTip(u, p); };
      platesEl.append(p);
    }
    plates[u.uid] = { p, hit };
    return plates[u.uid];
  }
  function placePlates() {
    const placed = [];
    // While a banner is visible (incl. its fade), nameplates that would sit under it step aside or hide.
    let banR = null;
    if (bannerEl.classList.contains('on') || parseFloat(getComputedStyle(bannerEl).opacity) > 0.02) { const bs = bannerEl.firstElementChild; if (bs) { const r = bs.getBoundingClientRect(), rr = root.getBoundingClientRect(), sc = rr.width / layout.W || 1; banR = { l: (r.left - rr.left) / sc - 6, t: (r.top - rr.top) / sc - 4, w: r.width / sc + 12, h: r.height / sc + 8 }; placed.push(banR); } }
    for (const u of b.units) {
      const show = u.side === 'foe' ? (u.hp > 0 || vis[u.uid].alpha > 0.05) : u.active;
      const pl = plateFor(u);
      if (!show) { pl.p.style.display = 'none'; pl.hit.style.display = 'none'; continue; }
      const box = unitBox(u);
      pl.hit.style.display = ''; Object.assign(pl.hit.style, { left: box.x + 'px', top: box.y + 'px', width: box.w + 'px', height: box.h + 'px' });
      const tgt = targetSel && targetSel.valid.includes(u.uid);
      pl.hit.classList.toggle('targetable', !!tgt);
      if (u.side === 'foe' && layout.portrait) { pl.p.style.display = 'none'; continue; }
      if (u.side === 'foe') {
        pl.p.style.display = u.hp > 0 ? '' : 'none';
        const w = Math.max(150, Math.min(220, box.w));
        let top = Math.max(layout.topH + 4, box.y - (pl.p.offsetHeight || 52) - 4);
        let left = Math.max(4, Math.min(layout.W - w - 4, vis[u.uid].x - w / 2));
        const ph = pl.p.offsetHeight || 46;
        if (u.hp > 0) {
          // candidates: above the sprite, nudged sideways, then stacked; always inside the stage
          const minT = layout.topH + 2, maxT = Math.max(minT, layout.feetY - ph - 4);
          const clampL = l => Math.max(4, Math.min(layout.W - w - 4, l));
          const hits = (l, t) => placed.find(r => l < r.l + r.w && l + w > r.l && t < r.t + r.h && t + ph > r.t);
          const t0 = Math.min(maxT, Math.max(minT, top));
          const cands = [[left, t0]];
          for (const r of placed) cands.push([left, Math.min(maxT, r.t + r.h + 4)], [left, Math.max(minT, r.t - ph - 4)]);
          for (const d of [0.3, -0.3, 0.5, -0.5]) { cands.push([clampL(left + w * d), t0]); for (const r of placed) cands.push([clampL(left + w * d), Math.min(maxT, r.t + r.h + 4)]); }
          let best = cands.find(([l, t]) => t >= minT && t <= maxT && !hits(l, t)) || [left, t0];
          left = best[0]; top = best[1];
          placed.push({ l: left, t: top, w, h: ph });
        }
        Object.assign(pl.p.style, { left: left + 'px', top: top + 'px', width: w + 'px' });
        const under = banR && left < banR.l + banR.w && left + w > banR.l && top < banR.t + banR.h && top + ph > banR.t;
        pl.p.classList.toggle('bt-hidden', !!under);
      }
    }
  }
  // Elements someone in the company can actually bring (weakness chips for anything else stay hidden).
  const partyElems = (() => { const set = new Set(); for (const h of b.heroes()) for (const id of [...h.skills, h.attack, h.resMove]) { const e = SKILLS[id]?.elem; if (e === 'best') ['flame', 'frost', 'storm', 'tone'].forEach(x => set.add(x)); else if (e) set.add(e); } return set; })();
  const usableWeak = u => u.weak.filter(e => partyElems.has(e));
  const EXP_LABEL = { armored: 'ARMOR BROKEN', warded: 'WARD CRACKED', airborne: 'GROUNDED', hollow: 'STILLED' };
  function tagChips(u, compact) {
    return u.tags.map(tg => { const st = b.EXPOSE[tg]; const n = st && u.st[st] > 0 ? u.st[st] : 0;
      return n ? `<span class="bt-tag tag-${tg} exposed">✸<span>${compact ? EXP_LABEL[tg].split(' ').pop() : EXP_LABEL[tg]} ${n}</span></span>`
        : `<span class="bt-tag tag-${tg}">${TAG_INFO[tg].icon}<span>${TAG_INFO[tg].name}</span></span>`; }).join('')
      + (usableWeak(u).length ? `<span class="bt-weakgrp">${usableWeak(u).map(e => `<span style="color:${ELEM_INFO[e].color}">${ELEM_INFO[e].icon}</span>`).join('')}</span>` : '');
  }
  function refreshFoebar() {
    if (!layout.portrait) { foebarEl.hidden = true; return; }
    foebarEl.hidden = false;
    const foes = b.foes().filter(f => f.hp > 0); const tgw = telegraphs();
    const html = foes.map(u => `<button class="bt-fchip ${tgw[u.uid] ? 'warn' : ''} ${u.boss ? 'boss' : ''} ${targetSel && targetSel.valid.includes(u.uid) ? 'targetable' : ''} ${targetSel && targetSel.cursor === u.uid ? 'tcur' : ''}" data-uid="${u.uid}">
      <span class="bt-fname">${esc(u.name)}</span><span class="bt-pbar"><i style="width:${100 * u.hp / u.mhp}%"></i></span><span class="bt-ftags">${tagChips(u, true)}</span>${tgw[u.uid] ? `<span class="bt-warnline short" title="${esc(warnText(tgw[u.uid]))}">${esc(warnShort(tgw[u.uid]))}</span>` : ''}</button>`).join('');
    if (foebarEl.dataset.h !== html) {
      foebarEl.innerHTML = html; foebarEl.dataset.h = html;
      foebarEl.style.setProperty('--n', Math.max(1, foes.length));
      foebarEl.querySelectorAll('.bt-fchip').forEach(c => { c.onclick = e => { e.stopPropagation(); if (carried(e)) return; const u = b.unit(c.dataset.uid); if (!u) return; if (targetSel && targetSel.valid.includes(u.uid)) onUnitTap(u); else showFoeTip(u, c); }; });
    }
  }
  // Telegraphs: which foes have a big blow coming, its name, and how many of our turns before it lands.
  function telegraphs() {
    const out = {}; const q = shownQueue || b.queue(14); const cur = b.current();
    const order = uid => { const i = q.findIndex(x => x.uid === uid); return i < 0 ? 99 : i; };
    for (const f of b.livingFoes()) {
      if (!b.has(f, 'windup')) continue;
      // the engine's pending set is the single source of truth: these men each get one turn, then it lands
      const before = b.windPending(f).sort((a, c) => order(a) - order(c)).map(id => b.unit(id).name);
      const nsk = SKILLS[f.mem.windNext] || {}; const all = nsk.target === 'foes';
      const cov = b.windPending(f).map(id => b.unit(id)).find(h => h && h.skills.includes('cover') && !b.has(h, 'hushed'));
      out[f.uid] = { name: f.mem.windName || nsk.name || 'a heavy blow', heroTurns: before.length, before, all, coverer: cov ? cov.name : null, target: null, nowHero: cur && cur.side === 'hero' ? cur.name : null };
    }
    return out;
  }
  // Plain words: who still acts before the blow lands.
  // What actually helps against the coming blow, from the pending set (who can still act before it lands).
  function warnAdvice(w) {
    if (!w.all) return w.target ? ` — aimed at ${w.target}: he should Guard` : ' — one of you will take it: Guard';
    const hal = w.coverer; return hal ? ` — everyone should Guard, or ${hal}'s Stand Before shields the line` : ' — each man must Guard himself';
  }
  function whoList(a) { return a.length === 1 ? a[0] : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`; }
  function warnText(w) {
    const what = `⚠ ${w.name}${w.all ? ' hits the whole line' : ''}`;
    if (w.before == null) return `${what} soon${warnAdvice(w)}`;
    if (w.before.length === 0) return `${what} — it lands now`;
    return `${what} after ${whoList(w.before)} ${w.before.length === 1 ? 'acts' : 'act'}${warnAdvice(w)}`;
  }
  function warnShort(w) {
    const nm = w.name.replace(/^The /, '') + (w.all ? ' (all)' : '');
    if (w.before == null) return `⚠ ${nm}`;
    if (w.before.length === 0) return `⚠ ${nm} · now`;
    return `⚠ ${nm} · after ${w.before.join(', ')} · ${w.all ? (w.coverer ? `Guard / ${w.coverer} Stand Before` : 'all Guard') : 'Guard'}`;
  }
  function refreshPlates() {
    refreshFoebar();
    const tgMap = telegraphs();
    for (const u of b.foes()) {
      const pl = plateFor(u); if (u.side !== 'foe') continue;
      pl.p.querySelector('.bt-pname').textContent = u.name;
      const bar = pl.p.querySelector('.bt-pbar i'); bar.style.width = (100 * u.hp / u.mhp) + '%';
      const EXP_LABEL = { armored: 'ARMOR BROKEN', warded: 'WARD CRACKED', airborne: 'GROUNDED', hollow: 'STILLED' };
      const tags = u.tags.map(tg => { const st = b.EXPOSE[tg]; const n = st && u.st[st] > 0 ? u.st[st] : 0;
        return n ? `<button class="bt-tag tag-${tg} exposed" data-tip="st:${st}" aria-label="${EXP_LABEL[tg]}">✸<span>${EXP_LABEL[tg]} · ${n}</span></button>`
          : `<button class="bt-tag tag-${tg}" data-tip="tag:${tg}" aria-label="${TAG_INFO[tg].name}">${TAG_INFO[tg].icon}<span>${TAG_INFO[tg].name}</span></button>`; }).join('');
      const weak = usableWeak(u).map(e => `<span class="bt-weak" data-tip="weak:${e}" title="Weak to ${ELEM_INFO[e].name}" style="color:${ELEM_INFO[e].color}">${ELEM_INFO[e].icon}</span>`).join('');
      const st = Object.keys(u.st).filter(s => STATUS_INFO[s] && u.st[s] > 0 && !STATUS_INFO[s].exposure).map(s => `<span class="bt-st ${STATUS_INFO[s].bad ? 'bad' : ''}" data-tip="st:${s}" title="${STATUS_INFO[s].name}">${STATUS_INFO[s].icon}</span>`).join('');
      const html = (tgMap[u.uid] ? `<span class="bt-warnline">${esc(warnText(tgMap[u.uid]))}</span>` : '') + tags + (weak ? `<span class="bt-weakgrp" data-tip="weaklist" title="Weak to">${weak}</span>` : '') + st;
      const ptags = pl.p.querySelector('.bt-ptags'); if (ptags.dataset.h !== html) { ptags.innerHTML = html; ptags.dataset.h = html; }
    }
  }
  root.addEventListener('click', e => {
    const tEl = e.target.closest('[data-tip]');
    if (tEl && !targetSel && !e.target.closest('.bt-plate')) { showTip(tEl.dataset.tip, tEl); tipPinned = true; e.stopPropagation(); return; }
    if (!e.target.closest('.bt-tip')) { tipEl.hidden = true; tipPinned = false; }
  });
  let tipPinned = false;
  root.addEventListener('pointerover', e => { const tEl = e.target.closest('[data-tip]'); if (tEl && e.pointerType === 'mouse' && !tipPinned) showTip(tEl.dataset.tip, tEl); });
  root.addEventListener('pointerout', e => { const tEl = e.target.closest('[data-tip]'); if (tEl && e.pointerType === 'mouse' && !tipPinned) tipEl.hidden = true; });
  // Tag text that only names men who are actually with the party.
  function tagDesc(tg) {
    const T = TAG_INFO[tg]; const who = (G.party || []).includes(T.who); if (!who) return T.base;
    const benched = b.reserves().some(r => r.id === T.who && r.hp > 0);
    return benched ? `${T.base} ${T.answer} Swap in ${CHARS[T.who].name} (free).` : `${T.base} ${T.answer}`;
  }
  function showFoeTip(u, anchor) {
    const tags = b.tagsOf(u).map(tg => { const T = TAG_INFO[tg]; return `<div class="bt-tiprow"><b>${T.icon} ${T.name}</b> — ${esc(tagDesc(tg))}</div>`; }).join('');
    const weak = usableWeak(u).length ? `<div class="bt-tiprow">Weak to <b>${usableWeak(u).map(e => ELEM_INFO[e].icon + ' ' + ELEM_INFO[e].name).join(', ')}</b> (×1.5)</div>` : '';
    const res = u.resist.length ? `<div class="bt-tiprow">Resists ${u.resist.map(e => ELEM_INFO[e].name).join(', ')} (×0.5)</div>` : '';
    const st = Object.keys(u.st).filter(k => STATUS_INFO[k] && u.st[k] > 0).map(k => STATUS_INFO[k].icon + ' ' + STATUS_INFO[k].name).join(', ');
    tipPinned = true;
    placeTip(`<b class="bt-tipname">${esc(u.name)}</b> <span class="bt-tiphp">${u.hp}/${u.mhp}</span>${u.desc ? `<div class="bt-tipdesc">${esc(u.desc)}</div>` : ''}${tags}${weak}${res}${st ? `<div class="bt-tiprow">${st}</div>` : ''}<div class="bt-tipclose">${coarse ? 'Tap' : 'Click'} anywhere to close</div>`, anchor);
  }
  function placeTip(h, anchor) {
    tipEl.innerHTML = h; tipEl.hidden = false;
    const r = anchor.getBoundingClientRect(), rr = root.getBoundingClientRect(); const sc = rr.width / V().W || 1;
    const tw = Math.min(320, V().W - 16);
    tipEl.style.width = tw + 'px';
    const x = (r.left + r.width / 2 - rr.left) / sc, y = (r.bottom - rr.top) / sc;
    tipEl.style.left = Math.max(8, Math.min(V().W - tw - 8, x - tw / 2)) + 'px';
    const th = tipEl.offsetHeight || 120;
    const bottomTop = V().H - (root.querySelector('.bt-bottom').offsetHeight || 170);
    tipEl.style.top = Math.max(layout.topH || 60, Math.min(bottomTop - th - 4, y + 6)) + 'px';
  }
  function showTip(key, anchor) {
    const [kind, id] = key.split(':'); let h = '';
    if (kind === 'tag') { const T = TAG_INFO[id]; h = `<b>${T.icon} ${T.name}</b><br>${esc(tagDesc(id))}`; }
    else if (kind === 'weak') h = `<b>Weak to ${ELEM_INFO[id].name}</b><br>×1.5 damage`;
    else if (kind === 'st') { const S = STATUS_INFO[id]; h = `<b>${S.icon} ${S.name}</b><br>${esc(S.desc)}`; }
    else return;
    placeTip(h, anchor);
  }

  // ---------- party panel ----------
  const portraitCache = {};
  function portrait(id, size = 64) {
    const key = id + size;
    if (!portraitCache[key]) {
      const c = document.createElement('canvas'); c.width = size * 2; c.height = size * 2; const x = c.getContext('2d'); x.scale(2, 2);
      try { A.drawPortrait(x, id, 'neutral', 0, 0, size, {}); } catch (e) { x.fillStyle = CHARS[id]?.color || '#888'; x.fillRect(0, 0, size, size); }
      portraitCache[key] = c.toDataURL();
    }
    return portraitCache[key];
  }
  const enemyCache = {};
  function enemyIcon(look, size = 64) {
    if (!enemyCache[look]) {
      const c = document.createElement('canvas'); c.width = size * 2; c.height = size * 2; const x = c.getContext('2d'); x.scale(2, 2);
      const sz = esize(look); const sc = Math.min(size * 0.92 / sz.h, size * 0.92 / sz.w);
      try { A.drawEnemy(x, look, size / 2, size * 0.96, sc, { pose: 'idle', t: 0, facing: -1 }); } catch (e) { x.fillStyle = '#5a3d6b'; x.fillRect(8, 8, size - 16, size - 16); }
      enemyCache[look] = c.toDataURL();
    }
    return enemyCache[look];
  }
  function bar(cls, v, m, label) { return `<div class="bt-bar ${cls}" title="${label}"><i style="width:${m ? Math.max(0, Math.min(100, 100 * v / m)) : 0}%"></i></div>`; }
  function refreshParty() {
    const cur = b.current();
    const line = b.activeHeroes().sort((a, c) => a.slot - c.slot);
    const res = b.reserves();
    let h = '';
    for (const u of line) {
      const st = Object.keys(u.st).filter(s => STATUS_INFO[s] && u.st[s] > 0).map(s => `<span class="bt-st ${STATUS_INFO[s].bad ? 'bad' : ''}" data-tip="st:${s}">${STATUS_INFO[s].icon}</span>`).join('');
      const full = u.resonance >= 100;
      const tsel = targetSel && targetSel.valid.includes(u.uid);
      h += `<div class="bt-row ${cur && cur.uid === u.uid ? 'cur' : ''} ${u.hp <= 0 ? 'down' : ''} ${u.hp > 0 && u.hp < u.mhp * 0.3 ? 'low' : ''} ${tsel ? 'targetable' : ''} ${targetSel && targetSel.cursor === u.uid ? 'tcur' : ''}" data-uid="${u.uid}">
        <img class="bt-face" src="${portrait(u.id)}" alt="">
        <div class="bt-rmain"><div class="bt-rname"><b>${esc(u.name)}</b><span class="bt-sts">${st}</span></div>
        <div class="bt-hp"><span class="num">${u.hp}<small>/${u.mhp}</small></span>${bar('hp', u.hp, u.mhp, 'HP')}</div>
        <div class="bt-mprow"><span class="num mp">${u.mp}<small> MP</small></span>${bar('mp', u.mp, u.mmp, 'MP')}<span class="bt-reslab ${full ? 'full' : ''}" title="Resonance: ${esc(CHARS[u.id].resRule)}">♪</span>${bar('res' + (full ? ' full' : ''), u.resonance, 100, 'Resonance')}</div></div></div>`;
    }
    if (res.length) {
      h += `<div class="bt-reserve"><span class="lbl">Reserve</span>${res.map(u => `<span class="bt-rchip ${u.hp <= 0 ? 'down' : ''}" title="${esc(u.name)} ${u.hp}/${u.mhp}"><img src="${portrait(u.id, 40)}" alt=""><i style="width:${100 * u.hp / u.mhp}%"></i></span>`).join('')}</div>`;
    }
    partyEl.innerHTML = h;
    partyEl.querySelectorAll('.bt-row').forEach(r => { r.onclick = () => { const u = b.unit(r.dataset.uid); if (u) onUnitTap(u); }; });
  }

  // ---------- turn queue ----------
  let previewAction = null;
  function refreshQueue() {
    const n = layout.portrait ? 9 : 12;
    const base = b.queue(n);
    const q = previewAction ? b.queue(n, previewAction) : base; shownQueue = q;
    const cur = b.current();
    let nextSelf = -1;
    if (previewAction && cur) nextSelf = q.findIndex((x, i) => i > 0 && x.uid === cur.uid);
    const tq = telegraphs(); const warnSeen = new Set();
    qEl.innerHTML = q.map((x, i) => {
      const u = b.unit(x.uid);
      const w = tq[x.uid] && !warnSeen.has(x.uid) ? (warnSeen.add(x.uid), tq[x.uid]) : null;
      if (w) return `<div class="bt-chip ${u.side} warn ${i === 0 ? 'now' : ''}" title="${esc(warnText(w))}"><img src="${enemyIcon(u.look, 48)}" alt="${esc(u.name)}"><span class="bt-chipwarn">⚠</span></div>`;
      const img = u.side === 'hero' ? portrait(u.id, 48) : enemyIcon(u.look, 48);
      const moved = previewAction && base[i] && base[i].uid !== x.uid;
      return `<div class="bt-chip ${u.side} ${i === 0 ? 'now' : ''} ${i === nextSelf ? 'next' : ''} ${moved ? 'moved' : ''} ${targetSel && targetSel.valid.includes(u.uid) ? 'tgt' : ''}" title="${esc(u.name)}"><img src="${img}" alt="${esc(u.name)}">${i === 0 ? '<span class="now-l">NOW</span>' : ''}</div>`;
    }).join('');
    qEl.classList.toggle('preview', !!previewAction);
  }
  let refreshN = 0;
  function refreshAll(force) { if (FAST && !force && (++refreshN % 20)) return; refreshParty(); refreshPlates(); refreshQueue(); }

  // ---------- banners / hints ----------
  let bannerTimer = null;
  function banner(text, kind = 'act', ms = 900) {
    bannerEl.innerHTML = `<span class="bt-b ${kind}">${esc(text)}</span>`; bannerEl.classList.add('on');
    clearTimeout(bannerTimer); bannerTimer = later(() => bannerEl.classList.remove('on'), Math.max(300, ms / speedK()));
  }
  G.seen = G.seen || {};
  // First-time hints: one at a time, docked at the top of the bottom panel (never over the foes or the toggles).
  const hintQ = []; let hintOn = null, hintTimer = null;
  function hint(key, html) {
    if (FAST || G.seen['bhint_' + key] || hintQ.some(h => h.key === key) || hintOn?.key === key) return;
    hintQ.push({ key, html }); if (!hintOn) nextHint();
  }
  function nextHint() {
    clearTimeout(hintTimer); hintOn = hintQ.shift() || null;
    if (!hintOn) { hintsEl.hidden = true; hintsEl.innerHTML = ''; return; }
    G.seen['bhint_' + hintOn.key] = true;
    const htxt = typeof hintOn.html === 'function' ? hintOn.html() : hintOn.html; // built when shown, so it reflects the line as it is now
    hintsEl.innerHTML = `<div class="bt-htext">${htxt}</div><button class="bt-x" aria-label="Dismiss hint">✕</button>`;
    hintsEl.hidden = false;
    hintsEl.querySelector('.bt-x').onclick = e => { e.stopPropagation(); nextHint(); };
    hintTimer = later(nextHint, settings.auto ? 6000 : 16000);
  }

  // ---------- event playback ----------
  // numbers float above the head (beside it if that would leave the field), never over a face
  function numPos(u) { const bx = unitBox(u); const y = bx.y - 8; return y > (layout.topH || 60) + 20 ? { x: bx.x + bx.w / 2, y } : { x: u.side === 'foe' ? bx.x - 10 : bx.x + bx.w + 10, y: bx.y + bx.h * 0.25 }; }
  function center(u) { const bx = unitBox(u); return { x: bx.x + bx.w / 2, y: bx.y + bx.h * 0.45 }; }
  async function play(events) {
    for (const e of events) {
      switch (e.t) {
        case 'act': {
          const u = b.unit(e.uid); if (!u) break;
          const v = vis[u.uid];
          const phys = e.kind === 'phys';
          v.pose = u.side === 'hero' ? (phys ? 'attack' : e.kind === 'guard' ? 'guard' : 'cast') : 'attack'; v.poseT = 0.5;
          if (phys) v.dx = u.side === 'hero' ? 34 : -34;
          if (e.kind !== 'guard') banner(e.name, e.res || e.duet ? 'res' : u.side === 'foe' ? 'foe' : 'act', 1000);
          logLine(`<b class="${u.side}">${esc(u.name)}</b> ${e.kind === 'guard' ? 'guards' : '— ' + esc(e.name)}${e.targets.length === 1 && e.targets[0] !== u.uid ? ' → ' + esc(b.unit(e.targets[0])?.name || '') : ''}`);
          if (e.res || e.duet) {
            flashT = 0.35; sfx('resonance');
            const who = e.duet ? ['orrin', b.route] : [u.id];
            const ci = el('div', 'bt-cutin' + (e.duet ? ' duet' : ''), `<div class="bt-ciband">${who.map(id => `<img src="${portrait(id, 128)}" alt="">`).join('')}<div class="bt-cit"><small>${e.duet ? 'Duet' : 'Resonance'}</small>${esc(e.name.replace(/^Duet: /, ''))}</div></div>`);
            ci.style.animationDuration = Math.max(0.3, 1.5 / speedK()) + 's';
            root.append(ci); later(() => ci.remove(), Math.max(300, 1500 / speedK()));
            await wait(e.duet ? 1300 : 1000);
          }
          sfx(e.kind === 'guard' ? 'buff' : e.sfx);
          if (e.kind !== 'guard' && e.kind !== 'phys') {
            for (const tid of e.targets) { const t = b.unit(tid); if (!t) continue; const p = center(t); try { A.spawnFx(e.fx || ELEM_FX[e.elem] || 'sparkle', p.x, p.y, { elem: e.elem }); } catch (er) { /* */ } }
          }
          await wait(e.kind === 'guard' ? 200 : 340);
          break;
        }
        case 'dmg': {
          const u = b.unit(e.uid); if (!u) break; const p = center(u); const v = vis[u.uid];
          const src = b.unit(e.src);
          try {
            if (src && SKILLS && e.notes.indexOf('rust') < 0) A.spawnFx(src.side === 'hero' && !e.elem ? (src.id === 'jas' || src.id === 'lucan' ? 'slash' : 'hit') : (ELEM_FX[e.elem] || 'hit'), p.x, p.y, {});
            const top = numPos(u); A.spawnFx('number', top.x, top.y, { text: String(e.amount) + (e.crit ? '!' : ''), color: u.side === 'hero' ? '#ff9b8a' : e.weak ? '#ffe07a' : '#ffffff', big: e.crit || e.weak });
            const note = e.notes.filter(n => n !== 'exposed').map(n => NOTE_TEXT[n]).filter(Boolean)[0] || (e.notes.includes('exposed') ? NOTE_TEXT.exposed : null);
            if (note && src && src.side === 'hero') A.spawnFx('number', top.x, top.y - 30, { text: note, color: /!/.test(note) ? '#ffd27a' : '#b9c3d6', small: true });
          } catch (er) { /* */ }
          v.pose = 'hurt'; v.poseT = 0.35; v.shake = 1;
          if (e.crit) { shakeT = 0.25; sfx('crit'); } else sfx('hit');
          if (logLines.length) { logLines[logLines.length - 1] += ` <span class="dmg ${u.side === 'hero' ? 'hurt' : ''}">${e.amount}${e.weak ? '!' : ''}</span>`; renderIdle(); }
          refreshAll();
          await wait(260);
          break;
        }
        case 'miss': { const u = b.unit(e.uid); const p = center(u); try { A.spawnFx('number', p.x, p.y - 20, { text: u.id === 'jas' ? 'Dodged' : 'Miss', color: '#c9d3e8' }); } catch (er) { /* */ } sfx('miss'); vis[u.uid].dx = u.side === 'foe' ? 18 : -18; await wait(240); break; }
        case 'heal': { const u = b.unit(e.uid); const p = center(u); try { A.spawnFx('heal', p.x, p.y, {}); A.spawnFx('number', p.x, p.y - 20, { text: '+' + e.amount, color: '#8ef0a8' }); } catch (er) { /* */ } refreshAll(); await wait(200); break; }
        case 'mp': { const u = b.unit(e.uid); const p = center(u); try { A.spawnFx('number', p.x, p.y - 20, { text: '+' + e.amount + ' MP', color: '#8fc4ff' }); } catch (er) { /* */ } refreshAll(); await wait(160); break; }
        case 'status': {
          if (!e.on || ['guard', 'cover', 'windup'].includes(e.id) || STATUS_INFO[e.id]?.exposure) { refreshAll(); break; }
          const u = b.unit(e.uid); const p = center(u); const S = STATUS_INFO[e.id];
          try { A.spawnFx('number', p.x, p.y - 44, { text: (S?.bad ? '' : '+') + (S?.name || e.id), color: S?.bad ? '#d9a3ff' : '#a8e6ff', small: true }); } catch (er) { /* */ }
          if (e.id === 'hushed') sfx('hush');
          refreshAll(); await wait(120); break;
        }
        case 'delay': { const u = b.unit(e.uid); const p = center(u); try { A.spawnFx('number', p.x, p.y - 64, { text: 'Delayed', color: '#c6b6ff', small: true }); } catch (er) { /* */ } refreshQueue(); await wait(120); break; }
        case 'down': {
          const u = b.unit(e.uid); vis[u.uid].pose = 'down';
          if (e.stilled) { vis[u.uid].stilled = true; if (!u.boss) stilledN++; sfx('bell'); const p = center(u); try { A.spawnFx('sparkle', p.x, p.y, {}); A.spawnFx('number', p.x, p.y - 30, { text: 'Stilled', color: '#d8dde8', small: true }); } catch (er) { /* */ } if (logLines.length) { logLines[logLines.length - 1] += ' <span class="dmg">— stilled</span>'; renderIdle(); } }
          else sfx('down');
          refreshAll(); await wait(300); break;
        }
        case 'revive': { const u = b.unit(e.uid); vis[u.uid].pose = 'idle'; refreshAll(); await wait(200); break; }
        case 'swap': {
          const o = b.unit(e.out), i = b.unit(e.in); sfx('swap');
          vis[i.uid].alpha = 0.01; vis[o.uid].alpha = 0.99;
          banner(`${i.name} steps in for ${o.name}`, 'act', 900);
          refreshAll(); await wait(380); break;
        }
        case 'res': { const u = b.unit(e.uid); refreshParty(); if (e.full) { sfx('resonance'); banner(`${u.name}'s Resonance is full — ${CHARS[u.id].resName}!`, 'res', 1300); hint('res', `<b>Resonance</b> — each man's ♪ gauge fills his own way. ${esc(CHARS[u.id].name)}: ${esc(CHARS[u.id].resRule)} When full, use <b>Resonance</b> in his command menu.`); await wait(300); } break; }
        case 'text': { banner(e.text, e.kind === 'telegraph' ? 'warn' : e.kind === 'boss' ? 'boss' : 'info', e.kind === 'info' ? 1100 : 2600); await wait(e.kind === 'info' ? 500 : 1500); break; }
        case 'spawn': { const u = b.unit(e.uid); vis[u.uid].alpha = 1; sfx('bell'); refreshAll(); await wait(300); break; }
        case 'steal': { const u = b.unit(e.target); const p = center(u); const txt = e.item ? `Lifted: ${ITEMS[e.item].name}` : (e.empty ? 'Nothing to lift' : 'Missed the purse'); try { A.spawnFx('number', p.x, p.y - 40, { text: txt, color: e.item ? '#ffe07a' : '#c9d3e8', small: true }); } catch (er) { /* */ } sfx(e.item ? 'coin' : 'miss'); await wait(400); break; }
        case 'drop': break;
        case 'phase': {
          shakeT = 0.8; flashT = 0.9; sfx('bigbell');
          if (e.anchor) { try { audio.music('final2', { fade: 1.5 }); } catch (er) { /* */ } banner('✦ The Open Peal is in Orrin\'s command list — ring it.', 'res', 3000); hint('finale_anchor', '<b>✦ Open Peal</b> is now in Orrin\'s command list, and his MP is full. Ring it — it is the only thing that ends this.'); }
          else banner('The bell has cracked. It is drawing breath to unmake you — hold the line.', 'warn', 2600);
          await wait(900); break;
        }
        case 'weak': refreshPlates(); break;
        case 'expose': { const u = b.unit(e.uid); const p = center(u); try { A.spawnFx('sparkle', p.x, p.y, {}); A.spawnFx('number', p.x, p.y - 80, { text: { broken: 'ARMOR BROKEN!', wardcrack: 'WARD CRACKED!', grounded: 'GROUNDED!', stilled: 'STILLED!' }[e.status], color: '#ffd27a', big: true }); } catch (er) { /* */ } shakeT = 0.2; sfx('crit'); refreshAll(true); await wait(350); break; }
        case 'flee': banner('Away down the road!', 'info', 900); await wait(500); break;
        case 'end': break;
      }
    }
    refreshAll();
  }

  // ---------- player input ----------
  let pending = null; // {resolve, autoNow}
  let menuStack = [];
  let focusIdx = 0, panelT = 0, movedSinceRender = false, duetAnnounced = false;
  root.addEventListener('pointermove', e => { if (e.movementX || e.movementY) movedSinceRender = true; }, true);
  // A tap counts unless its finger went down before the panel it lands on was drawn (carry-through), or
  // it arrives within 150 ms of a redraw without any pointerdown we saw (synthetic double-fire).
  let downT = -1;
  root.addEventListener('pointerdown', () => { downT = performance.now(); }, true);
  const carried = e => !!(e && e.detail) && (downT < panelT || performance.now() - panelT < 150 && downT < 0);
  const tooSoon = () => false;

  function onUnitTap(u) {
    if (targetSel && targetSel.valid.includes(u.uid)) { const ts = targetSel; ts.done(ts.all ? 'all' : u.uid); return; }
    if (!targetSel && u.side === 'foe') {
      // tapping a foe outside target mode = quick attack when it's our turn
      if (pending && pending.unit && menuStack.length <= 1) quickAttack(u);
    }
  }
  function quickAttack(t) {
    const L = b.legalActions(pending.unit); if (!L.attack.targets.includes(t.uid)) return;
    finish({ type: 'attack', target: t.uid });
  }

  const logLines = [];
  function logLine(t) { logLines.push(t); if (logLines.length > 4) logLines.shift(); if (!pending) renderIdle(); }
  function renderIdle() {
    if (pending) return;
    cmdEl.classList.add('open');
    if (FAST) return;
    cmdEl.innerHTML = `<div class="bt-chead"><b>${settings.auto ? 'Auto-battle' : 'The fight'}</b>${settings.auto ? '<button class="bt-back bt-take">Take control</button>' : ''}</div><div class="bt-log">${logLines.map((l, i) => `<div class="${i === logLines.length - 1 ? 'last' : ''}">${l}</div>`).join('')}</div>`;
    const tk = cmdEl.querySelector('.bt-take'); if (tk) tk.onclick = e => { e.stopPropagation(); settings.auto = false; renderToggles(); saveSettings(); sfx('confirm'); renderIdle(); };
  }
  function finish(action) {
    if (!pending) return;
    const p = pending; pending = null; targetSel = null; previewAction = null; menuStack = [];
    sfx('confirm'); renderIdle();
    p.resolve(action);
  }

  function chooseTarget(u, targetType, targets, action) {
    // returns via action completion; sets targetSel
    if (targetType === 'self' || targetType === 'none') return finish({ ...action, target: u.uid });
    const all = targetType === 'foes' || targetType === 'allies';
    let valid = targets;
    if (all) valid = targetType === 'foes' ? b.livingFoes().map(f => f.uid) : b.activeHeroes().filter(h => h.hp > 0).map(h => h.uid);
    if (!valid.length) return;
    const def = targetType === 'foe' ? (bestFoe(u, action) || valid[0]) : targetType === 'ally' ? (sensibleAlly(u, action) || valid[0]) : valid[0];
    previewAction = { ...action, target: def };
    targetSel = { valid, all, cursor: def, done: tgt => finish({ ...action, target: tgt === 'all' ? 'all' : tgt }), action };
    pushMenu('target', { targetType, all });
  }
  // Default foe: the one this skill is the right answer for (the ✓ line), then the most damage, then lowest HP.
  function bestFoe(u, action) {
    const sk = action.type === 'item' ? null : b.skillOf(u, action); if (!sk) return null;
    const GOOD = ['pierce', 'cracked', 'downed', 'tone', 'sure', 'weak'];
    let best = null, bk = null;
    for (const f of b.livingFoes()) {
      const r = b.expect(u, f, sk); const good = r.notes.some(n => GOOD.includes(n)) ? 1 : 0;
      const key = [good, Math.round(r.dmg / 5), -f.hp / f.mhp];
      if (!bk || key[0] > bk[0] || (key[0] === bk[0] && (key[1] > bk[1] || (key[1] === bk[1] && key[2] > bk[2])))) { bk = key; best = f.uid; }
    }
    return best;
  }
  // Sensible default ally: cleanse → the afflicted (the Unnamed first); buffs → someone without it; heals → lowest HP%.
  function sensibleAlly(u, action) {
    const sk = action.type === 'item' ? ITEMS[action.item] : b.skillOf(u, action);
    const line = b.activeHeroes().filter(x => x.hp > 0);
    if (sk?.cleanse) {
      const order = ['unnamed', 'hushed', 'slow', 'rust'];
      for (const st of order) { const h = line.find(x => b.has(x, st)); if (h) return h.uid; }
    }
    if (sk && sk.kind === 'buff' && sk.status) { const st = sk.status[0].id; const h = line.filter(x => x !== u && !b.has(x, st)).sort((a, c) => c.str + c.mag - a.str - a.mag)[0]; if (h) return h.uid; }
    if (sk && sk.mpHeal && !sk.heal) { const h = line.filter(x => x.mmp).sort((a, c) => a.mp / a.mmp - c.mp / c.mmp)[0]; if (h) return h.uid; }
    return lowestAlly();
  }
  function lowestAlly() { const h = b.activeHeroes().filter(x => x.hp > 0).sort((a, c) => a.hp / a.mhp - c.hp / c.mhp)[0]; return h?.uid; }

  // Matchup lines for a skill vs the foes on the field — plain words, with the multiplier.
  const WEAPON = { atk_hammer: 'hammer', atk_warhammer: 'war-hammer', atk_knives: 'knives', atk_staff: 'staff', atk_bow: 'arrows' };
  function matchupHint(u, sk) {
    if (!sk || !(sk.kind === 'phys' || sk.kind === 'mag')) return sk?.hint ? `<span class="good">${esc(sk.hint)}</span>` : '';
    const what = WEAPON[Object.keys(SKILLS).find(k => SKILLS[k] === sk)] ? `${u.name}'s ${WEAPON[Object.keys(SKILLS).find(k => SKILLS[k] === sk)]}` : sk.name;
    const good = [], bad = [];
    for (const f of b.livingFoes()) {
      const r = b.expect(u, f, sk); const n = r.notes; const el = r.elem && ELEM_INFO[r.elem]?.name;
      if (n.includes('pierce')) good.push(`Breaks ${f.name}'s armor — full damage (not ×0.35)`);
      else if (n.includes('cracked')) good.push(`Cracks ${f.name}'s ward (×1.3)`);
      else if (n.includes('downed')) good.push(`Brings ${f.name} down out of the air (×1.5)`);
      else if (n.includes('tone')) good.push(`Tone bites the Hollow ${f.name} (×1.6)`);
      else if (n.includes('sure')) good.push(`Never misses swift ${f.name}`);
      if (n.includes('weak')) good.push(`${f.name} is weak to ${el} (×1.5)`);
      if (n.includes('armored')) bad.push(`${what} glance${/s$/.test(what) ? '' : 's'} off ${f.name}'s armor (×0.35)`);
      if (n.includes('warded') && sk.kind === 'phys') bad.push(`${what} glance${/s$/.test(what) ? '' : 's'} off ${f.name}'s ward (×0.4)`);
      if (n.includes('airborne')) bad.push(sk.sure ? `${f.name} is airborne: melee lands, but ×0.5` : `${f.name} is airborne: melee often misses (×0.5)`);
      if (n.includes('blunted')) bad.push(`${f.name}'s defence blunts hits that don't answer it (×0.55)`);
      if (n.includes('warded') && !(sk.kind === 'phys')) bad.push(`Only ${f.name}'s weakness (${(f.weak || []).map(e => ELEM_INFO[e]?.name).join('/')}) cracks its ward`);
      if (n.includes('hollow')) bad.push(`${f.name} is Hollow: only Tones bite (×0.6)`);
      if (n.includes('resist')) bad.push(`${f.name} resists ${el} (×0.5)`);
      if (sk.target === 'foe' && r.hit < 1 && !n.includes('airborne')) bad.push(`${f.name} is swift: may dodge (60%)`);
    }
    const lines = [...new Set(good)].slice(0, 2).map(t => `<span class="good">✓ ${esc(t)}</span>`).concat([...new Set(bad)].slice(0, good.length ? 1 : 2).map(t => `<span class="bad">✗ ${esc(t)}</span>`));
    return lines.join('<br>');
  }

  function speedWord(rank = 3) { return rank <= 2.5 ? '· quick (acts again sooner)' : rank >= 4 ? '· slow (next turn comes later)' : '· normal speed'; }
  function pushMenu(kind, data) { menuStack.push({ kind, data }); focusIdx = 0; panelT = performance.now(); renderMenu(); }
  function popMenu() {
    if (menuStack.length <= 1) return;
    const top = menuStack.pop();
    if (top.kind === 'target') { targetSel = null; previewAction = null; }
    focusIdx = 0; panelT = performance.now(); sfx('cancel'); renderMenu(); refreshAll(true);
  }

  function renderMenu() {
    const u = pending?.unit; if (!u) return;
    const L = b.legalActions(u);
    const top = menuStack[menuStack.length - 1];
    cmdEl.classList.add('open');
    let head = `<div class="bt-chead"><b>${esc(u.name)}</b><span class="bt-crole">${esc(CHARS[u.id].role)}</span></div>`;
    let items = []; // {label, sub, cls, disabled, on(), hover(), desc}
    const desc = d => d;
    if (top.kind === 'main') {
      const resSk = L.res && SKILLS[L.res.id];
      items = [
        { label: 'Attack', sub: '', on: () => chooseTarget(u, L.attack.target, L.attack.targets, { type: 'attack' }), hover: { type: 'attack', target: bestFoe(u, { type: 'attack' }) }, desc: `<b class="bt-dname">Attack</b> <span class="bt-dspd">${speedWord(SKILLS[u.attack].rank)}</span><br>` + esc(SKILLS[u.attack].desc) + (matchupHint(u, SKILLS[u.attack]) ? '<br>' + matchupHint(u, SKILLS[u.attack]) : '') },
        { label: 'Skills', sub: '', disabled: b.has(u, 'hushed'), on: () => pushMenu('skills'), desc: b.has(u, 'hushed') ? 'Hushed — no skills until it passes (or a cleanse).' : 'Use one of his skills.' },
        { label: 'Item', sub: '', disabled: !L.items.length, on: () => pushMenu('items'), desc: L.items.length ? 'Use something from the bag.' : 'The bag is empty.' },
        { label: 'Guard', sub: '', on: () => finish({ type: 'guard' }), hover: { type: 'guard' }, desc: 'Brace: half damage until his next turn. A quick action.' },
        { label: 'Swap', sub: '', disabled: !L.swaps.length, on: () => pushMenu('swap'), desc: L.swaps.length ? 'Free: send someone back and bring a reserve in. If he replaces whoever is acting, the new man acts at once.' : 'No one in reserve.' },
        { label: L.duet?.usable ? 'Duet ♥' : 'Resonance', cls: (L.res?.usable || L.duet?.usable) ? 'glow' : '', disabled: !(L.res?.usable || L.duet?.usable),
          on: () => { if (L.duet?.usable) pushMenu('res'); else chooseTarget(u, L.res.target, L.res.targets, { type: 'res' }); },
          desc: resSk ? `<b>${esc(resSk.name)}</b>: ${esc(resSk.desc)} ${L.duet?.usable ? `<br><b>${esc(SKILLS[L.duet.id].name)}</b> is ready.` : ''}<br><i>${esc(CHARS[u.id].resRule)}</i> (${Math.round(u.resonance)}%)` : '' },
        ...(L.skills.find(x => x.id === 'peal_open' && x.usable) ? [{ label: '✦ Open Peal', cls: 'glow finale', on: () => finish({ type: 'skill', skill: 'peal_open', target: 'all' }), hover: { type: 'skill', skill: 'peal_open', target: 'all' }, desc: `<b class="bt-dname">The Open Peal</b> <span class="bt-dspd">· free, once</span><br>${esc(SKILLS.peal_open.desc)}` }] : []),
        { label: 'Flee', sub: '', disabled: !L.flee, on: () => finish({ type: 'flee' }), desc: L.flee ? 'Always works. No reward.' : 'No running from this one.' },
      ];
    } else if (top.kind === 'skills') {
      items = L.skills.map(s => { const sk = SKILLS[s.id]; return {
        label: sk.name, sub: sk.mp ? `${sk.mp} MP` : '', disabled: !s.usable,
        on: () => chooseTarget(u, s.target, s.targets, { type: 'skill', skill: s.id }),
        hover: { type: 'skill', skill: s.id, target: s.target === 'foe' ? bestFoe(u, { type: 'skill', skill: s.id }) : s.target === 'ally' ? lowestAlly() : 'all' },
        desc: `<b class="bt-dname">${esc(sk.name)}</b>${sk.mp ? ` <span class="bt-dmp">${sk.mp} MP</span>` : ''} <span class="bt-dspd">${speedWord(sk.rank)}</span><br>${esc(sk.desc)} ${matchupHint(u, sk) ? '<br>' + matchupHint(u, sk) : ''} ${s.reason ? `<br><span class="bad">${esc(s.reason)}</span>` : ''}` }; });
      items.push({ label: '‹ Back', cls: 'back', on: () => popMenu(), desc: '' });
    } else if (top.kind === 'items') {
      items = L.items.map(it => ({ label: ITEMS[it.id].name, sub: `×${it.count}`, disabled: !it.usable,
        on: () => chooseTarget(u, it.target, it.targets, { type: 'item', item: it.id }), hover: { type: 'item', item: it.id, target: u.uid }, desc: esc(ITEMS[it.id].desc) }));
      items.push({ label: '‹ Back', cls: 'back', on: () => popMenu(), desc: '' });
    } else if (top.kind === 'swap') {
      const outs = b.activeHeroes().sort((a, c) => a.slot - c.slot);
      for (const o of outs) for (const r of b.reserves().filter(x => x.hp > 0)) {
        items.push({ label: `${r.name} in for ${o.name}`, sub: `${r.hp} HP · ${r.mp} MP`, on: () => finish({ type: 'swap', out: o.uid, in: r.uid }), hover: { type: 'swap', out: o.uid, in: r.uid },
          desc: `<b>${esc(r.name)}</b> (HP ${r.hp}/${r.mhp}, MP ${r.mp}/${r.mmp}) replaces <b>${esc(o.name)}</b> (HP ${o.hp}/${o.mhp}).<br>${esc(CHARS[r.id].blurb)}${o === u ? ' <b>He acts at once.</b>' : ''}` });
      }
      items.push({ label: '‹ Back', cls: 'back', on: () => popMenu(), desc: '' });
    } else if (top.kind === 'res') {
      const partner = b.route === 'none' ? 'the company' : (CHARS[b.route]?.name || b.route);
      items = [{ label: SKILLS[L.res.id].name, sub: `${Math.round(u.resonance)}%`, disabled: !L.res.usable, on: () => chooseTarget(u, L.res.target, L.res.targets, { type: 'res' }), desc: esc(SKILLS[L.res.id].desc) + (L.res.usable ? '' : '<br><span class="bad">Needs a full gauge.</span>') },
        { label: `Duet — Orrin & ${partner}`, sub: SKILLS[L.duet.id].name.replace('Duet: ', ''), cls: 'glow duet', on: () => finish({ type: 'duet', target: 'all' }), desc: `<b class="bt-dname">${esc(SKILLS[L.duet.id].name)}</b> <span class="bt-dspd">· uses both gauges (each ≥50%)</span><br>${esc(SKILLS[L.duet.id].desc)}` },
        { label: '‹ Back', cls: 'back', on: () => popMenu(), desc: '' }];
    } else if (top.kind === 'target') {
      const ts = targetSel;
      const ask = ts.action; const askSk = ask.type === 'item' ? null : b.skillOf(u, ask); const askIt = ask.type === 'item' ? ITEMS[ask.item] : null;
      const askName = askSk ? (ask.type === 'attack' ? 'Attack' : askSk.name) : askIt?.name || '';
      const tdesc = askSk ? `<b class="bt-dname">${esc(askName)}</b>${askSk.mp ? ` <span class="bt-dmp">${askSk.mp} MP</span>` : ''}<br>${esc(askSk.desc || '')}${matchupHint(u, askSk) ? '<br>' + matchupHint(u, askSk) : ''}` : askIt ? `<b class="bt-dname">${esc(askIt.name)}</b><br>${esc(askIt.desc)}` : '';
      head = `<div class="bt-chead"><b>${esc(askName)}: choose ${ts.all ? 'targets' : 'a target'}</b><span class="bt-crole">${coarse ? 'Tap a foe or a name below' : 'Click, or ← → and Enter · Esc: back'}</span></div>`;
      if (ts.all) items = [{ label: top.data.targetType === 'foes' ? 'All foes' : 'Whole line', cls: 'glow', on: () => ts.done('all'), desc: tdesc }];
      else items = ts.valid.map(uid => { const t = b.unit(uid); return { label: t.name, sub: `${t.hp}/${t.mhp}`, uid, on: () => ts.done(uid), desc: tdesc }; });
      items.push({ label: '‹ Back', cls: 'back', on: () => popMenu(), desc: '' });
    }
    const listCls = top.kind === 'main' ? 'main' : 'list';
    if ((layout.portrait || layout.mini) && top.kind === 'main') head = '';
    items = items.filter(it => it.cls !== 'back');
    if (menuStack.length > 1 && (layout.portrait || layout.mini)) { head = top.kind === 'target' ? head : ''; items.unshift({ label: '‹ Back', cls: 'back', on: () => popMenu(), desc: '' }); }
    else if (menuStack.length > 1) head = head.replace(/<\/div>$/, '<button class="bt-back" aria-label="Back">‹ Back</button></div>');
    movedSinceRender = false;
    cmdEl.innerHTML = head + `<div class="bt-clist ${listCls}"></div><div class="bt-desc"></div>`;
    const backBtn = cmdEl.querySelector('.bt-back'); if (backBtn) backBtn.onclick = e => { e.stopPropagation(); if (carried(e)) return; popMenu(); };
    const list = cmdEl.querySelector('.bt-clist'), descEl = cmdEl.querySelector('.bt-desc');
    if (items[0]?.cls === 'back' && focusIdx === 0 && items.length > 1 && top.kind !== 'target') focusIdx = 1;
    const btns = items.map((it, i) => {
      const bt = el('button', 'bt-cbtn ' + (it.cls || ''), `<span>${esc(it.label)}</span>${it.sub ? `<small>${esc(it.sub)}</small>` : ''}`);
      if (it.disabled) bt.classList.add('dis');
      bt.onclick = e => { e.stopPropagation(); if (carried(e)) return; if (it.disabled) { sfx('cancel'); descEl.innerHTML = it.desc || ''; return; } it.on(); };
      const hv = () => { focusIdx = i; markFocus(); };
      bt.onpointerenter = e => { if (e.pointerType === 'mouse' && !movedSinceRender) return; hv(); }; bt.onfocus = hv;
      list.append(bt); return bt;
    });
    function markFocus() {
      btns.forEach((bt, j) => bt.classList.toggle('focus', j === focusIdx));
      const it = items[focusIdx]; if (!it) return;
      descEl.innerHTML = it.desc || '';
      if (top.kind === 'target') { if (it.uid && targetSel) { targetSel.cursor = it.uid; previewAction = { ...targetSel.action, target: it.uid }; } }
      else previewAction = it.hover && !it.disabled ? it.hover : null;
      refreshQueue(); refreshParty();
    }
    renderMenu.move = d => {
      const cols = top.kind === 'main' ? (layout.portrait ? 4 : 4) : 2;
      if (d === 'left') focusIdx = Math.max(0, focusIdx - 1);
      if (d === 'right') focusIdx = Math.min(btns.length - 1, focusIdx + 1);
      if (d === 'up') focusIdx = Math.max(0, focusIdx - cols);
      if (d === 'down') focusIdx = Math.min(btns.length - 1, focusIdx + cols);
      sfx('cursor'); markFocus(); btns[focusIdx]?.scrollIntoView({ block: 'nearest' });
    };
    renderMenu.confirm = () => btns[focusIdx]?.click();
    if (top.kind === 'target' && targetSel) { const i = items.findIndex(x => x.uid === targetSel.cursor); if (i >= 0) focusIdx = i; }
    markFocus();
  }

  onKey = function (e) {
    if (!running) return;
    const k = e.key;
    const map = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'left', d: 'right', w: 'up', s: 'down', Enter: 'confirm', ' ': 'confirm', z: 'confirm', Escape: 'cancel', x: 'cancel', Backspace: 'cancel' };
    const act = map[k];
    if (resultsKey && (act === 'confirm' || act === 'cancel')) { e.preventDefault(); e.stopImmediatePropagation(); resultsKey(); return; }
    if (!act) { if (k === 'Escape' || k === 'm' || k === 'M' || k === 'Tab') { e.preventDefault(); e.stopImmediatePropagation(); } return; }
    e.preventDefault(); e.stopImmediatePropagation();
    if (!pending) return;
    if (act === 'cancel') { popMenu(); return; }
    if (act === 'confirm') { renderMenu.confirm && renderMenu.confirm(); return; }
    renderMenu.move && renderMenu.move(act);
  };
  window.addEventListener('keydown', onKey, true);
  let resultsKey = null;

  function playerChoose(u) {
    return new Promise(resolve => {
      pending = { unit: u, resolve, autoNow: () => finish(chooseAutoAction(b, u)) };
      refreshAll(true);
      menuStack = [{ kind: 'main' }]; focusIdx = 0; panelT = performance.now(); renderMenu();
      if (!duetAnnounced && b.legalActions(u).duet?.usable) { duetAnnounced = true; hint('duetready', b.route === 'none' ? '<b>All Together</b> is ready — Orrin and the two beside him can ring as one. Press <b>Duet ♥</b>.' : `<b>A Duet is ready</b> — Orrin and ${esc(CHARS[b.route]?.name || '')} together. Press <b>Duet ♥</b>.`); banner(b.route === 'none' ? 'Duet ready — All Together' : `Duet ready — Orrin & ${CHARS[b.route]?.name || ''}`, 'res', 1800); }
      if (b.route && b.route !== 'none' && (u.id === 'orrin')) { const p = b.reserves().find(r => r.id === b.route && r.hp > 0); if (p && u.resonance >= 50 && p.resonance >= 50) hint('duetbench', `<b>A Duet is ready</b> — but ${esc(p.name)} is in reserve. <b>Swap</b> him onto the line, then use <b>Resonance ♥</b>.`); }
      if (b.route === 'none' && u.id === 'orrin' && b.legalActions(u).duet?.usable) hint('duetall', '<b>All Together</b> is ready — Orrin and the two beside him can ring as one. Find it under <b>Resonance ♥</b>.');
      if (u.id === 'hal' && !b.livingFoes().some(f => b.tagsOf(f).includes('armored'))) hint('halcover', '<b>No armor to break here.</b> Hal is most useful with <b>Stand Before</b>: until his next turn he takes the single blows meant for the others, braced, and softens blows on the whole line.');
      const fullMan = b.activeHeroes().find(h => h.resonance >= 100);
      if (fullMan) hint('res', `<b>Resonance</b> — each man's ♪ gauge fills his own way. ${esc(fullMan.name)}'s is full: use <b>Resonance</b> in his command menu for ${esc(CHARS[fullMan.id].resName)}.`);
      if (b.reserves().length && b.turn > 1) hint('swap', `<b>Swapping is free.</b> Use <b>Swap</b> to bring a reserve in — if you swap out the man whose turn it is, the newcomer acts at once. Match the man to the foe.`);
    });
  }

  // ---------- resize / rotation: recompute everything from the current view ----------
  function relayout() {
    if (!running) return;
    try {
      const { W } = V(); const rw = root.getBoundingClientRect().width || W; const sc = rw / W || 1;
      root.style.setProperty('--mf', Math.max(12, Math.ceil(12.5 / sc)) + 'px'); // ≥12px effective text
      root.classList.toggle('portrait', V().H > V().W);
      root.classList.toggle('compact', sc < 0.95);
      computeLayout(); placePlates(); refreshAll(true);
      tipEl.hidden = true;
      if (pending) renderMenu(); else renderIdle();
    } catch (e) { console.warn('[battle] relayout', e); }
  }
  onResize = () => { relayout(); setTimeout(relayout, 150); setTimeout(relayout, 500); };
  window.addEventListener('resize', onResize); window.addEventListener('orientationchange', onResize);

  // ---------- intro ----------
  window.__battle = { get over() { return b.over; }, summary: () => b.summary(), battle: b, drawn: () => [...drawnSet] };
  relayout();
  requestAnimationFrame(draw);
  await wait(200);
  if (settings.auto && !FAST) { banner('Auto-battle is ON — tap AUTO (top right) to take control', 'info', 2200); await wait(900); }
  const introOk = enc.intro && !Object.keys(CHARS).some(id => !(G.party || []).includes(id) && enc.intro.includes(CHARS[id].name));
  if (introOk) { banner(enc.intro, enc.boss ? 'boss' : 'info', 3200); await wait(enc.boss ? 1600 : 900); }
  hint('queue', coarse ? `<b>Turn order</b> — the strip at the top shows who acts next. While you choose a target it previews the new order: quick actions come round sooner.` : `<b>Turn order</b> — the strip at the top shows who acts next. Hover or pick an action to preview the new order: quick actions come round sooner.`);
  const tagged = b.livingFoes().find(f => f.tags.length);
  if (tagged && b.reserves().some(r => r.id === TAG_INFO[tagged.tags[0]].who && r.hp > 0)) hint('swap', `<b>Swapping is free.</b> Use <b>Swap</b> to bring a reserve in — if you swap out the man whose turn it is, the newcomer acts at once. Match the man to the foe.`);
  if (tagged) { const tg = tagged.tags[0]; hint('tag_' + tg, () => `<b>${TAG_INFO[tg].icon} ${TAG_INFO[tg].name}</b> — ${esc(tagDesc(tg))} ${coarse ? 'Tap' : 'Click'} a foe's name for details.`); }

  // ---------- main loop ----------
  let guard = 0;
  while (!b.isOver() && guard++ < 2000) {
    const u = b.current(); if (!u) break;
    refreshAll();
    let ev;
    if (u.side === 'foe') {
      await wait(260);
      ev = b.act(chooseEnemyAction(b, u));
    } else {
      let a;
      if (settings.auto) { await wait(220); a = chooseAutoAction(b, u); }
      else a = await playerChoose(u);
      ev = b.act(a);
    }
    await play(ev);
    await wait(120);
  }
  const result = b.isOver() || 'lose';

  // ---------- results ----------
  const out = settleBattle(G, b, result, { grantXp, grantChimes, computeStats });
  if (result === 'win') {
    for (const u of b.activeHeroes()) if (u.hp > 0) { vis[u.uid].pose = 'victory'; vis[u.uid].poseT = 99; }
    sfx('bigbell');
    if (enc.outro) { banner(enc.outro, 'boss', 2600); await wait(1400); }
    if (!enc.final) await showResults(out); // the Open Peal is the end of the final fight
    else await wait(1200);
  } else if (result === 'lose') {
    banner('The Hush closes in…', 'warn', 1800); await wait(1500);
  } else { await wait(300); }

  window.__battle = { over: result, summary: () => ({ ...b.summary(), over: result }) };
  return result;

  function chimeNote() {
    if (!canSpend()) return '';
    const total = (G.party || []).reduce((a, id) => a + (G.chars[id]?.chimes || 0), 0);
    const seen = G.seen.chimeNote; const ch = G.chapter || 0;
    const btn = '<button class="bt-cbtn bt-rspend">Let the bells choose</button>';
    if (!seen) { G.seen.chimeNote = { ch, total }; return `<p class="bt-rnote chimes">Chimes are earned by levelling. Spend them in the menu's Carillon to learn skills — or let the bells choose.</p>${btn}`; }
    if (seen.ch === ch && total < seen.total + 3) return btn; // keep the button, skip the nag
    G.seen.chimeNote = { ch, total };
    return `<p class="bt-rnote chimes">${total} unspent Chimes — the Carillon has bells you can ring.</p>${btn}`;
  }
  function canSpend() { return (G.party || []).some(id => G.chars[id] && nextNodes(G, id).some(n => n && n.cost <= (G.chars[id].chimes || 0))); }
  function showResults(out) {
    return new Promise(resolve => {
      const ups = {}; for (const x of out.ups) ups[x.id] = x.lv;
      hintQ.length = 0; hintOn = null; clearTimeout(hintTimer); hintsEl.hidden = true; tipEl.hidden = true;
      clearTimeout(bannerTimer); bannerEl.classList.remove('on'); bannerEl.innerHTML = ''; root.classList.add('results');
      const box = el('div', 'bt-results');
      const items = Object.entries(out.items).map(([k, n]) => `<li>${esc(ITEMS[k]?.name || k)} ×${n}</li>`).join('');
      box.innerHTML = `<div class="bt-rpanel"><h2>Victory</h2>
        ${stilledN ? `<p class="bt-rnote">${stilledN === 1 ? 'One of the forgotten was' : `${stilledN} of the forgotten were`} stilled — gently, and not for ever.</p>` : ''}<div class="bt-rgrid"><div><span>XP</span><b>${out.xp}</b></div><div><span>Coin</span><b>${out.coin}</b></div>${out.chimes ? `<div><span>Chimes</span><b>+${out.chimes}</b><small class="bt-rbreak">${[out.ups.length ? `${out.ups.length} level-up${out.ups.length === 1 ? '' : 's'}` : '', out.chimes - out.ups.length > 0 ? `${out.chimes - out.ups.length} boss bonus` : ''].filter(Boolean).join(' + ')}</small></div>` : ''}</div>
        ${items ? `<ul class="bt-ritems">${items}</ul>` : ''}
        <div class="bt-rmen">${(G.party || []).map(id => { const c = G.chars[id]; if (!c) return ''; return `<div class="bt-rman ${ups[id] ? 'up' : ''}"><img src="${portrait(id, 48)}" alt=""><b>${esc(CHARS[id].name)}</b><span>Lv ${c.lv}${ups[id] ? ' ▲' : ''}</span>${ups[id] ? '<em>Level up! +Chime</em>' : ''}</div>`; }).join('')}</div>
        ${chimeNote()}
        <button class="bt-cbtn glow bt-rgo">Continue</button></div>`;
      root.append(box);
      if (out.ups.length) sfx('levelup');
      const done = () => { resultsKey = null; box.remove(); resolve(); };
      box.querySelector('.bt-rgo').onclick = done;
      const shownAt = performance.now();
      box.addEventListener('click', e => { if (e.target.closest('.bt-rspend')) return; if (performance.now() - shownAt > 800 && resultsKey === done) done(); });
      const sp = box.querySelector('.bt-rspend');
      if (sp) sp.onclick = e => { e.stopPropagation(); const n = autoSpend(G); sfx(n ? 'bell' : 'cancel'); sp.disabled = true; sp.textContent = n ? `${n} bell${n === 1 ? '' : 's'} rung` : 'Nothing to ring yet'; const note = box.querySelector('.bt-rnote.chimes'); if (note && !canSpend()) note.remove(); };
      resultsKey = done;
      if (settings.auto || FAST) later(() => { if (resultsKey === done) done(); }, FAST ? 20 : 2600);
      setTimeout(() => box.querySelector('.bt-rgo').focus(), 50);
    });
  }
  } finally {
    if (enc.boss && !FAST && !autoTouched) settings.auto = prevAuto;
    if (onKey) window.removeEventListener('keydown', onKey, true);
    if (onResize) { window.removeEventListener('resize', onResize); window.removeEventListener('orientationchange', onResize); }
    // fade the battle away, then leave nothing behind: no DOM, no timers, no fx, no painted stage
    if (!FAST && root.isConnected) { root.style.transition = 'opacity 0.25s'; root.style.opacity = '0'; await new Promise(r => setTimeout(r, 260)); }
    running = false;
    for (const id of timers) clearTimeout(id); timers.clear();
    root.remove();
    try { if (A.clearFx) A.clearFx(); else A.updateFx(1e6); } catch (e) { /* */ }
    try { c2.setTransform(1, 0, 0, 1, 0, 0); c2.clearRect(0, 0, canvas.width, canvas.height); } catch (e) { /* */ }
    if (window.__battle && window.__battle.battle === b) window.__battle = { over: b.over || 'aborted', summary: () => b.summary() };
  }
}
