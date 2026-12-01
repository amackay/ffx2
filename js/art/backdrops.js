// Parallax paper-cut backdrops. Static layers are cached per (id,w,h,scale) as seamless tiles;
// only small animated touches (lamps, fog, snow, smoke, banners, stars) are drawn live.
import { TAU, rng, hashStr, mix, shade, rgba, makeCanvas, glow, glowSprite, ellipse, circle, poly, lin, rad, clamp, arcS, ellS, fin, guarded } from './util.js';

export const BACKDROP_IDS = ['title', 'caldmere', 'caldmere_square', 'foundry', 'fens', 'fens_shrine', 'lanthorn', 'archive',
  'stair', 'highchoir', 'hushed', 'hushed_shrine', 'mouth', 'lastbell', 'camp', 'night_sky', 'epilogue_dawn',
  'camp_fens', 'camp_lanthorn', 'camp_stair', 'camp_hushed', 'camp_mouth',
  'farmhouse', 'threshold', 'reading_room', 'choir_office', 'brandt_kitchen', 'barge_deck', 'foundry_home', 'camp_dawn',
  'eve_hollow', 'eve_rocks', 'eve_grass', 'eve_grass_laid', 'eve_ledge', 'lanthorn_dawn', 'inn_lamp'];
export const GROUND_Y = h => h * 0.78;

const TW = 1600;          // tile width of every parallax layer (logical px)
const PAD = 6;            // tiles are rendered a little wider and overlapped to avoid seams
const cache = new Map();  // LRU of built scenes
const MAX_CACHE = 4;

// ---------------------------------------------------------------- engine
function renderScale(ctx) {
  try { const m = ctx.getTransform(); return clamp(Math.round(Math.hypot(m.a, m.b) * 4) / 4, 1, 2); } catch (e) { return 1; }
}
// Free an evicted scene's bitmaps now rather than at the next GC: iOS Safari caps the total canvas memory
// of a page (a few hundred MB) and counts unreachable-but-uncollected canvases against it.
function releaseScene(s) {
  const drop = cv => { if (cv && cv.width) { cv.width = 0; cv.height = 0; } };
  drop(s.sky); for (const P of s.parts) drop(P.img);
}
function getScene(ctx, id, w, h) {
  const sc = renderScale(ctx);
  const key = id + '|' + w + '|' + h + '|' + sc;
  let s = cache.get(key);
  if (s) { cache.delete(key); cache.set(key, s); return s; }
  s = build(id, w, h, sc);
  if (s.lost) {
    // the browser refused a canvas (over its memory cap): drop every cached scene and rebuild at 1x
    releaseScene(s);
    for (const o of cache.values()) releaseScene(o);
    cache.clear();
    s = build(id, w, h, 1);
  }
  cache.set(key, s);
  while (cache.size > MAX_CACHE) { const k = cache.keys().next().value; releaseScene(cache.get(k)); cache.delete(k); }
  return s;
}
const ctx2d = cv => (cv && cv.getContext('2d')) || null;
function build(id, w, h, sc) {
  const def = SCENES[id] || SCENES.fens;
  const gy = Math.round(GROUND_Y(h));
  const env = { w, h, gy, id };
  const seed = hashStr(id);
  let lost = false;
  let sky = makeCanvas(w * sc, h * sc);
  if (sky) { const c = ctx2d(sky); if (c) { c.scale(sc, sc); def.sky(c, env, rng(seed)); } else { lost = true; sky = null; } }
  const parts = [];
  let n = 0;
  const layers = def.layers(env);
  // with an opaque ground layer in the scene, far layers never show below the ground line: trim them there
  const hasGround = layers.some(L => L && L.ground);
  let onlyFixedSoFar = true;
  for (const L of layers) {
    n++;
    if (!L) continue;
    if (L.live) { parts.push({ live: L.live, p: L.p || 0 }); onlyFixedSoFar = false; continue; }
    const top = clamp(Math.floor(gy - L.top), 0, h);
    const bot = L.bottom != null ? clamp(Math.ceil(gy + L.bottom), top + 1, h) : (hasGround && !L.ground && !L.fixed && L.p < 1) ? clamp(gy + 2, top + 1, h) : h;
    const cw = L.fixed ? w : TW + PAD;
    let cv = L.itemsOnly ? makeCanvas(1, 1) : makeCanvas(cw * sc, (bot - top) * sc);
    const items = [];
    const c = ctx2d(cv);
    if (cv && !c) { lost = true; cv = null; }
    if (c) {
      c.scale(sc, sc); c.translate(0, -top);
      const R = rng(seed + n * 7919);
      L.draw(c, env, R, items);
    }
    // a screen-fixed layer is composited straight into the cached sky (one full-screen blit fewer per frame);
    // its live items (lamps, glows) still draw at this point in the stack
    if (L.itemsOnly) { parts.push({ img: null, p: L.p, top, hgt: bot - top, items, fixed: !!L.fixed, cw }); continue; }
    if (L.fixed && onlyFixedSoFar && sky && cv && def.mergeFixed !== false) {
      const c = sky.getContext('2d'); c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(cv, 0, top * sc); c.restore();
      cv.width = 0; cv.height = 0;   // merged: free it now
      parts.push({ img: null, p: L.p, top, hgt: bot - top, items, fixed: true, cw });
      continue;
    }
    onlyFixedSoFar = false;
    parts.push({ img: cv, p: L.p, top, hgt: bot - top, items, fixed: !!L.fixed, cw });
  }
  return { sky, parts, env, def, sc, lost };
}

function _drawBackdrop(ctx, id, camX = 0, w = 960, h = 540, t = 0) {
  w = Math.round(w); h = Math.round(h);
  const S = getScene(ctx, id, w, h);
  const env = S.env;
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip();
  if (S.sky && !S.def.noSky) ctx.drawImage(S.sky, 0, 0, w, h);
  const prof = _prof;
  let pi = 0;
  if (prof) prof('sky', ctx);
  for (const P of S.parts) {
    if (prof && pi) prof(pi - 1, ctx, S.parts[pi - 1]);
    pi++;
    if (P.live) { P.live(ctx, camX, env, t); continue; }
    if (P.fixed) {
      if (P.img) ctx.drawImage(P.img, 0, P.top, P.cw, P.hgt);
      for (const it of P.items) ITEM[it.type](ctx, it.x, it, t, env);
      continue;
    }
    const off = ((camX * P.p) % TW + TW) % TW;
    const snap = S.sc;
    for (let x = Math.round(-off * snap) / snap; x < w; x += TW) if (P.img) ctx.drawImage(P.img, x, P.top, TW + PAD, P.hgt);
    for (const it of P.items) {
      const m = it.m || 80;
      for (let k = -1; k <= 1; k++) {
        const sx = it.x - off + k * TW;
        if (sx > -m && sx < w + m) ITEM[it.type](ctx, sx, it, t, env);
      }
    }
  }
  if (prof) prof(pi - 1, ctx, S.parts[pi - 1]);
  ctx.restore();
}
// profiling hook (dev only): setBackdropProfiler(fn(partIndex, ctx, part)) is called after each layer
let _prof = null;
export function setBackdropProfiler(fn) { _prof = typeof fn === 'function' ? fn : null; }

// ---------------------------------------------------------------- shape helpers (cache-time)
// place(): draw something at x, and also at x±TW if it crosses a tile edge (seamless wrap)
function place(x, half, fn) { fn(x); if (x - half < 0) fn(x + TW); if (x + half > TW) fn(x - TW); }
function periodic(R, terms) {
  const ph = terms.map(() => R() * TAU);
  return x => { let s = 0; for (let i = 0; i < terms.length; i++) s += terms[i][1] * Math.sin(TAU * terms[i][0] * x / TW + ph[i]); return s; };
}
function peaks(R, terms) { // sharp mountain peaks, periodic over TW
  const ph = terms.map(() => R() * Math.PI);
  return x => { let s = 0; for (let i = 0; i < terms.length; i++) s += terms[i][1] * Math.pow(1 - Math.abs(Math.sin(Math.PI * terms[i][0] * x / TW + ph[i])), 1.6); return s; };
}
function paper(c, blur = 14, a = 0.32) { c.shadowColor = `rgba(0,0,0,${a})`; c.shadowBlur = blur; c.shadowOffsetY = 2; }
function noPaper(c) { c.shadowColor = 'rgba(0,0,0,0)'; c.shadowBlur = 0; c.shadowOffsetY = 0; }
// ridge silhouette: y = base - f(x), filled down to `bottom`
function ridge(c, f, base, bottom, fill, rim, rimW = 1.5) {
  c.beginPath(); c.moveTo(-PAD, bottom);
  for (let x = -PAD; x <= TW + PAD * 2; x += 4) c.lineTo(x, base - f(x));
  c.lineTo(TW + PAD * 2, bottom); c.closePath();
  c.fillStyle = fill; c.fill();
  if (rim) {
    noPaper(c);
    c.beginPath();
    for (let x = -PAD; x <= TW + PAD * 2; x += 4) x === -PAD ? c.moveTo(x, base - f(x)) : c.lineTo(x, base - f(x));
    c.strokeStyle = rim; c.lineWidth = rimW; c.stroke();
  }
}
function vgrad(c, y0, y1, a, b) { return lin(c, 0, y0, 0, y1, [[0, a], [1, b]]); }

function pine(c, x, b, hh, col, lean = 0) {
  const w = hh * 0.34;
  c.fillStyle = col;
  c.beginPath(); c.moveTo(x + lean, b - hh);
  const tiers = 4;
  for (let i = 1; i <= tiers; i++) { const y = b - hh + hh * 0.9 * i / tiers; c.lineTo(x + w * i / tiers + lean * (1 - i / tiers), y); c.lineTo(x + w * i / tiers * 0.45, y - hh * 0.06); }
  c.lineTo(x + 2, b - hh * 0.08); c.lineTo(x + 2, b + 2); c.lineTo(x - 2, b + 2); c.lineTo(x - 2, b - hh * 0.08);
  for (let i = tiers; i >= 1; i--) { const y = b - hh + hh * 0.9 * i / tiers; c.lineTo(x - w * i / tiers * 0.45, y - hh * 0.06); c.lineTo(x - w * i / tiers + lean * (1 - i / tiers), y); }
  c.closePath(); c.fill();
}
function roundTree(c, x, b, hh, col, R, hi) {
  c.fillStyle = col;
  c.fillRect(x - hh * 0.04, b - hh * 0.5, hh * 0.08, hh * 0.5);
  const blobs = 5;
  c.beginPath();
  for (let i = 0; i < blobs; i++) { const a = i / blobs * Math.PI - Math.PI; const r = hh * (0.2 + R() * 0.08); c.moveTo(x + Math.cos(a) * hh * 0.22 + r, b - hh * 0.6 + Math.sin(a) * hh * 0.25); arcS(c, x + Math.cos(a) * hh * 0.22, b - hh * 0.6 + Math.sin(a) * hh * 0.25, r, 0, TAU); }
  c.fill();
  if (hi) { c.fillStyle = hi; c.beginPath(); arcS(c, x - hh * 0.1, b - hh * 0.82, hh * 0.13, 0, TAU); c.fill(); }
}
function bareTree(c, x, b, hh, col, R, lw = 0) {
  c.strokeStyle = col; c.lineCap = 'round';
  const br = (x0, y0, ang, len, wd, d) => {
    const x1 = x0 + Math.cos(ang) * len, y1 = y0 + Math.sin(ang) * len;
    c.lineWidth = wd; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(x0 + Math.cos(ang + 0.3) * len * 0.5, y0 + Math.sin(ang + 0.3) * len * 0.5, x1, y1); c.stroke();
    if (d <= 0 || len < 4) return;
    const k = 2 + (R() < 0.4 ? 1 : 0);
    for (let i = 0; i < k; i++) br(x1, y1, ang + (R() - 0.5) * 1.3, len * (0.62 + R() * 0.15), wd * 0.62, d - 1);
  };
  br(x, b, -Math.PI / 2 + (R() - 0.5) * 0.2, hh * 0.38, lw || hh * 0.06, 5);
}
function house(c, x, b, w, hh, o, R, items) {
  // o: {wall, roof, trim, win, lit(0..1), chimney, gable}
  const roofH = o.roofH ?? w * 0.45;
  c.fillStyle = o.wall; c.fillRect(x - w / 2, b - hh, w, hh + 2);
  if (o.timber) { c.fillStyle = o.trim; for (let i = 0; i < 3; i++) c.fillRect(x - w / 2 + i * w / 2 - (i === 2 ? 3 : 0), b - hh, 3, hh); c.fillRect(x - w / 2, b - hh * 0.55, w, 3); }
  c.fillStyle = o.roof;
  c.beginPath();
  if (o.flat) { c.rect(x - w / 2 - 3, b - hh - 6, w + 6, 6); }
  else if (o.gable) { c.moveTo(x - w / 2 - 5, b - hh); c.lineTo(x, b - hh - roofH); c.lineTo(x + w / 2 + 5, b - hh); }
  else { c.moveTo(x - w / 2 - 6, b - hh); c.lineTo(x - w / 2 + w * 0.15, b - hh - roofH); c.lineTo(x + w / 2 - w * 0.15, b - hh - roofH); c.lineTo(x + w / 2 + 6, b - hh); }
  c.fill();
  if (o.chimney) {
    const cx = x + w * (R() > 0.5 ? 0.25 : -0.25);
    c.fillRect(cx - 5, b - hh - roofH * 0.9, 10, roofH * 0.6);
    if (o.smoke && items) items.push({ type: 'smoke', x: cx, y: b - hh - roofH * 0.9, s: o.smoke, col: o.smokeCol || '#cfc6c0', ph: R() * 10, m: 140 });
  }
  const rows = Math.max(1, Math.floor(hh / 26)), cols = Math.max(1, Math.floor(w / 22));
  for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
    if (R() < 0.18) continue;
    const wx = x - w / 2 + (k + 0.5) * w / cols, wy = b - hh + 10 + r * (hh - 14) / rows;
    const lit = R() < (o.lit ?? 0.5);
    c.fillStyle = lit ? o.win : shade(o.wall, -0.35);
    if (o.arched) { c.beginPath(); c.moveTo(wx - 4, wy + 12); c.lineTo(wx - 4, wy + 3); arcS(c, wx, wy + 3, 4, Math.PI, 0); c.lineTo(wx + 4, wy + 12); c.fill(); }
    else c.fillRect(wx - 4, wy, 8, 11);
    if (lit && items && o.glowWin) items.push({ type: 'lamp', x: wx, y: wy + 6, r: 14, col: o.win, ph: R() * 10, soft: 1 });
  }
}
function bellShape(c, x, y, s) { // bell with crown at (x,y), mouth at y+s
  c.beginPath();
  c.moveTo(x - s * 0.12, y);
  c.bezierCurveTo(x - s * 0.42, y + s * 0.05, x - s * 0.36, y + s * 0.6, x - s * 0.55, y + s * 0.92);
  c.quadraticCurveTo(x, y + s * 1.04, x + s * 0.55, y + s * 0.92);
  c.bezierCurveTo(x + s * 0.36, y + s * 0.6, x + s * 0.42, y + s * 0.05, x + s * 0.12, y);
  c.closePath();
}
function tower(c, x, b, w, hh, o, items) {
  c.fillStyle = o.wall;
  c.fillRect(x - w / 2, b - hh, w, hh + 2);
  // belfry
  const by = b - hh;
  c.fillRect(x - w / 2 - 4, by - 4, w + 8, 6);
  c.fillRect(x - w / 2 - 2, by - w * 1.1, w + 4, w * 1.1);
  c.fillStyle = o.dark || shade(o.wall, -0.4);
  c.beginPath(); c.moveTo(x - w * 0.3, by - 4); c.lineTo(x - w * 0.3, by - w * 0.75); arcS(c, x, by - w * 0.75, w * 0.3, Math.PI, 0); c.lineTo(x + w * 0.3, by - 4); c.fill();
  c.fillStyle = o.roof || o.wall;
  c.beginPath(); c.moveTo(x - w / 2 - 6, by - w * 1.1); c.lineTo(x, by - w * 1.1 - (o.spire || w * 1.3)); c.lineTo(x + w / 2 + 6, by - w * 1.1); c.fill();
  if (o.bell) { c.fillStyle = o.bell; bellShape(c, x, by - w * 0.85, w * 0.5); c.fill(); }
  if (items && o.lampCol) items.push({ type: 'lamp', x, y: by - w * 0.5, r: w * 0.9, col: o.lampCol, ph: x, soft: 1 });
  if (o.slits) { c.fillStyle = o.dark || shade(o.wall, -0.4); for (let i = 1; i < hh / 40; i++) c.fillRect(x - 2, b - i * 40, 4, 12); }
}
function lampPost(c, x, b, hh, col, items, lampCol, R) {
  c.strokeStyle = col; c.lineWidth = 3; c.lineCap = 'round';
  c.beginPath(); c.moveTo(x, b); c.lineTo(x, b - hh); c.quadraticCurveTo(x, b - hh - 8, x + 10, b - hh - 8); c.stroke();
  c.fillStyle = col; c.fillRect(x + 6, b - hh - 8, 8, 4);
  c.fillStyle = lampCol; c.fillRect(x + 7, b - hh - 4, 6, 8);
  items.push({ type: 'lamp', x: x + 10, y: b - hh, r: 34, col: lampCol, ph: (R ? R() : 0.5) * 20 });
}
function fogBand(c, y, hh, col, a) {
  c.fillStyle = lin(c, 0, y - hh, 0, y + hh, [[0, rgba(col, 0)], [0.5, rgba(col, a)], [1, rgba(col, 0)]]);
  c.fillRect(-PAD, y - hh, TW + PAD * 3, hh * 2);
}
function cloudBank(c, R, y, n, rmin, rmax, col, rim) {
  for (let i = 0; i < n; i++) {
    const x = R() * TW, r = rmin + R() * (rmax - rmin);
    place(x, r * 3, X => {
      c.fillStyle = col; c.beginPath();
      c.moveTo(X - r * 2.6, y);
      arcS(c, X - r * 1.3, y, r * 0.8, Math.PI, Math.PI * 1.75);
      arcS(c, X, y - r * 0.2, r, Math.PI * 1.1, Math.PI * 1.9);
      arcS(c, X + r * 1.4, y, r * 0.7, Math.PI * 1.25, 0);
      c.lineTo(X - r * 2.6, y); c.fill();
      if (rim) { c.strokeStyle = rim; c.lineWidth = 1.2; c.beginPath(); arcS(c, X, y - r * 0.2, r, Math.PI * 1.15, Math.PI * 1.6); c.stroke(); }
    });
  }
}

// ---------------------------------------------------------------- sky helpers
function skyGrad(c, env, stops) { // stops in fraction of gy
  c.fillStyle = lin(c, 0, 0, 0, env.gy, stops);
  c.fillRect(0, 0, env.w, env.h);
}
function stars(c, env, R, n, yMax, col = '#ffffff', a = 1) {
  for (let i = 0; i < n; i++) {
    const x = R() * env.w, y = Math.pow(R(), 1.4) * yMax, r = R() < 0.08 ? 1.4 : 0.4 + R() * 0.6;
    c.fillStyle = rgba(col, a * (0.25 + R() * 0.65) * (1 - y / yMax * 0.7));
    c.fillRect(x, y, r * 1.6, r * 1.6);
  }
}
function disc(c, x, y, r, col, haloCol, haloR, haloA = 0.5) {
  if (haloCol) { c.fillStyle = rad(c, x, y, r * 0.5, haloR, [[0, rgba(haloCol, haloA)], [1, rgba(haloCol, 0)]]); c.fillRect(x - haloR, y - haloR, haloR * 2, haloR * 2); }
  c.fillStyle = col; circle(c, x, y, r); c.fill();
}
function softClouds(c, env, R, n, y0, y1, col, a) {
  for (let i = 0; i < n; i++) {
    const x = R() * env.w, y = y0 + R() * (y1 - y0), rw = 60 + R() * 160, rh = 6 + R() * 12;
    c.fillStyle = rgba(col, a * (0.5 + R() * 0.5));
    ellipse(c, x, y, rw, rh); c.fill();
    ellipse(c, x + rw * 0.4, y - rh * 0.5, rw * 0.5, rh * 0.8); c.fill();
  }
}

// ---------------------------------------------------------------- live item painters
// glow sprites pre-rendered at their display size and device resolution (blitted 1:1, flicker via alpha)
const _gfix = new Map();
function glowFixed(ctx, x, y, r, col, a, hard = 0) {
  if (!(r > 0) || !(a > 0)) return;
  const sc = renderScale(ctx), R = Math.max(2, Math.round(r)), key = col + '|' + R + '|' + sc + '|' + hard;
  let cv = _gfix.get(key);
  if (cv === undefined) {
    cv = makeCanvas(R * 2 * sc, R * 2 * sc);
    const sp = glowSprite(col, hard);
    if (cv && sp) cv.getContext('2d').drawImage(sp, 0, 0, R * 2 * sc, R * 2 * sc);
    _gfix.set(key, cv);
    if (_gfix.size > 160) _gfix.delete(_gfix.keys().next().value);
  }
  if (!cv) return;
  const ga = ctx.globalAlpha; ctx.globalAlpha = ga * Math.min(1, a);
  ctx.drawImage(cv, Math.round((x - R) * sc) / sc, Math.round((y - R) * sc) / sc, R * 2, R * 2);
  ctx.globalAlpha = ga;
}
const ITEM = {
  lamp(ctx, x, it, t) {
    const f = 0.82 + 0.1 * Math.sin(t * 7.3 + it.ph) + 0.08 * Math.sin(t * 13.1 + it.ph * 2.3);
    const pc = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = 'lighter';
    glowFixed(ctx, x, it.y, it.r * 0.92, it.col, (it.soft ? 0.35 : 0.6) * (0.6 + 0.45 * f));
    if (!it.soft) glowFixed(ctx, x, it.y, it.r * 0.28, '#fff3d0', 0.7 * f, 1);
    ctx.globalCompositeOperation = pc;
  },
  hanglamp(ctx, x, it, t) { // archive: a lamp hung on a long chain from the dark (drawn live, not tiled)
    ctx.strokeStyle = '#120e16'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, it.y - 14); ctx.stroke();
    ctx.fillStyle = '#2a1e1c'; ctx.beginPath(); ctx.moveTo(x - 12, it.y - 14); ctx.lineTo(x + 12, it.y - 14); ctx.lineTo(x + 8, it.y + 12); ctx.lineTo(x - 8, it.y + 12); ctx.fill();
    ctx.fillStyle = '#ffd890'; ctx.fillRect(x - 7, it.y - 10, 14, 18);
    ITEM.lamp(ctx, x, it, t);
  },
  refl(ctx, x, it, t) { // lamp reflection in still water: wobbling vertical streak
    const pc = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 6; i++) {
      const yy = it.y + i * it.len / 6, wob = Math.sin(t * 2 + i * 1.7 + it.ph) * (2 + i);
      ctx.fillStyle = rgba(it.col, 0.28 * (1 - i / 6));
      ctx.fillRect(x - it.w / 2 + wob, yy, it.w, 2);
    }
    ctx.globalCompositeOperation = pc;
  },
  smoke(ctx, x, it, t) {
    for (let i = 0; i < 6; i++) {
      const k = ((t * 0.12 * it.s + i / 6 + it.ph) % 1);
      const yy = it.y - k * 110, xx = x + Math.sin(k * 4 + it.ph) * 8 + k * 50;
      ctx.fillStyle = rgba(it.col, 0.22 * (1 - k) * Math.min(1, k * 6));
      circle(ctx, xx, yy, 5 + k * 22); ctx.fill();
    }
  },
  bell(ctx, x, it, t) {
    const a = Math.sin(t * 1.6 + it.ph) * 0.12;
    ctx.save(); ctx.translate(x, it.y); ctx.rotate(a);
    ctx.strokeStyle = it.rope || '#2a2220'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, it.len); ctx.stroke();
    ctx.fillStyle = it.col; bellShape(ctx, 0, it.len, it.s); ctx.fill();
    ctx.fillStyle = it.hi || shade(it.col, 0.35); ctx.beginPath(); ellS(ctx, -it.s * 0.18, it.len + it.s * 0.45, it.s * 0.06, it.s * 0.3, 0.1, 0, TAU); ctx.fill();
    ctx.restore();
  },
  banner(ctx, x, it, t) { // string of prayer flags between (x,y) and (x+dx, y+dy)
    const n = it.n, sag = it.sag;
    ctx.strokeStyle = it.line || 'rgba(40,30,30,.7)'; ctx.lineWidth = 1;
    const P = k => { const u = k / n; return [x + it.dx * u, it.y + it.dy * u + Math.sin(u * Math.PI) * sag + Math.sin(t * 2 + u * 6 + it.ph) * 2]; };
    ctx.beginPath(); for (let k = 0; k <= n; k++) { const p = P(k); k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); } ctx.stroke();
    for (let k = 0; k < n; k++) {
      const p = P(k + 0.5), fl = Math.sin(t * (it.wind || 5) + k * 0.9 + it.ph);
      ctx.fillStyle = it.cols[k % it.cols.length];
      ctx.beginPath(); ctx.moveTo(p[0] - 5, p[1]); ctx.lineTo(p[0] + 5, p[1]);
      ctx.lineTo(p[0] + 4 + fl * 4 + (it.blow || 0), p[1] + 14); ctx.lineTo(p[0] - 4 + fl * 4 + (it.blow || 0), p[1] + 13); ctx.fill();
    }
  },
  lampstring(ctx, x, it, t) { // festoon of little lamps
    const n = it.n;
    ctx.strokeStyle = 'rgba(20,18,30,.8)'; ctx.lineWidth = 1;
    const P = u => [x + it.dx * u, it.y + it.dy * u + Math.sin(u * Math.PI) * it.sag];
    ctx.beginPath(); for (let k = 0; k <= 20; k++) { const p = P(k / 20); k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); } ctx.stroke();
    const pc = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter';
    for (let k = 1; k < n; k++) { const p = P(k / n), f = 0.8 + 0.2 * Math.sin(t * 5 + k * 2.1 + it.ph); glow(ctx, p[0], p[1] + 3, 12 * f, it.col, 0.7); }
    ctx.globalCompositeOperation = pc;
    ctx.fillStyle = '#fff2c4'; for (let k = 1; k < n; k++) { const p = P(k / n); ctx.fillRect(p[0] - 1.5, p[1] + 1, 3, 4); }
  },
  pulse(ctx, x, it, t) { // a slowly breathing light
    const f = 0.7 + 0.3 * Math.sin(t * (it.sp || 1.2) + it.ph);
    const pc = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter';
    glowFixed(ctx, x, it.y, it.r * 0.95, it.col, f * (it.a || 0.8) * 1.05);
    ctx.globalCompositeOperation = pc;
  },
};

