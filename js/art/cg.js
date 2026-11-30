// Full-stage illustrations ("CGs") for the romance routes and key moments.
// Two men as large, expressive silhouettes edged with warm firelight / cool starlight against rich
// backgrounds. The subject sits in the upper-middle (a dialogue box covers the bottom ~30%).
// Static layers are cached per (id, w, h, scale); fire, sparks, stars, rings and motes are live.
import { TAU, rng, hashStr, mix, shade, rgba, makeCanvas, glow, ellipse, circle, lin, rad, clamp, arcS, ellS, fin, guarded } from './util.js';
import { shape } from './portraits.js';

export const CG_IDS = ['kiss_hal', 'kiss_jas', 'kiss_ilyas', 'kiss_lucan', 'eve_hal', 'eve_jas', 'eve_ilyas', 'eve_lucan', 'vigil', 'bell_open', 'chair'];

const T = (x, y, s) => s ? [x, y, 1] : [x, y];
const cache = new Map();

export function drawCG(ctx, id, w = 960, h = 540, t = 0) {
  if (!fin(w) || !fin(h) || w < 1 || h < 1 || w > 8192 || h > 8192) return;
  if (!fin(t)) t = 0;
  guarded(ctx, () => _draw(ctx, id, Math.round(w), Math.round(h), t));
}

function renderScale(ctx) { try { const m = ctx.getTransform(); return clamp(Math.round(Math.hypot(m.a, m.b) * 4) / 4, 1, 2); } catch (e) { return 1; } }
// the subject lives on a 1000 x 700 stage, anchored in the upper-middle of the screen
function stageK(w, h) { return Math.min(w / 760, (h * 0.68) / 640); }
function toStage(c, w, h) { const k = stageK(w, h); c.translate(w / 2, h * 0.44); c.scale(k, k); c.translate(-500, -360); }

