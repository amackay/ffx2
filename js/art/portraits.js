// Bust portraits drawn in a 200x200 design space, scaled into size x size at (x,y).
// Faces are built from parameters (shape, palette, hair, clothes, extras) + an expression table.
// Light: warm key from the upper left, cool rim on the right. Every call leaves ctx state as found.
import { TAU, mix, shade, rgba, hashStr, ellipse, circle, rng, arcS, ellS, fin, guarded } from './util.js';

export const PORTRAIT_IDS = ['orrin', 'hal', 'jas', 'ilyas', 'lucan', 'ossian', 'tam', 'edric',
  'monk', 'bargeman', 'elder', 'guard', 'scholar', 'innkeep',
  'elder2', 'monk2', 'scholar2', 'bargeman2', 'guard2', 'innkeep2', 'edric_whole',
  'firstringer', 'maren', 'hal_plain', 'lucan_shirt', 'edric_plain', 'jas_ledger', 'jas_plain', 'ilyas_plain'];

// ------------------------------------------------------------------ shape helper
// P: [[x,y,sharp?],...] closed outline; smooth points become quadratic curves through midpoints.
export function shape(c, P, closed = true) {
  const n = P.length, mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  c.beginPath();
  const s0 = P[0][2] || !closed ? P[0] : mid(P[n - 1], P[0]);
  c.moveTo(s0[0], s0[1]);
  const last = closed ? n : n - 1;
  for (let i = closed ? 0 : 1; i < last + (closed ? 0 : 1); i++) {
    const p = P[i % n], q = P[(i + 1) % n];
    if (!closed && i === n - 1) { c.lineTo(p[0], p[1]); break; }
    if (p[2]) { c.lineTo(p[0], p[1]); continue; }
    const e = q[2] ? q : mid(p, q);
    c.quadraticCurveTo(p[0], p[1], e[0], e[1]);
  }
  if (closed) c.closePath();
}
const T = (x, y, s) => s ? [x, y, 1] : [x, y];
function lin2(c, y0, y1, a, b) { const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g; }
function linX(c, x0, x1, a, b) { const g = c.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, a); g.addColorStop(1, b); return g; }

// ------------------------------------------------------------------ expressions
// b:[lift, inner(+down/-up)], e:[open, lowerLid, lookX, lookY, wide], m: mouth, cheek: smile lift
const EX = {
  neutral: { b: [0, 0], e: [1, 0.14], m: { c: 0.06 } },
  smile: { b: [1.2, -0.6], e: [0.8, 0.5], m: { c: 0.9, w: 1.12 }, cheek: 1, crinkle: 1 },
  soft: { b: [1.9, -2.4], e: [0.68, 0.46, 0.15, 0.4], m: { c: 0.66, w: 1.0 }, cheek: 0.7, warm: 1 },
  grin: { b: [2.6, -0.4], e: [0.62, 0.66], m: { c: 1, o: 0.6, teeth: 1, w: 1.32 }, cheek: 1.25, crinkle: 1, warm: 0.6 },
  sad: { b: [0.6, -4.8], e: [0.72, 0.08, 0, 0.75], m: { c: -0.6, w: 0.86 } },
  angry: { b: [-3.2, 5.6], e: [0.78, 0.32], m: { c: -0.4, w: 0.88, press: 1 }, flare: 1 },
  surprised: { b: [6, -1], e: [1.28, 0, 0, 0, 1], m: { oo: 1 } },
  wry: { b: [0, 0.5], bAsym: [4.5, -1.5], e: [0.84, 0.3, -0.35, 0], m: { c: 0.42, asym: 1 } },
  hurt: { b: [1, -4.2], e: [0.55, 0.45], squint: 1, m: { c: -0.4, o: 0.3, teeth: 1, w: 1.1 }, sweat: 1 },
  shy: { b: [1.9, -3.1], e: [0.72, 0.34, 1, 0.9], m: { c: 0.5, w: 0.74, asym: 0.7 }, blush: 1, cheek: 0.5 },
  determined: { b: [-1.6, 3.2], e: [0.94, 0.22], m: { c: -0.12, w: 0.95, firm: 1 } },
  closed: { b: [0.6, -0.6], closed: 1, m: { c: 0.2 } },
};

// ------------------------------------------------------------------ characters
const BASE = {
  fw: 36, jw: 31, jy: 125, cw: 11.5, cy: 150, ey: 92, es: 17.5, ew: 19.5, eo: 1, tilt: -0.8, ny: 116, my: 131, mw: 19,
  nw: 20, sw: 100, tx: 4, browTh: 3.8, browArch: 0.45, lash: '#1e140f', rim: '#a8c8ff', age: 0, sq: 0, nose: 1, chin: 1,
};
const C = {};
function def(id, o) {
  const ch = Object.assign({}, BASE, o);
  ch.sk2 = ch.sk2 || mix(ch.skin, '#5a2830', 0.3);
  ch.sk3 = mix(ch.sk2, '#2a1018', 0.3);
  ch.hiSkin = mix(ch.skin, '#fff4e6', 0.5);
  ch.lip = ch.lip || mix(ch.skin, '#9a3e3a', 0.32);
  ch.hair3 = ch.hair3 || mix(ch.hair2, '#000000', 0.35);
  ch.browCol = ch.browCol || ch.hair2;
  ch.seed = hashStr(id);
  C[id] = ch;
}

// ---- the five leads
def('orrin', { skin: '#efc6a2', hair: '#bf5f2c', hair2: '#86391c', hairHi: '#f3a868', eye: '#2f8a84', browCol: '#7a3518',
  fw: 35, jw: 31.5, jy: 126, cw: 12, cy: 152, sq: 0.6, my: 132, ny: 117, nw: 20, stubble: 0.2, freckles: 1, scar: 'chin', soot: 1,
  hairF: hairOrrin, hairB: hairOrrinBack, body: bodyOrrin, exo: { neutral: { m: { c: 0.1, asym: 0.35 } } } });
def('hal', { skin: '#d8a27c', hair: '#3a2a22', hair2: '#1f1611', hairHi: '#76594a', eye: '#5b7fa8', browCol: '#24180f', browTh: 5, browArch: 0.25,
  fw: 39.5, jw: 38, jy: 128, cw: 17, cy: 155, ey: 93, es: 18.5, ew: 19, my: 134, ny: 119, mw: 20, nw: 27, sw: 112, sq: 1, tilt: 0.8, broken: 1, brow: 1.4,
  beard: 'short', hairF: hairHal, body: bodyHal, scarBrow: 1 });
def('jas', { skin: '#bb7a52', hair: '#22161a', hair2: '#100a0c', hairHi: '#7a5048', eye: '#b0792a', browCol: '#140c0c', browTh: 4.2, browArch: 0.55,
  fw: 35, jw: 28, jy: 124, cw: 9.5, cy: 151, ew: 19.5, tilt: -1.6, my: 132, stubble: 0.3, lip: '#8a4a40', nw: 19, sw: 96,
  hairF: hairJas, hairB: hairJasBack, body: bodyJas, earring: 1,
  exo: { smile: { m: { c: 0.85, asym: 1, w: 1.1 } }, grin: { m: { c: 1, o: 0.45, teeth: 1, w: 1.25, asym: 0.8 } }, neutral: { m: { c: 0.15, asym: 0.6 } } } });
def('ilyas', { skin: '#c48a60', hair: '#16181f', hair2: '#08090c', hairHi: '#565c74', eye: '#3e2a1c', browCol: '#0e1014', browTh: 4.4, browArch: 0.08,
  fw: 34, jw: 30, jy: 127, cw: 11.5, cy: 155, ey: 92, sq: 0.8, ny: 121, my: 136, nw: 20, sw: 98, nose: 1.35, bump: 1,
  beard: 'trim', glasses: 1, hairF: hairIlyas, hairB: hairIlyasBack, body: bodyIlyas, tired: 1, after: ilyasTail });
def('lucan', { skin: '#f4d9c4', sk2: '#cf9e8c', hair: '#ecd38c', hair2: '#b88c48', hairHi: '#fff6d2', eye: '#4f8cc4', browCol: '#a87c3c', browTh: 3.8, browArch: 0.12,
  fw: 35, jw: 32, jy: 127, cw: 13.5, cy: 153, sq: 0.8, ew: 19, eo: 0.9, tilt: -0.4, ny: 117, my: 133, lip: '#bc7a70', nw: 20, sw: 100, chin: 1.3,
  hairF: hairLucan, body: bodyLucan });

// ---- others
def('ossian', { skin: '#ecc8ac', sk2: '#c49a84', rim: '#e8e8ff', hair: '#eeebe4', hair2: '#b8b4ac', hairHi: '#ffffff', eye: '#7c8c9c', browCol: '#d8d4cc', browTh: 3.4,
  fw: 35, jw: 30, cw: 12, cy: 151, age: 2, sq: 0.3, hairF: hairOssian, hairB: hairOssianBack, body: bodyOssian, lip: '#b07a70', sw: 94 });
def('tam', { bald: 1, skin: '#c98d66', sk2: '#9a6248', hair: '#e8e4dc', hair2: '#aaa49a', hairHi: '#ffffff', eye: '#4a3a2a', browCol: '#e0dcd4', browTh: 5,
  fw: 39, jw: 36, cw: 15, cy: 153, sw: 112, nw: 25, age: 2, beard: 'full', hairF: hairTam, body: bodyTam, sq: 1, broken: 1 });
def('edric', { skin: '#a9abb0', sk2: '#7c7e86', rim: '#d8e0ff', hair: '#6a6c74', hair2: '#45464c', hairHi: '#9a9ca4', eye: '#6a9ad0', browCol: '#55565c', browTh: 4.4,
  fw: 38, jw: 35, cw: 15, cy: 153, nw: 24, sw: 104, sq: 1, stubble: 0.25, hairF: hairEdric, body: bodyEdric, hollow: 1, lip: '#7a7a80', lash: '#3a3a40' });
def('monk', { bald: 1, skin: '#d6a882', sk2: '#ad7c60', hair: '#5a4030', hair2: '#3a2a20', hairHi: '#7a5a48', eye: '#4a3a2a', browCol: '#3a2a20',
  fw: 37, jw: 33, cw: 14, cy: 151, hairF: hairMonk, body: bodyMonk, age: 1 });
def('bargeman', { skin: '#b9845e', sk2: '#8a5a40', hair: '#6a5240', hair2: '#40302a', hairHi: '#8a7058', eye: '#3a5040', browCol: '#4a3a2c', browTh: 4.6,
  fw: 37, jw: 34, cw: 14, cy: 151, age: 1, beard: 'moustache', stubble: 0.2, hairF: hairBargeman, body: bodyBargeman, sq: 1, broken: 1 });
def('elder', { bald: 1, skin: '#e4bc9c', sk2: '#b88e74', hair: '#f0ece4', hair2: '#b8b2a8', hairHi: '#ffffff', eye: '#5a6a72', browCol: '#ece8e0', browTh: 5,
  fw: 34, jw: 29, cw: 11, cy: 149, age: 3, beard: 'long', hairF: hairElder, body: bodyElder, sw: 92 });
def('guard', { skin: '#dca886', sk2: '#b07a60', hair: '#4a3a30', hair2: '#2a2018', hairHi: '#6a5848', eye: '#4a5a6a', browCol: '#3a2a20', browTh: 4.6,
  fw: 37, jw: 35, cw: 15, cy: 152, stubble: 0.28, hairF: hairGuard, body: bodyGuard, sq: 1 });
def('scholar', { skin: '#e8c2a2', sk2: '#bc937a', hair: '#7a6a5a', hair2: '#4a3e34', hairHi: '#a89888', eye: '#5a4a3a', browCol: '#5a4a3a',
  fw: 34, jw: 29, cw: 10, cy: 151, age: 1, beard: 'goatee', hairF: hairScholar, body: bodyScholar, halfmoon: 1, sw: 94 });
def('innkeep', { skin: '#efbc9c', sk2: '#c98e74', hair: '#c8642e', hair2: '#8a3c1a', hairHi: '#f09a5a', eye: '#4a6a3a', browCol: '#a04a20', browTh: 4.2,
  fw: 41, jw: 39, cw: 18, cy: 153, nw: 24, sw: 108, beard: 'moustache', hairF: hairInnkeep, body: bodyInnkeep, rosy: 1, age: 1 });

// ---- variants of the generic men
def('elder2', { skin: '#7a4c32', sk2: '#57321f', hair: '#ebe6dc', hair2: '#b0aaa0', hairHi: '#ffffff', eye: '#2a1a12', browCol: '#e0dcd2', browTh: 4.4,
  fw: 33, jw: 29, cw: 11, cy: 152, age: 2, beard: 'short', hairF: hairElder2, body: bodyElder2, sw: 92, lip: '#6a3a2e' });
def('monk2', { skin: '#f0d2ba', hair: '#3a3036', hair2: '#1e181c', hairHi: '#6a5a62', eye: '#4a6a5a', browCol: '#2a2226', browTh: 3.8,
  fw: 34, jw: 30.5, cw: 11.5, cy: 151, sq: 0.5, stubble: 0.25, hairF: hairMonk2, hairB: hairMonk2Back, body: bodyMonk2, sw: 98 });
def('scholar2', { bald: 1, skin: '#6a4430', sk2: '#4a2c1e', hair: '#9a948c', hair2: '#6a645c', hairHi: '#d8d2c8', eye: '#2a1a10', browCol: '#7a746c', browTh: 3.8,
  fw: 36, jw: 32, cw: 13, cy: 152, age: 1, beard: 'short', halfmoon: 1, hairF: hairScholar2, body: bodyScholar2, sw: 96, lip: '#5a3028' });
def('bargeman2', { bald: 1, skin: '#e9b896', sk2: '#c0866a', hair: '#b8562a', hair2: '#7a3418', hairHi: '#e88a50', eye: '#3a5a6a', browCol: '#a04a20', browTh: 4.8,
  fw: 40, jw: 39, cw: 17, cy: 154, nw: 27, sw: 114, sq: 1, freckles: 1, beard: 'full', hairF: hairBargeman2, body: bodyBargeman2, broken: 1 });
def('guard2', { skin: '#c48c6a', sk2: '#98624a', hair: '#9a948e', hair2: '#6a645e', hairHi: '#c8c2bc', eye: '#3a3a32', browCol: '#7a746e', browTh: 4.8,
  fw: 37, jw: 36, cw: 15, cy: 153, nw: 24, sw: 106, sq: 1, age: 1, stubble: 0.3, beard: 'moustache', scarBrow: 1, hairF: hairGuard2, body: bodyGuard2 });
def('innkeep2', { skin: '#c99c72', sk2: '#9e7050', hair: '#1c1614', hair2: '#0a0808', hairHi: '#5a4a44', eye: '#3a2614', browCol: '#141010', browTh: 3.2, browArch: 0.6,
  fw: 32, jw: 27, cw: 10, cy: 153, ey: 91, nose: 1.2, beard: 'moustache', mous: 0.95, mousTh: 0.45, hairF: hairInnkeep2, body: bodyInnkeep2, sw: 92 });