// ---------------------------------------------------------------- live layer factories
function liveStars(seed, n, yFrac, col = '#ffffff', big = 1) {
  let pts = null, key = '';
  return (ctx, camX, env, t) => {
    const k = env.w + 'x' + env.h;
    if (key !== k) { key = k; const R = rng(seed); pts = []; for (let i = 0; i < n; i++) pts.push([R() * env.w, Math.pow(R(), 1.3) * env.gy * yFrac, R() * 10, (0.8 + R() * 1.4) * big, 0.5 + R() * 2]); }
    const pc = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter';
    for (const p of pts) {
      const a = 0.35 + 0.65 * Math.max(0, Math.sin(t * p[4] + p[2]));
      ctx.fillStyle = rgba(col, a);
      ctx.fillRect(p[0] - p[3] / 2, p[1] - p[3] / 2, p[3], p[3]);
      if (p[3] > 1.8) { ctx.fillStyle = rgba(col, a * 0.35); ctx.fillRect(p[0] - p[3] * 2, p[1] - 0.5, p[3] * 4, 1); ctx.fillRect(p[0] - 0.5, p[1] - p[3] * 2, 1, p[3] * 4); }
    }
    ctx.globalCompositeOperation = pc;
  };
}
const _fogSprites = new Map();
function fogSprite(col) {
  let s = _fogSprites.get(col); if (s) return s;
  s = makeCanvas(256, 64); if (!s) return null;
  const g = s.getContext('2d');
  g.setTransform(4, 0, 0, 1, 0, 0);
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, rgba(col, 0.9)); gr.addColorStop(0.6, rgba(col, 0.35)); gr.addColorStop(1, rgba(col, 0));
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  _fogSprites.set(col, s); return s;
}
function liveFog(p, yOff, col, a, n = 6, speed = 8, size = 1) {
  return (ctx, camX, env, t) => {
    const s = fogSprite(col); if (!s) return;
    const span = env.w + 700;
    const ga = ctx.globalAlpha;
    for (let i = 0; i < n; i++) {
      const fw = (380 + (i * 137) % 260) * size, fh = (40 + (i * 53) % 40) * size;
      let x = ((i * 397 + t * speed * (0.6 + (i % 3) * 0.3) - camX * p) % span + span) % span - 350;
      const y = env.gy + yOff + Math.sin(i * 2.3) * 26 * size + Math.sin(t * 0.2 + i) * 4;
      ctx.globalAlpha = ga * a * (0.6 + 0.4 * Math.sin(t * 0.3 + i * 1.7));
      ctx.drawImage(s, x - fw / 2, y - fh / 2, fw, fh);
    }
    ctx.globalAlpha = ga;
  };
}
function liveParticles(o) { // snow / ash / embers / motes
  // o: {n, vx, vy, col, r, p, sway, yMin, yMax, a, glow}
  return (ctx, camX, env, t) => {
    const W = env.w + 40, H = (o.yMax ?? 1) * env.h, y0 = (o.yMin ?? 0) * env.h;
    const span = H - y0;
    const pc = ctx.globalCompositeOperation;
    if (o.glow) ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < o.n; i++) {
      const sx = (i * 0.618034) % 1, sy = (i * 0.414214 + 0.3) % 1, sp = 0.6 + ((i * 0.7548) % 1) * 0.8;
      let x = sx * W + t * o.vx * sp - camX * (o.p ?? 1) * sp + Math.sin(t * (o.swayF || 1.3) + i) * (o.sway || 0);
      let y = sy * span + t * o.vy * sp;
      x = ((x % W) + W) % W - 20; y = ((y % span) + span) % span + y0;
      const r = (o.r || 1.5) * sp;
      const a = (o.a ?? 0.8) * (o.fade ? Math.sin(((y - y0) / span) * Math.PI) : 1);
      if (o.glow) glow(ctx, x, y, r * 4, o.col, a);
      else { ctx.fillStyle = rgba(o.col, a); ctx.fillRect(x - r, y - r, r * 2, r * 2); }
    }
    ctx.globalCompositeOperation = pc;
  };
}
function liveReeds(p, col, colHi, density = 1, baseOff = 60, hgt = 90) {
  return (ctx, camX, env, t) => {
    const step = 9 / density, b = env.gy + baseOff;
    const off = camX * p;
    const i0 = Math.floor((off - 40) / step), i1 = Math.ceil((off + env.w + 40) / step);
    ctx.lineCap = 'round';
    for (let i = i0; i <= i1; i++) {
      const hsh = Math.sin(i * 12.9898) * 43758.5453, r = hsh - Math.floor(hsh);
      if (r < 0.35) continue;
      const x = i * step - off + r * 6, hh = hgt * (0.5 + r * 0.7);
      const sw = Math.sin(t * 1.4 + i * 0.37) * 6 * (0.5 + r);
      ctx.strokeStyle = r > 0.8 ? colHi : col; ctx.lineWidth = 2 + r;
      ctx.beginPath(); ctx.moveTo(x, b); ctx.quadraticCurveTo(x + sw * 0.3, b - hh * 0.6, x + sw, b - hh); ctx.stroke();
      if (r > 0.86) { ctx.fillStyle = colHi; ellipse(ctx, x + sw * 1.02, b - hh - 4, 2.6, 8, sw * 0.03); ctx.fill(); }
    }
  };
}
function liveShimmer(p, y0f, y1off, col, n = 40) {
  return (ctx, camX, env, t) => {
    const y0 = env.gy + y0f, y1 = env.h - y1off;
    if (y1 <= y0) return;
    for (let i = 0; i < n; i++) {
      const u = (i * 0.618) % 1, v = (i * 0.379 + 0.1) % 1;
      const span = env.w + 100;
      const x = ((u * span - camX * p * (0.6 + v * 0.6) + t * 6) % span + span) % span - 50;
      const y = y0 + v * (y1 - y0);
      const a = 0.25 * Math.max(0, Math.sin(t * 1.3 + i * 2.1));
      ctx.fillStyle = rgba(col, a);
      ctx.fillRect(x, y, 10 + v * 26, 1.2);
    }
  };
}
function liveAurora(cols, yTop, yBot, alpha = 1) {
  // the curtains are soft and slow, so they are painted into a quarter-resolution buffer at ~15 fps
  // and blitted (smoothly scaled) each frame; this is ~10x cheaper than filling them full-size
  const Q = 4;
  let buf = null, bw = 0, bh = 0, lastT = -1, lastKey = '';
  const paint = auroraPaint(cols, yTop, yBot);
  return (ctx, camX, env, t) => {
    const key = env.w + 'x' + env.h, w = Math.ceil(env.w / Q), h = Math.ceil(Math.max(1, env.gy * yBot + 40) / Q);
    if (!buf || key !== lastKey) { buf = makeCanvas(w, h); bw = w; bh = h; lastKey = key; lastT = -1; }
    if (!buf) { paint(ctx, env, t); return; }
    if (lastT < 0 || Math.abs(t - lastT) > 1 / 15) {
      const g = buf.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, bw, bh); g.setTransform(1 / Q, 0, 0, 1 / Q, 0, 0);
      paint(g, env, t); lastT = t;
    }
    const pc = ctx.globalCompositeOperation, ga = ctx.globalAlpha; ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = ga * alpha;
    ctx.drawImage(buf, 0, 0, bw * Q, bh * Q);
    ctx.globalCompositeOperation = pc; ctx.globalAlpha = ga;
  };
}
function auroraPaint(cols, yTop, yBot) {
  return (ctx, env, t) => {
    const camX = 0;
    const pc = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter';
    for (let b = 0; b < cols.length; b++) {
      const y0 = env.gy * yTop + b * 30, y1 = env.gy * yBot;
      const g = ctx.createLinearGradient(0, y0 - 40, 0, y1);
      g.addColorStop(0, rgba(cols[b], 0)); g.addColorStop(0.3, rgba(cols[b], 0.34)); g.addColorStop(1, rgba(cols[b], 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      const N = 24;
      for (let i = 0; i <= N; i++) { const x = env.w * i / N, y = y0 + Math.sin(i * 0.5 + t * 0.25 + b * 2) * 26 + Math.sin(i * 1.3 - t * 0.4 + b) * 10 - camX * 0; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      for (let i = N; i >= 0; i--) { const x = env.w * i / N + Math.sin(i + t * 0.3) * 6, y = y1 + Math.sin(i * 0.7 + t * 0.3 + b) * 20; ctx.lineTo(x, y); }
      ctx.closePath(); ctx.fill();
      // soft curtain folds: a few broad, feathered vertical glows (no hard streaks)
      for (let i = 0; i < 5; i++) {
        const x = ((i * 0.2 + b * 0.09 + t * 0.004 * (b + 1)) % 1) * env.w, fw = 70 + (i % 3) * 30;
        const yt = y0 + Math.sin(x * 0.012 + t * 0.25 + b * 2) * 26;
        const gx = ctx.createLinearGradient(x - fw, 0, x + fw, 0);
        const a = 0.07 + 0.04 * Math.sin(t * 0.5 + i * 1.7 + b);
        gx.addColorStop(0, rgba(cols[b], 0)); gx.addColorStop(0.5, rgba(cols[b], a)); gx.addColorStop(1, rgba(cols[b], 0));
        ctx.fillStyle = gx; const fh = (y1 - yt) * 0.55, ga0 = ctx.globalAlpha;
        for (let k = 0; k < 6; k++) { ctx.globalAlpha = ga0 * Math.sin((k + 0.5) / 6 * Math.PI); ctx.fillRect(x - fw, yt + k * fh / 6, fw * 2, fh / 6 + 0.5); }
        ctx.globalAlpha = ga0;
      }
    }
    ctx.globalCompositeOperation = pc;
  };
}
function liveBirds(n, col, yFrac) {
  return (ctx, camX, env, t) => {
    ctx.strokeStyle = col; ctx.lineWidth = 1.4;
    for (let i = 0; i < n; i++) {
      const span = env.w + 200;
      const x = ((i * 83 + t * (18 + i * 2) - camX * 0.05) % span + span) % span - 100, y = env.gy * yFrac + Math.sin(i * 2.7) * 30 + Math.sin(t * 0.7 + i) * 6;
      const f = Math.sin(t * 6 + i) * 3, s = 4 + (i % 3);
      ctx.beginPath(); ctx.moveTo(x - s, y - f); ctx.quadraticCurveTo(x - s / 2, y - 2, x, y); ctx.quadraticCurveTo(x + s / 2, y - 2, x + s, y - f); ctx.stroke();
    }
  };
}
function liveVignette(col, a) {
  // static: painted once per size at device resolution; only the darkened border bands are blitted
  let buf = null, key = '', sc = 1;
  return (ctx, camX, env) => {
    const s2 = renderScale(ctx), k = env.w + 'x' + env.h + '|' + s2;
    if (key !== k) {
      key = k; sc = s2; buf = makeCanvas(env.w * sc, env.h * sc);
      if (buf) { const g = buf.getContext('2d'); g.scale(sc, sc);
        const gr = g.createRadialGradient(env.w / 2, env.h * 0.5, Math.min(env.w, env.h) * 0.35, env.w / 2, env.h * 0.5, Math.max(env.w, env.h) * 0.75);
        gr.addColorStop(0, rgba(col, 0)); gr.addColorStop(1, rgba(col, a)); g.fillStyle = gr; g.fillRect(0, 0, env.w, env.h); }
    }
    if (!buf) return;
    const r0 = Math.min(env.w, env.h) * 0.35 * 0.7, cx = env.w / 2, cy = env.h / 2;
    const x0 = Math.max(0, Math.floor(cx - r0)), x1 = Math.min(env.w, Math.ceil(cx + r0)), y0 = Math.max(0, Math.floor(cy - r0)), y1 = Math.min(env.h, Math.ceil(cy + r0));
    const bl = (x, y, w, h) => { if (w > 0 && h > 0) ctx.drawImage(buf, x * sc, y * sc, w * sc, h * sc, x, y, w, h); };
    bl(0, 0, env.w, y0); bl(0, y1, env.w, env.h - y1); bl(0, y0, x0, y1 - y0); bl(x1, y0, env.w - x1, y1 - y0);
  };
}

// ---------------------------------------------------------------- ground / road
function groundLayer(o) {
  // o: {top, ground:[a,b], road, roadHi, edge, kind, verge, tufts}
  return {
    ground: true, p: 1, top: o.top ?? 26, draw(c, env, R, items) {
      const gy = env.gy, h = env.h;
      c.fillStyle = vgrad(c, gy - 10, h, o.ground[0], o.ground[1]);
      c.fillRect(-PAD, gy - 14, TW + PAD * 3, h - gy + 14);
      // verge line (back edge of the road)
      if (o.verge) {
        c.fillStyle = o.verge;
        c.beginPath(); c.moveTo(-PAD, gy - 10);
        for (let x = -PAD; x <= TW + PAD * 2; x += 8) c.lineTo(x, gy - 14 - Math.abs(Math.sin(x * 0.31) * 3) - (Math.sin(x * 0.07) > 0.6 ? 3 : 0));
        c.lineTo(TW + PAD * 2, gy - 6); c.lineTo(-PAD, gy - 6); c.fill();
      }
      // road strip
      const r0 = gy - 8, r1 = gy + 36;
      c.fillStyle = vgrad(c, r0, r1, o.roadHi || o.road, o.road);
      c.fillRect(-PAD, r0, TW + PAD * 3, r1 - r0);
      c.fillStyle = o.edge; c.fillRect(-PAD, r1, TW + PAD * 3, 3);
      c.fillStyle = rgba('#ffffff', 0.06); c.fillRect(-PAD, r0, TW + PAD * 3, 2);
      const K = o.kind;
      if (K === 'cobble' || K === 'stone' || K === 'floor') {
        const rowH = K === 'floor' ? 22 : 9;
        for (let y = r0 + 2, row = 0; y < r1 - 2; y += rowH, row++) {
          let x = -PAD + (row % 2) * 9;
          while (x < TW + PAD) {
            const sw = K === 'cobble' ? 14 + R() * 8 : K === 'floor' ? 60 : 26 + R() * 20;
            c.fillStyle = rgba(R() < 0.5 ? '#000000' : '#ffffff', 0.04 + R() * 0.05);
            const hh = Math.min(rowH - 2, r1 - 2 - y);
            if (K === 'cobble') { ellipse(c, x + sw / 2, y + hh / 2, sw / 2 - 1, hh / 2); c.fill(); }
            else c.fillRect(x + 1, y, sw - 2, hh);
            x += sw;
          }
        }
      } else if (K === 'plank') {
        for (let x = -PAD; x < TW + PAD * 2; x += 18) {
          c.fillStyle = rgba(R() < 0.5 ? '#000000' : '#ffffff', 0.05 + R() * 0.05); c.fillRect(x, r0, 16, r1 - r0);
          c.fillStyle = rgba('#000000', 0.25); c.fillRect(x + 16, r0, 2, r1 - r0);
        }
        c.fillStyle = shade(o.edge, -0.2);
        for (let x = 30; x < TW; x += 160) { c.fillRect(x, r1, 7, 30); }
      } else { // dirt / snow / ash ruts
        for (let i = 0; i < 260; i++) {
          const x = R() * TW, y = r0 + 3 + R() * (r1 - r0 - 6);
          c.fillStyle = rgba(R() < 0.5 ? '#000000' : '#ffffff', 0.05 + R() * 0.06);
          ellipse(c, x, y, 2 + R() * 7, 1 + R() * 1.4); c.fill();
        }
        c.fillStyle = rgba('#000000', 0.07); c.fillRect(-PAD, gy + 6, TW + PAD * 3, 3); c.fillRect(-PAD, gy + 22, TW + PAD * 3, 3);
      }
      // tufts / stones along the verge
      if (o.tufts) {
        for (let i = 0; i < 60; i++) {
          const x = R() * TW;
          place(x, 10, X => { c.fillStyle = o.tufts; c.beginPath(); c.moveTo(X - 6, gy - 8); c.lineTo(X - 3, gy - 18 - R() * 6); c.lineTo(X, gy - 9); c.lineTo(X + 3, gy - 20 - R() * 5); c.lineTo(X + 6, gy - 8); c.fill(); });
        }
      }
      // lower ground details for tall screens
      for (let i = 0; i < 40; i++) {
        const x = R() * TW, y = r1 + 10 + R() * (h - r1);
        c.fillStyle = rgba('#000000', 0.08 + R() * 0.08);
        ellipse(c, x, y, 8 + R() * 30, 2 + R() * 4); c.fill();
      }
      if (o.extra) o.extra(c, env, R, items);
    }
  };
}
// low foreground silhouettes (drawn in front of the road, below figures' feet)
function foreLayer(col, kind = 'grass', p = 1.3) {
  return {
    p, top: -44, draw(c, env, R) {
      const b = env.h + 2, y0 = env.gy + 44;
      c.fillStyle = col;
      if (kind === 'grass') {
        for (let i = 0; i < 70; i++) {
          const x = R() * TW, hh = 10 + R() * 26;
          place(x, 30, X => { c.beginPath(); c.moveTo(X - 14, b); c.quadraticCurveTo(X - 4, b - hh * 0.6, X - 8 + R() * 4, b - hh - (env.h - y0) * 0.08); c.quadraticCurveTo(X + 2, b - hh * 0.5, X + 14, b); c.fill(); });
        }
      } else if (kind === 'rocks') {
        for (let i = 0; i < 18; i++) { const x = R() * TW, r = 14 + R() * 30; place(x, r, X => { ellipse(c, X, b, r * 1.6, r * 0.8); c.fill(); }); }
      } else if (kind === 'snow') {
        c.beginPath(); c.moveTo(-PAD, b);
        for (let x = -PAD; x <= TW + PAD * 2; x += 10) c.lineTo(x, b - 8 - Math.abs(Math.sin(x * TAU * 5 / TW)) * 18 - Math.sin(x * TAU * 13 / TW) * 4);
        c.lineTo(TW + PAD * 2, b); c.fill();
      }
    }
  };
}

// ---------------------------------------------------------------- scene definitions
const SCENES = {};

// TITLE — the Bell Road running north to a far tower under a huge dusk sky
SCENES.title = {
  sky(c, env, R) {
    const { w, h, gy } = env;
    const hz = gy * 0.8;
    c.fillStyle = lin(c, 0, 0, 0, hz, [[0, '#0b1030'], [0.35, '#232a5c'], [0.62, '#5b3f78'], [0.82, '#c26a72'], [0.95, '#f0a873'], [1, '#ffd49a']]);
    c.fillRect(0, 0, w, h);
    stars(c, env, R, Math.round(w * h / 900), hz * 0.6, '#e8ecff');
    softClouds(c, env, R, 14, hz * 0.55, hz * 0.9, '#f6b68a', 0.25);
    softClouds(c, env, R, 8, hz * 0.4, hz * 0.6, '#9a6a9c', 0.3);
    // sun glow on the horizon behind the tower
    c.fillStyle = rad(c, w / 2, hz, 0, Math.max(w, h) * 0.5, [[0, 'rgba(255,220,160,.75)'], [0.25, 'rgba(255,170,120,.25)'], [1, 'rgba(255,150,120,0)']]);
    c.fillRect(0, 0, w, h);
    // far mountains
    const f = peaks(R, [[3, 40], [7, 22], [17, 8]]);
    c.fillStyle = lin(c, 0, hz - 80, 0, hz, [[0, '#7a5a8a'], [1, '#c98a8a']]);
    c.beginPath(); c.moveTo(0, h);
    for (let x = 0; x <= w; x += 4) c.lineTo(x, hz - 10 - f(x * TW / w * 0.6) * 1.0);
    c.lineTo(w, h); c.fill();
    // hills (fixed, converging on the road)
    const hill = (yb, amp, col, rim, s) => {
      const g = periodic(rng(s), [[2, amp], [5, amp * 0.4]]);
      c.fillStyle = col; c.beginPath(); c.moveTo(0, h);
      for (let x = 0; x <= w; x += 4) c.lineTo(x, yb - g(x * 2) - Math.abs(x - w / 2) / w * amp * 1.2);
      c.lineTo(w, h); c.fill();
      if (rim) { c.strokeStyle = rim; c.lineWidth = 1.2; c.beginPath(); for (let x = 0; x <= w; x += 4) x ? c.lineTo(x, yb - g(x * 2) - Math.abs(x - w / 2) / w * amp * 1.2) : c.moveTo(x, yb - g(0)); c.stroke(); }
    };
    paper(c, 12, 0.3);
    hill(hz + 6, 18, '#6c4a72', '#d9969066', 11);
    // the tower on its far hill
    noPaper(c);
    const tx = w / 2, tb = hz + 2;
    c.fillStyle = '#4a3458';
    c.beginPath(); ellS(c, tx, tb + 6, 70, 16, 0, Math.PI, 0); c.fill();
    tower(c, tx, tb - 6, 14, 54, { wall: '#4a3458', dark: '#2a1c36', roof: '#4a3458', spire: 22, bell: '#ffd08a' });
    c.fillStyle = rad(c, tx, tb - 66, 0, 26, [[0, 'rgba(255,220,150,.9)'], [1, 'rgba(255,200,140,0)']]); c.fillRect(tx - 30, tb - 92, 60, 60);
    paper(c, 14, 0.35);
    hill(hz + 40, 26, '#4c3458', '#c9808055', 23);
    hill(hz + 90, 34, '#2e2040', '#a0607055', 37);
    noPaper(c);
    // the road: perspective strip from the bottom to the tower
    const vx = tx, vy = tb + 4;
    c.fillStyle = lin(c, 0, vy, 0, h, [[0, '#e8b78a'], [0.3, '#8d6070'], [1, '#2a1c30']]);
    c.beginPath(); c.moveTo(vx - 3, vy); c.lineTo(vx + 3, vy); c.bezierCurveTo(vx + 40, vy + (h - vy) * 0.3, vx - 30, vy + (h - vy) * 0.6, w / 2 + w * 0.32, h); c.lineTo(w / 2 - w * 0.22, h); c.bezierCurveTo(vx - 90, vy + (h - vy) * 0.6, vx - 10, vy + (h - vy) * 0.3, vx - 3, vy); c.fill();
    // nearest ground hills on either side
    paper(c, 16, 0.4);
    c.fillStyle = '#1a1226';
    c.beginPath(); c.moveTo(0, h); c.lineTo(0, gy - 20); c.quadraticCurveTo(w * 0.2, gy - 50, w * 0.36, h); c.fill();
    c.beginPath(); c.moveTo(w, h); c.lineTo(w, gy - 40); c.quadraticCurveTo(w * 0.8, gy - 70, w * 0.66, h); c.fill();
    noPaper(c);
  },
  layers: env => {
    const L = [{ live: liveStars(5, 50, 0.5, '#fff4dc') }, { live: liveBirds(5, 'rgba(40,20,50,.7)', 0.45) }];
    // road lamps receding (fixed positions on screen)
    L.push({
      fixed: true, top: env.gy, bottom: env.h - env.gy, p: 0, draw(c, env2, R, items) {
        const { w, h, gy } = env2, hz = gy * 0.8, vx = w / 2, vy = hz + 6;
        for (let i = 0; i < 6; i++) {
          const u = Math.pow((i + 1) / 6, 1.8), y = vy + (h - vy) * u * 0.85, hh = 6 + u * 110;
          const xL = vx + (w * 0.08 - (w * 0.36) * u) * 1 + 30 * u, xR = vx + (w * 0.42) * u + 10 * u;
          for (const [x, side] of [[xL - 10 * u, -1], [xR + 10 * u, 1]]) {
            c.strokeStyle = '#140c1c'; c.lineWidth = 1 + u * 4; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - hh); c.stroke();
            c.fillStyle = '#ffd08a'; c.fillRect(x - 1 - u * 3, y - hh - 2 - u * 6, 2 + u * 6, 2 + u * 7);
            items.push({ type: 'lamp', x, y: y - hh + 1, r: 10 + u * 50, col: '#ffbf6a', ph: i * 3 + side });
          }
        }
      }
    });
    L.push({ live: liveVignette('#05030c', 0.55) });
    return L;
  }
};

// CALDMERE — foundry town street at dawn
SCENES.caldmere = {
  sky(c, env, R) {
    skyGrad(c, env, [[0, '#4a5a86'], [0.45, '#9a8fae'], [0.75, '#f0b9a0'], [0.95, '#ffdcae']]);
    disc(c, env.w * 0.72, env.gy * 0.76, 26, '#fff0c8', '#ffd59a', 220, 0.6);
    softClouds(c, env, R, 12, env.gy * 0.2, env.gy * 0.6, '#ffd7c4', 0.35);
    softClouds(c, env, R, 8, env.gy * 0.1, env.gy * 0.4, '#7d7aa6', 0.3);
  },
  layers: env => [
    { p: 0.06, top: 200, draw(c, env, R) {
      paper(c, 12, 0.2);
      const f = peaks(R, [[2, 60], [5, 34], [11, 12]]);
      ridge(c, x => f(x) + 40, env.gy, env.gy + 10, vgrad(c, env.gy - 160, env.gy, '#8a86ab', '#c7a8b2'), '#ffe2c955');
    } },
    { p: 0.18, top: 220, draw(c, env, R, items) {
      paper(c, 12, 0.25);
      // far rooftops & chimneys of the town + the great bell tower
      const col = '#6d6688';
      c.fillStyle = col;
      for (let x = 0; x < TW; x += 30 + R() * 30) { const hh = 40 + R() * 50, w = 30 + R() * 40; place(x, w, X => house(c, X, env.gy, w, hh, { wall: col, roof: col, trim: col, win: '#ffd59a', lit: 0.15, chimney: R() < 0.5, smoke: R() < 0.6 ? 1 : 0, smokeCol: '#e8d7d0' }, R, items)); }
      for (const tx of [380, 1180]) tower(c, tx, env.gy - 40, 26, 120, { wall: col, dark: '#4c4566', roof: col, spire: 30, bell: '#c9a27a' });
      fogBand(c, env.gy - 10, 30, '#f2c8b2', 0.5);
    } },
    { live: liveFog(0.2, -30, '#f4d2c0', 0.35, 5, 6) },
    { p: 0.5, top: 240, draw(c, env, R, items) {
      paper(c, 14, 0.35);
      for (let x = 40; x < TW; x += 110 + R() * 70) {
        const w = 90 + R() * 40, hh = 90 + R() * 60;
        const wall = ['#5b4a5e', '#6a4f56', '#544a63'][Math.floor(R() * 3)];
        place(x, w, X => house(c, X, env.gy, w, hh, { wall, roof: '#3b2e42', trim: '#3f3244', timber: R() < 0.6, win: '#ffcf8a', lit: 0.28, chimney: true, smoke: 1, smokeCol: '#d8c8c4', gable: R() < 0.5, glowWin: 1 }, R, items));
      }
      // hanging bells on brackets
      for (let x = 150; x < TW; x += 380) {
        place(x, 40, X => { c.strokeStyle = '#2b2230'; c.lineWidth = 4; c.beginPath(); c.moveTo(X, env.gy - 120); c.lineTo(X + 36, env.gy - 120); c.stroke(); });
        items.push({ type: 'bell', x: x + 30, y: env.gy - 120, len: 14, s: 16, col: '#c08a4a', ph: x, m: 60 });
      }
    } },
    groundLayer({ ground: ['#3a2f3e', '#1c161f'], road: '#6c5a60', roadHi: '#8b7476', edge: '#2a2026', kind: 'cobble', verge: '#2e2532', extra(c, env, R, items) {
      for (let x = 260; x < TW; x += 520) lampPost(c, x, env.gy - 8, 92, '#1f1820', items, '#ffd08a', R);
    } }),
    foreLayer('#140f16', 'rocks'),
    { live: liveParticles({ n: 26, vx: 4, vy: -8, col: '#ffe0b0', r: 1.2, p: 0.7, sway: 10, a: 0.5, fade: 1, yMin: 0.3, yMax: 0.8 }) },
  ]
};

// CALDMERE SQUARE — the bell tower square
SCENES.caldmere_square = {
  sky: SCENES.caldmere.sky,
  layers: env => [
    SCENES.caldmere.layers(env)[0],
    { p: 0.25, top: 400, draw(c, env, R, items) {
      paper(c, 16, 0.35);
      const col = '#5a4d6c';
      for (let x = 0; x < TW; x += 60 + R() * 40) { const w = 60 + R() * 30, hh = 60 + R() * 50; place(x, w, X => house(c, X, env.gy, w, hh, { wall: col, roof: '#463a58', trim: col, win: '#ffd59a', lit: 0.2, chimney: R() < 0.6, smoke: 1 }, R, items)); }
      // the great tower
      const tx = 800, tb = env.gy;
      c.fillStyle = '#4a3e5c';
      c.fillRect(tx - 70, tb - 60, 140, 60);
      tower(c, tx, tb - 60, 70, 230, { wall: '#4f4262', dark: '#2a2236', roof: '#3a2f4a', spire: 90, bell: '#d7a35c', lampCol: '#ffcc80', slits: 1 }, items);
      c.fillStyle = '#e8d6a8'; circle(c, tx, tb - 200, 16); c.fill();
      c.strokeStyle = '#4a3e5c'; c.lineWidth = 2; c.beginPath(); c.moveTo(tx, tb - 200); c.lineTo(tx, tb - 212); c.moveTo(tx, tb - 200); c.lineTo(tx + 8, tb - 196); c.stroke();
    } },
    { p: 0.6, top: 200, draw(c, env, R, items) {
      paper(c, 14, 0.4);
      for (let x = 0; x < TW; x += 400) {
        place(x, 120, X => {
          house(c, X - 100, env.gy, 110, 150, { wall: '#5e4a52', roof: '#33283a', trim: '#3a2c38', timber: 1, win: '#ffcf8a', lit: 0.6, glowWin: 1 }, R, items);
          house(c, X + 80, env.gy, 90, 120, { wall: '#4e4560', roof: '#33283a', win: '#ffcf8a', lit: 0.5, gable: 1, chimney: 1, smoke: 1, glowWin: 1 }, R, items);
        });
        items.push({ type: 'banner', x: x - 40, y: env.gy - 150, dx: 200, dy: 20, sag: 26, n: 12, cols: ['#d3a04a', '#a8443c', '#3f7f86', '#e7d6b0'], ph: x, wind: 3, m: 260 });
      }
    } },
    groundLayer({ ground: ['#3e3240', '#1b151d'], road: '#7a666a', roadHi: '#958084', edge: '#2b2129', kind: 'stone', extra(c, env, R, items) {
      for (let x = 200; x < TW; x += 400) lampPost(c, x, env.gy - 8, 96, '#1f1820', items, '#ffd08a', R);
      // well
      place(1000, 50, X => { c.fillStyle = '#4a3d48'; c.fillRect(X - 28, env.gy - 30, 56, 26); c.fillStyle = '#5c4c58'; c.fillRect(X - 32, env.gy - 34, 64, 6); c.fillStyle = '#2b2129'; c.fillRect(X - 26, env.gy - 80, 4, 48); c.fillRect(X + 22, env.gy - 80, 4, 48); c.fillRect(X - 30, env.gy - 84, 60, 6); });
    } }),
    foreLayer('#120e14', 'rocks'),
  ]
};

// FOUNDRY — interior, glow of molten bronze
SCENES.foundry = {
  sky(c, env) {
    const { w, h, gy } = env;
    c.fillStyle = lin(c, 0, 0, 0, h, [[0, '#120b0d'], [0.6, '#2e1812'], [0.85, '#5a2a14'], [1, '#1a0e0b']]);
    c.fillRect(0, 0, w, h);
    c.fillStyle = rad(c, w * 0.5, gy, 0, Math.max(w, h) * 0.7, [[0, 'rgba(255,140,50,.35)'], [1, 'rgba(255,100,40,0)']]);
    c.fillRect(0, 0, w, h);
  },
  layers: env => [
    { p: 0.15, top: env.gy, draw(c, env, R, items) { // far brick arches
      paper(c, 18, 0.5);
      for (let x = 0; x < TW; x += 200) place(x, 110, X => {
        c.fillStyle = vgrad(c, 0, env.gy, '#1e1210', '#4a2618');
        c.beginPath(); c.rect(X - 100, 0, 200, env.gy + 10);
        c.moveTo(X - 70, env.gy + 10); c.lineTo(X - 70, env.gy - 220); arcS(c, X, env.gy - 220, 70, Math.PI, 0); c.lineTo(X + 70, env.gy + 10);
        c.fill('evenodd');
        c.fillStyle = rgba('#000000', 0.25); for (let y = 10; y < env.gy; y += 14) for (let k = 0; k < 6; k++) c.fillRect(X - 100 + k * 34 + (y / 14 % 2) * 17, y, 30, 1.5);
      });
      for (let x = 100; x < TW; x += 400) items.push({ type: 'pulse', x, y: env.gy - 160, r: 120, col: '#ff7a2a', sp: 0.9, ph: x, a: 0.4, m: 150 });
    } },
    { p: 0.35, top: env.gy, draw(c, env, R, items) { // chains, hooks, a big bell mould
      for (let x = 60; x < TW; x += 140 + R() * 80) place(x, 20, X => {
        c.strokeStyle = '#120a0a'; c.lineWidth = 3; c.setLineDash([6, 3]); c.beginPath(); c.moveTo(X, 0); c.lineTo(X, env.gy * (0.3 + R() * 0.3)); c.stroke(); c.setLineDash([]);
      });
      paper(c, 16, 0.5);
      for (const bx of [420, 1220]) place(bx, 120, X => {
        c.fillStyle = '#2a1712'; bellShape(c, X, env.gy - 190, 180); c.fill();
        c.strokeStyle = '#6a3a22'; c.lineWidth = 2; c.stroke();
        c.fillStyle = '#3a2218'; c.fillRect(X - 110, env.gy - 18, 220, 20);
      });
    } },
    { live: liveParticles({ n: 40, vx: 6, vy: -30, col: '#ffa048', r: 1.2, p: 0.5, sway: 14, a: 0.9, glow: 1, fade: 1, yMin: 0.1, yMax: 0.82 }) },
    { p: 0.7, top: 260, draw(c, env, R, items) { // crucible pouring
      paper(c, 14, 0.5);
      for (const x of [700]) place(x, 160, X => {
        c.fillStyle = '#1a0f0d'; c.fillRect(X - 6, env.gy - 260, 12, 90);
        c.save(); c.translate(X, env.gy - 170); c.rotate(0.5);
        c.fillStyle = '#2c1a14'; c.beginPath(); c.moveTo(-40, -30); c.lineTo(40, -30); c.lineTo(30, 30); c.lineTo(-30, 30); c.fill();
        c.fillStyle = '#ffb24a'; c.fillRect(-36, -30, 72, 6); c.restore();
        c.fillStyle = '#3a2016'; c.fillRect(X + 10, env.gy - 40, 90, 34);
        c.fillStyle = '#ff9a3a'; c.fillRect(X + 16, env.gy - 42, 78, 5);
      });
      items.push({ type: 'pour', x: 728, y: env.gy - 158, m: 80 });
      items.push({ type: 'pulse', x: 760, y: env.gy - 40, r: 160, col: '#ff8a30', sp: 2.3, ph: 1, a: 0.6 });
    } },
    groundLayer({ ground: ['#2a1611', '#0d0807'], road: '#3e2a22', roadHi: '#5a3a28', edge: '#1a0e0b', kind: 'floor', extra(c, env, R, items) {
      for (let x = 300; x < TW; x += 600) items.push({ type: 'pulse', x, y: env.gy + 10, r: 70, col: '#ff8a40', sp: 1.7, ph: x, a: 0.3 });
    } }),
    { live: liveVignette('#000000', 0.6) },
  ]
};
ITEM.pour = (ctx, x, it, t) => {
  const pc = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 8; i++) { const y = it.y + i * 15 + (t * 90 % 15); glow(ctx, x + Math.sin(t * 9 + i) * 1.5 + i * 1.5, y, 9, '#ffb040', 0.8, 1); }
  glow(ctx, x + 14, it.y + 120, 40 + Math.sin(t * 8) * 6, '#ff9a30', 0.7);
  ctx.globalCompositeOperation = pc;
  ctx.fillStyle = '#ffe2a0'; ctx.fillRect(x - 2 + Math.sin(t * 11) * 0.7, it.y, 4, 118);
};

// FENS — fog, reed lamps on poles, barges, still water
function fensSky(c, env, R) {
  skyGrad(c, env, [[0, '#1d2a3c'], [0.5, '#3e5a66'], [0.8, '#8da49a'], [1, '#d8cfae']]);
  disc(c, env.w * 0.3, env.gy * 0.58, 20, '#f6eccc', '#e8e0c0', 160, 0.4);
  softClouds(c, env, R, 10, env.gy * 0.3, env.gy * 0.75, '#c8d2c0', 0.2);
}
function fensWater(c, env, y, col0, col1) {
  c.fillStyle = vgrad(c, y, env.gy + 40, col0, col1);
  c.fillRect(-PAD, y, TW + PAD * 3, env.h - y);
}
SCENES.fens = {
  sky: fensSky,
  layers: env => [
    { p: 0.05, top: 140, draw(c, env, R) {
      paper(c, 10, 0.15);
      const f = periodic(R, [[3, 14], [7, 8], [19, 4]]);
      ridge(c, x => f(x) + 40 + Math.max(0, Math.sin(x * TAU * 9 / TW)) * 22, env.gy - 60, env.gy - 20, '#6e8582', '#d8e0c855');
      fogBand(c, env.gy - 62, 30, '#c9d1bb', 0.7);
    } },
    { p: 0.15, top: 150, draw(c, env, R, items) {
      fensWater(c, env, env.gy - 66, '#9aab9c', '#4b6266');
      paper(c, 12, 0.25);
      // willow islands
      for (let i = 0; i < 9; i++) { const x = R() * TW, hh = 50 + R() * 50; place(x, 60, X => {
        c.fillStyle = '#4f6660'; c.beginPath(); ellS(c, X, env.gy - 64, 60, 8, 0, 0, TAU); c.fill();
        c.fillStyle = '#4a605a'; c.beginPath(); c.moveTo(X - 40, env.gy - 64); c.quadraticCurveTo(X - 50, env.gy - 64 - hh, X, env.gy - 64 - hh * 1.1); c.quadraticCurveTo(X + 50, env.gy - 64 - hh, X + 40, env.gy - 64); c.fill();
        c.fillStyle = rgba('#4a605a', 0.35); c.fillRect(X - 36, env.gy - 62, 72, hh * 0.3);
      }); }
      fogBand(c, env.gy - 60, 18, '#c9d1bb', 0.5);
    } },
    { live: liveFog(0.2, -60, '#d8dfcc', 0.45, 6, 7, 1.2) },
    { p: 0.4, top: 170, draw(c, env, R, items) {
      // barges and lamp poles on the water
      const wy = env.gy - 40;
      for (let x = 180; x < TW; x += 520 + R() * 120) place(x, 120, X => {
        c.fillStyle = '#2c3838';
        c.beginPath(); c.moveTo(X - 100, wy - 18); c.lineTo(X + 100, wy - 18); c.lineTo(X + 84, wy); c.lineTo(X - 90, wy); c.fill();
        c.fillStyle = '#3a4644'; c.fillRect(X - 50, wy - 46, 70, 28);
        c.beginPath(); c.moveTo(X - 56, wy - 46); c.quadraticCurveTo(X - 15, wy - 66, X + 26, wy - 46); c.fill();
        c.fillStyle = '#ffd08a'; c.fillRect(X - 36, wy - 38, 8, 8); c.fillRect(X - 6, wy - 38, 8, 8);
        c.strokeStyle = '#2c3838'; c.lineWidth = 2; c.beginPath(); c.moveTo(X + 60, wy - 18); c.lineTo(X + 64, wy - 90); c.stroke();
        c.fillStyle = rgba('#2c3838', 0.3); c.fillRect(X - 92, wy, 176, 14);
        items.push({ type: 'lamp', x: X - 28, y: wy - 34, r: 26, col: '#ffcc80', ph: X, soft: 1 });
        items.push({ type: 'refl', x: X - 28, y: wy + 4, len: 30, w: 16, col: '#ffcc80', ph: X });
      });
      for (let x = 60; x < TW; x += 230 + R() * 60) {
        const hh = 80 + R() * 40;
        place(x, 30, X => {
          c.strokeStyle = '#26302e'; c.lineWidth = 3; c.beginPath(); c.moveTo(X, wy + 6); c.lineTo(X + 2, wy - hh); c.stroke();
          c.beginPath(); c.moveTo(X + 2, wy - hh); c.lineTo(X + 12, wy - hh + 4); c.stroke();
          c.fillStyle = '#26302e'; c.fillRect(X + 8, wy - hh + 4, 8, 10);
          c.fillStyle = '#ffe2a0'; c.fillRect(X + 9, wy - hh + 6, 6, 6);
        });
        items.push({ type: 'lamp', x: x + 12, y: wy - hh + 9, r: 30, col: '#ffc070', ph: x });
        items.push({ type: 'refl', x: x + 12, y: wy + 8, len: 40, w: 8, col: '#ffc070', ph: x });
      }
    } },
    { live: liveShimmer(0.45, -54, 0, '#e8efd8', 30) },
    { live: liveReeds(0.7, '#33463f', '#5a6e58', 0.8, -6, 60) },
    groundLayer({ ground: ['#2c3a36', '#121a19'], road: '#5e5246', roadHi: '#7a6a58', edge: '#2a221c', kind: 'plank', extra(c, env) {
      c.fillStyle = vgrad(c, env.gy + 40, env.h, '#3c5050', '#141e1e'); c.fillRect(-PAD, env.gy + 44, TW + PAD * 3, env.h);
      c.fillStyle = '#2a221c'; for (let x = 30; x < TW; x += 160) c.fillRect(x, env.gy + 36, 7, 40);
    } }),
    { live: liveShimmer(1, 52, 10, '#c8d8c8', 24) },
    { live: null },
    { live: liveFog(1.1, 30, '#c8d2bc', 0.25, 4, 10, 1.4) },
  ]
};
// reeds in the foreground must sit at the bottom of the screen
SCENES.fens.layers = (orig => env => { const L = orig(env); L[L.length - 2] = { live: (ctx, camX, e, t) => liveReeds(1.25, '#18211e', '#2e3f38', 1.1, e.h - e.gy + 4, 80)(ctx, camX, e, t) }; return L; })(SCENES.fens.layers);

// FENS SHRINE — half-sunk stone bell-house
SCENES.fens_shrine = {
  sky(c, env, R) { fensSky(c, env, R); c.fillStyle = 'rgba(30,50,60,.25)'; c.fillRect(0, 0, env.w, env.h); },
  layers: env => [
    SCENES.fens.layers(env)[0],
    { p: 0.2, top: 360, draw(c, env, R, items) {
      fensWater(c, env, env.gy - 60, '#8a9e94', '#3e5254');
      paper(c, 18, 0.35);
      for (const X0 of [800]) place(X0, 220, X => {
        c.save(); c.translate(X, env.gy - 56); c.rotate(-0.06);
        // stone house, sunk
        c.fillStyle = vgrad(c, -280, 0, '#7d8a84', '#4a5856');
        c.fillRect(-150, -220, 300, 230);
        c.beginPath(); c.moveTo(-175, -220); c.lineTo(0, -330); c.lineTo(175, -220); c.fill();
        c.fillStyle = '#3a4846'; c.beginPath(); c.moveTo(-60, 10); c.lineTo(-60, -130); arcS(c, 0, -130, 60, Math.PI, 0); c.lineTo(60, 10); c.fill();
        c.fillStyle = '#a88a52'; bellShape(c, 0, -170, 90); c.fill();
        c.fillStyle = '#c8a868'; c.beginPath(); ellS(c, -14, -130, 6, 26, 0.1, 0, TAU); c.fill();
        c.strokeStyle = rgba('#20302e', 0.6); c.lineWidth = 2;
        for (let i = 0; i < 12; i++) { c.beginPath(); const y = -210 + i * 18; c.moveTo(-150, y); c.lineTo(-62, y); c.moveTo(62, y); c.lineTo(150, y); c.stroke(); }
        c.strokeStyle = '#2a3634'; c.lineWidth = 2; c.beginPath(); c.moveTo(70, -220); c.lineTo(90, -150); c.lineTo(80, -100); c.lineTo(110, -40); c.stroke();
        // moss
        c.fillStyle = '#5e7a52'; for (let i = 0; i < 20; i++) { ellipse(c, -150 + R() * 300, -220 + R() * 30, 6 + R() * 12, 3 + R() * 4); c.fill(); }
        c.restore();
        c.fillStyle = rgba('#4a5856', 0.35); c.fillRect(X - 150, env.gy - 54, 300, 60);
        items.push({ type: 'pulse', x: X, y: env.gy - 160, r: 120, col: '#ffd890', sp: 0.8, ph: 0, a: 0.35, m: 200 });
      });
      fogBand(c, env.gy - 56, 24, '#c9d1bb', 0.6);
    } },
    { live: liveFog(0.3, -50, '#d8dfcc', 0.5, 6, 6, 1.3) },
    SCENES.fens.layers(env)[5],
    { live: liveShimmer(0.45, -50, 0, '#e8efd8', 24) },
    ...SCENES.fens.layers(env).slice(6),
  ]
};

// LANTHORN — canal city of lamps at night
SCENES.lanthorn = {
  sky(c, env, R) {
    skyGrad(c, env, [[0, '#070a1c'], [0.55, '#16204a'], [0.85, '#3a3a6a'], [1, '#6b4a6a']]);
    stars(c, env, R, Math.round(env.w * env.gy / 1400), env.gy * 0.7, '#dfe6ff');
    disc(c, env.w * 0.18, env.gy * 0.22, 18, '#f2ecd6', '#c8d0ff', 120, 0.25);
    c.fillStyle = rad(c, env.w / 2, env.gy, 0, env.w * 0.8, [[0, 'rgba(255,170,90,.28)'], [1, 'rgba(255,150,80,0)']]); c.fillRect(0, 0, env.w, env.h);
  },
  layers: env => [
    { live: liveStars(17, 30, 0.55, '#e8ecff') },
    { p: 0.1, top: 330, draw(c, env, R, items) {
      paper(c, 10, 0.25);
      const col = '#26284a';
      for (let x = 0; x < TW; x += 26 + R() * 30) { const w = 24 + R() * 30, hh = 80 + R() * 160; place(x, w, X => house(c, X, env.gy - 40, w, hh, { wall: col, roof: col, trim: col, win: '#ffc86a', lit: 0.5, flat: R() < 0.5, gable: 1 }, R)); }
      for (const tx of [300, 1050]) tower(c, tx, env.gy - 40 - 160, 30, 120, { wall: col, roof: col, dark: '#ffcf80', spire: 50 });
      c.fillStyle = rgba('#ffb070', 0.18); c.fillRect(-PAD, env.gy - 110, TW + PAD * 3, 80);
    } },
    { p: 0.3, top: 300, draw(c, env, R, items) {
      // water
      c.fillStyle = vgrad(c, env.gy - 40, env.h, '#20264a', '#0a0c1c'); c.fillRect(-PAD, env.gy - 40, TW + PAD * 3, env.h);
      paper(c, 12, 0.35);
      for (let x = 0; x < TW; x += 60 + R() * 30) {
        const w = 56 + R() * 20, hh = 110 + R() * 120;
        const wall = ['#2e2c58', '#36305a', '#2a3456'][Math.floor(R() * 3)];
        place(x, w, X => house(c, X, env.gy - 40, w, hh, { wall, roof: '#1c1c3a', trim: '#1c1c3a', win: '#ffcf7a', lit: 0.5, gable: R() < 0.6, arched: 1, glowWin: 1, chimney: R() < 0.3 }, R, items));
      }
      // bridge arches
      for (const bx of [400, 1200]) place(bx, 160, X => {
        c.fillStyle = '#25244a';
        c.beginPath(); c.moveTo(X - 150, env.gy - 40); c.lineTo(X - 150, env.gy - 80); c.quadraticCurveTo(X, env.gy - 110, X + 150, env.gy - 80); c.lineTo(X + 150, env.gy - 40);
        c.lineTo(X + 100, env.gy - 40); c.quadraticCurveTo(X, env.gy - 100, X - 100, env.gy - 40); c.fill();
      });
      for (let x = 0; x < TW; x += 400) items.push({ type: 'lampstring', x, y: env.gy - 200, dx: 380, dy: 10, sag: 40, n: 9, col: '#ffb86a', ph: x, m: 400 });
      for (let x = 50; x < TW; x += 120) items.push({ type: 'refl', x, y: env.gy - 36, len: 60, w: 14, col: '#ffbf70', ph: x });
    } },
    { live: liveShimmer(0.4, -36, 0, '#ffd8a0', 36) },
    { live: liveParticles({ n: 14, vx: 5, vy: -6, col: '#ffcf80', r: 1.4, p: 0.6, sway: 16, a: 0.6, glow: 1, fade: 1, yMin: 0.3, yMax: 0.75 }) },
    groundLayer({ ground: ['#24223a', '#0b0b16'], road: '#4a4460', roadHi: '#5e5676', edge: '#1a1828', kind: 'stone', extra(c, env, R, items) {
      for (let x = 120; x < TW; x += 400) lampPost(c, x, env.gy - 8, 100, '#141222', items, '#ffd08a', R);
      c.fillStyle = vgrad(c, env.gy + 44, env.h, '#1e2448', '#06070f'); c.fillRect(-PAD, env.gy + 44, TW + PAD * 3, env.h);
      for (let x = 120; x < TW; x += 400) items.push({ type: 'refl', x: x + 10, y: env.gy + 50, len: 80, w: 16, col: '#ffcf80', ph: x });
    } }),
    { live: liveShimmer(1, 50, 0, '#ffd8a0', 20) },
  ]
};

// ARCHIVE — vast shelves, hanging lamps
function shelf(c, x, b, w, hh, col, bookCols, R, dark) {
  c.fillStyle = col; c.fillRect(x - w / 2, b - hh, w, hh);
  const rows = Math.floor(hh / 34);
  for (let r = 0; r < rows; r++) {
    const y = b - hh + 6 + r * 34;
    c.fillStyle = dark; c.fillRect(x - w / 2 + 5, y, w - 10, 28);
    let bx = x - w / 2 + 6;
    while (bx < x + w / 2 - 8) {
      const bw = 3 + R() * 6, bh = 16 + R() * 11;
      if (R() < 0.08) { bx += bw + 4; continue; }
      c.fillStyle = bookCols[Math.floor(R() * bookCols.length)];
      if (R() < 0.06) { c.save(); c.translate(bx, y + 28); c.rotate(-0.3); c.fillRect(0, -bh, bw, bh); c.restore(); bx += bw + 6; }
      else { c.fillRect(bx, y + 28 - bh, bw, bh); bx += bw + 0.6; }
    }
  }
}
SCENES.archive = {
  sky(c, env) {
    c.fillStyle = lin(c, 0, 0, 0, env.h, [[0, '#06070f'], [0.5, '#141634'], [0.8, '#2a2236'], [1, '#0a0a12']]);
    c.fillRect(0, 0, env.w, env.h);
    c.fillStyle = rad(c, env.w / 2, env.gy * 0.4, 0, env.w, [[0, 'rgba(255,200,120,.12)'], [1, 'rgba(0,0,0,0)']]); c.fillRect(0, 0, env.w, env.h);
  },
  layers: env => [
    { p: 0.1, top: env.gy, draw(c, env, R) {
      const books = ['#2c2a4a', '#3a2c40', '#2a3442', '#40302a'];
      for (let x = 0; x < TW; x += 100) place(x, 50, X => shelf(c, X, env.gy - 60, 96, env.gy - 40, '#1c1c32', books, R, '#121224'));
      c.fillStyle = rgba('#0c0c1a', 0.55); c.fillRect(-PAD, 0, TW + PAD * 3, env.gy);
      fogBand(c, env.gy - 80, 60, '#5a4a6a', 0.35);
    } },
    { p: 0.3, top: env.gy, draw(c, env, R, items) {
      paper(c, 14, 0.5);
      const books = ['#5a3a3a', '#3a4a62', '#6a5a3a', '#4a3a5a', '#2e4a44', '#7a4a32'];
      for (let x = 0; x < TW; x += 260) place(x, 120, X => {
        shelf(c, X, env.gy - 20, 200, env.gy * 0.9, '#2c2234', books, R, '#1a1420');
        c.fillStyle = '#3a2c3e'; c.fillRect(X - 104, env.gy * 0.1 - 30, 208, 14);
      });
      // ladder
      place(520, 40, X => { c.save(); c.translate(X, env.gy - 20); c.rotate(-0.12); c.strokeStyle = '#4a3428'; c.lineWidth = 4; c.beginPath(); c.moveTo(-14, 0); c.lineTo(-14, -300); c.moveTo(14, 0); c.lineTo(14, -300); c.stroke(); c.lineWidth = 3; for (let y = -20; y > -300; y -= 24) { c.beginPath(); c.moveTo(-14, y); c.lineTo(14, y); c.stroke(); } c.restore(); });
    } },
    { live: liveParticles({ n: 40, vx: 3, vy: 2, col: '#ffe0a8', r: 1, p: 0.5, sway: 10, swayF: 0.5, a: 0.5, fade: 1, yMin: 0.05, yMax: 0.8 }) },
    { p: 0.6, top: env.gy, itemsOnly: true, draw(c, env, R, items) { // hanging lamps (drawn live: no tall transparent tile)
      for (let x = 100; x < TW; x += 320) items.push({ type: 'hanglamp', x, y: env.gy * (0.25 + R() * 0.25), r: 90, col: '#ffbe70', ph: x, m: 100 });
    } },
    groundLayer({ ground: ['#241c26', '#0a080c'], road: '#3e3040', roadHi: '#58445a', edge: '#160f18', kind: 'floor' }),
    { live: liveVignette('#000000', 0.55) },
  ]
};

// STAIR — mountain stair, prayer banners, snow wind
function coldSky(c, env, R) {
  skyGrad(c, env, [[0, '#3a4a78'], [0.5, '#8a9ac0'], [0.85, '#d8d4e0'], [1, '#f2dccc']]);
  softClouds(c, env, R, 16, env.gy * 0.15, env.gy * 0.7, '#ffffff', 0.25);
  disc(c, env.w * 0.8, env.gy * 0.3, 16, '#fffaf0', '#ffffff', 140, 0.3);
}
SCENES.stair = {
  sky: coldSky,
  layers: env => [
    { p: 0.04, top: 400, draw(c, env, R) {
      const f = peaks(R, [[2, 160], [5, 80], [13, 26]]);
      paper(c, 14, 0.15);
      ridge(c, x => f(x) + 60, env.gy - 40, env.gy, vgrad(c, env.gy - 360, env.gy, '#e6ecf6', '#9aa6c4'), '#ffffff');
      // shadow sides
      noPaper(c);
      c.fillStyle = rgba('#6a7aa6', 0.35);
      c.beginPath(); c.moveTo(-PAD, env.gy);
      for (let x = -PAD; x <= TW + PAD * 2; x += 4) { const y = env.gy - 40 - f(x) - 60, y2 = env.gy - 40 - f(x + 4) - 60; c.lineTo(x, y2 > y ? y : y + 30); }
      c.lineTo(TW + PAD * 2, env.gy); c.fill();
      fogBand(c, env.gy - 40, 40, '#e6e8f2', 0.7);
    } },
    { p: 0.15, top: 300, draw(c, env, R, items) {
      paper(c, 12, 0.25);
      const f = peaks(R, [[3, 90], [7, 40], [17, 12]]);
      ridge(c, x => f(x) + 30, env.gy - 10, env.gy + 10, vgrad(c, env.gy - 200, env.gy, '#8090b4', '#5a6890'), '#f0f4ffaa');
      // snow caps
      noPaper(c);
      c.fillStyle = '#eef2fa';
      c.beginPath();
      for (let x = -PAD; x <= TW + PAD * 2; x += 4) { const y = env.gy - 10 - f(x) - 30; x === -PAD ? c.moveTo(x, y) : c.lineTo(x, y); }
      for (let x = TW + PAD * 2; x >= -PAD; x -= 4) { const y = env.gy - 10 - f(x) - 30; c.lineTo(x, y + Math.max(0, f(x) - 50) * 0.5 + 2 + Math.abs(Math.sin(x * 0.07)) * 6); }
      c.fill();
      // monastery far above
      place(1100, 50, X => { const y = env.gy - 10 - f(1100) - 30; c.fillStyle = '#4a5478'; c.fillRect(X - 20, y - 30, 40, 30); c.beginPath(); c.moveTo(X - 24, y - 30); c.lineTo(X, y - 50); c.lineTo(X + 24, y - 30); c.fill(); });
      fogBand(c, env.gy, 40, '#e6e8f2', 0.6);
    } },
    { live: liveFog(0.25, -20, '#f2f4fa', 0.5, 6, 18, 1.4) },
    { p: 0.5, top: 300, draw(c, env, R, items) {
      paper(c, 14, 0.35);
      // rock outcrops with pines
      const f = periodic(R, [[4, 30], [9, 14]]);
      ridge(c, x => 60 + f(x), env.gy, env.gy + 10, vgrad(c, env.gy - 120, env.gy, '#4a5072', '#2c3050'), '#c8d4f080', 2);
      noPaper(c);
      for (let i = 0; i < 26; i++) { const x = R() * TW, hh = 40 + R() * 50; place(x, 20, X => pine(c, X, env.gy - 60 - f(X) + 8, hh, '#1e2a3c')); }
      c.strokeStyle = '#e8eef8'; c.lineWidth = 3.5; c.lineJoin = 'round';
      c.beginPath(); for (let x = -PAD; x <= TW + PAD * 2; x += 4) { const y = env.gy - 60 - f(x) + 1; x === -PAD ? c.moveTo(x, y) : c.lineTo(x, y); } c.stroke();
      // banner poles
      for (let x = 100; x < TW; x += 400) {
        place(x, 10, X => { c.fillStyle = '#2a2430'; c.fillRect(X - 2, env.gy - 190, 4, 190); c.fillRect(X + 258, env.gy - 160, 4, 160); });
        items.push({ type: 'banner', x, y: env.gy - 186, dx: 260, dy: 26, sag: 30, n: 14, cols: ['#c8423a', '#e8c25a', '#3a7aa8', '#f2ecdc', '#4a9a6a'], ph: x, wind: 9, blow: 6, m: 300 });
      }
    } },
    groundLayer({ ground: ['#d6dcea', '#7a84a2'], road: '#8a8aa0', roadHi: '#a8a8bc', edge: '#4a4a62', kind: 'stone', verge: '#eef2fa', extra(c, env, R) {
      // stair risers suggestion
      for (let x = 0; x < TW; x += 64) { c.fillStyle = rgba('#3a3a52', 0.35); c.fillRect(x, env.gy - 8, 3, 44); }
      for (let x = 260; x < TW; x += 700) place(x, 30, X => { c.fillStyle = '#6a6a84'; for (let k = 0; k < 4; k++) { ellipse(c, X + (k % 2) * 3, env.gy - 14 - k * 11, 16 - k * 3, 6); c.fill(); } });
    } }),
    foreLayer('#e8eef8', 'snow', 1.3),
    { live: liveParticles({ n: 120, vx: -180, vy: 60, col: '#ffffff', r: 1.4, p: 1.2, sway: 6, a: 0.85 }) },
  ]
};

// HIGHCHOIR — monastery terraces above clouds
SCENES.highchoir = {
  sky(c, env, R) {
    skyGrad(c, env, [[0, '#2e3a7a'], [0.4, '#7a7ab8'], [0.7, '#e2b4c4'], [0.9, '#ffd8a8'], [1, '#fff0d0']]);
    stars(c, env, R, 80, env.gy * 0.3, '#ffffff', 0.6);
    disc(c, env.w * 0.25, env.gy * 0.8, 30, '#fff4d8', '#ffd8a0', 260, 0.55);
    softClouds(c, env, R, 10, env.gy * 0.3, env.gy * 0.6, '#ffe2d0', 0.3);
  },
  layers: env => [
    { p: 0.03, top: 340, draw(c, env, R) {
      const f = peaks(R, [[2, 120], [5, 50]]);
      paper(c, 10, 0.15);
      ridge(c, x => f(x) + 20, env.gy - 70, env.gy, vgrad(c, env.gy - 220, env.gy - 60, '#b8a8d0', '#e8c8d0'), '#fff4e8');
      cloudBank(c, R, env.gy - 60, 30, 20, 40, '#f6e2e2', '#ffffff');
    } },
    { p: 0.12, top: 120, draw(c, env, R) {
      paper(c, 12, 0.2);
      c.fillStyle = '#f2dcdc'; c.fillRect(-PAD, env.gy - 40, TW + PAD * 3, env.h);
      cloudBank(c, R, env.gy - 30, 34, 26, 50, '#f8e8e4', '#ffffff');
    } },
    { p: 0.3, top: 420, draw(c, env, R, items) {
      paper(c, 16, 0.3);
      // monastery buildings stepped on a crag
      for (const X0 of [500, 1300]) place(X0, 300, X => {
        c.fillStyle = '#6a5a7a';
        c.beginPath(); c.moveTo(X - 260, env.gy + 10); c.lineTo(X - 190, env.gy - 120); c.lineTo(X - 80, env.gy - 150); c.lineTo(X + 120, env.gy - 140); c.lineTo(X + 240, env.gy - 60); c.lineTo(X + 280, env.gy + 10); c.fill();
        const wall = '#efe4dc', roof = '#9a4a4a';
        house(c, X - 120, env.gy - 140, 110, 80, { wall, roof, trim: wall, win: '#ffcf7a', lit: 0.4, arched: 1, gable: 1 }, R, items);
        house(c, X + 40, env.gy - 146, 140, 110, { wall, roof, trim: wall, win: '#ffcf7a', lit: 0.4, arched: 1 }, R, items);
        tower(c, X + 140, env.gy - 140, 34, 130, { wall, dark: '#5a4050', roof, spire: 50, bell: '#e0b060', lampCol: '#ffe0a0' }, items);
        c.fillStyle = wall; c.beginPath(); arcS(c, X + 40, env.gy - 256, 40, Math.PI, 0); c.fill();
        c.fillStyle = '#d6a050'; c.fillRect(X + 38, env.gy - 316, 4, 24);
        c.fillStyle = rgba('#000000', 0.15); c.fillRect(X - 10, env.gy - 150, 140, 4);
      });
      cloudBank(c, R, env.gy + 12, 30, 30, 46, '#fbeeea', '#ffffff');
    } },
    { live: liveFog(0.35, -10, '#fff4f0', 0.55, 6, 10, 1.6) },
    { p: 0.7, top: 120, draw(c, env, R, items) {
      for (let x = 300; x < TW; x += 800) items.push({ type: 'banner', x, y: env.gy - 120, dx: 240, dy: 0, sag: 22, n: 10, cols: ['#f2ecdc', '#e2b04a', '#f2ecdc', '#9a4a4a'], ph: x, wind: 4, m: 260 });
      for (let x = 300; x < TW; x += 800) place(x, 10, X => { c.fillStyle = '#7a6478'; c.fillRect(X - 3, env.gy - 124, 6, 124); c.fillRect(X + 237, env.gy - 124, 6, 124); });
    } },
    groundLayer({ ground: ['#b8a4b4', '#6a5a72'], road: '#d8c8c8', roadHi: '#ece0dc', edge: '#7a6a7a', kind: 'floor', extra(c, env) {
      // balustrade at the front edge
      c.fillStyle = '#e8dcd6'; c.fillRect(-PAD, env.gy + 40, TW + PAD * 3, 8);
      for (let x = 0; x < TW; x += 20) { c.fillStyle = '#d4c4c4'; ellipse(c, x + 10, env.gy + 62, 5, 14); c.fill(); }
      c.fillStyle = '#e8dcd6'; c.fillRect(-PAD, env.gy + 74, TW + PAD * 3, 8);
      c.fillStyle = vgrad(c, env.gy + 82, env.h, '#f4e2dc', '#c8b0c0'); c.fillRect(-PAD, env.gy + 82, TW + PAD * 3, env.h);
    } }),
    { live: liveParticles({ n: 18, vx: 10, vy: 4, col: '#ffffff', r: 1.2, p: 0.9, sway: 12, a: 0.5, fade: 1, yMin: 0.2, yMax: 0.9 }) },
  ]
};

// HUSHED — grey, drained, ash-still
function hushSky(c, env, R) {
  skyGrad(c, env, [[0, '#6c6e72'], [0.6, '#9a9a9c'], [1, '#c4c2be']]);
  disc(c, env.w * 0.6, env.gy * 0.35, 30, '#d8d6d0', '#e0ded8', 120, 0.25);
  softClouds(c, env, R, 14, env.gy * 0.2, env.gy * 0.8, '#b8b8b8', 0.3);
}
SCENES.hushed = {
  sky: hushSky,
  layers: env => [
    { p: 0.05, top: 160, draw(c, env, R) {
      paper(c, 10, 0.1);
      const f = periodic(R, [[2, 30], [5, 18], [11, 6]]);
      ridge(c, x => f(x) + 60, env.gy - 30, env.gy, '#a2a2a2', null);
      fogBand(c, env.gy - 30, 30, '#c8c6c2', 0.8);
    } },
    { p: 0.2, top: 220, draw(c, env, R) {
      paper(c, 10, 0.15);
      const f = periodic(R, [[3, 20], [7, 10]]);
      ridge(c, x => f(x) + 30, env.gy - 10, env.gy + 10, '#8a8a8c', null);
      for (let i = 0; i < 22; i++) { const x = R() * TW, hh = 60 + R() * 70; place(x, 40, X => bareTree(c, X, env.gy - 10 - f(X) - 26, hh, '#7a7a7c', R)); }
      // ruined house
      place(900, 80, X => { c.fillStyle = '#7e7e80'; c.beginPath(); c.moveTo(X - 50, env.gy - 30); c.lineTo(X - 50, env.gy - 100); c.lineTo(X - 10, env.gy - 130); c.lineTo(X + 10, env.gy - 108); c.lineTo(X + 24, env.gy - 116); c.lineTo(X + 50, env.gy - 90); c.lineTo(X + 50, env.gy - 30); c.fill(); c.fillStyle = '#6a6a6c'; c.fillRect(X - 30, env.gy - 80, 14, 16); c.fillRect(X + 10, env.gy - 80, 14, 16); });
      fogBand(c, env.gy, 30, '#bcbab6', 0.7);
    } },
    { live: liveFog(0.3, -20, '#cfcdc8', 0.5, 6, 2, 1.4) },
    { p: 0.55, top: 260, draw(c, env, R) {
      paper(c, 12, 0.25);
      for (let i = 0; i < 9; i++) { const x = R() * TW, hh = 140 + R() * 100; place(x, 80, X => bareTree(c, X, env.gy + 2, hh, '#4e4e52', R, 7)); }
      // broken fence
      c.fillStyle = '#5a5a5e';
      for (let x = 0; x < TW; x += 40) { if (R() < 0.3) continue; place(x, 6, X => { c.save(); c.translate(X, env.gy); c.rotate((R() - 0.5) * 0.3); c.fillRect(-2, -40 - R() * 10, 5, 44); c.restore(); }); }
      c.fillRect(-PAD, env.gy - 30, TW + PAD * 3, 3);
    } },
    groundLayer({ ground: ['#7a7a7c', '#3a3a3c'], road: '#8c8a88', roadHi: '#a2a09c', edge: '#4a4a4c', kind: 'dirt', verge: '#6a6a6c', tufts: '#5c5c5e' }),
    foreLayer('#2c2c2e', 'grass'),
    { live: liveParticles({ n: 60, vx: 3, vy: 9, col: '#e8e6e2', r: 1.3, p: 0.8, sway: 8, swayF: 0.4, a: 0.6 }) },
  ]
};
SCENES.hushed_shrine = {
  sky(c, env, R) { hushSky(c, env, R); c.fillStyle = 'rgba(40,40,44,.2)'; c.fillRect(0, 0, env.w, env.h); },
  layers: env => [
    SCENES.hushed.layers(env)[0],
    { p: 0.22, top: 380, draw(c, env, R, items) {
      paper(c, 16, 0.25);
      place(800, 240, X => {
        const b = env.gy;
        c.fillStyle = '#8a8a8c';
        c.fillRect(X - 160, b - 30, 320, 30);
        for (const px of [-120, 120]) { c.fillRect(X + px - 18, b - 250, 36, 220); }
        c.fillStyle = '#7a7a7c';
        c.beginPath(); c.moveTo(X - 180, b - 250); c.lineTo(X - 40, b - 330); c.lineTo(X + 20, b - 300); c.lineTo(X + 30, b - 320); c.lineTo(X + 180, b - 250); c.closePath(); c.fill();
        c.strokeStyle = '#5c5c5e'; c.lineWidth = 3; c.beginPath(); c.moveTo(X, b - 255); c.lineTo(X, b - 220); c.stroke();
        // dead bell, cracked
        c.fillStyle = '#9c9a96'; bellShape(c, X, b - 220, 150); c.fill();
        c.strokeStyle = '#4e4e50'; c.lineWidth = 3; c.beginPath(); c.moveTo(X + 10, b - 210); c.lineTo(X - 6, b - 160); c.lineTo(X + 18, b - 120); c.lineTo(X + 4, b - 80); c.stroke();
        c.fillStyle = '#b4b2ae'; c.beginPath(); ellS(c, X - 30, b - 150, 7, 36, 0.12, 0, TAU); c.fill();
        // fallen stones
        c.fillStyle = '#6e6e70'; for (let i = 0; i < 6; i++) { c.fillRect(X - 200 + R() * 400, b - 14 - R() * 6, 20 + R() * 20, 14); }
      });
      fogBand(c, env.gy - 10, 26, '#c4c2be', 0.6);
    } },
    { live: liveFog(0.3, -20, '#cfcdc8', 0.45, 5, 2, 1.4) },
    groundLayer({ ground: ['#7a7a7c', '#3a3a3c'], road: '#8c8a88', roadHi: '#a2a09c', edge: '#4a4a4c', kind: 'stone', verge: '#6a6a6c' }),
    foreLayer('#2c2c2e', 'rocks'),
    { live: liveParticles({ n: 50, vx: 2, vy: 7, col: '#e8e6e2', r: 1.3, p: 0.8, sway: 8, swayF: 0.4, a: 0.55 }) },
  ]
};

// MOUTH — vast dark gorge / gate under a pale aurora
SCENES.mouth = {
  sky(c, env, R) {
    skyGrad(c, env, [[0, '#03050c'], [0.5, '#0a1222'], [0.85, '#1a2234'], [1, '#2a2c3a']]);
    stars(c, env, R, Math.round(env.w * env.gy / 700), env.gy, '#d8f0ff');
  },
  layers: env => [
    { live: liveAurora(['#7affc8', '#9ad8ff', '#c8a8ff'], 0.08, 0.6) },
    { live: liveStars(41, 40, 0.8, '#e8f8ff') },
    { p: 0.06, top: Math.min(env.gy * 0.95, 560), draw(c, env, R, items) {
      paper(c, 20, 0.5);
      // the gate between converging cliffs
      for (const X0 of [800]) place(X0, 800, X => {
        const b = env.gy - 20, top = Math.max(40, env.gy - 540);
        c.fillStyle = vgrad(c, top, b, '#141a26', '#22283a');
        const cliff = (s0, pts) => { c.beginPath(); c.moveTo(X + s0 * 800, b); let px = null;
          for (let i = 0; i < pts.length - 1; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[i + 1]; for (let k = 0; k <= 8; k++) { const u = k / 8; c.lineTo(X + s0 * (x0 + (x1 - x0) * u), top + y0 + (y1 - y0) * u + (k % 8 ? (R() - 0.5) * 26 : 0)); } }
          c.lineTo(X + s0 * 110, b); c.fill(); void px; };
        cliff(-1, [[800, 40], [620, 0], [450, 50], [300, 60], [220, 140], [160, 180]]);
        cliff(1, [[800, 10], [640, 30], [480, -10], [320, 40], [230, 120], [170, 200]]);
        // colossal arch between them
        c.fillStyle = '#1a1e2c';
        c.beginPath(); c.moveTo(X - 160, b); c.lineTo(X - 150, b - 260); c.quadraticCurveTo(X, b - 400, X + 150, b - 260); c.lineTo(X + 160, b); c.lineTo(X + 110, b); c.lineTo(X + 100, b - 240); c.quadraticCurveTo(X, b - 330, X - 100, b - 240); c.lineTo(X - 110, b); c.fill();
        // glow within the gate
        c.fillStyle = rad(c, X, b - 40, 0, 200, [[0, 'rgba(200,230,255,.35)'], [1, 'rgba(160,200,255,0)']]); c.fillRect(X - 200, b - 240, 400, 240);
        // seven tiny lights along the arch
        for (let i = 0; i < 7; i++) { const a = Math.PI + Math.PI * (i + 0.5) / 7; items.push({ type: 'pulse', x: X + Math.cos(a) * 125, y: b - 250 + Math.sin(a) * 120 * 0.8, r: 14, col: '#c8f0ff', sp: 1.5, ph: i, a: 0.9, m: 300 }); }
      });
      fogBand(c, env.gy - 20, 30, '#2a3a4a', 0.6);
    } },
    { live: liveFog(0.15, -30, '#6a8aa0', 0.25, 6, 5, 1.6) },
    { p: 0.3, top: 300, draw(c, env, R) {
      paper(c, 16, 0.5);
      const f = peaks(R, [[3, 120], [7, 60], [17, 20]]);
      ridge(c, x => 40 + f(x) * (0.4 + 0.6 * Math.abs(Math.sin(x * Math.PI / TW * 2))), env.gy, env.gy + 10, vgrad(c, env.gy - 260, env.gy, '#0e1220', '#1a2030'), '#9ad8ff40', 1.5);
      // stone pillars / standing stones
      for (let i = 0; i < 10; i++) { const x = R() * TW, hh = 50 + R() * 80; place(x, 20, X => { c.fillStyle = '#0c0f1a'; c.beginPath(); c.moveTo(X - 10, env.gy); c.lineTo(X - 7, env.gy - hh); c.lineTo(X + 3, env.gy - hh - 8); c.lineTo(X + 10, env.gy); c.fill(); }); }
    } },
    groundLayer({ ground: ['#1a1e2a', '#05060a'], road: '#2c3040', roadHi: '#3a4056', edge: '#0c0e16', kind: 'stone', verge: '#12141e' }),
    foreLayer('#05060a', 'rocks'),
    { live: liveParticles({ n: 30, vx: 2, vy: -6, col: '#b8e8ff', r: 1, p: 0.8, sway: 10, a: 0.6, glow: 1, fade: 1, yMin: 0.3, yMax: 0.85 }) },
  ]
};

// LASTBELL — an immense bell in darkness, ringed with seven lights
SCENES.lastbell = {
  sky(c, env) {
    const { w, h, gy } = env;
    c.fillStyle = '#030306'; c.fillRect(0, 0, w, h);
    c.fillStyle = rad(c, w / 2, gy * 0.5, 0, Math.max(w, h) * 0.6, [[0, 'rgba(60,70,110,.45)'], [1, 'rgba(0,0,0,0)']]); c.fillRect(0, 0, w, h);
    // the bell — fixed, centred
    const s = Math.min(w * 0.7, gy * 0.85), bx = w / 2, by = gy - s * 1.02;
    c.strokeStyle = '#0a0a12'; c.lineWidth = 10; c.beginPath(); c.moveTo(bx, 0); c.lineTo(bx, by + 10); c.stroke();
    c.fillStyle = lin(c, bx - s / 2, 0, bx + s / 2, 0, [[0, '#0c0c14'], [0.35, '#3a3446'], [0.5, '#4a4258'], [0.7, '#1c1a26'], [1, '#08080e']]);
    bellShape(c, bx, by, s); c.fill();
    c.strokeStyle = 'rgba(180,190,255,.25)'; c.lineWidth = 2; c.beginPath(); ellS(c, bx, by + s * 0.92, s * 0.55, s * 0.08, 0, 0, Math.PI); c.stroke();
    for (const k of [0.3, 0.38, 0.8]) { c.strokeStyle = 'rgba(200,200,255,.08)'; c.lineWidth = 3; c.beginPath(); ellS(c, bx, by + s * k, s * (0.2 + k * 0.38), s * 0.03, 0, 0, Math.PI); c.stroke(); }
    // inscriptions
    c.fillStyle = 'rgba(200,190,255,.1)';
    for (let i = 0; i < 28; i++) c.fillRect(bx - s * 0.3 + i * s * 0.6 / 28, by + s * 0.5, 4, 8 + (i % 3) * 3);
  },
  layers: env => [
    { live: (ctx, camX, env2, t) => {
      const { w, gy } = env2, s = Math.min(w * 0.7, gy * 0.85), bx = w / 2, by = gy - s * 1.02;
      const pc = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 7; i++) {
        const a = -Math.PI / 2 + i * TAU / 7 + t * 0.05;
        const x = bx + Math.cos(a) * s * 0.85, y = by + s * 0.5 + Math.sin(a) * s * 0.62;
        const f = 0.7 + 0.3 * Math.sin(t * 1.3 + i * 0.9);
        glow(ctx, x, y, 60 * f, ['#ffd27a', '#ff9a6a', '#ff7aa8', '#c88aff', '#7aa8ff', '#7affd8', '#d8ff8a'][i], 0.55);
        glow(ctx, x, y, 10, '#ffffff', 0.9, 1);
      }
      glow(ctx, bx, by + s * 0.95, s * 0.5, '#6a7aff', 0.15 + 0.05 * Math.sin(t));
      ctx.globalCompositeOperation = pc;
    } },
    { live: liveParticles({ n: 40, vx: 2, vy: -4, col: '#c8d0ff', r: 0.9, p: 0.2, sway: 10, a: 0.5, glow: 1, fade: 1, yMin: 0.05, yMax: 0.8 }) },
    groundLayer({ ground: ['#12121c', '#020204'], road: '#1e1e2c', roadHi: '#2a2a3c', edge: '#08080e', kind: 'floor', extra(c, env) {
      c.strokeStyle = 'rgba(160,170,255,.15)'; c.lineWidth = 2; c.beginPath(); c.moveTo(-PAD, env.gy + 14); c.lineTo(TW + PAD * 2, env.gy + 14); c.stroke();
    } }),
    { live: liveVignette('#000000', 0.7) },
  ]
};