function _draw(ctx, id, w, h, t) {
  const D = DEF[id] || DEF.chair;
  const sc = renderScale(ctx);
  const key = id + '|' + w + '|' + h + '|' + sc;
  let S = cache.get(key);
  if (!S) {
    S = { bg: makeCanvas(w * sc, h * sc), fg: makeCanvas(w * sc, h * sc) };
    if (S.bg) { const c = S.bg.getContext('2d'); c.scale(sc, sc); D.bg(c, w, h, rng(hashStr(id))); }
    if (S.fg) { const c = S.fg.getContext('2d'); c.scale(sc, sc); c.save(); toStage(c, w, h); const Z = D.zoom || 1, zc = D.zc || [500, 330]; c.translate(zc[0], zc[1]); c.scale(Z, Z); c.translate(-zc[0], -zc[1]); D.fig(c, rng(hashStr(id) + 1)); c.restore(); }
    cache.set(key, S);
    while (cache.size > 3) cache.delete(cache.keys().next().value);
  }
  ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip();
  if (S.bg) ctx.drawImage(S.bg, 0, 0, w, h);
  if (D.back) { ctx.save(); D.back(ctx, w, h, t); ctx.restore(); }
  if (S.fg) {
    // slow breathing: a whisper of vertical scale about the subject's base
    const k = stageK(w, h), by = h * 0.44 + 260 * k, br = 1 + 0.006 * Math.sin(t * 1.25);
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
  shape(c, [T(-6, -6), T(4, -7), T(14, -6 - open * 3), T(19, -3 - open * 2, 1), T(15, 1), T(17, 4, 1), T(9, 6), T(-6, 6)]); c.fill();
  shape(c, [T(0, -6), T(6, -12 - open * 2), T(10, -11 - open * 2, 1), T(7, -5)]); c.fill();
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
  else { shape(c, [T(-0.92, -0.1), T(-0.98, -0.7), T(-0.55, -1.18), T(0.55, -1.18), T(0.98, -0.7), T(0.92, -0.1), T(0.75, -0.6), T(0, -0.76), T(-0.75, -0.6)]); c.fill(); }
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
  fireAt(ctx, w / 2 - 330 * k, h * 0.44 + 300 * k, k * 1.5, t);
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
  const k = stageK(w, h), lx = w / 2 + 230 * k, ly = h * 0.44 + 240 * k;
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
  head(c, x, y, s, f, tilt, { hair: M.hair, beard: M.beard, open: o.open });
  if (M.collar && M.collar !== 'cloak') collar(c, nx, ny, s, f, M.collar);
}
// glints and fine lines drawn after the silhouette
function detailsP(c, who, x, y, f, tilt, o = {}, L) {
  const M = MEN[who], s = o.s || M.s;
  c.save(); c.translate(x, y); c.rotate(tilt * f); c.scale(s * f, s);
  if (M.pale) { c.fillStyle = 'rgba(120,104,74,.42)'; shape(c, HAIR_P.lucan); c.fill(); c.strokeStyle = rgba('#fff2c8', 0.75); c.lineWidth = 0.05; c.beginPath(); c.moveTo(-0.6, -1.15); c.quadraticCurveTo(0.1, -1.55, 0.8, -1.26); c.stroke(); }
  if (M.earring && !o.noEar) { c.strokeStyle = '#f0c050'; c.lineWidth = 0.05; c.beginPath(); c.arc(-0.25, 0.5, 0.09, 0, TAU); c.stroke(); glowLocal(c, -0.25, 0.58, 0.18, '#ffd070'); }
  if (M.glasses) {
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
DEF.kiss_hal = kissScene((c, L) => {
  // Hal kneels so their heads are level; Orrin's hand is in his beard
  lit(c, BACKL(L), c => { manP(c, 'hal', 566, 300, -1, -0.06); limbS(c, 604, 440, 552, 492, 22, 17); handS(c, 540, 496, 2.7, 2.1); });
  lit(c, L, c => {
    manP(c, 'orrin', 452, 302, 1, -0.2);
    limbS(c, 470, 420, 516, 470, 15, 12); limbS(c, 516, 470, 552, 392, 12, 10);
    handS(c, 552, 388, -1.25, 1.6, 1);
  });
  detailsP(c, 'orrin', 452, 302, 1, -0.2, { closed: 1 }, L);
});
DEF.kiss_jas = kissScene((c, L) => {
  // Jas pulls Orrin in by the collar and grins into the kiss
  lit(c, BACKL(L), c => { manP(c, 'orrin', 556, 296, -1, 0.14); limbS(c, 590, 420, 556, 470, 14, 12); handS(c, 548, 474, 2.9, 1.5); });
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
  lit(c, BACKL(L), c => manP(c, 'ilyas', 556, 300, -1, 0.04));
  lit(c, L, c => {
    manP(c, 'orrin', 450, 306, 1, -0.06);
    limbS(c, 468, 424, 520, 462, 14, 12); limbS(c, 520, 462, 560, 368, 12, 10);
    handS(c, 558, 364, -1.35, 1.5, 1);
  });
  lit(c, BACKL(L), c => { limbS(c, 572, 430, 528, 476, 13, 11); handS(c, 520, 470, -2.6, 1.4); });
  detailsP(c, 'ilyas', 556, 300, -1, 0.04, { glassesUp: 1, closed: 1 }, L);
  detailsP(c, 'orrin', 450, 306, 1, -0.06, { closed: 1 }, L);
});
DEF.kiss_lucan = kissScene((c, L) => {
  // the proud posture finally bent: forehead to forehead, a moment before
  lit(c, BACKL(L), c => manP(c, 'lucan', 556, 306, -1, 0.38));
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
  front(ctx, w, h, t) { const k = stageK(w, h); fireAt(ctx, w / 2, h * 0.44 + 300 * k, k * 1.8, t, 1.2); },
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
    const k = stageK(w, h), cx = w / 2, cy = h * 0.44 + (330 - 360) * k;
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
