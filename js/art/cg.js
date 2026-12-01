// Full-stage illustrations ("CGs") for the romance routes and key moments.
// Two men as large, expressive silhouettes edged with warm firelight / cool starlight against rich
// backgrounds. The subject sits in the upper-middle (a dialogue box covers the bottom ~30%).
// Static layers are cached per (id, w, h, scale); fire, sparks, stars, rings and motes are live.
import { TAU, rng, hashStr, mix, shade, rgba, makeCanvas, glow, ellipse, circle, lin, rad, clamp, arcS, ellS, fin, guarded } from './util.js';
import { shape } from './portraits.js';

export const CG_IDS = ['kiss_hal', 'kiss_jas', 'kiss_ilyas', 'kiss_lucan', 'eve_hal', 'eve_jas', 'eve_ilyas', 'eve_lucan', 'vigil', 'bell_open', 'chair',
  'epi_hal', 'epi_jas', 'epi_ilyas', 'epi_lucan', 'epi_none',
  'hands_lanthorn', 'lucan_fall', 'cloak_edric', 'morning_hal', 'morning_jas', 'morning_ilyas', 'morning_lucan', 'morning_none',
  'heart3_ilyas', 'heart3_jas', 'kiss_ilyas_off', 'bell_open_jas', 'bell_open_ilyas', 'bell_open_lucan', 'bell_open_none', 'eve_none'];

const T = (x, y, s) => s ? [x, y, 1] : [x, y];
const cache = new Map();

export function drawCG(ctx, id, w = 960, h = 540, t = 0) {
  if (!fin(w) || !fin(h) || w < 1 || h < 1 || w > 8192 || h > 8192) return;
  if (!fin(t)) t = 0;
  guarded(ctx, () => _draw(ctx, id, Math.round(w), Math.round(h), t));
}

function renderScale(ctx) { try { const m = ctx.getTransform(); return clamp(Math.round(Math.hypot(m.a, m.b) * 4) / 4, 1, 2); } catch (e) { return 1; } }
// the subject lives on a 1000 x 700 stage, anchored in the upper-middle of the screen
// On tall portrait screens a CG may crop its sides (down to `minW` stage units of width) so the subject
// fills more of the frame above the dialogue box; landscape keeps the full 760-unit composition.
let _minW = 560;
function stageK(w, h) { const tall = h > w * 1.2; return Math.min(w / (tall ? _minW : 760), (h * (tall ? 0.62 : 0.68)) / 640); }
let _lift = 0;
function anchorY(w, h) { return (h > w * 1.2 ? 0.41 : 0.44) - (h > w * 1.2 ? 0 : _lift); }
function toStage(c, w, h) { const k = stageK(w, h); c.translate(w / 2, h * anchorY(w, h)); c.scale(k, k); c.translate(-500, -360); }

function _draw(ctx, id, w, h, t) {
  const D = DEF[id] || DEF.chair;
  _minW = D.minW || 560; _lift = D.lift || 0;
  const sc = renderScale(ctx);
  const key = id + '|' + w + '|' + h + '|' + sc;
  let S = cache.get(key);
  if (!S) {
    S = { bg: makeCanvas(w * sc, h * sc), fg: makeCanvas(w * sc, h * sc) };
    // a canvas the browser refused (iOS canvas-memory cap) is dropped rather than throwing every frame
    if (S.bg && !S.bg.getContext('2d')) S.bg = null;
    if (S.fg && !S.fg.getContext('2d')) S.fg = null;
    if (S.bg) { const c = S.bg.getContext('2d'); c.scale(sc, sc); D.bg(c, w, h, rng(hashStr(id))); }
    if (S.fg) { const c = S.fg.getContext('2d'); c.scale(sc, sc); c.save(); toStage(c, w, h); const Z = D.zoom || 1, zc = D.zc || [500, 330]; c.translate(zc[0], zc[1]); c.scale(Z, Z); c.translate(-zc[0], -zc[1]); D.fig(c, rng(hashStr(id) + 1)); c.restore(); }
    cache.set(key, S);
    // evicted bitmaps are freed now, not at the next GC (iOS counts uncollected canvases against its cap)
    while (cache.size > 3) { const k0 = cache.keys().next().value, o = cache.get(k0); for (const cv of [o.bg, o.fg]) if (cv) { cv.width = 0; cv.height = 0; } cache.delete(k0); }
  }
  ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip();
  if (S.bg) ctx.drawImage(S.bg, 0, 0, w, h);
  if (D.back) { ctx.save(); D.back(ctx, w, h, t); ctx.restore(); }
  if (S.fg) {
    // slow breathing: a whisper of vertical scale about the subject's base
    const k = stageK(w, h), by = h * anchorY(w, h) + 260 * k, br = 1 + 0.006 * Math.sin(t * 1.25);
    ctx.save(); ctx.translate(0, by); ctx.scale(1, br); ctx.translate(0, -by);
    ctx.drawImage(S.fg, 0, 0, w, h); ctx.restore();
  }
  if (D.front) { ctx.save(); D.front(ctx, w, h, t); ctx.restore(); }
}

// ---------------------------------------------------------------- silhouette toolkit
// Every builder fills with the current fillStyle, so a figure can be drawn in several passes:
// rim colours offset toward each light, then the dark body on top, leaving glowing edges.
function lit(c, L, fn) {
  if (L.warm) { c.save(); c.fillStyle = L.warm; c.translate(L.wo[0], L.wo[1]); fn(c); c.restore(); }
  if (L.cool) { c.save(); c.fillStyle = L.cool; c.translate(L.co[0], L.co[1]); fn(c); c.restore(); }
  c.save(); c.fillStyle = L.dark; fn(c); c.restore();
}
function limbS(c, ax, ay, bx, by, w1, w2) {
  const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
  c.beginPath(); c.moveTo(ax + nx * w1, ay + ny * w1); c.lineTo(bx + nx * w2, by + ny * w2);
  arcS(c, bx, by, w2, Math.atan2(ny, nx), Math.atan2(ny, nx) + Math.PI);
  c.lineTo(ax - nx * w1, ay - ny * w1);
  arcS(c, ax, ay, w1, Math.atan2(-ny, -nx), Math.atan2(-ny, -nx) + Math.PI);
  c.fill();
}
function handS(c, x, y, ang, s, open = 0) {
  // a hand pointing along `ang` (radians, 0 = +x): palm, fingers, thumb
  c.save(); c.translate(x, y); c.rotate(ang); c.scale(s, s);
  limbS(c, -5, 0, 11, 0.6 + open, 5.4, 4.4);
  const ta = -0.85 - open * 0.5;
  limbS(c, -1, -3.2, -1 + Math.cos(ta) * 9, -3.2 + Math.sin(ta) * 9, 2.5, 2.1);
  c.restore();
}
function scallop(c, pts, bump) {
  const n = pts.length; let cx = 0, cy = 0; for (const p of pts) { cx += p[0]; cy += p[1]; } cx /= n; cy /= n;
  c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, dx = mx - cx, dy = my - cy, L = Math.hypot(dx, dy) || 1; c.quadraticCurveTo(mx + dx / L * bump, my + dy / L * bump, b[0], b[1]); }
  c.closePath();
}

const HAIR_P = {
  orrin: [T(-1.04, 0.25), T(-1.12, -0.4), T(-0.98, -0.92), T(-0.45, -1.3), T(-0.05, -1.36, 1), T(0.12, -1.2), T(0.42, -1.27, 1), T(0.52, -1.08), T(0.82, -0.98, 1), T(0.7, -0.8), T(0.4, -0.9), T(-0.1, -0.76), T(-0.45, -0.42), T(-0.6, 0.2)],
  hal: [T(-1.05, 0.15), T(-1.1, -0.5), T(-0.8, -1.06), T(-0.15, -1.22), T(0.45, -1.12), T(0.78, -0.86), T(0.5, -0.84), T(-0.3, -0.66), T(-0.55, 0.15)],
  ilyas: [T(-1.02, 0.15), T(-1.07, -0.5), T(-0.78, -1.05), T(-0.12, -1.2), T(0.48, -1.07), T(0.76, -0.84), T(0.42, -0.88), T(-0.3, -0.72), T(-0.55, 0.05)],
  lucan: [T(-1.02, -0.02), T(-1.07, -0.55), T(-0.82, -1.1), T(-0.28, -1.44), T(0.34, -1.5), T(0.82, -1.28, 1), T(0.62, -1.14), T(0.92, -1.0, 1), T(0.66, -0.86), T(0.35, -0.92), T(-0.2, -0.86), T(-0.55, -0.56), T(-0.62, -0.06)],
  lucan_loose: [T(-1.05, 0.55), T(-1.12, -0.5), T(-0.82, -1.1), T(-0.28, -1.42), T(0.34, -1.46), T(0.84, -1.2), T(1.0, -0.66), T(0.92, -0.24, 1), T(0.66, -0.5), T(0.38, -0.82), T(-0.2, -0.8), T(-0.5, -0.4), T(-0.55, 0.62), T(-0.82, 0.86)],
  edric: [T(-1.05, 0.2), T(-1.12, -0.5), T(-0.82, -1.08), T(-0.15, -1.24), T(0.46, -1.14), T(0.78, -0.86), T(0.5, -0.82), T(-0.3, -0.66), T(-0.55, 0.2)],
};
const JAS_CURLS = [[-1.0, 0.38], [-1.22, -0.18], [-1.14, -0.84], [-0.7, -1.3], [-0.02, -1.44], [0.56, -1.27], [0.88, -0.92], [0.74, -0.62], [0.3, -0.76], [-0.2, -0.56], [-0.5, -0.08], [-0.56, 0.32]];

// profile head facing +x when f = 1. o: { hair, beard, open, part:'all'|'hair' }
function head(c, x, y, s, f, tilt, o = {}) {
  c.save(); c.translate(x, y); c.rotate(tilt * f); c.scale(s * f, s);
  if (o.part !== 'hair') {
    // neck
    shape(c, [T(-0.5, 0.7), T(0.32, 0.95), T(0.4, 2.0), T(-0.62, 2.0)]); c.fill();
    // skull + face
    const lips = o.open ? [T(0.99, 0.46), T(0.84, 0.55, 1), T(0.97, 0.68)] : [T(0.99, 0.47), T(0.9, 0.55, 1), T(0.96, 0.63)];
    shape(c, [T(-0.15, -1.1), T(0.45, -1.0), T(0.8, -0.62), T(0.92, -0.28, 1), T(0.87, -0.12), T(1.2, 0.27, 1), T(0.94, 0.37, 1), ...lips, T(0.85, 0.75, 1), T(0.94, 0.95), T(0.62, 1.08), T(0.1, 1.02), T(-0.35, 0.75), T(-0.9, 0.4), T(-1.0, -0.3), T(-0.75, -0.85)]);
    c.fill();
  }
  const hs = o.hair || 'orrin';
  if (hs === 'jas') { c.beginPath(); scallop(c, JAS_CURLS, 0.22); c.fill(); for (const [cx, cy, r] of [[0.6, -0.66, 0.16], [0.7, -0.45, 0.12]]) { circle(c, cx, cy, r); c.fill(); } }
  else if (HAIR_P[hs]) { shape(c, HAIR_P[hs]); c.fill(); }
  if (hs === 'ilyas_loose') { shape(c, [T(-1.02, 0.1), T(-1.07, -0.5), T(-0.78, -1.05), T(-0.12, -1.2), T(0.48, -1.07), T(0.76, -0.84), T(0.42, -0.88), T(-0.2, -0.72), T(-0.5, -0.1), T(-0.55, 0.6), T(-0.4, 1.5), T(-0.62, 2.1, 1), T(-1.1, 1.9), T(-1.2, 1.0)]); c.fill(); }
  if (hs === 'ilyas' && o.part !== 'hair') { circle(c, -1.06, 0.12, 0.26); c.fill(); shape(c, [T(-1.2, 0.1), T(-1.0, 0.1), T(-1.08, 1.0), T(-1.22, 1.9, 1), T(-1.36, 1.0)]); c.fill(); }
  if (o.part !== 'hair') {
    if (o.beard === 'full') { shape(c, [T(-0.5, 0.32), T(-0.2, 0.5), T(0.32, 0.44), T(0.62, 0.42), T(0.97, 0.44), T(0.92, 0.6), T(1.05, 0.82), T(1.0, 1.14), T(0.8, 1.38), T(0.35, 1.44), T(-0.1, 1.22), T(-0.46, 0.86)]); c.fill(); }
    if (o.beard === 'trim') { shape(c, [T(-0.48, 0.48), T(0.1, 0.92), T(0.55, 1.0), T(0.88, 0.9), T(0.98, 1.04), T(0.66, 1.2), T(0.1, 1.14), T(-0.52, 0.72)]); c.fill(); }
  }
  c.restore();
}
// head seen from behind, slightly turned
function headBack(c, x, y, s, tilt, hs) {
  c.save(); c.translate(x, y); c.rotate(tilt); c.scale(s, s);
  shape(c, [T(-0.42, 0.8), T(0.42, 0.8), T(0.5, 2.0), T(-0.5, 2.0)]); c.fill();
  ellipse(c, 0, 0, 0.92, 1.08); c.fill();
  circle(c, -0.92, 0.12, 0.18); c.fill(); circle(c, 0.92, 0.12, 0.18); c.fill();
  if (hs === 'jas') { c.beginPath(); scallop(c, [[-1.15, 0.3], [-1.25, -0.4], [-0.9, -1.1], [-0.2, -1.4], [0.5, -1.3], [1.05, -0.9], [1.25, -0.25], [1.12, 0.35], [0.4, 0.5], [-0.4, 0.5]], 0.22); c.fill(); }
  else if (hs === 'orrin') { shape(c, [T(-0.98, 0.15), T(-1.04, -0.5), T(-0.7, -1.08), T(-0.3, -1.22, 1), T(-0.1, -1.1), T(0.15, -1.3, 1), T(0.35, -1.1), T(0.62, -1.18, 1), T(0.82, -0.9), T(1.04, -0.5), T(0.98, 0.15), T(0.4, 0.4), T(-0.4, 0.4)]); c.fill(); }
  else if (hs === 'ilyas') { shape(c, [T(-0.96, 0.1), T(-1.0, -0.6), T(-0.5, -1.14), T(0.5, -1.14), T(1.0, -0.6), T(0.96, 0.1), T(0.3, 0.5), T(-0.3, 0.5)]); c.fill(); circle(c, 0, 0.55, 0.28); c.fill(); shape(c, [T(-0.16, 0.6), T(0.16, 0.6), T(0.12, 1.8), T(0, 2.6, 1), T(-0.14, 1.8)]); c.fill(); }
  else if (hs === 'lucan') { shape(c, [T(-0.86, 0.05), T(-0.9, -0.6), T(-0.6, -1.24), T(0, -1.5), T(0.62, -1.3), T(0.92, -0.62), T(0.86, 0.05), T(0.3, 0.2), T(-0.3, 0.2)]); c.fill(); }
  else { shape(c, [T(-1.0, 0.2), T(-1.06, -0.55), T(-0.6, -1.16), T(0.6, -1.16), T(1.06, -0.55), T(1.0, 0.2), T(0.4, 0.42), T(-0.4, 0.42)]); c.fill(); }
  c.restore();
}
function headBackHair(c, x, y, s, tilt) { c.save(); c.translate(x, y); c.rotate(tilt); c.scale(s, s); shape(c, [T(-0.86, 0.05), T(-0.9, -0.6), T(-0.6, -1.24), T(0, -1.5), T(0.62, -1.3), T(0.92, -0.62), T(0.86, 0.05), T(0.3, 0.2), T(-0.3, 0.2)]); c.fill(); c.restore(); }
// head seen from the front (for the vigil)
function headFront(c, x, y, s, tilt, hs, beard) {
  c.save(); c.translate(x, y); c.rotate(tilt); c.scale(s, s);
  shape(c, [T(-0.45, 0.8), T(0.45, 0.8), T(0.55, 2.0), T(-0.55, 2.0)]); c.fill();
  shape(c, [T(-0.86, -0.4), T(-0.6, -1.02), T(0.6, -1.02), T(0.86, -0.4), T(0.82, 0.35), T(0.5, 0.86), T(0, 1.05), T(-0.5, 0.86), T(-0.82, 0.35)]); c.fill();
  circle(c, -0.9, 0.05, 0.17); c.fill(); circle(c, 0.9, 0.05, 0.17); c.fill();
  if (hs === 'jas') { c.beginPath(); scallop(c, [[-1.1, 0.1], [-1.2, -0.6], [-0.7, -1.3], [0.1, -1.45], [0.8, -1.25], [1.18, -0.6], [1.08, 0.1], [0.7, -0.5], [0, -0.7], [-0.7, -0.5]], 0.2); c.fill(); }
  else if (hs === 'orrin') { shape(c, [T(-0.92, -0.05), T(-0.98, -0.7), T(-0.6, -1.2), T(-0.2, -1.36, 1), T(0.0, -1.18), T(0.3, -1.34, 1), T(0.5, -1.14), T(0.88, -1.0), T(0.98, -0.5), T(0.9, -0.05), T(0.7, -0.62), T(0.1, -0.7), T(-0.6, -0.6)]); c.fill(); }
  else if (hs === 'ilyas') { shape(c, [T(-0.9, -0.1), T(-0.94, -0.7), T(-0.5, -1.16), T(0.5, -1.16), T(0.94, -0.7), T(0.9, -0.1), T(0.75, -0.6), T(0.1, -0.84), T(-0.75, -0.62)]); c.fill(); }
  else if (hs === 'lucan') { shape(c, [T(-0.84, -0.3), T(-0.88, -0.8), T(-0.5, -1.36), T(0.2, -1.52), T(0.8, -1.3), T(0.88, -0.8), T(0.84, -0.3), T(0.7, -0.7), T(0.0, -0.86), T(-0.7, -0.7)]); c.fill(); }
  else if (hs !== 'bald') { shape(c, [T(-0.92, -0.1), T(-0.98, -0.7), T(-0.55, -1.18), T(0.55, -1.18), T(0.98, -0.7), T(0.92, -0.1), T(0.75, -0.6), T(0, -0.76), T(-0.75, -0.6)]); c.fill(); }
  if (beard) { shape(c, [T(-0.84, 0.0), T(-0.7, 0.6), T(-0.3, 1.1), T(0, 1.24), T(0.3, 1.1), T(0.7, 0.6), T(0.84, 0.0), T(0.5, 0.5), T(0, 0.6), T(-0.5, 0.5)]); c.fill(); }
  c.restore();
}
// profile torso from the neck base (nx, ny), facing f; build widens the shoulders
function torsoP(c, nx, ny, s, f, b = 1, depth = 3.2) {
  c.save(); c.translate(nx, ny); c.scale(s * f, s);
  // trapezius slope from the neck to the shoulder, chest forward, back curving down
  shape(c, [T(-0.45, -0.32), T(0.32, -0.3), T(0.62, 0.0), T(0.95 * b, 0.55), T(1.08 * b, 1.4), T(1.02 * b, depth, 1), T(-1.4 * b, depth, 1), T(-1.55 * b, 1.4), T(-1.45 * b, 0.62), T(-0.95 * b, 0.12)]);
  c.fill(); c.restore();
}
function collar(c, nx, ny, s, f, kind) {
  c.save(); c.translate(nx, ny); c.scale(s * f, s);
  if (kind === 'apron') { shape(c, [T(-0.85, 0.05), T(-0.7, -0.62), T(-0.35, -0.5), T(-0.2, 0.1)]); c.fill(); }
  if (kind === 'high') { shape(c, [T(-0.62, 0.1), T(-0.6, -0.62, 1), T(0.38, -0.55, 1), T(0.56, 0.1)]); c.fill(); }
  if (kind === 'mandarin') { shape(c, [T(-0.6, 0.1), T(-0.56, -0.4, 1), T(0.36, -0.36, 1), T(0.5, 0.1)]); c.fill(); }
  if (kind === 'cloak') { shape(c, [T(-1.25, 0.15), T(-1.0, -0.2), T(-0.2, -0.1), T(-0.6, 0.4), T(-1.9, 3.2, 1), T(-2.4, 3.2, 1), T(-1.8, 1.4)]); c.fill(); }
  if (kind === 'scarf') { shape(c, [T(-0.7, -0.1), T(-0.2, -0.2), T(-0.5, 0.3), T(-1.2, 0.9, 1), T(-1.0, 0.4)]); c.fill(); }
  c.restore();
}

// ---------------------------------------------------------------- shared backgrounds and live bits
function grad(c, w, h, stops) { c.fillStyle = lin(c, 0, 0, 0, h, stops); c.fillRect(0, 0, w, h); }
function starsBG(c, w, h, R, n, yMax, a = 1) { for (let i = 0; i < n; i++) { const y = Math.pow(R(), 1.4) * yMax; c.fillStyle = `rgba(235,240,255,${a * (0.25 + R() * 0.7) * (1 - y / yMax * 0.6)})`; const r = R() < 0.06 ? 1.6 : 0.5 + R() * 0.7; c.fillRect(R() * w, y, r, r); } }
function fireAt(ctx, x, y, s, t, strength = 1) {
  const f = 0.9 + 0.07 * Math.sin(t * 8.3) + 0.05 * Math.sin(t * 13.1);
  const pc = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter';
  glow(ctx, x, y - 10 * s, 240 * s * f, '#ff8a3a', 0.32 * strength);
  glow(ctx, x, y - 8 * s, 90 * s * f, '#ffb050', 0.55 * strength);
  for (let i = 0; i < 5; i++) {
    const ph = t * 6 + i * 1.7, hh = (26 + Math.sin(ph) * 7 + (i === 2 ? 12 : 0)) * s, x0 = x + (i - 2) * 6 * s;
    ctx.fillStyle = i % 2 ? 'rgba(255,120,40,.8)' : 'rgba(255,196,90,.85)';
    ctx.beginPath(); ctx.moveTo(x0 - 7 * s, y); ctx.quadraticCurveTo(x0 - 7 * s, y - hh * 0.6, x0 + Math.sin(ph * 1.3) * 3 * s, y - hh); ctx.quadraticCurveTo(x0 + 7 * s, y - hh * 0.5, x0 + 7 * s, y); ctx.fill();
  }
  glow(ctx, x, y - 6 * s, 10 * s, '#fff2c0', 0.9, 1);
  for (let i = 0; i < 10; i++) { const k = (t * 0.45 + i / 10) % 1; glow(ctx, x + Math.sin(i * 5.3 + t * 0.8) * 26 * s * k, y - 20 * s - k * 220 * s, 3 * s, '#ffb050', (1 - k) * 0.9); }
  ctx.globalCompositeOperation = pc;
}
function motes(ctx, w, h, t, n, col, vy, a = 0.6, size = 1.4, y0 = 0, y1 = 1) {
  const pc = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const u = (i * 0.618034) % 1, v = (i * 0.414214 + 0.3) % 1, sp = 0.6 + ((i * 0.7548) % 1) * 0.8;
    const span = (y1 - y0) * h;
    const y = y0 * h + (((v * span - t * vy * sp) % span) + span) % span;
    const x = u * w + Math.sin(t * 0.6 + i) * 10;
    glow(ctx, x, y, size * 3 * sp, col, a * Math.sin(((y - y0 * h) / span) * Math.PI));
  }
  ctx.globalCompositeOperation = pc;
}
function auroraSoft(ctx, w, h, t, top = 0.06, bot = 0.5) {
  const pc = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter';
  for (const [col, off] of [['#7affc8', 0], ['#9ad8ff', 1.7]]) {
    const y0 = h * top + off * 18, y1 = h * bot;
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, rgba(col, 0)); g.addColorStop(0.35, rgba(col, 0.13)); g.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = g; ctx.beginPath();
    for (let i = 0; i <= 20; i++) { const x = w * i / 20, y = y0 + Math.sin(i * 0.55 + t * 0.2 + off) * 24 + Math.sin(i * 1.2 - t * 0.3) * 8; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    for (let i = 20; i >= 0; i--) ctx.lineTo(w * i / 20, y1 + Math.sin(i * 0.7 + t * 0.25 + off) * 16);
    ctx.closePath(); ctx.fill();
  }
  ctx.globalCompositeOperation = pc;
}
function twinkle(ctx, w, h, t, seed, n, yMax) {
  const R = rng(seed); const pc = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) { const x = R() * w, y = Math.pow(R(), 1.3) * h * yMax, ph = R() * 10, sp = 0.5 + R() * 2, s = 0.8 + R() * 1.6; const a = 0.3 + 0.7 * Math.max(0, Math.sin(t * sp + ph)); ctx.fillStyle = `rgba(255,255,255,${a})`; ctx.fillRect(x - s / 2, y - s / 2, s, s); }
  ctx.globalCompositeOperation = pc;
}

