// Shared art helpers: seeded random, colour maths, canvas creation, glow sprites.
export const TAU = Math.PI * 2;

export function rng(seed) {
  let s = (seed >>> 0) || 0x9e3779b9;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
export function hashStr(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

const _rgb = new Map();
export function rgbOf(c) {
  let v = _rgb.get(c);
  if (v) return v;
  if (c[0] === '#') {
    let s = c.slice(1);
    if (s.length === 3) s = s.split('').map(ch => ch + ch).join('');
    v = [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)];
  } else {
    const m = c.match(/[\d.]+/g) || [0, 0, 0];
    v = [+m[0], +m[1], +m[2]];
  }
  _rgb.set(c, v);
  return v;
}
const hx = n => { n = Math.max(0, Math.min(255, Math.round(n))); return (n < 16 ? '0' : '') + n.toString(16); };
export function mix(a, b, t) {
  const A = rgbOf(a), B = rgbOf(b);
  return '#' + hx(A[0] + (B[0] - A[0]) * t) + hx(A[1] + (B[1] - A[1]) * t) + hx(A[2] + (B[2] - A[2]) * t);
}
export const shade = (c, k) => k >= 0 ? mix(c, '#ffffff', k) : mix(c, '#000000', -k);
export function rgba(c, a) { const A = rgbOf(c); return `rgba(${A[0]},${A[1]},${A[2]},${a})`; }
export function grey(c, k) { // desaturate by k (0..1)
  const A = rgbOf(c), l = A[0] * 0.3 + A[1] * 0.59 + A[2] * 0.11;
  return '#' + hx(A[0] + (l - A[0]) * k) + hx(A[1] + (l - A[1]) * k) + hx(A[2] + (l - A[2]) * k);
}

export function makeCanvas(w, h) {
  w = Math.max(1, Math.ceil(w)); h = Math.max(1, Math.ceil(h));
  if (typeof document !== 'undefined') { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  return null;
}

// Soft round glow sprite, tinted, cached. Draw centred with size = 2*r.
const _glow = new Map();
export function glowSprite(col, hard = 0) {
  const key = col + '|' + hard;
  let c = _glow.get(key);
  if (c) return c;
  c = makeCanvas(64, 64);
  if (!c) return null;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, rgba(col, 1));
  gr.addColorStop(hard ? 0.25 : 0.12, rgba(col, hard ? 0.85 : 0.6));
  gr.addColorStop(0.5, rgba(col, 0.18));
  gr.addColorStop(1, rgba(col, 0));
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  _glow.set(key, c);
  return c;
}
export function glow(ctx, x, y, r, col, a = 1, hard = 0) {
  const s = glowSprite(col, hard);
  if (!s || r <= 0 || a <= 0) return;
  const ga = ctx.globalAlpha;
  ctx.globalAlpha = ga * Math.min(1, a);
  ctx.drawImage(s, x - r, y - r, r * 2, r * 2);
  ctx.globalAlpha = ga;
}

const R0 = r => (r > 0 && r < 1e6) ? r : 0;
export const fin = v => typeof v === 'number' && isFinite(v);
// radius-safe primitives: never throw on negative / NaN radii
export function arcS(ctx, x, y, r, a0, a1, ccw) { ctx.arc(x, y, R0(r), a0, a1, ccw); }
export function ellS(ctx, x, y, rx, ry, rot, a0, a1, ccw) { ctx.ellipse(x, y, R0(rx), R0(ry), rot || 0, a0, a1, ccw); }
export function ellipse(ctx, x, y, rx, ry, rot = 0) { ctx.beginPath(); ctx.ellipse(x, y, R0(Math.abs(rx)), R0(Math.abs(ry)), rot, 0, TAU); }
export function circle(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, R0(Math.abs(r)), 0, TAU); }
// run a public draw call: validate, isolate ctx state, never throw
let _warned = 0;
export const artErrors = { list: [] };
export function guarded(ctx, fn) {
  if (!ctx || typeof ctx.save !== 'function') return;
  ctx.save();
  try { fn(); } catch (e) { artErrors.list.push(String(e && e.message || e)); if (_warned++ < 3) console.warn('[art]', e); }
  finally { ctx.restore(); }
}
export function poly(ctx, pts) { ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.closePath(); }
// smooth closed curve through points [x,y,...] (Catmull-Rom -> bezier)
export function smooth(ctx, pts, closed = true) {
  const n = pts.length / 2;
  const P = i => { i = closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i)); return [pts[i * 2], pts[i * 2 + 1]]; };
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    ctx.bezierCurveTo(p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6, p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6, p2[0], p2[1]);
  }
  if (closed) ctx.closePath();
}
export function lin(ctx, x0, y0, x1, y1, stops) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [o, c] of stops) g.addColorStop(Math.max(0, Math.min(1, o)), c);
  return g;
}
export function rad(ctx, x, y, r0, r1, stops, x1 = x, y1 = y) {
  const g = ctx.createRadialGradient(x, y, r0, x1, y1, r1);
  for (const [o, c] of stops) g.addColorStop(o, c);
  return g;
}
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = t => t * t * (3 - 2 * t);
