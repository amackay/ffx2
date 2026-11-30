// Bust portraits drawn in a 200x200 design space, scaled into size x size at (x,y).
// Faces are built from parameters (shape, palette, hair, clothes, extras) + an expression table.
import { TAU, mix, shade, rgba, hashStr, ellipse, circle, clamp } from './util.js';

export const PORTRAIT_IDS = ['orrin', 'hal', 'jas', 'ilyas', 'lucan', 'ossian', 'tam', 'edric',
  'monk', 'bargeman', 'elder', 'guard', 'scholar', 'innkeep'];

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

// ------------------------------------------------------------------ expressions
const EX = {
  neutral: { b: [0, 0], e: [1, 0.12], m: { c: 0, w: 1 } },
  smile: { b: [1.5, -0.5], e: [0.88, 0.4], m: { c: 0.85, w: 1.12 } },
  soft: { b: [1.5, -2.2], e: [0.72, 0.3, 0, 0.35], m: { c: 0.45, w: 0.92 } },
  grin: { b: [2.8, 0], e: [0.7, 0.62], m: { c: 0.95, o: 0.6, teeth: 1, w: 1.3 } },
  sad: { b: [0.5, -4.5], e: [0.72, 0.05, 0, 0.7], m: { c: -0.65, w: 0.85 } },
  angry: { b: [-3, 5.5], e: [0.86, 0.28], m: { c: -0.55, o: 0.22, teeth: 1, w: 1.05 } },
  surprised: { b: [6, -1], e: [1.3, 0, 0, 0, 1], m: { oo: 1, w: 1 } },
  wry: { b: [0, 0.5], bAsym: [4.5, -1.5], e: [0.88, 0.25, -0.4, 0], m: { c: 0.35, asym: 1, w: 1 } },
  hurt: { b: [1, -4], e: [0.55, 0.45], squint: 1, m: { c: -0.45, o: 0.32, teeth: 1, w: 1.1 }, sweat: 1 },
  shy: { b: [1.5, -2.8], e: [0.8, 0.2, 0.85, 0.45], m: { c: 0.3, w: 0.7 }, blush: 1 },
  determined: { b: [-1.5, 3.2], e: [1, 0.18], m: { c: -0.15, w: 0.95, firm: 1 } },
  closed: { b: [0.5, -0.6], closed: 1, m: { c: 0.18, w: 0.95 } },
};

// ------------------------------------------------------------------ characters
const BASE = { fw: 36, jw: 31, cw: 11, cy: 146, ey: 94, es: 17.5, ew: 21, my: 127, ny: 114, nw: 16, sw: 70, tx: 4,
  brow: 3.2, lash: '#2a1a16', lip: '#9a5a50', age: 0, squareJaw: 0 };
const C = {};
function def(id, o) {
  const ch = Object.assign({}, BASE, o);
  ch.ey -= 4; ch.cy += 3; ch.my += 2; ch.ny += 1; ch.ew -= 1.5;
  C[id] = ch;
}

def('orrin', { skin: '#f1c9a5', sk2: '#d69a7a', rim: '#9fe0d8', hair: '#c2602c', hair2: '#7e3418', hairHi: '#f2a466', eye: '#2c8c86', brow: 3, browCol: '#8a3e1c',
  fw: 35.5, jw: 31, cw: 11.5, cy: 147, squareJaw: 0.5, freckles: 1, hairF: hairOrrin, hairB: hairOrrinBack, body: bodyOrrin, soot: 1 });
def('hal', { skin: '#d9a47e', sk2: '#ad7458', rim: '#a8c4ff', hair: '#3a2a22', hair2: '#1e1410', hairHi: '#6a5040', eye: '#5c7ea6', brow: 4.4, browCol: '#2a1c16',
  fw: 40, jw: 38, cw: 17, cy: 151, ey: 95, es: 18.5, ew: 20, my: 130, ny: 117, nw: 22, sw: 92, squareJaw: 1, beard: 'short', hairF: hairHal, body: bodyHal, scarBrow: 1 });
def('jas', { skin: '#bd7d55', sk2: '#8d5536', rim: '#ffb08a', hair: '#21161a', hair2: '#0e0809', hairHi: '#5a3a3a', eye: '#b07a26', brow: 3, browCol: '#1a0f0f',
  fw: 34, jw: 28, cw: 9, cy: 147, ew: 21.5, beard: 'stubble', lip: '#8a4a3e', hairF: hairJas, hairB: hairJasBack, body: bodyJas, earring: 1, lashes: 1 });
def('ilyas', { skin: '#c78d64', sk2: '#9a6244', rim: '#b0a8ff', hair: '#171a24', hair2: '#07080d', hairHi: '#4a5070', eye: '#4a3020', brow: 2.6, browCol: '#121418',
  fw: 33, jw: 27.5, cw: 10, cy: 150, ey: 95, my: 130, ny: 117, glasses: 1, hairF: hairIlyas, hairB: hairIlyasBack, body: bodyIlyas, tired: 1 });
def('lucan', { skin: '#f7ddca', sk2: '#d9a896', rim: '#ffe6a0', hair: '#eed58e', hair2: '#b98f4c', hairHi: '#fff4cc', eye: '#4f8cc4', brow: 2.6, browCol: '#b8904e',
  fw: 34, jw: 28.5, cw: 10, cy: 147, ew: 21, lashes: 1, lip: '#c07a74', hairF: hairLucan, hairB: hairLucanBack, body: bodyLucan });
def('ossian', { skin: '#ecc8ac', sk2: '#c49a84', rim: '#fff0c8', hair: '#eeebe4', hair2: '#b8b4ac', hairHi: '#ffffff', eye: '#7c8c9c', brow: 3.2, browCol: '#d8d4cc',
  fw: 35, jw: 30, cw: 12, cy: 148, age: 2, hairF: hairOssian, hairB: hairOssianBack, body: bodyOssian, lip: '#b07a70' });
def('tam', { bald: 1, skin: '#c98d66', sk2: '#9a6248', rim: '#ffb070', hair: '#e8e4dc', hair2: '#aaa49a', hairHi: '#ffffff', eye: '#4a3a2a', brow: 4.6, browCol: '#e0dcd4',
  fw: 39, jw: 36, cw: 15, cy: 150, sw: 90, nw: 22, age: 2, beard: 'full', hairF: hairTam, body: bodyTam, squareJaw: 1 });
def('edric', { skin: '#a9abb0', sk2: '#7c7e86', rim: '#d8e0ff', hair: '#6a6c74', hair2: '#45464c', hairHi: '#9a9ca4', eye: '#6a9ad0', brow: 3.6, browCol: '#55565c',
  fw: 38, jw: 35, cw: 15, cy: 150, nw: 20, sw: 84, squareJaw: 1, beard: 'stubble', hairF: hairEdric, body: bodyEdric, hollow: 1, lip: '#7a7a80', lash: '#3a3a40' });
def('monk', { bald: 1, skin: '#d6a882', sk2: '#ad7c60', rim: '#ffe0b0', hair: '#5a4030', hair2: '#3a2a20', hairHi: '#7a5a48', eye: '#4a3a2a', brow: 3, browCol: '#3a2a20',
  fw: 37, jw: 33, cw: 14, cy: 148, hairF: hairMonk, body: bodyMonk, age: 1 });
def('bargeman', { skin: '#b9845e', sk2: '#8a5a40', rim: '#c8e0d0', hair: '#6a5240', hair2: '#40302a', hairHi: '#8a7058', eye: '#3a5040', brow: 4, browCol: '#4a3a2c',
  fw: 37, jw: 34, cw: 14, cy: 148, age: 1, beard: 'moustache', hairF: hairBargeman, body: bodyBargeman, squareJaw: 1 });