// Edric Brandt, restored: Hal's elder brother, mid-40s, thin from the lost years; greying, kind
def('edric_whole', { skin: '#d2a282', sk2: '#a87660', hair: '#4a3c34', hair2: '#2a201a', hairHi: '#a8a09a', hair3: '#1a1410', eye: '#5b7fa8', browCol: '#3a2e26', browTh: 4.8, browArch: 0.25,
  fw: 37, jw: 34, jy: 128, cw: 15, cy: 155, ey: 93, es: 18.5, ew: 19, my: 134, ny: 119, mw: 19, nw: 22, sw: 104, sq: 1, tilt: 0.8, brow: 1.4, age: 1, gaunt: 1,
  beard: 'short', beardGrey: 1, hairF: hairEdricWhole, body: bodyEdricWhole });

// Maren Brandt — Hal's father: a big old goatherd gone lean, Hal's blue eyes, a grey plait pinned up with a nail
def('maren', { skin: '#d4a284', sk2: '#a87460', hair: '#a8a49c', hair2: '#6e6a64', hairHi: '#e8e4dc', eye: '#5b7fa8', browCol: '#a8a49c', browTh: 5.2, browArch: 0.2,
  fw: 38, jw: 35, jy: 128, cw: 15, cy: 154, ey: 93, es: 18.5, ew: 18.5, my: 134, ny: 119, mw: 19, nw: 24, sw: 108, sq: 1, tilt: 0.8, brow: 1.4, age: 3, gaunt: 1, broken: 1,
  beard: 'short', beardGrey: 1, hairF: hairMaren, hairB: hairMarenBack, body: bodyMaren });
// The First Ringer — a tall grey robed shape with a cracked bell where its head should be (all expressions share one drawing)
def('firstringer', { skin: '#5a5c64', hair: '#3a3c44', hair2: '#2a2c34', hairHi: '#6a6c74', eye: '#9ab0ff', custom: firstRingerPortrait });

// ------------------------------------------------------------------ main entry
let _offC = null;
function _off(px) {
  if (typeof document === 'undefined') return null;
  if (!_offC) _offC = document.createElement('canvas');
  if (_offC.width !== px) { _offC.width = px; _offC.height = px; }
  return _offC;
}
function exprFor(ch, expr) {
  const E = EX[expr] || EX.neutral;
  const o = ch.exo && ch.exo[expr];
  if (!o) return E;
  return Object.assign({}, E, o, { m: Object.assign({}, E.m, o.m || {}) });
}
function _drawPortrait(ctx, who, expr = 'neutral', x = 0, y = 0, size = 200, opts = {}) {
  const ch = C[who] || C.guard;
  const t = opts.t || 0;
  const E = exprFor(ch, expr);
  const ph = (t + (ch.seed % 100) / 23) % 4.3;
  const blink = !E.closed && t > 0 && ph < 0.13;
  ctx.save();
  try {
    ctx.translate(x, y);
    ctx.scale(size / 200, size / 200);
    ctx.beginPath(); ctx.rect(0, 0, 200, 200); ctx.clip();
    if (opts.flip) { ctx.translate(200, 0); ctx.scale(-1, 1); }
    const br = Math.sin(t * 1.6 + ch.seed % 7) * 0.5;
    if (ch.hollow) {
      let sc = 1; try { const m = ctx.getTransform(); sc = Math.hypot(m.a, m.b); } catch (e) { sc = size / 200; }
      const px = Math.max(16, Math.min(1024, Math.ceil(200 * sc)));
      const off = _off(px);
      if (off) {
        const o = off.getContext('2d');
        o.setTransform(1, 0, 0, 1, 0, 0); o.clearRect(0, 0, px, px);
        o.globalCompositeOperation = 'source-over'; o.globalAlpha = 1;
        o.scale(px / 200, px / 200); frame(o, br);
        o.save(); draw(o, ch, E, blink, t); o.restore();
        ctx.drawImage(off, 0, 0, 200, 200);
        return;
      }
    }
    frame(ctx, br);
    draw(ctx, ch, E, blink, t);
  } finally {
    ctx.restore();
  }
}
// head fills ~65% of the box; shoulders run off both edges
function frame(c, br) { c.translate(100, 200); c.scale(1.02, 1.02); c.translate(-100, -180 + br * 0.4); }

function draw(c, ch, E, blink, t) {
  if (ch.custom) { ch.custom(c, ch, E, t); return; }
  const hx = 100, cx = hx + ch.tx;
  if (ch.hairB) { c.save(); ch.hairB(c, ch, t); c.restore(); }
  neckDraw(c, ch, cx);
  c.save(); ch.body(c, ch, t); c.restore();
  if (ch.after) { c.save(); ch.after(c, ch, t); c.restore(); }
  earDraw(c, ch, hx - ch.fw * 1.0, 1);
  earDraw(c, ch, hx + ch.fw * 0.94, -1);
  const face = facePath(ch);
  c.fillStyle = ch.skin; face(c); c.fill();
  c.save(); face(c); c.clip();
  shadeFace(c, ch, cx, E);
  if (ch.age) wrinkles(c, ch, cx);
  if (ch.freckles) freckles(c, ch, cx);
  if (ch.soot) { c.fillStyle = 'rgba(50,34,34,.16)'; ellipse(c, cx - 25, ch.ey + 26, 5, 2, -0.4); c.fill(); }
  if (ch.stubble) stubble(c, ch, cx);
  if (ch.gaunt) { for (const s of [-1, 1]) { c.fillStyle = rgba(ch.sk2, 0.35); ellipse(c, cx + s * (ch.es + 6), ch.ey + 24, 6, 9, s * 0.2); c.fill(); } }
  c.restore();
  if (ch.beard) beard(c, ch, cx);
  // features
  const ey = ch.ey;
  for (const s of [-1, 1]) {
    const ex = cx + s * ch.es - (s > 0 ? 1 : 0), ws = s > 0 ? 0.9 : 1.02;
    const lift = E.b[0] + (E.bAsym ? (s < 0 ? E.bAsym[0] : E.bAsym[1]) : 0);
    browDraw(c, ch, ex, ey - 13 - lift + (ch.brow ? 0.6 : 0), ch.ew * ws, s, E.b[1]);
    if (E.closed || blink) closedEye(c, ch, ex, ey, ch.ew * ws, s);
    else {
      let open = E.e[0] * ch.eo, low = E.e[1];
      if (E.squint && s > 0) { open *= 0.35; low = 0.7; }
      eyeDraw(c, ch, ex, ey, ch.ew * ws, s, open, low, E.e[2] || 0, E.e[3] || 0, E.e[4]);
    }
    if (E.crinkle && !E.closed) { c.strokeStyle = rgba(ch.sk3, 0.55); c.lineWidth = 0.9; const ox = ex + s * ch.ew * 0.6; for (let k = 0; k < 2; k++) { c.beginPath(); c.moveTo(ox, ey + 1 + k * 3); c.lineTo(ox + s * 4, ey + 0 + k * 4.5); c.stroke(); } }
  }
  if (ch.tired) { c.strokeStyle = rgba(ch.sk3, 0.45); c.lineWidth = 0.9; for (const s of [-1, 1]) { const ex = cx + s * ch.es; c.beginPath(); c.moveTo(ex - 6, ey + 7); c.quadraticCurveTo(ex, ey + 9.5, ex + 6, ey + 7); c.stroke(); } }
  noseDraw(c, ch, cx, E);
  if (E.cheek) cheeks(c, ch, cx, E.cheek);
  mouthDraw(c, ch, cx, E.m);
  if (ch.beard === 'short' || ch.beard === 'full' || ch.beard === 'moustache' || ch.beard === 'long' || ch.beard === 'trim') moustache(c, ch, cx, E.m);
  if (ch.scarBrow) { c.strokeStyle = rgba(ch.hiSkin, 0.85); c.lineWidth = 1.4; c.beginPath(); c.moveTo(cx - 25, ey - 22); c.lineTo(cx - 21, ey - 9); c.stroke(); }
  if (ch.scar === 'chin') { c.strokeStyle = rgba(ch.hiSkin, 0.9); c.lineWidth = 1.1; c.beginPath(); c.moveTo(cx - 9, ch.cy - 9); c.lineTo(cx - 4, ch.cy - 5); c.stroke(); }
  c.save(); ch.hairF(c, ch, t, E); c.restore();
  if (ch.glasses) glasses(c, ch, cx, ey, t);
  if (ch.halfmoon) halfmoon(c, ch, cx, ey);
  if (ch.earring) { c.strokeStyle = '#e8b848'; c.lineWidth = 2; c.beginPath(); arcS(c, hx - ch.fw - 1, ey + 22, 4.5, 0.2, TAU - 0.2); c.stroke(); c.fillStyle = '#fff4c0'; c.fillRect(hx - ch.fw - 6, ey + 21, 1.6, 1.6); }
  if (E.warm && !E.blush) { for (const s of [-1, 1]) { c.fillStyle = rgba('#ff6a5a', 0.13 * E.warm); ellipse(c, cx + s * (ch.es + 4), ey + 15, 9, 4); c.fill(); } }
  if (E.blush || ch.rosy) {
    const a = E.blush ? 0.4 : 0.2;
    for (const s of [-1, 1]) {
      c.fillStyle = rgba('#ff5e5e', a); ellipse(c, cx + s * (ch.es + 4), ey + 15, 9, 4.2); c.fill();
      if (E.blush) { c.strokeStyle = rgba('#c8403e', 0.45); c.lineWidth = 0.9; for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(cx + s * (ch.es + 4) - 5 + k * 4, ey + 17); c.lineTo(cx + s * (ch.es + 4) - 3 + k * 4, ey + 13.5); c.stroke(); } }
    }
  }
  if (E.sweat) { c.fillStyle = '#d6f2ff'; c.strokeStyle = '#6aa8d0'; c.lineWidth = 1; const sx = hx + ch.fw - 5, sy = 68; c.beginPath(); c.moveTo(sx, sy); c.quadraticCurveTo(sx + 6, sy + 10, sx, sy + 12); c.quadraticCurveTo(sx - 6, sy + 10, sx, sy); c.fill(); c.stroke(); }
  if (ch.hollow) hollowFx(c, ch, t);
}