// The Hushed Lands at night by a small fire: grey, ash-still; the fire is the only colour
function hushNightBG(c, w, h, R) {
  grad(c, w, h, [[0, '#121216'], [0.55, '#24242a'], [0.8, '#34323a'], [1, '#141416']]);
  c.fillStyle = rad(c, w * 0.72, h * 0.18, 0, h * 0.4, [[0, 'rgba(200,200,210,.14)'], [1, 'rgba(200,200,210,0)']]); c.fillRect(0, 0, w, h);
  c.fillStyle = '#d4d4d8'; circle(c, w * 0.72, h * 0.18, Math.min(w, h) * 0.035); c.fill();
  const gy = h * 0.8;
  // ruined walls and bare trees on the horizon
  c.fillStyle = '#1c1c20';
  c.beginPath(); c.moveTo(0, gy); for (let x = 0; x <= w; x += 8) c.lineTo(x, gy - 30 - Math.sin(x * 0.01) * 12 - Math.sin(x * 0.033) * 6); c.lineTo(w, h); c.lineTo(0, h); c.fill();
  c.fillStyle = '#18181c';
  for (const [x, ww, hh] of [[0.08, 0.1, 0.16], [0.86, 0.12, 0.2]]) { c.beginPath(); c.moveTo(w * x, gy); c.lineTo(w * x, gy - h * hh); c.lineTo(w * (x + ww * 0.3), gy - h * hh * 1.2); c.lineTo(w * (x + ww * 0.5), gy - h * hh * 0.8); c.lineTo(w * (x + ww), gy - h * hh * 0.6); c.lineTo(w * (x + ww), gy); c.fill(); }
  c.strokeStyle = '#18181c'; c.lineCap = 'round';
  for (const x of [0.22, 0.93]) { c.lineWidth = 5; c.beginPath(); c.moveTo(w * x, gy); c.lineTo(w * x, gy - h * 0.3); c.stroke(); c.lineWidth = 2.5; for (let k = 0; k < 5; k++) { c.beginPath(); c.moveTo(w * x, gy - h * (0.12 + k * 0.035)); c.lineTo(w * x + (k % 2 ? 1 : -1) * w * 0.04, gy - h * (0.18 + k * 0.04)); c.stroke(); } }
  c.fillStyle = lin(c, 0, gy - 20, 0, h, [[0, '#26252a'], [1, '#0c0c0e']]); c.fillRect(0, gy, w, h - gy);
  // a warm pool where the firelight falls
  c.fillStyle = rad(c, w * 0.36, gy + 8, 0, w * 0.5, [[0, 'rgba(255,150,70,.22)'], [1, 'rgba(255,150,70,0)']]); c.fillRect(0, gy - h * 0.3, w, h);
}
const HUSH_L = { dark: '#0f0c10', warm: '#ffb066', wo: [-2.6, 1.3], cool: '#8a92aa', co: [1.4, -1.4] };
function hushFront(ctx, w, h, t) {
  const k = stageK(w, h);
  fireAt(ctx, w / 2 - 330 * k, h * anchorY(w, h) + 300 * k, k * 1.5, t);
  motes(ctx, w, h, t, 30, '#e8e6e2', 8, 0.35, 1.1, 0, 0.9);
}

// The Mouth under pale aurora: a dark gorge, standing stones, a lantern beside the pair
function mouthBG(c, w, h, R) {
  grad(c, w, h, [[0, '#02040a'], [0.5, '#0a1222'], [0.78, '#18203a'], [1, '#05060a']]);
  starsBG(c, w, h, R, Math.round(w * h / 500), h * 0.75);
  const gy = h * 0.8;
  // far wall of the gorge, then the drop, then the lip they sit on
  c.fillStyle = '#0c1220'; c.beginPath(); c.moveTo(0, gy - h * 0.1); for (let x = 0; x <= w; x += 6) c.lineTo(x, gy - h * 0.13 - Math.abs(Math.sin(x * 0.012)) * h * 0.08 - Math.sin(x * 0.04) * 6); c.lineTo(w, gy); c.lineTo(0, gy); c.fill();
  c.fillStyle = lin(c, 0, gy - h * 0.06, 0, gy, [[0, '#0a1020'], [1, '#000000']]); c.fillRect(0, gy - h * 0.06, w, h * 0.07);
  c.fillStyle = rgba('#6a8aa8', 0.2); c.fillRect(0, gy - h * 0.05, w, 6);
  c.fillStyle = '#07080e'; c.beginPath(); c.moveTo(0, gy); for (let x = 0; x <= w; x += 10) c.lineTo(x, gy - 4 + Math.sin(x * 0.05) * 3); c.lineTo(w, h); c.lineTo(0, h); c.fill();
  for (const [x, hh] of [[0.06, 0.2], [0.13, 0.12], [0.9, 0.22], [0.96, 0.14]]) { c.fillStyle = '#05060c'; c.beginPath(); c.moveTo(w * x - 14, gy + 2); c.lineTo(w * x - 10, gy - h * hh); c.lineTo(w * x + 4, gy - h * hh - 10); c.lineTo(w * x + 14, gy + 2); c.fill(); }
}
const MOUTH_L = { dark: '#06070c', cool: '#bfe8ff', co: [0, -3], warm: '#ffb878', wo: [2.4, 1.2] };
function mouthBack(ctx, w, h, t) { auroraSoft(ctx, w, h, t, 0.04, 0.48); twinkle(ctx, w, h, t, 91, 40, 0.7); }
function mouthFront(ctx, w, h, t) {
  const k = stageK(w, h), lx = w / 2 + 230 * k, ly = h * anchorY(w, h) + 240 * k;
  // a small lantern set down beside them
  ctx.fillStyle = '#05060a'; ctx.fillRect(lx - 9 * k, ly - 24 * k, 18 * k, 4 * k); ctx.fillRect(lx - 8 * k, ly, 16 * k, 4 * k);
  ctx.fillStyle = '#ffd890'; ctx.fillRect(lx - 7 * k, ly - 20 * k, 14 * k, 20 * k);
  const pc = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter';
  glow(ctx, lx, ly - 10 * k, 120 * k * (0.95 + 0.05 * Math.sin(t * 7)), '#ffb060', 0.45);
  ctx.globalCompositeOperation = pc;
  motes(ctx, w, h, t, 20, '#bfe8ff', -5, 0.4, 1, 0.1, 0.85);
}

// ---------------------------------------------------------------- the men, as silhouettes
const MEN = {
  orrin: { hair: 'orrin', collar: 'apron', s: 52, build: 1.0 },
  hal: { hair: 'hal', beard: 'full', collar: 'cloak', s: 60, build: 1.45 },
  jas: { hair: 'jas', collar: 'scarf', s: 50, build: 0.92, earring: 1 },
  ilyas: { hair: 'ilyas', beard: 'trim', collar: 'mandarin', s: 52, build: 0.95, glasses: 1 },
  lucan: { hair: 'lucan', collar: 'high', s: 53, build: 1.02, pale: 1 },
};
// a man in profile: head at (x, y) facing f, torso hanging below the neck
function manP(c, who, x, y, f, tilt, o = {}) {
  const M = MEN[who], s = o.s || M.s;
  const nx = x - 0.12 * s * f, ny = y + 1.75 * s;
  if (M.collar === 'cloak') collar(c, nx, ny, s, f, 'cloak');
  torsoP(c, nx, ny, s, f, M.build, o.depth || 9);
  head(c, x, y, s, f, tilt, { hair: o.hair || M.hair, beard: M.beard, open: o.open });
  if (M.collar && M.collar !== 'cloak' && !o.noCollar) collar(c, nx, ny, s, f, M.collar);
}
// glints and fine lines drawn after the silhouette
function detailsP(c, who, x, y, f, tilt, o = {}, L) {
  const M = MEN[who], s = o.s || M.s;
  c.save(); c.translate(x, y); c.rotate(tilt * f); c.scale(s * f, s);
  if (M.pale) { c.fillStyle = 'rgba(120,104,74,.42)'; shape(c, HAIR_P[o.hair] || HAIR_P.lucan); c.fill(); c.strokeStyle = rgba('#fff2c8', 0.75); c.lineWidth = 0.05; c.beginPath(); c.moveTo(-0.6, -1.15); c.quadraticCurveTo(0.1, -1.55, 0.8, -1.26); c.stroke(); }
  if (M.earring && !o.noEar) { c.strokeStyle = '#f0c050'; c.lineWidth = 0.05; c.beginPath(); c.arc(-0.25, 0.5, 0.09, 0, TAU); c.stroke(); glowLocal(c, -0.25, 0.58, 0.18, '#ffd070'); }
  if (M.glasses && !o.noGlasses) {
    const gx = o.glassesUp ? 0.3 : 0.62, gy = o.glassesUp ? -1.08 : -0.15;
    c.strokeStyle = rgba(L && L.warm || '#ffd7a0', 0.9); c.lineWidth = 0.045; c.beginPath(); c.ellipse(gx, gy, 0.16, 0.13, 0, 0, TAU); c.stroke();
    c.beginPath(); c.moveTo(gx - 0.16, gy); c.lineTo(gx - 0.75, gy + (o.glassesUp ? 0.25 : 0.05)); c.stroke();
    glowLocal(c, gx + 0.05, gy - 0.05, 0.15, '#fff0d0');
  }
  if (o.closed) { c.strokeStyle = rgba(L && L.warm || '#ffb066', 0.5); c.lineWidth = 0.035; c.beginPath(); c.moveTo(0.52, -0.12); c.quadraticCurveTo(0.62, -0.06, 0.72, -0.12); c.stroke(); }
  c.restore();
}
function glowLocal(c, x, y, r, col) { const pc = c.globalCompositeOperation; c.globalCompositeOperation = 'lighter'; glow(c, x, y, r, col, 0.9); c.globalCompositeOperation = pc; }

// ---------------------------------------------------------------- compositions
const DEF = {};
// KISSES — ch4 night in the Hushed Lands, by a small fire (fire to the lower left)
function kissScene(build) { return { zoom: 1.85, zc: [505, 340], bg: hushNightBG, front: hushFront, fig: c => build(c, HUSH_L) }; }

// each man is lit on his own, back to front, so the nearer one's rim edges the farther one;
// the farther man is a shade lighter so overlapping shapes stay legible
const BACKL = L => Object.assign({}, L, { dark: '#1c171c' });
const BK = L => Object.assign({}, L, { dark: L === MOUTH_L || L.night ? '#12111a' : '#1c171c' });
DEF.kiss_hal = kissScene((c, L) => {
  // Hal kneels so their heads are level; Orrin's hand is in his beard
  lit(c, BK(L), c => { manP(c, 'hal', 566, 300, -1, -0.06); limbS(c, 604, 440, 552, 492, 22, 17); handS(c, 540, 496, 2.7, 2.1); });
  lit(c, L, c => {
    manP(c, 'orrin', 452, 302, 1, -0.2);
    limbS(c, 470, 420, 516, 470, 15, 12); limbS(c, 516, 470, 552, 392, 12, 10);
    handS(c, 552, 388, -1.25, 1.6, 1);
  });
  detailsP(c, 'orrin', 452, 302, 1, -0.2, { closed: 1 }, L);
});
DEF.kiss_jas = kissScene((c, L) => {
  // Jas pulls Orrin in by the collar and grins into the kiss
  lit(c, BK(L), c => { manP(c, 'orrin', 556, 296, -1, 0.14); limbS(c, 590, 420, 556, 470, 14, 12); handS(c, 548, 474, 2.9, 1.5); });
  lit(c, L, c => {
    manP(c, 'jas', 452, 318, 1, -0.08, { open: 1 });
    limbS(c, 470, 430, 500, 488, 13, 11); limbS(c, 500, 488, 548, 432, 11, 9);
    handS(c, 546, 434, -0.6, 1.5);
  });
  detailsP(c, 'jas', 452, 318, 1, -0.08, {}, L);
  detailsP(c, 'orrin', 556, 296, -1, 0.14, { closed: 1 }, L);
});
DEF.kiss_ilyas = kissScene((c, L) => {
  // spectacles pushed up into his hair; Orrin holds his face
  lit(c, BK(L), c => manP(c, 'ilyas', 556, 300, -1, 0.04));
  lit(c, L, c => {
    manP(c, 'orrin', 450, 306, 1, -0.06);
    limbS(c, 468, 424, 520, 462, 14, 12); limbS(c, 520, 462, 560, 368, 12, 10);
    handS(c, 558, 364, -1.35, 1.5, 1);
  });
  lit(c, BK(L), c => { limbS(c, 572, 430, 528, 476, 13, 11); handS(c, 520, 470, -2.6, 1.4); });
  detailsP(c, 'ilyas', 556, 300, -1, 0.04, { glassesUp: 1, closed: 1 }, L);
  detailsP(c, 'orrin', 450, 306, 1, -0.06, { closed: 1 }, L);
});
DEF.kiss_lucan = kissScene((c, L) => {
  // the proud posture finally bent: forehead to forehead, a moment before
  lit(c, BK(L), c => manP(c, 'lucan', 556, 306, -1, 0.38));
  lit(c, L, c => { manP(c, 'orrin', 446, 312, 1, 0.34); limbS(c, 470, 424, 506, 478, 14, 12); limbS(c, 506, 478, 546, 470, 12, 10); handS(c, 548, 468, -0.25, 1.5); });
  detailsP(c, 'lucan', 556, 306, -1, 0.38, { closed: 1 }, L);
  detailsP(c, 'orrin', 446, 312, 1, 0.34, { closed: 1 }, L);
});

// EVES — the night before the Last Bell: seated together at the lip of the Mouth under one cloak
function blanket(c, x0, x1, top0, top1, y) {
  shape(c, [T(x0 - 30, y + 10, 1), T(x0 - 22, top0 + 50), T(x0, top0), T((x0 + x1) / 2, Math.min(top0, top1) + 22), T(x1, top1), T(x1 + 24, top1 + 50), T(x1 + 32, y + 10, 1)]); c.fill();
}
function evePair(left, right, leanLeft, opts = {}) {
  // leanLeft: the left man rests his head on the right man's shoulder (else the reverse)
  return {
    zoom: 1.9, zc: [505, 380], bg: mouthBG, back: mouthBack, front: mouthFront,
    fig: c => {
      const ML = MEN[left], MR = MEN[right];
      const sL = ML.s, sR = MR.s;
      const hL = leanLeft ? [462, 360, 0.46] : [440, 318, 0];
      const hR = leanLeft ? [572, 312, 0.04] : [548, 356, -0.46];
      lit(c, MOUTH_L, c => {
        headBack(c, hL[0], hL[1], sL, hL[2], ML.hair);
        headBack(c, hR[0], hR[1], sR, hR[2], MR.hair);
        // one cloak around both pairs of shoulders
        blanket(c, 400 - (ML.build - 1) * 30, 610 + (MR.build - 1) * 40, hL[1] + sL * 1.7, hR[1] + sR * 1.7, 900);
        // joined hands resting where the cloak parts

      });
      // a pale rim on fair hair, a glint of earring or spectacles
      for (const [who, hh] of [[left, hL], [right, hR]]) {
        const M = MEN[who];
        if (M.pale) { c.save(); c.translate(hh[0], hh[1]); c.rotate(hh[2]); c.scale(M.s, M.s); c.strokeStyle = 'rgba(255,240,200,.65)'; c.lineWidth = 0.06; c.beginPath(); c.moveTo(-0.86, -0.2); c.quadraticCurveTo(-0.8, -1.3, 0, -1.48); c.quadraticCurveTo(0.7, -1.32, 0.9, -0.62); c.stroke(); c.restore(); }
        if (M.earring) glowLocal(c, hh[0] - 0.9 * M.s * Math.cos(hh[2]), hh[1] + 0.4 * M.s, 5, '#ffd070');
        if (M.glasses) { c.strokeStyle = 'rgba(255,220,170,.7)'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(hh[0] + 0.9 * M.s, hh[1] - 0.05 * M.s); c.lineTo(hh[0] + 1.02 * M.s, hh[1] + 0.02 * M.s); c.stroke(); }
      }
      if (opts.after) opts.after(c);
    }
  };
}
DEF.eve_hal = evePair('orrin', 'hal', true);
DEF.eve_jas = evePair('jas', 'orrin', true);
DEF.eve_ilyas = evePair('orrin', 'ilyas', true);
DEF.eve_lucan = evePair('lucan', 'orrin', true);

// VIGIL — the Companions route: five men round a fire, shoulders touching; Jas writes in his ledger
DEF.vigil = {
  zoom: 1.7, zc: [500, 390],
  bg(c, w, h, R) {
    grad(c, w, h, [[0, '#05071a'], [0.6, '#121a3e'], [0.85, '#24203a'], [1, '#08080e']]);
    starsBG(c, w, h, R, Math.round(w * h / 600), h * 0.6);
    const gy = h * 0.8;
    c.fillStyle = '#0a0c1c'; for (let i = 0; i < 16; i++) { const x = R() * w, hh = h * (0.12 + R() * 0.16); c.beginPath(); c.moveTo(x, gy - hh); c.lineTo(x + hh * 0.3, gy); c.lineTo(x - hh * 0.3, gy); c.fill(); }
    c.fillStyle = lin(c, 0, gy - 10, 0, h, [[0, '#1a1622'], [1, '#08070a']]); c.fillRect(0, gy - 4, w, h);
  },
  fig(c) {
    const L = { dark: '#100a0c', warm: '#ffb066', wo: [0, 3.2], cool: '#7a88b8', co: [0, -2] };
    const seats = [['lucan', 318, 372, 44, -0.16, 0], ['ilyas', 404, 350, 46, 0.1, 0], ['hal', 500, 322, 56, 0.04, 1], ['orrin', 594, 344, 47, -0.14, 0], ['jas', 682, 368, 44, 0.16, 0]];
    lit(c, L, c => {
      // shoulders touching: one continuous band of backs and arms
      shape(c, [T(236, 900, 1), T(252, 470), T(300, 436), T(360, 432), T(404, 418), T(450, 420), T(500, 392), T(552, 418), T(594, 414), T(640, 430), T(682, 436), T(740, 452), T(766, 900, 1)]); c.fill();
      for (const [who, x, y, s, tilt, beard] of seats) headFront(c, x, y, s, tilt, MEN[who].hair, beard || MEN[who].beard === 'trim');
    });
    // the ledger open on Jas's knees, lit by the fire; his pen
    c.fillStyle = '#e8d8b8'; shape(c, [T(640, 478, 1), T(680, 470, 1), T(720, 478, 1), T(716, 506, 1), T(680, 500, 1), T(644, 506, 1)]); c.fill();
    c.strokeStyle = 'rgba(80,60,40,.6)'; c.lineWidth = 1; for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(650, 482 + k * 5); c.lineTo(674, 478 + k * 5); c.moveTo(686, 478 + k * 5); c.lineTo(710, 482 + k * 5); c.stroke(); }
    c.strokeStyle = '#100a0c'; c.lineWidth = 3; c.beginPath(); c.moveTo(696, 490); c.lineTo(722, 454); c.stroke(); limbS(c, 730, 470, 700, 492, 8, 6);
    // Ilyas's spectacles and Jas's earring catch the firelight
    c.strokeStyle = 'rgba(255,200,140,.8)'; c.lineWidth = 1.5; for (const dx of [-11, 11]) { c.beginPath(); ellS(c, 404 + dx, 352, 8, 6, 0, 0, TAU); c.stroke(); }
    glowLocal(c, 682 - 40, 372, 6, '#ffd070');
  },
  front(ctx, w, h, t) { const k = stageK(w, h); fireAt(ctx, w / 2, h * anchorY(w, h) + 300 * k, k * 1.8, t, 1.2); },
};

// BELL OPEN — the immense Last Bell rung open: radiant rings; a hand closing over his on the rope
DEF.bell_open = {
  bg(c, w, h) {
    grad(c, w, h, [[0, '#04040a'], [0.6, '#0c0c1c'], [1, '#020204']]);
    c.save(); toStage(c, w, h);
    // light from inside the bell
    c.fillStyle = rad(c, 500, 260, 0, 700, [[0, 'rgba(255,240,200,.5)'], [0.3, 'rgba(200,210,255,.18)'], [1, 'rgba(120,140,255,0)']]); c.fillRect(-400, -400, 1800, 1500);
    for (let i = 0; i < 18; i++) { const a = -Math.PI / 2 + (i - 9) * 0.16; c.fillStyle = 'rgba(255,240,210,.05)'; c.beginPath(); c.moveTo(500, 200); c.lineTo(500 + Math.cos(a - 0.04) * 1400, 200 + Math.sin(a - 0.04) * -1400 * -1); c.lineTo(500 + Math.cos(a + 0.04) * 1400, 200 - Math.sin(a + 0.04) * -1400); c.fill(); }
    // the bell
    const bs = 400, by = -40;
    c.fillStyle = lin(c, 300, 0, 700, 0, [[0, '#1a1622'], [0.35, '#6a5a4a'], [0.5, '#a88a5a'], [0.7, '#3a3028'], [1, '#0c0a10']]);
    c.beginPath(); c.moveTo(500 - bs * 0.12, by); c.bezierCurveTo(500 - bs * 0.42, by + bs * 0.05, 500 - bs * 0.36, by + bs * 0.6, 500 - bs * 0.55, by + bs * 0.92); c.quadraticCurveTo(500, by + bs * 1.04, 500 + bs * 0.55, by + bs * 0.92); c.bezierCurveTo(500 + bs * 0.36, by + bs * 0.6, 500 + bs * 0.42, by + bs * 0.05, 500 + bs * 0.12, by); c.closePath(); c.fill();
    c.fillStyle = rad(c, 500, by + bs * 0.95, 0, bs * 0.6, [[0, 'rgba(255,248,220,.95)'], [1, 'rgba(255,230,180,0)']]); c.beginPath(); c.ellipse(500, by + bs * 0.93, bs * 0.55, bs * 0.08, 0, 0, TAU); c.fill();
    c.restore();
  },
  back(ctx, w, h, t) {
    const k = stageK(w, h), cx = w / 2, cy = h * anchorY(w, h) + (330 - 360) * k;
    const pc = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 6; i++) {
      const u = ((t * 0.18 + i / 6) % 1), r = (40 + u * 900) * k;
      ctx.strokeStyle = `rgba(255,236,190,${0.55 * (1 - u)})`; ctx.lineWidth = (10 * (1 - u) + 1.5) * k;
      ctx.beginPath(); ellS(ctx, cx, cy, r, r * 0.42, 0, 0, TAU); ctx.stroke();
    }
    ctx.globalCompositeOperation = pc;
  },
  fig(c) {
    const L = { dark: '#0a0810', warm: '#fff0c8', wo: [0, -3], cool: null };
    // the rope from the bell down to his hands
    c.strokeStyle = '#0a0810'; c.lineWidth = 7; c.beginPath(); c.moveTo(500, 330); c.quadraticCurveTo(504, 420, 498, 520); c.stroke();
    c.strokeStyle = 'rgba(255,236,190,.6)'; c.lineWidth = 2; c.beginPath(); c.moveTo(497, 330); c.quadraticCurveTo(500, 420, 495, 520); c.stroke();
    lit(c, L, c => {
      // Orrin, small beneath the bell, both hands on the rope
      headBack(c, 486, 470, 30, 0.05, 'orrin');
      shape(c, [T(456, 520), T(512, 516), T(526, 600, 1), T(446, 600, 1)]); c.fill();
      limbS(c, 466, 524, 492, 488, 9, 7); limbS(c, 510, 522, 500, 474, 9, 7);
      handS(c, 494, 484, -1.4, 0.9); handS(c, 500, 470, -1.6, 0.9);
      // another's hand closing over his, from the right
      limbS(c, 640, 560, 560, 500, 13, 10); limbS(c, 560, 500, 512, 476, 10, 8);
      handS(c, 512, 474, -2.7, 1.1, 1);
    });
  },
  front(ctx, w, h, t) { motes(ctx, w, h, t, 120, '#fff0c8', 26, 0.7, 1.2, 0, 1); motes(ctx, w, h, t * 0.7 + 3, 60, '#bfd4ff', 18, 0.6, 1.0, 0, 1); },
};