def('elder', { bald: 1, skin: '#e4bc9c', sk2: '#b88e74', rim: '#ffe8c8', hair: '#f0ece4', hair2: '#b8b2a8', hairHi: '#ffffff', eye: '#5a6a72', brow: 4.6, browCol: '#ece8e0',
  fw: 34, jw: 29, cw: 11, cy: 146, age: 3, beard: 'long', hairF: hairElder, body: bodyElder });
def('guard', { skin: '#dca886', sk2: '#b07a60', rim: '#b8d0ff', hair: '#4a3a30', hair2: '#2a2018', hairHi: '#6a5848', eye: '#4a5a6a', brow: 4, browCol: '#3a2a20',
  fw: 37, jw: 35, cw: 15, cy: 149, beard: 'stubble', hairF: hairGuard, body: bodyGuard, squareJaw: 1 });
def('scholar', { skin: '#e8c2a2', sk2: '#bc937a', rim: '#e8d8ff', hair: '#7a6a5a', hair2: '#4a3e34', hairHi: '#a89888', eye: '#5a4a3a', brow: 3, browCol: '#5a4a3a',
  fw: 34, jw: 29, cw: 10, cy: 148, age: 1, beard: 'goatee', hairF: hairScholar, body: bodyScholar, halfmoon: 1 });
def('innkeep', { skin: '#efbc9c', sk2: '#c98e74', rim: '#ffd8a0', hair: '#c8642e', hair2: '#8a3c1a', hairHi: '#f09a5a', eye: '#4a6a3a', brow: 3.6, browCol: '#a04a20',
  fw: 41, jw: 39, cw: 18, cy: 150, ey: 95, nw: 22, sw: 84, beard: 'moustache', hairF: hairInnkeep, body: bodyInnkeep, rosy: 1, age: 1 });

// ------------------------------------------------------------------ main entry
export function drawPortrait(ctx, who, expr = 'neutral', x = 0, y = 0, size = 200, opts = {}) {
  const ch = C[who] || C.guard;
  const t = opts.t || 0;
  let E = EX[expr] || EX.neutral;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 200, size / 200);
  ctx.beginPath(); ctx.rect(0, 0, 200, 200); ctx.clip();
  if (opts.flip) { ctx.translate(200, 0); ctx.scale(-1, 1); }
  ctx.translate(100, 200); ctx.scale(1.1, 1.1); ctx.translate(-100, -186);
  // idle breathing
  const br = Math.sin(t * 1.6 + hashStr(who) % 7) * 0.6;
  ctx.translate(0, br * 0.5);
  // blink
  const ph = (t + (hashStr(who) % 100) / 23) % 4.3;
  const blink = !E.closed && t > 0 && ph < 0.13;
  if (ch.hollow) {
    // render to an offscreen buffer so the erasing effects never touch what's behind the portrait
    let sc = 1; try { const m = ctx.getTransform(); sc = Math.hypot(m.a, m.b); } catch (e) { sc = size / 200; }
    const px = Math.max(16, Math.min(1024, Math.ceil(200 * sc)));
    const off = _off(px);
    if (off) {
      const o = off.getContext('2d');
      o.setTransform(1, 0, 0, 1, 0, 0); o.clearRect(0, 0, px, px); o.scale(px / 200, px / 200);
      draw(o, ch, E, blink, t, who);
      ctx.drawImage(off, 0, 0, 200, 200);
      ctx.restore();
      return;
    }
  }
  draw(ctx, ch, E, blink, t, who);
  ctx.restore();
}

let _offC = null;
function _off(px) {
  if (typeof document === 'undefined') return null;
  if (!_offC) _offC = document.createElement('canvas');
  if (_offC.width !== px) { _offC.width = px; _offC.height = px; }
  return _offC;
}
function draw(c, ch, E, blink, t, who) {
  const hx = 100, cx = hx + ch.tx;
  if (ch.hairB) { c.save(); ch.hairB(c, ch, t); c.restore(); }
  // neck
  c.fillStyle = ch.skin;
  c.beginPath(); c.moveTo(hx - ch.nw, 118); c.lineTo(hx + ch.nw, 118); c.lineTo(hx + ch.nw + 3, 176); c.lineTo(hx - ch.nw - 3, 176); c.fill();
  c.fillStyle = ch.sk2;
  c.beginPath(); c.moveTo(hx - ch.nw, 128); c.quadraticCurveTo(cx, ch.cy + 16, hx + ch.nw + 2, 126); c.lineTo(hx + ch.nw + 3, 150); c.quadraticCurveTo(cx, ch.cy + 26, hx - ch.nw, 140); c.fill();
  c.fillStyle = rgba(ch.sk2, 0.7); c.fillRect(hx + ch.nw * 0.35, 120, ch.nw * 0.7, 56);
  c.save(); ch.body(c, ch, t); c.restore();
  // ears
  earDraw(c, ch, hx - ch.fw * 1.0, 1);
  earDraw(c, ch, hx + ch.fw * 0.94, -1);
  // head
  const face = facePath(ch);
  c.fillStyle = ch.skin; face(c); c.fill();
  c.save(); face(c); c.clip();
  shadeFace(c, ch, cx);
  if (ch.age) wrinkles(c, ch, cx);
  if (ch.freckles) freckles(c, ch, cx);
  if (ch.soot) { c.fillStyle = 'rgba(60,40,40,.12)'; ellipse(c, cx - 24, 116, 4, 1.6, -0.3); c.fill(); }
  if (ch.beard) beard(c, ch, cx, E);
  c.restore();
  // features
  const ey = ch.ey;
  const sad = E.b[1] < 0 ? -E.b[1] : 0;
  for (const s of [-1, 1]) {
    const ex = cx + s * ch.es - (s > 0 ? 1 : 0), wscale = s > 0 ? 0.9 : 1.02;
    let lift = E.b[0] + (E.bAsym ? (s < 0 ? E.bAsym[0] : E.bAsym[1]) : 0);
    browDraw(c, ch, ex, ey - 13 - lift, ch.ew * wscale, s, E.b[1]);
    if (E.closed || blink) closedEye(c, ch, ex, ey, ch.ew * wscale, s, 0);
    else {
      let open = E.e[0], low = E.e[1];
      if (E.squint && s > 0) { open *= 0.35; low = 0.7; }
      eyeDraw(c, ch, ex, ey, ch.ew * wscale, s, open, low, E.e[2] || 0, E.e[3] || 0, E.e[4]);
    }
  }
  if (ch.tired) { c.strokeStyle = rgba(ch.sk2, 0.8); c.lineWidth = 1; for (const s of [-1, 1]) { const ex = cx + s * ch.es; c.beginPath(); c.moveTo(ex - 7, ey + 7.5); c.quadraticCurveTo(ex, ey + 10.5, ex + 7, ey + 7.5); c.stroke(); } }
  noseDraw(c, ch, cx);
  mouthDraw(c, ch, cx, E.m);
  if (ch.beard === 'short' || ch.beard === 'full' || ch.beard === 'moustache' || ch.beard === 'long') moustache(c, ch, cx, E.m);
  if (ch.scarBrow) { c.strokeStyle = rgba(mix(ch.skin, '#ffffff', 0.4), 0.9); c.lineWidth = 1.6; c.beginPath(); c.moveTo(cx - 25, ey - 22); c.lineTo(cx - 20, ey - 10); c.stroke(); }
  // hair front
  c.save(); ch.hairF(c, ch, t, E); c.restore();
  if (ch.glasses) glasses(c, ch, cx, ey);
  if (ch.halfmoon) halfmoon(c, ch, cx, ey);
  if (ch.earring) { c.strokeStyle = '#f0c050'; c.lineWidth = 2; c.beginPath(); c.arc(hx - ch.fw - 1, 116, 4.5, 0.2, Math.PI * 2 - 0.2); c.stroke(); c.fillStyle = '#fff4c0'; c.fillRect(hx - ch.fw - 6, 115, 1.6, 1.6); }
  if (E.blush || ch.rosy) { const a = E.blush ? 0.42 : 0.22; for (const s of [-1, 1]) { c.fillStyle = rgba('#ff6a6a', a); ellipse(c, cx + s * (ch.es + 4), ey + 14, 9, 4.5); c.fill(); if (E.blush) { c.strokeStyle = rgba('#d04a4a', 0.5); c.lineWidth = 0.9; for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(cx + s * (ch.es + 4) - 5 + k * 4, ey + 16); c.lineTo(cx + s * (ch.es + 4) - 3 + k * 4, ey + 12.5); c.stroke(); } } } }
  if (E.sweat) { c.fillStyle = '#cfefff'; c.strokeStyle = '#6aa8d0'; c.lineWidth = 1; c.beginPath(); const sx = hx + ch.fw - 4, sy = 72; c.moveTo(sx, sy); c.quadraticCurveTo(sx + 6, sy + 10, sx, sy + 12); c.quadraticCurveTo(sx - 6, sy + 10, sx, sy); c.fill(); c.stroke(); }
  if (ch.hollow) hollowFx(c, ch, t);
}