// ------------------------------------------------------------------ anatomy
function facePath(ch) {
  const hx = 100, cx = hx + ch.tx, fw = ch.fw, jw = ch.jw, cw = ch.cw, cy = ch.cy, ey = ch.ey, sq = ch.sq > 0.5;
  const P = [
    T(hx - 2, 36), T(hx + fw * 0.86, 46), T(hx + fw * 0.99 - 1, 72), T(hx + fw * 0.98 - 1, ey + 9), T(hx + fw * 0.88 - 1, ey + 24),
    T(hx + jw * 0.92, ch.jy, sq), T(cx + cw, cy - 5, sq), T(cx + cw * 0.15, cy), T(cx - cw * 1.0, cy - 1.5),
    T(cx - cw * 1.25 - 1, cy - 6, sq), T(hx - jw * 1.04, ch.jy - 1, sq), T(hx - fw * 1.0, ey + 24), T(hx - fw * 1.04, ey + 8), T(hx - fw * 1.03, 72), T(hx - fw * 0.88, 46),
  ];
  return c => shape(c, P);
}
function neckDraw(c, ch, cx) {
  const hx = 100, nw = ch.nw;
  c.fillStyle = ch.skin;
  c.beginPath(); c.moveTo(hx - nw + 2, 112); c.lineTo(hx + nw - 2, 112); c.quadraticCurveTo(hx + nw, 150, hx + nw + 6, 176); c.lineTo(hx - nw - 6, 176); c.quadraticCurveTo(hx - nw, 150, hx - nw + 2, 112); c.fill();
  // cast shadow under the jaw
  c.fillStyle = rgba(ch.sk2, 0.95);
  c.beginPath(); c.moveTo(hx - nw, 120); c.quadraticCurveTo(cx - 4, ch.cy + 14, hx + nw + 2, 120); c.lineTo(hx + nw + 2, 148); c.quadraticCurveTo(cx, ch.cy + 22, hx - nw, 136); c.fill();
  // far-side neck plane + sternocleidomastoid line
  c.fillStyle = rgba(ch.sk2, 0.75); c.beginPath(); c.moveTo(hx + nw * 0.4, 118); c.lineTo(hx + nw, 118); c.quadraticCurveTo(hx + nw + 1, 150, hx + nw + 6, 176); c.lineTo(hx + nw * 0.3, 176); c.fill();
  c.strokeStyle = rgba(ch.sk2, 0.6); c.lineWidth = 1.2; c.beginPath(); c.moveTo(hx - nw * 0.7, 132); c.quadraticCurveTo(hx - nw * 0.3, 150, hx - 2, 166); c.stroke();
  // Adam's apple hint
  c.fillStyle = rgba(ch.hiSkin, 0.4); ellipse(c, cx - 1, ch.cy + 14, 3, 4); c.fill();
  c.strokeStyle = rgba(ch.rim, 0.6); c.lineWidth = 1.8; c.beginPath(); c.moveTo(hx + nw - 1, 124); c.quadraticCurveTo(hx + nw + 1, 150, hx + nw + 6, 174); c.stroke();
}
function earDraw(c, ch, x, s) {
  const y = ch.ey + 8;
  c.fillStyle = s > 0 ? ch.skin : ch.sk2;
  ellipse(c, x, y, 6.5, 11, s * 0.12); c.fill();
  if (s > 0) {
    c.strokeStyle = ch.sk2; c.lineWidth = 1.4;
    c.beginPath(); arcS(c, x + 0.5, y, 5, Math.PI * 0.6, Math.PI * 1.5); c.stroke();
    c.beginPath(); c.moveTo(x + 2, y - 3); c.quadraticCurveTo(x - 2, y + 1, x + 2, y + 5); c.stroke();
  }
}
function shadeFace(c, ch, cx, E) {
  const hx = 100, ey = ch.ey, fw = ch.fw;
  // far-side plane: down the temple, cut in under the cheekbone, along the jaw
  c.fillStyle = rgba(ch.sk2, 0.7);
  c.beginPath(); c.moveTo(hx + fw * 0.62, 38);
  c.bezierCurveTo(hx + fw * 0.78, 62, hx + fw * 0.66, ey + 2, hx + fw * 0.7, ey + 10);
  c.quadraticCurveTo(cx + ch.es + 2, ey + 22, cx + ch.cw + 3, ch.my + 2);
  c.quadraticCurveTo(cx + ch.cw + 2, ch.cy - 8, cx + ch.cw * 0.6, ch.cy + 4);
  c.lineTo(210, ch.cy + 10); c.lineTo(210, 30); c.fill();
  // brow ridge / eye sockets
  for (const s of [-1, 1]) {
    const ex = cx + s * ch.es;
    c.fillStyle = rgba(ch.sk2, s > 0 ? 0.42 : 0.3); ellipse(c, ex + s * 1, ey - 4, ch.ew * 0.62, 6.5); c.fill();
  }
  c.fillStyle = rgba(ch.sk2, 0.3); ellipse(c, cx, ey - 2, 4, 7); c.fill();
  // near cheekbone shadow (diagonal under the bone)
  c.fillStyle = rgba(ch.sk2, 0.22);
  ellipse(c, cx - ch.es - 9, ey + 21, 9, 3, 0.5); c.fill();
  // chin: shadow under the lower lip, light on the chin pad
  c.fillStyle = rgba(ch.sk2, 0.5); ellipse(c, cx + 1, ch.my + 9, 7 * ch.chin, 2.2); c.fill();
  c.fillStyle = rgba(ch.hiSkin, 0.3); ellipse(c, cx - 2, ch.cy - 7, 6 * ch.chin, 3.5); c.fill();
  if (ch.sq > 0.7) { c.strokeStyle = rgba(ch.sk2, 0.45); c.lineWidth = 1; c.beginPath(); c.moveTo(cx + 1, ch.cy - 7); c.lineTo(cx + 1, ch.cy - 2); c.stroke(); }
  // jaw underside
  c.fillStyle = rgba(ch.sk2, 0.55);
  c.beginPath(); c.moveTo(hx - ch.jw - 4, ch.jy + 2); c.quadraticCurveTo(cx, ch.cy + 1, hx + ch.jw + 4, ch.jy - 2); c.lineTo(210, 210); c.lineTo(-10, 210); c.fill();
  // hairline shadow / bald sheen
  if (!ch.bald) { c.fillStyle = rgba(ch.sk2, 0.4); ellipse(c, hx, 50, fw * 1.1, 14); c.fill(); }
  else { c.fillStyle = rgba('#ffffff', 0.12); ellipse(c, hx - 10, 48, 12, 5, -0.3); c.fill(); }
  // warm key highlights: forehead, near cheekbone
  c.fillStyle = rgba(ch.hiSkin, 0.32); ellipse(c, cx - 10, 64, 10, 5, -0.2); c.fill();
  c.fillStyle = rgba(ch.hiSkin, 0.38); ellipse(c, cx - ch.es - 3, ey + 11, 7, 3.2, -0.3); c.fill();
  // cool rim along the far contour
  c.strokeStyle = rgba(ch.rim, 0.8); c.lineWidth = 2.2;
  c.beginPath(); c.moveTo(hx + fw * 0.98 - 1, 66); c.quadraticCurveTo(hx + fw * 1.0, ey + 14, hx + ch.jw * 0.9, ch.jy); c.lineTo(cx + ch.cw, ch.cy - 5); c.stroke();
}
function cheeks(c, ch, cx, k) {
  // smiles reach the eyes: cheeks lift, nasolabial folds deepen
  for (const s of [-1, 1]) {
    c.fillStyle = rgba(ch.hiSkin, 0.28 * k); ellipse(c, cx + s * (ch.es + 2), ch.ey + 13 - k, 8, 3.6); c.fill();
    c.strokeStyle = rgba(ch.sk3, (ch.age ? 0.38 : 0.22) * Math.min(1, k)); c.lineWidth = 1;
    c.beginPath(); c.moveTo(cx + s * 9, ch.ny + 1); c.quadraticCurveTo(cx + s * 15, ch.my - 4, cx + s * (ch.mw * 0.55 + 4), ch.my + 3); c.stroke();
  }
}
function wrinkles(c, ch, cx) {
  const a = ch.age, ey = ch.ey;
  c.strokeStyle = rgba(ch.sk3, 0.4 + a * 0.08); c.lineWidth = 1;
  for (const s of [-1, 1]) {
    const ex = cx + s * ch.es;
    for (let k = 0; k < a; k++) { c.beginPath(); c.moveTo(ex + s * 12, ey - 1 + k * 3); c.lineTo(ex + s * 16, ey - 2 + k * 4.5); c.stroke(); }
    c.beginPath(); c.moveTo(ex - 7, ey + 8); c.quadraticCurveTo(ex, ey + 11, ex + 7, ey + 8); c.stroke();
    c.beginPath(); c.moveTo(cx + s * 9, ch.ny + 2); c.quadraticCurveTo(cx + s * 14, ch.my, cx + s * 13, ch.my + 8); c.stroke();
  }
  for (let k = 0; k < Math.min(3, a + 1); k++) { c.beginPath(); c.moveTo(cx - 14, 60 + k * 5); c.quadraticCurveTo(cx, 57 + k * 5, cx + 14, 60 + k * 5); c.stroke(); }
}
function freckles(c, ch, cx) {
  c.fillStyle = rgba('#a85a3a', 0.42);
  const pts = [[-24, 104], [-19, 107], [-14, 103], [-21, 100], [14, 103], [19, 106], [23, 102], [-6, 100], [5, 101], [-27, 108]];
  for (const [dx, y] of pts) { circle(c, cx + dx, y + ch.ey - 92, 0.9); c.fill(); }
}
function stubble(c, ch, cx) {
  const hx = 100, my = ch.my, a = ch.stubble;
  const region = () => { c.beginPath(); c.moveTo(hx - ch.fw * 1.02, ch.ey + 10); c.quadraticCurveTo(hx - ch.jw, ch.jy + 4, cx - ch.cw, ch.cy + 2); c.lineTo(cx + ch.cw, ch.cy + 2); c.quadraticCurveTo(hx + ch.jw, ch.jy + 4, hx + ch.fw, ch.ey + 10);
    c.lineTo(hx + ch.fw * 0.72, ch.ey + 18); c.quadraticCurveTo(cx + 14, my - 10, cx, my - 8); c.quadraticCurveTo(cx - 14, my - 10, hx - ch.fw * 0.76, ch.ey + 18); c.closePath(); };
  c.fillStyle = rgba(ch.hair, a * 0.55); region(); c.fill();
  c.save(); region(); c.clip();
  const R = rng(ch.seed); c.fillStyle = rgba(ch.hair2, a * 0.6);
  for (let i = 0; i < 260; i++) { const x = hx - 40 + R() * 80, y = ch.ey + 10 + R() * 60; c.fillRect(x, y, 0.6, 0.6); }
  c.restore();
  c.fillStyle = rgba(ch.hair, a * 0.4); ellipse(c, cx, my - 6, 11, 3.5); c.fill();
}
function beard(c, ch, cx) {
  const hx = 100, b = ch.beard, my = ch.my;
  if (b === 'moustache') return;
  if (b === 'goatee') { c.fillStyle = ch.hair; shape(c, [T(cx - 8, my + 6), T(cx + 8, my + 6), T(cx + 6, ch.cy + 2), T(cx, ch.cy + 9, 1), T(cx - 6, ch.cy + 2)]); c.fill(); return; }
  const ext = b === 'full' ? 12 : b === 'long' ? 34 : b === 'trim' ? -1 : 5;
  const top = b === 'trim' ? 20 : 0;
  // soft halo of stubble into the cheek, then the mass with a tufted upper edge
  c.save(); facePath(ch)(c); c.clip();
  c.fillStyle = lin2(c, ch.ey + 6 + top, ch.ey + 26 + top, rgba(ch.hair, 0), rgba(ch.hair, b === 'trim' ? 0.22 : 0.35));
  c.fillRect(hx - 50, ch.ey + 6 + top, 100, 60);
  c.restore();
  const P = [];
  const n = 7;
  const ax = hx - ch.fw * 1.0, ay = ch.ey + 4 + top, bx = cx - 15, by = my - 1;
  P.push(T(ax, ay));
  for (let i = 1; i < n; i++) { const u = i / n; P.push(T(ax + (bx - ax) * u + (i % 2 ? 1.5 : -1), ay + (by - ay) * u + (i % 2 ? 2.5 : -1.5), i % 2 === 0)); }
  P.push(T(bx, by), T(cx - 9, my + 7), T(cx, my + 9), T(cx + 9, my + 7), T(cx + 14, my - 1));
  const fx0 = cx + 14, fy0 = my - 1, fx1 = hx + ch.fw * 0.96, fy1 = ch.ey + 6 + top;
  for (let i = 1; i < n; i++) { const u = i / n; P.push(T(fx0 + (fx1 - fx0) * u + (i % 2 ? -1.5 : 1), fy0 + (fy1 - fy0) * u + (i % 2 ? 2.5 : -1.5), i % 2 === 0)); }
  P.push(T(fx1, fy1), T(hx + ch.jw * 0.96, ch.jy), T(cx + ch.cw + 4, ch.cy + ext * 0.6), T(cx, ch.cy + ext, b === 'long' ? 1 : 0), T(cx - ch.cw - 4, ch.cy + ext * 0.6), T(hx - ch.jw * 1.07, ch.jy));
  c.fillStyle = b === 'trim' ? rgba(ch.hair, 0.78) : ch.hair;
  shape(c, P); c.fill();
  c.save(); shape(c, P); c.clip();
  c.fillStyle = rgba(ch.hair3 || ch.hair2, 0.9); c.beginPath(); c.moveTo(hx + 8, ch.jy - 8); c.quadraticCurveTo(hx + ch.jw, ch.jy + 4, cx + 4, ch.cy + ext + 4); c.lineTo(210, 210); c.lineTo(210, 90); c.fill();
  c.strokeStyle = rgba(ch.hairHi, 0.4); c.lineWidth = 0.9;
  for (let i = 0; i < 16; i++) { const x = hx - ch.jw + i * ch.jw * 2 / 16; c.beginPath(); c.moveTo(x, ch.jy - 10 + Math.abs(i - 8) * -0.8); c.quadraticCurveTo(x + 2, ch.jy, x + (cx - x) * 0.25, ch.jy + 8 + (b === 'long' ? 20 : 6)); c.stroke(); }
  if (ch.beardGrey) { c.strokeStyle = rgba('#d8d4cc', 0.55); c.lineWidth = 0.9; const Rg = rng(ch.seed + 9); for (let i = 0; i < 40; i++) { const x = hx - ch.jw + Rg() * ch.jw * 2, y = ch.jy - 8 + Rg() * 30; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 0.8, y + 3); c.stroke(); } }
  c.strokeStyle = rgba(ch.rim, 0.5); c.lineWidth = 2; c.beginPath(); c.moveTo(hx + ch.fw * 0.96, ch.ey + 8); c.lineTo(hx + ch.jw * 0.96, ch.jy); c.lineTo(cx + ch.cw + 4, ch.cy + ext * 0.6); c.stroke();
  c.restore();
}
function moustache(c, ch, cx, M) {
  const my = ch.my, cu = (M.c || 0) * 2;
  c.fillStyle = ch.beard === 'trim' ? rgba(ch.hair, 0.92) : ch.hair;
  const big = ch.mous || (ch.beard === 'moustache' ? 1.35 : 1), th = ch.mousTh || (ch.beard === 'trim' ? 0.7 : 1);
  shape(c, [T(cx - 14 * big, my + 1 - cu, 1), T(cx - 9, my - 8 * th - 1), T(cx, my - 7 * th - 0.5), T(cx + 9, my - 8 * th - 1), T(cx + 14 * big, my + 1 - cu, 1), T(cx + 7, my - 2.5), T(cx, my - 3.2), T(cx - 7, my - 2.5)]);
  c.fill();
  c.strokeStyle = rgba(ch.hairHi, 0.5); c.lineWidth = 1; c.beginPath(); c.moveTo(cx - 10, my - 6); c.quadraticCurveTo(cx - 4, my - 7.5, cx - 1, my - 6); c.stroke();
}
function browDraw(c, ch, ex, by, w, s, inner) {
  // inner end is toward the nose: for s<0 (left eye) inner is +x
  const dir = -s, th = ch.browTh;
  const xi = ex + dir * w * 0.5, xo = ex - dir * w * 0.66;
  const yi = by + inner * 0.9, yo = by + 1.5 - inner * 0.25 + (1 - ch.browArch) * -1;
  const ym = by - 1 - ch.browArch * 3 + (inner > 0 ? inner * 0.15 : inner * 0.35);
  c.fillStyle = ch.browCol;
  c.beginPath();
  c.moveTo(xi, yi - th * 0.55);
  c.quadraticCurveTo(ex, ym - th * 0.6, xo, yo - th * 0.15);
  c.quadraticCurveTo(ex, ym + th * 0.5, xi, yi + th * 0.5);
  c.closePath(); c.fill();
  // a few hairs at the inner end
  c.strokeStyle = ch.browCol; c.lineWidth = 0.8;
  for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(xi - dir * k * 1.6, yi + th * 0.4); c.lineTo(xi - dir * (k * 1.6 + 2), yi - th * 0.7); c.stroke(); }
}
function eyeDraw(c, ch, x, y, w, s, open, low, lx, ly, wide) {
  const h = w * 0.3 * open, x0 = x - w / 2, x1 = x + w / 2;
  // outer corner set by tilt: negative = lifted
  const yl = y + (s < 0 ? ch.tilt : 0), yr = y + (s > 0 ? ch.tilt : 0);
  const pk = s < 0 ? 0.6 : 0.4; // upper lid peaks toward the inner corner
  const lowY = y + w * 0.15 * (1 - low);
  const up = () => { c.moveTo(x0, yl); c.bezierCurveTo(x0 + w * pk * 0.5, y - h * 1.25, x0 + w * (pk + (1 - pk) * 0.5), y - h * 1.2, x1, yr); };
  const path = () => { c.beginPath(); up(); c.bezierCurveTo(x1 - w * 0.25, lowY + 1, x0 + w * 0.25, lowY + 1, x0, yl); c.closePath(); };
  c.fillStyle = '#eee6de'; path(); c.fill();
  c.save(); path(); c.clip();
  const ir = w * (wide ? 0.2 : 0.25), ix = x + lx * w * 0.24 + s * 0.3, iy = y - h * 0.05 + ly * 2.2;
  c.fillStyle = shade(ch.eye, -0.45); circle(c, ix, iy, ir + 0.6); c.fill();
  c.fillStyle = ch.eye; circle(c, ix, iy, ir); c.fill();
  c.fillStyle = shade(ch.eye, 0.32); ellipse(c, ix + 0.4, iy + ir * 0.45, ir * 0.7, ir * 0.42); c.fill();
  c.fillStyle = '#0c0808'; circle(c, ix, iy, ir * (wide ? 0.36 : 0.46)); c.fill();
  c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); up(); c.lineTo(x1, y - h * 2); c.lineTo(x0, y - h * 2); c.closePath(); c.fill();
  c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(x0, y - h * 1.3, w, h * 0.75);
  c.fillStyle = '#ffffff'; circle(c, ix - ir * 0.38, iy - ir * 0.35, ir * 0.3); c.fill();
  c.fillStyle = 'rgba(255,255,255,.8)'; circle(c, ix + ir * 0.42, iy + ir * 0.38, ir * 0.13); c.fill();
  c.restore();
  // heavy upper lid line, thickening to the outer corner
  c.strokeStyle = ch.lash; c.lineCap = 'round'; c.lineWidth = 2.3;
  c.beginPath(); up(); c.stroke();
  const ox = s < 0 ? x0 : x1, oy = s < 0 ? yl : yr;
  c.lineWidth = 1.8; c.beginPath(); c.moveTo(ox + (s < 0 ? 2 : -2), oy - 0.8); c.lineTo(ox + (s < 0 ? -2 : 2), oy + 0.2); c.stroke();
  // lower lid
  c.strokeStyle = rgba(ch.sk3, 0.55); c.lineWidth = 0.9;
  c.beginPath(); c.moveTo(x0 + w * 0.1, lowY - 0.2 + (s < 0 ? ch.tilt * 0.5 : 0)); c.quadraticCurveTo(x, lowY + 2, x1 - w * 0.08, yr + 1); c.stroke();
  // lid crease
  c.strokeStyle = rgba(ch.sk3, 0.6); c.lineWidth = 1;
  c.beginPath(); c.moveTo(x0 + w * 0.15, yl - h * 0.9 - 2.5); c.quadraticCurveTo(x0 + w * pk, y - h * 1.3 - 4.5, x1 - w * 0.06, yr - h * 0.7 - 2.8); c.stroke();
}
function closedEye(c, ch, x, y, w, s) {
  const x0 = x - w / 2, x1 = x + w / 2;
  c.strokeStyle = ch.lash; c.lineWidth = 2.1; c.lineCap = 'round';
  c.beginPath(); c.moveTo(x0, y); c.quadraticCurveTo(x, y + 4, x1, y); c.stroke();
  const ox = s < 0 ? x0 : x1;
  c.lineWidth = 1.3; c.beginPath(); c.moveTo(ox, y); c.lineTo(ox + (s < 0 ? -2.5 : 2.5), y + 1.4); c.stroke();
  c.strokeStyle = rgba(ch.sk3, 0.6); c.lineWidth = 1; c.beginPath(); c.moveTo(x0 + 3, y - 5); c.quadraticCurveTo(x, y - 7.5, x1 - 2, y - 5); c.stroke();
}
function noseDraw(c, ch, cx, E) {
  const ny = ch.ny, ey = ch.ey, k = ch.nose;
  // side plane on the shadow side
  c.fillStyle = rgba(ch.sk2, 0.6);
  c.beginPath(); c.moveTo(cx + 3, ey - 1); c.quadraticCurveTo(cx + 5 * k, ey + 10, cx + 8 * k, ny - 1); c.lineTo(cx + 3, ny - 1); c.quadraticCurveTo(cx + 2.5, ey + 10, cx + 3, ey - 1); c.fill();
  // bridge line (with a healed break / a bump)
  c.strokeStyle = rgba(ch.sk3, 0.65); c.lineWidth = 1.3; c.lineCap = 'round';
  c.beginPath(); c.moveTo(cx + 3.5, ey + 1);
  if (ch.broken) { c.quadraticCurveTo(cx + 5, ey + 7, cx + 6.5, ey + 9); c.lineTo(cx + 5, ey + 12); c.quadraticCurveTo(cx + 6 * k, ny - 7, cx + 8 * k, ny - 1); }
  else if (ch.bump) { c.quadraticCurveTo(cx + 6.5, ey + 8, cx + 5.5, ey + 13); c.quadraticCurveTo(cx + 6 * k, ny - 6, cx + 8 * k, ny - 1); }
  else c.quadraticCurveTo(cx + 5 * k, ny - 8, cx + 7.5 * k, ny - 1);
  c.stroke();
  // bridge highlight on the lit side
  c.strokeStyle = rgba(ch.hiSkin, 0.55); c.lineWidth = 1.5;
  c.beginPath(); c.moveTo(cx - 0.5, ey + 3); c.quadraticCurveTo(cx, ny - 10, cx + 0.5, ny - 5); c.stroke();
  if (ch.broken) { c.fillStyle = rgba(ch.hiSkin, 0.6); ellipse(c, cx + 1.5, ey + 9, 1.6, 1.4); c.fill(); }
  // tip, wings and nostrils
  const fl = E && E.flare ? 1.2 : 1;
  c.fillStyle = rgba(ch.sk2, 0.85);
  c.beginPath(); c.moveTo(cx + 8 * k, ny - 1); c.quadraticCurveTo(cx + 6.5 * k, ny + 4, cx - 1, ny + 3.6); c.quadraticCurveTo(cx - 6, ny + 3.5, cx - 6.5 * fl, ny + 0.5); c.quadraticCurveTo(cx - 3, ny + 2, cx + 1, ny + 1.6); c.quadraticCurveTo(cx + 5, ny + 1, cx + 8 * k, ny - 1); c.fill();
  c.strokeStyle = rgba(ch.sk3, 0.8); c.lineWidth = 1.2;
  c.beginPath(); c.moveTo(cx - 6 * fl, ny - 0.5); c.quadraticCurveTo(cx - 6.5 * fl, ny + 3, cx - 3, ny + 3.2); c.stroke();
  c.beginPath(); c.moveTo(cx + 4, ny + 3.4); c.quadraticCurveTo(cx + 7.5 * k, ny + 3.2, cx + 8.2 * k, ny); c.stroke();
  c.fillStyle = rgba(ch.sk3, 0.85); ellipse(c, cx - 2.6, ny + 2.6, 1.6, 0.9, 0.2); c.fill(); ellipse(c, cx + 3.6, ny + 2.8, 1.4, 0.8, -0.2); c.fill();
  c.fillStyle = rgba(ch.hiSkin, 0.6); ellipse(c, cx + 1, ny - 2.5, 2, 1.3); c.fill();
  // philtrum
  c.strokeStyle = rgba(ch.sk2, 0.5); c.lineWidth = 1; c.beginPath(); c.moveTo(cx - 1.5, ny + 5); c.lineTo(cx - 1.5, ch.my - 4); c.moveTo(cx + 2.5, ny + 5); c.lineTo(cx + 2.5, ch.my - 4); c.stroke();
}
function mouthDraw(c, ch, cx, M) {
  const my = ch.my, w = ch.mw * (M.w || 1), cu = M.c || 0, as = M.asym || 0;
  const xl = cx - w / 2 + 0.5, xr = cx + w / 2 + 0.5;
  const yl = my - cu * 4 + as * 1.6, yr = my - cu * 4 - as * 3;
  const lineCol = mix(ch.lip, '#200808', 0.6), upCol = mix(ch.lip, '#3a1414', 0.2);
  if (M.oo) {
    c.fillStyle = '#3e161a'; ellipse(c, cx + 1, my + 2, 4.6, 5.8); c.fill();
    c.strokeStyle = upCol; c.lineWidth = 1.8; c.stroke();
    c.fillStyle = rgba(ch.hiSkin, 0.4); ellipse(c, cx + 0.5, my + 9.5, 3, 1); c.fill();
    return;
  }
  if (M.o) {
    const oh = M.o * 11;
    const up = my - 1.5 + cu * 1.6, dn = my + oh + cu * 4;
    const path = () => { c.beginPath(); c.moveTo(xl, yl); c.bezierCurveTo(xl + w * 0.25, up, xr - w * 0.25, up, xr, yr); c.bezierCurveTo(xr - w * 0.2, dn, xl + w * 0.2, dn, xl, yl); c.closePath(); };
    c.fillStyle = '#3e161a'; path(); c.fill();
    c.save(); path(); c.clip();
    if (M.teeth) { c.fillStyle = '#f4efe6'; c.beginPath(); c.moveTo(xl, yl - 2); c.bezierCurveTo(xl + w * 0.25, up - 2, xr - w * 0.25, up - 2, xr, yr - 2); c.lineTo(xr, yr + 1); c.bezierCurveTo(xr - w * 0.25, up + 4.2, xl + w * 0.25, up + 4.2, xl, yl + 1); c.fill(); c.fillStyle = 'rgba(0,0,0,.1)'; c.fillRect(cx - 0.3, up, 0.8, 3.6); }
    c.fillStyle = '#b8565e'; ellipse(c, cx + 1, dn - 1, w * 0.26, 3.2); c.fill();
    c.restore();
    c.strokeStyle = upCol; c.lineWidth = 1.8; path(); c.stroke();
    c.fillStyle = rgba(ch.lip, 0.55); ellipse(c, cx + 1, dn - 0.5, w * 0.24, 1.8); c.fill();
    c.fillStyle = rgba(ch.hiSkin, 0.4); ellipse(c, cx, dn - 0.8, w * 0.1, 0.8); c.fill();
    c.fillStyle = rgba(ch.sk2, 0.5); ellipse(c, cx + 1, dn + 4, w * 0.22, 1.4); c.fill();
    return;
  }
  const midY = my + cu * 2.4 - as * 0.6;
  const press = M.press ? 0.5 : 1;
  // upper lip with a cupid's bow
  c.fillStyle = upCol;
  c.beginPath(); c.moveTo(xl, yl);
  c.quadraticCurveTo(cx - 4, my - 3 * press + cu * 0.3, cx - 1.5, my - 3.2 * press);
  c.quadraticCurveTo(cx + 0.5, my - 2.2 * press, cx + 2.5, my - 3.2 * press);
  c.quadraticCurveTo(cx + 6, my - 3 * press + cu * 0.3, xr, yr);
  c.bezierCurveTo(xr - w * 0.3, midY, xl + w * 0.3, midY, xl, yl); c.fill();
  // lower lip
  c.fillStyle = rgba(ch.lip, 0.75 * press + 0.15);
  c.beginPath(); c.moveTo(xl + 2, yl + 0.6); c.bezierCurveTo(xl + w * 0.3, midY + 1, xr - w * 0.3, midY + 1, xr - 2, yr + 0.6);
  c.quadraticCurveTo(cx + 1, midY + 5.5 * press + 0.5, xl + 2, yl + 0.6); c.fill();
  c.fillStyle = rgba(ch.hiSkin, 0.55); ellipse(c, cx - 0.5, midY + 2.6 * press, w * 0.16, 1); c.fill();
  // mouth line
  c.strokeStyle = lineCol; c.lineWidth = M.firm || M.press ? 1.9 : 1.5; c.lineCap = 'round';
  c.beginPath(); c.moveTo(xl, yl); c.bezierCurveTo(xl + w * 0.3, midY, xr - w * 0.3, midY, xr, yr); c.stroke();
  if (cu > 0.4 || as > 0.5) { c.lineWidth = 1.1; c.strokeStyle = rgba(lineCol, 0.7); for (const [x, y, d, on] of [[xl, yl, -1, cu > 0.4], [xr, yr, 1, true]]) { if (!on) continue; c.beginPath(); c.moveTo(x + d * 0.5, y - 1.5); c.quadraticCurveTo(x + d * 2, y, x + d * 0.8, y + 1.8); c.stroke(); } }
  if (cu < -0.3) { c.strokeStyle = rgba(ch.sk3, 0.4); c.lineWidth = 0.9; for (const [x, y, d] of [[xl, yl, -1], [xr, yr, 1]]) { c.beginPath(); c.moveTo(x, y + 1); c.lineTo(x + d * 1.5, y + 4); c.stroke(); } }
}
function glasses(c, ch, cx, ey, t) {
  const r = 10;
  for (const s of [-1, 1]) {
    const ex = cx + s * ch.es - (s > 0 ? 1 : 0), rx = r * (s > 0 ? 0.88 : 1.02) + 1;
    c.fillStyle = 'rgba(190,215,255,.13)'; ellipse(c, ex, ey + 1, rx, r * 0.9); c.fill();
    c.strokeStyle = '#2a2018'; c.lineWidth = 2.4; ellipse(c, ex, ey + 1, rx, r * 0.9); c.stroke();
    c.strokeStyle = '#d4a850'; c.lineWidth = 1.2; ellipse(c, ex, ey + 1, rx, r * 0.9); c.stroke();
    // lens glints
    c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 1.6; c.beginPath(); arcS(c, ex, ey + 1, r * 0.66, Math.PI * 1.1, Math.PI * 1.42); c.stroke();
    c.lineWidth = 1; c.beginPath(); c.moveTo(ex + rx * 0.3, ey + 5); c.lineTo(ex + rx * 0.55, ey + 2); c.stroke();
  }
  c.strokeStyle = '#d4a850'; c.lineWidth = 1.5;
  c.beginPath(); c.moveTo(cx - ch.es + 10.5, ey - 1); c.quadraticCurveTo(cx, ey - 4.5, cx + ch.es - 10.5, ey - 1); c.stroke();
  c.beginPath(); c.moveTo(cx - ch.es - 11, ey); c.lineTo(100 - ch.fw - 2, ey + 3); c.stroke();
}
function halfmoon(c, ch, cx, ey) {
  c.strokeStyle = '#8a8a90'; c.lineWidth = 1.4;
  for (const s of [-1, 1]) { const ex = cx + s * ch.es; c.beginPath(); c.moveTo(ex - 10, ey + 3); c.quadraticCurveTo(ex, ey + 15, ex + 10, ey + 3); c.lineTo(ex - 10, ey + 3); c.stroke(); }
  c.beginPath(); c.moveTo(cx - ch.es + 10, ey + 3); c.quadraticCurveTo(cx, ey, cx + ch.es - 10, ey + 3); c.stroke();
}
function hollowFx(c, ch, t) {
  // (drawn into an offscreen buffer) grey-wash and erase the near half of the face; one clear eye remains
  c.save();
  c.globalCompositeOperation = 'source-atop';
  let g = c.createLinearGradient(36, 0, 112, 0);
  g.addColorStop(0, 'rgba(160,162,170,1)'); g.addColorStop(0.6, 'rgba(160,162,170,.9)'); g.addColorStop(1, 'rgba(160,162,170,0)');
  c.fillStyle = g; c.fillRect(0, 30, 116, 130);
  c.globalCompositeOperation = 'destination-out';
  g = c.createLinearGradient(20, 0, 96, 0);
  g.addColorStop(0, 'rgba(0,0,0,.95)'); g.addColorStop(0.5, 'rgba(0,0,0,.45)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g; c.fillRect(0, 0, 100, 210);
  for (let i = 0; i < 70; i++) { const a = i * 2.39996, r = 8 + (i * 13) % 60; const x = 70 + Math.cos(a) * r * 0.8 - 10, y = 100 + Math.sin(a) * r * 1.2;
    c.fillStyle = `rgba(0,0,0,${0.4 + (i % 4) * 0.15})`; c.fillRect(x, y, 2 + (i % 4) * 1.5, 1.2 + (i % 2)); }
  c.restore();
  c.save();
  c.globalCompositeOperation = 'lighter';
  const f = 0.7 + 0.3 * Math.sin(t * 2);
  c.fillStyle = rgba('#8ac0ff', 0.22 * f); circle(c, 100 + ch.tx + ch.es - 1, ch.ey, 9); c.fill();
  c.restore();
  c.fillStyle = 'rgba(200,204,214,.6)';
  for (let i = 0; i < 12; i++) { const k = (t * 0.15 + i / 12) % 1; c.fillRect(64 - k * 56 + Math.sin(i * 3) * 10, 64 + i * 9 - k * 24, 2.4 * (1 - k), 2.4 * (1 - k)); }
}

// ------------------------------------------------------------------ hair painters
// three tones: base, shadow (far side + underside), highlight sheen; strand texture; cool rim.
function hairPaint(c, ch, P, opts = {}) {
  shape(c, P);
  c.fillStyle = ch.hair; c.fill();
  c.save(); shape(c, P); c.clip();
  c.fillStyle = rgba(ch.hair2, 0.85);
  c.beginPath(); c.moveTo(opts.shX || 128, 0); c.bezierCurveTo(150, 40, 150, 70, 160, 210); c.lineTo(220, 210); c.lineTo(220, 0); c.fill();
  const uy = opts.under || 60;
  c.fillStyle = lin2(c, uy - 24, uy + 30, rgba(ch.hair2, 0), rgba(ch.hair2, 0.7)); c.fillRect(0, uy - 24, 210, 210);
  c.strokeStyle = rgba(ch.hair3, 0.55); c.lineWidth = 1.1;
  for (const s of (opts.strands || [])) { c.beginPath(); c.moveTo(s[0], s[1]); c.quadraticCurveTo(s[2], s[3], s[4], s[5]); c.stroke(); }
  // highlight band
  c.strokeStyle = rgba(ch.hairHi, 0.75); c.lineWidth = opts.sheenW || 4.5; c.lineCap = 'round';
  c.beginPath(); arcS(c, opts.sx || 96, opts.sy || 72, opts.sr || 36, Math.PI * 1.12, Math.PI * 1.5); c.stroke();
  c.lineWidth = 1.2; c.strokeStyle = rgba(ch.hairHi, 0.55);
  for (const s of (opts.lights || [])) { c.beginPath(); c.moveTo(s[0], s[1]); c.quadraticCurveTo(s[2], s[3], s[4], s[5]); c.stroke(); }
  // cool rim on the right edge
  c.save(); c.beginPath(); c.rect(128, 0, 90, 210); c.clip();
  c.strokeStyle = rgba(ch.rim, 0.32); c.lineWidth = 2.2; shape(c, P); c.stroke();
  c.restore();
  c.restore();
}

function hairOrrinBack(c, ch) {
  c.fillStyle = ch.hair2;
  shape(c, [T(58, 104), T(53, 70), T(64, 34), T(100, 16), T(140, 30), T(154, 62), T(148, 108), T(130, 118), T(70, 118)]); c.fill();
}
function hairOrrin(c, ch) {
  // copper, tousled and swept back; forehead clear but for two loose locks
  hairPaint(c, ch, [T(61, 102, 1), T(56, 80), T(57, 58), T(66, 40), T(82, 27, 1), T(90, 28), T(102, 20, 1), T(110, 25), T(124, 22, 1), T(130, 28), T(143, 34), T(151, 48, 1), T(150, 62), T(151, 76, 1), T(147, 88), T(143, 100, 1),
    T(139, 78), T(132, 62), T(120, 52), T(108, 49), T(96, 50), T(84, 53), T(74, 60), T(67, 72), T(64, 88)],
    { under: 70, sx: 98, sy: 66, sr: 40, sheenW: 5, strands: [[70, 60, 76, 36, 100, 22], [84, 54, 92, 34, 118, 22], [100, 50, 112, 34, 138, 30], [118, 52, 132, 40, 148, 48], [134, 62, 144, 56, 150, 70]],
      lights: [[76, 52, 84, 34, 98, 26], [92, 50, 102, 34, 120, 26]] });
  // loose locks falling forward
  c.fillStyle = ch.hair;
  shape(c, [T(96, 50), T(90, 58), T(84, 70, 1), T(94, 60), T(104, 52)]); c.fill();
  c.strokeStyle = rgba(ch.hairHi, 0.6); c.lineWidth = 1; c.beginPath(); c.moveTo(98, 52); c.quadraticCurveTo(92, 58, 87, 66); c.stroke();
}
function hairHal(c, ch) {
  hairPaint(c, ch, [T(59, 98, 1), T(56, 70), T(63, 44), T(82, 28), T(104, 25), T(126, 30), T(141, 44), T(146, 66), T(143, 96, 1), T(139, 72), T(131, 58), T(117, 53), T(104, 54), T(91, 52), T(78, 55), T(68, 64), T(63, 82)],
    { under: 58, sx: 94, sy: 64, sr: 34, sheenW: 3, strands: [[90, 32, 86, 44, 84, 54], [110, 30, 112, 44, 108, 54], [126, 36, 132, 48, 132, 60]] });
  c.fillStyle = rgba(ch.hairHi, 0.25);
  for (let i = 0; i < 34; i++) c.fillRect(66 + (i * 37) % 72, 34 + (i * 13) % 20, 1.4, 3);
}
function hairJasBack(c, ch) {
  c.fillStyle = ch.hair3;
  curlMass(c, [[56, 104], [50, 76], [56, 46], [76, 26], [104, 18], [132, 24], [150, 44], [156, 72], [150, 102], [136, 114], [66, 114]], 7);
  c.fill();
}
// scalloped outline: every edge bulges outward in a little arc
function curlMass(c, pts, bump) {
  const n = pts.length;
  let cxm = 0, cym = 0; for (const p of pts) { cxm += p[0]; cym += p[1]; } cxm /= n; cym /= n;
  c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n];
    const mx = (a[0] + b[0]) / 2, myy = (a[1] + b[1]) / 2;
    const dx = mx - cxm, dy = myy - cym, L = Math.hypot(dx, dy) || 1;
    c.quadraticCurveTo(mx + dx / L * bump * 2, myy + dy / L * bump * 2, b[0], b[1]);
  }
  c.closePath();
}
function hairJas(c, ch) {
  // a designed mass of dark curls: scalloped silhouette, three tones, a few defined ringlets
  const mass = [[60, 100], [55, 84], [55, 64], [62, 46], [74, 32], [90, 22], [108, 19], [126, 22], [140, 32], [150, 48], [153, 66], [150, 84], [144, 98],
    [138, 80], [130, 66], [116, 62], [104, 66], [92, 62], [80, 66], [70, 76], [66, 90]];
  curlMass(c, mass, 3.2);
  c.fillStyle = ch.hair; c.fill();
  c.save(); curlMass(c, mass, 3.2); c.clip();
  c.fillStyle = rgba(ch.hair2, 0.9); c.beginPath(); c.moveTo(126, 10); c.bezierCurveTo(150, 40, 150, 70, 160, 210); c.lineTo(220, 210); c.lineTo(220, 0); c.fill();
  c.fillStyle = lin2(c, 50, 90, rgba(ch.hair2, 0), rgba(ch.hair2, 0.7)); c.fillRect(0, 50, 210, 60);
  // interior curl clusters: C-shaped highlights in two tones
  const R = rng(ch.seed + 3);
  for (let i = 0; i < 22; i++) {
    const x = 62 + R() * 86, y = 26 + R() * 50, r = 4.5 + R() * 3.5;
    const far = x > 128;
    c.strokeStyle = rgba(ch.hair3, 0.8); c.lineWidth = 1.3; c.beginPath(); arcS(c, x + 0.8, y + 0.8, r, 0.2, Math.PI * 1.1); c.stroke();
    c.strokeStyle = rgba(ch.hairHi, far ? 0.25 : (y < 50 ? 0.75 : 0.45)); c.lineWidth = 1.4; c.beginPath(); arcS(c, x, y, r, Math.PI * 1.05, Math.PI * 1.85); c.stroke();
  }
  c.strokeStyle = rgba(ch.rim, 0.5); c.lineWidth = 2.5; curlMass(c, mass, 3.2); c.save(); c.beginPath(); c.rect(126, 0, 90, 210); c.clip(); curlMass(c, mass, 3.2); c.stroke(); c.restore();
  c.restore();
  // defined ringlets falling over the brow and temple
  for (const [x, y, len, d] of [[98, 62, 13, -1], [66, 86, 14, -1]]) ringlet(c, ch, x, y, len, d);
}
function ringlet(c, ch, x, y, len, d) {
  c.lineCap = 'round';
  c.strokeStyle = ch.hair; c.lineWidth = 3.4;
  c.beginPath(); c.moveTo(x, y);
  for (let k = 1; k <= 8; k++) { const u = k / 8; c.lineTo(x + Math.sin(u * Math.PI * 3) * 3 * d, y + u * len); }
  c.stroke();
  c.strokeStyle = rgba(ch.hairHi, 0.7); c.lineWidth = 1.1;
  c.beginPath(); for (let k = 0; k <= 8; k++) { const u = k / 8; const xx = x + Math.sin(u * Math.PI * 3) * 3 * d - 1, yy = y + u * len - 0.6; k ? c.lineTo(xx, yy) : c.moveTo(xx, yy); } c.stroke();
}
function hairIlyasBack(c, ch) {
  c.fillStyle = ch.hair2;
  shape(c, [T(60, 96), T(56, 66), T(68, 36), T(100, 20), T(132, 30), T(148, 60), T(146, 92), T(126, 98), T(78, 98)]); c.fill();
}
function hairIlyas(c, ch) {
  // combed straight back from a side part, sleek against the skull, tied at the nape
  hairPaint(c, ch, [T(61, 98, 1), T(57, 74), T(61, 50), T(76, 31), T(100, 22), T(124, 26), T(141, 40), T(148, 62), T(146, 96, 1), T(141, 78), T(136, 60), T(126, 48), T(113, 43), T(104, 42, 1), T(95, 44), T(82, 49), T(71, 59), T(65, 76)],
    { under: 82, sx: 100, sy: 74, sr: 40, sheenW: 4, strands: [[104, 42, 96, 30, 72, 40], [104, 42, 118, 28, 140, 46], [96, 45, 84, 36, 64, 60], [112, 44, 128, 34, 146, 60], [90, 48, 78, 44, 62, 76]],
      lights: [[100, 30, 86, 32, 72, 46], [110, 30, 124, 34, 134, 44]] });
}
function ilyasTail(c, ch, t) {
  // tied at the nape; the tail shows behind the far side of the neck and drops down the back
  const sw = Math.sin(t * 1.2) * 1;
  c.fillStyle = ch.hair2;
  shape(c, [T(126, 122), T(132, 132), T(137 + sw, 150), T(139 + sw, 174, 1), T(131 + sw, 154), T(124, 134)]); c.fill();
  c.strokeStyle = rgba(ch.hairHi, 0.5); c.lineWidth = 1.2; c.beginPath(); c.moveTo(129, 130); c.quadraticCurveTo(136 + sw, 140, 138 + sw, 164); c.stroke();
  c.fillStyle = '#6a4aa8'; c.fillRect(125, 124, 8, 3.5); c.fillStyle = '#d4a850'; c.fillRect(125, 124, 8, 1.1);
}
function hairLucan(c, ch) {
  // fair: longer on top, side-parted and swept back in soft waves; close-cropped at the sides
  c.fillStyle = rgba(mix(ch.hair2, ch.skin, 0.25), 0.7);
  shape(c, [T(63, 94, 1), T(60, 78), T(62, 60), T(71, 56), T(67, 76), T(65, 92)]); c.fill();
  shape(c, [T(142, 94, 1), T(145, 78), T(143, 60), T(136, 56), T(138, 76), T(140, 92)]); c.fill();
  c.fillStyle = rgba(ch.hair, 0.35); for (let i = 0; i < 18; i++) { c.fillRect(60 + (i % 3) * 3, 62 + i * 2, 1, 2); c.fillRect(138 + (i % 3) * 3, 62 + i * 2, 1, 2); }
  const P = [T(62, 66, 1), T(60, 50), T(68, 34), T(84, 22), T(100, 16), T(112, 19, 1), T(122, 15), T(138, 22), T(147, 30, 1), T(150, 42), T(154, 50, 1), T(149, 58), T(145, 66, 1),
    T(139, 56), T(130, 48), T(118, 44), T(106, 43, 1), T(98, 46), T(86, 48), T(74, 56)];
  hairPaint(c, ch, P, { under: 54, shX: 134, sx: 104, sy: 60, sr: 38, sheenW: 4, strands: [[106, 43, 96, 30, 80, 30], [106, 43, 118, 28, 140, 32], [98, 46, 86, 36, 70, 42], [118, 44, 134, 36, 148, 46]],
    lights: [[100, 30, 88, 28, 76, 36], [112, 28, 126, 26, 138, 32]] });
  // swept locks on top: lighter waves with tips curling back
  c.save(); shape(c, P); c.clip();
  for (const [x0, y0, x1, y1, x2, y2, w] of [[76, 46, 92, 22, 128, 20, 7], [96, 44, 114, 26, 150, 34, 6], [112, 44, 132, 34, 152, 52, 5]]) {
    c.strokeStyle = rgba(ch.hairHi, 0.45); c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(x1, y1, x2, y2); c.stroke();
    c.strokeStyle = rgba(ch.hair2, 0.55); c.lineWidth = 1; c.beginPath(); c.moveTo(x0 + 2, y0 + w * 0.6); c.quadraticCurveTo(x1 + 2, y1 + w * 0.6, x2, y2 + w * 0.6); c.stroke();
  }
  c.restore();
  // a wave that breaks free over the brow
  c.fillStyle = ch.hair; shape(c, [T(100, 44), T(92, 52), T(90, 64, 1), T(97, 54), T(108, 46)]); c.fill();
  c.strokeStyle = rgba(ch.hairHi, 0.8); c.lineWidth = 1; c.beginPath(); c.moveTo(100, 46); c.quadraticCurveTo(94, 52, 92, 60); c.stroke();
}