// CAMP — night clearing, stars
function nightSky(c, env, R, moon = true) {
  skyGrad(c, env, [[0, '#04061a'], [0.6, '#121a40'], [0.9, '#2a2a52'], [1, '#40365a']]);
  // milky way band
  c.save(); c.translate(env.w / 2, env.gy * 0.4); c.rotate(-0.35);
  c.fillStyle = lin(c, 0, -80, 0, 80, [[0, 'rgba(160,170,255,0)'], [0.5, 'rgba(180,180,255,.13)'], [1, 'rgba(160,170,255,0)']]);
  c.fillRect(-env.w, -80, env.w * 2, 160);
  for (let i = 0; i < 400; i++) { c.fillStyle = `rgba(230,230,255,${0.2 + R() * 0.5})`; const u = (R() - 0.5) * env.w * 2, v = (R() + R() + R() - 1.5) * 50; c.fillRect(u, v, 1, 1); }
  c.restore();
  stars(c, env, R, Math.round(env.w * env.gy / 500), env.gy * 0.9, '#e8ecff');
  if (moon) { disc(c, env.w * 0.78, env.gy * 0.2, 22, '#f4f0dc', '#c8d0ff', 140, 0.25); c.fillStyle = 'rgba(160,160,140,.3)'; circle(c, env.w * 0.78 - 6, env.gy * 0.2 - 4, 5); c.fill(); circle(c, env.w * 0.78 + 7, env.gy * 0.2 + 6, 3); c.fill(); }
}
SCENES.camp = {
  sky(c, env, R) { nightSky(c, env, R); },
  layers: env => [
    { live: liveStars(23, 60, 0.8) },
    { p: 0.05, top: 120, draw(c, env, R) {
      paper(c, 10, 0.3);
      const f = periodic(R, [[2, 26], [5, 14]]);
      ridge(c, x => f(x) + 50, env.gy - 20, env.gy, '#1c2040', '#5a60a040');
    } },
    { p: 0.25, top: 260, draw(c, env, R) {
      paper(c, 12, 0.4);
      for (let i = 0; i < 40; i++) { const x = R() * TW, hh = 120 + R() * 140; place(x, 40, X => pine(c, X, env.gy + 4, hh, '#0e1228')); }
    } },
    { live: (ctx, camX, env2, t) => { // fireflies
      const pc = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 14; i++) {
        const x = ((i * 97.3 + Math.sin(t * 0.3 + i) * 60 - camX * 0.6) % env2.w + env2.w) % env2.w;
        const y = env2.gy - 40 - (i * 37 % 120) + Math.sin(t * 0.7 + i * 2) * 20;
        glow(ctx, x, y, 8, '#d8ff8a', Math.max(0, Math.sin(t * 1.5 + i * 1.3)) * 0.9);
      }
      ctx.globalCompositeOperation = pc;
    } },
    { p: 0.55, top: 300, draw(c, env, R) {
      paper(c, 14, 0.5);
      for (let i = 0; i < 10; i++) { const x = R() * TW; if (Math.abs(x - 800) < 300) continue; const hh = 200 + R() * 120; place(x, 60, X => pine(c, X, env.gy + 4, hh, '#070916')); }
    } },
    groundLayer({ ground: ['#1a1c2c', '#06070c'], road: '#2a2a3a', roadHi: '#34344a', edge: '#0e0e18', kind: 'dirt', verge: '#141628', tufts: '#10121e' }),
    foreLayer('#05060c', 'grass'),
  ]
};

