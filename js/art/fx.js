// Battle/field effects: lightweight particle bursts with additive glow.
// spawnFx(kind, x, y, opts) ; updateFx(dt) ; drawFx(ctx)
import { TAU, rgba, glow, circle, ellipse, rng, arcS, ellS, fin, guarded } from './util.js';

let list = [];
let seedN = 1;
const MAX = 160;
const LIFE = { slash: 0.38, hit: 0.4, flame: 0.9, frost: 0.9, storm: 0.55, tone: 1.0, heal: 1.1, peal: 1.5, hush: 1.1, sparkle: 0.9, number: 1.1, duet: 1.5 };
const COL = { slash: '#fff4e0', hit: '#ffffff', flame: '#ff8a30', frost: '#9adfff', storm: '#c8a8ff', tone: '#ffd27a', heal: '#9aff9a', peal: '#ffe6a0', hush: '#9a9aa4', sparkle: '#fff6c8', number: '#ffffff', duet: '#ff9ab8' };

export function spawnFx(kind, x, y, opts = {}) {
  if (!fin(x) || !fin(y)) return null;
  opts = (opts && typeof opts === 'object') ? opts : {};
  if (opts.dur != null && !(opts.dur > 0)) opts = Object.assign({}, opts, { dur: 1 });
  const R = rng(seedN++ * 2654435761);
  const f = { kind, x, y, opts, age: 0, life: (LIFE[kind] || 0.6) * (opts.dur || 1), col: opts.color || COL[kind] || '#ffffff', p: [], R: R() };
  const n = { flame: 18, frost: 12, heal: 16, sparkle: 9, hit: 10, slash: 6, duet: 28, hush: 10, peal: 24, tone: 6, storm: 6 }[kind] || 0;
  for (let i = 0; i < n; i++) f.p.push([R(), R(), R(), R()]);
  if (kind === 'storm') { f.bolt = []; let bx = x + (R() - 0.5) * 30, by = y - 260; f.bolt.push([bx, by]); while (by < y) { by += 18 + R() * 20; bx += (R() - 0.5) * 34; f.bolt.push([bx, Math.min(by, y)]); } }
  if (kind === 'number') { f.vx = (R() - 0.5) * 30; }
  list.push(f);
  if (list.length > MAX) list.splice(0, list.length - MAX);
  return f;
}
export function updateFx(dt) {
  if (!(dt > 0) || !isFinite(dt)) return;
  for (const f of list) f.age += dt;
  list = list.filter(f => f.age < f.life);
}
export function clearFx() { list = []; }
export function fxCount() { return list.length; }

function _drawFx(ctx) {
  for (const f of list) {
    const u = Math.min(1, f.age / f.life);
    ctx.save();
    try { DRAW[f.kind] ? DRAW[f.kind](ctx, f, u) : DRAW.hit(ctx, f, u); } catch (e) { /* never break the frame */ }
    ctx.restore();
  }
}
const add = c => { c.globalCompositeOperation = 'lighter'; };
const outQ = u => 1 - (1 - u) * (1 - u);