// CHAIR — the first image: an empty chair by a window in a dim room, dust in a shaft of light
DEF.chair = {
  bg(c, w, h) {
    grad(c, w, h, [[0, '#14100e'], [0.7, '#2a201a'], [0.72, '#1a1410'], [1, '#0c0a08']]);
    c.save(); toStage(c, w, h); c.translate(520, 380); c.scale(1.35, 1.35); c.translate(-520, -380);
    // window, upper right
    const wx = 640, wy = 70, ww = 170, wh = 230;
    c.fillStyle = lin(c, 0, wy, 0, wy + wh, [[0, '#c8d8e8'], [1, '#f2e2c4']]); c.fillRect(wx, wy, ww, wh);
    c.strokeStyle = '#1a1410'; c.lineWidth = 10; c.strokeRect(wx, wy, ww, wh); c.lineWidth = 6; c.beginPath(); c.moveTo(wx + ww / 2, wy); c.lineTo(wx + ww / 2, wy + wh); c.moveTo(wx, wy + wh * 0.5); c.lineTo(wx + ww, wy + wh * 0.5); c.stroke();
    c.fillStyle = '#1a1410'; c.fillRect(wx - 16, wy + wh, ww + 32, 12);
    // the shaft of light falling across the floor
    c.fillStyle = lin(c, wx, wy, 380, 620, [[0, 'rgba(255,236,200,.32)'], [1, 'rgba(255,236,200,0)']]);
    c.beginPath(); c.moveTo(wx, wy + 10); c.lineTo(wx + ww, wy + 10); c.lineTo(560, 640); c.lineTo(300, 640); c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,230,190,.18)'; c.beginPath(); c.moveTo(310, 612); c.lineTo(540, 612); c.lineTo(600, 680); c.lineTo(260, 680); c.fill();
    // the chair: plain, wooden, turned a little toward the window; nobody in it
    c.fillStyle = '#0e0a08';
    c.fillRect(390, 520, 120, 12); c.fillRect(396, 532, 9, 108); c.fillRect(496, 532, 9, 108); c.fillRect(420, 532, 7, 96); c.fillRect(476, 532, 7, 96);
    c.fillRect(396, 380, 10, 145); c.fillRect(494, 380, 10, 145); c.fillRect(392, 374, 116, 12);
    for (let k = 0; k < 3; k++) c.fillRect(404, 410 + k * 30, 92, 7);
    c.strokeStyle = 'rgba(255,230,190,.5)'; c.lineWidth = 2; c.beginPath(); c.moveTo(504, 380); c.lineTo(504, 525); c.lineTo(510, 520); c.moveTo(392, 374); c.lineTo(508, 374); c.stroke();
    c.restore();
  },
  fig() {},
  front(ctx, w, h, t) {
    const k = stageK(w, h);
    // dust turning in the light
    ctx.save(); toStage(ctx, w, h); ctx.translate(520, 380); ctx.scale(1.35, 1.35); ctx.translate(-520, -380);
    const pc = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 46; i++) {
      const u = (i * 0.618034) % 1, v = (i * 0.414214 + 0.2) % 1;
      const y = 90 + ((v * 520 + t * (4 + (i % 5))) % 520), x = 640 + u * 170 - (y - 80) * 0.55 + Math.sin(t * 0.5 + i) * 8;
      glow(ctx, x, y, 2.4 + (i % 3), '#fff0d0', 0.6 * (0.5 + 0.5 * Math.sin(t * 0.9 + i)));
    }
    ctx.globalCompositeOperation = pc;
    ctx.restore(); void k;
  },
};

// ================================================================ round 6: distinct eves, vigil, bell, epilogues
function pivot(c, x, y, a, fn) { c.save(); c.translate(x, y); c.rotate(a); c.translate(-x, -y); fn(); c.restore(); }
function legSeated(c, hx, hy, kx, ky, fx, fy, s) { limbS(c, hx, hy, kx, ky, 0.42 * s, 0.34 * s); limbS(c, kx, ky, fx, fy, 0.34 * s, 0.26 * s); shape(c, [T(fx - 0.2 * s, fy - 0.2 * s), T(fx + 0.55 * s, fy - 0.05 * s), T(fx + 0.6 * s, fy + 0.15 * s, 1), T(fx - 0.25 * s, fy + 0.15 * s, 1)]); c.fill(); }
function lamp(ctx, x, y, s, t) {
  ctx.fillStyle = '#05060a'; ctx.fillRect(x - 9 * s, y - 24 * s, 18 * s, 4 * s); ctx.fillRect(x - 8 * s, y, 16 * s, 4 * s);
  ctx.fillStyle = '#ffd890'; ctx.fillRect(x - 7 * s, y - 20 * s, 14 * s, 20 * s);
  const pc = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter';
  glow(ctx, x, y - 10 * s, 130 * s * (0.95 + 0.05 * Math.sin(t * 7)), '#ffb060', 0.5);
  ctx.globalCompositeOperation = pc;
}
const stageXY = (w, h, x, y) => { const k = stageK(w, h); return [w / 2 + (x - 500) * k, h * anchorY(w, h) + (y - 360) * k, k]; };
// a point given in the figure's (pre-zoom) coordinates, mapped to the screen
const figXY = (w, h, D, x, y) => { const Z = D.zoom || 1, zc = D.zc || [500, 330]; const r = stageXY(w, h, zc[0] + (x - zc[0]) * Z, zc[1] + (y - zc[1]) * Z); r[2] *= Z; return r; };
function mouthScene(fig, extra, zoom = 1.5, zc = [500, 380]) {
  const D = { zoom, zc, bg: mouthBG, back: mouthBack, fig };
  D.front = (ctx, w, h, t) => { if (extra) extra(ctx, w, h, t, D); motes(ctx, w, h, t, 20, '#bfe8ff', -5, 0.4, 1, 0.1, 0.85); };
  return D;
}

// EVE / Hal — seated behind Orrin, wrapping his cloak round them both; his chin on Orrin's head; the hammer laid aside
DEF.eve_hal = mouthScene(c => {
  const L = MOUTH_L;
  // the war-hammer laid in the foreground
  lit(c, L, c => { limbS(c, 170, 548, 420, 506, 6, 6); c.save(); c.translate(160, 552); c.rotate(-0.17); c.fillRect(-28, -18, 56, 34); c.restore(); });
  lit(c, BK(L), c => {
    manP(c, 'hal', 452, 196, 1, 0.34, { s: 78 });
    // the cloak, opened like a wing round them both
    shape(c, [T(318, 330), T(352, 262), T(420, 262), T(470, 320), T(560, 370), T(650, 392), T(720, 446), T(760, 540, 1), T(780, 760, 1), T(270, 760, 1), T(262, 520)]); c.fill();
  });
  lit(c, L, c => {
    pivot(c, 560, 420, -0.2, () => manP(c, 'orrin', 566, 306, 1, -0.12, { s: 64 }));
    // the cloak's edge drawn across his chest, Hal's hand holding it closed
    shape(c, [T(470, 400), T(560, 418), T(650, 428), T(712, 452), T(752, 476), T(778, 540), T(790, 760, 1), T(470, 760, 1)]); c.fill();
    handS(c, 600, 424, -0.3, 2.2);
  });
  detailsP(c, 'orrin', 566, 306, 1, -0.32, { closed: 1 }, L);
}, (ctx, w, h, t, D) => { const [x, y, k] = figXY(w, h, D, 280, 520); lamp(ctx, x, y, k, t); }, 1.45, [520, 360]);

// EVE / Jas — lying side by side on a blanket, heads together; his arm thrown over, one knee up; ledger and lamp beside
DEF.eve_jas = mouthScene(c => {
  const L = MOUTH_L;
  c.fillStyle = '#1a1420'; shape(c, [T(150, 470, 1), T(770, 462, 1), T(800, 506, 1), T(130, 512, 1)]); c.fill();
  c.strokeStyle = 'rgba(255,184,120,.4)'; c.lineWidth = 2; c.beginPath(); c.moveTo(150, 470); c.lineTo(770, 462); c.stroke();
  // Jas, on his side behind, knee raised
  lit(c, BK(L), c => {
    shape(c, [T(250, 470), T(300, 418), T(420, 404), T(560, 398), T(612, 410), T(616, 462), T(260, 474)]); c.fill();
    legSeated(c, 330, 430, 280, 330, 210, 450, 46);
    head(c, 650, 392, 52, -1, -0.95, { hair: 'jas' });
  });
  // Orrin, on his back, face to the aurora
  lit(c, L, c => {
    shape(c, [T(200, 476), T(240, 444), T(420, 432), T(540, 426), T(596, 434), T(600, 476), T(210, 482)]); c.fill();
    head(c, 610, 440, 54, 1, -1.5708, { hair: 'orrin' });
  });
  // Jas's arm thrown over Orrin's chest
  lit(c, BK(L), c => { limbS(c, 580, 412, 520, 424, 16, 14); limbS(c, 520, 424, 452, 436, 14, 12); handS(c, 446, 440, 2.9, 1.5); });
  glowLocal(c, 650 + 0.25 * 52 * Math.cos(-0.95), 392 + 0.55 * 52, 6, '#ffd070');
  // the ledger open on the blanket
  c.fillStyle = '#e6d6b4'; shape(c, [T(690, 470, 1), T(724, 462, 1), T(760, 470, 1), T(758, 490, 1), T(724, 484, 1), T(692, 490, 1)]); c.fill();
}, (ctx, w, h, t, D) => { const [x, y, k] = figXY(w, h, D, 800, 468); lamp(ctx, x, y, k * 0.8, t); }, 1.7, [615, 440]);

// EVE / Ilyas — seated facing, foreheads together; spectacles folded in his hand; a book face-down; Orrin's hand at his nape
DEF.eve_ilyas = mouthScene(c => {
  const L = MOUTH_L;
  lit(c, L, c => {
    pivot(c, 440, 420, 0.12, () => manP(c, 'orrin', 440, 286, 1, 0.44, { s: 66 }));
    // Orrin's arm reaches round to the back of Ilyas's neck (mostly hidden behind him)
    limbS(c, 470, 410, 560, 360, 15, 12); limbS(c, 560, 360, 636, 336, 12, 10);
    legSeated(c, 400, 540, 470, 500, 540, 560, 56);
  });
  lit(c, BK(L), c => {
    pivot(c, 578, 420, -0.12, () => manP(c, 'ilyas', 576, 286, -1, 0.42, { s: 66 }));
    legSeated(c, 620, 540, 560, 504, 480, 562, 56);
  });
  lit(c, L, c => { handS(c, 640, 332, -0.4, 1.5); });
  // his hand between them, the folded spectacles catching the lantern
  lit(c, BK(L), c => { limbS(c, 590, 430, 546, 462, 13, 11); handS(c, 540, 462, 3.0, 1.4); });
  c.strokeStyle = 'rgba(255,220,170,.9)'; c.lineWidth = 1.6; for (const dx of [0, 13]) { c.beginPath(); ellS(c, 514 + dx, 456, 6, 5, 0, 0, TAU); c.stroke(); }
  glowLocal(c, 516, 452, 6, '#fff0d0');
  detailsP(c, 'ilyas', 576, 286, -1, 0.42, { closed: 1, s: 66 }, L);
  detailsP(c, 'orrin', 440, 286, 1, 0.44, { closed: 1, s: 66 }, L);
  // the book left face-down on the stone
  lit(c, L, c => { shape(c, [T(660, 560, 1), T(700, 532, 1), T(740, 560, 1)]); c.fill(); });
}, (ctx, w, h, t, D) => { const [x, y, k] = figXY(w, h, D, 300, 556); lamp(ctx, x, y, k, t); }, 1.5, [510, 380]);

// EVE / Lucan — standing; Lucan behind, arms round Orrin's waist, head bowed to his shoulder; his bow leans on a rock
DEF.eve_lucan = mouthScene(c => {
  const L = MOUTH_L;
  // the bow leaning on a rock
  lit(c, L, c => { ellipse(c, 760, 556, 56, 30); c.fill(); });
  c.strokeStyle = '#06070c'; c.lineWidth = 6; c.beginPath(); c.moveTo(738, 540); c.quadraticCurveTo(790, 430, 760, 300); c.stroke();
  c.strokeStyle = 'rgba(191,232,255,.5)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(735, 538); c.quadraticCurveTo(786, 430, 757, 300); c.stroke();
  c.strokeStyle = 'rgba(230,230,240,.5)'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(738, 540); c.lineTo(760, 300); c.stroke();
  lit(c, BK(L), c => pivot(c, 440, 460, 0.12, () => manP(c, 'lucan', 470, 300, 1, 0.78, { s: 64 })));
  lit(c, L, c => manP(c, 'orrin', 580, 230, 1, -0.08, { s: 62 }));
  // Lucan's arms round Orrin's waist
  lit(c, BK(L), c => { limbS(c, 480, 440, 570, 470, 16, 13); limbS(c, 570, 470, 650, 458, 13, 11); handS(c, 654, 456, -0.2, 1.5); handS(c, 640, 470, -0.1, 1.4); });
  detailsP(c, 'lucan', 470 + 0.0, 300, 1, 0.78, { closed: 1, s: 64 }, L);
}, null, 1.45, [540, 370]);

// VIGIL — five men round a fire, each himself: Lucan poking the fire, Hal huge and bearded, Orrin with the
// ledger, Ilyas in profile with his tail and spectacles, Jas lying back on an elbow
DEF.vigil.zoom = 1.35; DEF.vigil.zc = [505, 410];
DEF.vigil.fig = c => {
  const L = { dark: '#100a0c', warm: '#ffb066', wo: [0, 3], cool: '#6a78a8', co: [0, -2] };
  const Ll = Object.assign({}, L, { wo: [2.6, 2] }), Lr = Object.assign({}, L, { wo: [-2.6, 2] });
  // Jas, far right, lying back on an elbow, head tipped back
  lit(c, Lr, c => {
    shape(c, [T(700, 480), T(712, 420), T(770, 398), T(840, 430), T(880, 520, 1), T(680, 520, 1)]); c.fill();
    limbS(c, 790, 420, 836, 470, 14, 12); legSeated(c, 760, 500, 700, 450, 640, 512, 40);
    head(c, 770, 352, 46, -1, -0.45, { hair: 'jas' });
  });
  glowLocal(c, 770 + 0.25 * 46, 352 + 0.6 * 46, 5, '#ffd070');
  // Lucan, far left, in profile, poking the fire with a stick
  lit(c, Ll, c => {
    manP(c, 'lucan', 238, 326, 1, 0.16, { s: 48 });
    limbS(c, 262, 420, 308, 466, 13, 11); handS(c, 312, 468, 0.5, 1.2);
    legSeated(c, 220, 520, 300, 470, 350, 522, 44);
  });
  c.strokeStyle = '#100a0c'; c.lineWidth = 4; c.beginPath(); c.moveTo(306, 462); c.lineTo(462, 520); c.stroke();
  c.strokeStyle = 'rgba(255,176,102,.7)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(306, 466); c.lineTo(462, 523); c.stroke();
  glowLocal(c, 460, 520, 6, '#ffb050');
  detailsP(c, 'lucan', 238, 326, 1, 0.16, { s: 48 }, Ll);
  // Hal, Orrin and Ilyas shoulder to shoulder
  lit(c, L, c => {
    shape(c, [T(310, 640, 1), T(318, 414), T(360, 370), T(420, 366), T(470, 392), T(530, 394), T(580, 386), T(640, 400), T(668, 450), T(676, 640, 1)]); c.fill();
    headFront(c, 392, 290, 60, -0.04, 'hal', 1);
    headFront(c, 506, 334, 50, 0.0, 'orrin', 0);
    head(c, 616, 316, 50, -1, 0.16, { hair: 'ilyas', beard: 'trim' });
  });
  detailsP(c, 'ilyas', 616, 316, -1, 0.16, { s: 50 }, L);
  // the ledger open on Orrin's knees, his pen moving
  c.fillStyle = '#ead9b6'; shape(c, [T(458, 430, 1), T(504, 420, 1), T(550, 430, 1), T(546, 462, 1), T(504, 454, 1), T(462, 462, 1)]); c.fill();
  c.strokeStyle = 'rgba(80,60,40,.6)'; c.lineWidth = 1; for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(468, 434 + k * 6); c.lineTo(498, 429 + k * 6); c.moveTo(510, 429 + k * 6); c.lineTo(540, 434 + k * 6); c.stroke(); }
  lit(c, L, c => { limbS(c, 560, 420, 530, 440, 10, 8); handS(c, 526, 440, 2.6, 1.0); });
  c.strokeStyle = '#100a0c'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(520, 446); c.lineTo(536, 420); c.stroke();
};
DEF.vigil.front = (ctx, w, h, t) => { const [x, y, k] = stageXY(w, h, 500, 410 + (548 - 410) * 1.35); fireAt(ctx, x, y, k * 2, t, 1.2); };

// BELL OPEN — larger figure; another's hand closing over his on the rope; names rising as motes
DEF.bell_open.fig = c => {
  const L = { dark: '#0a0810', warm: '#fff0c8', wo: [0, -3], cool: '#c8b0ff', co: [-2.5, 0] };
  c.strokeStyle = '#0a0810'; c.lineWidth = 9; c.beginPath(); c.moveTo(500, 330); c.quadraticCurveTo(506, 400, 498, 560); c.stroke();
  c.strokeStyle = 'rgba(255,236,190,.65)'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(496, 330); c.quadraticCurveTo(502, 400, 494, 560); c.stroke();
  // Orrin from behind, both hands high on the rope
  lit(c, L, c => {
    headBack(c, 486, 452, 40, 0.06, 'orrin');
    shape(c, [T(436, 520), T(470, 506), T(512, 508), T(544, 524), T(560, 700, 1), T(420, 700, 1)]); c.fill();
    limbS(c, 450, 522, 486, 444, 13, 10); limbS(c, 530, 524, 510, 430, 13, 10);
    handS(c, 490, 440, -1.5, 1.25); handS(c, 504, 420, -1.62, 1.25);
  });
  // the other's hand closes over his, from the right, warm with the bell's light
  const L2 = { dark: '#18121c', warm: '#ffe6a8', wo: [0, -3.5], cool: '#ffd890', co: [2.5, 1] };
  lit(c, L2, c => { limbS(c, 720, 640, 610, 500, 20, 15); limbS(c, 610, 500, 530, 436, 15, 11); handS(c, 528, 432, -2.55, 1.6, 0.6); });
};
DEF.bell_open.front = (ctx, w, h, t) => {
  motes(ctx, w, h, t, 200, '#fff0c8', 26, 0.7, 1.15, 0, 1);
  motes(ctx, w, h, t * 0.7 + 3, 90, '#bfd4ff', 18, 0.6, 1.0, 0, 1);
  motes(ctx, w, h, t * 1.3 + 7, 60, '#ffd0e0', 34, 0.5, 0.9, 0, 1);
};

// ---------------------------------------------------------------- epilogues: warm daylit scenes
const DAY_L = { dark: '#2a1c1a', warm: '#ffe2b0', wo: [-2.6, -1.6], cool: null };
function windowLight(c, x, y, w, h, sky) {
  c.fillStyle = sky; c.fillRect(x, y, w, h);
  c.strokeStyle = '#3a2618'; c.lineWidth = 8; c.strokeRect(x, y, w, h); c.lineWidth = 4; c.beginPath(); c.moveTo(x + w / 2, y); c.lineTo(x + w / 2, y + h); c.moveTo(x, y + h / 2); c.lineTo(x + w, y + h / 2); c.stroke();
}
function shaft(c, x, y, w, len, dx, a) { c.fillStyle = lin(c, x, y, x + dx, y + len, [[0, `rgba(255,236,196,${a})`], [1, 'rgba(255,236,196,0)']]); c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y); c.lineTo(x + w + dx, y + len); c.lineTo(x + dx, y + len); c.fill(); }
function skinHand(c, x, y, ang, s, col, scars) {
  c.save(); c.fillStyle = shade(col, -0.25); c.translate(1.5, 2); handS(c, x, y, ang, s); c.restore();
  c.fillStyle = col; handS(c, x, y, ang, s);
  if (scars) { c.strokeStyle = 'rgba(200,110,100,.7)'; c.lineWidth = 1.2; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(x - 4 * s + i * 4 * s, y - 3 * s); c.lineTo(x - 1 * s + i * 4 * s, y + 3 * s); c.stroke(); } }
}

DEF.epi_hal = {
  zoom: 1.55, zc: [500, 380],
  bg(c, w, h) {
    grad(c, w, h, [[0, '#d8bc98'], [0.7, '#c49c74'], [1, '#6a4a30']]);
    c.save(); toStage(c, w, h);
    c.fillStyle = '#5a3e2a'; c.fillRect(-300, 60, 1600, 16); for (let x = -200; x < 1300; x += 260) c.fillRect(x, -200, 14, 900);
    windowLight(c, 120, 120, 150, 170, lin(c, 0, 120, 0, 290, [[0, '#9ab8e0'], [0.6, '#ffc8a0'], [1, '#ffe4b0']]));
    shaft(c, 120, 130, 150, 420, 260, 0.28);
    c.restore();
  },
  fig(c) {
    const L = DAY_L;
    // the family round the table, every chair filled
    const heads = [['bald', 150, 300, 40, 1], ['orrin', 236, 290, 42, 0], ['hal', 330, 280, 46, 1], ['jas', 420, 296, 40, 0], ['bald', 510, 286, 44, 0], ['lucan', 598, 292, 42, 0], ['ilyas', 686, 284, 42, 1], ['hal', 776, 296, 40, 0], ['orrin', 860, 300, 40, 1]];
    lit(c, L, c => {
      shape(c, [T(90, 470, 1), T(110, 360), T(300, 336), T(500, 340), T(700, 336), T(900, 360), T(920, 470, 1)]); c.fill();
      for (const [hs, x, y, s, b] of heads) headFront(c, x, y, s, (x % 7 - 3) * 0.02, hs, b);
    });
    // the long table
    c.fillStyle = '#8a5a34'; c.fillRect(60, 410, 880, 26); c.fillStyle = '#6a4226'; c.fillRect(60, 436, 880, 14);
    c.fillStyle = '#f2e8d4'; for (let i = 0; i < 9; i++) { ellipse(c, 150 + i * 90, 414, 20, 5); c.fill(); }
    c.fillStyle = '#d8a050'; ellipse(c, 500, 404, 40, 12); c.fill(); c.fillStyle = '#fff0c8'; ellipse(c, 492, 400, 16, 4); c.fill();
    // near edge: two large hands over two scarred ones
    c.fillStyle = '#7a4c2c'; c.fillRect(300, 470, 400, 40);
    skinHand(c, 440, 476, -0.1, 2.2, '#efc6a2', 1); skinHand(c, 520, 482, 3.0, 2.2, '#efc6a2', 1);
    skinHand(c, 432, 470, 0.15, 2.9, '#d8a27c'); skinHand(c, 540, 470, 2.95, 2.9, '#d8a27c');
  },
  front(ctx, w, h, t) { motes(ctx, w, h, t, 26, '#fff0d0', 3, 0.45, 1, 0.05, 0.7); },
};