// NIGHT SKY — intimate scenes
SCENES.night_sky = {
  sky(c, env, R) {
    nightSky(c, env, R);
    c.fillStyle = rad(c, env.w * 0.5, env.gy, 0, env.w * 0.7, [[0, 'rgba(120,100,180,.25)'], [1, 'rgba(0,0,0,0)']]); c.fillRect(0, 0, env.w, env.h);
  },
  layers: env => [
    { live: liveStars(31, 90, 0.9) },
    { live: (ctx, camX, env2, t) => { // an occasional falling star
      const k = (t * 0.12) % 1; if (k > 0.12) return;
      const u = k / 0.12, i = Math.floor(t * 0.12);
      const x0 = ((i * 0.37) % 1) * env2.w, y0 = env2.gy * 0.1 + ((i * 0.53) % 1) * env2.gy * 0.3;
      const x = x0 + u * 160, y = y0 + u * 70;
      ctx.strokeStyle = lin(ctx, x - 60, y - 26, x, y, [[0, 'rgba(255,255,255,0)'], [1, `rgba(255,255,255,${0.8 * Math.sin(u * Math.PI)})`]]);
      ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x - 60, y - 26); ctx.lineTo(x, y); ctx.stroke();
    } },
    { p: 0.05, top: 100, draw(c, env, R) {
      paper(c, 10, 0.3);
      const f = periodic(R, [[2, 20], [3, 12]]);
      ridge(c, x => f(x) + 30, env.gy + 10, env.gy + 20, '#141838', '#6a70b040');
    } },
    { p: 0.3, top: 60, draw(c, env, R) {
      c.fillStyle = vgrad(c, env.gy, env.h, '#0c0e22', '#030308'); c.fillRect(-PAD, env.gy + 6, TW + PAD * 3, env.h);
      for (let i = 0; i < 200; i++) { const x = R() * TW, hh = 8 + R() * 22; place(x, 6, X => { c.strokeStyle = '#0a0c1c'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(X, env.gy + 12); c.quadraticCurveTo(X + 2, env.gy + 12 - hh / 2, X + 4 * (R() - 0.3), env.gy + 12 - hh); c.stroke(); }); }
    } },
    { live: (ctx, camX, env2, t) => liveReeds(0.6, '#070818', '#14183a', 0.9, env2.h - env2.gy + 2, 70)(ctx, camX, env2, t) },
  ]
};