// ------------------------------------------------------------------ bodies
function torso(c, ch, col, col2, sw = ch.sw, yN = 142) {
  // trapezius slopes from the neck to shoulders that run off the frame
  const hx = 100, nw = ch.nw;
  const P = [T(hx - nw - 2, yN), T(hx - nw - 20, yN + 12), T(hx - sw * 0.72, yN + 22), T(hx - sw, yN + 36), T(hx - sw - 14, 214, 1), T(hx + sw + 14, 214, 1), T(hx + sw, yN + 36), T(hx + sw * 0.72, yN + 22), T(hx + nw + 20, yN + 12), T(hx + nw + 2, yN)];
  c.fillStyle = col; shape(c, P); c.fill();
  c.save(); shape(c, P); c.clip();
  c.fillStyle = col2; c.beginPath(); c.moveTo(hx + nw + 6, yN); c.quadraticCurveTo(hx + sw * 0.5, 184, hx + sw * 0.4, 214); c.lineTo(230, 214); c.lineTo(230, yN); c.fill();
  c.fillStyle = rgba('#fff6e8', 0.12); ellipse(c, hx - sw * 0.55, yN + 26, sw * 0.3, 8, -0.2); c.fill();
  c.strokeStyle = rgba(ch.rim, 0.6); c.lineWidth = 2.5; c.beginPath(); c.moveTo(hx + nw + 20, yN + 12); c.quadraticCurveTo(hx + sw * 0.8, yN + 22, hx + sw + 8, 214); c.stroke();
  c.restore();
}
function bodyOrrin(c, ch) {
  const hx = 100;
  torso(c, ch, '#7a4a2a', '#5a321c', 100);
  // cream shirt at the throat
  c.fillStyle = '#e8dcc4'; shape(c, [T(hx - 18, 146, 1), T(hx + 18, 146, 1), T(hx + 10, 172, 1), T(hx - 10, 172, 1)]); c.fill();
  // teal neckcloth, knotted
  c.fillStyle = '#2f8482'; shape(c, [T(hx - 20, 142), T(hx, 150), T(hx + 20, 142), T(hx + 19, 152), T(hx, 160), T(hx - 19, 152)]); c.fill();
  c.fillStyle = '#226664'; shape(c, [T(hx - 2, 156), T(hx + 8, 168), T(hx + 12, 190, 1), T(hx + 2, 184), T(hx - 4, 192, 1), T(hx - 6, 168)]); c.fill();
  c.fillStyle = '#3ba29e'; ellipse(c, hx, 156, 5.5, 4.5); c.fill();
  // leather apron-coat: turned-up collar and lapels
  for (const s of [-1, 1]) {
    c.fillStyle = s < 0 ? '#8e5a34' : '#663c22';
    shape(c, [T(hx + s * 18, 130), T(hx + s * 28, 136), T(hx + s * 36, 160), T(hx + s * 30, 196, 1), T(hx + s * 18, 178), T(hx + s * 16, 156)]); c.fill();
    c.strokeStyle = 'rgba(255,220,180,.3)'; c.lineWidth = 1; c.setLineDash([2, 2]);
    c.beginPath(); c.moveTo(hx + s * 26, 140); c.lineTo(hx + s * 32, 164); c.lineTo(hx + s * 28, 190); c.stroke(); c.setLineDash([]);
  }
  // apron strap with copper rivets
  c.fillStyle = '#4a2c18'; c.beginPath(); c.moveTo(hx - 54, 166); c.lineTo(hx - 44, 162); c.lineTo(hx - 30, 214); c.lineTo(hx - 42, 214); c.fill();
  c.fillStyle = '#e0904a'; for (const y of [176, 196]) { circle(c, hx - 42 + (y - 176) * 0.25, y, 2.2); c.fill(); }
  c.strokeStyle = rgba(ch.rim, 0.6); c.lineWidth = 1.5; c.beginPath(); c.moveTo(hx + 28, 136); c.lineTo(hx + 36, 160); c.stroke();
}
function bodyHal(c, ch) {
  const hx = 100;
  c.fillStyle = '#2c3a58'; shape(c, [T(hx - 70, 160), T(hx - 112, 182), T(hx - 120, 214, 1), T(hx + 120, 214, 1), T(hx + 112, 182), T(hx + 70, 160)]); c.fill();
  torso(c, ch, '#4a566e', '#343e52');
  // gorget
  c.fillStyle = '#8c9cb4'; shape(c, [T(hx - 32, 140), T(hx, 136), T(hx + 32, 140), T(hx + 40, 164), T(hx, 174), T(hx - 40, 164)]); c.fill();
  c.fillStyle = '#6c7c94'; shape(c, [T(hx + 6, 137), T(hx + 32, 140), T(hx + 40, 164), T(hx + 6, 173)]); c.fill();
  c.strokeStyle = '#c4d2e8'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(hx - 38, 160); c.quadraticCurveTo(hx, 172, hx + 38, 160); c.stroke();
  c.strokeStyle = 'rgba(30,40,60,.5)'; c.beginPath(); c.moveTo(hx - 34, 150); c.quadraticCurveTo(hx, 160, hx + 34, 150); c.stroke();
  for (const s of [-1, 1]) {
    c.fillStyle = s < 0 ? '#93a3bb' : '#6e7e98';
    shape(c, [T(hx + s * 42, 162), T(hx + s * 74, 154), T(hx + s * 104, 166), T(hx + s * 114, 196), T(hx + s * 88, 202), T(hx + s * 54, 186)]); c.fill();
    c.strokeStyle = s < 0 ? '#e0eaf8' : '#a8c4ff'; c.lineWidth = 2; c.beginPath(); c.moveTo(hx + s * 46, 164); c.quadraticCurveTo(hx + s * 78, 152, hx + s * 106, 170); c.stroke();
    c.strokeStyle = 'rgba(30,40,60,.5)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(hx + s * 56, 180); c.quadraticCurveTo(hx + s * 82, 170, hx + s * 108, 184); c.stroke();
    c.fillStyle = '#d8c070'; circle(c, hx + s * 70, 166, 2.4); c.fill();
  }
  c.fillStyle = '#c8a24a'; circle(c, hx - 48, 172, 5); c.fill(); c.fillStyle = '#f2d890'; circle(c, hx - 49, 171, 2); c.fill();
}
function bodyJas(c, ch) {
  const hx = 100;
  torso(c, ch, '#ece2cc', '#c8baa0', 98);
  // open collar: skin V with collarbones and a little chest hair
  c.fillStyle = ch.skin; shape(c, [T(hx - 17, 144, 1), T(hx + 17, 144, 1), T(hx + 7, 194, 1), T(hx - 3, 196, 1)]); c.fill();
  c.fillStyle = rgba(ch.sk2, 0.6); shape(c, [T(hx + 4, 144, 1), T(hx + 17, 144, 1), T(hx + 7, 194, 1), T(hx + 2, 194, 1)]); c.fill();
  c.strokeStyle = rgba(ch.sk3, 0.6); c.lineWidth = 1.2; c.beginPath(); c.moveTo(hx - 14, 160); c.quadraticCurveTo(hx - 5, 157, hx - 1, 162); c.moveTo(hx + 13, 159); c.quadraticCurveTo(hx + 6, 157, hx + 3, 162); c.stroke();
  c.strokeStyle = rgba(ch.hair, 0.35); c.lineWidth = 0.8; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(hx - 3 + i, 170 + i * 2); c.lineTo(hx - 2 + i, 173 + i * 2); c.stroke(); }
  // shirt collar points
  for (const s of [-1, 1]) { c.fillStyle = s < 0 ? '#f6eedc' : '#d6c8ac'; shape(c, [T(hx + s * 17, 142, 1), T(hx + s * 32, 150, 1), T(hx + s * 22, 172, 1), T(hx + s * 12, 160, 1)]); c.fill(); }
  // dark vest
  for (const s of [-1, 1]) { c.fillStyle = s < 0 ? '#34283a' : '#231b29'; shape(c, [T(hx + s * 28, 158), T(hx + s * 64, 164), T(hx + s * 90, 214, 1), T(hx + s * 16, 214, 1), T(hx + s * 18, 196)]); c.fill(); }
  c.fillStyle = '#d8b050'; for (const y of [196, 208]) { circle(c, hx - 19, y, 1.8); c.fill(); }
  // red scarf loose around the neck, tails over the near shoulder
  c.fillStyle = '#c4362c';
  shape(c, [T(hx - 26, 138), T(hx - 4, 146), T(hx + 22, 138), T(hx + 24, 148), T(hx, 156), T(hx - 24, 150)]); c.fill();
  c.fillStyle = '#9a2620'; shape(c, [T(hx - 22, 148), T(hx - 34, 160), T(hx - 40, 192, 1), T(hx - 30, 186), T(hx - 26, 196, 1), T(hx - 20, 164)]); c.fill();
  c.fillStyle = '#e0503c'; ellipse(c, hx - 20, 151, 6, 4.5, -0.3); c.fill();
}
function bodyIlyas(c, ch) {
  const hx = 100;
  torso(c, ch, '#3a3a88', '#28286a', 98);
  // high standing collar, gold-piped, closing off-centre
  c.fillStyle = '#44449a'; shape(c, [T(hx - 23, 126), T(hx + 23, 126), T(hx + 25, 150), T(hx + 4, 158, 1), T(hx - 25, 150)]); c.fill();
  c.fillStyle = '#30307a'; shape(c, [T(hx + 6, 127), T(hx + 23, 126), T(hx + 25, 150), T(hx + 4, 158, 1)]); c.fill();
  c.strokeStyle = '#d4a850'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(hx - 23, 127); c.lineTo(hx + 23, 127); c.stroke();
  c.beginPath(); c.moveTo(hx + 4, 158); c.lineTo(hx + 14, 214); c.stroke();
  c.fillStyle = '#e4dccb'; c.fillRect(hx - 22, 124, 44, 3);
  // front panel and frogs
  c.fillStyle = '#4848a4'; shape(c, [T(hx - 25, 150, 1), T(hx + 4, 158, 1), T(hx + 14, 214, 1), T(hx - 60, 214, 1), T(hx - 58, 170)]); c.fill();
  c.fillStyle = '#d4a850'; for (const y of [172, 190, 206]) { c.fillRect(hx + 2 + (y - 158) * 0.18, y, 8, 1.6); }
  // ink stains on the collar and cuff edge
  c.fillStyle = '#121226'; circle(c, hx - 14, 140, 2.2); c.fill(); circle(c, hx - 11, 143, 1.1); c.fill(); ellipse(c, hx - 50, 198, 3.4, 1.8, 0.4); c.fill();
}
function bodyLucan(c, ch) {
  const hx = 100;
  torso(c, ch, '#f4efe4', '#d2cabd', 100);
  // high white choir collar with gold trim
  c.fillStyle = '#fbf8f0'; shape(c, [T(hx - 24, 122), T(hx - 20, 148), T(hx, 156, 1), T(hx + 20, 148), T(hx + 24, 122), T(hx + 28, 142), T(hx + 26, 158), T(hx, 168, 1), T(hx - 26, 158), T(hx - 28, 142)]); c.fill();
  c.fillStyle = '#e0d8ca'; shape(c, [T(hx + 6, 156, 1), T(hx + 24, 124), T(hx + 28, 142), T(hx + 26, 158), T(hx + 4, 167, 1)]); c.fill();
  c.strokeStyle = '#d4a23c'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(hx - 26, 124); c.lineTo(hx - 28, 142); c.lineTo(hx - 26, 158); c.lineTo(hx, 168); c.lineTo(hx + 26, 158); c.lineTo(hx + 28, 142); c.lineTo(hx + 26, 124); c.stroke();
  c.beginPath(); c.moveTo(hx, 168); c.lineTo(hx, 214); c.stroke();
  c.lineWidth = 1.2; c.beginPath(); c.moveTo(hx - 78, 184); c.quadraticCurveTo(hx - 44, 178, hx - 34, 192); c.stroke();
  // bow-strap across the chest
  c.fillStyle = '#6e4428'; c.beginPath(); c.moveTo(hx + 60, 160); c.lineTo(hx + 74, 166); c.lineTo(hx - 34, 214); c.lineTo(hx - 50, 214); c.fill();
  c.strokeStyle = 'rgba(255,220,170,.35)'; c.lineWidth = 1; c.beginPath(); c.moveTo(hx + 64, 164); c.lineTo(hx - 40, 212); c.stroke();
  c.fillStyle = '#d4a23c'; c.fillRect(hx + 16, 180, 9, 7); c.fillStyle = '#6e4428'; c.fillRect(hx + 18, 182, 5, 3);
  // small gold bell at the collar
  c.fillStyle = '#e8b848'; c.beginPath(); c.moveTo(hx - 3, 170); c.quadraticCurveTo(hx, 166, hx + 3, 170); c.lineTo(hx + 4, 176); c.lineTo(hx - 4, 176); c.fill();
}