DEF.epi_jas = {
  zoom: 1.5, zc: [600, 330],
  bg(c, w, h) {
    grad(c, w, h, [[0, '#5a7ab8'], [0.42, '#d8a8b8'], [0.62, '#ffc890'], [0.66, '#ffe0a8'], [0.68, '#c89878'], [1, '#3a4a58']]);
    const hz = h * 0.66;
    c.fillStyle = rad(c, w * 0.62, hz, 0, w * 0.5, [[0, 'rgba(255,240,200,.8)'], [1, 'rgba(255,200,150,0)']]); c.fillRect(0, 0, w, h);
    c.fillStyle = '#fff4d8'; circle(c, w * 0.62, hz - 6, Math.min(w, h) * 0.05); c.fill();
    c.fillStyle = 'rgba(255,240,200,.45)'; c.beginPath(); c.moveTo(w * 0.6, hz); c.lineTo(w * 0.64, hz); c.lineTo(w * 0.7, h); c.lineTo(w * 0.54, h); c.fill();
    c.fillStyle = '#4a5a48'; c.fillRect(0, hz - 4, w, 5);
  },
  fig(c) {
    const L = { dark: '#24181a', warm: '#ffd8a0', wo: [2.6, -1.4], cool: null };
    lit(c, L, c => {
      // the barge's stern and the tiller
      shape(c, [T(140, 470, 1), T(820, 470, 1), T(880, 420, 1), T(860, 520, 1), T(160, 540, 1)]); c.fill();
      c.fillRect(140, 440, 680, 30);
      limbS(c, 760, 430, 860, 380, 6, 5);
      // two at the tiller, Jas's arm round Orrin
      manP(c, 'orrin', 640, 236, 1, -0.06, { s: 52, depth: 4 });
      manP(c, 'jas', 560, 246, 1, 0.06, { s: 50, depth: 4 });
      limbS(c, 590, 330, 650, 340, 12, 10); handS(c, 656, 340, 0.1, 1.2);
      limbS(c, 680, 330, 740, 370, 12, 10); handS(c, 744, 374, -0.4, 1.2);
    });
    glowLocal(c, 560 - 0.25 * 50, 246 + 0.5 * 50, 5, '#ffd070');
    // the ledger open on a crate
    c.fillStyle = '#5a3a22'; c.fillRect(300, 400, 70, 40);
    c.fillStyle = '#f0e0c0'; shape(c, [T(296, 400, 1), T(334, 390, 1), T(374, 400, 1), T(370, 410, 1), T(334, 404, 1), T(300, 410, 1)]); c.fill();
  },
  front(ctx, w, h, t) {
    for (let i = 0; i < 16; i++) { const x = ((i * 97 - t * 30) % (w + 100) + w + 100) % (w + 100) - 50, y = h * 0.68 + (i * 37) % (h * 0.25); ctx.fillStyle = 'rgba(255,240,210,.35)'; ctx.fillRect(x, y, 16 + (i % 3) * 10, 1.4); }
  },
};

DEF.epi_ilyas = {
  zoom: 1.4, zc: [500, 360],
  bg(c, w, h) {
    grad(c, w, h, [[0, '#e8d4b0'], [0.75, '#c8a880'], [1, '#6a4a30']]);
    c.save(); toStage(c, w, h);
    const books = ['#8a3a3a', '#3a5a8a', '#c8a050', '#3a7a5a', '#6a3a7a', '#7a4a32'];
    for (const x of [60, 760]) { c.fillStyle = '#5a3a24'; c.fillRect(x, 0, 200, 600); for (let r = 0; r < 8; r++) { let bx = x + 8; let k = 0; while (bx < x + 190) { const bw = 8 + (k * 7) % 9; c.fillStyle = books[(r + k) % books.length]; c.fillRect(bx, 20 + r * 72, bw - 1, 60 - (k % 3) * 4); bx += bw; k++; } c.fillStyle = '#3a2416'; c.fillRect(x, 80 + r * 72, 200, 8); } }
    windowLight(c, 400, 40, 200, 280, lin(c, 0, 40, 0, 320, [[0, '#a8d0f0'], [1, '#fff0d0']]));
    shaft(c, 400, 60, 200, 440, -60, 0.3);
    c.restore();
  },
  fig(c) {
    const L = { dark: '#2a1c1a', warm: '#fff0c8', wo: [0, -2.6], cool: null };
    lit(c, L, c => {
      manP(c, 'orrin', 380, 296, 1, -0.12, { s: 54 });
      manP(c, 'ilyas', 622, 290, -1, 0.06, { s: 56 });
      // Ilyas holds out a piece of toast; Orrin leans in for it
      limbS(c, 590, 410, 530, 420, 13, 11); limbS(c, 530, 420, 468, 386, 11, 9); handS(c, 462, 384, -2.6, 1.3);
    });
    c.fillStyle = '#d8a060'; c.save(); c.translate(452, 374); c.rotate(-0.3); c.fillRect(-12, -9, 22, 18); c.fillStyle = '#f0d090'; c.fillRect(-10, -7, 18, 14); c.restore();
    detailsP(c, 'ilyas', 622, 290, -1, 0.06, { s: 56 }, L);
    // breakfast on a book-stacked table
    c.fillStyle = '#7a5032'; c.fillRect(300, 470, 400, 18);
    const bc = ['#8a3a3a', '#3a5a8a', '#c8a050', '#3a7a5a'];
    for (let i = 0; i < 4; i++) { c.fillStyle = bc[i]; c.fillRect(320 + (i % 2) * 6, 450 - i * 12, 80 - i * 6, 11); }
    for (let i = 0; i < 3; i++) { c.fillStyle = bc[(i + 1) % 4]; c.fillRect(600 - (i % 2) * 6, 456 - i * 12, 72 - i * 4, 11); }
    c.fillStyle = '#f2eadc'; ellipse(c, 500, 466, 44, 7); c.fill(); c.fillStyle = '#d8a060'; c.fillRect(480, 456, 18, 8);
    c.fillStyle = '#e8e0d0'; c.fillRect(436, 448, 16, 18); c.fillRect(554, 450, 16, 16);
  },
  front(ctx, w, h, t) { motes(ctx, w, h, t, 34, '#fff0d0', 3, 0.45, 1, 0.05, 0.75); },
};

DEF.epi_lucan = {
  zoom: 1.45, zc: [470, 400],
  bg(c, w, h) {
    grad(c, w, h, [[0, '#f2ece2'], [0.75, '#dcd0c0'], [1, '#8a6a4a']]);
    c.save(); toStage(c, w, h);
    // a great arched window over the cloud sea
    const x = 220, y = 20, ww = 560, wh = 520;
    c.save(); c.beginPath(); c.moveTo(x, y + wh); c.lineTo(x, y + ww / 2); c.arc(x + ww / 2, y + ww / 2, ww / 2, Math.PI, 0); c.lineTo(x + ww, y + wh); c.closePath(); c.clip();
    c.fillStyle = lin(c, 0, y, 0, y + wh, [[0, '#7aa0e0'], [0.55, '#f2d8c8'], [1, '#fff4e0']]); c.fillRect(x, y, ww, wh);
    c.fillStyle = '#a8b4d8'; c.beginPath(); c.moveTo(x, y + wh * 0.62); for (let i = 0; i <= 20; i++) c.lineTo(x + i * ww / 20, y + wh * 0.56 - Math.abs(Math.sin(i * 0.9)) * 60 - (i % 3) * 8); c.lineTo(x + ww, y + wh); c.lineTo(x, y + wh); c.fill();
    c.fillStyle = '#ffffff'; for (let i = 0; i < 9; i++) { circle(c, x + i * ww / 8, y + wh * 0.74, 40 + (i % 2) * 14); c.fill(); } c.fillRect(x, y + wh * 0.74, ww, wh);
    c.fillStyle = '#fff6dc'; circle(c, x + ww * 0.72, y + wh * 0.4, 20); c.fill();
    c.restore();
    c.strokeStyle = '#8a6a4a'; c.lineWidth = 14; c.beginPath(); c.moveTo(x, y + wh); c.lineTo(x, y + ww / 2); c.arc(x + ww / 2, y + ww / 2, ww / 2, Math.PI, 0); c.lineTo(x + ww, y + wh); c.stroke();
    c.fillStyle = '#7a5a40'; c.fillRect(x - 30, y + wh - 10, ww + 60, 40);
    c.restore();
  },
  fig(c) {
    const L = { dark: '#2a2026', warm: '#fff4d8', wo: [0, -2.6], cool: '#ffe8c0', co: [2.4, 0] };
    lit(c, L, c => {
      // Orrin sits upright in the window seat; Lucan slouches against him, on purpose, legs along the seat
      manP(c, 'orrin', 340, 300, 1, 0.1, { s: 52, depth: 4 });
      // Lucan in front of him, leaning back into his chest, legs stretched along the seat
      pivot(c, 500, 500, -0.48, () => manP(c, 'lucan', 488, 352, 1, -0.3, { s: 50, depth: 3.0 }));
      limbS(c, 520, 470, 640, 452, 20, 16); limbS(c, 640, 452, 740, 468, 16, 13);
      shape(c, [T(736, 456), T(770, 462), T(772, 476, 1), T(734, 478, 1)]); c.fill();
      limbS(c, 360, 420, 440, 456, 12, 10); handS(c, 446, 458, 0.2, 1.2);
    });
  },
  front(ctx, w, h, t) { motes(ctx, w, h, t, 30, '#fff8e0', 2, 0.4, 1, 0.05, 0.75); },
};

DEF.epi_none = {
  zoom: 1.55, zc: [520, 340],
  bg(c, w, h) {
    grad(c, w, h, [[0, '#4a2a1c'], [0.7, '#6a3a24'], [1, '#2a160e']]);
    c.save(); toStage(c, w, h);
    c.strokeStyle = 'rgba(0,0,0,.2)'; c.lineWidth = 1; for (let y = -100; y < 700; y += 16) for (let x = ((y / 16) % 2) * 20 - 300; x < 1300; x += 40) c.strokeRect(x, y, 40, 16);
    c.fillStyle = rad(c, 860, 460, 0, 360, [[0, 'rgba(255,160,60,.7)'], [1, 'rgba(255,110,40,0)']]); c.fillRect(400, 100, 900, 700);
    windowLight(c, 90, 110, 120, 150, lin(c, 0, 110, 0, 260, [[0, '#a8c4e0'], [1, '#ffe8c0']]));
    // the beam, small bells hanging from it
    c.fillStyle = '#3a2214'; c.fillRect(-200, 60, 1400, 26);
    for (let i = 0; i < 9; i++) { const x = 140 + i * 90, l = 30 + (i % 3) * 14; c.strokeStyle = '#2a1810'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, 86); c.lineTo(x, 86 + l); c.stroke(); c.fillStyle = ['#d8a050', '#c08a4a', '#e8b860'][i % 3]; c.beginPath(); c.moveTo(x - 3, 86 + l); c.bezierCurveTo(x - 12, 88 + l, x - 10, 104 + l, x - 15, 112 + l); c.quadraticCurveTo(x, 116 + l, x + 15, 112 + l); c.bezierCurveTo(x + 10, 104 + l, x + 12, 88 + l, x + 3, 86 + l); c.fill(); }
    c.restore();
  },
  fig(c) {
    const L = { dark: '#20120e', warm: '#ffb870', wo: [2.8, 0.6], cool: '#ffe0b0', co: [-2, -2] };
    // six men crowded round a table made for two
    const heads = [['bald', 330, 300, 52, 1], ['hal', 410, 262, 58, 1], ['lucan', 492, 286, 48, 0], ['orrin', 566, 294, 48, 0], ['jas', 640, 284, 46, 0], ['ilyas', 712, 304, 48, 1]];
    lit(c, L, c => {
      shape(c, [T(260, 520, 1), T(270, 380), T(340, 352), T(420, 336), T(500, 350), T(580, 352), T(650, 346), T(730, 366), T(780, 400), T(790, 520, 1)]); c.fill();
      for (const [hs, x, y, s, b] of heads) headFront(c, x, y, s, (x % 5 - 2) * 0.03, hs, b);
    });
    c.fillStyle = '#7a4a2a'; c.fillRect(420, 430, 180, 16); c.fillStyle = '#5a3420'; c.fillRect(436, 446, 8, 60); c.fillRect(576, 446, 8, 60);
    c.fillStyle = '#e8dcc4'; for (const x of [444, 480, 516, 552, 584]) { c.fillRect(x, 414, 14, 16); }
    c.fillStyle = '#3a3a40'; ellipse(c, 512, 420, 14, 10); c.fill();
  },
  front(ctx, w, h, t) { const [x, y, k] = stageXY(w, h, 860, 470); const pc = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter'; glow(ctx, x, y, 240 * k * (0.95 + 0.05 * Math.sin(t * 3)), '#ff8a30', 0.35); ctx.globalCompositeOperation = pc; motes(ctx, w, h, t, 18, '#ffa048', 20, 0.6, 1, 0.3, 0.8); },
};

// ================================================================ round 7: simpler, separable redos
// EVE / Jas — two men lying on their backs side by side, seen from a low side angle; Jas nearer, an arm
// folded behind his head, their hands joined between them; lamp and ledger beside
DEF.eve_jas = mouthScene(c => {
  const L = MOUTH_L;
  c.fillStyle = '#16121c'; shape(c, [T(190, 478, 1), T(800, 470, 1), T(820, 508, 1), T(170, 516, 1)]); c.fill();
  c.strokeStyle = 'rgba(255,184,120,.35)'; c.lineWidth = 2; c.beginPath(); c.moveTo(190, 478); c.lineTo(800, 470); c.stroke();
  // Orrin, the farther man, a little higher on the frame
  lit(c, BK(L), c => {
    shape(c, [T(250, 446), T(300, 420), T(450, 412), T(560, 410), T(604, 420), T(606, 448), T(260, 452)]); c.fill();
    head(c, 618, 404, 46, 1, -1.5708, { hair: 'orrin' });
    limbS(c, 520, 424, 492, 440, 11, 10); handS(c, 486, 442, 2.2, 1.2);
  });
  // Jas, nearer: curls on the blanket, one arm folded behind his head
  lit(c, L, c => {
    shape(c, [T(230, 486), T(280, 458), T(440, 448), T(580, 446), T(628, 458), T(630, 488), T(240, 492)]); c.fill();
    head(c, 646, 462, 50, 1, -1.5708, { hair: 'jas' });
    limbS(c, 604, 452, 664, 404, 14, 12); limbS(c, 664, 404, 650, 444, 12, 10);
    limbS(c, 540, 452, 496, 448, 12, 10); handS(c, 492, 446, 2.8, 1.25);
  });
  glowLocal(c, 646 - 0.5 * 50, 462 - 0.25 * 50, 6, '#ffd070');
  c.fillStyle = '#e6d6b4'; shape(c, [T(700, 478, 1), T(734, 470, 1), T(770, 478, 1), T(768, 498, 1), T(734, 492, 1), T(702, 498, 1)]); c.fill();
}, (ctx, w, h, t, D) => { const [x, y, k] = figXY(w, h, D, 800, 476); lamp(ctx, x, y, k * 0.9, t); }, 1.65, [560, 450]);

// BELL OPEN — a small standing figure, both hands on a thin rope; a second figure close behind him,
// one hand closing over his; the rope a thin bright line up into the bell
DEF.bell_open.fig = c => {
  const L = { dark: '#0a0810', warm: '#fff0c8', wo: [0, -2.4], cool: '#c8b0ff', co: [-2, 0] };
  const L2 = { dark: '#1a141e', warm: '#ffe6a8', wo: [0, -2.4], cool: '#ffd890', co: [2, 0] };
  c.strokeStyle = 'rgba(255,240,200,.9)'; c.lineWidth = 2.2; c.beginPath(); c.moveTo(500, 330); c.lineTo(500, 600); c.stroke();
  const pc = c.globalCompositeOperation; c.globalCompositeOperation = 'lighter'; c.strokeStyle = 'rgba(255,230,180,.25)'; c.lineWidth = 7; c.beginPath(); c.moveTo(500, 330); c.lineTo(500, 600); c.stroke(); c.globalCompositeOperation = pc;
  // the one behind: taller, to the right, his arm over Orrin's shoulder
  lit(c, L2, c => {
    headBack(c, 538, 470, 25, -0.18, 'hal');
    shape(c, [T(506, 516), T(540, 504), T(574, 516), T(588, 640, 1), T(500, 640, 1)]); c.fill();
  });
  // Orrin at the rope
  lit(c, L, c => {
    headBack(c, 486, 494, 22, 0.04, 'orrin');
    shape(c, [T(462, 534), T(486, 526), T(510, 534), T(520, 640, 1), T(452, 640, 1)]); c.fill();
    limbS(c, 468, 538, 492, 478, 6, 5); limbS(c, 506, 538, 500, 462, 6, 5);
    handS(c, 494, 474, -1.55, 0.6); handS(c, 499, 458, -1.6, 0.6);
  });
  // his hand closing over Orrin's on the rope
  lit(c, L2, c => { limbS(c, 548, 512, 526, 470, 7, 6); limbS(c, 526, 470, 506, 452, 6, 5); handS(c, 504, 450, -2.6, 0.7, 0.4); });
};

// EPI / Lucan — a window seat under a great arched window: Orrin upright in profile, his arm round Lucan,
// who slouches on purpose back against his chest with his long legs along the seat
DEF.epi_lucan.zoom = 1.35; DEF.epi_lucan.zc = [480, 400];
DEF.epi_lucan.fig = c => {
  const L = { dark: '#2a2026', warm: '#fff4d8', wo: [0, -2.6], cool: '#ffe8c0', co: [2.4, 0] };
  const L2 = { dark: '#3a2e34', warm: '#fff4d8', wo: [0, -2.6], cool: '#ffe8c0', co: [2.4, 0] };
  // the seat cushion
  c.fillStyle = '#a07a58'; c.fillRect(200, 486, 620, 16);
  // Orrin, upright, facing right
  lit(c, L, c => manP(c, 'orrin', 330, 286, 1, 0.12, { s: 54, depth: 3.7 }));
  // Lucan, leaning back into him: shoulders at Orrin's chest, body sloping down to the seat, legs along it
  lit(c, L2, c => {
    shape(c, [T(372, 392), T(420, 372), T(470, 392), T(560, 446), T(574, 486, 1), T(470, 488, 1), T(392, 450)]); c.fill();
    limbS(c, 540, 470, 660, 456, 20, 16); limbS(c, 660, 456, 770, 474, 16, 13);
    shape(c, [T(766, 462), T(800, 468), T(802, 484, 1), T(764, 486, 1)]); c.fill();
    head(c, 404, 330, 46, 1, -0.42, { hair: 'lucan' });
    collar(c, 404 - 0.12 * 46, 330 + 1.75 * 46, 46, 1, 'high');
    limbS(c, 470, 410, 520, 446, 12, 10); handS(c, 524, 448, 0.6, 1.1);
  });
  // Orrin's arm round him
  lit(c, L, c => { limbS(c, 352, 380, 420, 420, 13, 11); limbS(c, 420, 420, 486, 412, 11, 9); handS(c, 490, 410, -0.1, 1.2); });
  detailsP(c, 'lucan', 404, 330, 1, -0.42, { s: 46, closed: 1 }, L2);
  c.save(); c.translate(404, 330); c.rotate(-0.42); c.scale(46, 46); c.strokeStyle = 'rgba(255,236,180,.9)'; c.lineWidth = 0.06; c.beginPath(); c.moveTo(-0.7, -1.1); c.quadraticCurveTo(0.0, -1.62, 0.84, -1.3); c.stroke(); c.restore();
};

// EPI / Hal — the Brandt table at dawn: fewer, varied men — Hal tall and bearded, Edric greying beside him,
// Orrin, and four others of different builds; their hands on the table's near edge
DEF.epi_hal.fig = c => {
  const L = DAY_L;
  const people = [
    ['bald', 168, 318, 40, 1, 0.08], ['ilyas', 262, 296, 42, 0, -0.05], ['edric', 362, 270, 50, 1, 0.04],
    ['hal', 468, 238, 60, 1, -0.02], ['orrin', 572, 280, 47, 0, 0.1], ['jas', 668, 300, 41, 0, -0.08], ['lucan', 758, 292, 44, 0, 0.05],
  ];
  lit(c, L, c => {
    shape(c, [T(110, 470, 1), T(124, 372), T(200, 352), T(290, 340), T(370, 318), T(470, 300), T(570, 326), T(660, 344), T(760, 340), T(850, 372), T(870, 470, 1)]); c.fill();
    for (const [hs, x, y, s, b, tilt] of people) headFront(c, x, y, s, tilt, hs === 'edric' ? 'hal' : hs, b);
  });
  // Edric's grey at the temples and in his beard
  c.strokeStyle = 'rgba(220,214,204,.75)'; c.lineWidth = 1.6;
  for (const [x0, y0, x1, y1] of [[328, 250, 324, 274], [396, 250, 400, 274], [344, 300, 350, 314], [376, 300, 372, 314]]) { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); }
  c.fillStyle = '#8a5a34'; c.fillRect(60, 410, 880, 26); c.fillStyle = '#6a4226'; c.fillRect(60, 436, 880, 14);
  c.fillStyle = '#f2e8d4'; for (let i = 0; i < 7; i++) { ellipse(c, 168 + i * 98, 414, 20, 5); c.fill(); }
  c.fillStyle = '#d8a050'; ellipse(c, 500, 404, 40, 12); c.fill(); c.fillStyle = '#fff0c8'; ellipse(c, 492, 400, 16, 4); c.fill();
  c.fillStyle = '#7a4c2c'; c.fillRect(300, 470, 400, 40);
  skinHand(c, 440, 476, -0.1, 2.2, '#efc6a2', 1); skinHand(c, 520, 482, 3.0, 2.2, '#efc6a2', 1);
  skinHand(c, 432, 470, 0.15, 2.9, '#d8a27c'); skinHand(c, 540, 470, 2.95, 2.9, '#d8a27c');
};

// ================================================================ round 8: calmer eve_jas, portrait crop widths
function mouthCalmBG(c, w, h, R) {
  // the Mouth with quieter values: fewer, dimmer stars; no standing stones; a soft dark lip
  grad(c, w, h, [[0, '#02040a'], [0.5, '#081020'], [0.78, '#141c34'], [1, '#04050a']]);
  starsBG(c, w, h, R, Math.round(w * h / 1100), h * 0.7, 0.7);
  const gy = h * 0.8;
  c.fillStyle = '#0a1020'; c.beginPath(); c.moveTo(0, gy - h * 0.1); for (let x = 0; x <= w; x += 8) c.lineTo(x, gy - h * 0.12 - Math.abs(Math.sin(x * 0.01)) * h * 0.05); c.lineTo(w, gy); c.lineTo(0, gy); c.fill();
  c.fillStyle = '#05060c'; c.fillRect(0, gy - 4, w, h - gy + 4);
}
// EVE / Jas — simplified: two men on their backs side by side under the aurora, the nearer one Jas;
// their hands joined between them; a single small lamp
DEF.eve_jas = mouthScene(c => {
  const L = { dark: '#05060b', cool: '#cdeeff', co: [0, -3.2], warm: '#ffb878', wo: [2.2, 0.8] };
  const Lf = { dark: '#151622', cool: '#9ab8d0', co: [0, -2.6], warm: null };
  c.fillStyle = '#121220'; shape(c, [T(200, 486, 1), T(780, 478, 1), T(800, 512, 1), T(180, 520, 1)]); c.fill();
  // Orrin, farther: higher on the frame, a lighter shade
  lit(c, Lf, c => {
    shape(c, [T(270, 438), T(320, 410), T(460, 402), T(560, 400), T(600, 410), T(602, 438), T(280, 444)]); c.fill();
    head(c, 616, 394, 44, 1, -1.5708, { hair: 'orrin' });
    limbS(c, 520, 418, 486, 440, 10, 9); handS(c, 482, 444, 2.0, 1.15);
  });
  // Jas, nearer: his curls clear against the sky
  lit(c, L, c => {
    shape(c, [T(240, 490), T(290, 462), T(450, 452), T(580, 450), T(626, 462), T(628, 492), T(250, 496)]); c.fill();
    head(c, 646, 466, 50, 1, -1.5708, { hair: 'jas' });
    limbS(c, 540, 456, 500, 452, 12, 10); handS(c, 494, 450, 2.9, 1.25);
  });
  glowLocal(c, 646 - 0.5 * 50, 466 - 0.25 * 50, 6, '#ffd070');
}, (ctx, w, h, t, D) => { const [x, y, k] = figXY(w, h, D, 760, 480); lamp(ctx, x, y, k * 0.9, t); }, 1.7, [560, 450]);
DEF.eve_jas.bg = mouthCalmBG;
DEF.eve_jas.back = (ctx, w, h, t) => auroraSoft(ctx, w, h, t, 0.06, 0.44);
// how much stage width each CG needs when a tall phone crops its sides
for (const [id, mw] of Object.entries({ eve_jas: 700, vigil: 700, epi_hal: 720, epi_none: 640, eve_hal: 620, epi_jas: 640, epi_ilyas: 620, epi_lucan: 640, eve_ilyas: 580 })) if (DEF[id]) DEF[id].minW = mw;