// EPILOGUE DAWN — warm sunrise over the road
SCENES.epilogue_dawn = {
  sky(c, env, R) {
    skyGrad(c, env, [[0, '#5a8ac8'], [0.35, '#a8b8d8'], [0.65, '#ffc8a0'], [0.88, '#ffb070'], [1, '#ffe8b0']]);
    const sx = env.w * 0.5, sy = env.gy * 0.84;
    c.save(); c.translate(sx, sy);
    for (let i = 0; i < 16; i++) { c.rotate(TAU / 16); c.fillStyle = 'rgba(255,240,200,.06)'; c.beginPath(); c.moveTo(0, 0); c.lineTo(-40, -Math.max(env.w, env.h)); c.lineTo(40, -Math.max(env.w, env.h)); c.fill(); }
    c.restore();
    disc(c, sx, sy, 40, '#fff6d8', '#ffd890', 360, 0.7);
    softClouds(c, env, R, 14, env.gy * 0.2, env.gy * 0.7, '#fff0e0', 0.35);
    softClouds(c, env, R, 8, env.gy * 0.5, env.gy * 0.75, '#ff9a8a', 0.25);
  },
  layers: env => [
    { live: liveBirds(7, 'rgba(70,50,60,.6)', 0.4) },
    { p: 0.05, top: 160, draw(c, env, R) {
      paper(c, 10, 0.15);
      const f = peaks(R, [[2, 60], [5, 26]]);
      ridge(c, x => f(x) + 40, env.gy - 30, env.gy, vgrad(c, env.gy - 160, env.gy, '#c89ab0', '#f0c0a0'), '#fff0d8');
      fogBand(c, env.gy - 30, 30, '#ffe0c0', 0.7);
    } },
    { p: 0.2, top: 140, draw(c, env, R, items) {
      paper(c, 12, 0.2);
      const f = periodic(R, [[3, 26], [7, 10]]);
      ridge(c, x => f(x) + 40, env.gy - 10, env.gy + 10, vgrad(c, env.gy - 100, env.gy, '#8aa070', '#b0a070'), '#fff0c0', 2);
      for (let i = 0; i < 30; i++) { const x = R() * TW, hh = 26 + R() * 30; place(x, 20, X => roundTree(c, X, env.gy - 10 - f(X) - 34, hh, '#6a8058', R, '#a8b878')); }
      place(1000, 30, X => { const y = env.gy - 10 - f(X) - 40; tower(c, X, y, 12, 40, { wall: '#7a7a78', roof: '#8a5a4a', spire: 16, bell: '#ffd070' }); });
    } },
    { live: liveFog(0.25, -16, '#fff0d8', 0.4, 5, 6, 1.3) },
    { p: 0.5, top: 200, draw(c, env, R) {
      paper(c, 14, 0.3);
      const f = periodic(R, [[2, 30], [5, 12]]);
      ridge(c, x => f(x) + 30, env.gy, env.gy + 10, vgrad(c, env.gy - 80, env.gy, '#5a7a48', '#3e5a3a'), '#ffe8a0', 2);
      for (let i = 0; i < 12; i++) { const x = R() * TW, hh = 60 + R() * 60; place(x, 30, X => roundTree(c, X, env.gy - f(X) - 26, hh, '#3a5434', R, '#7a9a58')); }
    } },
    groundLayer({ ground: ['#5a7040', '#2a3a20'], road: '#b89a72', roadHi: '#dcc094', edge: '#6a5a40', kind: 'dirt', verge: '#6a8a48', tufts: '#7a9a50' }),
    foreLayer('#22301a', 'grass'),
    { live: liveParticles({ n: 20, vx: 8, vy: -4, col: '#fff0c0', r: 1.2, p: 0.8, sway: 12, a: 0.6, glow: 1, fade: 1, yMin: 0.3, yMax: 0.8 }) },
  ]
};

export function drawBackdrop(ctx, id, camX = 0, w = 960, h = 540, t = 0) {
  if (!fin(w) || !fin(h) || w < 1 || h < 1 || w > 8192 || h > 8192) return;
  if (!fin(camX)) camX = 0;
  if (!fin(t)) t = 0;
  guarded(ctx, () => _drawBackdrop(ctx, id, camX, w, h, t));
}

// ---------------------------------------------------------------- regional camps
// Each keeps a clear flat patch at the ground line in the middle of the screen for the fire and the
// party, and warms the surroundings near the centre with firelight.
function campGlow(col = '#ff9a48', strength = 1) {
  // painted once per size at device resolution (radial firelight + a squashed pool on the ground),
  // then blitted 1:1 additively each frame with a flickering alpha
  let buf = null, key = '', sc = 1, bx = 0, by = 0, bw = 0, bh = 0;
  return (ctx, camX, env, t) => {
    const f = 0.9 + 0.06 * Math.sin(t * 7.1) + 0.04 * Math.sin(t * 13.7);
    const s2 = renderScale(ctx), k = env.w + 'x' + env.h + '|' + s2;
    const cx = env.w / 2, cy = env.gy + 6, R = Math.min(env.w * 0.55, 420);
    if (key !== k) {
      key = k; sc = s2; bx = Math.floor(Math.max(0, cx - R)); by = Math.floor(Math.max(0, cy - R)); bw = Math.ceil(Math.min(env.w, cx + R) - bx); bh = Math.ceil(Math.min(env.h, cy + R) - by);
      buf = makeCanvas(bw * sc, bh * sc);
      if (buf) {
        const g = buf.getContext('2d'); g.scale(sc, sc); g.translate(-bx, -by);
        g.fillStyle = rad(g, cx, cy, 0, R, [[0, rgba(col, 0.34 * strength)], [0.35, rgba(col, 0.14 * strength)], [1, rgba(col, 0)]]);
        g.fillRect(cx - R, cy - R, R * 2, R * 2);
        g.save(); g.translate(cx, cy + 10); g.scale(1, 0.28); g.translate(-cx, -cy - 10);
        g.fillStyle = rad(g, cx, cy + 10, 0, 220, [[0, rgba('#ffcf8a', 0.16 * strength)], [1, rgba('#ffcf8a', 0)]]); g.fillRect(cx - 240, cy - 230, 480, 480); g.restore();
      }
    }
    if (!buf) return;
    const pc = ctx.globalCompositeOperation, ga = ctx.globalAlpha;
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = ga * Math.min(1, f);
    ctx.drawImage(buf, 0, 0, bw * sc, bh * sc, bx, by, bw, bh);
    ctx.globalCompositeOperation = pc; ctx.globalAlpha = ga;
  };
}
function campGround(o) { return groundLayer(Object.assign({ top: 26 }, o)); }

SCENES.camp_fens = {
  sky(c, env, R) {
    skyGrad(c, env, [[0, '#04080e'], [0.55, '#0c1a22'], [0.86, '#1c3034'], [1, '#2e4038']]);
    stars(c, env, R, Math.round(env.w * env.gy / 1600), env.gy * 0.6, '#d8e8e0', 0.6);
    disc(c, env.w * 0.24, env.gy * 0.3, 16, '#e8ecd8', '#c8d8c8', 130, 0.22);
  },
  layers: env => [
    { live: liveStars(61, 24, 0.55, '#e0f0e8') },
    { p: 0.05, top: 120, draw(c, env, R) {
      paper(c, 10, 0.25);
      const f = periodic(R, [[3, 12], [7, 6], [19, 3]]);
      ridge(c, x => f(x) + 34 + Math.max(0, Math.sin(x * TAU * 9 / TW)) * 18, env.gy - 52, env.gy - 20, '#122228', '#6a8a8040');
      fogBand(c, env.gy - 52, 24, '#4a6a68', 0.6);
    } },
    { p: 0.15, top: 130, draw(c, env, R) {
      c.fillStyle = vgrad(c, env.gy - 56, env.gy + 40, '#1c2e32', '#05090c'); c.fillRect(-PAD, env.gy - 56, TW + PAD * 3, env.h);
      paper(c, 12, 0.3);
      for (let i = 0; i < 7; i++) { const x = R() * TW, hh = 40 + R() * 40; place(x, 60, X => {
        c.fillStyle = '#0e1a1c'; c.beginPath(); c.moveTo(X - 36, env.gy - 54); c.quadraticCurveTo(X - 46, env.gy - 54 - hh, X, env.gy - 56 - hh * 1.1); c.quadraticCurveTo(X + 46, env.gy - 54 - hh, X + 36, env.gy - 54); c.fill(); }); }
    } },
    { live: liveFog(0.2, -50, '#3a5a5a', 0.4, 6, 5, 1.2) },
    { p: 0.4, top: 160, draw(c, env, R, items) {
      const wy = env.gy - 34;
      // a moored barge off to one side
      for (const x of [760, 1560]) place(x, 130, X => {
        c.fillStyle = '#0c1416';
        c.beginPath(); c.moveTo(X - 110, wy - 18); c.lineTo(X + 110, wy - 18); c.lineTo(X + 92, wy); c.lineTo(X - 98, wy); c.fill();
        c.fillStyle = '#141e20'; c.fillRect(X - 54, wy - 48, 76, 30);
        c.beginPath(); c.moveTo(X - 60, wy - 48); c.quadraticCurveTo(X - 16, wy - 70, X + 28, wy - 48); c.fill();
        c.fillStyle = '#ffc878'; c.fillRect(X - 40, wy - 40, 8, 8);
        c.strokeStyle = '#0c1416'; c.lineWidth = 2; c.beginPath(); c.moveTo(X - 110, wy - 14); c.lineTo(X - 150, env.gy - 8); c.stroke();
        items.push({ type: 'lamp', x: X - 36, y: wy - 36, r: 26, col: '#ffc070', ph: X, soft: 1 });
        items.push({ type: 'refl', x: X - 36, y: wy + 4, len: 34, w: 14, col: '#ffc070', ph: X });
      });
      // reed-lamps on poles at either side
      for (const x of [110, 300, 1250, 1420]) {
        const hh = 84 + R() * 30;
        place(x, 30, X => { c.strokeStyle = '#0e1616'; c.lineWidth = 3; c.beginPath(); c.moveTo(X, wy + 6); c.lineTo(X + 2, wy - hh); c.lineTo(X + 12, wy - hh + 4); c.stroke(); c.fillStyle = '#0e1616'; c.fillRect(X + 8, wy - hh + 4, 8, 10); c.fillStyle = '#ffe2a0'; c.fillRect(X + 9, wy - hh + 6, 6, 6); });
        items.push({ type: 'lamp', x: x + 12, y: wy - hh + 9, r: 30, col: '#ffbe6a', ph: x });
        items.push({ type: 'refl', x: x + 12, y: wy + 8, len: 40, w: 8, col: '#ffbe6a', ph: x });
      }
    } },
    { live: liveShimmer(0.45, -46, 0, '#a8c8b8', 20) },
    { live: liveReeds(0.7, '#0e1a16', '#22342c', 0.7, -8, 54) },
    campGround({ ground: ['#18201c', '#060a08'], road: '#2c2c24', roadHi: '#3a382e', edge: '#121410', kind: 'dirt', verge: '#141c18', tufts: '#1e2a22' }),
    { live: campGlow('#ff9a48', 1) },
    { live: (ctx, camX, e, t) => liveReeds(1.25, '#060a08', '#121a14', 1.0, e.h - e.gy + 4, 70)(ctx, camX, e, t) },
    { live: liveFog(1.05, 26, '#4a6a64', 0.18, 4, 8, 1.4) },
  ]
};

SCENES.camp_lanthorn = {
  sky(c, env, R) {
    skyGrad(c, env, [[0, '#050818'], [0.55, '#121a3e'], [0.86, '#33284a'], [1, '#6a3e3a']]);
    stars(c, env, R, Math.round(env.w * env.gy / 1500), env.gy * 0.6, '#e0e6ff', 0.7);
    c.fillStyle = rad(c, env.w / 2, env.gy, 0, env.w * 0.9, [[0, 'rgba(255,170,90,.3)'], [1, 'rgba(255,150,80,0)']]); c.fillRect(0, 0, env.w, env.h);
  },
  layers: env => [
    { live: liveStars(67, 26, 0.5, '#eef0ff') },
    { p: 0.06, top: 220, draw(c, env, R, items) {
      // the lamp city's rooftops beyond the garden, lit windows, a haze of lamplight above
      const col = '#1c1c3a';
      for (let x = 0; x < TW; x += 22 + R() * 26) { const w = 22 + R() * 26, hh = 50 + R() * 90; place(x, w, X => house(c, X, env.gy - 50, w, hh, { wall: col, roof: col, trim: col, win: '#ffc06a', lit: 0.55, gable: R() < 0.7, flat: R() < 0.3 }, R)); }
      for (const tx of [200, 980]) tower(c, tx, env.gy - 50 - 100, 24, 90, { wall: col, roof: col, dark: '#ffc880', spire: 40 });
      fogBand(c, env.gy - 70, 50, '#ff9a5a', 0.16);
    } },
    { p: 0.2, top: 330, draw(c, env, R, items) {
      // the chapel the garden sits behind
      paper(c, 14, 0.4);
      place(820, 200, X => {
        const b = env.gy - 30, wall = '#2a2648';
        c.fillStyle = wall; c.fillRect(X - 150, b - 150, 300, 150);
        c.beginPath(); c.moveTo(X - 166, b - 150); c.lineTo(X, b - 236); c.lineTo(X + 166, b - 150); c.fill();
        tower(c, X + 180, b, 46, 210, { wall, roof: '#1e1c38', dark: '#14122a', spire: 70, bell: '#c8964a', lampCol: '#ffcf80' }, items);
        c.fillStyle = '#ffcf7a'; circle(c, X, b - 170, 24); c.fill();
        c.strokeStyle = wall; c.lineWidth = 3; for (let i = 0; i < 8; i++) { const a = i * TAU / 8; c.beginPath(); c.moveTo(X, b - 170); c.lineTo(X + Math.cos(a) * 24, b - 170 + Math.sin(a) * 24); c.stroke(); }
        for (const dx of [-100, -50, 50, 100]) { c.fillStyle = '#e8b060'; c.beginPath(); c.moveTo(dx + X - 9, b - 30); c.lineTo(dx + X - 9, b - 96); c.arc(dx + X, b - 96, 9, Math.PI, 0); c.lineTo(dx + X + 9, b - 30); c.fill(); }
        items.push({ type: 'pulse', x: X, y: b - 170, r: 70, col: '#ffb860', sp: 0.9, ph: 0, a: 0.5, m: 300 });
      });
    } },
    { p: 0.45, top: 200, draw(c, env, R, items) {
      // garden wall with an arched gate, cypresses and lamps above the coping
      paper(c, 14, 0.45);
      for (let i = 0; i < 14; i++) { const x = R() * TW; if (x > 560 && x < 1040) continue; const hh = 90 + R() * 60; place(x, 20, X => { c.fillStyle = '#0e1622'; c.beginPath(); c.moveTo(X, env.gy - 70 - hh); c.quadraticCurveTo(X + 16, env.gy - 70 - hh * 0.5, X + 8, env.gy - 70); c.lineTo(X - 8, env.gy - 70); c.quadraticCurveTo(X - 16, env.gy - 70 - hh * 0.5, X, env.gy - 70 - hh); c.fill(); }); }
      c.fillStyle = vgrad(c, env.gy - 74, env.gy, '#3a3450', '#24203a'); c.fillRect(-PAD, env.gy - 72, TW + PAD * 3, 74);
      c.fillStyle = '#4a4466'; c.fillRect(-PAD, env.gy - 78, TW + PAD * 3, 8);
      c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 1;
      for (let y = env.gy - 66; y < env.gy; y += 12) for (let x = ((y / 12) % 2) * 14; x < TW; x += 28) { c.strokeRect(x, y, 28, 12); }
      // ivy
      c.fillStyle = '#1e3a2e'; for (let i = 0; i < 90; i++) { const x = R() * TW; if (x > 600 && x < 1000) continue; ellipse(c, x, env.gy - 76 + R() * 30, 4 + R() * 5, 3 + R() * 3); c.fill(); }
      for (const x of [300, 1400]) place(x, 60, X => {
        c.fillStyle = '#14122a'; c.beginPath(); c.moveTo(X - 30, env.gy); c.lineTo(X - 30, env.gy - 50); c.arc(X, env.gy - 50, 30, Math.PI, 0); c.lineTo(X + 30, env.gy); c.fill();
        c.fillStyle = '#4a4466'; c.fillRect(X - 38, env.gy - 86, 76, 6);
      });
      for (const x of [240, 360, 1340, 1460]) { place(x, 10, X => { c.fillStyle = '#14122a'; c.fillRect(X - 2, env.gy - 110, 4, 32); c.fillStyle = '#ffd890'; c.fillRect(X - 5, env.gy - 120, 10, 10); }); items.push({ type: 'lamp', x, y: env.gy - 115, r: 40, col: '#ffbe6a', ph: x }); }
    } },
    campGround({ ground: ['#1a2420', '#070a0a'], road: '#34343c', roadHi: '#44444e', edge: '#141418', kind: 'stone', verge: '#1c2a20', tufts: '#24362a' }),
    { live: campGlow('#ff9a48', 1) },
    foreLayer('#05080a', 'grass'),
    { live: liveParticles({ n: 12, vx: 4, vy: -5, col: '#ffd890', r: 1.2, p: 0.6, sway: 14, a: 0.6, glow: 1, fade: 1, yMin: 0.35, yMax: 0.78 }) },
  ]
};