// ------------------------------------------------------------------ other men
function hairOssianBack(c, ch) {
  c.fillStyle = ch.hair2;
  shape(c, [T(58, 112), T(54, 80), T(62, 58), T(138, 58), T(148, 82), T(144, 116), T(120, 124), T(80, 124)]); c.fill();
}

function hairOssian(c, ch) {
  // receding, neatly swept-back white hair
  hairPaint(c, ch, [T(60, 104, 1), T(58, 78), T(64, 56), T(76, 42), T(94, 36), T(112, 36), T(128, 42), T(140, 56), T(146, 78), T(143, 104, 1), T(138, 80), T(132, 62), T(122, 52), T(110, 50), T(118, 46), T(100, 44), T(84, 48), T(72, 60), T(66, 78), T(64, 98)],
    { under: 90, sheenW: 3, strands: [[92, 40, 80, 48, 70, 70], [104, 40, 122, 44, 136, 64], [96, 40, 82, 56, 66, 86]] });
  // skin showing on the high forehead
  c.fillStyle = rgba(ch.skin, 1); ellipse(c, 102, 44, 16, 6); c.fill();
}

function hairTam(c, ch) {
  // bald crown, white fringe at the sides, a soot smear
  c.fillStyle = ch.hair;
  shape(c, [T(58, 104, 1), T(56, 80), T(62, 62), T(70, 60), T(66, 82), T(64, 100, 1)]); c.fill();
  shape(c, [T(144, 104, 1), T(146, 80), T(140, 62), T(134, 62), T(138, 82), T(140, 100, 1)]); c.fill();
  c.fillStyle = 'rgba(40,30,30,.12)'; ellipse(c, 118, 54, 8, 3, 0.2); c.fill();
}