// EVE / Jas — back to back on the lip of the Mouth, knees up, heads tipped back together under the aurora;
// two clear profiles facing away from each other, a single small lamp beside them
DEF.eve_jas = mouthScene(c => {
  const L = { dark: '#05060b', cool: '#cdeeff', co: [0, -3.2], warm: '#ffb878', wo: [2.4, 0.6] };
  const Lj = { dark: '#0d0e18', cool: '#cdeeff', co: [0, -3.2], warm: '#ffb878', wo: [-1.6, 0.6] };
  // Jas, facing left
  lit(c, Lj, c => {
    legSeated(c, 450, 620, 350, 506, 290, 620, 56);
    torsoP(c, 438 + 0.12 * 54, 300 + 1.75 * 54, 54, -1, 0.92, 6);
    head(c, 438, 300, 54, -1, -0.34, { hair: 'jas' });
    limbS(c, 420, 420, 372, 500, 14, 12); handS(c, 366, 504, 2.3, 1.3);
  });
  glowLocal(c, 438 + 0.25 * 54, 300 + 0.5 * 54, 6, '#ffd070');
  // Orrin, facing right, his back against Jas's
  lit(c, L, c => {
    legSeated(c, 550, 620, 650, 506, 710, 620, 58);
    torsoP(c, 564 - 0.12 * 54, 298 + 1.75 * 54, 54, 1, 1.0, 6);
    head(c, 564, 298, 54, 1, -0.32, { hair: 'orrin' });
    collar(c, 564 - 0.12 * 54, 298 + 1.75 * 54, 54, 1, 'apron');
    limbS(c, 580, 420, 628, 500, 14, 12); handS(c, 634, 504, 0.8, 1.3);
  });
  detailsP(c, 'orrin', 564, 298, 1, -0.32, { closed: 1, s: 54 }, L);
}, (ctx, w, h, t, D) => { const [x, y, k] = figXY(w, h, D, 780, 600); lamp(ctx, x, y, k * 0.9, t); }, 1.45, [500, 420]);
DEF.eve_jas.bg = mouthCalmBG;
DEF.eve_jas.back = (ctx, w, h, t) => auroraSoft(ctx, w, h, t, 0.06, 0.44);
DEF.eve_jas.minW = 580;


// ================================================================ round 9: story beats
function scene(o) { return Object.assign({ zoom: 1, zc: [500, 380] }, o); }
// a man seen from behind: neck base at (x, y)
function backTorso(c, x, y, s, b = 1, depth = 7) {
  c.save(); c.translate(x, y); c.scale(s, s);
  shape(c, [T(-0.5, -0.2), T(0.5, -0.2), T(0.9 * b, 0.15), T(1.5 * b, 0.6), T(1.6 * b, 1.6), T(1.45 * b, depth, 1), T(-1.45 * b, depth, 1), T(-1.6 * b, 1.6), T(-1.5 * b, 0.6), T(-0.9 * b, 0.15)]);
  c.fill(); c.restore();
}
function groundBand(c, y, col, rim) {
  c.fillStyle = col; c.fillRect(-600, y, 2200, 900);
  if (rim) { c.strokeStyle = rim; c.lineWidth = 2; c.beginPath(); c.moveTo(-600, y); c.lineTo(1600, y); c.stroke(); }
}
function lanthornCanalBG(c, w, h, R) {
  grad(c, w, h, [[0, '#05081a'], [0.5, '#121a40'], [0.72, '#2a2648'], [1, '#05060e']]);
  starsBG(c, w, h, R, Math.round(w * h / 1400), h * 0.4, 0.7);
  const hz = h * 0.66;
  // the far bank: tall narrow houses with lit windows
  let x = -20;
  while (x < w + 20) {
    const bw = 30 + R() * 44, bh = h * (0.16 + R() * 0.2);
    c.fillStyle = R() < 0.5 ? '#1c1c3c' : '#22204a'; c.fillRect(x, hz - bh, bw, bh + 2);
    c.beginPath(); c.moveTo(x - 3, hz - bh); c.lineTo(x + bw / 2, hz - bh - bw * 0.5); c.lineTo(x + bw + 3, hz - bh); c.fill();
    for (let yy = hz - bh + 10; yy < hz - 12; yy += 18) for (let xx = x + 6; xx < x + bw - 8; xx += 12) if (R() < 0.45) { c.fillStyle = '#ffc870'; c.fillRect(xx, yy, 5, 8); }
    x += bw + 2;
  }
  // water with lamp streaks
  c.fillStyle = lin(c, 0, hz, 0, h, [[0, '#1a2044'], [1, '#04050c']]); c.fillRect(0, hz, w, h - hz);
  for (let i = 0; i < 40; i++) { const xx = R() * w, yy = hz + 4 + R() * (h - hz) * 0.5; c.fillStyle = `rgba(255,190,110,${0.12 + R() * 0.25})`; c.fillRect(xx, yy, 10 + R() * 30, 1.5); }
  c.fillStyle = rad(c, w / 2, hz, 0, w * 0.6, [[0, 'rgba(255,170,90,.22)'], [1, 'rgba(255,150,80,0)']]); c.fillRect(0, 0, w, h);
}
function hushDawnBG(c, w, h, R) {
  grad(c, w, h, [[0, '#4a4a50'], [0.55, '#7a787a'], [0.78, '#9a9694'], [1, '#2a2a2c']]);
  c.fillStyle = rad(c, w * 0.7, h * 0.62, 0, w * 0.5, [[0, 'rgba(230,226,216,.5)'], [1, 'rgba(230,226,216,0)']]); c.fillRect(0, 0, w, h);
  const gy = h * 0.78;
  c.fillStyle = '#5e5e62'; c.beginPath(); c.moveTo(0, gy); for (let xx = 0; xx <= w; xx += 8) c.lineTo(xx, gy - 24 - Math.sin(xx * 0.012) * 10 - Math.sin(xx * 0.04) * 4); c.lineTo(w, h); c.lineTo(0, h); c.fill();
  c.strokeStyle = '#4e4e52'; c.lineCap = 'round';
  for (const xx of [0.12, 0.9]) { c.lineWidth = 4; c.beginPath(); c.moveTo(w * xx, gy - 20); c.lineTo(w * xx, gy - h * 0.26); c.stroke(); c.lineWidth = 2; for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(w * xx, gy - h * (0.12 + k * 0.035)); c.lineTo(w * xx + (k % 2 ? 1 : -1) * w * 0.035, gy - h * (0.17 + k * 0.04)); c.stroke(); } }
}
function greyFront(ctx, w, h, t) { motes(ctx, w, h, t, 26, '#eeece8', 6, 0.3, 1.1, 0, 0.9); }
function embers(ctx, w, h, t, D, x, y, s = 1) { const [X, Y, k] = figXY(w, h, D, x, y); fireAt(ctx, X, Y, k * 0.8 * s, t, 0.7); }
const GREY_L = { dark: '#2a2224', warm: '#ffc98a', wo: [0, 2.6], cool: '#d8d6d2', co: [0, -2.2] };
const GREY_B = Object.assign({}, GREY_L, { dark: '#3a3234' });

// HANDS / Lanthorn — at the canal rail, seen from behind: Hal on the water side, their hands found each other
DEF.hands_lanthorn = scene({
  zoom: 1.55, zc: [500, 380], minW: 560, bg: lanthornCanalBG,
  fig(c) {
    const L = { dark: '#0a0912', warm: '#ffb870', wo: [0, -2.6], cool: '#8a9ad0', co: [2.4, 0] };
    // the rail in front of them
    c.fillStyle = '#05050a'; c.fillRect(200, 470, 600, 8); for (let x = 210; x < 800; x += 46) c.fillRect(x, 470, 6, 200);
    lit(c, BK(L), c => { headBack(c, 566, 266, 46, 0.08, 'hal'); backTorso(c, 566, 330, 46, 1.35); });
    lit(c, L, c => { headBack(c, 444, 300, 40, -0.06, 'orrin'); backTorso(c, 444, 356, 40, 1.0); });
    // their hands, joined between them and lit warm by the lamps on the water
    const pc = c.globalCompositeOperation; c.globalCompositeOperation = 'lighter'; glow(c, 506, 462, 60, '#ffb060', 0.45); c.globalCompositeOperation = pc;
    lit(c, BK(L), c => { limbS(c, 520, 380, 520, 446, 13, 11); handS(c, 516, 452, 1.9, 1.6); });
    lit(c, L, c => { limbS(c, 486, 400, 494, 450, 11, 9); handS(c, 494, 454, 1.1, 1.35); });
  },
  front(ctx, w, h, t) { const [x, y, k] = stageXY(w, h, 500, 300); void x; void y; void k; motes(ctx, w, h, t, 14, '#ffd08a', -4, 0.45, 1.2, 0.2, 0.75); },
});

// LUCAN'S FALL — down together on the iced stone an arm's length from the edge; his head back on Orrin's shoulder
DEF.lucan_fall = scene({
  zoom: 1.5, zc: [500, 390], minW: 600,
  bg(c, w, h, R) {
    grad(c, w, h, [[0, '#8a9ac0'], [0.5, '#c4ccdc'], [0.78, '#e8eaf0'], [1, '#9aa2b8']]);
    const pk = (x) => Math.abs(Math.sin(x * 0.006)) * h * 0.2 + Math.abs(Math.sin(x * 0.017)) * h * 0.06;
    c.fillStyle = '#aab4cc'; c.beginPath(); c.moveTo(0, h * 0.7); for (let x = 0; x <= w; x += 6) c.lineTo(x, h * 0.62 - pk(x + 300)); c.lineTo(w, h); c.lineTo(0, h); c.fill();
    c.fillStyle = '#f4f6fa'; c.beginPath(); for (let x = 0; x <= w; x += 6) { const y = h * 0.62 - pk(x + 300); x ? c.lineTo(x, y) : c.moveTo(x, y); } for (let x = w; x >= 0; x -= 6) c.lineTo(x, h * 0.62 - pk(x + 300) * 0.7 + 6); c.fill();
    c.fillStyle = 'rgba(240,242,248,.6)'; c.fillRect(0, h * 0.62, w, h * 0.1);
  },
  fig(c) {
    const L = { dark: '#1c2236', cool: '#ffffff', co: [-2, -2.6], warm: null };
    const LB = Object.assign({}, L, { dark: '#2a3048' });
    // the iced path and rail, the drop beyond it on the right
    c.fillStyle = '#dfe4ee'; shape(c, [T(-200, 560, 1), T(790, 560, 1), T(820, 900, 1), T(-200, 900, 1)]); c.fill();
    c.fillStyle = '#56607a'; c.fillRect(-200, 540, 1000, 6); for (let x = -180; x < 800; x += 60) c.fillRect(x, 540, 5, 24);
    c.fillStyle = '#2a3048'; c.beginPath(); c.moveTo(790, 560); c.lineTo(880, 900); c.lineTo(1200, 900); c.lineTo(1200, 560); c.fill();
    // Orrin, sitting where he fell, holding on
    lit(c, LB, c => { manP(c, 'orrin', 400, 296, 1, 0.1, { s: 54, depth: 5 }); legSeated(c, 430, 560, 520, 494, 600, 560, 50); });
    // Lucan, half across him, head tipped back onto his shoulder, fair hair full of snow
    lit(c, L, c => {
      pivot(c, 470, 520, -0.95, () => { torsoP(c, 470 - 0.12 * 54, 352 + 1.75 * 54, 54, 1, 1.0, 4.4); collar(c, 470 - 0.12 * 54, 352 + 1.75 * 54, 54, 1, 'high'); });
      head(c, 452, 360, 52, 1, -0.75, { hair: 'lucan' });
      limbS(c, 640, 520, 760, 506, 18, 15); limbS(c, 760, 506, 820, 548, 15, 12);
      limbS(c, 536, 466, 604, 520, 12, 10); handS(c, 608, 524, 0.4, 1.2);
    });
    // Orrin's hand still fisted in his coat
    lit(c, LB, c => { limbS(c, 430, 410, 500, 448, 13, 11); handS(c, 506, 450, 0.3, 1.3); });
    c.save(); c.translate(452, 360); c.rotate(-0.75); c.scale(52, 52); c.fillStyle = 'rgba(236,212,150,.75)'; shape(c, HAIR_P.lucan); c.fill();
    c.fillStyle = '#ffffff'; for (const [x, y] of [[-0.5, -1.0], [0.1, -1.3], [0.5, -1.1], [-0.2, -0.8], [0.3, -0.95]]) { circle(c, x, y, 0.06); c.fill(); }
    c.restore();
  },
  front(ctx, w, h, t) {
    const pc = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 70; i++) { const u = (i * 0.618034) % 1, v = (i * 0.414214 + 0.3) % 1; const y = ((v * h + t * (20 + (i % 5) * 6)) % h), x = ((u * w - t * 14 + Math.sin(t + i) * 8) % w + w) % w; ctx.fillStyle = `rgba(255,255,255,${0.5 + (i % 3) * 0.15})`; ctx.fillRect(x, y, 2 + (i % 2), 2 + (i % 2)); }
    ctx.globalCompositeOperation = pc;
  },
});

// THE CLOAK — the Hushed shrine: Hal settles his cloak round the seated Hollow's shoulders. "So it isn't empty."
DEF.cloak_edric = scene({
  zoom: 1.45, zc: [500, 380], minW: 620,
  bg(c, w, h, R) {
    grad(c, w, h, [[0, '#3a3a3e'], [0.6, '#5a5a5e'], [1, '#1e1e20']]);
    c.save(); toStage(c, w, h);
    // the shrine frame and the dead, cracked bell above
    c.fillStyle = '#4a4a4e'; c.fillRect(260, -200, 40, 900); c.fillRect(700, -200, 40, 900); c.fillRect(240, -40, 520, 30);
    c.fillStyle = '#6a6a6c'; c.beginPath(); c.moveTo(470, 10); c.bezierCurveTo(400, 18, 420, 140, 390, 200); c.quadraticCurveTo(500, 222, 610, 200); c.bezierCurveTo(580, 140, 600, 18, 530, 10); c.fill();
    c.strokeStyle = '#3a3a3c'; c.lineWidth = 4; c.beginPath(); c.moveTo(520, 30); c.lineTo(504, 90); c.lineTo(526, 140); c.lineTo(510, 196); c.stroke();
    c.restore();
  },
  fig(c) {
    // the shrine step
    c.fillStyle = '#6e6e72'; c.fillRect(-200, 500, 1400, 40); c.fillStyle = '#58585c'; c.fillRect(-200, 540, 1400, 400);
    c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(-200, 500, 1400, 3);
    // Edric, the Hollow: pale grey, seated on the step facing left, dissolving at the edges
    const LE = { dark: '#9a9ca4', cool: '#e4e6ee', co: [1.5, -2], warm: null };
    lit(c, LE, c => { manP(c, 'hal', 580, 268, -1, 0.22, { s: 58, depth: 4.6 }); legSeated(c, 580, 500, 500, 440, 450, 520, 54); });
    c.fillStyle = 'rgba(200,204,214,.7)'; for (let i = 0; i < 24; i++) { const a = i * 2.4; c.fillRect(660 + Math.cos(a) * 30 + (i % 5) * 9, 280 + (i * 17) % 200, 3, 3); }
    // the cloak, settled round his shoulders: the only colour in the room
    c.fillStyle = '#4a5a7c'; shape(c, [T(530, 356), T(580, 340), T(640, 350), T(676, 400), T(690, 520, 1), T(520, 520, 1), T(510, 430)]); c.fill();
    c.fillStyle = '#36435c'; shape(c, [T(610, 346), T(640, 350), T(676, 400), T(690, 520, 1), T(640, 520, 1), T(630, 420)]); c.fill();
    c.strokeStyle = 'rgba(190,206,240,.6)'; c.lineWidth = 2; c.beginPath(); c.moveTo(530, 356); c.quadraticCurveTo(570, 338, 640, 350); c.stroke();
    // his grey fingers closing on the cloak's edge
    c.fillStyle = '#b4b6be'; handS(c, 534, 420, -1.2, 1.3);
    // Hal, kneeling before him, both hands still on the cloak at his shoulders
    const L = { dark: '#1a1418', warm: '#e8d8c0', wo: [-1.8, -2], cool: '#a8c4ff', co: [2, -1] };
    lit(c, L, c => {
      manP(c, 'hal', 404, 300, 1, 0.16, { s: 58, depth: 4 });
      legSeated(c, 360, 520, 420, 470, 470, 530, 56);
      limbS(c, 430, 400, 500, 372, 15, 12); handS(c, 506, 368, -0.3, 1.5);
      limbS(c, 412, 410, 520, 410, 15, 12); handS(c, 526, 406, -0.1, 1.5);
    });
  },
  front: greyFront,
});

// MORNING / Hal — Orrin wrapped in Hal's cloak; Hal in shirtsleeves in the cold, holding out the heel of the bread
DEF.morning_hal = scene({
  zoom: 1.5, zc: [500, 400], minW: 640, bg: hushDawnBG,
  fig(c) {
    groundBand(c, 560, '#4a4a4c', 'rgba(255,255,255,.15)');
    // Orrin, sitting, the blue-grey cloak round him up to the chin
    lit(c, GREY_L, c => head(c, 380, 326, 52, 1, -0.04, { hair: 'orrin' }));
    c.fillStyle = '#4a5a7c'; shape(c, [T(330, 380), T(380, 400), T(430, 396), T(470, 430), T(520, 520), T(540, 580, 1), T(280, 580, 1), T(290, 470)]); c.fill();
    c.fillStyle = '#36435c'; shape(c, [T(420, 398), T(470, 430), T(520, 520), T(540, 580, 1), T(470, 580, 1), T(450, 470)]); c.fill();
    c.strokeStyle = 'rgba(255,214,160,.6)'; c.lineWidth = 2; c.beginPath(); c.moveTo(330, 380); c.quadraticCurveTo(380, 402, 430, 396); c.stroke();
    // Orrin's hand out of the cloak, in Hal's
    // Hal in his shirt, a lighter shape, cutting bread on his knee
    lit(c, GREY_B, c => {
      manP(c, 'hal', 640, 280, -1, 0.1, { s: 58, depth: 4.4 });
      legSeated(c, 680, 560, 590, 490, 540, 570, 58);
      limbS(c, 610, 400, 540, 446, 14, 12); handS(c, 534, 450, 3.1, 1.4);
    });
    c.fillStyle = '#d8b07a'; c.save(); c.translate(510, 446); c.rotate(-0.2); ellipse(c, 0, 0, 14, 9); c.fill(); c.fillStyle = '#f0d8a8'; ellipse(c, 3, -2, 8, 5); c.fill(); c.restore();
    c.fillStyle = '#efc6a2'; handS(c, 474, 452, -0.1, 1.2);
    c.fillStyle = '#c8a070'; c.save(); c.translate(600, 488); c.rotate(0.3); c.fillRect(-26, -5, 52, 12); c.restore();
  },
  front(ctx, w, h, t) { embers(ctx, w, h, t, this.def || DEF.morning_hal, 500, 600, 0.9); greyFront(ctx, w, h, t); },
});

// MORNING / Jas — lying on his front with the ledger under his chin, reading out the one line; Orrin beside him
DEF.morning_jas = scene({
  zoom: 1.65, zc: [560, 440], minW: 640, bg: hushDawnBG,
  fig(c) {
    groundBand(c, 520, '#4a4a4c', 'rgba(255,255,255,.15)');
    c.fillStyle = '#5a4a44'; shape(c, [T(210, 506, 1), T(760, 500, 1), T(780, 526, 1), T(190, 530, 1)]); c.fill();
    // Orrin behind, on his side, head on his arm, facing Jas
    lit(c, GREY_B, c => {
      shape(c, [T(250, 470), T(300, 446), T(430, 438), T(540, 432), T(580, 444), T(584, 476), T(260, 480)]); c.fill();
      head(c, 626, 410, 46, 1, -0.4, { hair: 'orrin' });
      limbS(c, 590, 450, 650, 470, 12, 10);
    });
    // Jas, nearer, propped on his elbows over the ledger, ash in his curls
    lit(c, GREY_L, c => {
      shape(c, [T(230, 514), T(280, 486), T(430, 474), T(520, 462), T(560, 470), T(562, 512), T(240, 518)]); c.fill();
      head(c, 600, 424, 48, 1, 0.12, { hair: 'jas' });
      limbS(c, 548, 476, 566, 514, 12, 11); limbS(c, 566, 514, 640, 508, 11, 9); handS(c, 644, 506, 0.1, 1.15);
    });
    glowLocal(c, 600 - 0.25 * 48, 424 + 0.5 * 48, 5, '#ffd070');
    c.fillStyle = '#ece0c4'; shape(c, [T(640, 504, 1), T(678, 494, 1), T(716, 504, 1), T(712, 518, 1), T(678, 512, 1), T(644, 518, 1)]); c.fill();
    c.strokeStyle = 'rgba(70,50,40,.7)'; c.lineWidth = 1; c.beginPath(); c.moveTo(650, 506); c.lineTo(672, 502); c.stroke();
    c.fillStyle = 'rgba(210,206,200,.85)'; for (const [x, y] of [[586, 392], [604, 386], [616, 398]]) { circle(c, x, y, 1.6); c.fill(); }
  },
  front(ctx, w, h, t) { greyFront(ctx, w, h, t); },
});

// MORNING / Ilyas — asleep sitting up against a stone, spectacles halfway down; the card on his knee; Orrin easing out the pen
DEF.morning_ilyas = scene({
  zoom: 1.5, zc: [500, 400], minW: 620, bg: hushDawnBG,
  fig(c) {
    groundBand(c, 560, '#4a4a4c', 'rgba(255,255,255,.15)');
    c.fillStyle = '#6a6a6e'; shape(c, [T(220, 580, 1), T(230, 380), T(270, 330), T(330, 340), T(360, 400), T(370, 580, 1)]); c.fill();
    c.fillStyle = 'rgba(255,255,255,.12)'; shape(c, [T(232, 380), T(270, 332), T(300, 336), T(262, 384)]); c.fill();
    // Ilyas, against the stone, head dropped sideways in sleep
    lit(c, GREY_L, c => {
      manP(c, 'ilyas', 404, 300, 1, 0.42, { s: 54, depth: 4.6 });
      legSeated(c, 380, 560, 470, 470, 540, 566, 54);
      limbS(c, 420, 410, 470, 466, 12, 10); handS(c, 474, 468, 0.6, 1.2);
    });
    detailsP(c, 'ilyas', 404, 300, 1, 0.42, { s: 54, closed: 1 }, GREY_L);
    // the card on his knee
    c.fillStyle = '#f4ecd8'; c.save(); c.translate(468, 462); c.rotate(-0.55); c.fillRect(-16, -10, 32, 20); c.strokeStyle = 'rgba(60,40,30,.7)'; c.lineWidth = 1; c.beginPath(); c.moveTo(-12, -3); c.lineTo(10, -3); c.stroke(); c.restore();
    // Orrin kneeling close, taking the pen from his fingers
    lit(c, GREY_B, c => {
      manP(c, 'orrin', 640, 300, -1, 0.2, { s: 52, depth: 4 });
      legSeated(c, 680, 560, 620, 490, 560, 566, 52);
      limbS(c, 610, 410, 540, 450, 12, 10); handS(c, 534, 452, 3.0, 1.2);
    });
    c.strokeStyle = '#1a1414'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(490, 458); c.lineTo(522, 446); c.stroke();
  },
  front: greyFront,
});