const DRAW = {
  slash(c, f, u) {
    const dir = f.opts.dir || 1, r = 52;
    c.translate(f.x, f.y); c.scale(dir, 1); c.rotate(-0.6 + f.R * 0.4);
    const sweep = outQ(Math.min(1, u * 2.2)), a1 = -2.3 + sweep * 2.9, a0 = -2.3 + Math.max(0, sweep - 0.55 - u * 0.6) * 2.9;
    const fade = u < 0.5 ? 1 : (1 - u) * 2;
    add(c);
    // crescent: thick in the middle, tapering at both ends
    const N = 18;
    for (let i = 0; i < N; i++) {
      const k0 = i / N, k1 = (i + 1) / N, aa = a0 + (a1 - a0) * k0, ab = a0 + (a1 - a0) * k1;
      c.strokeStyle = rgba(i > N * 0.7 ? '#ffffff' : f.col, fade * (0.35 + 0.65 * k1));
      c.lineWidth = 2 + Math.sin(k0 * Math.PI) * 12 * (1 - u * 0.5);
      c.lineCap = 'butt';
      c.beginPath(); arcS(c, 0, 0, r, aa, ab + 0.01); c.stroke();
    }
    glow(c, Math.cos(a1) * r, Math.sin(a1) * r, 26, f.col, fade * 0.8);
    for (const p of f.p) { const a = a1 - p[0] * 1.4, d = r + p[1] * 40 * u; glow(c, Math.cos(a) * d, Math.sin(a) * d + u * 20, 5, '#fff0d0', fade); }
  },
  hit(c, f, u) {
    c.translate(f.x, f.y); add(c);
    glow(c, 0, 0, 40 * (1 - u * 0.5), f.col, (1 - u) * 0.9, 1);
    c.strokeStyle = rgba('#ffffff', 1 - u); c.lineWidth = 3 * (1 - u) + 0.5;
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + f.R, d0 = 10 + u * 30, d1 = d0 + 18 * (1 - u) + 4; c.beginPath(); c.moveTo(Math.cos(a) * d0, Math.sin(a) * d0); c.lineTo(Math.cos(a) * d1, Math.sin(a) * d1); c.stroke(); }
    for (const p of f.p) { const a = p[0] * TAU, d = outQ(u) * (30 + p[1] * 40); glow(c, Math.cos(a) * d, Math.sin(a) * d + u * u * 30, 4, '#ffe0a0', 1 - u); }
  },
  flame(c, f, u) {
    c.translate(f.x, f.y); add(c);
    glow(c, 0, -10, 70 * (0.5 + u * 0.6), '#ff6a20', (1 - u) * 0.6);
    for (const p of f.p) {
      const k = Math.min(1, u * (1.2 + p[2])), a = (p[0] - 0.5) * 1.6 - Math.PI / 2, d = k * (40 + p[1] * 60);
      const x = Math.cos(a) * d * 0.7 + Math.sin(k * 8 + p[3] * 6) * 6, y = Math.sin(a) * d + 10;
      glow(c, x, y, (16 + p[1] * 14) * (1 - k * 0.6), k < 0.4 ? '#ffd060' : '#ff6a20', (1 - k) * 0.9);
    }
    glow(c, 0, 0, 22 * (1 - u), '#fff0b0', 1 - u, 1);
  },
  frost(c, f, u) {
    c.translate(f.x, f.y); add(c);
    glow(c, 0, 0, 60, '#7ad0ff', (1 - u) * 0.5);
    c.globalCompositeOperation = 'source-over';
    for (const p of f.p) {
      const a = p[0] * TAU, k = outQ(Math.min(1, u * 2.4)), d = k * (16 + p[1] * 34), L = (10 + p[2] * 18) * (u < 0.7 ? 1 : (1 - u) / 0.3);
      c.save(); c.translate(Math.cos(a) * d, Math.sin(a) * d); c.rotate(a);
      c.fillStyle = rgba('#e8f8ff', 0.95); c.beginPath(); c.moveTo(0, -3); c.lineTo(L, 0); c.lineTo(0, 3); c.lineTo(-3, 0); c.fill();
      c.fillStyle = rgba('#7ad0ff', 0.8); c.beginPath(); c.moveTo(0, 0); c.lineTo(L, 0); c.lineTo(0, 3); c.fill();
      c.restore();
    }
    add(c);
    for (let i = 0; i < 6; i++) { const a = i * 1.1 + f.R * 6, d = 20 + i * 8; glow(c, Math.cos(a) * d, Math.sin(a) * d - u * 20, 4, '#ffffff', Math.max(0, Math.sin(u * Math.PI * 3 + i))); }
  },
  storm(c, f, u) {
    add(c);
    const fl = u < 0.5 ? (Math.floor(u * 20) % 2 ? 1 : 0.6) : (1 - u) * 2;
    glow(c, f.x, f.y, 90, f.col, fl * 0.6);
    for (const w of [6, 2]) {
      c.strokeStyle = w > 2 ? rgba(f.col, fl * 0.7) : rgba('#ffffff', fl);
      c.lineWidth = w; c.lineJoin = 'round';
      c.beginPath(); f.bolt.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke();
    }
    for (const p of f.p) { const a = p[0] * TAU, d = outQ(u) * (20 + p[1] * 40); glow(c, f.x + Math.cos(a) * d, f.y + Math.sin(a) * d, 5, '#e8d8ff', 1 - u); }
  },
  tone(c, f, u) {
    c.translate(f.x, f.y); add(c);
    for (let i = 0; i < 3; i++) {
      const k = Math.max(0, Math.min(1, u * 1.3 - i * 0.15)); if (k <= 0) continue;
      c.strokeStyle = rgba(f.col, (1 - k) * 0.9); c.lineWidth = 3 * (1 - k) + 1;
      ellipse(c, 0, 0, 12 + k * 80, (12 + k * 80) * 0.55); c.stroke();
    }
    glow(c, 0, 0, 34, f.col, (1 - u) * 0.8);
    // small bell glyph
    c.globalAlpha = Math.max(0, 1 - u * 1.6);
    c.fillStyle = '#fff4d0'; c.beginPath(); c.moveTo(-2, -10); c.quadraticCurveTo(-8, -8, -8, 2); c.lineTo(-10, 6); c.lineTo(10, 6); c.lineTo(8, 2); c.quadraticCurveTo(8, -8, 2, -10); c.fill();
    for (const p of f.p) { const a = p[0] * TAU, d = 20 + u * 60; glow(c, Math.cos(a) * d, Math.sin(a) * d * 0.55 - u * 20, 4, '#ffffff', 1 - u); }
  },
  heal(c, f, u) {
    c.translate(f.x, f.y); add(c);
    glow(c, 0, -30, 60, f.col, Math.sin(u * Math.PI) * 0.45);
    for (const p of f.p) {
      const k = Math.min(1, u * (1 + p[2])), x = (p[0] - 0.5) * 60 + Math.sin(k * 6 + p[3] * 6) * 6, y = 10 - k * (60 + p[1] * 50);
      const a = Math.sin(k * Math.PI);
      if (p[3] > 0.6) { c.fillStyle = rgba('#f0ffd0', a); c.fillRect(x - 1.5, y - 5, 3, 10); c.fillRect(x - 5, y - 1.5, 10, 3); }
      else glow(c, x, y, 7, p[2] > 0.5 ? '#c8ff9a' : '#ffe8a0', a);
    }
    c.strokeStyle = rgba(f.col, (1 - u) * 0.6); c.lineWidth = 2; ellipse(c, 0, 6, 30 + u * 20, 8 + u * 4); c.stroke();
  },
  peal(c, f, u) {
    add(c);
    // screen flash
    if (u < 0.25) { c.fillStyle = rgba('#fff4d8', (0.25 - u) * 1.6); c.fillRect(f.x - 3000, f.y - 3000, 6000, 6000); }
    c.translate(f.x, f.y);
    for (let i = 0; i < 5; i++) {
      const k = Math.max(0, Math.min(1, u * 1.25 - i * 0.08)); if (k <= 0) continue;
      const r = 20 + outQ(k) * (900 + i * 120);
      c.strokeStyle = rgba(i % 2 ? '#ffffff' : f.col, (1 - k) * 0.85); c.lineWidth = (14 - i * 2) * (1 - k) + 1.5;
      ellipse(c, 0, 0, r, r * 0.6); c.stroke();
    }
    glow(c, 0, 0, 180 * (1 - u * 0.5), f.col, (1 - u) * 0.9);
    glow(c, 0, 0, 50, '#ffffff', (1 - u), 1);
    for (const p of f.p) { const a = p[0] * TAU, d = outQ(u) * (120 + p[1] * 300); glow(c, Math.cos(a) * d, Math.sin(a) * d * 0.6, 8, '#fff0c0', (1 - u)); }
  },
  hush(c, f, u) {
    // a soft grey quiet: colour drains in a feathered pool, pale wisps drift up, one faint ripple
    c.translate(f.x, f.y);
    const r = 26 + outQ(u) * 44, a = Math.sin(u * Math.PI);
    c.globalCompositeOperation = 'saturation';
    const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, `rgba(128,128,128,${0.85 * a})`); g.addColorStop(0.6, `rgba(128,128,128,${0.4 * a})`); g.addColorStop(1, 'rgba(128,128,128,0)');
    c.fillStyle = g; c.fillRect(-r, -r, r * 2, r * 2);
    c.globalCompositeOperation = 'source-over';
    for (const p of f.p.slice(0, 6)) { const ang = p[0] * TAU, d = r * (0.2 + p[1] * 0.5); glow(c, Math.cos(ang) * d, Math.sin(ang) * d * 0.5 - u * 26 * (0.5 + p[2]), 8 + p[2] * 8, '#dcdce4', a * 0.22); }
    c.strokeStyle = rgba('#e4e4ec', a * 0.22 * (1 - u)); c.lineWidth = 1.2; ellipse(c, 0, 0, r * 1.1, r * 0.5); c.stroke();
  },
  sparkle(c, f, u) {
    c.translate(f.x, f.y); add(c);
    for (const p of f.p) {
      const x = (p[0] - 0.5) * 70, y = (p[1] - 0.5) * 70 - u * 16, a = Math.max(0, Math.sin((u * 1.4 - p[2] * 0.4) * Math.PI));
      const s = 3 + p[3] * 6;
      c.fillStyle = rgba(f.col, a); c.fillRect(x - s, y - 0.8, s * 2, 1.6); c.fillRect(x - 0.8, y - s, 1.6, s * 2);
      glow(c, x, y, s * 1.4, f.col, a * 0.7);
    }
  },
  number(c, f, u) {
    const crit = !!f.opts.crit, big = crit || !!f.opts.big, small = !!f.opts.small;
    const bounce = u < 0.18 ? Math.sin(u / 0.18 * Math.PI) * (big ? 18 : small ? 4 : 10) : 0;
    const y = f.y - outQ(u) * (small ? 30 : 46) - bounce, x = f.x + (small ? 0 : f.vx * u);
    const s = (big ? 34 : small ? 15 : 24) * (u < 0.1 ? 0.6 + u * 4 : 1);
    c.globalAlpha = u > 0.7 ? (1 - u) / 0.3 : 1;
    c.font = `900 ${s}px "Trebuchet MS", system-ui, sans-serif`;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineJoin = 'round'; c.lineWidth = big ? 7 : small ? 3.5 : 5; c.strokeStyle = 'rgba(16,10,24,.95)';
    const txt = String(f.opts.text ?? '');
    c.strokeText(txt, x, y);
    c.fillStyle = f.opts.color || (big ? '#ffd24a' : '#ffffff');
    c.fillText(txt, x, y);
    if (crit) { c.font = `900 ${s * 0.42}px system-ui, sans-serif`; c.lineWidth = 4; c.strokeText('CRITICAL', x, y - s * 0.75); c.fillStyle = '#ffb04a'; c.fillText('CRITICAL', x, y - s * 0.75); }
  },
  duet(c, f, u) {
    c.translate(f.x, f.y); add(c);
    const c1 = f.opts.color || '#ffb86a', c2 = f.opts.color2 || '#8ac8ff';
    glow(c, 0, 0, 120 * Math.sin(u * Math.PI), '#ffffff', 0.25);
    for (let s = 0; s < 2; s++) {
      for (let i = 0; i < 14; i++) {
        const k = u * 1.2 - i * 0.03; if (k <= 0 || k > 1) continue;
        const a = k * 9 + s * Math.PI, r = 10 + k * 140;
        glow(c, Math.cos(a) * r, Math.sin(a) * r * 0.6, 12 * (1 - k) + 3, s ? c2 : c1, 1 - k);
      }
    }
    c.strokeStyle = rgba('#ffffff', (1 - u) * 0.6); c.lineWidth = 2; ellipse(c, 0, 0, 30 + u * 200, (30 + u * 200) * 0.6); c.stroke();
  },
};

export function drawFx(ctx) {
  
  guarded(ctx, () => _drawFx(ctx));
}