function hairEdric(c, ch) {
  hairPaint(c, ch, [T(59, 98, 1), T(57, 70), T(64, 46), T(82, 30), T(104, 27), T(126, 32), T(140, 46), T(145, 70), T(142, 100, 1), T(138, 76), T(132, 64), T(126, 74, 1), T(120, 58), T(104, 58), T(98, 70, 1), T(92, 56), T(78, 58), T(68, 66), T(63, 84)], { under: 60, sheenW: 2 });
}

function hairMonk(c, ch) {
  // shaved: only a faint shadow of stubble
  c.fillStyle = rgba(ch.hair, 0.3);
  shape(c, [T(60, 96, 1), T(58, 66), T(70, 42), T(100, 32), T(130, 40), T(144, 62), T(142, 96, 1), T(138, 70), T(124, 54), T(100, 50), T(76, 54), T(64, 70)]); c.fill();
  c.fillStyle = rgba('#ffffff', 0.3); ellipse(c, 90, 46, 14, 6, -0.3); c.fill();
}

function hairBargeman(c, ch) {
  hairPaint(c, ch, [T(58, 100, 1), T(57, 80), T(62, 66), T(140, 66), T(146, 80), T(143, 100, 1), T(138, 80), T(64, 80)], { under: 200 });
  // flat cap
  c.fillStyle = '#3e5a4a';
  shape(c, [T(56, 74, 1), T(58, 50), T(80, 30), T(110, 26), T(140, 38), T(150, 58), T(152, 70, 1), T(126, 64), T(100, 64), T(76, 68)]); c.fill();
  c.fillStyle = '#2c4236'; shape(c, [T(52, 74, 1), T(76, 64), T(108, 62), T(136, 66, 1), T(110, 74), T(78, 78)]); c.fill();
  c.strokeStyle = 'rgba(255,255,255,.15)'; c.lineWidth = 2; c.beginPath(); arcS(c, 98, 66, 34, Math.PI * 1.2, Math.PI * 1.55); c.stroke();
}

function hairElder(c, ch) {
  c.fillStyle = ch.hair;
  shape(c, [T(58, 104, 1), T(54, 80), T(60, 60), T(70, 58), T(66, 84), T(64, 104, 1)]); c.fill();
  shape(c, [T(144, 104, 1), T(148, 80), T(142, 60), T(134, 60), T(138, 84), T(140, 104, 1)]); c.fill();
  c.fillStyle = rgba('#ffffff', 0.4); ellipse(c, 90, 46, 13, 5, -0.3); c.fill();
}