// MORNING / Lucan — leaning back against Orrin's shoulder, dishevelled; reaching over to set Orrin's fingers on the spoon
DEF.morning_lucan = scene({
  zoom: 1.5, zc: [500, 400], minW: 600, bg: hushDawnBG,
  fig(c) {
    groundBand(c, 560, '#4a4a4c', 'rgba(255,255,255,.15)');
    lit(c, GREY_L, c => {
      manP(c, 'orrin', 470, 290, 1, 0.08, { s: 52, depth: 5 });
      legSeated(c, 470, 560, 560, 480, 640, 566, 52);
      limbS(c, 490, 400, 560, 440, 12, 10); handS(c, 566, 440, -0.2, 1.2);
    });
    // Lucan behind, sunk against Orrin's shoulder, hair everywhere
    lit(c, GREY_B, c => {
      pivot(c, 390, 470, 0.32, () => manP(c, 'lucan', 380, 300, 1, 0.5, { s: 50, depth: 5 }));
      limbS(c, 430, 420, 520, 452, 12, 10); handS(c, 560, 444, -0.25, 1.15);
    });
    c.save(); c.translate(380 + 0.0, 300 + 0.0); c.translate(10, 10); c.rotate(0.82); c.scale(50, 50);
    c.fillStyle = 'rgba(236,212,150,.75)'; shape(c, HAIR_P.lucan); c.fill();
    c.strokeStyle = 'rgba(236,212,150,.9)'; c.lineWidth = 0.08; c.lineCap = 'round';
    for (const [x0, y0, x1, y1] of [[-0.4, -1.2, -0.7, -1.6], [0.1, -1.4, 0.1, -1.85], [0.5, -1.2, 0.8, -1.55], [0.8, -0.9, 1.15, -1.0]]) { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); }
    c.restore();
    // the spoon and the pot between them
    c.strokeStyle = '#d8d0c0'; c.lineWidth = 3; c.beginPath(); c.moveTo(560, 440); c.lineTo(600, 486); c.stroke();
    c.fillStyle = '#2a2a2e'; ellipse(c, 640, 500, 46, 30); c.fill(); c.fillStyle = '#e8dcc4'; ellipse(c, 640, 486, 38, 9); c.fill();
  },
  front: greyFront,
});

// MORNING / Companions — five men in a knot round one burnt pot: Lucan stirring, Hal salting, Jas writing
DEF.morning_none = scene({
  zoom: 1.45, zc: [505, 420], minW: 700, bg: hushDawnBG,
  fig(c) {
    groundBand(c, 560, '#4a4a4c', 'rgba(255,255,255,.15)');
    const L = GREY_L;
    lit(c, L, c => {
      shape(c, [T(220, 900, 1), T(236, 470), T(290, 432), T(360, 420), T(420, 404), T(500, 384), T(580, 404), T(640, 422), T(710, 434), T(770, 470), T(786, 900, 1)]); c.fill();
      headFront(c, 300, 362, 44, -0.12, 'lucan', 0);
      headFront(c, 404, 330, 46, 0.06, 'ilyas', 1);
      headFront(c, 500, 296, 56, 0.02, 'hal', 1);
      headFront(c, 600, 336, 47, -0.05, 'orrin', 0);
      headFront(c, 700, 360, 44, 0.12, 'jas', 0);
    });
    // Lucan's long spoon in the pot; Hal's hand of salt over it; Jas's ledger
    c.strokeStyle = '#d8d0c0'; c.lineWidth = 4; c.beginPath(); c.moveTo(320, 440); c.lineTo(470, 540); c.stroke();
    c.fillStyle = '#1e1e22'; ellipse(c, 500, 556, 70, 40); c.fill(); c.fillStyle = '#2e2620'; ellipse(c, 500, 536, 58, 12); c.fill();
    lit(c, L, c => { limbS(c, 520, 420, 520, 480, 15, 12); handS(c, 520, 486, 1.57, 1.5); });
    c.fillStyle = 'rgba(255,255,255,.85)'; for (let i = 0; i < 8; i++) c.fillRect(512 + (i % 3) * 5, 500 + i * 4, 1.6, 1.6);
    c.fillStyle = '#ece0c4'; shape(c, [T(660, 470, 1), T(698, 462, 1), T(736, 470, 1), T(732, 494, 1), T(698, 488, 1), T(664, 494, 1)]); c.fill();
    glowLocal(c, 700 - 40, 366, 5, '#ffd070');
  },
  front(ctx, w, h, t) {
    const D = DEF.morning_none; const [x, y, k] = figXY(w, h, D, 500, 520);
    // the smoke off the burnt bottom
    for (let i = 0; i < 6; i++) { const q = (t * 0.15 + i / 6) % 1; ctx.fillStyle = `rgba(60,56,54,${0.3 * (1 - q)})`; circle(ctx, x + Math.sin(q * 5 + i) * 12 * k - q * 30 * k, y - q * 220 * k, (8 + q * 30) * k); ctx.fill(); }
    embers(ctx, w, h, t, D, 500, 596, 0.8); greyFront(ctx, w, h, t);
  },
});

// HEART / Ilyas — on the Lamp Walk, his forehead on Orrin's shoulder; across the canal the Archive, the cat on its sill
DEF.heart3_ilyas = scene({
  zoom: 1.6, zc: [500, 360], minW: 600,
  bg(c, w, h, R) {
    grad(c, w, h, [[0, '#05081a'], [0.55, '#141c44'], [0.75, '#2a2648'], [1, '#05060e']]);
    const hz = h * 0.66;
    // the Archive: a cliff of windows rising out of the lamplight
    const ax = w * 0.5, aw = Math.min(w * 0.7, 640), ah = h * 0.5;
    c.fillStyle = '#1e1e3e'; c.fillRect(ax - aw / 2, hz - ah, aw, ah + 2);
    c.beginPath(); c.moveTo(ax - aw / 2 - 10, hz - ah); c.lineTo(ax, hz - ah - aw * 0.12); c.lineTo(ax + aw / 2 + 10, hz - ah); c.fill();
    const cols = 9, rows = 6, ww = aw / cols;
    for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
      const x = ax - aw / 2 + k * ww + ww * 0.25, y = hz - ah + 20 + r * (ah - 30) / rows;
      c.fillStyle = R() < 0.55 ? '#ffc870' : '#2a2a50'; c.beginPath(); c.moveTo(x, y + 26); c.lineTo(x, y + 6); c.arc(x + ww * 0.25, y + 6, ww * 0.25, Math.PI, 0); c.lineTo(x + ww * 0.5, y + 26); c.fill();
    }
    // third floor, fourth from the left: lit, with the cat on the sill
    const cx = ax - aw / 2 + 3 * ww + ww * 0.25, cy = hz - ah + 20 + 3 * (ah - 30) / rows;
    c.fillStyle = '#ffd890'; c.beginPath(); c.moveTo(cx, cy + 26); c.lineTo(cx, cy + 6); c.arc(cx + ww * 0.25, cy + 6, ww * 0.25, Math.PI, 0); c.lineTo(cx + ww * 0.5, cy + 26); c.fill();
    c.fillStyle = '#14122a'; c.fillRect(cx - 4, cy + 26, ww * 0.5 + 8, 3);
    c.beginPath(); c.ellipse(cx + ww * 0.25, cy + 21, 7, 5, 0, 0, TAU); c.fill(); circle(c, cx + ww * 0.25 + 6, cy + 15, 3.6); c.fill();
    c.beginPath(); c.moveTo(cx + ww * 0.25 + 4, cy + 12); c.lineTo(cx + ww * 0.25 + 5, cy + 9); c.lineTo(cx + ww * 0.25 + 7, cy + 12); c.moveTo(cx + ww * 0.25 + 7, cy + 12); c.lineTo(cx + ww * 0.25 + 9, cy + 9); c.lineTo(cx + ww * 0.25 + 9.5, cy + 13); c.fill();
    c.strokeStyle = '#14122a'; c.lineWidth = 2; c.beginPath(); c.moveTo(cx + ww * 0.25 - 6, cy + 23); c.quadraticCurveTo(cx + ww * 0.25 - 14, cy + 28, cx + ww * 0.25 - 10, cy + 34); c.stroke();
    c.fillStyle = lin(c, 0, hz, 0, h, [[0, '#1a2044'], [1, '#04050c']]); c.fillRect(0, hz, w, h - hz);
    for (let i = 0; i < 40; i++) { const x = R() * w, y = hz + 4 + R() * (h - hz) * 0.5; c.fillStyle = `rgba(255,190,110,${0.12 + R() * 0.25})`; c.fillRect(x, y, 10 + R() * 30, 1.5); }
  },
  fig(c) {
    const L = { dark: '#0a0912', warm: '#ffb870', wo: [-2.4, -0.8], cool: '#8a9ad0', co: [2.2, -1] };
    // Orrin standing, facing left; Ilyas facing him, forehead come down onto his shoulder
    lit(c, BK(L), c => manP(c, 'orrin', 560, 300, -1, -0.04, { s: 54 }));
    lit(c, L, c => { pivot(c, 470, 470, 0.12, () => manP(c, 'ilyas', 486, 330, 1, 0.75, { s: 54 })); limbS(c, 500, 420, 548, 470, 13, 11); handS(c, 552, 474, 0.4, 1.3); });
    detailsP(c, 'ilyas', 486, 330, 1, 0.88, { s: 54, closed: 1 }, L);
  },
  front(ctx, w, h, t) { motes(ctx, w, h, t, 12, '#ffd08a', -4, 0.45, 1.2, 0.2, 0.75); },
});

// HEART / Jas — on the grey road, shoulder to shoulder, passing the ledger: writing instead of speaking
DEF.heart3_jas = scene({
  zoom: 1.6, zc: [500, 360], minW: 560, bg: hushDawnBG,
  fig(c) {
    const L = GREY_L;
    lit(c, GREY_B, c => manP(c, 'orrin', 560, 290, -1, 0.3, { s: 54 }));
    lit(c, L, c => {
      manP(c, 'jas', 452, 300, 1, 0.3, { s: 52 });
      limbS(c, 470, 420, 520, 450, 13, 11); handS(c, 524, 446, -0.5, 1.25);
    });
    lit(c, GREY_B, c => { limbS(c, 586, 420, 556, 460, 13, 11); handS(c, 550, 460, 3.6, 1.25); });
    glowLocal(c, 452 - 0.25 * 52, 300 + 0.5 * 52, 5, '#ffd070');
    // the ledger held open between them, the brightest thing in the grey
    c.save(); c.translate(540, 430); c.rotate(-0.15);
    c.fillStyle = '#5a3a24'; c.fillRect(-36, -4, 72, 34);
    c.fillStyle = '#f2e8d0'; shape(c, [T(-34, -2, 1), T(0, -8, 1), T(34, -2, 1), T(32, 28, 1), T(0, 22, 1), T(-32, 28, 1)]); c.fill();
    c.strokeStyle = 'rgba(60,40,30,.7)'; c.lineWidth = 1; for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(-28, 4 + k * 5); c.lineTo(-6, 1 + k * 5); c.stroke(); }
    c.beginPath(); c.moveTo(6, 4); c.lineTo(22, 6); c.stroke();
    c.restore();
    c.strokeStyle = '#1a1414'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(558, 442); c.lineTo(574, 418); c.stroke();
  },
  front: greyFront,
});

// ---- round 9 fixes
DEF.hands_lanthorn.fig = c => {
  const L = { dark: '#0a0912', warm: '#ffb870', wo: [0, -2.6], cool: '#8a9ad0', co: [2.4, 0] };
  c.fillStyle = '#05050a'; c.fillRect(200, 540, 600, 8); for (let x = 210; x < 800; x += 46) c.fillRect(x, 540, 6, 200);
  lit(c, BK(L), c => { headBack(c, 590, 262, 46, 0.1, 'hal'); backTorso(c, 590, 326, 46, 1.35); });
  lit(c, L, c => { headBack(c, 420, 300, 40, -0.08, 'orrin'); backTorso(c, 420, 356, 40, 1.0); });
  const pc = c.globalCompositeOperation; c.globalCompositeOperation = 'lighter'; glow(c, 506, 474, 70, '#ffb060', 0.55); c.globalCompositeOperation = pc;
  // arms down to the gap between them, hands clasped in the lamplight
  lit(c, BK(L), c => { limbS(c, 536, 380, 524, 460, 13, 11); handS(c, 520, 466, 2.2, 1.6); });
  lit(c, L, c => { limbS(c, 474, 396, 490, 460, 11, 9); handS(c, 492, 466, 0.9, 1.4); });
};
DEF.lucan_fall.fig = c => {
  const L = { dark: '#1c2236', cool: '#ffffff', co: [-2, -2.6], warm: null };
  const LB = Object.assign({}, L, { dark: '#323a56' });
  c.fillStyle = '#dfe4ee'; shape(c, [T(-200, 560, 1), T(790, 560, 1), T(820, 900, 1), T(-200, 900, 1)]); c.fill();
  c.fillStyle = '#56607a'; c.fillRect(-200, 540, 1000, 6); for (let x = -180; x < 800; x += 60) c.fillRect(x, 540, 5, 24);
  c.fillStyle = '#2a3048'; c.beginPath(); c.moveTo(790, 560); c.lineTo(880, 900); c.lineTo(1200, 900); c.lineTo(1200, 560); c.fill();
  // Orrin, sitting where he fell
  lit(c, LB, c => { manP(c, 'orrin', 380, 300, 1, 0.12, { s: 54, depth: 5 }); });
  // Lucan, lying back across him: shoulders on Orrin's chest, body and legs out along the stone
  lit(c, L, c => {
    shape(c, [T(400, 410), T(450, 392), T(500, 404), T(600, 470), T(640, 530), T(630, 566, 1), T(470, 566, 1), T(420, 480)]); c.fill();
    limbS(c, 600, 520, 720, 540, 19, 16); limbS(c, 720, 540, 800, 520, 16, 13);
    shape(c, [T(796, 506), T(818, 498), T(826, 512, 1), T(800, 530, 1)]); c.fill();
    collar(c, 446, 404, 46, 1, 'high');
    head(c, 452, 340, 48, 1, -0.95, { hair: 'lucan' });
    limbS(c, 520, 440, 580, 500, 12, 10); handS(c, 584, 504, 0.5, 1.2);
  });
  // Orrin's arm across him, fist still in his coat
  lit(c, LB, c => { limbS(c, 410, 410, 470, 470, 13, 11); limbS(c, 470, 470, 540, 468, 11, 9); handS(c, 546, 466, 0.0, 1.3); });
  c.save(); c.translate(452, 340); c.rotate(-0.95); c.scale(48, 48); c.fillStyle = 'rgba(236,212,150,.8)'; shape(c, HAIR_P.lucan); c.fill();
  c.fillStyle = '#ffffff'; for (const [x, y] of [[-0.5, -1.0], [0.1, -1.3], [0.5, -1.1], [-0.2, -0.8], [0.3, -0.95]]) { circle(c, x, y, 0.06); c.fill(); }
  c.restore();
};
DEF.morning_jas.zoom = 1.6; DEF.morning_jas.zc = [520, 420];
DEF.morning_jas.fig = c => {
  groundBand(c, 530, '#4a4a4c', 'rgba(255,255,255,.15)');
  c.fillStyle = '#5a4a44'; shape(c, [T(200, 516, 1), T(780, 510, 1), T(800, 536, 1), T(180, 540, 1)]); c.fill();
  // Orrin, sitting up on one arm behind him, just woken
  lit(c, GREY_B, c => {
    manP(c, 'orrin', 420, 300, 1, 0.12, { s: 50, depth: 4.2 });
    limbS(c, 400, 410, 360, 500, 12, 10); handS(c, 356, 506, 1.7, 1.2);
    shape(c, [T(300, 470), T(420, 470), T(520, 500), T(540, 524, 1), T(290, 524, 1)]); c.fill();
  });
  // Jas, lying on his front in front of him, propped over the ledger, ash in his curls
  lit(c, GREY_L, c => {
    shape(c, [T(240, 524), T(290, 494), T(440, 482), T(530, 470), T(570, 478), T(572, 520), T(250, 528)]); c.fill();
    head(c, 610, 434, 48, 1, 0.12, { hair: 'jas' });
    limbS(c, 558, 484, 574, 520, 12, 11); limbS(c, 574, 520, 650, 516, 11, 9); handS(c, 654, 514, 0.1, 1.15);
  });
  glowLocal(c, 610 - 0.25 * 48, 434 + 0.5 * 48, 5, '#ffd070');
  c.fillStyle = '#ece0c4'; shape(c, [T(650, 512, 1), T(688, 502, 1), T(726, 512, 1), T(722, 526, 1), T(688, 520, 1), T(654, 526, 1)]); c.fill();
  c.strokeStyle = 'rgba(70,50,40,.7)'; c.lineWidth = 1; c.beginPath(); c.moveTo(660, 514); c.lineTo(682, 510); c.stroke();
  c.fillStyle = 'rgba(210,206,200,.85)'; for (const [x, y] of [[596, 402], [614, 396], [626, 408]]) { circle(c, x, y, 1.6); c.fill(); }
};
DEF.morning_lucan.fig = c => {
  groundBand(c, 560, '#4a4a4c', 'rgba(255,255,255,.15)');
  // Lucan behind, slumped against Orrin's shoulder, hair everywhere
  lit(c, GREY_B, c => { manP(c, 'lucan', 418, 318, 1, 0.55, { s: 50, depth: 5 }); limbS(c, 450, 430, 520, 456, 12, 10); handS(c, 558, 446, -0.25, 1.15); });
  c.save(); c.translate(418, 318); c.rotate(0.55); c.scale(50, 50);
  c.fillStyle = 'rgba(236,212,150,.8)'; shape(c, HAIR_P.lucan); c.fill();
  c.strokeStyle = 'rgba(236,212,150,.9)'; c.lineWidth = 0.08; c.lineCap = 'round';
  for (const [x0, y0, x1, y1] of [[-0.4, -1.2, -0.7, -1.6], [0.1, -1.4, 0.1, -1.85], [0.5, -1.2, 0.8, -1.55], [-0.9, -0.6, -1.25, -0.85]]) { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); }
  c.restore();
  lit(c, GREY_L, c => {
    manP(c, 'orrin', 500, 290, 1, 0.06, { s: 52, depth: 5 });
    legSeated(c, 500, 560, 580, 480, 650, 566, 52);
    limbS(c, 520, 400, 566, 440, 12, 10); handS(c, 570, 440, -0.2, 1.2);
  });
  lit(c, GREY_B, c => handS(c, 562, 432, -0.25, 1.1));
  c.strokeStyle = '#d8d0c0'; c.lineWidth = 3; c.beginPath(); c.moveTo(574, 440); c.lineTo(612, 488); c.stroke();
  c.fillStyle = '#2a2a2e'; ellipse(c, 660, 504, 46, 30); c.fill(); c.fillStyle = '#e8dcc4'; ellipse(c, 660, 490, 38, 9); c.fill();
};
DEF.heart3_ilyas.fig = c => {
  const L = { dark: '#0a0912', warm: '#ffb870', wo: [-2.4, -0.8], cool: '#8a9ad0', co: [2.2, -1] };
  lit(c, Object.assign({}, L, { dark: '#1c1a2e' }), c => manP(c, 'orrin', 590, 296, -1, -0.04, { s: 54 }));
  lit(c, L, c => { manP(c, 'ilyas', 470, 324, 1, 0.82, { s: 54 }); limbS(c, 490, 420, 560, 470, 13, 11); handS(c, 564, 474, 0.4, 1.3); });
  detailsP(c, 'ilyas', 470, 324, 1, 0.82, { s: 54, closed: 1 }, L);
};
DEF.heart3_jas.fig = c => {
  const L = GREY_L;
  // walking side by side, both facing on down the road; Jas nearer, holding the open ledger up for him
  lit(c, GREY_B, c => manP(c, 'orrin', 520, 280, 1, 0.22, { s: 52 }));
  lit(c, L, c => {
    manP(c, 'jas', 430, 300, 1, 0.18, { s: 52 });
    limbS(c, 450, 420, 520, 444, 13, 11); limbS(c, 520, 444, 560, 420, 11, 9); handS(c, 564, 416, -0.6, 1.2);
  });
  glowLocal(c, 430 - 0.25 * 52, 300 + 0.5 * 52, 5, '#ffd070');
  c.save(); c.translate(584, 404); c.rotate(-0.25);
  c.fillStyle = '#5a3a24'; c.fillRect(-36, -4, 72, 34);
  c.fillStyle = '#f2e8d0'; shape(c, [T(-34, -2, 1), T(0, -8, 1), T(34, -2, 1), T(32, 28, 1), T(0, 22, 1), T(-32, 28, 1)]); c.fill();
  c.strokeStyle = 'rgba(60,40,30,.7)'; c.lineWidth = 1; for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(-28, 4 + k * 5); c.lineTo(-6, 1 + k * 5); c.stroke(); }
  c.beginPath(); c.moveTo(6, 4); c.lineTo(22, 6); c.stroke();
  c.restore();
  // Orrin's hand with the pencil, reaching to write under his line
  lit(c, GREY_B, c => { limbS(c, 560, 400, 600, 430, 12, 10); handS(c, 604, 432, 0.5, 1.15); });
  c.strokeStyle = '#1a1414'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(610, 438); c.lineTo(622, 418); c.stroke();
};
DEF.morning_jas.minW = 720;