SCENES.camp_stair = {
  sky(c, env, R) {
    skyGrad(c, env, [[0, '#010210'], [0.55, '#08102c'], [0.9, '#1a2448'], [1, '#2a3458']]);
    c.save(); c.translate(env.w * 0.55, env.gy * 0.35); c.rotate(-0.5);
    c.fillStyle = lin(c, 0, -90, 0, 90, [[0, 'rgba(160,170,255,0)'], [0.5, 'rgba(190,190,255,.18)'], [1, 'rgba(160,170,255,0)']]); c.fillRect(-env.w, -90, env.w * 2, 180);
    for (let i = 0; i < 600; i++) { c.fillStyle = `rgba(235,235,255,${0.2 + R() * 0.6})`; c.fillRect((R() - 0.5) * env.w * 2, (R() + R() + R() - 1.5) * 60, 1.2, 1.2); }
    c.restore();
    stars(c, env, R, Math.round(env.w * env.gy / 380), env.gy * 0.95, '#f0f4ff');
  },
  layers: env => [
    { live: liveStars(71, 46, 0.85, '#ffffff', 2.2) },
    { p: 0.03, top: 300, draw(c, env, R) {
      const f = peaks(R, [[2, 130], [5, 60], [13, 20]]);
      paper(c, 12, 0.3);
      ridge(c, x => f(x) + 40, env.gy - 40, env.gy, vgrad(c, env.gy - 260, env.gy, '#5a6a98', '#2a3460'), '#dfe8ff');
      fogBand(c, env.gy - 40, 30, '#3a4a78', 0.6);
    } },
    { p: 0.12, top: 220, draw(c, env, R) {
      paper(c, 12, 0.35);
      const f = peaks(R, [[3, 80], [7, 34], [17, 10]]);
      ridge(c, x => f(x) + 24, env.gy - 8, env.gy + 10, vgrad(c, env.gy - 160, env.gy, '#2a3458', '#141a36'), '#c8d4ff80');
      noPaper(c);
      c.fillStyle = '#c8d4ee';
      c.beginPath();
      for (let x = -PAD; x <= TW + PAD * 2; x += 4) { const y = env.gy - 8 - f(x) - 24; x === -PAD ? c.moveTo(x, y) : c.lineTo(x, y); }
      for (let x = TW + PAD * 2; x >= -PAD; x -= 4) { const y = env.gy - 8 - f(x) - 24; c.lineTo(x, y + Math.max(0, f(x) - 40) * 0.4 + 2); }
      c.fill();
    } },
    { p: 0.45, top: 260, draw(c, env, R, items) {
      // the ledge: rock shoulders at either side leave the middle open
      paper(c, 16, 0.5);
      for (const [x, w, hh] of [[60, 260, 150], [1280, 300, 170], [1560, 200, 120]]) place(x, w, X => {
        c.fillStyle = vgrad(c, env.gy - hh, env.gy, '#2a2e48', '#14162a');
        c.beginPath(); c.moveTo(X - w / 2, env.gy + 4); c.lineTo(X - w * 0.4, env.gy - hh * 0.6); c.lineTo(X - w * 0.15, env.gy - hh); c.lineTo(X + w * 0.1, env.gy - hh * 0.85); c.lineTo(X + w * 0.35, env.gy - hh * 0.5); c.lineTo(X + w / 2, env.gy + 4); c.fill();
        c.fillStyle = '#dfe6f6'; c.beginPath(); c.moveTo(X - w * 0.4, env.gy - hh * 0.6); c.lineTo(X - w * 0.15, env.gy - hh); c.lineTo(X + w * 0.1, env.gy - hh * 0.85); c.lineTo(X + w * 0.05, env.gy - hh * 0.8); c.lineTo(X - w * 0.15, env.gy - hh * 0.92); c.lineTo(X - w * 0.36, env.gy - hh * 0.56); c.fill();
      });
      // banner poles at the ledge's edges, strings crossing above the camp
      for (const [x, dx] of [[150, 640], [1300, 380]]) {
        place(x, 10, X => { c.fillStyle = '#1a1626'; c.fillRect(X - 2, env.gy - 210, 4, 214); });
        place(x + dx, 10, X => { c.fillStyle = '#1a1626'; c.fillRect(X - 2, env.gy - 190, 4, 194); });
        items.push({ type: 'banner', x, y: env.gy - 206, dx, dy: 18, sag: 60, n: Math.round(dx / 22), cols: ['#c8423a', '#e8c25a', '#3a7aa8', '#f2ecdc', '#4a9a6a'], ph: x, wind: 3, blow: 2, m: dx + 40 });
      }
    } },
    campGround({ ground: ['#b8c2da', '#4a5478'], road: '#9ea6c0', roadHi: '#bcc4da', edge: '#3e4664', kind: 'snow', verge: '#dfe6f6' }),
    { live: campGlow('#ff9a48', 1.05) },
    foreLayer('#dce4f4', 'snow', 1.3),
    { live: liveParticles({ n: 50, vx: -30, vy: 26, col: '#ffffff', r: 1.3, p: 1.1, sway: 10, a: 0.7 }) },
  ]
};

SCENES.camp_hushed = {
  sky(c, env) {
    skyGrad(c, env, [[0, '#1c1c1e'], [0.6, '#2e2e30'], [1, '#4a4a4a']]);
    c.fillStyle = rad(c, env.w * 0.62, env.gy * 0.3, 0, 200, [[0, 'rgba(200,200,200,.08)'], [1, 'rgba(200,200,200,0)']]); c.fillRect(0, 0, env.w, env.h);
  },
  layers: env => [
    { p: 0.05, top: 140, draw(c, env, R) {
      paper(c, 10, 0.2);
      const f = periodic(R, [[2, 24], [5, 12], [11, 5]]);
      ridge(c, x => f(x) + 50, env.gy - 26, env.gy, '#3a3a3c', null);
      fogBand(c, env.gy - 26, 30, '#58585a', 0.7);
    } },
    { p: 0.22, top: 300, draw(c, env, R) {
      // ruined chapel walls and broken arches, grey
      paper(c, 14, 0.35);
      for (const [x, w, hh] of [[160, 220, 170], [840, 260, 200]]) place(x, w, X => {
        const b = env.gy + 2, col = '#4a4a4c';
        c.fillStyle = col;
        c.beginPath(); c.moveTo(X - w / 2, b); c.lineTo(X - w / 2, b - hh * 0.7); c.lineTo(X - w * 0.3, b - hh); c.lineTo(X - w * 0.18, b - hh * 0.8); c.lineTo(X - w * 0.05, b - hh * 0.9); c.lineTo(X + w * 0.12, b - hh * 0.55); c.lineTo(X + w * 0.3, b - hh * 0.62); c.lineTo(X + w / 2, b - hh * 0.3); c.lineTo(X + w / 2, b); c.fill();
        c.fillStyle = '#2c2c2e';
        for (const dx of [-0.3, 0.05, 0.3]) { const ax = X + dx * w, aw = w * 0.09; c.beginPath(); c.moveTo(ax - aw, b); c.lineTo(ax - aw, b - hh * 0.35); c.arc(ax, b - hh * 0.35, aw, Math.PI, 0); c.lineTo(ax + aw, b); c.fill(); }
      });
      for (let i = 0; i < 10; i++) { const x = R() * TW; if (x > 560 && x < 1040) continue; const hh = 80 + R() * 60; place(x, 40, X => bareTree(c, X, env.gy, hh, '#3e3e40', R)); }
    } },
    { live: liveFog(0.3, -16, '#6a6a6c', 0.35, 5, 1.5, 1.4) },
    { p: 0.55, top: 260, draw(c, env, R) {
      paper(c, 14, 0.4);
      // a broken column and a dead tree, at the sides
      place(120, 40, X => { c.fillStyle = '#5a5a5c'; c.fillRect(X - 16, env.gy - 150, 32, 152); c.beginPath(); c.moveTo(X - 18, env.gy - 150); c.lineTo(X - 4, env.gy - 170); c.lineTo(X + 6, env.gy - 156); c.lineTo(X + 18, env.gy - 162); c.lineTo(X + 18, env.gy - 150); c.fill(); c.fillStyle = 'rgba(0,0,0,.2)'; for (let k = 0; k < 4; k++) c.fillRect(X - 16 + k * 9, env.gy - 148, 2, 148); });
      place(900, 80, X => bareTree(c, X, env.gy + 2, 230, '#2a2a2c', R, 8));
      c.fillStyle = '#4e4e50'; for (let i = 0; i < 8; i++) { const x = R() * TW; if (x > 520 && x < 1080) continue; place(x, 20, X => { c.fillRect(X, env.gy - 12 - R() * 6, 18 + R() * 14, 12); }); }
    } },
    campGround({ ground: ['#4a4a4c', '#1a1a1c'], road: '#5a5a5a', roadHi: '#6a6a6a', edge: '#2a2a2c', kind: 'dirt', verge: '#3e3e40', tufts: '#363638' }),
    { live: campGlow('#ff9a48', 0.95) },
    foreLayer('#121214', 'rocks'),
    { live: liveParticles({ n: 50, vx: 2, vy: 7, col: '#c8c6c2', r: 1.2, p: 0.8, sway: 8, swayF: 0.4, a: 0.5 }) },
  ]
};

SCENES.camp_mouth = {
  sky(c, env, R) {
    skyGrad(c, env, [[0, '#02040a'], [0.55, '#08101e'], [0.85, '#141c2c'], [1, '#1e2436']]);
    stars(c, env, R, Math.round(env.w * env.gy / 650), env.gy * 0.9, '#d8f0ff');
  },
  layers: env => [
    { live: liveAurora(['#7affc8', '#9ad8ff'], 0.04, 0.42) },
    { live: liveStars(73, 40, 0.75, '#e8f8ff', 1.3) },
    { p: 0.04, top: 220, draw(c, env, R) {
      // the far wall of the gorge
      paper(c, 16, 0.4);
      const f = peaks(R, [[3, 70], [8, 30], [19, 10]]);
      ridge(c, x => f(x) + 60, env.gy - 40, env.gy, vgrad(c, env.gy - 220, env.gy, '#101626', '#070a12'), '#9ad8ff50');
    } },
    { p: 0.12, top: 60, draw(c, env) {
      // the drop into the gorge between the far wall and our ledge
      c.fillStyle = vgrad(c, env.gy - 42, env.gy, '#0a1020', '#000000'); c.fillRect(-PAD, env.gy - 42, TW + PAD * 3, 60);
      fogBand(c, env.gy - 30, 16, '#4a6a8a', 0.35);
    } },
    { live: liveFog(0.15, -30, '#6a8aa8', 0.22, 5, 4, 1.5) },
    { p: 0.5, top: 220, draw(c, env, R) {
      // standing stones on the lip, left and right
      paper(c, 14, 0.5);
      for (const [x, hh] of [[90, 140], [190, 90], [1290, 160], [1400, 100], [1520, 120]]) place(x, 30, X => { c.fillStyle = '#0c0f1a'; c.beginPath(); c.moveTo(X - 18, env.gy + 2); c.lineTo(X - 14, env.gy - hh); c.lineTo(X + 4, env.gy - hh - 12); c.lineTo(X + 18, env.gy + 2); c.fill(); c.strokeStyle = 'rgba(154,216,255,.25)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(X + 4, env.gy - hh - 12); c.lineTo(X + 18, env.gy + 2); c.stroke(); });
    } },
    campGround({ ground: ['#1a1e2a', '#05060a'], road: '#2a2e3c', roadHi: '#363c4e', edge: '#0c0e16', kind: 'stone', verge: '#0e1018' }),
    { live: campGlow('#ff9a48', 1) },
    foreLayer('#04050a', 'rocks'),
    { live: liveParticles({ n: 24, vx: 2, vy: -5, col: '#b8e8ff', r: 1, p: 0.8, sway: 10, a: 0.5, glow: 1, fade: 1, yMin: 0.25, yMax: 0.8 }) },
  ]
};

// ---------------------------------------------------------------- dialogue rooms
// Composed relative to the screen (fixed, cached at w x h) so the place reads at any aspect ratio;
// the floor always meets the ground line where the speakers stand.
const room = (env, draw) => ({ fixed: true, p: 0, top: env.gy, bottom: env.h - env.gy, draw });
function floorBoards(c, env, top, bot, a = '#6a4a30', b = '#3a2618', plank = 26) {
  c.fillStyle = vgrad(c, top, bot, a, b); c.fillRect(0, top, env.w, bot - top);
  c.strokeStyle = 'rgba(0,0,0,.22)'; c.lineWidth = 1;
  for (let y = top + 6, k = 0; y < bot; y += 7 + k * 1.6, k++) { c.beginPath(); c.moveTo(0, y); c.lineTo(env.w, y); c.stroke(); }
  for (let x = 0; x < env.w; x += plank * 3) { c.beginPath(); c.moveTo(x, top); c.lineTo(x + (x - env.w / 2) * 0.4, bot); c.stroke(); }
}
function flagstones(c, env, top, bot, a, b, R) {
  c.fillStyle = vgrad(c, top, bot, a, b); c.fillRect(0, top, env.w, bot - top);
  c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 1.2;
  let y = top, row = 0;
  while (y < bot) { const hh = 8 + row * 4; c.beginPath(); c.moveTo(0, y); c.lineTo(env.w, y); c.stroke(); for (let x = (row % 2) * 30; x < env.w; x += 50 + row * 12) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + (x - env.w / 2) * 0.05, y + hh); c.stroke(); } y += hh; row++; }
}
function windowFrame(c, x, y, w, h, frame, glass, arch) {
  c.fillStyle = glass;
  c.beginPath(); if (arch) { c.moveTo(x, y + h); c.lineTo(x, y + w / 2); c.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0); c.lineTo(x + w, y + h); } else c.rect(x, y, w, h); c.closePath(); c.fill();
  c.strokeStyle = frame; c.lineWidth = 6; c.stroke();
  c.lineWidth = 3; c.beginPath(); c.moveTo(x + w / 2, y + (arch ? 0 : 0)); c.lineTo(x + w / 2, y + h); c.moveTo(x, y + h * 0.55); c.lineTo(x + w, y + h * 0.55); c.stroke();
  c.fillStyle = frame; c.fillRect(x - 8, y + h, w + 16, 7);
}
function lightShaft(c, x, y, w, h, dx, col, a) {
  c.fillStyle = lin(c, x, y, x + dx, y + h, [[0, rgba(col, a)], [1, rgba(col, 0)]]);
  c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y); c.lineTo(x + w + dx, y + h); c.lineTo(x + dx, y + h); c.closePath(); c.fill();
}
function chair(c, x, b, col, s = 1, back = 1, ang = 0) {
  c.save(); c.translate(x, b); c.rotate(ang); c.scale(s, s);
  c.fillStyle = col; c.fillRect(-14, -32, 28, 5); c.fillRect(-13, -27, 3, 27); c.fillRect(10, -27, 3, 27);
  if (back) { c.fillRect(back > 0 ? 10 : -13, -70, 3, 40); c.fillRect(back > 0 ? 8 : -15, -70, 7, 4); for (let k = 0; k < 3; k++) c.fillRect(back > 0 ? 7 : -12, -62 + k * 10, 6, 2); }
  c.restore();
}
function table(c, x, b, w, top, col, cloth) {
  c.fillStyle = shade(col, -0.2); c.fillRect(x - w / 2 + 8, b - top, 6, top); c.fillRect(x + w / 2 - 14, b - top, 6, top);
  c.fillStyle = col; c.fillRect(x - w / 2, b - top - 7, w, 8);
  if (cloth) { c.fillStyle = cloth; c.beginPath(); c.moveTo(x - w / 2 - 4, b - top - 8); c.lineTo(x + w / 2 + 4, b - top - 8); c.lineTo(x + w / 2 + 2, b - top + 14); c.quadraticCurveTo(x, b - top + 20, x - w / 2 - 2, b - top + 14); c.fill(); }
}

// FARMHOUSE — a roofless ruin in the Hushed Lands; a table laid for a family, one chair pulled out and empty
SCENES.farmhouse = {
  sky(c, env, R) { hushSky(c, env, R); c.fillStyle = 'rgba(60,60,64,.25)'; c.fillRect(0, 0, env.w, env.h); },
  layers: env => [
    SCENES.hushed.layers(env)[0],
    room(env, (c, e, R) => {
      const { w, gy, h } = e, wallTop = gy - Math.min(300, gy * 0.62);
      // back wall with a broken top edge and an empty window
      c.fillStyle = vgrad(c, wallTop, gy, '#8a8a8a', '#6a6a6c');
      c.beginPath(); c.moveTo(-10, gy + 2); c.lineTo(-10, wallTop + 30);
      for (let x = 0; x <= w + 10; x += 34) c.lineTo(x, wallTop + 10 + Math.abs(Math.sin(x * 0.03)) * 50 + (R() * 18) + (x > w * 0.4 && x < w * 0.6 ? 60 : 0));
      c.lineTo(w + 10, gy + 2); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(0,0,0,.12)'; for (let y = wallTop + 40; y < gy; y += 16) for (let x = ((y / 16) % 2) * 20; x < w; x += 40) c.strokeRect(x, y, 40, 16);
      const wx = w * 0.16, ww = Math.min(110, w * 0.18);
      c.fillStyle = '#a8a8a6'; c.fillRect(wx, gy - 210, ww, 120);
      c.strokeStyle = '#5a5a5c'; c.lineWidth = 5; c.strokeRect(wx, gy - 210, ww, 120); c.lineWidth = 3; c.beginPath(); c.moveTo(wx + ww / 2, gy - 210); c.lineTo(wx + ww / 2 + 8, gy - 150); c.stroke();
      // what is left of the roof: a gable truss on the left, two short charred joists jutting from the wall top
      const gx = Math.max(60, w * 0.12), gt = wallTop - 70;
      c.strokeStyle = '#3a3a3c'; c.lineWidth = 9; c.lineCap = 'butt';
      c.beginPath(); c.moveTo(gx - 70, wallTop + 30); c.lineTo(gx + 40, gt); c.lineTo(gx + 120, wallTop - 6); c.stroke();
      c.lineWidth = 6; c.beginPath(); c.moveTo(gx - 30, wallTop + 8); c.lineTo(gx + 100, wallTop + 8); c.moveTo(gx + 40, gt); c.lineTo(gx + 40, wallTop + 8); c.stroke();
      for (const [x, ang, len] of [[w * 0.55, -0.35, 70], [w * 0.8, -0.28, 54]]) { c.save(); c.translate(x, wallTop + 58); c.rotate(ang); c.fillStyle = '#3a3a3c'; c.fillRect(0, -5, len, 10); c.fillStyle = '#2a2a2c'; c.beginPath(); c.moveTo(len, -5); c.lineTo(len + 10, -2); c.lineTo(len + 4, 2); c.lineTo(len + 9, 5); c.lineTo(len, 5); c.fill(); c.restore(); }
      // hearth on the left, cold
      c.fillStyle = '#5a5a5c'; c.fillRect(w * 0.02, gy - 120, 90, 120); c.fillStyle = '#2a2a2c'; c.beginPath(); c.moveTo(w * 0.02 + 18, gy); c.lineTo(w * 0.02 + 18, gy - 60); c.arc(w * 0.02 + 45, gy - 60, 27, Math.PI, 0); c.lineTo(w * 0.02 + 72, gy); c.fill();
      flagstones(c, e, gy - 6, h, '#7a7a7a', '#3a3a3c', R);
      // the laid table, right of centre: plates, cups, a jug; the chair pulled out and empty
      const tx = w * 0.74, tw = Math.min(240, w * 0.4);
      for (const dx of [-0.36, 0, 0.36]) chair(c, tx + dx * tw, gy - 4, '#5c5c5e', 0.95, 1);
      table(c, tx, gy - 2, tw, 52, '#6a6a6a', '#b4b2ae');
      c.fillStyle = '#d4d2ce'; for (const dx of [-0.36, -0.12, 0.12, 0.36]) { ellipse(c, tx + dx * tw, gy - 62, 14, 3.5); c.fill(); }
      c.fillStyle = '#9a9a9c'; c.fillRect(tx - 6, gy - 80, 12, 18); c.fillRect(tx + tw * 0.24, gy - 72, 7, 10); c.fillRect(tx - tw * 0.24, gy - 72, 7, 10);
      c.fillStyle = 'rgba(160,170,190,.55)'; ellipse(c, tx + 0.36 * tw, gy - 62, 9, 2.2); c.fill();
      chair(c, tx - tw * 0.62, gy + 6, '#6e6e70', 1, 1, -0.12);
      c.fillStyle = 'rgba(0,0,0,.18)'; ellipse(c, tx - tw * 0.62, gy + 8, 22, 4); c.fill();
    }),
    { live: liveParticles({ n: 50, vx: 2, vy: 6, col: '#e8e6e2', r: 1.2, p: 0, sway: 8, swayF: 0.4, a: 0.5 }) },
    { live: liveVignette('#1a1a1c', 0.45) },
  ]
};

// THRESHOLD — the Sixth Bell's gate at the Mouth: a vast arch with a bell hung in it, the gorge beyond
SCENES.threshold = {
  sky: SCENES.mouth.sky,
  layers: env => [
    { live: liveAurora(['#7affc8', '#9ad8ff'], 0.04, 0.45) },
    { live: liveStars(79, 36, 0.7, '#e8f8ff') },
    room(env, (c, e, R, items) => {
      const { w, gy, h } = e;
      // the gorge seen through the arch: far walls, mist, depth
      const f = peaks(R, [[3, 50], [8, 20]]);
      c.fillStyle = vgrad(c, gy - 220, gy, '#121a2c', '#05070c');
      c.beginPath(); c.moveTo(0, gy); for (let x = 0; x <= w; x += 6) c.lineTo(x, gy - 90 - f(x * 1.3)); c.lineTo(w, gy); c.fill();
      c.fillStyle = vgrad(c, gy - 70, gy, 'rgba(0,0,0,0)', '#000000'); c.fillRect(0, gy - 70, w, 80);
      fogBand(c, gy - 60, 26, '#5a7a9a', 0.35);
      // the vast arch
      const ax = w / 2, r = Math.min(w * 0.4, gy * 0.46), legT = gy - Math.min(gy * 0.32, 320), pw = Math.max(40, Math.min(70, w * 0.08));
      c.fillStyle = vgrad(c, legT - r, gy, '#3a4256', '#1a1e2a');
      c.beginPath(); c.moveTo(ax - r - pw, gy + 4); c.lineTo(ax - r - pw, legT); c.arc(ax, legT, r + pw, Math.PI, 0); c.lineTo(ax + r + pw, gy + 4); c.lineTo(ax + r, gy + 4); c.lineTo(ax + r, legT); c.arc(ax, legT, r, 0, Math.PI, true); c.lineTo(ax - r, gy + 4); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(0,0,0,.3)'; c.lineWidth = 2;
      for (let i = 0; i <= 14; i++) { const a = Math.PI + i * Math.PI / 14; c.beginPath(); c.moveTo(ax + Math.cos(a) * r, legT + Math.sin(a) * r); c.lineTo(ax + Math.cos(a) * (r + pw), legT + Math.sin(a) * (r + pw)); c.stroke(); }
      for (let y = legT; y < gy; y += 34) { c.beginPath(); c.moveTo(ax - r - pw, y); c.lineTo(ax - r, y); c.moveTo(ax + r, y); c.lineTo(ax + r + pw, y); c.stroke(); }
      c.strokeStyle = 'rgba(154,216,255,.3)'; c.lineWidth = 2; c.beginPath(); c.arc(ax, legT, r + pw, -Math.PI * 0.45, 0); c.lineTo(ax + r + pw, gy); c.stroke();
      // the bell hung in the apex
      const bs = Math.min(r * 0.7, 160), by = legT - r + 8;
      c.strokeStyle = '#0c0e16'; c.lineWidth = 5; c.beginPath(); c.moveTo(ax, legT - r); c.lineTo(ax, by + 6); c.stroke();
      c.fillStyle = lin(c, ax - bs / 2, 0, ax + bs / 2, 0, [[0, '#2a2418'], [0.35, '#8a6a3a'], [0.55, '#a8844a'], [1, '#1e1a12']]);
      bellShape(c, ax, by + 6, bs); c.fill();
      c.strokeStyle = 'rgba(255,230,170,.35)'; c.lineWidth = 1.5; c.beginPath(); ellS(c, ax, by + 6 + bs * 0.92, bs * 0.55, bs * 0.07, 0, 0, Math.PI); c.stroke();
      items.push({ type: 'pulse', x: ax, y: by + bs * 0.6, r: bs * 1.1, col: '#bfe8ff', sp: 0.7, ph: 0, a: 0.28 });
      // platform floor
      flagstones(c, e, gy - 6, h, '#3a4054', '#0a0c14', R);
    }),
    { live: liveParticles({ n: 24, vx: 2, vy: -5, col: '#b8e8ff', r: 1, p: 0, sway: 10, a: 0.5, glow: 1, fade: 1, yMin: 0.2, yMax: 0.8 }) },
  ]
};

// READING ROOM — the rebuilt Lanthorn Archive in morning light
SCENES.reading_room = {
  sky(c, env) { c.fillStyle = lin(c, 0, 0, 0, env.h, [[0, '#4a3226'], [0.7, '#7a5a40'], [1, '#2a1c14']]); c.fillRect(0, 0, env.w, env.h); },
  layers: env => [
    room(env, (c, e, R) => {
      const { w, gy, h } = e;
      c.fillStyle = vgrad(c, 0, gy, '#e2cfae', '#c8ac84'); c.fillRect(0, 0, w, gy);
      // tall arched windows with morning sky
      const n = w > 800 ? 3 : 2, ww = Math.min(120, w * 0.16), wh = Math.min(gy * 0.72, 380);
      const xs = []; for (let i = 0; i < n; i++) xs.push(w * (i + 0.5) / n - ww / 2);
      for (const x of xs) windowFrame(c, x, gy - 90 - wh, ww, wh, '#6a4a30', lin(c, 0, gy - 90 - wh, 0, gy - 90, [[0, '#a8d0f0'], [1, '#fff0d0']]), 1);
      // shelves between windows
      const books = ['#8a3a3a', '#3a5a8a', '#c8a050', '#3a7a5a', '#6a3a7a', '#7a4a32'];
      const sx = [0, ...xs.map(x => x + ww), w];
      for (let i = 0; i < sx.length - 1; i += 1) { const a = (i === 0 ? 0 : xs[i - 1] + ww) + 14, b = (i < xs.length ? xs[i] : w) - 14; if (b - a > 60) shelf(c, (a + b) / 2, gy - 4, b - a, Math.min(gy * 0.85, 420), '#5a3a24', books, R, '#3a2416'); }
      // light shafts across the room
      for (const x of xs) lightShaft(c, x, gy - 90 - wh * 0.6, ww, wh * 0.6 + 140, 120, '#fff0c8', 0.22);
      floorBoards(c, e, gy - 6, h, '#8a6440', '#4a3020');
      for (const x of xs) { c.fillStyle = 'rgba(255,236,190,.22)'; c.beginPath(); c.moveTo(x + 120, gy); c.lineTo(x + ww + 120, gy); c.lineTo(x + ww + 200, h); c.lineTo(x + 200, h); c.fill(); }
      // reading table with open books and a lamp, right side
      const tx = w * 0.8, tw = Math.min(200, w * 0.32);
      table(c, tx, gy - 2, tw, 54, '#7a5032');
      c.fillStyle = '#f2ead6'; c.fillRect(tx - 40, gy - 66, 34, 6); c.fillRect(tx - 6, gy - 66, 34, 6);
      c.fillStyle = '#3a5a8a'; c.fillRect(tx + 40, gy - 72, 26, 10); c.fillStyle = '#8a3a3a'; c.fillRect(tx + 42, gy - 80, 22, 8);
      c.fillStyle = '#c8a050'; c.fillRect(tx - 70, gy - 90, 4, 28); c.fillStyle = '#ffe8b0'; c.beginPath(); c.moveTo(tx - 80, gy - 90); c.lineTo(tx - 56, gy - 90); c.lineTo(tx - 62, gy - 104); c.lineTo(tx - 74, gy - 104); c.fill();
      chair(c, tx - tw * 0.55, gy + 2, '#5a3a24', 1, 1);
    }),
    { live: liveParticles({ n: 40, vx: 3, vy: 2, col: '#fff0c8', r: 1, p: 0, sway: 10, swayF: 0.5, a: 0.55, glow: 1, fade: 1, yMin: 0.1, yMax: 0.85 }) },
  ]
};