function facePath(ch) {
  const hx = 100, cx = hx + ch.tx, fw = ch.fw, jw = ch.jw, cw = ch.cw, cy = ch.cy, sq = ch.squareJaw;
  const P = [
    T(hx - 2, 38), T(hx + fw * 0.84, 50), T(hx + fw * 0.98 - 1, 78), T(hx + fw * 0.94 - 1, 104),
    T(hx + jw * 0.9, 126 + sq * 2, sq), T(cx + cw, cy - 5 - sq * 2), T(cx + cw * 0.25, cy), T(cx - cw * 0.95, cy - 2),
    T(cx - cw * 1.2 - 2, cy - 6), T(hx - jw * 1.04, 124 + sq * 3, sq), T(hx - fw * 1.03, 102), T(hx - fw * 1.03, 76), T(hx - fw * 0.86, 50),
  ];
  return c => shape(c, P);
}
function earDraw(c, ch, x, s) {
  const y = ch.ey + 7;
  c.fillStyle = s > 0 ? ch.skin : ch.sk2;
  ellipse(c, x, y, 6.5, 11, s * 0.12); c.fill();
  if (s > 0) {
    c.strokeStyle = ch.sk2; c.lineWidth = 1.4;
    c.beginPath(); c.arc(x + 0.5, y, 5, Math.PI * 0.6, Math.PI * 1.5); c.stroke();
    c.beginPath(); c.moveTo(x + 2, y - 3); c.quadraticCurveTo(x - 2, y + 1, x + 2, y + 5); c.stroke();
  }
}
function shadeFace(c, ch, cx) {
  const hx = 100;
  // far-side shadow plane (light from upper-left)
  c.fillStyle = rgba(ch.sk2, 0.6);
  c.beginPath(); c.moveTo(hx + ch.fw * 0.8, 40); c.bezierCurveTo(hx + ch.fw * 0.9, 80, hx + ch.fw * 0.8, 112, cx + ch.cw * 1.0, ch.cy + 4); c.lineTo(200, ch.cy + 10); c.lineTo(200, 30); c.fill();
  // soft cheekbone shadow under the far eye
  c.fillStyle = rgba(ch.sk2, 0.18); ellipse(c, cx + ch.es + 6, ch.ey + 20, 9, 12, -0.3); c.fill();
  // jaw underside
  c.fillStyle = rgba(ch.sk2, 0.5);
  c.beginPath(); c.moveTo(hx - ch.jw - 4, 128); c.quadraticCurveTo(cx, ch.cy - 2, hx + ch.jw + 4, 124); c.lineTo(200, 200); c.lineTo(0, 200); c.fill();
  // hairline shadow
  if (!ch.bald) { c.fillStyle = rgba(ch.sk2, 0.45); ellipse(c, hx, 52, ch.fw * 1.1, 16); c.fill(); }
  else { c.fillStyle = rgba('#ffffff', 0.12); ellipse(c, hx - 10, 48, 12, 5, -0.3); c.fill(); }
  // warm highlight on near cheek & forehead
  c.fillStyle = rgba(mix(ch.skin, '#fff4e8', 0.5), 0.22);
  ellipse(c, cx - ch.es - 4, ch.ey + 15, 8, 4.5); c.fill();
  c.fillStyle = rgba(mix(ch.skin, '#fff4e8', 0.6), 0.5); ellipse(c, cx + 1, ch.ny - 6, 1.6, 5); c.fill();
  // rim light on the far edge
  c.strokeStyle = rgba(ch.rim, 0.75); c.lineWidth = 2.2;
  c.beginPath(); c.moveTo(hx + ch.fw * 0.98 - 1, 72); c.quadraticCurveTo(hx + ch.fw * 1.0, 104, hx + ch.jw * 0.86, 126); c.stroke();
}
function wrinkles(c, ch, cx) {
  const a = ch.age, ey = ch.ey;
  c.strokeStyle = rgba(ch.sk2, 0.55 + a * 0.1); c.lineWidth = 1;
  for (const s of [-1, 1]) {
    const ex = cx + s * ch.es;
    for (let k = 0; k < a; k++) { c.beginPath(); c.moveTo(ex + s * 12, ey - 1 + k * 3); c.lineTo(ex + s * 16, ey - 2 + k * 4.5); c.stroke(); }
    c.beginPath(); c.moveTo(ex - 7, ey + 8); c.quadraticCurveTo(ex, ey + 11, ex + 7, ey + 8); c.stroke();
    c.beginPath(); c.moveTo(cx + s * 9, ch.ny + 2); c.quadraticCurveTo(cx + s * 14, ch.my, cx + s * 13, ch.my + 8); c.stroke();
  }
  for (let k = 0; k < Math.min(3, a + 1); k++) { c.beginPath(); c.moveTo(cx - 14, 62 + k * 5); c.quadraticCurveTo(cx, 59 + k * 5, cx + 14, 62 + k * 5); c.stroke(); }
}
function freckles(c, ch, cx) {
  c.fillStyle = rgba('#b06040', 0.45);
  const pts = [[-24, 108], [-19, 111], [-14, 107], [-21, 104], [14, 107], [19, 110], [23, 106], [-6, 104], [5, 105], [-27, 112]];
  for (const [dx, y] of pts) { circle(c, cx + dx, y, 0.9); c.fill(); }
}
function beard(c, ch, cx, E) {
  const hx = 100, b = ch.beard, my = ch.my;
  if (b === 'stubble') {
    c.fillStyle = rgba(ch.hair, 0.13);
    c.beginPath(); c.moveTo(hx - ch.fw * 1.02, 100); c.quadraticCurveTo(hx - ch.jw, 130, cx - ch.cw, ch.cy); c.lineTo(cx + ch.cw, ch.cy); c.quadraticCurveTo(hx + ch.jw, 130, hx + ch.fw, 100);
    c.lineTo(hx + ch.fw * 0.7, 108); c.quadraticCurveTo(cx + 14, my - 10, cx, my - 7); c.quadraticCurveTo(cx - 14, my - 10, hx - ch.fw * 0.75, 108); c.fill();
    c.fillStyle = rgba(ch.hair, 0.1); ellipse(c, cx, my - 6, 12, 4); c.fill();
    return;
  }
  if (b === 'moustache' || b === 'goatee') {
    if (b === 'goatee') { c.fillStyle = ch.hair; shape(c, [T(cx - 8, my + 6), T(cx + 8, my + 6), T(cx + 6, ch.cy + 2), T(cx, ch.cy + 9, 1), T(cx - 6, ch.cy + 2)]); c.fill(); }
    return;
  }
  // short / full / long: a chinstrap mass leaving the mouth area
  const ext = b === 'full' ? 12 : b === 'long' ? 34 : 5;
  c.restore(); c.save(); // allow beard to overflow face outline
  c.fillStyle = ch.hair;
  shape(c, [T(hx - ch.fw * 1.02, 94), T(hx - ch.jw * 1.06, 124), T(cx - ch.cw - 4, ch.cy + ext * 0.6), T(cx, ch.cy + ext, b === 'long' ? 1 : 0), T(cx + ch.cw + 4, ch.cy + ext * 0.6),
    T(hx + ch.jw * 0.95, 124), T(hx + ch.fw * 0.96, 96), T(hx + ch.fw * 0.8, 114), T(cx + 15, my - 1), T(cx + 9, my + 7), T(cx, my + 9), T(cx - 9, my + 7), T(cx - 16, my - 1), T(hx - ch.fw * 0.82, 114)]);
  c.fill();
  // texture
  c.save(); c.clip();
  c.fillStyle = ch.hair2; c.beginPath(); c.moveTo(hx + 10, 120); c.quadraticCurveTo(hx + ch.jw, 130, cx + 4, ch.cy + ext + 4); c.lineTo(200, 200); c.lineTo(200, 100); c.fill();
  c.restore(); c.save();
  c.save(); shape(c, [T(hx - ch.fw * 1.02, 94), T(hx - ch.jw * 1.06, 124), T(cx, ch.cy + ext), T(hx + ch.jw * 0.95, 124), T(hx + ch.fw * 0.96, 96), T(cx, my - 6)]); c.clip();
  c.strokeStyle = rgba(ch.hairHi, 0.45); c.lineWidth = 1;
  for (let i = 0; i < 14; i++) { const x = hx - ch.jw + i * ch.jw * 2 / 14; c.beginPath(); c.moveTo(x, 118 + Math.abs(i - 7) * -1.2); c.quadraticCurveTo(x + 2, 128, x + (cx - x) * 0.25, 134 + (b === 'long' ? 20 : 6)); c.stroke(); }
  c.restore();
  c.restore(); c.save(); facePath(ch)(c); c.clip();
}
function moustache(c, ch, cx, M) {
  const my = ch.my, cu = (M.c || 0) * 2;
  c.fillStyle = ch.hair;
  const big = ch.beard === 'moustache' ? 1.35 : 1;
  shape(c, [T(cx - 15 * big, my + 2 - cu, 1), T(cx - 9, my - 9), T(cx, my - 7.5), T(cx + 9, my - 9), T(cx + 15 * big, my + 2 - cu, 1), T(cx + 7, my - 2.5), T(cx, my - 3.5), T(cx - 7, my - 2.5)]);
  c.fill();
  c.strokeStyle = rgba(ch.hairHi, 0.5); c.lineWidth = 1; c.beginPath(); c.moveTo(cx - 10, my - 6); c.quadraticCurveTo(cx - 4, my - 8, cx - 1, my - 6); c.stroke();
}
function browDraw(c, ch, ex, by, w, s, inner) {
  // inner end is toward the nose: for s<0 (left eye) inner is +x
  const dir = -s, th = ch.brow;
  const xi = ex + dir * w * 0.48, xo = ex - dir * w * 0.62;
  const yi = by + inner * 0.9, yo = by + 2 - inner * 0.25, ym = by - 2.6 + (inner > 0 ? inner * 0.15 : inner * 0.35);
  c.fillStyle = ch.browCol;
  c.beginPath();
  c.moveTo(xi, yi - th * 0.55);
  c.quadraticCurveTo(ex, ym - th * 0.6, xo, yo);
  c.quadraticCurveTo(ex, ym + th * 0.45, xi, yi + th * 0.55);
  c.closePath(); c.fill();
}
function eyeDraw(c, ch, x, y, w, s, open, low, lx, ly, wide) {
  const h = w * 0.33 * open, x0 = x - w / 2, x1 = x + w / 2;
  const tilt = -1; // outer corners slightly lifted
  const yl = y + (s < 0 ? tilt : 0), yr = y + (s > 0 ? tilt : 0);
  const lowY = y + w * 0.17 * (1 - low);
  const path = () => { c.beginPath(); c.moveTo(x0, yl); c.bezierCurveTo(x0 + w * 0.2, y - h * 1.15, x1 - w * 0.25, y - h * 1.2, x1, yr); c.bezierCurveTo(x1 - w * 0.2, lowY + 1, x0 + w * 0.25, lowY + 1, x0, yl); c.closePath(); };
  c.fillStyle = '#f6f0ea'; path(); c.fill();
  c.save(); path(); c.clip();
  const ir = w * (wide ? 0.21 : 0.27), ix = x + lx * w * 0.24 + s * 0.4, iy = y - h * 0.12 + ly * 2.2;
  c.fillStyle = shade(ch.eye, -0.35); circle(c, ix, iy, ir + 0.6); c.fill();
  c.fillStyle = ch.eye; circle(c, ix, iy, ir); c.fill();
  c.fillStyle = shade(ch.eye, 0.35); ellipse(c, ix, iy + ir * 0.45, ir * 0.7, ir * 0.4); c.fill();
  c.fillStyle = '#120c0c'; circle(c, ix, iy, ir * (wide ? 0.38 : 0.48)); c.fill();
  c.fillStyle = rgba('#000000', 0.22); c.fillRect(x0, y - h * 1.3, w, h * 0.6);
  c.fillStyle = '#ffffff'; circle(c, ix - ir * 0.35, iy - ir * 0.4, ir * 0.3); c.fill();
  circle(c, ix + ir * 0.4, iy + ir * 0.35, ir * 0.13); c.fill();
  c.restore();
  // upper lash line
  c.strokeStyle = ch.lash; c.lineCap = 'round';
  c.lineWidth = 2.4;
  c.beginPath(); c.moveTo(x0 - 0.5, yl + 0.5); c.bezierCurveTo(x0 + w * 0.2, y - h * 1.15, x1 - w * 0.25, y - h * 1.2, x1, yr); c.stroke();
  // outer flick
  const ox = s < 0 ? x0 : x1, oy = s < 0 ? yl : yr;
  c.lineWidth = ch.lashes ? 2 : 1.6; c.beginPath(); c.moveTo(ox, oy); c.lineTo(ox + (s < 0 ? -3 : 3), oy - 1.5 - (ch.lashes ? 1 : 0)); c.stroke();
  // lower lid
  c.strokeStyle = rgba(ch.lash, 0.45); c.lineWidth = 1;
  c.beginPath(); c.moveTo(x0 + w * 0.12, lowY - 0.2); c.quadraticCurveTo(x, lowY + 2, x1 - w * 0.08, yr + 1); c.stroke();
  // crease
  c.strokeStyle = rgba(ch.sk2, 0.9); c.lineWidth = 1.1;
  c.beginPath(); c.moveTo(x0 + w * 0.18, y - h * 0.95 - 2.5); c.quadraticCurveTo(x, y - h * 1.25 - 4, x1 - w * 0.1, yr - h * 0.7 - 2.5); c.stroke();
}
function closedEye(c, ch, x, y, w, s, happy) {
  const x0 = x - w / 2, x1 = x + w / 2;
  c.strokeStyle = ch.lash; c.lineWidth = 2.2; c.lineCap = 'round';
  c.beginPath();
  if (happy) { c.moveTo(x0, y + 1); c.quadraticCurveTo(x, y - 5, x1, y + 1); }
  else { c.moveTo(x0, y); c.quadraticCurveTo(x, y + 4.5, x1, y); }
  c.stroke();
  const ox = s < 0 ? x0 : x1;
  c.lineWidth = 1.4; c.beginPath(); c.moveTo(ox, y + (happy ? 1 : 0)); c.lineTo(ox + (s < 0 ? -2.5 : 2.5), y + 1.5); c.stroke();
  c.strokeStyle = rgba(ch.sk2, 0.8); c.lineWidth = 1; c.beginPath(); c.moveTo(x0 + 3, y - 5); c.quadraticCurveTo(x, y - 8, x1 - 2, y - 5); c.stroke();
}
function noseDraw(c, ch, cx) {
  const ny = ch.ny, ey = ch.ey;
  // bridge shadow on far side
  c.strokeStyle = rgba(ch.sk2, 0.9); c.lineWidth = 1.5; c.lineCap = 'round';
  c.beginPath(); c.moveTo(cx + 4, ey + 2); c.quadraticCurveTo(cx + 5, ny - 8, cx + 7.5, ny - 1); c.stroke();
  // tip & nostrils
  c.fillStyle = rgba(ch.sk2, 0.85);
  c.beginPath(); c.moveTo(cx + 7.5, ny - 1); c.quadraticCurveTo(cx + 6, ny + 4, cx - 1, ny + 3.2); c.quadraticCurveTo(cx + 3, ny + 2, cx + 7.5, ny - 1); c.fill();
  c.strokeStyle = rgba(shade(ch.sk2, -0.25), 0.9); c.lineWidth = 1.3;
  c.beginPath(); c.moveTo(cx - 5, ny + 1); c.quadraticCurveTo(cx - 3, ny + 3.5, cx, ny + 3); c.stroke();
  c.beginPath(); c.moveTo(cx + 4, ny + 3.2); c.quadraticCurveTo(cx + 6.5, ny + 3, cx + 7.5, ny + 0.5); c.stroke();
  c.fillStyle = rgba('#ffffff', 0.35); ellipse(c, cx + 1, ny - 2, 1.8, 1.2); c.fill();
  // philtrum
  c.strokeStyle = rgba(ch.sk2, 0.45); c.lineWidth = 1; c.beginPath(); c.moveTo(cx + 1, ny + 6); c.lineTo(cx + 1, ch.my - 4); c.stroke();
}
function mouthDraw(c, ch, cx, M) {
  const my = ch.my, w = 19 * (M.w || 1), cu = M.c || 0, as = M.asym ? 1 : 0;
  const xl = cx - w / 2 + 0.5, xr = cx + w / 2 + 0.5;
  const yl = my - cu * 4.2 + as * 1.5, yr = my - cu * 4.2 - as * 3;
  const lineCol = mix(ch.lip, '#2a1010', 0.55);
  if (M.oo) {
    c.fillStyle = '#4a1c20'; ellipse(c, cx + 1, my + 2, 4.5, 5.5); c.fill();
    c.strokeStyle = lineCol; c.lineWidth = 1.2; c.stroke();
    c.fillStyle = rgba(ch.sk2, 0.6); ellipse(c, cx + 1, my + 10, 5, 1.4); c.fill();
    return;
  }
  if (M.o) {
    const oh = M.o * 11;
    const path = () => { c.beginPath(); c.moveTo(xl, yl); c.quadraticCurveTo(cx, my - 1 + cu * 0.5, xr, yr); c.quadraticCurveTo(cx + 1, my + oh + cu * 3, xl, yl); c.closePath(); };
    c.fillStyle = '#4a1c20'; path(); c.fill();
    c.save(); path(); c.clip();
    if (M.teeth) { c.fillStyle = '#f6f2ea'; c.fillRect(xl, my - 6, w, 4.6 + cu * 1.8 + 3); }
    c.fillStyle = '#c0606a'; ellipse(c, cx + 1, my + oh + cu * 2, w * 0.3, 4); c.fill();
    c.restore();
    c.strokeStyle = lineCol; c.lineWidth = 1.5; path(); c.stroke();
    c.fillStyle = rgba(ch.sk2, 0.5); ellipse(c, cx + 1, my + oh + cu * 2 + 5, w * 0.25, 1.5); c.fill();
    return;
  }
  // closed mouth
  c.strokeStyle = lineCol; c.lineWidth = M.firm ? 2.0 : 1.6; c.lineCap = 'round';
  c.beginPath(); c.moveTo(xl, yl); c.bezierCurveTo(xl + w * 0.3, my + cu * 2.6, xr - w * 0.3, my + cu * 2.6 - as * 1.4, xr, yr); c.stroke();
  if (cu > 0.5) { c.lineWidth = 1.2; for (const [x, y, d] of [[xl, yl, -1], [xr, yr, 1]]) { c.beginPath(); c.moveTo(x + d * 0.5, y - 1.5); c.quadraticCurveTo(x + d * 2, y, x + d * 0.8, y + 1.8); c.stroke(); } }
  // lower lip
  c.fillStyle = rgba(ch.lip, 0.45); ellipse(c, cx + 1, my + 4 + cu * 1.5, w * 0.27, 2.3); c.fill();
  c.fillStyle = rgba(ch.sk2, 0.55); ellipse(c, cx + 1, my + 8.5 + cu, w * 0.22, 1.4); c.fill();
}
function glasses(c, ch, cx, ey) {
  c.strokeStyle = '#c8a050'; c.lineWidth = 1.6;
  const r = 10.5;
  for (const s of [-1, 1]) { const ex = cx + s * ch.es - (s > 0 ? 1 : 0); c.fillStyle = 'rgba(200,220,255,.12)'; ellipse(c, ex, ey + 1, r * (s > 0 ? 0.9 : 1.02) + 1, r * 0.86); c.fill(); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1.2; c.beginPath(); c.arc(ex, ey + 1, r * 0.7, Math.PI * 1.1, Math.PI * 1.4); c.stroke(); c.strokeStyle = '#c8a050'; c.lineWidth = 1.6; }
  c.beginPath(); c.moveTo(cx - ch.es + 10, ey - 1); c.quadraticCurveTo(cx, ey - 5, cx + ch.es - 10, ey - 1); c.stroke();
  c.beginPath(); c.moveTo(cx - ch.es - 11, ey - 1); c.lineTo(100 - ch.fw - 2, ey + 2); c.stroke();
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
  c.fillStyle = g; c.fillRect(0, 0, 100, 200);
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
function lin2(c, y0, y1, a, b) { const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g; }
function hairPaint(c, ch, P, opts = {}) {
  shape(c, P);
  c.fillStyle = ch.hair; c.fill();
  c.save(); shape(c, P); c.clip();
  // far-side & underside shadow
  c.fillStyle = rgba(ch.hair2, 0.8);
  c.beginPath(); c.moveTo(130, 10); c.bezierCurveTo(150, 40, 150, 70, 160, 200); c.lineTo(220, 200); c.lineTo(220, 0); c.fill();
  const uy = opts.under || 60;
  c.fillStyle = lin2(c, uy - 26, uy + 30, rgba(ch.hair2, 0), rgba(ch.hair2, 0.6)); c.fillRect(0, uy - 26, 200, 200);
  // sheen
  c.strokeStyle = rgba(ch.hairHi, 0.7); c.lineWidth = opts.sheenW || 4; c.lineCap = 'round';
  c.beginPath(); c.arc(opts.sx || 96, opts.sy || 70, opts.sr || 34, Math.PI * 1.15, Math.PI * 1.55); c.stroke();
  // strands
  c.strokeStyle = rgba(ch.hair2, 0.55); c.lineWidth = 1;
  for (const s of (opts.strands || [])) { c.beginPath(); c.moveTo(s[0], s[1]); c.quadraticCurveTo(s[2], s[3], s[4], s[5]); c.stroke(); }
  c.restore();
}
function hairOrrin(c, ch) {
  // copper, tousled, swept toward the near side in layered locks
  hairPaint(c, ch, [T(60, 102, 1), T(55, 80), T(56, 58), T(66, 39), T(84, 27), T(100, 22), T(112, 17), T(124, 23), T(138, 31), T(148, 46), T(151, 64), T(148, 82), T(143, 98, 1),
    T(140, 80), T(137, 66, 1), T(130, 60), T(122, 72, 1), T(116, 56), T(104, 57), T(92, 74, 1), T(88, 58), T(78, 60), T(68, 80, 1), T(66, 66), T(63, 84)],
    { under: 64, sx: 96, sy: 70, sr: 40, sheenW: 4.5, strands: [[112, 24, 98, 38, 92, 70], [124, 26, 122, 44, 118, 66], [100, 26, 82, 40, 70, 76], [136, 34, 142, 54, 140, 76], [86, 30, 70, 44, 64, 80]] });
  // a loose lock falling across the brow
  c.fillStyle = ch.hair;
  shape(c, [T(104, 56), T(96, 66), T(86, 84, 1), T(100, 66), T(112, 58)]); c.fill();
}
function hairOrrinBack(c, ch) {
  c.fillStyle = ch.hair2;
  shape(c, [T(58, 104), T(52, 70), T(64, 36), T(100, 20), T(140, 34), T(152, 64), T(146, 106), T(130, 116), T(70, 116)]); c.fill();
}
function hairHal(c, ch) {
  hairPaint(c, ch, [T(59, 98, 1), T(57, 70), T(64, 46), T(82, 31), T(104, 28), T(126, 33), T(140, 46), T(145, 68), T(142, 96, 1), T(138, 74), T(130, 60), T(116, 56), T(104, 59), T(92, 55), T(78, 58), T(68, 66), T(63, 84)],
    { under: 60, sx: 92, sy: 66, sr: 34, sheenW: 3, strands: [[90, 34, 86, 46, 84, 56], [110, 32, 112, 46, 108, 56], [126, 38, 132, 50, 132, 62]] });
  // short fuzz texture
  c.fillStyle = rgba(ch.hairHi, 0.25);
  for (let i = 0; i < 30; i++) c.fillRect(66 + (i * 37) % 70, 36 + (i * 13) % 22, 1.5, 3);
}
function hairJasBack(c, ch) {
  c.fillStyle = ch.hair2;
  for (const [x, y, r] of [[60, 96, 12], [58, 76, 13], [64, 54, 14], [80, 36, 15], [102, 28, 16], [124, 34, 15], [140, 50, 14], [146, 72, 13], [144, 94, 11], [134, 108, 10], [66, 110, 10]]) { circle(c, x, y, r); c.fill(); }
}
function hairJas(c, ch) {
  hairPaint(c, ch, [T(62, 100, 1), T(56, 72), T(62, 46), T(84, 28), T(110, 24), T(134, 32), T(148, 56), T(144, 94, 1), T(136, 74), T(122, 64), T(106, 68), T(92, 64), T(78, 70), T(66, 84)], { under: 60, sheenW: 0.1 });
  const curls = [[61, 84, 8], [57, 66, 10], [66, 47, 11], [82, 34, 11], [101, 27, 12], [121, 30, 11], [138, 42, 10], [147, 60, 9], [144, 80, 8],
    [80, 58, 9], [97, 52, 10], [116, 50, 9], [132, 58, 8], [88, 66, 7], [106, 66, 7.5], [124, 66, 7]];
  for (const [x, y, r] of curls) {
    c.fillStyle = ch.hair; circle(c, x, y, r); c.fill();
    c.strokeStyle = rgba(ch.hair2, 0.9); c.lineWidth = 1.4; c.beginPath(); c.arc(x, y, r * 0.98, -0.2, Math.PI * 0.8); c.stroke();
    c.strokeStyle = rgba('#8a5a50', x > 130 ? 0.35 : 0.8); c.lineWidth = 1.5; c.beginPath(); c.arc(x - r * 0.1, y - r * 0.05, r * 0.6, Math.PI * 0.95, Math.PI * 1.75); c.stroke();
    c.strokeStyle = rgba('#8a5a50', 0.45); c.lineWidth = 1; c.beginPath(); c.arc(x + r * 0.15, y + r * 0.1, r * 0.3, Math.PI * 1.2, Math.PI * 2.2); c.stroke();
  }
  // stray ringlets over the brow
  c.strokeStyle = ch.hair; c.lineCap = 'round'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(100, 64); c.bezierCurveTo(94, 70, 103, 72, 98, 78); c.stroke();
  c.lineWidth = 2.4; c.beginPath(); c.moveTo(118, 64); c.bezierCurveTo(114, 68, 121, 70, 118, 75); c.stroke();
}
function hairIlyasBack(c, ch, t) {
  // tied tail falling over the near shoulder
  const sw = Math.sin(t * 1.2) * 1.5;
  c.fillStyle = ch.hair2;
  shape(c, [T(56, 96), T(54, 60), T(70, 34), T(100, 24), T(132, 32), T(148, 58), T(146, 104), T(120, 120), T(80, 120)]); c.fill();
  c.fillStyle = ch.hair;
  shape(c, [T(70, 110), T(62, 130), T(56 + sw, 160), T(58 + sw, 196), T(66 + sw, 210, 1), T(78 + sw, 194), T(80 + sw, 160), T(84, 128), T(88, 112)]); c.fill();
  c.strokeStyle = rgba(ch.hairHi, 0.6); c.lineWidth = 2; c.beginPath(); c.moveTo(70, 130); c.quadraticCurveTo(62 + sw, 160, 66 + sw, 196); c.stroke();
}
function hairIlyas(c, ch) {
  // swept back from a side part; two fine locks frame the face at the temples
  hairPaint(c, ch, [T(60, 104, 1), T(56, 76), T(61, 50), T(78, 31), T(100, 24), T(124, 28), T(141, 42), T(148, 64), T(146, 102, 1), T(140, 84), T(137, 64), T(128, 54), T(114, 46), T(104, 41, 1), T(92, 47), T(80, 56), T(69, 68), T(64, 86)],
    { under: 80, sx: 100, sy: 74, sr: 40, sheenW: 4, strands: [[98, 30, 80, 38, 68, 60], [98, 30, 120, 34, 136, 54], [104, 30, 92, 36, 82, 50], [110, 30, 124, 38, 130, 48]] });
  c.fillStyle = ch.hair;
  shape(c, [T(70, 56), T(64, 80), T(63, 108, 1), T(68, 88), T(76, 62)]); c.fill();
  shape(c, [T(132, 52), T(140, 78), T(140, 110, 1), T(136, 86), T(128, 60)]); c.fill();
}
function hairLucanBack(c, ch, t) {
  const sw = Math.sin(t * 1.1) * 1.2;
  c.fillStyle = ch.hair2;
  shape(c, [T(54, 98), T(50, 64), T(66, 32), T(100, 20), T(136, 30), T(152, 60), T(152, 110), T(146 + sw, 144, 1), T(134, 128), T(124, 140, 1), T(112, 120), T(86, 120), T(76, 140, 1), T(66, 126), T(54 + sw, 140, 1)]); c.fill();
}
function hairLucan(c, ch) {
  // fair, jaw-length and layered, side-parted with a sweeping fringe
  hairPaint(c, ch, [T(57, 132, 1), T(53, 102), T(53, 68), T(64, 42), T(86, 27), T(110, 22), T(132, 27), T(147, 42), T(153, 66), T(152, 98), T(148, 130, 1), T(143, 116), T(141, 124, 1), T(138, 102), T(139, 80), T(135, 62), T(126, 50, 1),
    T(110, 54), T(94, 63), T(80, 82, 1), T(80, 66), T(70, 82), T(67, 102), T(68, 120, 1), T(63, 110)],
    { under: 96, sx: 96, sy: 70, sr: 40, sheenW: 5, strands: [[126, 30, 104, 40, 84, 74], [126, 30, 140, 40, 146, 70], [112, 28, 90, 36, 70, 70], [140, 50, 150, 80, 146, 120], [66, 54, 58, 80, 60, 120]] });
  c.strokeStyle = rgba(ch.hairHi, 0.85); c.lineWidth = 1.4; c.beginPath(); c.moveTo(124, 36); c.quadraticCurveTo(104, 46, 88, 70); c.stroke();
}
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
  c.strokeStyle = 'rgba(255,255,255,.15)'; c.lineWidth = 2; c.beginPath(); c.arc(98, 66, 34, Math.PI * 1.2, Math.PI * 1.55); c.stroke();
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
  c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 3; c.beginPath(); c.arc(98, 66, 36, Math.PI * 1.2, Math.PI * 1.5); c.stroke();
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
  for (const [x, y] of [[70, 44], [86, 34], [104, 30], [122, 34], [136, 46], [78, 56], [124, 52]]) { c.beginPath(); c.arc(x, y, 5, Math.PI * 0.8, Math.PI * 2.1); c.stroke(); }
}