function hairGuard(c, ch) {
  // Order helmet: rounded steel cap with nasal-less brow band and a bell crest
  c.fillStyle = '#7a8496';
  shape(c, [T(54, 92, 1), T(54, 62), T(66, 36), T(100, 22), T(134, 36), T(148, 62), T(148, 92, 1), T(140, 76), T(100, 70), T(62, 76)]); c.fill();
  c.fillStyle = '#5a6476'; c.beginPath(); c.moveTo(130, 30); c.bezierCurveTo(150, 50, 150, 70, 148, 92); c.lineTo(140, 76); c.lineTo(132, 40); c.fill();
  c.fillStyle = '#9aa4b6'; shape(c, [T(56, 70, 1), T(100, 62), T(146, 70, 1), T(146, 78, 1), T(100, 72), T(56, 80, 1)]); c.fill();
  c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 3; c.beginPath(); arcS(c, 98, 66, 36, Math.PI * 1.2, Math.PI * 1.5); c.stroke();
  c.fillStyle = '#c8a050'; c.beginPath(); c.moveTo(96, 24); c.lineTo(104, 24); c.lineTo(102, 14); c.lineTo(98, 14); c.fill(); circle(c, 100, 12, 4); c.fill();
}

function hairScholar(c, ch) {
  hairPaint(c, ch, [T(58, 100, 1), T(56, 74), T(62, 58), T(72, 56), T(68, 80), T(64, 98)], { under: 200 });
  hairPaint(c, ch, [T(144, 100, 1), T(146, 74), T(140, 58), T(130, 56), T(136, 80), T(140, 98)], { under: 200 });
  // soft scholar's cap
  c.fillStyle = '#5a2a3a';
  shape(c, [T(60, 62, 1), T(62, 40), T(80, 24), T(108, 18), T(134, 26), T(146, 46), T(144, 62, 1), T(100, 54)]); c.fill();
  c.fillStyle = '#7a3a4e'; shape(c, [T(58, 64, 1), T(100, 54), T(146, 64, 1), T(146, 70, 1), T(100, 62), T(58, 70, 1)]); c.fill();
  c.fillStyle = '#d8b050'; circle(c, 106, 20, 3); c.fill();
}

function hairInnkeep(c, ch) {
  hairPaint(c, ch, [T(56, 100, 1), T(54, 72), T(62, 48), T(80, 32), T(104, 26), T(128, 30), T(144, 46), T(150, 72), T(146, 100, 1), T(140, 76), T(128, 60), T(112, 62), T(98, 54), T(84, 62), T(70, 64), T(62, 80)], { under: 60, sheenW: 2 });
  c.strokeStyle = rgba(ch.hairHi, 0.7); c.lineWidth = 1.5;
  for (const [x, y] of [[70, 44], [86, 34], [104, 30], [122, 34], [136, 46], [78, 56], [124, 52]]) { c.beginPath(); arcS(c, x, y, 5, Math.PI * 0.8, Math.PI * 2.1); c.stroke(); }
}

// ------------------------------------------------------------------ body painters

function bodyOssian(c, ch) {
  const hx = 100;
  torso(c, ch, '#f2eee6', '#d4cfc4');
  c.fillStyle = '#e6dfd0'; shape(c, [T(hx - 20, 148, 1), T(hx + 20, 148, 1), T(hx + 14, 168), T(hx, 172, 1), T(hx - 14, 168)]); c.fill();
  // gold stole
  for (const s of [-1, 1]) { c.fillStyle = s < 0 ? '#d8a840' : '#b08430'; shape(c, [T(hx + s * 20, 152, 1), T(hx + s * 34, 156, 1), T(hx + s * 30, 214, 1), T(hx + s * 16, 214, 1)]); c.fill();
    c.strokeStyle = '#fff0b0'; c.lineWidth = 1; for (let y = 170; y < 214; y += 12) { c.beginPath(); c.moveTo(hx + s * 19, y); c.lineTo(hx + s * 31, y + 2); c.stroke(); } }
  // chain of office + small bell
  c.strokeStyle = '#e8c060'; c.lineWidth = 1.6; c.setLineDash([3, 1.5]); c.beginPath(); c.moveTo(hx - 30, 156); c.quadraticCurveTo(hx, 196, hx + 30, 156); c.stroke(); c.setLineDash([]);
  c.fillStyle = '#f0c858'; c.beginPath(); c.moveTo(hx - 5, 180); c.quadraticCurveTo(hx, 172, hx + 5, 180); c.lineTo(hx + 7, 190); c.lineTo(hx - 7, 190); c.fill();
}

function bodyTam(c, ch) {
  const hx = 100;
  torso(c, ch, '#6a5a4a', '#4a3e34');
  // leather apron bib
  c.fillStyle = '#5a3a24'; shape(c, [T(hx - 30, 166, 1), T(hx + 30, 166, 1), T(hx + 40, 214, 1), T(hx - 40, 214, 1)]); c.fill();
  c.strokeStyle = '#3a2416'; c.lineWidth = 3; c.beginPath(); c.moveTo(hx - 30, 166); c.lineTo(hx - 22, 150); c.moveTo(hx + 30, 166); c.lineTo(hx + 22, 150); c.stroke();
  // crossed forearms with burn scars
  for (const s of [1, -1]) {
    c.save(); c.translate(hx, 200); c.rotate(s * 0.22);
    c.fillStyle = s > 0 ? ch.skin : mix(ch.skin, ch.sk2, 0.4);
    shape(c, [T(-80, -8), T(-40, -14), T(40, -14), T(80, -8), T(84, 10), T(40, 12), T(-40, 12), T(-84, 10)]); c.fill();
    c.fillStyle = rgba('#e89a8a', 0.75); for (const [x, w] of [[-50, 14], [-24, 8], [20, 16], [48, 10]]) { ellipse(c, x * s, -2, w, 4.5, 0.2); c.fill(); }
    c.fillStyle = rgba('#ffffff', 0.35); for (const [x, w] of [[-50, 8], [20, 9]]) { ellipse(c, x * s, -4, w, 1.5, 0.2); c.fill(); }
    c.fillStyle = rgba(ch.hair, 0.4); for (let i = 0; i < 12; i++) c.fillRect(-70 + i * 12, -10 + (i % 3) * 2, 1, 3);
    c.restore();
  }
}

function bodyEdric(c, ch, t) {
  const hx = 100;
  torso(c, ch, '#4a464a', '#323034');
  // rotted Toll vestment: torn stole with a faded bell mark
  c.fillStyle = '#6a6466'; shape(c, [T(hx - 26, 152, 1), T(hx + 26, 152, 1), T(hx + 34, 214, 1), T(hx + 22, 204, 1), T(hx + 12, 214, 1), T(hx, 200, 1), T(hx - 12, 214, 1), T(hx - 24, 206, 1), T(hx - 34, 214, 1)]); c.fill();
  c.strokeStyle = '#8a8486'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(hx - 6, 186); c.quadraticCurveTo(hx, 176, hx + 6, 186); c.lineTo(hx + 7, 192); c.lineTo(hx - 7, 192); c.closePath(); c.stroke();
  c.fillStyle = 'rgba(30,30,34,.6)'; for (let i = 0; i < 8; i++) c.fillRect(hx - 60 + i * 16, 196 + (i % 3) * 4, 6, 2);
}

function bodyMonk(c, ch) {
  const hx = 100;
  torso(c, ch, '#7a5a3a', '#5a4028');
  c.fillStyle = '#6a4a30'; shape(c, [T(hx - 50, 156), T(hx, 172), T(hx + 50, 156), T(hx + 60, 176), T(hx, 190), T(hx - 60, 176)]); c.fill();
  c.strokeStyle = '#c8b080'; c.lineWidth = 2; c.beginPath(); c.moveTo(hx - 24, 166); c.quadraticCurveTo(hx, 190, hx + 24, 166); c.stroke();
  c.fillStyle = '#d8b060'; circle(c, hx, 182, 3); c.fill();
}

function bodyBargeman(c, ch) {
  const hx = 100;
  torso(c, ch, '#4a5a6a', '#34404c');
  c.fillStyle = '#8a6a3a'; shape(c, [T(hx - 28, 150), T(hx, 160), T(hx + 28, 150), T(hx + 30, 164), T(hx, 176), T(hx - 30, 164)]); c.fill();
  c.strokeStyle = '#6a4e2a'; c.lineWidth = 1; for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(hx + i * 10, 156); c.lineTo(hx + i * 10 + 2, 170); c.stroke(); }
}

function bodyElder(c, ch) {
  const hx = 100;
  torso(c, ch, '#5a6a5a', '#404c40');
  c.fillStyle = '#8a7a5a'; shape(c, [T(hx - 30, 154), T(hx, 166), T(hx + 30, 154), T(hx + 40, 214, 1), T(hx - 40, 214, 1)]); c.fill();
}

function bodyGuard(c, ch) {
  const hx = 100;
  torso(c, ch, '#5a6476', '#424a5a');
  c.fillStyle = '#8a94a6'; shape(c, [T(hx - 30, 150), T(hx, 146), T(hx + 30, 150), T(hx + 34, 168), T(hx, 176), T(hx - 34, 168)]); c.fill();
  c.fillStyle = '#e8e0d0'; shape(c, [T(hx - 20, 176, 1), T(hx + 20, 176, 1), T(hx + 24, 214, 1), T(hx - 24, 214, 1)]); c.fill();
  c.fillStyle = '#c8a050'; c.beginPath(); c.moveTo(hx - 6, 194); c.quadraticCurveTo(hx, 184, hx + 6, 194); c.lineTo(hx + 7, 202); c.lineTo(hx - 7, 202); c.fill();
}

function bodyScholar(c, ch) {
  const hx = 100;
  torso(c, ch, '#5a2a3a', '#3e1c28');
  c.fillStyle = '#e6dcc6'; shape(c, [T(hx - 16, 150, 1), T(hx + 16, 150, 1), T(hx + 6, 172, 1), T(hx - 6, 172, 1)]); c.fill();
  c.fillStyle = '#2a2a2a'; c.fillRect(hx + 30, 176, 4, 30);
}

function bodyInnkeep(c, ch) {
  const hx = 100;
  torso(c, ch, '#b87a4a', '#8a5a34');
  c.fillStyle = '#f0e6d4'; shape(c, [T(hx - 22, 150, 1), T(hx + 22, 150, 1), T(hx + 14, 176, 1), T(hx - 14, 176, 1)]); c.fill();
  c.fillStyle = '#ece4d4'; shape(c, [T(hx - 36, 176, 1), T(hx + 36, 176, 1), T(hx + 44, 214, 1), T(hx - 44, 214, 1)]); c.fill();
  c.strokeStyle = '#c8baa0'; c.lineWidth = 2; c.beginPath(); c.moveTo(hx - 36, 176); c.lineTo(hx - 30, 152); c.moveTo(hx + 36, 176); c.lineTo(hx + 30, 152); c.stroke();
}