// ================================================================ round 10: text-true fixes
// the Last Bell rung open, per route: Orrin at the rope and whoever holds his name
const BELL_PARTNER = { hal: ['hal', 26, 1.35], jas: ['jas', 22, 1.0], ilyas: ['ilyas', 23, 1.0], lucan: ['lucan', 23, 1.05] };
function bellFig(who) {
  return c => {
    const L = { dark: '#0a0810', warm: '#fff0c8', wo: [0, -2.4], cool: '#c8b0ff', co: [-2, 0] };
    const L2 = { dark: '#1a141e', warm: '#ffe6a8', wo: [0, -2.4], cool: '#ffd890', co: [2, 0] };
    c.strokeStyle = 'rgba(255,240,200,.9)'; c.lineWidth = 2.2; c.beginPath(); c.moveTo(500, 330); c.lineTo(500, 600); c.stroke();
    const pc = c.globalCompositeOperation; c.globalCompositeOperation = 'lighter'; c.strokeStyle = 'rgba(255,230,180,.25)'; c.lineWidth = 7; c.beginPath(); c.moveTo(500, 330); c.lineTo(500, 600); c.stroke(); c.globalCompositeOperation = pc;
    if (who === 'none') {
      // four men round him, four hands on the rope above and below his
      const men = [['lucan', 430, 486, 22, 1.0, -0.12, 452], ['jas', 448, 508, 20, 0.9, 0.1, 500], ['ilyas', 560, 500, 22, 0.95, -0.08, 490], ['hal', 546, 462, 26, 1.35, 0.06, 436]];
      for (const [hs, x, y, sz, b, tilt, hy] of men) {
        const Lm = Object.assign({}, L2, { dark: hs === 'hal' ? '#16101a' : hs === 'jas' ? '#1e1820' : '#241c26' });
        lit(c, Lm, c => {
          headBack(c, x, y, sz, tilt, hs);
          backTorso(c, x, y + sz * 1.9, sz, b, 6);
          const sx = x + (x < 500 ? 0.9 : -0.9) * sz * b, sy = y + sz * 2.4;
          limbS(c, sx, sy, (sx + 500) / 2, (sy + hy) / 2 + 6, 5.5, 4.6); limbS(c, (sx + 500) / 2, (sy + hy) / 2 + 6, 500 + (x < 500 ? -4 : 4), hy, 4.6, 4);
          handS(c, 500 + (x < 500 ? -6 : 6), hy, x < 500 ? -0.3 : Math.PI + 0.3, 0.62);
        });
      }
      lit(c, L, c => {
        headBack(c, 486, 494, 22, 0.04, 'orrin');
        shape(c, [T(462, 534), T(486, 526), T(510, 534), T(520, 640, 1), T(452, 640, 1)]); c.fill();
        limbS(c, 468, 538, 494, 474, 6, 5); limbS(c, 506, 538, 500, 466, 6, 5);
        handS(c, 497, 472, -1.55, 0.58); handS(c, 501, 464, -1.6, 0.58);
      });
      return;
    }
    const [hs, sz, b] = BELL_PARTNER[who] || BELL_PARTNER.hal;
    lit(c, L2, c => { headBack(c, 538, 494 - sz * 0.95, sz, -0.18, hs); backTorso(c, 538, 494 - sz * 0.95 + sz * 1.9, sz, b, 6); });
    lit(c, L, c => {
      headBack(c, 486, 494, 22, 0.04, 'orrin');
      shape(c, [T(462, 534), T(486, 526), T(510, 534), T(520, 640, 1), T(452, 640, 1)]); c.fill();
      limbS(c, 468, 538, 492, 478, 6, 5); limbS(c, 506, 538, 500, 462, 6, 5);
      handS(c, 494, 474, -1.55, 0.6); handS(c, 499, 458, -1.6, 0.6);
    });
    lit(c, L2, c => { limbS(c, 548, 512, 526, 470, 7, 6); limbS(c, 526, 470, 506, 452, 6, 5); handS(c, 504, 450, -2.6, 0.7, 0.4); });
  };
}
for (const who of ['jas', 'ilyas', 'lucan', 'none']) DEF['bell_open_' + who] = Object.assign({}, DEF.bell_open, { fig: bellFig(who) });
DEF.bell_open.fig = bellFig('hal');

// KISS / Ilyas — two branches: spectacles left on (the frames knock your cheekbone) or lifted away
function kissIlyas(off) {
  return kissScene((c, L) => {
    lit(c, BK(L), c => manP(c, 'ilyas', 556, 300, -1, 0.04));
    lit(c, L, c => {
      manP(c, 'orrin', 450, 306, 1, -0.06);
      limbS(c, 468, 424, 520, 462, 14, 12); limbS(c, 520, 462, 560, 368, 12, 10);
      handS(c, 558, 364, -1.35, 1.5, 1);
    });
    lit(c, BK(L), c => { limbS(c, 572, 430, 528, 476, 13, 11); handS(c, 520, 470, -2.6, 1.4); });
    detailsP(c, 'ilyas', 556, 300, -1, 0.04, { closed: 1, noGlasses: off }, L);
    detailsP(c, 'orrin', 450, 306, 1, -0.06, { closed: 1 }, L);
    if (off) { // the spectacles, folded, in Orrin's other hand at his side
      c.strokeStyle = 'rgba(255,214,160,.9)'; c.lineWidth = 1.6; for (const dx of [0, 13]) { c.beginPath(); ellS(c, 418 + dx, 440, 6, 5, 0, 0, TAU); c.stroke(); }
      glowLocal(c, 420, 436, 6, '#fff0d0');
    }
  });
}
DEF.kiss_ilyas = kissIlyas(false);
DEF.kiss_ilyas_off = kissIlyas(true);

// EVE / Ilyas — foreheads together; spectacles off (in Orrin's breast pocket), his hair let down; a stub of candle
DEF.eve_ilyas = mouthScene(c => {
  const L = MOUTH_L;
  lit(c, L, c => pivot(c, 440, 420, 0.12, () => manP(c, 'orrin', 440, 286, 1, 0.44, { s: 66 })));
  lit(c, BK(L), c => pivot(c, 578, 420, -0.12, () => manP(c, 'ilyas', 576, 286, -1, 0.42, { s: 66, hair: 'ilyas_loose' })));
  // Orrin's hand in the loosened hair at the back of his neck
  lit(c, L, c => { limbS(c, 470, 420, 560, 372, 15, 12); limbS(c, 560, 372, 620, 330, 12, 10); handS(c, 624, 326, -0.6, 1.4); });
  // the spectacles' glint in Orrin's breast pocket
  glowLocal(c, 468, 434, 6, '#fff0d0');
  c.strokeStyle = 'rgba(255,220,170,.85)'; c.lineWidth = 1.4; c.beginPath(); ellS(c, 466, 438, 5, 4, 0, 0, TAU); c.stroke();
  detailsP(c, 'ilyas', 576, 286, -1, 0.42, { closed: 1, s: 66, noGlasses: true }, L);
  detailsP(c, 'orrin', 440, 286, 1, 0.44, { closed: 1, s: 66 }, L);
}, (ctx, w, h, t, D) => {
  // a stub of candle on the rock
  const [x, y, k] = figXY(w, h, D, 330, 520);
  ctx.fillStyle = '#e8dcc4'; ctx.fillRect(x - 4 * k, y - 16 * k, 8 * k, 16 * k);
  const pc = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter';
  glow(ctx, x, y - 22 * k, 90 * k * (0.92 + 0.08 * Math.sin(t * 9)), '#ffb060', 0.5); glow(ctx, x, y - 22 * k, 7 * k, '#fff2c0', 0.95, 1);
  ctx.globalCompositeOperation = pc;
}, 1.5, [510, 360]);

// MORNING / Ilyas — asleep sitting up against a stone, spectacles halfway down, card on his knee;
// Orrin kneeling beside him easing the pen from his fingers. Smaller zoom so knee and card clear the box.
DEF.morning_ilyas = scene({
  zoom: 1.35, zc: [500, 320], minW: 640, bg: hushDawnBG,
  fig(c) {
    groundBand(c, 520, '#4a4a4c', 'rgba(255,255,255,.15)');
    c.fillStyle = '#6a6a6e'; shape(c, [T(250, 540, 1), T(256, 330), T(296, 270), T(360, 282), T(392, 350), T(400, 540, 1)]); c.fill();
    c.fillStyle = 'rgba(255,255,255,.14)'; shape(c, [T(258, 330), T(296, 272), T(326, 276), T(288, 334)]); c.fill();
    // Ilyas, back to the stone, knees up, head dropped sideways in sleep
    lit(c, GREY_L, c => {
      manP(c, 'ilyas', 430, 270, 1, 0.5, { s: 46, depth: 3.6 });
      legSeated(c, 420, 516, 510, 420, 560, 520, 50);
      limbS(c, 444, 368, 494, 420, 11, 9); handS(c, 498, 422, 0.5, 1.0);
    });
    c.save(); c.translate(430, 270); c.rotate(0.5); c.scale(46, 46);
    c.strokeStyle = 'rgba(255,214,160,.9)'; c.lineWidth = 0.05; c.beginPath(); c.ellipse(0.66, 0.08, 0.15, 0.12, 0, 0, TAU); c.stroke(); c.beginPath(); c.moveTo(0.5, 0.06); c.lineTo(-0.1, -0.05); c.stroke();
    c.strokeStyle = 'rgba(255,214,160,.5)'; c.lineWidth = 0.035; c.beginPath(); c.moveTo(0.5, -0.14); c.quadraticCurveTo(0.6, -0.1, 0.7, -0.14); c.stroke();
    c.restore();
    // the index card on his raised knee, with its one line
    c.save(); c.translate(500, 410); c.rotate(-0.5); c.fillStyle = '#f4ecd8'; c.fillRect(-18, -11, 36, 22); c.strokeStyle = 'rgba(60,40,30,.75)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(-13, -4); c.lineTo(11, -4); c.moveTo(-13, 2); c.lineTo(2, 2); c.stroke(); c.restore();
    // Orrin kneeling beside him, reaching for the pen in his fingers
    lit(c, GREY_B, c => {
      manP(c, 'orrin', 640, 262, -1, 0.22, { s: 46, depth: 3.6 });
      legSeated(c, 680, 516, 610, 460, 560, 520, 48);
      limbS(c, 610, 360, 550, 410, 11, 9); handS(c, 544, 414, 2.9, 1.05);
    });
    c.strokeStyle = '#1a1414'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(508, 424); c.lineTo(538, 410); c.stroke();
  },
  front: greyFront,
});

// MORNING / Companions — five separate men round the burnt pot, gaps between them, varied heights and values
DEF.morning_none = scene({
  zoom: 1.25, zc: [500, 360], minW: 720, bg: hushDawnBG,
  fig(c) {
    groundBand(c, 540, '#4a4a4c', 'rgba(255,255,255,.15)');
    const men = [
      ['lucan', 270, 300, 40, 0.95, '#3a3034', -0.1], ['ilyas', 382, 288, 42, 0.92, '#2e2628', 0.06],
      ['hal', 500, 250, 50, 1.35, '#221c1e', 0.02], ['orrin', 616, 290, 42, 1.0, '#2a2224', -0.06], ['jas', 728, 304, 40, 0.88, '#362e30', 0.12],
    ];
    for (const [hs, x, y, s, b, dark, tilt] of men) {
      const L = Object.assign({}, GREY_L, { dark });
      lit(c, L, c => {
        headFront(c, x, y, s, tilt, hs, hs === 'hal' || hs === 'ilyas');
        c.save(); c.translate(x, y + s * 1.9); c.scale(s, s);
        shape(c, [T(-0.5, -0.2), T(0.5, -0.2), T(0.9 * b, 0.12), T(1.32 * b, 0.55), T(1.38 * b, 1.6), T(1.2 * b, 6, 1), T(-1.2 * b, 6, 1), T(-1.38 * b, 1.6), T(-1.32 * b, 0.55), T(-0.9 * b, 0.12)]); c.fill();
        c.restore();
      });
    }
    // the pot over the embers, Lucan's long spoon, Hal's hand of salt, Jas's ledger
    c.fillStyle = '#1a1a1e'; ellipse(c, 500, 470, 62, 34); c.fill(); c.fillStyle = '#2e2620'; ellipse(c, 500, 450, 52, 11); c.fill();
    c.strokeStyle = '#d8d0c0'; c.lineWidth = 4; c.beginPath(); c.moveTo(300, 390); c.lineTo(478, 456); c.stroke();
    lit(c, Object.assign({}, GREY_L, { dark: '#221c1e' }), c => { limbS(c, 528, 360, 520, 402, 11, 9); handS(c, 520, 406, 1.57, 1.1); });
    c.fillStyle = 'rgba(255,255,255,.85)'; for (let i = 0; i < 8; i++) c.fillRect(514 + (i % 3) * 4, 420 + i * 3.5, 1.5, 1.5);
    c.fillStyle = '#ece0c4'; shape(c, [T(690, 400, 1), T(724, 392, 1), T(758, 400, 1), T(754, 420, 1), T(724, 414, 1), T(694, 420, 1)]); c.fill();
    glowLocal(c, 728 - 38, 310, 5, '#ffd070');
  },
  front(ctx, w, h, t) {
    const D = DEF.morning_none; const [x, y, k] = figXY(w, h, D, 500, 440);
    for (let i = 0; i < 6; i++) { const q = (t * 0.15 + i / 6) % 1; ctx.fillStyle = `rgba(60,56,54,${0.3 * (1 - q)})`; circle(ctx, x + Math.sin(q * 5 + i) * 12 * k - q * 30 * k, y - q * 200 * k, (8 + q * 26) * k); ctx.fill(); }
    embers(ctx, w, h, t, D, 500, 500, 0.8); greyFront(ctx, w, h, t);
  },
});

DEF.epi_hal.lift = 0.06; DEF.vigil.lift = 0.05; DEF.kiss_jas.lift = 0.03;

// ================================================================ round 11: endings read-through
// a separate front-facing seated man: head and shoulders, his own rim light and value
function bustF(c, L, hs, x, y, s, b, dark, tilt = 0, beard = 0) {
  lit(c, Object.assign({}, L, { dark }), c => {
    headFront(c, x, y, s, tilt, hs, beard);
    c.save(); c.translate(x, y + s * 1.9); c.scale(s, s);
    shape(c, [T(-0.5, -0.2), T(0.5, -0.2), T(0.9 * b, 0.12), T(1.32 * b, 0.55), T(1.38 * b, 1.6), T(1.2 * b, 6, 1), T(-1.2 * b, 6, 1), T(-1.38 * b, 1.6), T(-1.32 * b, 0.55), T(-0.9 * b, 0.12)]); c.fill();
    c.restore();
  });
}
function greyStreaks(c, x, y, s) { c.strokeStyle = 'rgba(220,214,204,.75)'; c.lineWidth = 1.4; for (const [a, b2, d, e] of [[-0.8, -0.4, -0.86, 0.1], [0.8, -0.4, 0.86, 0.1], [-0.3, 0.6, -0.25, 0.95], [0.3, 0.6, 0.25, 0.95]]) { c.beginPath(); c.moveTo(x + a * s, y + b2 * s); c.lineTo(x + d * s, y + e * s); c.stroke(); } }

// EPI / Hal — the Brandt kitchen: four at the table (Maren, Edric, Hal out of his plate, Orrin in the chair);
// the grey-blue cloak hung on the peg by the door
DEF.epi_hal.fig = c => {
  const L = DAY_L;
  // the cloak on its peg at the right
  c.fillStyle = '#3a2618'; c.fillRect(820, 210, 26, 8);
  c.fillStyle = '#4a5a7c'; shape(c, [T(826, 214), T(846, 216), T(864, 300), T(872, 420, 1), T(806, 420, 1), T(812, 300)]); c.fill();
  c.fillStyle = '#36435c'; shape(c, [T(838, 216), T(846, 216), T(864, 300), T(872, 420, 1), T(846, 420, 1), T(848, 300)]); c.fill();
  c.strokeStyle = 'rgba(255,226,176,.5)'; c.lineWidth = 2; c.beginPath(); c.moveTo(812, 300); c.lineTo(806, 418); c.stroke();
  // Maren at the head of the table (an old man, grey plait pinned up), Edric greying and thin, Hal huge in his shirt, Orrin
  bustF(c, L, 'bald', 250, 300, 44, 1.05, '#3a2a24', 0.06, 1);
  c.fillStyle = '#7e7a74'; for (let k = 0; k < 3; k++) { circle(c, 250 + 40, 300 - 6 + k * 7, 6); c.fill(); }
  c.strokeStyle = '#3e3e44'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(278, 290); c.lineTo(304, 304); c.stroke();
  bustF(c, L, 'hal', 380, 286, 46, 0.95, '#2e2220', -0.05, 1); greyStreaks(c, 380, 286, 46);
  bustF(c, L, 'hal', 512, 252, 56, 1.4, '#241a18', 0.03, 1);
  c.fillStyle = 'rgba(232,220,196,.5)'; shape(c, [T(512 - 22, 252 + 106), T(512 + 22, 252 + 106), T(512 + 10, 252 + 150, 1), T(512 - 10, 252 + 150, 1)]); c.fill();
  bustF(c, L, 'orrin', 640, 290, 46, 1.0, '#30241e', -0.08, 0);
  // the table, the good plates, the bread, Edric's pewter spoon set square
  c.fillStyle = '#8a5a34'; c.fillRect(120, 410, 640, 26); c.fillStyle = '#6a4226'; c.fillRect(120, 436, 640, 14);
  c.fillStyle = '#f2e8d4'; for (const x of [250, 380, 512, 640]) { ellipse(c, x, 414, 22, 5); c.fill(); }
  c.fillStyle = '#c8ccd4'; c.fillRect(404, 410, 3, 12);
  c.fillStyle = '#d8a050'; ellipse(c, 450, 404, 34, 11); c.fill(); c.fillStyle = '#fff0c8'; ellipse(c, 444, 400, 14, 4); c.fill();
  // their hands at the table's near edge: two large, two scarred
  c.fillStyle = '#7a4c2c'; c.fillRect(420, 450, 300, 30);
  skinHand(c, 560, 452, -0.1, 2.0, '#efc6a2', 1); skinHand(c, 634, 458, 3.0, 2.0, '#efc6a2', 1);
  skinHand(c, 548, 446, 0.15, 2.7, '#d8a27c'); skinHand(c, 646, 446, 2.95, 2.7, '#d8a27c');
};
DEF.epi_hal.zoom = 1.3; DEF.epi_hal.zc = [480, 360]; DEF.epi_hal.minW = 700; DEF.epi_hal.lift = 0.04;

// EPI / Companions — Tam's kitchen table seats four; seven men round it, Lucan on a flour barrel;
// exactly seven little bells strung from the beam
DEF.epi_none.bg = (c, w, h) => {
  grad(c, w, h, [[0, '#4a2a1c'], [0.7, '#6a3a24'], [1, '#2a160e']]);
  c.save(); toStage(c, w, h);
  c.strokeStyle = 'rgba(0,0,0,.2)'; c.lineWidth = 1; for (let y = -100; y < 700; y += 16) for (let x = ((y / 16) % 2) * 20 - 300; x < 1300; x += 40) c.strokeRect(x, y, 40, 16);
  c.fillStyle = rad(c, 900, 460, 0, 360, [[0, 'rgba(255,160,60,.6)'], [1, 'rgba(255,110,40,0)']]); c.fillRect(400, 100, 900, 700);
  windowLight(c, 70, 120, 120, 150, lin(c, 0, 120, 0, 270, [[0, '#a8c4e0'], [1, '#ffe8c0']]));
  c.fillStyle = '#3a2214'; c.fillRect(-200, 50, 1400, 24);
  for (let i = 0; i < 7; i++) {
    const x = 230 + i * 90, l = 34 + (i % 3) * 12;
    c.strokeStyle = '#2a1810'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, 74); c.lineTo(x, 74 + l); c.stroke();
    c.fillStyle = ['#d8a050', '#c08a4a', '#e8b860'][i % 3]; c.beginPath(); c.moveTo(x - 3, 74 + l); c.bezierCurveTo(x - 12, 76 + l, x - 10, 92 + l, x - 15, 100 + l); c.quadraticCurveTo(x, 104 + l, x + 15, 100 + l); c.bezierCurveTo(x + 10, 92 + l, x + 12, 76 + l, x + 3, 74 + l); c.fill();
    c.fillStyle = 'rgba(255,240,200,.6)'; c.fillRect(x - 8, 82 + l, 2, 12);
  }
  c.restore();
};
DEF.epi_none.fig = c => {
  const L = { dark: '#20120e', warm: '#ffb870', wo: [2.8, 0.6], cool: '#ffe0b0', co: [-2, -2] };
  // Orrin in the bad chair by the window; Tam; Edric at Hal's elbow; Hal; Jas; Ilyas; Lucan up on his flour barrel
  bustF(c, L, 'orrin', 178, 320, 40, 0.95, '#2c1a14', -0.06, 0);
  bustF(c, L, 'bald', 284, 304, 46, 1.25, '#24140e', 0.04, 1);
  bustF(c, L, 'hal', 392, 296, 42, 0.95, '#2e1c16', -0.04, 1); greyStreaks(c, 392, 296, 42);
  bustF(c, L, 'hal', 494, 262, 52, 1.35, '#1e100c', 0.03, 1);
  bustF(c, L, 'jas', 600, 300, 40, 0.88, '#2a1812', 0.1, 0);
  bustF(c, L, 'ilyas', 700, 294, 42, 0.92, '#32201a', -0.06, 1);
  c.fillStyle = '#5a3a24'; c.fillRect(772, 330, 56, 120); c.fillStyle = '#7a5434'; c.fillRect(768, 330, 64, 8); c.fillRect(768, 400, 64, 6);
  bustF(c, L, 'lucan', 800, 218, 40, 0.95, '#2a1812', 0.12, 0);
  // the too-small table, crowded with bowls and seven bells
  c.fillStyle = '#7a4a2a'; c.fillRect(300, 420, 300, 18); c.fillStyle = '#5a3420'; c.fillRect(316, 438, 8, 70); c.fillRect(576, 438, 8, 70);
  c.fillStyle = '#e8dcc4'; for (const x of [320, 362, 404, 446, 488, 530, 572]) { c.fillRect(x, 406, 16, 14); }
  c.fillStyle = '#3a3a40'; ellipse(c, 450, 404, 14, 10); c.fill();
};
DEF.epi_none.zoom = 1.25; DEF.epi_none.zc = [500, 330]; DEF.epi_none.minW = 760; DEF.epi_none.lift = 0.02;