// CHOIR OFFICE — a small whitewashed room at the Highchoir: a window onto peaks and cloud, a music stand, a bench
SCENES.choir_office = {
  sky(c, env) { c.fillStyle = '#d8cfc4'; c.fillRect(0, 0, env.w, env.h); },
  layers: env => [
    room(env, (c, e, R) => {
      const { w, gy, h } = e;
      c.fillStyle = vgrad(c, 0, gy, '#f2ece2', '#ddd2c2'); c.fillRect(0, 0, w, gy);
      c.fillStyle = '#7a5a40'; c.fillRect(0, Math.max(10, gy - 470), w, 12);
      // the window: peaks above a cloud sea, morning
      const ww = Math.min(260, w * 0.42), wh = Math.min(260, gy * 0.5), wx = w * 0.36 - ww / 2, wy = gy - 120 - wh;
      c.save(); c.beginPath(); c.moveTo(wx, wy + wh); c.lineTo(wx, wy + ww / 2); c.arc(wx + ww / 2, wy + ww / 2, ww / 2, Math.PI, 0); c.lineTo(wx + ww, wy + wh); c.closePath(); c.clip();
      c.fillStyle = lin(c, 0, wy, 0, wy + wh, [[0, '#7a9ad8'], [0.6, '#f2d8c8'], [1, '#fff2dc']]); c.fillRect(wx, wy, ww, wh);
      const pk = peaks(R, [[3, 40], [7, 18]]);
      c.fillStyle = '#9aa8cc'; c.beginPath(); c.moveTo(wx, wy + wh); for (let x = 0; x <= ww; x += 4) c.lineTo(wx + x, wy + wh * 0.62 - pk(x * 6)); c.lineTo(wx + ww, wy + wh); c.fill();
      c.fillStyle = '#ffffff'; for (let i = 0; i < 6; i++) { circle(c, wx + i * ww / 5, wy + wh * 0.8, 22 + (i % 2) * 8); c.fill(); }
      c.fillRect(wx, wy + wh * 0.8, ww, wh);
      disc(c, wx + ww * 0.75, wy + wh * 0.42, 12, '#fff8e0', '#fff0c0', 50, 0.6);
      c.restore();
      c.strokeStyle = '#8a6a4a'; c.lineWidth = 7; c.beginPath(); c.moveTo(wx, wy + wh); c.lineTo(wx, wy + ww / 2); c.arc(wx + ww / 2, wy + ww / 2, ww / 2, Math.PI, 0); c.lineTo(wx + ww, wy + wh); c.stroke();
      c.lineWidth = 3; c.beginPath(); c.moveTo(wx + ww / 2, wy); c.lineTo(wx + ww / 2, wy + wh); c.stroke();
      c.fillStyle = '#8a6a4a'; c.fillRect(wx - 10, wy + wh, ww + 20, 8);
      lightShaft(c, wx, wy + wh * 0.3, ww, wh * 0.7 + 150, 90, '#fff4d8', 0.25);
      // a small bell on a bracket
      c.fillStyle = '#6a4a30'; c.fillRect(w * 0.9 - 20, gy - 300, 24, 4);
      c.fillStyle = '#d8a840'; bellShape(c, w * 0.9, gy - 296, 22); c.fill();
      floorBoards(c, e, gy - 6, h, '#a07a52', '#5a3e26');
      // bench under the window, music stand at right
      c.fillStyle = '#7a5434'; c.fillRect(wx - 10, gy - 40, ww * 0.8, 7); c.fillRect(wx, gy - 34, 5, 34); c.fillRect(wx + ww * 0.8 - 26, gy - 34, 5, 34);
      const mx = w * 0.82;
      c.strokeStyle = '#3a2a1e'; c.lineWidth = 3; c.beginPath(); c.moveTo(mx, gy); c.lineTo(mx, gy - 100); c.moveTo(mx - 16, gy); c.lineTo(mx, gy - 14); c.lineTo(mx + 16, gy); c.stroke();
      c.save(); c.translate(mx, gy - 112); c.rotate(-0.25);
      c.fillStyle = '#3a2a1e'; c.fillRect(-26, -2, 52, 30);
      c.fillStyle = '#f4ecd8'; c.fillRect(-24, -10, 22, 30); c.fillRect(2, -10, 22, 30);
      c.strokeStyle = 'rgba(40,30,20,.6)'; c.lineWidth = 0.8; for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(-22, -4 + k * 6); c.lineTo(22, -4 + k * 6); c.stroke(); }
      c.restore();
    }),
  ]
};

// BRANDT KITCHEN — a farmhouse kitchen at dawn: long table, several chairs, a hearth, a window
SCENES.brandt_kitchen = {
  sky(c, env) { c.fillStyle = '#3a2a22'; c.fillRect(0, 0, env.w, env.h); },
  layers: env => [
    room(env, (c, e, R, items) => {
      const { w, gy, h } = e;
      c.fillStyle = vgrad(c, 0, gy, '#d8c0a0', '#b89a78'); c.fillRect(0, 0, w, gy);
      // timber beams
      c.fillStyle = '#5a3e2a'; for (const y of [Math.max(8, gy - 460), Math.max(30, gy - 300)]) c.fillRect(0, y, w, 14);
      for (let x = w * 0.1; x < w; x += w * 0.3) c.fillRect(x, 0, 10, gy);
      // hearth at the left with a low fire and a pot
      const hx = Math.max(70, w * 0.13);
      c.fillStyle = '#8a7a6a'; c.fillRect(hx - 70, gy - 170, 140, 170); c.fillRect(hx - 84, gy - 182, 168, 14);
      c.fillStyle = '#2a1a12'; c.beginPath(); c.moveTo(hx - 46, gy); c.lineTo(hx - 46, gy - 80); c.arc(hx, gy - 80, 46, Math.PI, 0); c.lineTo(hx + 46, gy); c.fill();
      c.fillStyle = '#ffb050'; c.beginPath(); c.moveTo(hx - 24, gy - 6); c.quadraticCurveTo(hx - 10, gy - 40, hx, gy - 30); c.quadraticCurveTo(hx + 10, gy - 46, hx + 24, gy - 6); c.fill();
      c.fillStyle = '#2e2a28'; ellipse(c, hx, gy - 52, 20, 14); c.fill(); c.strokeStyle = '#2e2a28'; c.lineWidth = 2; c.beginPath(); c.moveTo(hx, gy - 66); c.lineTo(hx, gy - 120); c.stroke();
      items.push({ type: 'pulse', x: hx, y: gy - 30, r: 150, col: '#ff9a40', sp: 2.6, ph: 0, a: 0.5 });
      // window at the right with dawn
      const wx = w * 0.72, ww = Math.min(130, w * 0.2);
      windowFrame(c, wx, gy - 290, ww, 150, '#5a3e2a', lin(c, 0, gy - 290, 0, gy - 140, [[0, '#8ab0d8'], [0.6, '#ffc8a0'], [1, '#ffe2a8']]));
      lightShaft(c, wx, gy - 230, ww, 300, -140, '#ffd8a0', 0.2);
      // shelf with crockery
      c.fillStyle = '#5a3e2a'; c.fillRect(w * 0.32, gy - 250, w * 0.26, 6);
      for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? '#e8e0d0' : '#6a8ab0'; ellipse(c, w * 0.34 + i * w * 0.04, gy - 262, 9, 11); c.fill(); }
      flagstones(c, e, gy - 6, h, '#9a8268', '#4a3828', R);
      // the long table with several chairs behind it
      const tx = w * 0.56, tw = Math.min(380, w * 0.62);
      for (let i = 0; i < 5; i++) chair(c, tx - tw * 0.42 + i * tw * 0.21, gy - 30, '#6a4630', 0.9, 1);
      table(c, tx, gy - 24, tw, 50, '#8a5e3a');
      c.fillStyle = '#e8dcc4'; for (let i = 0; i < 4; i++) { ellipse(c, tx - tw * 0.3 + i * tw * 0.2, gy - 84, 12, 3); c.fill(); }
      c.fillStyle = '#c89040'; ellipse(c, tx, gy - 92, 18, 8); c.fill();
    }),
  ]
};

// BARGE DECK — the deck of a river barge at sunrise; reeds slide by on wide water
SCENES.barge_deck = {
  sky(c, env, R) {
    skyGrad(c, env, [[0, '#4a6aa8'], [0.45, '#c8a8c0'], [0.8, '#ffc898'], [0.94, '#ffe0a8'], [1, '#fff0c8']]);
    disc(c, env.w * 0.3, env.gy * 0.7, 30, '#fff4d8', '#ffd890', 260, 0.6);
    softClouds(c, env, R, 10, env.gy * 0.2, env.gy * 0.6, '#ffe0d0', 0.35);
  },
  layers: env => [
    { live: liveBirds(5, 'rgba(70,50,60,.6)', 0.4) },
    room(env, (c, e) => {
      const { w, gy, h } = e, hz = gy - 120;
      // wide water to a low far bank
      c.fillStyle = vgrad(c, hz, gy, '#e8c8a8', '#5a7a88'); c.fillRect(0, hz, w, gy - hz + 4);
      c.fillStyle = '#5a6a58'; c.fillRect(0, hz - 6, w, 7);
      c.fillStyle = rgba('#fff0c8', 0.5); c.beginPath(); c.moveTo(w * 0.3 - 16, hz); c.lineTo(w * 0.3 + 16, hz); c.lineTo(w * 0.3 + 60, gy); c.lineTo(w * 0.3 - 60, gy); c.fill();
    }),
    { live: (ctx, camX, e, t) => { // reed banks and stakes sliding past
      const off = t * 22, gy = e.gy;
      for (let i = Math.floor(off / 40) - 1; i < (off + e.w) / 40 + 2; i++) {
        const hs = Math.sin(i * 12.9898) * 43758.5453, r = hs - Math.floor(hs);
        if (r < 0.45) continue;
        const x = e.w - (i * 40 - off) , base = gy - 116;
        ctx.strokeStyle = '#4a5a40'; ctx.lineWidth = 2;
        for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.moveTo(x + k * 3, base); ctx.quadraticCurveTo(x + k * 3 + 2, base - 14, x + k * 3 + Math.sin(t + i + k) * 2, base - 22 - r * 14); ctx.stroke(); }
      }
      for (let i = 0; i < 20; i++) { const x = ((i * 97 - t * 40) % (e.w + 100) + e.w + 100) % (e.w + 100) - 50, y = e.gy - 100 + (i * 37) % 90; ctx.fillStyle = 'rgba(255,240,210,.35)'; ctx.fillRect(x, y, 14 + (i % 3) * 8, 1.2); }
    } },
    room(env, (c, e, R, items) => {
      const { w, gy, h } = e;
      // the deck: back rail, lantern post, coiled rope, a mast at one side
      c.fillStyle = '#4a3020'; c.fillRect(0, gy - 54, w, 6); c.fillRect(0, gy - 30, w, 4);
      for (let x = 20; x < w; x += 70) c.fillRect(x, gy - 54, 6, 50);
      const mx = w * 0.9;
      c.fillStyle = '#5a3a24'; c.fillRect(mx - 6, 0, 12, gy); c.strokeStyle = '#7a6040'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(mx, 40); c.lineTo(w * 0.55, gy - 54); c.moveTo(mx, 80); c.lineTo(w + 20, gy - 40); c.stroke();
      const lx = w * 0.12;
      c.fillStyle = '#3a2a1a'; c.fillRect(lx - 3, gy - 130, 6, 80); c.fillRect(lx - 3, gy - 130, 22, 4);
      c.fillStyle = '#2a1e14'; c.fillRect(lx + 10, gy - 126, 14, 4); c.fillStyle = '#ffe0a0'; c.fillRect(lx + 11, gy - 122, 12, 14);
      items.push({ type: 'lamp', x: lx + 17, y: gy - 115, r: 30, col: '#ffc070', ph: 1 });
      floorBoards(c, e, gy - 24, h, '#9a7048', '#4a3020', 30);
      c.fillStyle = '#3a2818'; c.fillRect(0, gy - 26, w, 4);
      c.strokeStyle = '#b89a6a'; c.lineWidth = 3; for (let k = 0; k < 4; k++) { c.beginPath(); ellS(c, w * 0.8, gy + 30, 26 - k * 5, 8 - k * 1.5, 0, 0, TAU); c.stroke(); }
    }),
  ]
};

// FOUNDRY HOME — Tam's living corner in the foundry: a too-small table, a chair by the window, forge glow
SCENES.foundry_home = {
  sky(c, env) { c.fillStyle = '#2a1a14'; c.fillRect(0, 0, env.w, env.h); },
  layers: env => [
    room(env, (c, e, R, items) => {
      const { w, gy, h } = e;
      c.fillStyle = vgrad(c, 0, gy, '#6a3e2a', '#4a2a1c'); c.fillRect(0, 0, w, gy);
      c.strokeStyle = 'rgba(0,0,0,.22)'; c.lineWidth = 1; for (let y = 0; y < gy; y += 14) for (let x = ((y / 14) % 2) * 18; x < w; x += 36) c.strokeRect(x, y, 36, 14);
      // forge archway at the right, glowing
      const fx = w * 0.86, fw = Math.min(130, w * 0.22);
      c.fillStyle = '#1a0c08'; c.beginPath(); c.moveTo(fx - fw / 2, gy); c.lineTo(fx - fw / 2, gy - 150); c.arc(fx, gy - 150, fw / 2, Math.PI, 0); c.lineTo(fx + fw / 2, gy); c.fill();
      c.fillStyle = rad(c, fx, gy - 40, 0, fw, [[0, 'rgba(255,170,70,.9)'], [1, 'rgba(255,110,40,0)']]); c.fillRect(fx - fw, gy - 180, fw * 2, 180);
      items.push({ type: 'pulse', x: fx, y: gy - 60, r: 220, col: '#ff8a30', sp: 2.1, ph: 0, a: 0.5 });
      // a window with morning light at the left
      const wx = w * 0.1, ww = Math.min(110, w * 0.18);
      windowFrame(c, wx, gy - 270, ww, 140, '#3a2418', lin(c, 0, gy - 270, 0, gy - 130, [[0, '#9ab8d8'], [1, '#ffe8c0']]));
      lightShaft(c, wx, gy - 220, ww, 260, 120, '#ffe8c0', 0.2);
      // tools on the wall
      c.strokeStyle = '#2a1a12'; c.lineWidth = 3; for (let i = 0; i < 4; i++) { const x = w * 0.42 + i * 26; c.beginPath(); c.moveTo(x, gy - 260); c.lineTo(x, gy - 200 + (i % 2) * 14); c.stroke(); }
      c.fillStyle = '#5a5a60'; c.fillRect(w * 0.42 - 6, gy - 204, 12, 8); c.fillRect(w * 0.42 + 46, gy - 190, 12, 6);
      floorBoards(c, e, gy - 6, h, '#5a3a26', '#26160e');
      // the chair by the window and the too-small table with two stools and a kettle
      chair(c, wx + ww * 0.6, gy + 4, '#6a4428', 1.05, -1);
      const tx = w * 0.56;
      table(c, tx, gy - 2, 80, 46, '#7a5232');
      c.fillStyle = '#5a3a22'; for (const dx of [-56, 56]) { c.fillRect(tx + dx - 12, gy - 30, 24, 5); c.fillRect(tx + dx - 9, gy - 25, 3, 25); c.fillRect(tx + dx + 6, gy - 25, 3, 25); }
      c.fillStyle = '#3a3a40'; ellipse(c, tx - 12, gy - 62, 11, 9); c.fill(); c.fillRect(tx - 2, gy - 66, 10, 3);
      c.fillStyle = '#e8dcc4'; c.fillRect(tx + 12, gy - 60, 9, 8);
    }),
    { live: liveParticles({ n: 18, vx: -4, vy: -18, col: '#ffa048', r: 1, p: 0, sway: 10, a: 0.8, glow: 1, fade: 1, yMin: 0.3, yMax: 0.78 }) },
  ]
};

// CAMP DAWN — the Hushed Lands camp at grey first light: same layout as camp_hushed, no stars, cold ashes
SCENES.camp_dawn = {
  sky(c, env) {
    skyGrad(c, env, [[0, '#5a5a5e'], [0.55, '#8a8a8c'], [0.86, '#b4b0aa'], [0.96, '#d0c4b4'], [1, '#d8c8b0']]);
    c.fillStyle = rad(c, env.w * 0.66, env.gy * 0.98, 0, env.w * 0.6, [[0, 'rgba(232,206,170,.35)'], [1, 'rgba(232,206,170,0)']]); c.fillRect(0, 0, env.w, env.h);
  },
  layers: env => {
    const H = SCENES.camp_hushed.layers(env);
    // keep the ruin, trees, ground and foreground; drop the firelight and the falling ash
    // camp_hushed ends [... ground, firelight, foreground, falling ash]: drop the firelight and the ash
    const keep = H.filter((L, i) => i !== H.length - 3 && i !== H.length - 1);
    keep.push({ live: liveDawnAshes() });
    keep.push({ live: liveParticles({ n: 18, vx: 1, vy: 4, col: '#e8e6e2', r: 1.1, p: 0.8, sway: 6, swayF: 0.3, a: 0.35 }) });
    return keep;
  }
};
function liveDawnAshes() {
  // a ring of stones round grey ash at the camp's centre, one ember, a thread of smoke
  return (ctx, camX, env, t) => {
    const x = env.w / 2, y = env.gy + 6;
    ctx.fillStyle = '#5a5a5e'; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; ellipse(ctx, x + Math.cos(a) * 22, y + Math.sin(a) * 5 - 2, 6, 4); ctx.fill(); }
    ctx.fillStyle = '#8a8884'; ellipse(ctx, x, y - 3, 16, 4); ctx.fill();
    ctx.strokeStyle = '#2e2a28'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x - 14, y - 3); ctx.lineTo(x + 10, y - 8); ctx.stroke();
    const pc = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter';
    glow(ctx, x + 2, y - 5, 6, '#ff7a3a', 0.35 + 0.15 * Math.sin(t * 3)); ctx.globalCompositeOperation = pc;
    for (let i = 0; i < 9; i++) {
      const k = (t * 0.08 + i / 9) % 1;
      ctx.fillStyle = `rgba(200,198,194,${0.28 * (1 - k) * Math.min(1, k * 5)})`;
      circle(ctx, x + Math.sin(k * 6 + i) * 4 + k * 26, y - 8 - k * 150, 3 + k * 14); ctx.fill();
    }
  };
}