// ---- variant hair / bodies
function hairElder2(c, ch) {
  // close-cropped white curls hugging the skull
  c.fillStyle = ch.hair;
  shape(c, [T(60, 96, 1), T(58, 70), T(66, 46), T(84, 32), T(104, 28), T(124, 32), T(140, 46), T(146, 70), T(144, 96, 1), T(139, 74), T(128, 58), T(110, 52), T(92, 52), T(76, 58), T(66, 74)]); c.fill();
  c.strokeStyle = rgba(ch.hair2, 0.8); c.lineWidth = 0.9;
  const R = rng(ch.seed); for (let i = 0; i < 60; i++) { const x = 64 + R() * 78, y = 34 + R() * 34; if (y > 70 && x > 70 && x < 136) continue; c.beginPath(); c.arc(x, y, 1.6, 0.4, Math.PI * 1.6); c.stroke(); }
}
function bodyElder2(c, ch) {
  const hx = 100;
  torso(c, ch, '#3a2e3a', '#281e28');
  // woven ochre shawl
  c.fillStyle = '#c08a3a'; shape(c, [T(hx - 92, 168), T(hx - 30, 146), T(hx, 160), T(hx + 30, 146), T(hx + 92, 168), T(hx + 96, 214, 1), T(hx + 24, 214, 1), T(hx, 176), T(hx - 24, 214, 1), T(hx - 96, 214, 1)]); c.fill();
  c.strokeStyle = '#7a4a1e'; c.lineWidth = 2; for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(hx - 90 + k * 4, 176 + k * 9); c.lineTo(hx - 20 + k * 2, 158 + k * 10); c.stroke(); c.beginPath(); c.moveTo(hx + 90 - k * 4, 176 + k * 9); c.lineTo(hx + 20 - k * 2, 158 + k * 10); c.stroke(); }
}
function hairMonk2Back(c, ch) {
  c.fillStyle = '#3e4a5e';
  shape(c, [T(50, 140), T(46, 90), T(56, 46), T(80, 22), T(104, 16), T(130, 22), T(150, 46), T(158, 90), T(154, 140), T(130, 150), T(76, 150)]); c.fill();
}
function hairMonk2(c, ch) {
  // hood up: the rim frames the face; dark hair just visible under it
  c.fillStyle = ch.hair; shape(c, [T(66, 80, 1), T(70, 56), T(90, 46), T(116, 46), T(134, 56), T(138, 80, 1), T(128, 62), T(104, 56), T(80, 62)]); c.fill();
  c.fillStyle = '#4a586e';
  shape(c, [T(52, 132, 1), T(52, 86), T(60, 50), T(80, 30), T(104, 24), T(128, 30), T(146, 50), T(154, 86), T(152, 132, 1), T(142, 110), T(140, 76), T(130, 54), T(104, 46), T(80, 52), T(68, 70), T(64, 108)]); c.fill();
  c.fillStyle = '#323e52'; shape(c, [T(128, 30), T(146, 50), T(154, 86), T(152, 132, 1), T(142, 110), T(140, 76), T(130, 54)]); c.fill();
  c.strokeStyle = rgba(ch.rim, 0.4); c.lineWidth = 2; c.beginPath(); c.moveTo(146, 50); c.quadraticCurveTo(156, 86, 152, 130); c.stroke();
  c.strokeStyle = '#5a6a84'; c.lineWidth = 2; c.beginPath(); c.moveTo(66, 106); c.quadraticCurveTo(66, 60, 104, 48); c.quadraticCurveTo(138, 56, 140, 100); c.stroke();
}
function bodyMonk2(c, ch) {
  const hx = 100;
  torso(c, ch, '#4a586e', '#323e52');
  c.fillStyle = '#3e4a5e'; shape(c, [T(hx - 60, 150), T(hx, 176), T(hx + 60, 150), T(hx + 70, 172), T(hx, 196), T(hx - 70, 172)]); c.fill();
  c.strokeStyle = '#c8b080'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(hx - 30, 168); c.quadraticCurveTo(hx, 200, hx + 30, 168); c.stroke();
  c.fillStyle = '#d8b060'; c.beginPath(); c.moveTo(hx - 4, 186); c.quadraticCurveTo(hx, 180, hx + 4, 186); c.lineTo(hx + 5, 192); c.lineTo(hx - 5, 192); c.fill();
}
function hairScholar2(c, ch) {
  c.fillStyle = rgba(ch.hair2, 0.35);
  shape(c, [T(60, 98, 1), T(57, 76), T(62, 62), T(70, 66), T(66, 84), T(64, 98)]); c.fill();
  shape(c, [T(144, 98, 1), T(147, 76), T(142, 62), T(134, 66), T(138, 84), T(140, 98)]); c.fill();
}
function bodyScholar2(c, ch) {
  const hx = 100;
  torso(c, ch, '#2e6a6a', '#1e4a4c');
  c.fillStyle = '#e8dcc0'; shape(c, [T(hx - 16, 144, 1), T(hx + 16, 144, 1), T(hx + 8, 166, 1), T(hx - 8, 166, 1)]); c.fill();
  c.fillStyle = '#c8a050'; shape(c, [T(hx - 24, 146, 1), T(hx - 16, 146, 1), T(hx - 10, 214, 1), T(hx - 20, 214, 1)]); c.fill(); shape(c, [T(hx + 24, 146, 1), T(hx + 16, 146, 1), T(hx + 12, 214, 1), T(hx + 22, 214, 1)]); c.fill();
  c.fillStyle = '#5a3a24'; c.beginPath(); c.moveTo(hx + 50, 160); c.lineTo(hx + 60, 164); c.lineTo(hx - 20, 214); c.lineTo(hx - 32, 214); c.fill();
}
function hairBargeman2(c, ch) {
  // red-and-white kerchief knotted over a bald head
  c.fillStyle = '#b8342c';
  shape(c, [T(56, 82, 1), T(58, 56), T(72, 36), T(98, 26), T(126, 30), T(144, 46), T(150, 74, 1), T(126, 64), T(100, 60), T(76, 66)]); c.fill();
  c.fillStyle = '#8a2420'; shape(c, [T(126, 30), T(144, 46), T(150, 74, 1), T(132, 66)]); c.fill();
  c.fillStyle = '#f2e6d0'; for (const [x, y] of [[80, 46], [100, 38], [120, 42], [92, 54], [112, 52], [70, 60], [134, 56]]) { circle(c, x, y, 2.2); c.fill(); }
  c.fillStyle = '#b8342c'; shape(c, [T(56, 76), T(44, 90, 1), T(50, 96, 1), T(60, 84)]); c.fill(); shape(c, [T(58, 80), T(52, 104, 1), T(60, 100, 1), T(64, 84)]); c.fill();
}
function bodyBargeman2(c, ch) {
  const hx = 100;
  torso(c, ch, '#4a5a3a', '#33402a');
  c.fillStyle = '#e6dcc4'; shape(c, [T(hx - 22, 144, 1), T(hx + 22, 144, 1), T(hx + 12, 174, 1), T(hx - 12, 174, 1)]); c.fill();
  c.strokeStyle = '#2a3a5a'; c.lineWidth = 3; for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(hx - 18, 150 + k * 8); c.lineTo(hx + 18, 150 + k * 8); c.stroke(); }
  c.strokeStyle = '#a88a5a'; c.lineWidth = 4; c.beginPath(); c.moveTo(hx + 80, 164); c.quadraticCurveTo(hx + 40, 190, hx + 10, 214); c.stroke();
  c.strokeStyle = '#7a5e3a'; c.lineWidth = 1; for (let k = 0; k < 8; k++) { const u = k / 8; c.beginPath(); c.moveTo(hx + 80 - u * 70 - 2, 164 + u * 50); c.lineTo(hx + 80 - u * 70 + 2, 164 + u * 50 + 3); c.stroke(); }
}
function hairGuard2(c, ch) {
  // grey crew cut
  hairPaint(c, ch, [T(60, 92, 1), T(58, 68), T(66, 46), T(84, 34), T(104, 31), T(124, 35), T(138, 46), T(144, 66), T(142, 92, 1), T(138, 70), T(128, 58), T(104, 55), T(80, 58), T(66, 70)], { under: 60, sheenW: 2 });
  c.fillStyle = rgba(ch.hairHi, 0.35); for (let i = 0; i < 40; i++) c.fillRect(66 + (i * 37) % 72, 36 + (i * 11) % 20, 1.2, 2.6);
}
function bodyGuard2(c, ch) {
  const hx = 100;
  torso(c, ch, '#4a4a56', '#34343e');
  c.fillStyle = '#7a8496'; shape(c, [T(hx - 30, 140), T(hx, 136), T(hx + 30, 140), T(hx + 36, 160), T(hx, 168), T(hx - 36, 160)]); c.fill();
  c.fillStyle = '#5a6476'; shape(c, [T(hx + 4, 137), T(hx + 30, 140), T(hx + 36, 160), T(hx + 4, 167)]); c.fill();
  c.fillStyle = '#8a3a34'; shape(c, [T(hx - 100, 170), T(hx - 40, 160), T(hx - 30, 214, 1), T(hx - 110, 214, 1)]); c.fill();
  c.fillStyle = '#c8a050'; circle(c, hx - 40, 166, 4); c.fill();
}
function hairInnkeep2(c, ch) {
  // slicked-back black hair with a sharp side parting
  hairPaint(c, ch, [T(62, 96, 1), T(59, 70), T(66, 46), T(84, 32), T(106, 28), T(128, 32), T(142, 46), T(146, 70), T(143, 96, 1), T(139, 76), T(132, 58), T(118, 50), T(84, 50, 1), T(76, 56), T(68, 70), T(65, 86)],
    { under: 70, sx: 104, sy: 72, sr: 36, sheenW: 3, strands: [[84, 50, 100, 34, 136, 40], [92, 50, 110, 36, 140, 50], [76, 56, 80, 40, 98, 32]] });
}
function bodyInnkeep2(c, ch) {
  const hx = 100;
  torso(c, ch, '#f0ebe0', '#d0c8b8');
  c.fillStyle = '#6a2232'; for (const s of [-1, 1]) { shape(c, [T(hx + s * 14, 160), T(hx + s * 40, 156), T(hx + s * 66, 214, 1), T(hx + s * 6, 214, 1)]); c.fill(); }
  c.fillStyle = '#4a1824'; shape(c, [T(hx + 14, 160), T(hx + 40, 156), T(hx + 66, 214, 1), T(hx + 40, 214, 1)]); c.fill();
  c.fillStyle = '#e8e0d0'; shape(c, [T(hx - 14, 140), T(hx, 150), T(hx + 14, 140), T(hx + 10, 160), T(hx, 168, 1), T(hx - 10, 160)]); c.fill();
  c.fillStyle = '#d8b050'; for (const y of [178, 194, 208]) { circle(c, hx + 8 + (y - 160) * 0.05, y, 1.8); c.fill(); }
  c.strokeStyle = '#c8a050'; c.lineWidth = 1; c.beginPath(); c.moveTo(hx + 20, 184); c.quadraticCurveTo(hx + 34, 192, hx + 44, 186); c.stroke();
}

function hairEdricWhole(c, ch) {
  // Hal's cut grown out and untended, grey coming in at the temples
  hairPaint(c, ch, [T(59, 100, 1), T(55, 72), T(62, 44), T(80, 28), T(104, 24), T(128, 28), T(143, 44), T(148, 68), T(145, 100, 1), T(140, 76), T(133, 62), T(126, 70, 1), T(120, 56), T(106, 55), T(98, 66, 1), T(92, 54), T(78, 57), T(68, 66), T(63, 84)],
    { under: 60, sx: 94, sy: 64, sr: 34, sheenW: 3, strands: [[90, 32, 86, 44, 84, 56], [110, 30, 112, 44, 108, 56], [126, 36, 132, 48, 132, 62]] });
  c.strokeStyle = rgba('#d8d2ca', 0.7); c.lineWidth = 1;
  for (const [x0, y0, x1, y1] of [[62, 70, 60, 92], [66, 62, 63, 88], [140, 66, 143, 92], [136, 62, 140, 86], [84, 34, 78, 50], [112, 30, 116, 48]]) { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); }
}
function bodyEdricWhole(c, ch) {
  const hx = 100;
  // plain borrowed linen, with Hal's grey-blue cloak round his shoulders
  torso(c, ch, '#d8ccb4', '#b8aa90');
  c.fillStyle = ch.skin; shape(c, [T(hx - 12, 140, 1), T(hx + 12, 140, 1), T(hx + 4, 164, 1), T(hx - 2, 166, 1)]); c.fill();
  c.strokeStyle = '#a89a80'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(hx - 14, 140); c.lineTo(hx - 2, 168); c.lineTo(hx + 14, 140); c.stroke();
  c.fillStyle = '#4a5a78';
  shape(c, [T(hx - 110, 214, 1), T(hx - 104, 176), T(hx - 70, 152), T(hx - 34, 146), T(hx - 26, 162), T(hx - 44, 200), T(hx - 40, 214, 1)]); c.fill();
  shape(c, [T(hx + 110, 214, 1), T(hx + 104, 176), T(hx + 70, 152), T(hx + 34, 146), T(hx + 26, 162), T(hx + 40, 200), T(hx + 36, 214, 1)]); c.fill();
  c.fillStyle = '#36435c'; shape(c, [T(hx + 104, 176), T(hx + 70, 152), T(hx + 34, 146), T(hx + 26, 162), T(hx + 40, 200), T(hx + 36, 214, 1), T(hx + 110, 214, 1)]); c.fill();
  c.strokeStyle = rgba(ch.rim, 0.5); c.lineWidth = 2; c.beginPath(); c.moveTo(hx + 70, 152); c.quadraticCurveTo(hx + 100, 166, hx + 110, 210); c.stroke();
  c.fillStyle = '#c8a24a'; circle(c, hx - 32, 160, 5); c.fill(); c.fillStyle = '#f2d890'; circle(c, hx - 33, 159, 2); c.fill();
}

function hairMarenBack(c, ch) {
  // the plait, coiled at the back of the head and pinned through with a nail
  c.fillStyle = ch.hair2; ellipse(c, 150, 92, 9, 12, 0.3); c.fill();
}
function hairMaren(c, ch) {
  // grey hair combed straight back off a high forehead, ending in the coiled plait
  hairPaint(c, ch, [T(60, 96, 1), T(57, 72), T(64, 50), T(84, 36), T(108, 32), T(130, 38), T(146, 54), T(150, 76), T(146, 96, 1), T(140, 74), T(132, 58), T(116, 52), T(96, 52), T(80, 58), T(68, 72), T(64, 88)],
    { under: 70, sx: 100, sy: 74, sr: 38, sheenW: 3, strands: [[88, 40, 110, 36, 146, 56], [80, 50, 104, 40, 148, 66], [72, 64, 100, 48, 150, 80]] });
  // a thin plait looped up behind the ear and pinned with a nail
  c.fillStyle = ch.hair; for (let k = 0; k < 4; k++) { ellipse(c, 147 + (k % 2) * 3, 78 + k * 6, 5, 4, 0.6 * (k % 2 ? 1 : -1)); c.fill(); }
  c.strokeStyle = rgba(ch.hair2, 0.9); c.lineWidth = 0.9; for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(147 + (k % 2) * 3, 78 + k * 6, 3.4, 0.5, 2.6); c.stroke(); }
  c.strokeStyle = '#3e3e44'; c.lineWidth = 2.2; c.lineCap = 'round'; c.beginPath(); c.moveTo(140, 80); c.lineTo(160, 90); c.stroke();
  c.fillStyle = '#5a5a60'; circle(c, 140, 80, 2.4); c.fill();
  c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 0.7; c.beginPath(); c.moveTo(142, 80); c.lineTo(157, 87); c.stroke();
}
function bodyMaren(c, ch) {
  const hx = 100;
  torso(c, ch, '#6a5a44', '#4a3e30');
  c.fillStyle = '#d8ccb0'; shape(c, [T(hx - 18, 144, 1), T(hx + 18, 144, 1), T(hx + 8, 170, 1), T(hx - 8, 170, 1)]); c.fill();
  // a sheepskin jerkin
  for (const s of [-1, 1]) { c.fillStyle = s < 0 ? '#c8b494' : '#a8946e'; shape(c, [T(hx + s * 20, 150), T(hx + s * 60, 160), T(hx + s * 90, 214, 1), T(hx + s * 18, 214, 1), T(hx + s * 16, 180)]); c.fill(); }
  c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 1.4; for (let k = 0; k < 10; k++) { c.beginPath(); c.arc(hx - 50 + (k % 5) * 8, 170 + Math.floor(k / 5) * 18, 3, 0, Math.PI); c.stroke(); }
}
function firstRingerPortrait(c, ch, E, t) {
  // hood and robe in grey; in the hood, a cracked bronze-dark bell for a head; a thin cold glow in its mouth
  const b = Math.sin((t || 0) * 0.8) * 1.5;
  c.fillStyle = '#4a4c54'; shape(c, [T(-10, 214, 1), T(0, 170), T(40, 140), T(70, 120), T(130, 120), T(160, 140), T(200, 170), T(210, 214, 1)]); c.fill();
  c.fillStyle = '#5e6068'; shape(c, [T(30, 214, 1), T(52, 150), T(100, 132), T(118, 214, 1)]); c.fill();
  c.fillStyle = '#3a3c44'; shape(c, [T(48, 150), T(60, 70), T(100, 30), T(140, 70), T(152, 150), T(136, 168), T(64, 168)]); c.fill();
  c.save(); c.translate(0, b);
  c.fillStyle = '#2e3038'; c.beginPath(); c.moveTo(92, 44); c.bezierCurveTo(74, 46, 76, 110, 62, 142); c.quadraticCurveTo(100, 154, 138, 142); c.bezierCurveTo(124, 110, 126, 46, 108, 44); c.closePath(); c.fill();
  c.fillStyle = 'rgba(200,210,255,.16)'; ellipse(c, 84, 96, 5, 26, 0.12); c.fill();
  c.strokeStyle = 'rgba(200,210,255,.3)'; c.lineWidth = 1.4; c.beginPath(); c.ellipse(100, 140, 36, 6, 0, 0, Math.PI); c.stroke();
  c.strokeStyle = '#121218'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(108, 52); c.lineTo(100, 78); c.lineTo(112, 100); c.lineTo(104, 126); c.stroke();
  c.fillStyle = '#05050a'; ellipse(c, 100, 142, 30, 6); c.fill();
  const g = c.createRadialGradient(100, 142, 0, 100, 142, 40); g.addColorStop(0, 'rgba(160,180,255,.5)'); g.addColorStop(1, 'rgba(160,180,255,0)');
  c.fillStyle = g; c.fillRect(56, 110, 88, 64);
  c.restore();
  c.fillStyle = 'rgba(220,224,232,.55)'; for (let i = 0; i < 10; i++) { const k = ((t || 0) * 0.2 + i / 10) % 1; c.fillRect(40 + i * 13, 160 - k * 140, 2.4 * (1 - k), 2.4 * (1 - k)); }
}

C.hal_plain = C.hal; C.jas_ledger = C.jas; C.jas_plain = Object.assign({}, C.jas, { earring: 0 }); C.ilyas_plain = Object.assign({}, C.ilyas, { glasses: 0 }); C.lucan_shirt = C.lucan; C.edric_plain = C.edric_whole;
export { C as PORTRAIT_SPECS };

export function drawPortrait(ctx, who, expr = 'neutral', x = 0, y = 0, size = 200, opts = {}) {
  if (!fin(x) || !fin(y) || !fin(size) || size <= 0 || size > 8192) return;
  opts = (opts && typeof opts === 'object') ? opts : {};
  if (!fin(opts.t)) opts = Object.assign({}, opts, { t: 0 });
  guarded(ctx, () => _drawPortrait(ctx, who, expr, x, y, size, opts));
}