// EPI / Lucan — the Highchoir at morning office: Lucan lounging in the master's stall, legs out,
// one elbow on the arm-rest, spine like a question mark; novices in the rows behind trying not to look
DEF.epi_lucan.bg = (c, w, h) => {
  grad(c, w, h, [[0, '#efe6da'], [0.7, '#d8ccbc'], [1, '#7a5a40']]);
  c.save(); toStage(c, w, h);
  // a tall window of cloud and peaks behind the stalls
  const x = 380, y = -60, ww = 240, wh = 360;
  c.save(); c.beginPath(); c.moveTo(x, y + wh); c.lineTo(x, y + ww / 2); c.arc(x + ww / 2, y + ww / 2, ww / 2, Math.PI, 0); c.lineTo(x + ww, y + wh); c.closePath(); c.clip();
  c.fillStyle = lin(c, 0, y, 0, y + wh, [[0, '#7aa0e0'], [0.6, '#f2d8c8'], [1, '#fff4e0']]); c.fillRect(x, y, ww, wh);
  c.fillStyle = '#a8b4d8'; c.beginPath(); c.moveTo(x, y + wh * 0.7); for (let i = 0; i <= 10; i++) c.lineTo(x + i * ww / 10, y + wh * 0.62 - Math.abs(Math.sin(i * 1.1)) * 50); c.lineTo(x + ww, y + wh); c.lineTo(x, y + wh); c.fill();
  c.fillStyle = '#ffffff'; for (let i = 0; i < 5; i++) { circle(c, x + i * ww / 4, y + wh * 0.82, 30); c.fill(); } c.fillRect(x, y + wh * 0.82, ww, wh);
  c.restore();
  c.strokeStyle = '#8a6a4a'; c.lineWidth = 10; c.beginPath(); c.moveTo(x, y + wh); c.lineTo(x, y + ww / 2); c.arc(x + ww / 2, y + ww / 2, ww / 2, Math.PI, 0); c.lineTo(x + ww, y + wh); c.stroke();
  // the rows of choir stalls behind, novices' heads above the desks
  for (const [ry, n, s] of [[330, 9, 18], [380, 8, 22]]) {
    c.fillStyle = '#6a4a32'; c.fillRect(-100, ry, 1200, 50); c.fillStyle = '#7a5a40'; c.fillRect(-100, ry, 1200, 6);
    c.fillStyle = 'rgba(60,44,40,.75)'; for (let i = 0; i < n; i++) { const hx = 80 + i * (840 / n) + (ry % 7) * 3; circle(c, hx, ry - s * 0.8, s * 0.6); c.fill(); c.fillRect(hx - s * 0.7, ry - s * 0.3, s * 1.4, s * 0.4); }
  }
  c.restore();
};
DEF.epi_lucan.fig = c => {
  const L = { dark: '#2a2026', warm: '#fff4d8', wo: [0, -2.6], cool: '#ffe8c0', co: [2.4, 0] };
  // the master's stall: a carved seat with a high back and an arm-rest
  c.fillStyle = '#4a3020'; c.fillRect(300, 250, 30, 300); c.fillRect(300, 462, 330, 28); c.fillRect(600, 400, 26, 150); c.fillRect(560, 396, 90, 14);
  c.fillStyle = '#6a4a30'; c.fillRect(300, 250, 30, 6); c.beginPath(); c.moveTo(296, 250); c.lineTo(315, 220); c.lineTo(334, 250); c.fill();
  lit(c, L, c => {
    // slumped low in the seat, shoulders down against the back, spine curved like a question mark
    pivot(c, 380, 470, -0.42, () => manP(c, 'lucan', 372, 330, 1, 0.3, { s: 50, depth: 3.4 }));
    // legs straight out and crossed at the ankle
    limbS(c, 410, 470, 560, 520, 18, 15); limbS(c, 560, 520, 700, 540, 15, 12);
    limbS(c, 410, 480, 560, 530, 17, 14); limbS(c, 560, 530, 690, 552, 14, 12);
    shape(c, [T(692, 528), T(722, 532), T(724, 548, 1), T(692, 552, 1)]); c.fill();
    // one elbow on the arm-rest, chin on the knuckles of the other hand? no: hand hanging loose
    limbS(c, 470, 420, 560, 396, 13, 11); limbS(c, 560, 396, 590, 430, 11, 9); handS(c, 592, 436, 1.4, 1.1);
  });
};
DEF.epi_lucan.zoom = 1.3; DEF.epi_lucan.zc = [500, 380]; DEF.epi_lucan.minW = 640;
DEF.epi_lucan.fig = c => {
  const L = { dark: '#2a2026', warm: '#fff4d8', wo: [0, -2.6], cool: '#ffe8c0', co: [2.4, 0] };
  groundBand(c, 524, '#6a5040', 'rgba(255,240,210,.25)');
  // the master's stall in profile: high carved back, the seat
  c.fillStyle = '#4a3020'; c.fillRect(290, 210, 34, 316); c.fillRect(290, 452, 210, 22);
  c.fillStyle = '#6a4a30'; c.fillRect(290, 210, 34, 6); c.beginPath(); c.moveTo(286, 210); c.lineTo(307, 176); c.lineTo(328, 210); c.fill();
  c.fillRect(470, 474, 18, 50);
  lit(c, L, c => {
    // slumped low and back, spine curved like a question mark
    pivot(c, 380, 452, -0.42, () => manP(c, 'lucan', 386, 196, 1, 0.42, { s: 50, depth: 3.4 }));
    // legs straight out, crossed at the ankle
    legSeated(c, 392, 452, 530, 466, 660, 516, 50);
    legSeated(c, 400, 458, 536, 476, 650, 520, 48);
  });
  // the arm-rest in front, and his elbow planted on it, forearm hanging loose over the end
  c.fillStyle = '#5a3a26'; c.fillRect(420, 404, 110, 14); c.fillRect(508, 404, 14, 50);
  c.fillStyle = '#7a5a3c'; c.fillRect(420, 404, 110, 3);
  lit(c, L, c => { limbS(c, 360, 330, 470, 400, 13, 11); limbS(c, 470, 400, 540, 438, 11, 9); handS(c, 544, 444, 1.0, 1.1); });
  c.save(); c.translate(380, 452); c.rotate(-0.42); c.translate(-380, -452); c.translate(386, 196); c.rotate(0.42); c.scale(50, 50);
  c.strokeStyle = rgba('#fff2c8', 0.8); c.lineWidth = 0.05; c.beginPath(); c.moveTo(-0.6, -1.15); c.quadraticCurveTo(0.1, -1.55, 0.8, -1.26); c.stroke();
  c.restore();
};
DEF.epi_lucan.zoom = 1.25; DEF.epi_lucan.zc = [480, 360];

// EVE / Lucan — the coat is off: in his shirt, hair come loose from its tie, holding Orrin under the aurora
{
  const base = DEF.eve_lucan;
  DEF.eve_lucan = mouthScene(c => {
    const L = MOUTH_L;
    lit(c, L, c => { ellipse(c, 760, 556, 56, 30); c.fill(); });
    c.strokeStyle = '#06070c'; c.lineWidth = 6; c.beginPath(); c.moveTo(738, 540); c.quadraticCurveTo(790, 430, 760, 300); c.stroke();
    c.strokeStyle = 'rgba(191,232,255,.5)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(735, 538); c.quadraticCurveTo(786, 430, 757, 300); c.stroke();
    const LS = Object.assign({}, L, { dark: '#1e2030' });
    lit(c, LS, c => pivot(c, 440, 460, 0.12, () => manP(c, 'lucan', 470, 300, 1, 0.78, { s: 64, hair: 'lucan_loose', noCollar: 1 })));
    lit(c, L, c => manP(c, 'orrin', 580, 230, 1, -0.08, { s: 62 }));
    lit(c, LS, c => { limbS(c, 480, 440, 570, 470, 16, 13); limbS(c, 570, 470, 650, 458, 13, 11); handS(c, 654, 456, -0.2, 1.5); handS(c, 640, 470, -0.1, 1.4); });
    // shirt: an open linen collar instead of the high choir collar
    c.save(); c.translate(440, 460); c.rotate(0.12); c.translate(-440, -460);
    c.strokeStyle = 'rgba(220,230,250,.45)'; c.lineWidth = 2; c.beginPath(); c.moveTo(470 - 20, 300 + 108); c.lineTo(470 - 4, 300 + 130); c.lineTo(470 + 14, 300 + 106); c.stroke();
    c.restore();
    detailsP(c, 'lucan', 470, 300, 1, 0.78, { closed: 1, s: 64, hair: 'lucan_loose' }, L);
  }, null, 1.45, [540, 370]);
  DEF.eve_lucan.minW = base.minW;
}

// BELL OPEN — each partner recognisable in profile over Orrin's shoulder, the group lifted clear of the box
const BELL_P = { hal: ['hal', 30, 1.4, '#16101a'], jas: ['jas', 24, 0.9, '#1a1420'], ilyas: ['ilyas', 25, 0.95, '#1c1622'], lucan: ['lucan', 24, 0.95, '#1e1824'] };
function bellFig2(who) {
  return c => {
    c.save(); c.translate(500, 560); c.scale(1.6, 1.6); c.translate(-500, -540);
    const L = { dark: '#0a0810', warm: '#fff0c8', wo: [0, -2.4], cool: '#c8b0ff', co: [-2, 0] };
    c.strokeStyle = 'rgba(255,240,200,.9)'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(500, 260); c.lineTo(500, 640); c.stroke();
    const pc = c.globalCompositeOperation; c.globalCompositeOperation = 'lighter'; c.strokeStyle = 'rgba(255,230,180,.25)'; c.lineWidth = 6; c.beginPath(); c.moveTo(500, 260); c.lineTo(500, 640); c.stroke(); c.globalCompositeOperation = pc;
    if (who === 'none') {
      // four men round him in profile and from behind, four hands on the rope
      const P = [['lucan', 438, 470, 21, 1, '#241c26', 448], ['jas', 456, 500, 19, 1, '#1e1820', 500], ['ilyas', 552, 492, 21, -1, '#241c26', 486], ['hal', 548, 452, 27, -1, '#16101a', 432]];
      for (const [hs, x, y, sz, f, dark, hy] of P) {
        const Lm = { dark, warm: '#ffe6a8', wo: [0, -2.4], cool: '#ffd890', co: [2 * f, 0] };
        lit(c, Lm, c => {
          manP(c, hs, x, y, f, 0.25, { s: sz, depth: 7 });
          const sx = x - 0.4 * sz * f, sy = y + sz * 2.4;
          limbS(c, sx, sy, 500 - 5 * f, hy, 5, 4.2); handS(c, 500 - 6 * f, hy, f > 0 ? -0.2 : Math.PI + 0.2, 0.6);
        });
        if (hs === 'ilyas') { c.strokeStyle = 'rgba(255,220,170,.85)'; c.lineWidth = 1; c.beginPath(); ellS(c, x - 0.62 * sz, y - 0.15 * sz, 3, 2.5, 0, 0, TAU); c.stroke(); }
        if (hs === 'jas') glowLocal(c, x + 0.25 * sz, y + 0.5 * sz, 3, '#ffd070');
      }
      lit(c, L, c => {
        headBack(c, 492, 494, 20, 0.04, 'orrin');
        shape(c, [T(470, 532), T(492, 524), T(514, 532), T(524, 640, 1), T(460, 640, 1)]); c.fill();
        limbS(c, 476, 536, 497, 470, 5.5, 4.6); limbS(c, 510, 536, 501, 462, 5.5, 4.6);
        handS(c, 497, 468, -1.55, 0.55); handS(c, 501, 460, -1.6, 0.55);
      });
      c.restore(); return;
    }
    const [hs, sz, b, dark] = BELL_P[who] || BELL_P.hal;
    const L2 = { dark, warm: '#ffe6a8', wo: [0, -2.4], cool: '#ffd890', co: [2.2, 0] };
    // the partner, close behind and to the right, in profile looking down at him
    const px = 540, py = 500 - sz * 2.2;
    lit(c, L2, c => manP(c, hs, px, py, -1, 0.42, { s: sz, depth: 8 }));
    if (hs === 'ilyas') { c.strokeStyle = 'rgba(255,220,170,.9)'; c.lineWidth = 1.2; c.beginPath(); ellS(c, px - 0.62 * sz * Math.cos(0.42), py - 0.15 * sz + 0.62 * sz * Math.sin(0.42), 3.5, 3, 0, 0, TAU); c.stroke(); }
    if (hs === 'jas') glowLocal(c, px + 0.25 * sz, py + 0.5 * sz, 4, '#ffd070');
    if (hs === 'lucan') { c.save(); c.translate(px, py); c.rotate(-0.42); c.scale(-sz, sz); c.fillStyle = 'rgba(236,212,150,.75)'; shape(c, HAIR_P.lucan); c.fill(); c.restore(); }
    lit(c, L, c => {
      headBack(c, 488, 496, 21, 0.04, 'orrin');
      shape(c, [T(464, 536), T(488, 528), T(512, 536), T(522, 640, 1), T(454, 640, 1)]); c.fill();
      limbS(c, 470, 540, 494, 476, 6, 5); limbS(c, 508, 540, 500, 462, 6, 5);
      handS(c, 496, 472, -1.55, 0.6); handS(c, 500, 458, -1.6, 0.6);
    });
    // his hand closing over Orrin's on the rope
    lit(c, L2, c => { limbS(c, px - 0.3 * sz, py + 2.4 * sz, 526, 466, 6.5, 5.5); limbS(c, 526, 466, 506, 452, 5.5, 4.6); handS(c, 504, 450, -2.6, 0.68, 0.4); });
    c.restore();
  };
}
DEF.bell_open.fig = bellFig2('hal');
for (const who of ['jas', 'ilyas', 'lucan', 'none']) DEF['bell_open_' + who].fig = bellFig2(who);

// EVE / Companions — the night before the bell: the fire built high, the ledger passed round on the rock, five men
DEF.eve_none = scene({
  zoom: 1.3, zc: [500, 360], minW: 720, bg: mouthBG, back: mouthBack,
  fig(c) {
    const L = { dark: '#0e0a0c', warm: '#ffb066', wo: [-2.6, 0.6], cool: '#9ab8d8', co: [2, -2] };
    groundBand(c, 520, '#0c0d16', 'rgba(255,176,102,.25)');
    // back row: Jas, Orrin and Hal, Hal's hand on the back of Orrin's neck
    bustF(c, L, 'jas', 420, 290, 40, 0.9, '#1a1216', -0.08, 0);
    bustF(c, L, 'orrin', 520, 296, 42, 1.0, '#140e10', 0.06, 0);
    bustF(c, L, 'hal', 626, 258, 52, 1.35, '#100a0c', -0.04, 1);
    lit(c, Object.assign({}, L, { dark: '#100a0c' }), c => { limbS(c, 590, 380, 552, 360, 13, 11); handS(c, 548, 358, 3.4, 1.15); });
    glowLocal(c, 420 - 38, 300, 4, '#ffd070');
    // front corners in profile: Lucan facing in from the left, Ilyas from the right
    lit(c, Object.assign({}, L, { dark: '#1c1418' }), c => { manP(c, 'lucan', 300, 336, 1, 0.3, { s: 44, depth: 6 }); });
    lit(c, Object.assign({}, L, { dark: '#18121a' }), c => { manP(c, 'ilyas', 742, 340, -1, 0.3, { s: 44, depth: 6 }); });
    detailsP(c, 'ilyas', 742, 340, -1, 0.3, { s: 44 }, L);
    detailsP(c, 'lucan', 300, 336, 1, 0.3, { s: 44 }, L);
    // the rock in the middle and the open ledger on it, names in a net
    c.fillStyle = '#1a1a22'; ellipse(c, 520, 470, 120, 40); c.fill();
    c.fillStyle = '#f0e2c0'; shape(c, [T(448, 448, 1), T(520, 434, 1), T(592, 448, 1), T(586, 478, 1), T(520, 468, 1), T(454, 478, 1)]); c.fill();
    c.strokeStyle = 'rgba(60,40,30,.75)'; c.lineWidth = 1; for (let k = 0; k < 5; k++) { c.beginPath(); c.moveTo(462, 452 + k * 5); c.lineTo(510, 446 + k * 5); c.moveTo(530, 446 + k * 5); c.lineTo(578, 452 + k * 5); c.stroke(); }
    c.beginPath(); c.moveTo(470, 452); c.lineTo(560, 470); c.moveTo(470, 470); c.lineTo(560, 452); c.stroke();
    c.strokeStyle = '#100a0c'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(540, 462); c.lineTo(566, 430); c.stroke();
  },
  front(ctx, w, h, t) {
    const D = DEF.eve_none; const [x, y, k] = figXY(w, h, D, 180, 540);
    fireAt(ctx, x, y, k * 2.4, t, 1.3);
    motes(ctx, w, h, t, 16, '#bfe8ff', -5, 0.35, 1, 0.1, 0.8);
  },
});
DEF.epi_none.minW = 820; DEF.eve_none.minW = 820;

// EVE / Jas — in the hollow: Orrin on his back on the bedroll, Jas lying close on his side, propped on an elbow,
// looking down at him, an arm over his chest; a blanket to their shoulders; the reed-lamp on its stick. (Earring out.)
DEF.eve_jas = mouthScene(c => {
  const L = { dark: '#06070c', cool: '#cdeeff', co: [0, -3], warm: '#ffb878', wo: [2.6, 0.6] };
  const LJ = Object.assign({}, L, { dark: '#141422' });
  // grassy banks of the hollow
  c.fillStyle = '#0a0e0e'; shape(c, [T(-200, 560, 1), T(-200, 380), T(120, 400), T(260, 480), T(860, 470), T(1000, 380), T(1200, 360), T(1200, 560, 1)]); c.fill();
  c.fillStyle = '#2e2832'; shape(c, [T(200, 500, 1), T(780, 496, 1), T(796, 520, 1), T(186, 524, 1)]); c.fill();
  // Jas, behind, propped on his elbow, face turned down to Orrin
  lit(c, LJ, c => {
    shape(c, [T(260, 486), T(320, 440), T(460, 424), T(560, 410), T(600, 420), T(604, 470), T(270, 492)]); c.fill();
    limbS(c, 590, 420, 610, 486, 14, 12);
    head(c, 618, 352, 50, 1, 0.62, { hair: 'jas' });
    collar(c, 618 - 0.12 * 50, 352 + 1.75 * 50, 50, 1, 'scarf');
  });
  // Orrin on his back, face up toward him
  lit(c, L, c => {
    shape(c, [T(240, 500), T(300, 470), T(460, 462), T(570, 458), T(612, 466), T(614, 500), T(250, 506)]); c.fill();
    head(c, 650, 452, 48, 1, -1.35, { hair: 'orrin' });
  });
  // the blanket over them both to the shoulders, and Jas's arm over Orrin's chest
  c.fillStyle = '#3a2e36'; shape(c, [T(200, 506, 1), T(230, 462), T(400, 440), T(560, 436), T(610, 452), T(616, 506, 1)]); c.fill();
  c.strokeStyle = 'rgba(255,184,120,.4)'; c.lineWidth = 2; c.beginPath(); c.moveTo(230, 462); c.quadraticCurveTo(400, 434, 610, 452); c.stroke();
  lit(c, LJ, c => { limbS(c, 580, 430, 560, 456, 12, 10); limbS(c, 560, 456, 640, 478, 10, 9); handS(c, 646, 480, 0.2, 1.1); });
  detailsP(c, 'orrin', 650, 452, 1, -1.35, { closed: 1, s: 48 }, L);
}, (ctx, w, h, t, D) => {
  const [x, y, k] = figXY(w, h, D, 800, 500);
  ctx.strokeStyle = '#0a0806'; ctx.lineWidth = 3 * k; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 4 * k, y - 110 * k); ctx.lineTo(x + 18 * k, y - 112 * k); ctx.stroke();
  ctx.fillStyle = '#ffe2a0'; ctx.fillRect(x + 14 * k, y - 110 * k, 7 * k, 10 * k);
  const pc = ctx.globalCompositeOperation; ctx.globalCompositeOperation = 'lighter';
  glow(ctx, x + 18 * k, y - 104 * k, 130 * k * (0.94 + 0.06 * Math.sin(t * 7)), '#ffb060', 0.55); ctx.globalCompositeOperation = pc;
}, 1.9, [600, 430]);
DEF.eve_jas.minW = 600;
DEF.eve_jas.zc = [585, 430]; DEF.eve_jas.minW = 700;

// ================================================================ round 12: clarity
// HEART / Ilyas — lamplight from a Lamp Walk lantern rims both men warm on the left; cool canal light fills the right;
// a clear gap between them except where his forehead rests on Orrin's shoulder; the cat a readable shape on her sill
DEF.heart3_ilyas.fig = c => {
  // the Lamp Walk lantern on its post, left of them
  c.fillStyle = '#0c0a14'; c.fillRect(300, 220, 6, 400); c.fillRect(300, 220, 26, 5);
  c.fillStyle = '#1a1420'; c.fillRect(316, 225, 18, 5); c.fillStyle = '#ffe2a0'; c.fillRect(318, 230, 14, 18);
  const pc = c.globalCompositeOperation; c.globalCompositeOperation = 'lighter';
  glow(c, 325, 240, 200, '#ffb060', 0.42); glow(c, 325, 240, 16, '#fff4d0', 0.95, 1);
  c.globalCompositeOperation = pc;
  const LO = { dark: '#1e1a2c', warm: '#ffc27a', wo: [-3, -0.6], cool: '#8ab0e8', co: [2.6, -0.6] };
  const LI = { dark: '#0e0b16', warm: '#ffc27a', wo: [-3.2, -0.4], cool: '#8ab0e8', co: [2.4, -1] };
  lit(c, LO, c => manP(c, 'orrin', 604, 292, -1, -0.06, { s: 54 }));
  lit(c, LI, c => { manP(c, 'ilyas', 462, 326, 1, 0.86, { s: 54 }); limbS(c, 486, 420, 556, 468, 13, 11); handS(c, 560, 472, 0.4, 1.3); });
  detailsP(c, 'ilyas', 462, 326, 1, 0.86, { s: 54, closed: 1 }, LI);
};
{
  // a larger, clearer cat on the lit sill
  const bg0 = DEF.heart3_ilyas.bg;
  DEF.heart3_ilyas.bg = (c, w, h, R) => {
    bg0(c, w, h, R);
    const hz = h * 0.66, ax = w * 0.5, aw = Math.min(w * 0.7, 640), ah = h * 0.5, ww = aw / 9, rows = 6;
    const cx = ax - aw / 2 + 4 * ww + ww * 0.5, cy = hz - ah + 20 + 0 * (ah - 30) / rows + 26;
    const s = Math.max(1, ww / 34);
    c.fillStyle = rad(c, cx, cy - 14 * s, 0, ww * 1.2, [[0, 'rgba(255,210,140,.5)'], [1, 'rgba(255,200,130,0)']]); c.fillRect(cx - ww * 1.2, cy - 14 * s - ww * 1.2, ww * 2.4, ww * 2.4);
    c.fillStyle = '#ffe2a0'; c.fillRect(cx - ww * 0.42, cy - 30 * s, ww * 0.84, 30 * s);
    c.fillStyle = '#100c18'; c.fillRect(cx - ww * 0.5, cy, ww, 4 * s);
    c.save(); c.translate(cx, cy); c.scale(s, s);
    c.beginPath(); c.ellipse(-2, -7, 10, 7, 0, 0, TAU); c.fill(); c.beginPath(); c.arc(8, -15, 5.5, 0, TAU); c.fill();
    c.beginPath(); c.moveTo(4.5, -19); c.lineTo(5.5, -25); c.lineTo(8.5, -19.5); c.moveTo(8.5, -19.5); c.lineTo(11.5, -25); c.lineTo(12.5, -18); c.fill();
    c.strokeStyle = '#100c18'; c.lineWidth = 2.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(-11, -5); c.quadraticCurveTo(-20, -2, -16, 6); c.stroke();
    c.restore();
  };
}
// EVE / Jas — Orrin's face turned up and clear of Jas's arm, which now crosses lower, at his chest
{
  const base = DEF.eve_jas, zc = base.zc, zoom = base.zoom, front = base.front, minW = base.minW;
  DEF.eve_jas.fig = c => {
    const L = { dark: '#06070c', cool: '#cdeeff', co: [0, -3], warm: '#ffb878', wo: [2.6, 0.6] };
    const LJ = Object.assign({}, L, { dark: '#161626' });
    c.fillStyle = '#0a0e0e'; shape(c, [T(-200, 560, 1), T(-200, 380), T(120, 400), T(260, 480), T(860, 470), T(1000, 380), T(1200, 360), T(1200, 560, 1)]); c.fill();
    c.fillStyle = '#2e2832'; shape(c, [T(200, 500, 1), T(780, 496, 1), T(796, 520, 1), T(186, 524, 1)]); c.fill();
    lit(c, LJ, c => {
      shape(c, [T(260, 486), T(320, 440), T(460, 424), T(540, 410), T(580, 420), T(584, 470), T(270, 492)]); c.fill();
      limbS(c, 570, 420, 590, 486, 14, 12);
      head(c, 596, 350, 50, 1, 0.55, { hair: 'jas' });
      collar(c, 596 - 0.12 * 50, 350 + 1.75 * 50, 50, 1, 'scarf');
    });
    lit(c, L, c => {
      shape(c, [T(240, 500), T(300, 470), T(460, 462), T(570, 458), T(620, 466), T(622, 500), T(250, 506)]); c.fill();
      head(c, 676, 448, 48, 1, -1.25, { hair: 'orrin' });
    });
    c.fillStyle = '#3a2e36'; shape(c, [T(200, 506, 1), T(230, 462), T(400, 440), T(540, 436), T(600, 452), T(604, 506, 1)]); c.fill();
    c.strokeStyle = 'rgba(255,184,120,.45)'; c.lineWidth = 2; c.beginPath(); c.moveTo(230, 462); c.quadraticCurveTo(400, 434, 600, 452); c.stroke();
    // his arm over Orrin's chest, below the face
    lit(c, LJ, c => { limbS(c, 560, 432, 580, 470, 12, 10); limbS(c, 580, 470, 640, 484, 10, 9); handS(c, 646, 486, 0.1, 1.1); });
    // warm light on Orrin's upturned face from the lamp
    { const p2 = c.globalCompositeOperation; c.globalCompositeOperation = 'lighter'; glow(c, 690, 436, 34, '#ffb060', 0.25); c.globalCompositeOperation = p2; }
    detailsP(c, 'orrin', 676, 448, 1, -1.25, { closed: 1, s: 48 }, L);
  };
  Object.assign(DEF.eve_jas, { zc, zoom, front, minW });
}