// ---------------------------------------------------------------- the four eves at the Mouth, and Lanthorn at first light
// All share the Mouth's night: deep sky, stars, a soft aurora, the far wall of the gorge. Each adds its own
// near setting, kept to the sides so staged figures stand clear in the middle.
function eveSky(c, env, R) {
  skyGrad(c, env, [[0, '#02040a'], [0.5, '#0a1222'], [0.85, '#182034'], [1, '#20283c']]);
  stars(c, env, R, Math.round(env.w * env.gy / 650), env.gy * 0.9, '#d8f0ff');
}
function eveFar(env) {
  return { p: 0.04, top: 200, draw(c, env2, R) {
    paper(c, 14, 0.35);
    const f = peaks(R, [[3, 60], [8, 26], [19, 8]]);
    ridge(c, x => f(x) + 40, env2.gy - 36, env2.gy, vgrad(c, env2.gy - 200, env2.gy, '#0e1424', '#06080e'), '#9ad8ff40');
  } };
}
function eveLayers(env, near, groundCol, extraLive) {
  const L = [
    { live: liveAurora(['#7affc8', '#9ad8ff'], 0.05, 0.42) },
    { live: liveStars(97, 36, 0.8, '#e8f8ff') },
    eveFar(env),
    groundLayer({ ground: groundCol, road: groundCol[0], roadHi: groundCol[0], edge: groundCol[1], kind: 'dirt', verge: groundCol[0] }),
    room(env, near),
  ];
  if (extraLive) L.push({ live: extraLive });
  return L;
}
function reedLamp(c, x, b, items) {
  c.strokeStyle = '#1a1410'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, b); c.lineTo(x + 4, b - 96); c.quadraticCurveTo(x + 6, b - 104, x + 16, b - 100); c.stroke();
  c.fillStyle = '#1a1410'; c.fillRect(x + 12, b - 100, 9, 4); c.fillStyle = '#ffe2a0'; c.fillRect(x + 13, b - 96, 7, 9);
  items.push({ type: 'lamp', x: x + 16, y: b - 91, r: 46, col: '#ffbe6a', ph: 3 });
}
function bedroll(c, x, b, w, col, col2) { c.fillStyle = col; c.beginPath(); c.ellipse(x, b - 6, w / 2, 9, 0, 0, TAU); c.fill(); c.fillStyle = col2; c.beginPath(); c.ellipse(x - w / 2 + 14, b - 10, 14, 10, 0, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,190,120,.18)'; c.fillRect(x - w / 2 + 6, b - 15, w - 12, 2); }

// EVE / Jas — a grassy hollow out of the wind: two bedrolls, a reed-lamp hung off a stick
SCENES.eve_hollow = {
  sky: eveSky,
  layers: env => eveLayers(env, (c, e, R, items) => {
    const { w, gy } = e;
    // the hollow's grassy banks rising either side
    for (const s of [-1, 1]) {
      c.fillStyle = '#0c1210'; c.beginPath(); const x0 = s < 0 ? 0 : w;
      c.moveTo(x0, gy + 4); c.lineTo(x0, gy - 130); c.quadraticCurveTo(w / 2 + s * w * 0.32, gy - 120, w / 2 + s * w * 0.2, gy + 4); c.fill();
      c.strokeStyle = '#1c2a22'; c.lineWidth = 1.5;
      for (let i = 0; i < 40; i++) { const x = x0 - s * R() * w * 0.32, yb = gy - R() * 90; c.beginPath(); c.moveTo(x, yb); c.quadraticCurveTo(x + 2, yb - 8, x + (R() - 0.5) * 8, yb - 14 - R() * 10); c.stroke(); }
    }
    bedroll(c, w * 0.22, gy + 12, Math.min(150, w * 0.26), '#3a2e30', '#4a3a3a');
    bedroll(c, w * 0.78, gy + 14, Math.min(150, w * 0.26), '#2e3438', '#3a4448');
    reedLamp(c, w * 0.88, gy + 4, items);
    c.fillStyle = '#5a3a24'; c.fillRect(w * 0.31, gy + 2, 22, 6);
  }, ['#141c18', '#05080a']),
};
// EVE / Ilyas — flat rocks in a hollow above the camp: a candle stub; the rubbing weighted with a stone
SCENES.eve_rocks = {
  sky: eveSky,
  layers: env => eveLayers(env, (c, e, R, items) => {
    const { w, gy } = e;
    for (const [x, rw, rh] of [[0.08, 0.2, 70], [0.88, 0.24, 90], [0.72, 0.12, 40]]) { c.fillStyle = '#121620'; c.beginPath(); c.moveTo(w * (x - rw / 2), gy + 6); c.lineTo(w * (x - rw / 2) + 10, gy - rh); c.lineTo(w * (x + rw / 2) - 14, gy - rh - 8); c.lineTo(w * (x + rw / 2), gy + 6); c.fill(); c.fillStyle = 'rgba(154,216,255,.12)'; c.fillRect(w * (x - rw / 2) + 10, gy - rh - 2, w * rw - 24, 3); }
    // a flat slab at the left with the rubbing on it, a stone holding it down
    c.fillStyle = '#1e222c'; c.fillRect(w * 0.14, gy - 20, w * 0.22, 22); c.fillStyle = '#2a303c'; c.fillRect(w * 0.14, gy - 20, w * 0.22, 3);
    c.fillStyle = '#d8ccb0'; c.save(); c.translate(w * 0.25, gy - 22); c.rotate(-0.06); c.fillRect(-36, -4, 72, 6); c.restore();
    c.strokeStyle = 'rgba(40,40,50,.6)'; c.lineWidth = 1; c.beginPath(); c.moveTo(w * 0.25 - 30, gy - 23); c.lineTo(w * 0.25 + 20, gy - 25); c.stroke();
    c.fillStyle = '#3a3e48'; c.beginPath(); c.ellipse(w * 0.25 + 30, gy - 26, 9, 6, 0, 0, TAU); c.fill();
    // the candle stub on the rock at the right
    const cx = w * 0.72, cy = gy - 46;
    c.fillStyle = '#e8dcc4'; c.fillRect(cx - 4, cy - 14, 8, 14);
    items.push({ type: 'lamp', x: cx, y: cy - 20, r: 56, col: '#ffb060', ph: 7 });
  }, ['#161a22', '#05060a']),
};
// EVE / Hal — the grass at the lip of the Mouth: a blanket, and his plate laid carefully in the grass beside it
SCENES.eve_grass = {
  sky: eveSky,
  layers: env => eveLayers(env, (c, e, R) => {
    const { w, gy } = e;
    c.strokeStyle = '#18221c'; c.lineWidth = 1.5;
    for (let i = 0; i < 140; i++) { const x = R() * w, yb = gy + 2 + R() * 30; c.beginPath(); c.moveTo(x, yb); c.quadraticCurveTo(x + 2, yb - 7, x + (R() - 0.5) * 6, yb - 10 - R() * 8); c.stroke(); }
    c.fillStyle = '#3a3a4a'; c.beginPath(); c.moveTo(w * 0.3, gy + 4); c.lineTo(w * 0.7, gy); c.lineTo(w * 0.74, gy + 22); c.lineTo(w * 0.26, gy + 26); c.fill();
    c.fillStyle = 'rgba(170,190,230,.18)'; c.fillRect(w * 0.3, gy + 2, w * 0.4, 2);
    // the armour laid in the grass at the left: breastplate, a pauldron, a vambrace; the hammer beside
    const ax = w * 0.12, ay = gy + 18;
    c.fillStyle = '#6c7c94'; c.beginPath(); c.ellipse(ax, ay - 10, 30, 14, -0.1, Math.PI, 0); c.fill(); c.fillRect(ax - 30, ay - 12, 60, 10);
    c.fillStyle = '#a8b8d0'; c.fillRect(ax - 26, ay - 22, 52, 2);
    c.fillStyle = '#5a6a84'; c.beginPath(); c.ellipse(ax + 44, ay - 4, 16, 9, 0.3, Math.PI, 0); c.fill();
    c.fillStyle = '#7a8aa4'; c.fillRect(ax - 52, ay - 8, 22, 8);
    c.strokeStyle = '#6a4a2e'; c.lineWidth = 4; c.beginPath(); c.moveTo(w * 0.86, gy + 20); c.lineTo(w * 0.96, gy + 4); c.stroke();
    c.fillStyle = '#7a879c'; c.fillRect(w * 0.83, gy + 14, 24, 12);
  }, ['#121a16', '#040706']),
};
// EVE / Lucan — a ledge: below and far off, the gate and the Vergers' fires; two blankets with the corners squared
SCENES.eve_ledge = {
  sky: eveSky,
  layers: env => {
    const L = eveLayers(env, (c, e, R, items) => {
      const { w, gy } = e;
      // the drop beyond the ledge and the gate far below with the Vergers' fires
      c.fillStyle = '#05070c'; c.fillRect(0, gy - 30, w, 34);
      const gx = w * 0.7, gb = gy - 26;
      c.fillStyle = '#141a28'; c.beginPath(); c.moveTo(gx - 40, gb); c.lineTo(gx - 38, gb - 30); c.quadraticCurveTo(gx, gb - 52, gx + 38, gb - 30); c.lineTo(gx + 40, gb); c.lineTo(gx + 26, gb); c.lineTo(gx + 24, gb - 24); c.quadraticCurveTo(gx, gb - 38, gx - 24, gb - 24); c.lineTo(gx - 26, gb); c.fill();
      for (let i = 0; i < 6; i++) { const fx = gx - 120 + i * 48 + (i % 2) * 8; c.fillStyle = '#ff9a40'; c.fillRect(fx, gb - 3, 3, 3); items.push({ type: 'lamp', x: fx + 1.5, y: gb - 2, r: 10, col: '#ff8a30', ph: i, soft: 1 }); }
      // the ledge's rim at the front
      c.fillStyle = '#1c2030'; c.fillRect(0, gy - 6, w, 8); c.fillStyle = 'rgba(154,216,255,.2)'; c.fillRect(0, gy - 6, w, 2);
      // two blankets, corners squared, to the left
      for (const [x, col] of [[0.14, '#3a3a52'], [0.27, '#4a3a42']]) { c.fillStyle = col; c.beginPath(); c.moveTo(w * x - 50, gy + 6); c.lineTo(w * x + 50, gy + 6); c.lineTo(w * x + 58, gy + 30); c.lineTo(w * x - 58, gy + 30); c.closePath(); c.fill(); c.strokeStyle = 'rgba(255,255,255,.18)'; c.lineWidth = 1; c.stroke(); }
    }, ['#141824', '#04050a']);
    return L;
  },
};
// LANTHORN AT FIRST LIGHT — the lamp city at dawn: the same canal and houses; a pale sky, a few lamps still lit
SCENES.lanthorn_dawn = {
  sky(c, env, R) {
    skyGrad(c, env, [[0, '#6a7aa8'], [0.45, '#b0a8c4'], [0.78, '#f2c8a8'], [0.92, '#ffdcae'], [1, '#ffe8c4']]);
    disc(c, env.w * 0.74, env.gy * 0.7, 26, '#fff2d0', '#ffd8a0', 220, 0.55);
    softClouds(c, env, R, 10, env.gy * 0.2, env.gy * 0.6, '#ffe2d0', 0.35);
  },
  layers: env => {
    const L = SCENES.lanthorn.layers(env);
    L.splice(0, 1); // no stars at dawn
    L.push({ live: (ctx, camX, e) => { ctx.fillStyle = 'rgba(255,226,190,.16)'; ctx.fillRect(0, 0, e.w, e.h); } });
    return L;
  },
};

// ---------------------------------------------------------------- scene-framed eves and the dawn camp
// These are dialogue-scene backdrops. In scene mode the stage seats figures on a line just above the
// dialogue box (≈0.645h on landscape screens, ≈0.72h on tall phones), not on the road's ground line, so
// the ground plane, the near setting and the identifying props are laid out from that seat line, with the
// props at the sides (≈0.1–0.22w and ≈0.78–0.92w) where the pair isn't standing or sitting.
// the stage's seat line moves with the dialogue box (landscape ≈0.645h; tall phones ≈0.6–0.72h), so the ground
// plane starts above the highest seat (groundTop) and the props stand on a line inside that band (seatY)
const seatY = env => env.h > env.w * 1.2 ? env.h * 0.645 : env.h * 0.64;
const groundTop = env => env.h > env.w * 1.2 ? env.h * 0.56 : env.h * 0.595;
function sceneLayers(env, opts) {
  // opts: { sky:'eve'|'dawn', ground:[top,bottom], rim, near(c, e, R, items, sy, side), live:[...] }
  const L = [];
  if (opts.sky === 'eve') { L.push({ live: liveAurora(['#7affc8', '#9ad8ff'], 0.04, 0.34, 0.45) }); L.push({ live: liveStars(97, 30, 0.7, '#e8f8ff') }); }
  L.push(room(env, (c, e, R, items) => {
    const sy = seatY(e), gt = groundTop(e), w = e.w;
    // the far wall of the gorge (or, at dawn, low grey hills) standing on the far edge of the ground
    const f = peaks(R, [[3, 50], [8, 22], [19, 8]]);
    c.fillStyle = opts.sky === 'eve' ? vgrad(c, gt - 170, gt, '#0e1424', '#06080e') : vgrad(c, gt - 120, gt, '#6a6a6e', '#4a4a4e');
    c.beginPath(); c.moveTo(0, gt + 2); for (let x = 0; x <= w; x += 6) c.lineTo(x, gt - 24 - f(x * 1.4) * (opts.sky === 'eve' ? 1 : 0.5)); c.lineTo(w, gt + 2); c.fill();
    // the ground plane: from its far edge (above any seat line) down past the box, lighter toward the near side
    c.fillStyle = vgrad(c, gt, e.h, opts.ground[1], opts.ground[0]); c.fillRect(0, gt, w, e.h - gt);
    c.fillStyle = vgrad(c, gt, gt + (sy - gt) * 0.8, 'rgba(0,0,0,.35)', 'rgba(0,0,0,0)'); c.fillRect(0, gt, w, sy - gt);
    c.fillStyle = opts.rim; c.fillRect(0, gt, w, 1.5);
    opts.near(c, e, R, items, sy);
  }));
  for (const l of (opts.live || [])) L.push({ live: l });
  return L;
}
const sideX = (e, k) => e.w * k;              // a position along the width
const pScale = e => Math.min(1, e.w / 900);   // props shrink on narrow screens

SCENES.eve_hollow = { sky: eveSky, layers: env => sceneLayers(env, { sky: 'eve', ground: ['#18201c', '#05080a'], rim: 'rgba(170,210,190,.35)',
  near(c, e, R, items, sy) {
    const k = pScale(e);
    // grassy banks of the hollow closing in at both sides
    for (const s of [-1, 1]) { c.fillStyle = '#0e1612'; const x0 = s < 0 ? 0 : e.w; c.beginPath(); c.moveTo(x0, sy); c.lineTo(x0, sy - 110 * k - 40); c.quadraticCurveTo(e.w / 2 + s * e.w * 0.36, sy - 60 * k, e.w / 2 + s * e.w * 0.26, sy); c.fill();
      c.strokeStyle = '#22342a'; c.lineWidth = 1.5; for (let i = 0; i < 30; i++) { const x = x0 - s * R() * e.w * 0.24, yb = sy - R() * 70 * k; c.beginPath(); c.moveTo(x, yb); c.quadraticCurveTo(x + 2, yb - 8, x + (R() - 0.5) * 8, yb - 14 - R() * 10); c.stroke(); } }
    // two bedrolls, one each side, on the hollow floor
    bedroll(c, sideX(e, 0.14), sy + 4, 130 * k, '#4a3a3a', '#5a4848');
    bedroll(c, sideX(e, 0.86), sy + 4, 130 * k, '#3a4448', '#4a5458');
    // the reed-lamp hung off a stick, right side, at figure height
    reedLamp(c, sideX(e, 0.78), sy, items);
  } }) };

SCENES.eve_rocks = { sky: eveSky, layers: env => sceneLayers(env, { sky: 'eve', ground: ['#1a1e28', '#05060a'], rim: 'rgba(170,200,230,.35)',
  near(c, e, R, items, sy) {
    const k = pScale(e);
    // flat rocks the pair sits among: one slab left with the rubbing weighted by a stone, one right with the candle
    const slab = (x, wd, hh) => { c.fillStyle = '#232836'; c.beginPath(); c.moveTo(x - wd / 2, sy + 2); c.lineTo(x - wd / 2 + 8, sy - hh); c.lineTo(x + wd / 2 - 6, sy - hh - 4); c.lineTo(x + wd / 2, sy + 2); c.fill(); c.fillStyle = 'rgba(190,210,240,.22)'; c.fillRect(x - wd / 2 + 8, sy - hh - 2, wd - 16, 3); };
    const lx = sideX(e, 0.15), rx = sideX(e, 0.85);
    slab(lx, 170 * k, 44 * k); slab(rx, 120 * k, 56 * k);
    c.save(); c.translate(lx, sy - 46 * k); c.rotate(-0.05); c.fillStyle = '#e4d8bc'; c.fillRect(-56 * k, -6 * k, 112 * k, 9 * k);
    c.strokeStyle = 'rgba(50,50,60,.6)'; c.lineWidth = 1; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-48 * k, -3 * k + i * 2.4 * k); c.lineTo(30 * k, -3 * k + i * 2.4 * k); c.stroke(); } c.restore();
    c.fillStyle = '#4a4e5a'; c.beginPath(); c.ellipse(lx + 44 * k, sy - 50 * k, 12 * k, 8 * k, 0, 0, TAU); c.fill();
    const cx = rx - 10 * k, cy = sy - 60 * k;
    c.fillStyle = '#ece0c6'; c.fillRect(cx - 5 * k, cy - 18 * k, 10 * k, 18 * k);
    c.fillStyle = '#fff2c0'; c.beginPath(); c.ellipse(cx, cy - 23 * k, 3 * k, 6 * k, 0, 0, TAU); c.fill();
    items.push({ type: 'lamp', x: cx, y: cy - 22 * k, r: 70 * k, col: '#ffb060', ph: 7 });
  } }) };

function eveGrass(laid) { return { sky: eveSky, layers: env => sceneLayers(env, { sky: 'eve', ground: ['#16201a', '#040706'], rim: 'rgba(180,220,190,.3)',
  near(c, e, R, items, sy) {
    const k = pScale(e);
    c.strokeStyle = '#22322a'; c.lineWidth = 1.5;
    for (let i = 0; i < 120; i++) { const x = R() * e.w, yb = sy - 4 + R() * 16; c.beginPath(); c.moveTo(x, yb); c.quadraticCurveTo(x + 2, yb - 7, x + (R() - 0.5) * 6, yb - 10 - R() * 8); c.stroke(); }
    // the blanket's edge across the middle, the plate laid carefully at the left, the hammer at the right
    c.fillStyle = '#44445a'; c.beginPath(); c.moveTo(sideX(e, 0.32), sy - 22 * pScale(e)); c.lineTo(sideX(e, 0.7), sy - 24 * pScale(e)); c.lineTo(sideX(e, 0.74), sy + 10); c.lineTo(sideX(e, 0.28), sy + 12); c.fill();
    c.fillStyle = 'rgba(190,200,240,.3)'; c.fillRect(sideX(e, 0.32), sy - 23 * pScale(e), e.w * 0.38, 2);
    if (laid) {
    const ax = sideX(e, 0.15), ay = sy - 4;
    c.save(); c.translate(ax, ay); c.scale(k, k);
    c.fillStyle = '#7a8aa4'; c.beginPath(); c.ellipse(0, -16, 38, 20, -0.08, Math.PI, 0); c.fill(); c.fillRect(-38, -18, 76, 14);
    c.fillStyle = '#b8c8e0'; c.fillRect(-34, -34, 68, 3); c.strokeStyle = 'rgba(30,40,60,.6)'; c.lineWidth = 2; c.beginPath(); c.moveTo(-34, -10); c.quadraticCurveTo(0, -4, 34, -10); c.stroke();
    c.fillStyle = '#6a7a94'; c.beginPath(); c.ellipse(56, -8, 22, 12, 0.3, Math.PI, 0); c.fill(); c.fillStyle = '#b8c8e0'; c.fillRect(40, -18, 26, 2);
    c.fillStyle = '#8a9ab4'; c.fillRect(-72, -12, 28, 10); c.fillRect(-72, -12, 28, 2);
    c.restore();
    c.save(); c.translate(sideX(e, 0.86), sy - 6); c.rotate(-1.35); c.scale(k * 1.2, k * 1.2); warhammerBD(c); c.restore();
    }
  } }) }; }
SCENES.eve_grass = eveGrass(false);
SCENES.eve_grass_laid = eveGrass(true);
function warhammerBD(c) {
  c.fillStyle = '#6a4a2e'; c.fillRect(-2.4, -60, 4.8, 64); c.fillStyle = '#3a2418'; c.fillRect(-3, -60, 6, 22);
  c.fillStyle = '#8a97ab'; c.fillRect(-24, 0, 48, 16); c.fillStyle = '#c8d4e6'; c.fillRect(-24, 0, 48, 3); c.fillStyle = '#b8902e'; c.fillRect(-6, -2, 12, 20);
}

SCENES.eve_ledge = { sky: eveSky, layers: env => sceneLayers(env, { sky: 'eve', ground: ['#1a1e2c', '#04050a'], rim: 'rgba(170,200,240,.4)',
  near(c, e, R, items, sy) {
    const k = pScale(e);
    // the ledge's edge runs out at the right into the drop: beyond, the gate far below and the Vergers' fires
    const dx = sideX(e, 0.74);
    const gt = groundTop(e); c.fillStyle = '#03040a'; c.beginPath(); c.moveTo(dx, gt); c.lineTo(e.w, gt); c.lineTo(e.w, e.h); c.lineTo(dx + 60, e.h); c.fill();
    c.strokeStyle = 'rgba(170,200,240,.5)'; c.lineWidth = 2; c.beginPath(); c.moveTo(dx - 4, gt); c.lineTo(dx + 60, e.h); c.stroke();
    const gx = sideX(e, 0.88), gb = groundTop(e) + 30 * k;
    c.save(); c.translate(gx, gb); c.scale(k, k);
    c.fillStyle = '#1c2436'; c.beginPath(); c.moveTo(-46, 0); c.lineTo(-44, -36); c.quadraticCurveTo(0, -62, 44, -36); c.lineTo(46, 0); c.lineTo(30, 0); c.lineTo(28, -28); c.quadraticCurveTo(0, -44, -28, -28); c.lineTo(-30, 0); c.fill();
    c.fillStyle = 'rgba(190,220,255,.25)'; c.fillRect(-28, -20, 56, 20);
    c.restore();
    for (let i = 0; i < 7; i++) { const fx = gx - 90 * k + i * 28 * k, fy = gb + 6 + (i % 3) * 4; c.fillStyle = '#ffa040'; c.fillRect(fx, fy, 3, 3); items.push({ type: 'lamp', x: fx + 1.5, y: fy + 1, r: 14, col: '#ff8a30', ph: i, soft: 1 }); }
    // two blankets with the corners squared, at the left
    for (const [x, col] of [[0.11, '#4a4a68'], [0.24, '#5a4856']]) { const bx = sideX(e, x), bw = 50 * k; c.fillStyle = col; c.beginPath(); c.moveTo(bx - bw + 6, sy - 26 * k); c.lineTo(bx + bw - 6, sy - 26 * k); c.lineTo(bx + bw, sy - 2); c.lineTo(bx - bw, sy - 2); c.closePath(); c.fill(); c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = 1; c.stroke(); }
  } }) };

// CAMP DAWN — the Hushed camp at grey first light, scene-framed: ruin and dead tree at the sides, cold ashes at centre
SCENES.camp_dawn = {
  sky(c, env) {
    skyGrad(c, env, [[0, '#5a5a5e'], [0.55, '#8a8a8c'], [0.8, '#b4b0aa'], [0.9, '#d0c4b4'], [1, '#d8c8b0']]);
    const sy = seatY(env);
    c.fillStyle = rad(c, env.w * 0.66, sy - 20, 0, env.w * 0.6, [[0, 'rgba(232,206,170,.35)'], [1, 'rgba(232,206,170,0)']]); c.fillRect(0, 0, env.w, env.h);
  },
  layers: env => sceneLayers(env, { sky: 'dawn', ground: ['#6a6a6c', '#2a2a2c'], rim: 'rgba(240,236,228,.35)',
    near(c, e, R, items, sy) {
      const k = pScale(e);
      // the ruined wall and broken arch at the left; a dead tree at the right
      const lx = sideX(e, 0.1);
      c.fillStyle = '#5a5a5c'; c.beginPath(); c.moveTo(lx - 80 * k, sy); c.lineTo(lx - 80 * k, sy - 120 * k); c.lineTo(lx - 30 * k, sy - 160 * k); c.lineTo(lx, sy - 130 * k); c.lineTo(lx + 30 * k, sy - 140 * k); c.lineTo(lx + 70 * k, sy - 70 * k); c.lineTo(lx + 70 * k, sy); c.fill();
      c.fillStyle = '#3e3e40'; c.beginPath(); c.moveTo(lx - 30 * k, sy); c.lineTo(lx - 30 * k, sy - 50 * k); c.arc(lx - 6 * k, sy - 50 * k, 24 * k, Math.PI, 0); c.lineTo(lx + 18 * k, sy); c.fill();
      bareTree(c, sideX(e, 0.9), sy, 220 * k, '#3a3a3c', R, 7 * k);
      // the cold ashes inside a ring of stones, at centre where the fire was
      const ax = e.w / 2, ay = sy + 2;
      c.fillStyle = '#5a5a5e'; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; c.beginPath(); c.ellipse(ax + Math.cos(a) * 24 * k, ay + Math.sin(a) * 6 * k - 2, 7 * k, 4 * k, 0, 0, TAU); c.fill(); }
      c.fillStyle = '#8a8884'; c.beginPath(); c.ellipse(ax, ay - 3, 18 * k, 5 * k, 0, 0, TAU); c.fill();
      c.strokeStyle = '#2e2a28'; c.lineWidth = 4 * k; c.lineCap = 'round'; c.beginPath(); c.moveTo(ax - 14 * k, ay - 3); c.lineTo(ax + 10 * k, ay - 8 * k); c.stroke();
    },
    live: [
      (ctx, camX, e, t) => { // a thread of smoke off the ashes, and one last ember
        const sy = seatY(e), x = e.w / 2, y = sy - 4;
        const pc = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter'; glow(ctx, x + 2, y - 2, 6, '#ff7a3a', 0.3 + 0.15 * Math.sin(t * 3)); ctx.globalCompositeOperation = pc;
        for (let i = 0; i < 9; i++) { const q = (t * 0.08 + i / 9) % 1; ctx.fillStyle = `rgba(200,198,194,${0.28 * (1 - q) * Math.min(1, q * 5)})`; circle(ctx, x + Math.sin(q * 6 + i) * 4 + q * 26, y - 6 - q * 150, 3 + q * 14); ctx.fill(); }
      },
      liveParticles({ n: 16, vx: 1, vy: 4, col: '#e8e6e2', r: 1.1, p: 0.8, sway: 6, swayF: 0.3, a: 0.3 }),
    ] }),
};

// INN — the Lamp and Ledger in Lanthorn: a low-beamed, lamplit common room. Scene-framed: the floor's far edge
// sits above the seat line; the bar with its ledgers on the left, a table with stew bowls on the right.
SCENES.inn_lamp = {
  sky(c, env) { c.fillStyle = '#2a1a14'; c.fillRect(0, 0, env.w, env.h); },
  layers: env => [
    room(env, (c, e, R, items) => {
      const { w, h } = e, sy = seatY(e), gt = groundTop(e), k = pScale(e);
      // plastered back wall, warm, with dark timber posts and two low beams
      c.fillStyle = vgrad(c, 0, gt, '#6a4632', '#8a5e40'); c.fillRect(0, 0, w, gt);
      c.fillStyle = '#3a2416'; for (const y of [gt * 0.12, gt * 0.42]) c.fillRect(0, y, w, 14 * k + 6);
      for (let x = w * 0.06; x < w; x += w * 0.29) c.fillRect(x, 0, 12 * k + 4, gt);
      // a shelf of ledgers running along the wall
      const shY = gt * 0.6;
      c.fillStyle = '#3a2416'; c.fillRect(w * 0.08, shY, w * 0.84, 6);
      const cols = ['#5a2a24', '#2a3a52', '#6a5428', '#2e4a3a', '#4a2a44'];
      let x = w * 0.09, i = 0; while (x < w * 0.91) { const bw = 7 + (i * 5) % 6, bh = 22 + (i * 7) % 10; c.fillStyle = cols[i % 5]; c.fillRect(x, shY - bh, bw - 1, bh); c.fillStyle = 'rgba(255,220,160,.25)'; c.fillRect(x + 1, shY - bh + 4, bw - 3, 2); x += bw + (i % 7 === 3 ? 10 : 0); i++; }
      // the sign: a lamp over an open book
      const sx = w * 0.5, sgy = gt * 0.27;
      c.fillStyle = '#3a2416'; c.fillRect(sx - 60 * k, sgy - 16 * k, 120 * k, 32 * k);
      c.fillStyle = '#e8d8b0'; c.beginPath(); c.moveTo(sx - 26 * k, sgy + 8 * k); c.quadraticCurveTo(sx - 12 * k, sgy + 2 * k, sx, sgy + 8 * k); c.quadraticCurveTo(sx + 12 * k, sgy + 2 * k, sx + 26 * k, sgy + 8 * k); c.lineTo(sx + 26 * k, sgy - 2 * k); c.quadraticCurveTo(sx + 12 * k, sgy - 8 * k, sx, sgy - 2 * k); c.quadraticCurveTo(sx - 12 * k, sgy - 8 * k, sx - 26 * k, sgy - 2 * k); c.fill();
      c.fillStyle = '#ffd890'; c.fillRect(sx - 4 * k, sgy - 14 * k, 8 * k, 8 * k);
      // the floor: boards from the far edge down past the box
      floorBoards(c, e, gt, h, '#7a5234', '#2e1c10');
      c.fillStyle = vgrad(c, gt, gt + (sy - gt), 'rgba(0,0,0,.35)', 'rgba(0,0,0,0)'); c.fillRect(0, gt, w, sy - gt);
      // the bar at the left: counter, a tap, ledgers and a lamp on it
      const bx = w * 0.13, bw2 = 170 * k, bh2 = 64 * k;
      c.fillStyle = '#4a2c1a'; c.fillRect(bx - bw2 / 2, sy - bh2, bw2, bh2); c.fillStyle = '#6a4228'; c.fillRect(bx - bw2 / 2 - 6, sy - bh2 - 8 * k, bw2 + 12, 9 * k);
      c.strokeStyle = 'rgba(0,0,0,.3)'; c.lineWidth = 1; for (let j = 1; j < 5; j++) { c.beginPath(); c.moveTo(bx - bw2 / 2 + j * bw2 / 5, sy - bh2); c.lineTo(bx - bw2 / 2 + j * bw2 / 5, sy); c.stroke(); }
      c.fillStyle = '#2a3a52'; c.fillRect(bx - 50 * k, sy - bh2 - 24 * k, 30 * k, 16 * k); c.fillStyle = '#5a2a24'; c.fillRect(bx - 46 * k, sy - bh2 - 34 * k, 24 * k, 10 * k);
      c.fillStyle = '#c8a050'; c.fillRect(bx + 10 * k, sy - bh2 - 30 * k, 5 * k, 22 * k); c.fillRect(bx + 4 * k, sy - bh2 - 30 * k, 18 * k, 4 * k);
      c.fillStyle = '#2a1a10'; c.fillRect(bx + 40 * k, sy - bh2 - 30 * k, 14 * k, 4 * k); c.fillStyle = '#ffe2a0'; c.fillRect(bx + 41 * k, sy - bh2 - 26 * k, 12 * k, 16 * k);
      items.push({ type: 'lamp', x: bx + 47 * k, y: sy - bh2 - 18 * k, r: 80 * k + 20, col: '#ffb060', ph: 2 });
      // a table at the right with stew bowls and bread, a bench
      const tx = w * 0.86, tw = 150 * k;
      c.fillStyle = '#3a2416'; c.fillRect(tx - tw / 2 + 10, sy - 46 * k, 8 * k, 46 * k); c.fillRect(tx + tw / 2 - 18, sy - 46 * k, 8 * k, 46 * k);
      c.fillStyle = '#6a4228'; c.fillRect(tx - tw / 2, sy - 52 * k, tw, 8 * k);
      c.fillStyle = '#e8dcc4'; for (const d of [-0.28, 0.05, 0.3]) { c.beginPath(); c.ellipse(tx + d * tw, sy - 54 * k, 13 * k, 4 * k, 0, 0, TAU); c.fill(); }
      c.fillStyle = '#c8904a'; c.beginPath(); c.ellipse(tx - 0.12 * tw, sy - 56 * k, 11 * k, 5 * k, 0, 0, TAU); c.fill();
      c.fillStyle = '#4a2c1a'; c.fillRect(tx - tw / 2, sy - 20 * k, tw, 6 * k);
      // hanging lamps from the beams
      for (const lx of [0.3, 0.7]) { const X = w * lx, Y = gt * 0.42 + 40 * k; c.strokeStyle = '#2a1a10'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(X, gt * 0.42 + 14); c.lineTo(X, Y - 8); c.stroke(); c.fillStyle = '#2a1a10'; c.fillRect(X - 8, Y - 8, 16, 4); c.fillStyle = '#ffe2a0'; c.fillRect(X - 6, Y - 4, 12, 14); items.push({ type: 'lamp', x: X, y: Y + 3, r: 110 * k + 30, col: '#ffb060', ph: lx * 10 }); }
    }),
    { live: liveParticles({ n: 18, vx: 3, vy: -3, col: '#ffe0a8', r: 1, p: 0, sway: 10, swayF: 0.5, a: 0.4, glow: 1, fade: 1, yMin: 0.05, yMax: 0.6 }) },
  ]
};