// ------------------------------------------------------------------ body painters
function torso(c, ch, col, col2, sw = ch.sw, yN = 158) {
  const hx = 100;
  c.fillStyle = col;
  shape(c, [T(hx - ch.nw - 6, yN), T(hx - sw * 0.55, yN + 6), T(hx - sw, yN + 22), T(hx - sw - 12, 214, 1), T(hx + sw + 12, 214, 1), T(hx + sw, yN + 22), T(hx + sw * 0.55, yN + 6), T(hx + ch.nw + 6, yN)]);
  c.fill();
  c.save(); c.clip();
  c.fillStyle = col2; c.beginPath(); c.moveTo(hx + sw * 0.35, yN); c.quadraticCurveTo(hx + sw * 0.5, 190, hx + sw * 0.4, 214); c.lineTo(220, 214); c.lineTo(220, yN); c.fill();
  c.strokeStyle = rgba(ch.rim, 0.6); c.lineWidth = 2.5; c.beginPath(); c.moveTo(hx + sw * 0.55, yN + 6); c.quadraticCurveTo(hx + sw, yN + 18, hx + sw + 8, 214); c.stroke();
  c.restore();
}
function bodyOrrin(c, ch) {
  const hx = 100;
  torso(c, ch, '#2e7a78', '#1f5856');
  // leather apron-coat, open at the front
  for (const s of [-1, 1]) {
    c.fillStyle = s < 0 ? '#7c4b2a' : '#5c3520';
    shape(c, [T(hx + s * 14, 160), T(hx + s * 30, 164), T(hx + s * 66, 178), T(hx + s * 82, 214, 1), T(hx + s * 26, 214, 1), T(hx + s * 22, 188), T(hx + s * 12, 172)]); c.fill();
    // lapel
    c.fillStyle = s < 0 ? '#8e5a34' : '#6a3e24';
    shape(c, [T(hx + s * 14, 158, 1), T(hx + s * 30, 162), T(hx + s * 36, 176, 1), T(hx + s * 24, 196, 1), T(hx + s * 18, 176)]); c.fill();
    c.strokeStyle = 'rgba(255,220,180,.25)'; c.lineWidth = 1; c.setLineDash([2, 2]);
    c.beginPath(); c.moveTo(hx + s * 30, 180); c.lineTo(hx + s * 70, 206); c.stroke(); c.setLineDash([]);
  }
  // shirt collar
  c.fillStyle = '#3a9a96'; shape(c, [T(hx - 18, 152, 1), T(hx - 4, 168, 1), T(hx - 10, 172, 1), T(hx - 22, 160, 1)]); c.fill();
  shape(c, [T(hx + 18, 152, 1), T(hx + 6, 168, 1), T(hx + 12, 172, 1), T(hx + 22, 160, 1)]); c.fill();
  // little copper bell pin
  c.fillStyle = '#e09a50'; circle(c, hx - 30, 186, 3.4); c.fill(); c.fillStyle = '#ffd29a'; circle(c, hx - 31, 185, 1.2); c.fill();
}
function bodyHal(c, ch) {
  const hx = 100;
  // cloak behind
  c.fillStyle = '#2c3a58'; shape(c, [T(hx - 70, 168), T(hx - 104, 190), T(hx - 110, 214, 1), T(hx + 110, 214, 1), T(hx + 104, 190), T(hx + 70, 168)]); c.fill();
  torso(c, ch, '#4a566e', '#343e52');
  // gorget
  c.fillStyle = '#8c9cb4'; shape(c, [T(hx - 30, 150), T(hx, 146), T(hx + 30, 150), T(hx + 36, 170), T(hx, 178), T(hx - 36, 170)]); c.fill();
  c.fillStyle = '#6c7c94'; shape(c, [T(hx + 6, 147), T(hx + 30, 150), T(hx + 36, 170), T(hx + 6, 177)]); c.fill();
  c.strokeStyle = '#c4d2e8'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(hx - 34, 166); c.quadraticCurveTo(hx, 176, hx + 34, 166); c.stroke();
  // pauldrons
  for (const s of [-1, 1]) {
    c.fillStyle = s < 0 ? '#93a3bb' : '#6e7e98';
    shape(c, [T(hx + s * 40, 168), T(hx + s * 70, 160), T(hx + s * 98, 172), T(hx + s * 106, 200), T(hx + s * 82, 204), T(hx + s * 50, 190)]); c.fill();
    c.strokeStyle = s < 0 ? '#d0dcee' : '#a8c4ff'; c.lineWidth = 2; c.beginPath(); c.moveTo(hx + s * 44, 170); c.quadraticCurveTo(hx + s * 74, 158, hx + s * 100, 176); c.stroke();
    c.strokeStyle = 'rgba(30,40,60,.5)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(hx + s * 52, 184); c.quadraticCurveTo(hx + s * 78, 174, hx + s * 102, 188); c.stroke();
    c.fillStyle = '#d8c070'; circle(c, hx + s * 66, 172, 2.4); c.fill();
  }
  // cloak clasp
  c.fillStyle = '#c8a24a'; circle(c, hx - 44, 176, 5); c.fill(); c.fillStyle = '#f2d890'; circle(c, hx - 45, 175, 2); c.fill();
}
function bodyJas(c, ch) {
  const hx = 100;
  torso(c, ch, '#ece2cc', '#c8baa0', 72);
  // open shirt V with skin + collarbones
  c.fillStyle = ch.skin; shape(c, [T(hx - 16, 154, 1), T(hx + 16, 154, 1), T(hx + 6, 196, 1), T(hx - 2, 198, 1)]); c.fill();
  c.strokeStyle = rgba(ch.sk2, 0.8); c.lineWidth = 1.2; c.beginPath(); c.moveTo(hx - 12, 168); c.quadraticCurveTo(hx - 4, 166, hx, 170); c.moveTo(hx + 12, 167); c.quadraticCurveTo(hx + 6, 166, hx + 2, 170); c.stroke();
  // dark vest
  for (const s of [-1, 1]) { c.fillStyle = s < 0 ? '#34283a' : '#241c2a'; shape(c, [T(hx + s * 26, 164), T(hx + s * 60, 172), T(hx + s * 84, 214, 1), T(hx + s * 14, 214, 1), T(hx + s * 18, 196)]); c.fill(); }
  c.fillStyle = '#c8a050'; for (const y of [190, 204]) { circle(c, hx - 18, y, 1.8); c.fill(); }
  // red scarf knotted at the throat
  c.fillStyle = '#c4362c';
  shape(c, [T(hx - 24, 150), T(hx, 160), T(hx + 24, 150), T(hx + 22, 160), T(hx, 170), T(hx - 22, 160)]); c.fill();
  c.fillStyle = '#9a2620'; shape(c, [T(hx + 2, 162), T(hx + 14, 172), T(hx + 22, 196, 1), T(hx + 10, 190), T(hx + 4, 200, 1), T(hx - 2, 176)]); c.fill();
  c.fillStyle = '#e04a3a'; circle(c, hx + 1, 164, 5); c.fill();
}
function bodyIlyas(c, ch) {
  const hx = 100;
  torso(c, ch, '#3c3c8c', '#2a2a66', 66);
  // inner pale collar
  c.fillStyle = '#e4dccb'; shape(c, [T(hx - 18, 150, 1), T(hx + 18, 150, 1), T(hx + 12, 176, 1), T(hx - 12, 176, 1)]); c.fill();
  // crossed robe fronts
  c.fillStyle = '#4a4aa6'; shape(c, [T(hx - 24, 152, 1), T(hx + 16, 192, 1), T(hx + 20, 214, 1), T(hx - 70, 214, 1), T(hx - 64, 172)]); c.fill();
  c.fillStyle = '#34347c'; shape(c, [T(hx + 24, 152, 1), T(hx + 8, 178, 1), T(hx + 70, 214, 1), T(hx + 76, 214, 1), T(hx + 64, 170)]); c.fill();
  c.strokeStyle = '#c8a050'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(hx - 22, 154); c.lineTo(hx + 16, 194); c.stroke();
  // ink blots on the collar/cuff
  c.fillStyle = '#141428'; circle(c, hx - 8, 172, 2.4); c.fill(); circle(c, hx - 5, 175, 1.2); c.fill(); ellipse(c, hx - 40, 196, 3, 1.6, 0.4); c.fill();
}
function bodyLucan(c, ch) {
  const hx = 100;
  torso(c, ch, '#f4efe4', '#d6cfc2', 70);
  // high collar
  c.fillStyle = '#fbf8f0'; shape(c, [T(hx - 22, 134), T(hx - 18, 158), T(hx, 166, 1), T(hx + 18, 158), T(hx + 22, 134), T(hx + 26, 152), T(hx + 24, 166), T(hx, 176, 1), T(hx - 24, 166), T(hx - 26, 152)]); c.fill();
  c.fillStyle = '#e4ddd0'; shape(c, [T(hx + 6, 166, 1), T(hx + 22, 136), T(hx + 26, 152), T(hx + 24, 166), T(hx + 4, 175, 1)]); c.fill();
  c.strokeStyle = '#d8a840'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(hx - 24, 136); c.lineTo(hx - 26, 152); c.lineTo(hx - 24, 166); c.lineTo(hx, 176); c.lineTo(hx + 24, 166); c.lineTo(hx + 26, 152); c.lineTo(hx + 24, 136); c.stroke();
  // gold placket and embroidered line
  c.beginPath(); c.moveTo(hx, 176); c.lineTo(hx, 214); c.stroke();
  c.lineWidth = 1.2; c.beginPath(); c.moveTo(hx - 70, 190); c.quadraticCurveTo(hx - 40, 184, hx - 30, 196); c.stroke();
  // quiver strap across the chest
  c.fillStyle = '#7a4e2e'; c.beginPath(); c.moveTo(hx + 56, 170); c.lineTo(hx + 66, 174); c.lineTo(hx - 30, 214); c.lineTo(hx - 44, 214); c.fill();
  c.fillStyle = '#d8a840'; c.fillRect(hx + 22, 186, 8, 6);
  // small gold bell at the collar
  c.fillStyle = '#e8b848'; c.beginPath(); c.moveTo(hx - 3, 178); c.quadraticCurveTo(hx, 174, hx + 3, 178); c.lineTo(hx + 4, 184); c.lineTo(hx - 4, 184); c.fill();
}
function bodyOssian(c, ch) {
  const hx = 100;
  torso(c, ch, '#f2eee6', '#d4cfc4', 70);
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
  torso(c, ch, '#6a5a4a', '#4a3e34', 90);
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
  torso(c, ch, '#4a464a', '#323034', 84);
  // rotted Toll vestment: torn stole with a faded bell mark
  c.fillStyle = '#6a6466'; shape(c, [T(hx - 26, 152, 1), T(hx + 26, 152, 1), T(hx + 34, 214, 1), T(hx + 22, 204, 1), T(hx + 12, 214, 1), T(hx, 200, 1), T(hx - 12, 214, 1), T(hx - 24, 206, 1), T(hx - 34, 214, 1)]); c.fill();
  c.strokeStyle = '#8a8486'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(hx - 6, 186); c.quadraticCurveTo(hx, 176, hx + 6, 186); c.lineTo(hx + 7, 192); c.lineTo(hx - 7, 192); c.closePath(); c.stroke();
  c.fillStyle = 'rgba(30,30,34,.6)'; for (let i = 0; i < 8; i++) c.fillRect(hx - 60 + i * 16, 196 + (i % 3) * 4, 6, 2);
}
function bodyMonk(c, ch) {
  const hx = 100;
  torso(c, ch, '#7a5a3a', '#5a4028', 74);
  c.fillStyle = '#6a4a30'; shape(c, [T(hx - 50, 156), T(hx, 172), T(hx + 50, 156), T(hx + 60, 176), T(hx, 190), T(hx - 60, 176)]); c.fill();
  c.strokeStyle = '#c8b080'; c.lineWidth = 2; c.beginPath(); c.moveTo(hx - 24, 166); c.quadraticCurveTo(hx, 190, hx + 24, 166); c.stroke();
  c.fillStyle = '#d8b060'; circle(c, hx, 182, 3); c.fill();
}
function bodyBargeman(c, ch) {
  const hx = 100;
  torso(c, ch, '#4a5a6a', '#34404c', 80);
  c.fillStyle = '#8a6a3a'; shape(c, [T(hx - 28, 150), T(hx, 160), T(hx + 28, 150), T(hx + 30, 164), T(hx, 176), T(hx - 30, 164)]); c.fill();
  c.strokeStyle = '#6a4e2a'; c.lineWidth = 1; for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(hx + i * 10, 156); c.lineTo(hx + i * 10 + 2, 170); c.stroke(); }
}
function bodyElder(c, ch) {
  const hx = 100;
  torso(c, ch, '#5a6a5a', '#404c40', 66);
  c.fillStyle = '#8a7a5a'; shape(c, [T(hx - 30, 154), T(hx, 166), T(hx + 30, 154), T(hx + 40, 214, 1), T(hx - 40, 214, 1)]); c.fill();
}
function bodyGuard(c, ch) {
  const hx = 100;
  torso(c, ch, '#5a6476', '#424a5a', 80);
  c.fillStyle = '#8a94a6'; shape(c, [T(hx - 30, 150), T(hx, 146), T(hx + 30, 150), T(hx + 34, 168), T(hx, 176), T(hx - 34, 168)]); c.fill();
  c.fillStyle = '#e8e0d0'; shape(c, [T(hx - 20, 176, 1), T(hx + 20, 176, 1), T(hx + 24, 214, 1), T(hx - 24, 214, 1)]); c.fill();
  c.fillStyle = '#c8a050'; c.beginPath(); c.moveTo(hx - 6, 194); c.quadraticCurveTo(hx, 184, hx + 6, 194); c.lineTo(hx + 7, 202); c.lineTo(hx - 7, 202); c.fill();
}
function bodyScholar(c, ch) {
  const hx = 100;
  torso(c, ch, '#5a2a3a', '#3e1c28', 66);
  c.fillStyle = '#e6dcc6'; shape(c, [T(hx - 16, 150, 1), T(hx + 16, 150, 1), T(hx + 6, 172, 1), T(hx - 6, 172, 1)]); c.fill();
  c.fillStyle = '#2a2a2a'; c.fillRect(hx + 30, 176, 4, 30);
}
function bodyInnkeep(c, ch) {
  const hx = 100;
  torso(c, ch, '#b87a4a', '#8a5a34', 84);
  c.fillStyle = '#f0e6d4'; shape(c, [T(hx - 22, 150, 1), T(hx + 22, 150, 1), T(hx + 14, 176, 1), T(hx - 14, 176, 1)]); c.fill();
  c.fillStyle = '#ece4d4'; shape(c, [T(hx - 36, 176, 1), T(hx + 36, 176, 1), T(hx + 44, 214, 1), T(hx - 44, 214, 1)]); c.fill();
  c.strokeStyle = '#c8baa0'; c.lineWidth = 2; c.beginPath(); c.moveTo(hx - 36, 176); c.lineTo(hx - 30, 152); c.moveTo(hx + 36, 176); c.lineTo(hx + 30, 152); c.stroke();
}

export { C as PORTRAIT_SPECS };
