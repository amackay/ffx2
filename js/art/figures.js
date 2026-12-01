// Full-body figures (heroes, NPCs), enemies and props. (x,y) = feet. Scale 1 ≈ 150px hero.
import { TAU, mix, shade, rgba, glow, ellipse, circle, makeCanvas, clamp, hashStr, arcS, ellS, fin, guarded } from './util.js';
import { shape } from './portraits.js';

const T = (x, y, s) => s ? [x, y, 1] : [x, y];
const S = Math.sin, Co = Math.cos;

// ------------------------------------------------------------------ looks
const LOOK = {
  orrin: { idleStyle: 'hammer', skin: '#f1c9a5', sk2: '#cf9474', hair: '#c2602c', hair2: '#7e3418', hairStyle: 'tousled', eye: '#1c2a2a', height: 1.0, stubble: 1,
    shirt: '#2e7a78', coat: '#7c4b2a', coat2: '#5c3520', coatLen: 0.62, pants: '#3a3036', boots: '#4a2e1e', belt: '#2a1c14', weapon: 'bellhammer', accent: '#e09a50', rim: '#9fe0d8' },
  hal: { idleStyle: 'rest', skin: '#d9a47e', sk2: '#ad7458', hair: '#3a2a22', hair2: '#1e1410', hairStyle: 'crop', beard: 1, eye: '#1a1a22', build: 1.2, height: 1.16,
    shirt: '#4a566e', coat: '#8c9cb4', coat2: '#6c7c94', armor: 1, cloak: '#2c3a58', cloak2: '#1e2840', coatLen: 0.4, pants: '#3a4256', boots: '#5a6680', belt: '#3a2a20', weapon: 'warhammer', accent: '#c8a24a', rim: '#a8c4ff' },
  jas: { idleStyle: 'hip', skin: '#bd7d55', sk2: '#8d5536', hair: '#21161a', hair2: '#0e0809', hairStyle: 'curls', eye: '#1a1010', build: 0.9, height: 0.97, stubble: 1,
    shirt: '#ece2cc', coat: '#34283a', coat2: '#241c2a', vest: 1, coatLen: 0.12, sash: '#c4362c', pants: '#2c2630', boots: '#3a2620', belt: '#c4362c', weapon: 'knives', accent: '#f0c050', earring: 1, rim: '#ffb08a' },
  ilyas: { idleStyle: 'book', skin: '#c78d64', sk2: '#9a6244', hair: '#171a24', hair2: '#07080d', hairStyle: 'tail', beard: 1, eye: '#1a1010', glasses: 1, build: 0.94, height: 1.0,
    shirt: '#e4dccb', coat: '#3c3c8c', coat2: '#2a2a66', coatLen: 0.7, trim: '#c8a050', pants: '#2a2a50', boots: '#2a2030', belt: '#c8a050', weapon: 'book', accent: '#c8a050', rim: '#b0a8ff' },
  lucan: { idleStyle: 'behind', skin: '#f7ddca', sk2: '#d9a896', hair: '#eed58e', hair2: '#b98f4c', hairStyle: 'quiff', eye: '#1a2030', build: 1.02, height: 1.03, upright: 1,
    shirt: '#f4efe4', coat: '#f4efe4', coat2: '#d6cfc2', trim: '#d8a840', coatLen: 0.55, pants: '#e8e2d4', boots: '#8a6a40', belt: '#d8a840', weapon: 'bow', quiver: 1, accent: '#d8a840', rim: '#ffe6a0' },
  tam: { skin: '#c98d66', sk2: '#9a6248', hair: '#e8e4dc', hair2: '#aaa49a', hairStyle: 'bald', beard: 2, eye: '#1a1410', build: 1.25, tall: 0.96,
    shirt: '#6a5a4a', coat: '#5a3a24', coat2: '#3a2416', apron: 1, coatLen: 0.55, pants: '#3a3430', boots: '#2a2018', belt: '#2a1c14', bareArms: 1, rim: '#ffb070' },
  ossian: { skin: '#ecc8ac', sk2: '#c49a84', hair: '#eeebe4', hair2: '#b8b4ac', hairStyle: 'swept', eye: '#1a1a22', tall: 1.02,
    shirt: '#f2eee6', coat: '#f2eee6', coat2: '#d4cfc4', robe: 1, coatLen: 1, stole: '#d8a840', pants: '#e4ded2', boots: '#c8b890', belt: '#d8a840', weapon: 'bellstaff', rim: '#fff0c8' },
  edric: { skin: '#a9abb0', sk2: '#7c7e86', hair: '#6a6c74', hair2: '#45464c', hairStyle: 'crop', eye: '#6a9ad0', build: 1.15, tall: 1.06,
    shirt: '#4a464a', coat: '#6a6466', coat2: '#4a464a', robe: 1, coatLen: 0.9, tattered: 1, pants: '#3a383c', boots: '#2a2a2e', belt: '#5a5458', hollow: 1, rim: '#d8e0ff' },
  monk: { skin: '#d6a882', sk2: '#ad7c60', hair: '#5a4030', hair2: '#3a2a20', hairStyle: 'shaved', eye: '#1a1410', build: 1.05,
    shirt: '#7a5a3a', coat: '#7a5a3a', coat2: '#5a4028', robe: 1, coatLen: 1, pants: '#5a4028', boots: '#4a3020', belt: '#c8b080', hood: '#6a4a30', rim: '#ffe0b0' },
  bargeman: { skin: '#b9845e', sk2: '#8a5a40', hair: '#6a5240', hair2: '#40302a', hairStyle: 'cap', cap: '#3e5a4a', beard: 3, eye: '#1a1410', build: 1.12,
    shirt: '#4a5a6a', coat: '#4a5a6a', coat2: '#34404c', coatLen: 0.3, pants: '#5a4a3a', boots: '#2a2420', belt: '#3a2a1a', scarf: '#8a6a3a', weapon: 'pole', rim: '#c8e0d0' },
  elder: { skin: '#e4bc9c', sk2: '#b88e74', hair: '#f0ece4', hair2: '#b8b2a8', hairStyle: 'bald', beard: 4, eye: '#1a1a1a', tall: 0.94, stoop: 1,
    shirt: '#5a6a5a', coat: '#5a6a5a', coat2: '#404c40', robe: 1, coatLen: 1, pants: '#404c40', boots: '#3a3028', belt: '#8a7a5a', weapon: 'staff', rim: '#ffe8c8' },
  guard: { skin: '#dca886', sk2: '#b07a60', hair: '#4a3a30', hair2: '#2a2018', hairStyle: 'helm', eye: '#1a1410', build: 1.12,
    shirt: '#5a6476', coat: '#8a94a6', coat2: '#6a7486', armor: 1, tabard: '#e8e0d0', coatLen: 0.45, pants: '#3a4050', boots: '#4a4e5a', belt: '#3a2a20', weapon: 'spear', accent: '#c8a050', rim: '#b8d0ff' },
  scholar: { skin: '#e8c2a2', sk2: '#bc937a', hair: '#7a6a5a', hair2: '#4a3e34', hairStyle: 'scap', eye: '#1a1410', beard: 5,
    shirt: '#e6dcc6', coat: '#5a2a3a', coat2: '#3e1c28', robe: 1, coatLen: 0.95, pants: '#3e1c28', boots: '#2a1a1a', belt: '#d8b050', weapon: 'book', rim: '#e8d8ff' },
  innkeep: { skin: '#efbc9c', sk2: '#c98e74', hair: '#c8642e', hair2: '#8a3c1a', hairStyle: 'crop', beard: 3, eye: '#1a1410', build: 1.3, belly: 1,
    shirt: '#f0e6d4', coat: '#b87a4a', coat2: '#8a5a34', apron: 1, apronCol: '#ece4d4', coatLen: 0.5, pants: '#5a4030', boots: '#3a2a1e', belt: '#5a3a20', rim: '#ffd8a0' },
};
Object.assign(LOOK, {
  edric_whole: { skin: '#d2a282', sk2: '#a87660', hair: '#5a4c44', hair2: '#2a201a', hairStyle: 'crop', beard: 1, stubble: 1, eye: '#1a1a22', build: 1.05, height: 1.12,
    shirt: '#d8ccb4', coat: '#d8ccb4', coat2: '#b8aa90', cloak: '#4a5a78', cloak2: '#36435c', coatLen: 0.3, pants: '#5a4a3a', boots: '#3a2a1e', belt: '#4a3424', rim: '#a8c4ff' },
  elder2: { skin: '#7a4c32', sk2: '#57321f', hair: '#ebe6dc', hair2: '#b0aaa0', hairStyle: 'crop', beard: 2, eye: '#1a1410', tall: 0.97, stoop: 1,
    shirt: '#3a2e3a', coat: '#3a2e3a', coat2: '#281e28', robe: 1, coatLen: 1, scarf: '#c08a3a', pants: '#281e28', boots: '#3a2a1e', belt: '#c08a3a', weapon: 'staff', rim: '#ffe8c8' },
  monk2: { skin: '#f0d2ba', sk2: '#c8a08a', hair: '#3a3036', hair2: '#1e181c', hairStyle: 'shaved', hood: '#4a586e', eye: '#1a2a22', build: 0.98, stubble: 1,
    shirt: '#4a586e', coat: '#4a586e', coat2: '#323e52', robe: 1, coatLen: 1, pants: '#323e52', boots: '#2a2a30', belt: '#c8b080', rim: '#d8e4ff' },
  scholar2: { skin: '#6a4430', sk2: '#4a2c1e', hair: '#9a948c', hair2: '#6a645c', hairStyle: 'bald', beard: 2, eye: '#1a1410', build: 1.08,
    shirt: '#e8dcc0', coat: '#2e6a6a', coat2: '#1e4a4c', robe: 1, coatLen: 0.95, stole: '#c8a050', pants: '#1e4a4c', boots: '#2a1a14', belt: '#c8a050', weapon: 'book', rim: '#d8f0e8' },
  bargeman2: { skin: '#e9b896', sk2: '#c0866a', hair: '#b8562a', hair2: '#7a3418', hairStyle: 'cap', cap: '#b8342c', beard: 2, eye: '#1a2a32', build: 1.3, tall: 1.02,
    shirt: '#4a5a3a', coat: '#4a5a3a', coat2: '#33402a', coatLen: 0.25, pants: '#3a3a44', boots: '#2a2018', belt: '#5a3a1e', weapon: 'pole', rim: '#d8e8c8' },
  guard2: { skin: '#c48c6a', sk2: '#98624a', hair: '#9a948e', hair2: '#6a645e', hairStyle: 'crop', beard: 3, eye: '#1a1410', build: 1.18, tall: 1.03,
    shirt: '#4a4a56', coat: '#7a8496', coat2: '#5a6476', armor: 1, cloak: '#8a3a34', cloak2: '#6a2a26', coatLen: 0.4, pants: '#34343e', boots: '#3a3a44', belt: '#3a2a20', weapon: 'spear', accent: '#c8a050', rim: '#c8d8ff' },
  innkeep2: { skin: '#c99c72', sk2: '#9e7050', hair: '#1c1614', hair2: '#0a0808', hairStyle: 'swept', beard: 3, eye: '#1a1410', build: 0.88, tall: 1.06,
    shirt: '#f0ebe0', coat: '#6a2232', coat2: '#4a1824', vest: 1, coatLen: 0.1, pants: '#2a2228', boots: '#1a1414', belt: '#2a1a14', rim: '#ffd8b0' },
});
LOOK.orrin.apronCol = null;
// costume variants: the same men in different clothes
LOOK.hal_plain = Object.assign({}, LOOK.hal, { idleStyle: null, armor: 0, cloak: null, weapon: null, shirt: '#d8ccb4', coat: '#5a4a38', coat2: '#43372a', vest: 1, coatLen: 0.18, pants: '#3e3a40', boots: '#3a2a1e', belt: '#2a1c14', rim: '#ffd8a8' });
LOOK.lucan_shirt = Object.assign({}, LOOK.lucan, { idleStyle: null, quiver: 0, weapon: null, trim: null, hairStyle: 'long', coat: '#f2ede2', coat2: '#d2cabd', shirt: '#f2ede2', coatLen: 0.14, pants: '#5a5260', boots: '#6a4a2e', belt: '#6a4a2e' });
LOOK.edric_plain = Object.assign({}, LOOK.edric_whole, { cloak: null });
LOOK.maren = { skin: '#d4a284', sk2: '#a87460', hair: '#b8b4ac', hair2: '#7e7a74', hairStyle: 'plait', beard: 0, stubble: 1, eye: '#1a1a22', build: 1.12, height: 1.1, stoop: 1,
  shirt: '#d8ccb0', coat: '#c8b494', coat2: '#a8946e', vest: 1, coatLen: 0.2, pants: '#5a4a38', boots: '#3a2a1e', belt: '#4a3424', weapon: 'staff', rim: '#ffe0b8' };
LOOK.ossian_dirty = Object.assign({}, LOOK.ossian, { coat: '#cfc8b8', coat2: '#a89c88', grime: 1, stole: '#a8843a' });
// which look a man wears in a given costume; unknown pairs fall back to the man himself
LOOK.jas_ledger = Object.assign({}, LOOK.jas, { idleStyle: 'ledger', weapon: 'ledgerheld', sheath: 1 });
LOOK.jas_plain = Object.assign({}, LOOK.jas, { idleStyle: 'hip', earring: 0, weapon: null, sheath: 1 });
LOOK.ilyas_plain = Object.assign({}, LOOK.ilyas, { glasses: 0, hairStyle: 'long', idleStyle: null, weapon: null });
const COSTUMES = { jas: { ledger: 'jas_ledger', plain: 'jas_plain' }, ilyas: { plain: 'ilyas_plain' }, hal: { plain: 'hal_plain' }, lucan: { shirt: 'lucan_shirt' }, edric_whole: { plain: 'edric_plain' }, edric: { plain: 'edric_plain', whole: 'edric_whole' }, ossian: { dirty: 'ossian_dirty' } };
export function figureFor(who, costume) { return (costume && COSTUMES[who] && COSTUMES[who][costume]) || who; }
export const FIGURE_LOOKS = () => Object.keys(LOOK).concat(['firstringer']);

// ------------------------------------------------------------------ rig helpers
function limb(c, ax, ay, bx, by, w1, w2, col) {
  const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(ax + nx * w1, ay + ny * w1); c.lineTo(bx + nx * w2, by + ny * w2);
  arcS(c, bx, by, w2, Math.atan2(ny, nx), Math.atan2(ny, nx) + Math.PI, false);
  c.lineTo(ax - nx * w1, ay - ny * w1);
  arcS(c, ax, ay, w1, Math.atan2(-ny, -nx), Math.atan2(-ny, -nx) + Math.PI, false);
  c.fill();
}
const at = (x, y, a, L) => [x + S(a) * L, y + Co(a) * L];

// pose -> joint angles. Angles: 0 = straight down, + = swing forward (toward facing).
function poseOf(pose, t, L) {
  const brr = S(t * 2.2) * 0.5 + 0.5;
  if (pose === 'sit') {
    // seated on the ground, knees up, forearms resting on the knees
    return { lean: 0.14, bob: brr * 0.8, head: 0.04, hipX: -4, legs: [[2.1, 2.42], [1.98, 2.3]], arms: [[0.66, 0.62], [0.74, 0.5]], wep: 0, glow: 0, crouch: 0, cloak: 0.04, sitH: 'sit', noWep: L && L.weapon !== 'book' };
  }
  if (pose === 'kneel') {
    // one knee down, a hand on the raised knee
    return { lean: 0.08, bob: brr * 0.8, head: 0.06, hipX: 0, legs: [[0.06, 1.62], [1.42, 1.42]], arms: [[0.18, 0.3], [0.95, -0.15]], wep: 0, glow: 0, crouch: 0, cloak: 0.06, sitH: 'kneel' };
  }
  if (pose === 'idle' && L && L.idleStyle) {
    const b = brr;
    const base = { lean: 0, bob: b * 1.2, head: 0, hipX: 0, legs: [[-0.07, 0.03], [0.1, 0.05]], wep: 0, glow: 0, crouch: 0, cloak: 0.06 + b * 0.04 };
    switch (L.idleStyle) {
      case 'rest': return Object.assign(base, { arms: [[0.3 + b * 0.02, 0.1], [0.36, 0.02]], rest: 1, legs: [[-0.12, 0.03], [0.14, 0.05]] });
      case 'hammer': return Object.assign(base, { arms: [[0.06 + b * 0.03, 0.22], [0.16, -0.12]], head: -0.03 });
      case 'ledger': return Object.assign(base, { arms: [[0.08 + b * 0.03, 0.25], [0.25, 2.3]], head: 0.06, legs: [[-0.1, 0.03], [0.14, 0.06]] });
      case 'hip': return Object.assign(base, { hipX: 2.5, lean: -0.05, head: 0.04, legs: [[-0.2, 0.02], [0.26, 0.24]], arms: [[0.1 + b * 0.03, 0.25], [0.7, -1.15]] });
      case 'book': return Object.assign(base, { arms: [[0.08 + b * 0.03, 0.2], [0.22, 1.75]], head: 0.06 });
      case 'behind': return Object.assign(base, { lean: -0.04, head: -0.06, arms: [[-0.52, 0.5], [-0.46, 0.42]], slung: 1, legs: [[-0.05, 0.02], [0.07, 0.03]] });
    }
  }
  if (pose === 'attack' && L && L.weapon === 'bow') {
    const k = S(t * 3) * 0.04;
    return { lean: -0.04, bob: 0, head: -0.05, hipX: 2, legs: [[-0.3, 0.1], [0.32, 0.15]], arms: [[1.15 + k, 1.75], [1.55, 0.04]], wep: 0, glow: 0, crouch: 3, cloak: 0.2 };
  }
  const P = { lean: 0, bob: 0, head: 0, hipX: 0, legs: [[0, 0], [0, 0]], arms: [[0.15, 0.25], [-0.1, 0.3]], wep: 0, glow: 0, crouch: 0, cloak: 0 };
  const br = S(t * 2.2) * 0.5 + 0.5;
  switch (pose) {
    case 'walk': {
      const ph = t * 8.5;
      P.legs = [[S(ph) * 0.5, Math.max(0, -Co(ph)) * 0.8 + 0.1], [S(ph + Math.PI) * 0.5, Math.max(0, -Co(ph + Math.PI)) * 0.8 + 0.1]];
      P.arms = [[S(ph) * 0.45 + 0.05, 0.25 + Math.max(0, S(ph)) * 0.3], [S(ph + Math.PI) * 0.45 + 0.05, 0.3 + Math.max(0, S(ph + Math.PI)) * 0.3]];
      P.bob = -Math.abs(Co(ph)) * 2.6 + 1.3; P.lean = 0.06; P.cloak = 0.25 + S(ph * 2) * 0.05; P.wep = S(ph + Math.PI) * 0.2;
      break;
    }
    case 'attack': {
      const u = (t % 0.9) / 0.9;
      const k = u < 0.45 ? u / 0.45 : u < 0.6 ? 1 - (u - 0.45) / 0.15 * 2 : -1 + (u - 0.6) / 0.4;
      // k: 0 → 1 (wind up) → -1 (strike) → 0
      P.arms = [[-0.2 - k * 0.3, 0.4], [-1.8 * Math.max(0, k) + 1.4 * Math.max(0, -k) + 0.3, 0.3 + Math.max(0, k) * 0.6]];
      P.legs = [[-0.35, 0.15], [0.45, 0.25]];
      P.lean = -0.1 * k + 0.12; P.hipX = -k * 6 + 6; P.crouch = 4; P.wep = -k * 1.4;
      P.cloak = 0.2 + Math.abs(k) * 0.2;
      break;
    }
    case 'cast': {
      const w = S(t * 3);
      P.arms = [[1.1 + w * 0.08, -0.3], [1.5 + w * 0.1, 0.2]];
      P.legs = [[-0.2, 0.1], [0.25, 0.12]];
      P.lean = -0.04; P.head = -0.08; P.glow = 0.7 + 0.3 * S(t * 7); P.cloak = 0.3 + w * 0.08; P.bob = -br;
      break;
    }
    case 'hurt': {
      const j = S(t * 30) * 0.04;
      P.arms = [[-0.6, 0.6], [0.6 + j, 0.9]];
      P.legs = [[-0.3, 0.2], [0.2, 0.4]];
      P.lean = -0.28 + j; P.head = -0.25; P.hipX = -5; P.crouch = 3; P.cloak = 0.4;
      break;
    }
    case 'guard': {
      P.arms = [[0.7, 1.2], [0.9, 1.5]];
      P.legs = [[-0.4, 0.4], [0.45, 0.55]];
      P.lean = 0.1; P.crouch = 9 - br; P.wep = 0.9; P.cloak = 0.15;
      break;
    }
    case 'victory': {
      const b = Math.abs(S(t * 3));
      P.arms = [[-0.6, 1.6], [Math.PI - 0.4 + S(t * 3) * 0.08, 0.15]];
      P.legs = [[-0.12, 0.05], [0.16, 0.05]];
      P.bob = -b * 3; P.head = -0.12; P.wep = 2.6; P.cloak = 0.2 + b * 0.1;
      break;
    }
    default: { // idle
      P.arms = [[0.1 + br * 0.03, 0.2], [-0.08 - br * 0.03, 0.3]];
      P.legs = [[-0.07, 0.03], [0.1, 0.05]];
      P.bob = br * 1.2; P.cloak = 0.06 + br * 0.04;
    }
  }
  return P;
}

// ------------------------------------------------------------------ figure
function _drawFigure(ctx, who, x, y, scale = 1, o = {}) {
  if (who === 'firstringer') { // as a speaker on the stage: the enemy drawing, at the height of a very tall man
    const pose = o.pose === 'down' ? 'down' : (o.pose === 'attack' ? 'attack' : 'idle');
    _drawEnemy(ctx, 'firstringer', x, y, scale * 0.52, { pose, t: o.t || 0, facing: o.facing === 1 ? 1 : -1, fade: pose === 'down' ? 0.25 : undefined });
    return;
  }
  const L = LOOK[who] || LOOK.guard;
  const pose = o.pose || 'idle', t = o.t || 0, f = o.facing === -1 ? -1 : 1;
  ctx.save();
  ctx.translate(x, y);
  // ground shadow
  const H = L.height || 1;
  ctx.fillStyle = 'rgba(0,0,0,.28)'; ellipse(ctx, 0, 0, 26 * scale * H * (L.build || 1), 5 * scale); ctx.fill();
  ctx.scale(scale * f * H, scale * H);
  if (pose === 'down') {
    ctx.translate(62, -9);
    ctx.rotate(-Math.PI / 2 + 0.06);
    body(ctx, L, { lean: 0, bob: 0, head: 0.3, hipX: 0, legs: [[0.1, 0.2], [-0.05, 0.1]], arms: [[0.4, 0.3], [0.1, 0.5]], wep: 0, glow: 0, crouch: 0, cloak: 0.1 }, t, 'down');
  } else {
    const P = poseOf(pose, t, L);
    if (fin(o.lean)) { const ln = clamp(o.lean, -1, 1); P.lean += ln * 0.22; P.head += ln * 0.14; }
    body(ctx, L, P, t, pose);
  }
  ctx.restore();
}

function body(c, L, P, t, pose) {
  const bw = L.build || 1, tall = L.tall || 1;
  const legL = 36.5 * tall, shinL = 35.5 * tall;
  const hipY = P.sitH === 'sit' ? -18 + P.bob * 0.3 : P.sitH === 'kneel' ? -(shinL + 1) + P.bob * 0.3 : -(legL + shinL) + P.crouch + P.bob * 0.5;
  const hipX = P.hipX;
  const torsoH = 44 * tall;
  const lean = P.lean + (L.stoop ? 0.18 : 0) - (L.upright ? 0.03 : 0);
  const shX = hipX + S(lean) * torsoH, shY = hipY - Co(lean) * torsoH + P.bob * 0.3;
  const headR = 12.6;
  const hdX = shX + S(lean + P.head) * 18.5, hdY = shY - Co(lean + P.head) * 18.5;
  const sw = 18.5 * bw, hw = 12 * bw;
  const col = { skin: L.skin, pants: L.pants, boots: L.boots };
  const legW = 6.8 * Math.min(1.3, bw), armW = 5.6 * Math.min(1.35, bw);
  const hollow = L.hollow;

  // leg joints
  const legPts = P.legs.map(([th, kn], i) => {
    const hx = hipX + (i ? 3 : -3) * bw, hy = hipY;
    const [kx, ky] = at(hx, hy, th, legL);
    const [fx, fy] = at(kx, ky, th - kn, shinL);
    return { hx, hy, kx, ky, fx, fy, th, kn };
  });
  // arm joints (0 = back arm, 1 = front arm)
  const armPts = P.arms.map(([sa, el], i) => {
    const sx = shX + (i ? 3 : -5) * bw, sy = shY + 4;
    const [ex, ey] = at(sx, sy, sa, 25.5 * tall);
    const [wx, wy] = at(ex, ey, sa + el, 23.5 * tall);
    return { sx, sy, ex, ey, wx, wy, a: sa + el };
  });

  // cloak (behind everything)
  if (L.cloak) {
    const sway = P.cloak;
    c.fillStyle = L.cloak2;
    shape(c, [T(shX - 6, shY), T(shX + 8, shY + 2), T(hipX - 4 - sway * 30, -10 - P.crouch * 0.2), T(hipX - 26 - sway * 50, -6 + S(t * 3) * 2, 1), T(shX - 24, shY + 30)]);
    c.fill();
  }
  if (L.quiver) {
    c.save(); c.translate(shX - 4, shY + 8); c.rotate(-0.5 + lean);
    c.fillStyle = '#7a4e2e'; c.fillRect(-5, -10, 10, 34); c.fillStyle = '#f2ecdc';
    for (let i = 0; i < 4; i++) { c.fillRect(-4 + i * 2.6, -18, 1.5, 9); }
    c.fillStyle = '#d8a840'; c.fillRect(-5, 20, 10, 3); c.restore();
  }
  if (P.slung && L.weapon === 'bow') {
    c.save(); c.translate(shX - 6, shY + 26); c.rotate(0.45 + lean);
    c.strokeStyle = '#6a4424'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(-7, -38); c.quadraticCurveTo(7, 0, -7, 38); c.stroke();
    c.strokeStyle = 'rgba(240,235,220,.8)'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(-7, -38); c.lineTo(-7, 38); c.stroke();
    c.restore();
  }
  if (L.hairStyle === 'tail' || L.hairStyle === 'long') hairBack(c, L, hdX, hdY, headR, t, P);

  // back arm
  arm(c, L, armPts[0], armW, true, P, pose, t);
  if (L.weapon !== 'knives') hand(c, L, armPts[0], true, armW);
  // back leg
  leg(c, L, legPts[0], legW, true);
  // robe/coat skirt back panel
  if (L.coatLen > 0.15) skirt(c, L, hipX, hipY, legPts, P, true, t);
  // front leg
  leg(c, L, legPts[1], legW, false);
  // torso
  torsoDraw(c, L, hipX, hipY, shX, shY, sw, hw, lean, P);
  if (L.coatLen > 0.15) skirt(c, L, hipX, hipY, legPts, P, false, t);
  // head
  headDraw(c, L, hdX, hdY, headR, lean + P.head, t, pose);
  // front arm + weapon
  arm(c, L, armPts[1], armW, false, P, pose, t);
  if (!P.noWep && !(P.slung && L.weapon === 'bow')) weapon(c, L, armPts[1], armPts[0], P, pose, t);
  hand(c, L, armPts[1], false, armW);
  if (L.weapon === 'knives') hand(c, L, armPts[0], false, armW);
  if (P.glow > 0) {
    const pc = c.globalCompositeOperation; c.globalCompositeOperation = 'lighter';
    const w = armPts[1];
    glow(c, w.wx + 3, w.wy - 2, 26 * P.glow, L.rim || '#ffe0a0', 0.8);
    glow(c, w.wx + 3, w.wy - 2, 8, '#ffffff', 0.9, 1);
    c.globalCompositeOperation = pc;
  }
  if (hollow) {
    // dissolving flecks
    c.fillStyle = 'rgba(200,204,214,.55)';
    for (let i = 0; i < 10; i++) { const k = (t * 0.25 + i / 10) % 1; c.fillRect(shX - 20 - k * 30 + S(i * 2) * 10, shY + i * 9 - k * 30, 3 * (1 - k), 3 * (1 - k)); }
  }
}

function leg(c, L, p, w, back) {
  const pc = back ? shade(L.pants, -0.14) : L.pants;
  limb(c, p.hx, p.hy, p.kx, p.ky, w * 1.15, w * 0.92, pc);
  limb(c, p.kx, p.ky, p.fx, p.fy, w * 0.92, w * 0.75, pc);
  // boot
  const bc = back ? shade(L.boots, -0.25) : L.boots;
  const [bx, by] = at(p.kx, p.ky, p.th - p.kn, 36 * 0.55);
  limb(c, bx, by, p.fx, p.fy - 2, w * 0.95, w * 0.85, bc);
  c.fillStyle = bc;
  const a = p.th - p.kn;
  c.save(); c.translate(p.fx, p.fy); c.rotate(-a * 0.6);
  shape(c, [T(-5, -6), T(9, -4), T(12, 0, 1), T(-6, 0, 1)]); c.fill();
  c.restore();
}
function arm(c, L, p, w, back, P, pose, t) {
  const sleeve = L.bareArms ? L.skin : (L.robe || L.vest === undefined ? L.coat : L.shirt);
  let sc = L.vest ? L.shirt : L.armor ? L.coat : (L.robe ? L.coat : L.shirt);
  if (L.coatLen > 0.5 && !L.robe && !L.apron) sc = L.coat;
  if (L.bareArms) sc = L.skin;
  const col = back ? shade(sc, -0.25) : sc;
  limb(c, p.sx, p.sy, p.ex, p.ey, w * 1.2, w, col);
  limb(c, p.ex, p.ey, p.wx, p.wy, w, w * 0.85, col);
  if (L.armor) { c.fillStyle = back ? shade(L.coat, -0.2) : L.coat; ellipse(c, p.sx, p.sy + 2, w * 1.75, w * 1.5); c.fill(); c.strokeStyle = rgba(L.rim, back ? 0.2 : 0.6); c.lineWidth = 1.2; c.beginPath(); ellS(c, p.sx, p.sy + 2, w * 1.75, w * 1.5, 0, -2.6, -0.4); c.stroke(); }
  if (L.bareArms && !back) { c.fillStyle = rgba('#e89a8a', 0.7); const [cx, cy] = at(p.ex, p.ey, p.a, 9); ellipse(c, cx, cy, 3, 5, -p.a); c.fill(); }
}
// a mitten hand at the end of the forearm (drawn after anything it grips)
function hand(c, L, p, back, w) {
  const a = p.a, k = Math.min(1.2, (L.build || 1));
  const cx = p.wx + S(a) * 2.6, cy = p.wy + Co(a) * 2.6;
  const cuff = L.bareArms ? null : (L.vest ? L.shirt : shade(L.coat, -0.18));
  if (cuff) limb(c, p.wx - S(a) * 1.2, p.wy - Co(a) * 1.2, p.wx + S(a) * 0.4, p.wy + Co(a) * 0.4, w * 0.82, w * 0.82, back ? shade(cuff, -0.2) : cuff);
  if (L.trim && !back) { c.strokeStyle = L.trim; c.lineWidth = 1.2; c.beginPath(); c.moveTo(p.wx - Co(a) * w * 0.8, p.wy + S(a) * w * 0.8); c.lineTo(p.wx + Co(a) * w * 0.8, p.wy - S(a) * w * 0.8); c.stroke(); }
  const sk = back ? shade(L.skin, -0.22) : L.skin;
  c.fillStyle = sk; ellipse(c, cx, cy, 3.3 * k, 4.3 * k, -a); c.fill();
  c.fillStyle = back ? shade(L.skin, -0.35) : L.sk2; ellipse(c, cx - Co(a) * 1.8, cy + S(a) * 1.8, 1.4 * k, 2.4 * k, -a); c.fill();
}
function torsoDraw(c, L, hipX, hipY, shX, shY, sw, hw, lean, P) {
  const bw = L.build || 1;
  // neck
  limb(c, shX, shY + 2, shX + S(lean) * 8, shY - 8, 3.6 * bw, 3.4 * bw, L.sk2);
  const belly = L.belly ? 8 : 0;
  const pts = [T(shX - sw, shY + 2), T(shX + sw, shY + 2), T(hipX + hw + belly, hipY - 14), T(hipX + hw, hipY + 3, 1), T(hipX - hw, hipY + 3, 1), T(hipX - hw - 1, hipY - 14)];
  c.fillStyle = L.vest ? L.shirt : L.coat;
  shape(c, pts); c.fill();
  c.save(); shape(c, pts); c.clip();
  // shading on back side, rim on front
  c.fillStyle = rgba(L.coat2 || shade(L.coat, -0.3), 0.9);
  c.fillRect(shX - sw - 20, shY - 10, sw * 0.8, 80);
  if (L.vest) { c.fillStyle = L.coat; c.fillRect(shX - sw - 4, shY, sw * 1.25, 70); c.fillStyle = L.coat2; c.fillRect(shX + sw * 0.6, shY + 8, sw, 70); }
  if (L.armor) {
    c.strokeStyle = rgba('#20283a', 0.45); c.lineWidth = 1.5;
    for (let k = 1; k < 4; k++) { c.beginPath(); c.moveTo(shX - sw, shY + k * 10); c.quadraticCurveTo(shX + 2, shY + k * 10 + 4, shX + sw + 2, shY + k * 10 - 1); c.stroke(); }
    c.fillStyle = rgba('#ffffff', 0.18); c.fillRect(shX + 2, shY + 2, 4, 40);
  }
  if (L.apron) { c.fillStyle = L.apronCol || L.coat; c.fillRect(shX - 6, shY + 12, sw + 10, 80); }
  if (L.tabard) { c.fillStyle = L.tabard; c.fillRect(shX - 7, shY + 6, 13, 80); c.fillStyle = L.accent; circle(c, shX - 0.5, shY + 22, 3); c.fill(); }
  if (L.stole) { c.fillStyle = L.stole; c.fillRect(shX + 3, shY, 5, 70); c.fillRect(shX - 9, shY, 5, 70); }
  if (L.trim) { c.fillStyle = L.trim; c.fillRect(shX + sw * 0.3, shY, 2.2, 60); }
  if (L.scarf) { c.fillStyle = L.scarf; c.fillRect(shX - sw, shY - 2, sw * 2, 7); }
  if (!L.robe && !L.vest && !L.armor && !L.apron) { c.fillStyle = L.shirt; c.beginPath(); c.moveTo(shX - 2, shY); c.lineTo(shX + 7, shY); c.lineTo(shX + 3, shY + 16); c.fill(); }
  c.strokeStyle = rgba(L.rim, 0.55); c.lineWidth = 2; c.beginPath(); c.moveTo(shX + sw, shY + 3); c.lineTo(hipX + hw + belly, hipY - 14); c.stroke();
  c.restore();
  // belt / sash
  c.fillStyle = L.sash || L.belt; c.fillRect(hipX - hw - 1, hipY - 8, hw * 2 + 2 + belly * 0.6, L.sash ? 7 : 4);
  if (L.sash) { c.fillStyle = shade(L.sash, -0.15); const sw2 = S(P.cloak * 6) * 3; shape(c, [T(hipX - hw, hipY - 6), T(hipX - hw - 6 - sw2, hipY + 16, 1), T(hipX - hw - 1 - sw2, hipY + 18, 1), T(hipX - hw + 4, hipY - 2)]); c.fill(); }
  if (L.sheath) { c.fillStyle = '#3a2620'; c.save(); c.translate(hipX + hw - 2, hipY - 4); c.rotate(-0.25); c.fillRect(-2.5, 0, 5, 16); c.fillStyle = '#c8a050'; c.fillRect(-3, -3, 6, 3); c.fillStyle = '#5a4030'; c.fillRect(-1.4, -9, 2.8, 6); c.restore(); }
  if (L.weapon === 'bellhammer') { c.save(); c.translate(hipX - 1, hipY - 6); c.rotate(0.12); bellHammer(c, 0, 16, 0.75); c.restore(); }
}
function skirt(c, L, hipX, hipY, legPts, P, back, t) {
  const len = Math.min(L.coatLen * 70, P.sitH === 'sit' ? 16 : P.sitH === 'kneel' ? 34 : 999), f = legPts[1], b = legPts[0];
  const fl = S(t * 2.4) * 2 + P.cloak * 10;
  const col = back ? shade(L.coat2 || L.coat, -0.15) : (L.apron && L.apronCol ? L.apronCol : L.coat);
  c.fillStyle = col;
  if (back) {
    shape(c, [T(hipX - 10, hipY - 8, 1), T(hipX + 8, hipY - 8, 1), T(hipX - 6 + S(b.th) * len * 0.3, hipY + len), T(hipX - 18 - fl, hipY + len - 2, 1)]);
  } else {
    const fx = hipX + 9 + S(f.th) * len * 0.75;
    const pts = [T(hipX - 11, hipY - 8, 1), T(hipX + 11 + (L.belly ? 6 : 0), hipY - 8, 1), T(fx + 4, hipY + len, 1), T(hipX - 10 - fl * 0.6, hipY + len + 1, 1)];
    if (L.tattered) { pts.splice(3, 0, T(fx - 6, hipY + len - 10, 1), T(fx - 14, hipY + len + 2, 1), T(fx - 20, hipY + len - 8, 1)); }
    shape(c, pts);
  }
  c.fill();
  if (!back && L.trim) { c.strokeStyle = L.trim; c.lineWidth = 2; c.beginPath(); c.moveTo(hipX + 11, hipY - 6); c.lineTo(hipX + 13 + S(f.th) * len * 0.75, hipY + len); c.stroke(); }
  if (!back && L.grime) { c.fillStyle = 'rgba(90,80,70,.45)'; for (let k = 0; k < 7; k++) { ellipse(c, hipX - 8 + k * 4 + S(k * 2) * 3, hipY + len - 3 - (k % 3) * 5, 5 + (k % 2) * 3, 3); c.fill(); } }
  if (!back && !L.robe && !L.apron) { c.fillStyle = L.coat2; c.fillRect(hipX - 11, hipY - 8, 5, len * 0.9); }
}
function hairBack(c, L, x, y, r, t, P) {
  c.fillStyle = L.hair2;
  if (L.hairStyle === 'tail') {
    const sw = S(t * 2.5) * 2 + P.cloak * 6;
    shape(c, [T(x - r * 0.6, y - 2), T(x - r * 1.3 - sw * 0.5, y + 12), T(x - r * 1.6 - sw, y + 30, 1), T(x - r * 0.8 - sw * 0.5, y + 14), T(x - r * 0.1, y + 4)]); c.fill();
  } else {
    shape(c, [T(x - r * 1.1, y - 4), T(x - r * 1.25 - P.cloak * 4, y + 14, 1), T(x - r * 0.2, y + 12), T(x + r * 0.5, y + 10, 1), T(x + r * 0.9, y - 6)]); c.fill();
  }
}
function headDraw(c, L, x, y, r, tilt, t, pose) {
  c.save(); c.translate(x, y); c.rotate(tilt * 0.6);
  const fwd = 1.5;
  // face/skull
  c.fillStyle = L.skin;
  shape(c, [T(-r * 0.95, -r * 0.2), T(-r * 0.7, -r * 0.95), T(r * 0.3, -r * 1.05), T(r * 0.95, -r * 0.4), T(r * 1.0 + fwd * 0.5, r * 0.1), T(r * 0.9, r * 0.6), T(r * 0.62, r * 1.0, 1), T(r * 0.3, r * 1.1, 1), T(-r * 0.15, r * 0.95), T(-r * 0.75, r * 0.5)]); c.fill();
  if (L.stubble || L.beard) { c.fillStyle = rgba(L.hair2, 0.28); shape(c, [T(-r * 0.2, r * 0.25), T(r * 0.3, r * 0.6), T(r * 1.0, r * 0.45), T(r * 0.85, r * 0.68), T(r * 0.4, r * 1.06), T(-r * 0.15, r * 0.92)]); c.fill(); }
  c.fillStyle = rgba(L.sk2, 0.5); c.beginPath(); c.moveTo(-r * 0.6, r * 0.5); c.quadraticCurveTo(r * 0.1, r * 1.1, r * 0.4, r * 1.06); c.lineTo(r * 0.3, r * 1.12); c.quadraticCurveTo(-r * 0.2, r * 1.05, -r * 0.65, r * 0.55); c.fill();
  // far-side / back-of-head shade
  c.fillStyle = rgba(L.sk2, 0.7); ellipse(c, -r * 0.62, r * 0.1, r * 0.32, r * 0.62); c.fill();
  // ear
  c.fillStyle = L.sk2; ellipse(c, -r * 0.48, r * 0.12, r * 0.18, r * 0.28); c.fill();
  // beard
  if (L.beard) {
    c.fillStyle = L.beard === 3 ? L.hair2 : L.hair;
    if (L.beard === 3) { shape(c, [T(r * 0.4, r * 0.38), T(r * 1.08, r * 0.36), T(r * 0.95, r * 0.55, 1), T(r * 0.5, r * 0.5)]); c.fill(); }
    else if (L.beard === 5) { shape(c, [T(r * 0.55, r * 0.6), T(r * 0.9, r * 0.62), T(r * 0.7, r * 1.2, 1)]); c.fill(); }
    else { const ln = L.beard === 4 ? 1.1 : L.beard === 2 ? 0.55 : 0.2; shape(c, [T(-r * 0.15, r * 0.05), T(r * 0.2, r * 0.6), T(r * 0.6, r * 0.45), T(r * 1.0, r * 0.55), T(r * 0.85, r * (0.95 + ln)), T(r * 0.3, r * (1.05 + ln * 0.8), 1), T(-r * 0.3, r * 0.7)]); c.fill(); }
  }
  // 3/4 face: two eyes, brows, nose, mouth
  const blink = ((t + hashStr(L.hair + L.skin) % 50 / 13) % 3.7) < 0.12 || pose === 'down';
  const eY = -r * 0.02, e1 = r * 0.12, e2 = r * 0.68;
  if (blink || pose === 'hurt') {
    c.strokeStyle = L.eye; c.lineWidth = 1.3; c.lineCap = 'round';
    for (const ex of [e1, e2]) { c.beginPath(); c.moveTo(ex - 2.2, eY + (pose === 'hurt' ? -0.8 : 0)); c.quadraticCurveTo(ex, eY + 1.5, ex + 2.2, eY + (pose === 'hurt' ? -0.8 : 0)); c.stroke(); }
  } else {
    for (const [ex, k] of [[e1, 1], [e2, 0.85]]) {
      c.fillStyle = '#f4eee8'; ellipse(c, ex, eY, 2.4 * k, 2.1); c.fill();
      c.fillStyle = L.hollow && ex === e1 ? '#9a9ca4' : L.eye; ellipse(c, ex + 0.6, eY + 0.2, 1.6 * k, 2.0); c.fill();
      c.fillStyle = '#ffffff'; c.fillRect(ex, eY - 1.2, 0.9, 0.9);
      c.strokeStyle = '#1a1010'; c.lineWidth = 1; c.beginPath(); c.moveTo(ex - 2.6 * k, eY - 1.2); c.quadraticCurveTo(ex, eY - 2.9, ex + 2.6 * k, eY - 1.6); c.stroke();
    }
    if (L.hollow) glow(c, e2, eY, 7, '#8ac0ff', 0.7);
  }
  c.fillStyle = L.beard === 4 || L.hairStyle === 'bald' ? L.hair2 : L.hair2;
  const bh = pose === 'hurt' ? -1 : pose === 'attack' ? 1 : 0;
  c.save(); c.translate(e1, -r * 0.3); c.rotate(-0.08 - bh * 0.15); c.fillRect(-2.8, -0.9, 5.4, 1.8); c.restore();
  c.save(); c.translate(e2, -r * 0.3); c.rotate(0.08 + bh * 0.15); c.fillRect(-2.4, -0.9, 4.6, 1.8); c.restore();
  c.fillStyle = rgba(L.sk2, 0.9); c.beginPath(); c.moveTo(r * 0.45, r * 0.05); c.lineTo(r * 0.55, r * 0.32); c.lineTo(r * 0.36, r * 0.34); c.fill();
  c.strokeStyle = rgba(mix(L.sk2, '#3a1a1a', 0.4), 0.9); c.lineWidth = 1.1;
  c.beginPath();
  if (pose === 'victory' || pose === 'cast') { c.moveTo(r * 0.22, r * 0.55); c.quadraticCurveTo(r * 0.42, r * 0.7, r * 0.6, r * 0.52); }
  else if (pose === 'hurt' || pose === 'attack') { c.fillStyle = '#4a1c20'; ellipse(c, r * 0.42, r * 0.6, 2.4, pose === 'hurt' ? 1.8 : 1.3); c.fill(); }
  else { c.moveTo(r * 0.26, r * 0.58); c.lineTo(r * 0.56, r * 0.56); }
  c.stroke();
  if (L.glasses) {
    // small round spectacles over both eyes: dark rim, gold inner line, a bridge, an arm back to the ear, a glint
    const gy = -r * 0.02;
    for (const [ex, k] of [[r * 0.12, 1], [r * 0.68, 0.85]]) {
      c.strokeStyle = '#2a2018'; c.lineWidth = 1.6; c.beginPath(); ellS(c, ex, gy, 3.4 * k, 3.2, 0, 0, TAU); c.stroke();
      c.strokeStyle = '#d4a850'; c.lineWidth = 0.8; c.beginPath(); ellS(c, ex, gy, 3.4 * k, 3.2, 0, 0, TAU); c.stroke();
      c.fillStyle = 'rgba(255,255,255,.75)'; c.fillRect(ex - 1.6 * k, gy - 2, 1.1, 1.1);
    }
    c.strokeStyle = '#d4a850'; c.lineWidth = 0.9; c.beginPath(); c.moveTo(r * 0.12 + 3.4, gy - 0.6); c.lineTo(r * 0.68 - 2.9, gy - 0.6); c.moveTo(r * 0.12 - 3.4, gy - 0.4); c.lineTo(-r * 0.42, gy + 0.6); c.stroke();
  }
  if (L.earring) { c.strokeStyle = '#f0c050'; c.lineWidth = 1.2; circle(c, -r * 0.12, r * 0.5, 1.8); c.stroke(); }
  // hair
  hairFront(c, L, r, t);
  // rim light on the face edge
  c.strokeStyle = rgba(L.rim, 0.6); c.lineWidth = 1.2; c.beginPath(); arcS(c, 0, 0, r * 1.02, -0.6, 0.6); c.stroke();
  c.restore();
}
function hairFront(c, L, r, t) {
  const H = L.hair, H2 = L.hair2;
  c.fillStyle = H;
  switch (L.hairStyle) {
    case 'tousled':
      shape(c, [T(-r * 1.05, r * 0.3, 1), T(-r * 1.15, -r * 0.5), T(-r * 0.5, -r * 1.25), T(r * 0.1, -r * 1.5, 1), T(r * 0.3, -r * 1.2), T(r * 0.9, -r * 1.1), T(r * 1.25, -r * 0.4, 1), T(r * 0.75, -r * 0.55), T(r * 0.55, -r * 0.2, 1), T(r * 0.3, -r * 0.6), T(-r * 0.1, -r * 0.5), T(-r * 0.3, r * 0.1, 1), T(-r * 0.55, -r * 0.3)]); c.fill();
      break;
    case 'crop':
      shape(c, [T(-r * 1.0, r * 0.2, 1), T(-r * 1.05, -r * 0.55), T(-r * 0.4, -r * 1.12), T(r * 0.5, -r * 1.08), T(r * 1.0, -r * 0.55, 1), T(r * 0.5, -r * 0.65), T(-r * 0.1, -r * 0.55), T(-r * 0.5, -r * 0.1)]); c.fill();
      break;
    case 'curls':
      for (const [a, b, s] of [[-0.9, 0.1, 0.42], [-1.0, -0.4, 0.45], [-0.7, -0.85, 0.48], [-0.15, -1.1, 0.48], [0.4, -1.05, 0.45], [0.85, -0.7, 0.4], [0.2, -0.65, 0.38], [-0.4, -0.45, 0.4], [-0.75, 0.45, 0.32]]) {
        c.fillStyle = H; circle(c, a * r, b * r, s * r); c.fill();
        c.strokeStyle = rgba('#7a5a5a', 0.7); c.lineWidth = 0.9; c.beginPath(); arcS(c, a * r, b * r, s * r * 0.6, 3.4, 4.8); c.stroke();
      }
      break;
    case 'tail':
      shape(c, [T(-r * 1.0, r * 0.3, 1), T(-r * 1.08, -r * 0.5), T(-r * 0.4, -r * 1.14), T(r * 0.5, -r * 1.06), T(r * 1.02, -r * 0.5), T(r * 0.9, r * 0.2, 1), T(r * 0.7, -r * 0.45), T(r * 0.1, -r * 0.62), T(-r * 0.5, -r * 0.2)]); c.fill();
      c.fillStyle = L.accent; c.fillRect(-r * 1.15, -r * 0.05, 3, 4);
      break;
    case 'long':
      shape(c, [T(-r * 1.1, r * 1.0, 1), T(-r * 1.2, -r * 0.4), T(-r * 0.5, -r * 1.2), T(r * 0.5, -r * 1.15), T(r * 1.12, -r * 0.45), T(r * 1.05, r * 0.4, 1), T(r * 0.8, -r * 0.2), T(r * 0.2, -r * 0.65), T(-r * 0.4, -r * 0.2), T(-r * 0.5, r * 0.9)]); c.fill();
      c.strokeStyle = rgba('#fff4cc', 0.8); c.lineWidth = 1.2; c.beginPath(); arcS(c, 0, -r * 0.1, r * 0.9, 3.6, 4.6); c.stroke();
      break;
    case 'quiff':
      c.fillStyle = H2; shape(c, [T(-r * 0.98, r * 0.15, 1), T(-r * 1.0, -r * 0.45), T(-r * 0.6, -r * 0.55), T(-r * 0.55, 0)]); c.fill();
      c.fillStyle = H; shape(c, [T(-r * 0.95, -r * 0.4, 1), T(-r * 0.85, -r * 1.05), T(-r * 0.1, -r * 1.42), T(r * 0.7, -r * 1.28), T(r * 1.12, -r * 0.7, 1), T(r * 0.5, -r * 0.62), T(-r * 0.2, -r * 0.6)]); c.fill();
      c.strokeStyle = rgba('#fff4cc', 0.8); c.lineWidth = 1.1; c.beginPath(); c.moveTo(-r * 0.6, -r * 0.8); c.quadraticCurveTo(0, -r * 1.3, r * 0.7, -r * 1.05); c.stroke();
      break;
    case 'plait':
      shape(c, [T(-r * 1.0, r * 0.3, 1), T(-r * 1.06, -r * 0.5), T(-r * 0.5, -r * 1.08), T(r * 0.4, -r * 1.06), T(r * 0.95, -r * 0.55, 1), T(r * 0.4, -r * 0.62), T(-r * 0.2, -r * 0.5), T(-r * 0.55, 0)]); c.fill();
      c.fillStyle = L.hair2; for (let k = 0; k < 3; k++) { circle(c, -r * 0.95 + (k % 2) * 2, -r * 0.15 + k * 3.2, r * 0.26); c.fill(); }
      c.strokeStyle = '#5a5a60'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(-r * 1.3, -r * 0.3); c.lineTo(-r * 0.6, r * 0.25); c.stroke();
      break;
    case 'swept':
      shape(c, [T(-r * 1.0, r * 0.3, 1), T(-r * 1.08, -r * 0.5), T(-r * 0.5, -r * 1.05), T(r * 0.2, -r * 1.0), T(r * 0.1, -r * 0.8), T(-r * 0.4, -r * 0.55), T(-r * 0.6, 0)]); c.fill();
      break;
    case 'bald':
      shape(c, [T(-r * 1.0, r * 0.3, 1), T(-r * 1.02, -r * 0.3), T(-r * 0.7, -r * 0.4), T(-r * 0.5, r * 0.1)]); c.fill();
      c.fillStyle = 'rgba(255,255,255,.3)'; ellipse(c, r * 0.1, -r * 0.7, r * 0.35, r * 0.15, -0.3); c.fill();
      break;
    case 'shaved':
      c.fillStyle = rgba(H, 0.35); shape(c, [T(-r * 1.0, r * 0.1, 1), T(-r * 0.9, -r * 0.7), T(0, -r * 1.05), T(r * 0.7, -r * 0.8), T(r * 0.6, -r * 0.6), T(-r * 0.5, -r * 0.2)]); c.fill();
      if (L.hood) { c.fillStyle = L.hood; shape(c, [T(-r * 1.2, r * 0.2), T(-r * 1.4, r * 1.2), T(r * 0.2, r * 1.4), T(-r * 0.2, r * 0.9)]); c.fill(); }
      break;
    case 'cap':
      c.fillStyle = H; shape(c, [T(-r * 1.0, r * 0.3, 1), T(-r * 1.05, -r * 0.4), T(-r * 0.6, -r * 0.3)]); c.fill();
      c.fillStyle = L.cap; shape(c, [T(-r * 1.15, -r * 0.3, 1), T(-r * 0.9, -r * 1.0), T(r * 0.2, -r * 1.2), T(r * 1.0, -r * 0.7), T(r * 1.5, -r * 0.35, 1), T(-r * 0.2, -r * 0.4)]); c.fill();
      break;
    case 'helm':
      c.fillStyle = '#8a94a6'; shape(c, [T(-r * 1.15, r * 0.3, 1), T(-r * 1.15, -r * 0.6), T(-r * 0.4, -r * 1.25), T(r * 0.6, -r * 1.15), T(r * 1.15, -r * 0.4, 1), T(r * 1.1, -r * 0.3, 1), T(-r * 0.6, -r * 0.2), T(-r * 0.8, r * 0.3, 1)]); c.fill();
      c.fillStyle = '#c8a050'; circle(c, 0, -r * 1.35, 2.5); c.fill();
      c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 1.5; c.beginPath(); arcS(c, 0, -r * 0.2, r * 0.95, 3.6, 4.6); c.stroke();
      break;
    case 'scap':
      c.fillStyle = H; shape(c, [T(-r * 1.0, r * 0.3, 1), T(-r * 1.05, -r * 0.3), T(-r * 0.6, -r * 0.3)]); c.fill();
      c.fillStyle = '#5a2a3a'; shape(c, [T(-r * 1.1, -r * 0.35, 1), T(-r * 0.9, -r * 1.1), T(r * 0.4, -r * 1.3), T(r * 1.05, -r * 0.5, 1)]); c.fill();
      break;
  }
  if (L.hairStyle !== 'helm' && L.hairStyle !== 'cap' && L.hairStyle !== 'scap' && L.hairStyle !== 'shaved' && L.hairStyle !== 'bald') {
    c.strokeStyle = rgba(mix(H, '#ffffff', 0.45), 0.6); c.lineWidth = 1.3; c.beginPath(); arcS(c, -r * 0.05, -r * 0.1, r * 0.95, 3.7, 4.5); c.stroke();
  }
}
function weapon(c, L, p, pb, P, pose, t) {
  const w = L.weapon; if (!w) return;
  const a = p.a;
  c.save(); c.translate(p.wx, p.wy);
  switch (w) {
    case 'bellhammer': {
      // short hammer with a bell-bronze head; in cast pose he holds a small glowing hand-bell
      if (pose === 'cast' || pose === 'victory') {
        c.rotate(Math.PI - a * 0.2);
        c.fillStyle = '#e0a050'; c.beginPath(); c.moveTo(-2, 0); c.lineTo(2, 0); c.lineTo(2, 4); c.quadraticCurveTo(8, 6, 9, 16); c.lineTo(-9, 16); c.quadraticCurveTo(-8, 6, -2, 4); c.fill();
        c.fillStyle = '#ffd29a'; c.fillRect(-5, 8, 2, 6);
        c.fillStyle = '#7a4a2a'; c.fillRect(-1.5, -8, 3, 9);
      } else {
        c.rotate(-a - 0.1 + P.wep * 0.3);
        bellHammer(c, -6, 22);
      }
      break;
    }
    case 'ledgerheld': {
      // the ledger held shut, flat against his chest
      c.rotate(-0.1);
      c.fillStyle = '#5a3a24'; c.fillRect(-12, -8, 20, 26);
      c.fillStyle = '#f0e2c4'; c.fillRect(6, -6, 2.5, 22);
      c.fillStyle = '#3e2818'; c.fillRect(-12, -8, 3.5, 26);
      c.fillStyle = '#c4362c'; c.fillRect(-4, -8, 2.2, 30);
      break;
    }
    case 'warhammer': {
      if (P.rest) {
        // hands resting on the pommel, head grounded in front of him
        c.restore(); c.save(); c.translate((p.wx + pb.wx) / 2, (p.wy + pb.wy) / 2);
        const hl = -(p.wy + pb.wy) / 2;
        warhammer(c, -10, hl - 8, 1);
        break;
      }
      let ang = -a + 0.25;
      if (pose === 'idle' || pose === 'walk') ang = -2.6 + P.wep * 0.15;
      if (pose === 'guard') ang = -1.9;
      c.rotate(ang);
      warhammer(c, -22, 50, -1);
      break;
    }
    case 'knives': {
      for (const [q, k] of [[p, 1], [pb, 0]]) {
        c.restore(); c.save(); c.translate(q.wx, q.wy);
        const ang = pose === 'attack' ? -q.a + (k ? 1.3 : 0.6) : -q.a + (k ? 2.6 : 2.8);
        c.rotate(ang);
        c.fillStyle = '#3a2620'; c.fillRect(-1.6, -2, 3.2, 8);
        c.fillStyle = '#c8a050'; c.fillRect(-3.5, 5, 7, 2);
        c.fillStyle = '#dfe6ee'; c.beginPath(); c.moveTo(-2, 7); c.lineTo(2, 7); c.lineTo(0.5, 24); c.lineTo(-2, 20); c.fill();
        c.fillStyle = 'rgba(255,255,255,.8)'; c.fillRect(-0.5, 8, 1, 12);
      }
      if (pose === 'attack' && ((t % 0.9) / 0.9) > 0.45 && ((t % 0.9) / 0.9) < 0.7) {
        c.restore(); c.save(); c.translate(p.wx, p.wy);
        c.strokeStyle = 'rgba(255,240,220,.6)'; c.lineWidth = 2; c.beginPath(); arcS(c, -10, 0, 30, -1.2, 0.9); c.stroke();
      }
      break;
    }
    case 'book': {
      c.rotate(pose === 'cast' ? -0.4 : -a * 0.3);
      const open = pose === 'cast' || pose === 'attack' ? 1 : 0;
      if (open) {
        c.fillStyle = '#3a2a5a'; c.fillRect(-16, -7, 32, 14);
        c.fillStyle = '#f2ead6'; c.beginPath(); c.moveTo(-15, -6); c.quadraticCurveTo(-7, -10, 0, -6); c.quadraticCurveTo(7, -10, 15, -6); c.lineTo(15, 5); c.quadraticCurveTo(7, 2, 0, 5); c.quadraticCurveTo(-7, 2, -15, 5); c.fill();
        c.strokeStyle = 'rgba(60,40,80,.4)'; c.lineWidth = 0.8; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(-12, -3 + i * 3); c.lineTo(-3, -3 + i * 3); c.moveTo(3, -3 + i * 3); c.lineTo(12, -3 + i * 3); c.stroke(); }
      } else {
        // a closed, much-used book: leather boards, rounded spine, page block, brass corners and clasp
        c.fillStyle = '#efe6cf'; c.fillRect(-3, -1, 12, 15);
        c.strokeStyle = 'rgba(120,100,70,.5)'; c.lineWidth = 0.5; for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(8.6, 1 + k * 4); c.lineTo(8.6, 3 + k * 4); c.stroke(); }
        c.fillStyle = '#3e2e6a'; c.fillRect(-4, -2, 11.5, 17);
        c.fillStyle = '#2a1e4a'; c.beginPath(); c.moveTo(-4, -2); c.quadraticCurveTo(-6.5, 6.5, -4, 15); c.lineTo(-2, 15); c.lineTo(-2, -2); c.fill();
        c.fillStyle = '#5a4a8a'; c.fillRect(-2, -2, 9.5, 1.4);
        c.fillStyle = '#d4a850'; c.fillRect(5.5, -2, 2, 2); c.fillRect(5.5, 13, 2, 2); c.fillRect(6.5, 5, 3.5, 3);
        c.strokeStyle = '#d4a850'; c.lineWidth = 0.7; c.strokeRect(0, 2, 4.5, 7);
      }
      break;
    }
    case 'bow': {
      const draw = pose === 'attack' ? 1 : 0;
      const ang = pose === 'attack' || pose === 'cast' ? 0 : -a * 0.5 + 0.2;
      c.rotate(ang);
      c.strokeStyle = '#6a4424'; c.lineWidth = 3; c.lineCap = 'round';
      c.beginPath(); c.moveTo(-7, -36); c.quadraticCurveTo(7, 0, -7, 36); c.stroke();
      c.strokeStyle = '#d8a840'; c.lineWidth = 2; c.beginPath(); c.moveTo(-6, -34); c.lineTo(-4, -30); c.moveTo(-6, 34); c.lineTo(-4, 30); c.stroke();
      // string runs to the drawing hand when nocked
      const sx = draw ? (pb.wx - p.wx) : 0, sy = draw ? (pb.wy - p.wy) : 0;
      c.strokeStyle = 'rgba(240,235,220,.9)'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(-7, -36); c.lineTo(sx, sy); c.lineTo(-7, 36); c.stroke();
      if (draw) { c.strokeStyle = '#e8dcc0'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(sx, sy); c.lineTo(30, 0); c.stroke(); c.fillStyle = '#c8d0d8'; c.beginPath(); c.moveTo(30, -2.5); c.lineTo(36, 0); c.lineTo(30, 2.5); c.fill(); }
      break;
    }
    case 'bellstaff': case 'staff': {
      c.rotate(-a * 0.2 + 0.05);
      c.fillStyle = w === 'staff' ? '#6a4a30' : '#e8dcc0'; c.fillRect(-1.8, -60, 3.6, 76);
      if (w === 'bellstaff') { c.fillStyle = '#d8a840'; c.beginPath(); c.moveTo(-2, -60); c.quadraticCurveTo(-8, -58, -8, -48); c.lineTo(8, -48); c.quadraticCurveTo(8, -58, 2, -60); c.fill(); c.fillRect(-10, -70, 20, 3); }
      break;
    }
    case 'spear': {
      c.rotate(pose === 'idle' || pose === 'walk' ? Math.PI - 0.05 : -a + 0.4);
      c.fillStyle = '#5a4030'; c.fillRect(-1.5, -30, 3, 100);
      c.fillStyle = '#c8d0dc'; c.beginPath(); c.moveTo(-3, 70); c.lineTo(3, 70); c.lineTo(0, 86); c.fill();
      break;
    }
    case 'pole': {
      c.rotate(Math.PI - 0.15);
      c.fillStyle = '#6a5030'; c.fillRect(-1.6, -40, 3.2, 120);
      break;
    }
  }
  c.restore();
}

// Orrin's founder's hammer: a short ash handle and a bronze head cast in the shape of a little bell
function bellHammer(c, y0, yh, s = 1) {
  c.save(); c.scale(s, s);
  c.fillStyle = '#6a4a2e'; c.fillRect(-1.7, y0, 3.4, yh - y0); c.fillStyle = '#8a6440'; c.fillRect(-1.7, y0, 1, yh - y0);
  c.fillStyle = '#3a2418'; c.fillRect(-2.1, y0, 4.2, 9);
  c.save(); c.translate(0, yh);
  c.fillStyle = '#b0742e'; c.beginPath(); c.moveTo(-3, -2); c.lineTo(3, -2); c.lineTo(4, 2); c.lineTo(-4, 2); c.fill();
  c.fillStyle = '#d08a44'; c.beginPath(); c.moveTo(-9, -4); c.quadraticCurveTo(-10, 0, -9, 5); c.lineTo(9, 7); c.quadraticCurveTo(10, 0, 9, -6); c.closePath(); c.fill();
  c.fillStyle = '#9a5e28'; c.beginPath(); c.moveTo(-9, 2); c.lineTo(9, 3.6); c.lineTo(9, 7); c.lineTo(-9, 5); c.fill();
  c.fillStyle = '#f6c27a'; c.fillRect(-8.5, -3.6, 17, 1.4);
  c.fillStyle = '#ffe2a8'; c.fillRect(8, -5, 1.6, 11);
  c.restore(); c.restore();
}
// Hal's war-hammer, drawn along +y from the pommel (y0) to the head (yh). faceDir: which side the striking
// face is on (+1 = +x). A wrapped grip, an ash haft with grain, bronze collar bands, a flared striking face
// and a tapered peen, with bevel highlights and a few scuffs of wear.
export function warhammer(c, y0, yh, faceDir = 1) {
  const f = faceDir;
  // haft
  c.fillStyle = '#6a4a2e'; c.fillRect(-2.4, y0, 4.8, yh - y0);
  c.fillStyle = '#8a6440'; c.fillRect(-2.4, y0, 1.4, yh - y0);
  c.strokeStyle = 'rgba(40,24,14,.55)'; c.lineWidth = 0.6; c.beginPath(); c.moveTo(0.6, y0 + 4); c.lineTo(0.9, yh - 6); c.stroke();
  // pommel cap and leather grip wrap
  c.fillStyle = '#a8842e'; c.fillRect(-3.4, y0 - 3, 6.8, 4); c.fillStyle = '#e8c870'; c.fillRect(-3.4, y0 - 3, 6.8, 1.2);
  c.fillStyle = '#3a2418'; c.fillRect(-3, y0 + 1, 6, 24);
  c.strokeStyle = 'rgba(200,160,110,.45)'; c.lineWidth = 0.8;
  for (let k = 0; k < 8; k++) { const y = y0 + 2 + k * 3; c.beginPath(); c.moveTo(-3, y + 2.4); c.lineTo(3, y); c.stroke(); }
  // langet strap down the haft under the head
  c.fillStyle = '#7a8496'; c.fillRect(-1.2, yh - 22, 2.4, 16);
  c.save(); c.translate(0, yh);
  // socket collar with two bronze bands
  c.fillStyle = '#6c788c'; c.fillRect(-6, -10, 12, 20);
  c.fillStyle = '#b8902e'; c.fillRect(-6.6, -10, 13.2, 3); c.fillRect(-6.6, 7, 13.2, 3);
  c.fillStyle = '#f0d07a'; c.fillRect(-6.6, -10, 13.2, 1); c.fillRect(-6.6, 7, 13.2, 1);
  // striking face side: a block that flares to a broad, bevelled face
  c.fillStyle = '#8a97ab';
  c.beginPath(); c.moveTo(6 * f, -8); c.lineTo(19 * f, -8); c.lineTo(23 * f, -11); c.lineTo(26 * f, -11); c.lineTo(26 * f, 11); c.lineTo(23 * f, 11); c.lineTo(19 * f, 8); c.lineTo(6 * f, 8); c.closePath(); c.fill();
  c.fillStyle = '#5a6680'; c.beginPath(); c.moveTo(6 * f, 4); c.lineTo(19 * f, 4); c.lineTo(23 * f, 6); c.lineTo(26 * f, 6); c.lineTo(26 * f, 11); c.lineTo(23 * f, 11); c.lineTo(19 * f, 8); c.lineTo(6 * f, 8); c.closePath(); c.fill();
  c.fillStyle = '#c8d4e6'; c.beginPath(); c.moveTo(6 * f, -8); c.lineTo(19 * f, -8); c.lineTo(23 * f, -11); c.lineTo(26 * f, -11); c.lineTo(26 * f, -9); c.lineTo(23 * f, -9); c.lineTo(19 * f, -6); c.lineTo(6 * f, -6); c.closePath(); c.fill();
  c.fillStyle = '#dfe8f4'; c.fillRect(f > 0 ? 25 : -27, -10, 2, 20);
  // the peen: tapering to a blunt wedge
  c.fillStyle = '#7a879c';
  c.beginPath(); c.moveTo(-6 * f, -7); c.lineTo(-18 * f, -4); c.lineTo(-25 * f, -1.5); c.lineTo(-25 * f, 1.5); c.lineTo(-18 * f, 4); c.lineTo(-6 * f, 7); c.closePath(); c.fill();
  c.fillStyle = '#b8c4d8'; c.beginPath(); c.moveTo(-6 * f, -7); c.lineTo(-18 * f, -4); c.lineTo(-25 * f, -1.5); c.lineTo(-18 * f, -2.4); c.lineTo(-6 * f, -4.6); c.closePath(); c.fill();
  // wear: scuffs on the face, a nick on the peen
  c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 0.7; c.beginPath(); c.moveTo(21 * f, -3); c.lineTo(24 * f, -1); c.moveTo(20 * f, 2); c.lineTo(23 * f, 3.5); c.stroke();
  c.strokeStyle = 'rgba(30,36,50,.6)'; c.beginPath(); c.moveTo(-14 * f, -4.6); c.lineTo(-15 * f, -2.6); c.stroke();
  c.restore();
}

// ------------------------------------------------------------------ enemies
const ESIZE = {
  reedwight: [90, 150], boglamp: [70, 100], mirecrab: [150, 100], fenwarden: [230, 300], inkmoth: [150, 130], pageghast: [110, 140],
  lampwraith: [90, 150], index: [220, 320], snowkite: [150, 120], cairnback: [160, 120], choirshade: [100, 150], choirkite: [320, 260],
  hollow: [70, 150], hollowhound: [140, 85], stillbell: [120, 140], nameless: [150, 290], verger: [90, 160], cantor: [80, 155],
  censer: [100, 150], ossian: [110, 200], firstringer: [300, 320], wisp: [60, 80],
};
export function enemySize(look) { const s = ESIZE[look] || [110, 140]; return { w: s[0], h: s[1] }; }

let _eb = null;
const _downAt = new Map();
function ebuf(w, h) {
  if (!_eb) _eb = makeCanvas(w, h);
  if (!_eb) return null;
  if (_eb.width < w || _eb.height < h) { _eb.width = Math.max(_eb.width, w); _eb.height = Math.max(_eb.height, h); }
  return _eb;
}
function _drawEnemy(ctx, look, x, y, scale = 1, o = {}) {
  const fn = EN[look] || EN.hollow;
  const pose = o.pose || 'idle', t = o.t || 0, f = o.facing === 1 ? 1 : -1;
  const sz = enemySize(look);
  const air = AIR.has(look);
  if (pose === 'down' && o.fade == null) {
    // no explicit progress given: time the dissolve from the first frame this enemy was seen down
    const key = look + '|' + Math.round(x / 8) + '|' + Math.round(y / 8);
    let rec = _downAt.get(key);
    if (!rec || t < rec.last || t - rec.last > 0.6) { rec = { t0: t, last: t }; _downAt.set(key, rec); if (_downAt.size > 64) _downAt.delete(_downAt.keys().next().value); }
    rec.last = t;
    o = Object.assign({}, o, { fade: clamp((t - rec.t0) / 1.1, 0, 1) });
  }
  if (pose === 'down' && o.fade >= 1) return;
  ctx.save();
  ctx.translate(x, y);
  // shadow
  const hov = air ? 18 + S(t * 2) * 6 : 0;
  const shA = pose === 'down' ? 0.3 * (1 - clamp(o.fade ?? 0.5, 0, 1)) : air ? 0.18 : 0.3;
  ctx.fillStyle = `rgba(0,0,0,${shA})`; ellipse(ctx, 0, 0, sz.w * 0.4 * scale * (air ? 0.8 - hov / 120 : 1), 6 * scale); ctx.fill();
  let dx = 0;
  if (pose === 'attack') { const u = (t % 0.8) / 0.8; dx = S(u * Math.PI) * 26 * (u < 0.5 ? 1 : 1); }
  if (pose === 'hurt') dx = -8 + S(t * 50) * 3;
  ctx.scale(scale, scale);
  ctx.translate(dx * f, 0);
  if (pose === 'hurt' || pose === 'down') {
    // draw into a buffer so we can tint/dissolve just the enemy
    let sc = 1; try { const m = ctx.getTransform(); sc = Math.min(2, Math.hypot(m.a, m.b)); } catch (e) { /* */ }
    const W = Math.ceil((sz.w * 1.5 + 100) * sc), H = Math.ceil((sz.h + 90) * sc);
    const b = ebuf(W, H);
    if (b) {
      const g = b.getContext('2d');
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H);
      g.setTransform(sc * f, 0, 0, sc, W / 2, H - 20 * sc);
      fn(g, t, pose, air ? hov : 0);
      g.setTransform(1, 0, 0, 1, 0, 0);
      if (pose === 'hurt') {
        g.globalCompositeOperation = 'source-atop';
        g.fillStyle = `rgba(255,255,255,${0.35 + 0.3 * Math.abs(S(t * 25))})`; g.fillRect(0, 0, W, H);
      } else {
        const k = o.fade != null ? clamp(o.fade, 0, 1) : 0.5;
        g.globalCompositeOperation = 'source-atop';
        g.fillStyle = `rgba(150,150,170,${0.5 + k * 0.4})`; g.fillRect(0, 0, W, H);
        // smooth dissolve: a soft edge sweeps down from the top while soft holes open and grow
        g.globalCompositeOperation = 'destination-out';
        const edge = -0.25 + k * 1.5;
        const gr = g.createLinearGradient(0, 0, 0, H);
        gr.addColorStop(0, `rgba(0,0,0,${clamp(edge * 1.4 + 0.2, 0, 1)})`);
        gr.addColorStop(clamp(edge, 0.001, 0.999), `rgba(0,0,0,${clamp(k * 0.9, 0, 1)})`);
        gr.addColorStop(1, `rgba(0,0,0,${clamp(k * 0.5, 0, 1)})`);
        g.fillStyle = gr; g.fillRect(0, 0, W, H);
        for (let i = 0; i < 26; i++) {
          const u = (i * 0.6180339) % 1, v = (i * 0.7548776) % 1;
          glow(g, u * W, v * H, (10 + (i % 4) * 8) * sc * (0.2 + k * 1.4), '#000000', clamp(k * 1.6 - v * 0.4, 0, 1));
        }
        g.fillStyle = `rgba(0,0,0,${k * 0.6})`; g.fillRect(0, 0, W, H);
      }
      g.globalCompositeOperation = 'source-over';
      ctx.save();
      if (pose === 'down') { ctx.translate(0, (o.fade ?? 0.5) * 10); }
      ctx.drawImage(b, 0, 0, W, H, -W / sc / 2, -(H / sc) + 20, W / sc, H / sc);
      ctx.restore();
      if (pose === 'down') {
        const k = o.fade ?? 0.5;
        ctx.fillStyle = 'rgba(220,225,240,.7)';
        for (let i = 0; i < 14; i++) { const u = ((i * 0.37 + t * 0.4) % 1); ctx.fillRect(S(i * 3.1) * sz.w * 0.4, -sz.h * (0.2 + (i % 5) * 0.15) - u * 40, 3 * (1 - u), 3 * (1 - u)); }
        void k;
      }
      ctx.restore();
      return;
    }
  }
  ctx.scale(f, 1);
  fn(ctx, t, pose, hov);
  ctx.restore();
}
const AIR = new Set(['boglamp', 'inkmoth', 'snowkite', 'choirkite', 'censer', 'wisp', 'pageghast', 'lampwraith']);

function ward(c, x, y, r, t, col = '#9ad8ff') {
  c.save(); c.translate(x, y);
  c.strokeStyle = rgba(col, 0.75); c.lineWidth = 1.6;
  c.beginPath(); ellS(c, 0, 0, r, r * 0.32, 0, 0, TAU); c.stroke();
  c.lineWidth = 1; c.beginPath(); ellS(c, 0, 0, r * 0.82, r * 0.26, 0, 0, TAU); c.stroke();
  c.fillStyle = rgba(col, 0.9);
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + t * 0.8; const px = Co(a) * r * 0.91, py = S(a) * r * 0.29; c.save(); c.translate(px, py); c.rotate(a); c.fillRect(-2, -1.5, 4, 3); c.fillRect(-0.5, -4, 1, 8); c.restore(); }
  const pc = c.globalCompositeOperation; c.globalCompositeOperation = 'lighter';
  glow(c, 0, 0, r * 0.9, col, 0.12 + 0.05 * S(t * 3));
  c.globalCompositeOperation = pc;
  c.restore();
}
function streaks(c, x, y, h, t, col = 'rgba(255,255,255,.5)') {
  c.strokeStyle = col; c.lineWidth = 1.5;
  for (let i = 0; i < 4; i++) { const yy = y - h * (0.2 + i * 0.2), k = (t * 3 + i * 0.3) % 1; c.beginPath(); c.moveTo(x - 20 - k * 30, yy); c.lineTo(x - 50 - k * 30, yy); c.stroke(); }
}
function eyes(c, x, y, sp, col, r = 2.6, t = 0) {
  const pc = c.globalCompositeOperation; c.globalCompositeOperation = 'lighter';
  glow(c, x - sp, y, r * 4, col, 0.6); glow(c, x + sp, y, r * 4, col, 0.6);
  c.globalCompositeOperation = pc;
  c.fillStyle = '#ffffff'; ellipse(c, x - sp, y, r, r * 0.7); c.fill(); ellipse(c, x + sp, y, r, r * 0.7); c.fill();
}
function bellPath(c, x, y, s) {
  c.beginPath(); c.moveTo(x - s * 0.12, y);
  c.bezierCurveTo(x - s * 0.42, y + s * 0.05, x - s * 0.36, y + s * 0.6, x - s * 0.55, y + s * 0.92);
  c.quadraticCurveTo(x, y + s * 1.04, x + s * 0.55, y + s * 0.92);
  c.bezierCurveTo(x + s * 0.36, y + s * 0.6, x + s * 0.42, y + s * 0.05, x + s * 0.12, y); c.closePath();
}
function hollowMan(c, t, h, col, robe) {
  // a grey, faceless man, slightly hunched, whose edges flake away into the quiet
  const k = h / 150, b = S(t * 1.3) * 1.2 * k, sway = S(t * 0.9) * 0.03;
  c.save(); c.scale(k, k); c.rotate(sway);
  const dk = shade(col, -0.22), lt = shade(col, 0.18);
  // legs
  limb(c, -5, -66, -8, -34, 6, 5, dk); limb(c, -8, -34, -9, -2, 5, 4.2, dk);
  limb(c, 5, -66, 8, -34, 6.4, 5.2, col); limb(c, 8, -34, 10, -2, 5.2, 4.4, col);
  // back arm, hanging long
  limb(c, -13, -112 + b, -19, -84, 5, 4.4, dk); limb(c, -19, -84, -18 + S(t) * 2, -56, 4.4, 3.6, dk);
  // torso, hunched forward
  c.fillStyle = col;
  shape(c, [T(-16, -114 + b), T(14, -116 + b), T(18, -104 + b), T(12, -70), T(13, -60, 1), T(-12, -60, 1), T(-13, -76), T(-19, -100 + b)]); c.fill();
  c.fillStyle = dk; shape(c, [T(-16, -114 + b), T(-6, -112 + b), T(-6, -64), T(-12, -60, 1), T(-13, -76), T(-19, -100 + b)]); c.fill();
  if (robe) {
    c.fillStyle = shade(col, -0.32);
    shape(c, [T(-17, -112 + b), T(16, -114 + b), T(20, -70), T(26, -6, 1), T(17, -16), T(11, 0, 1), T(4, -14), T(-4, -2, 1), T(-10, -16), T(-20, -4, 1), T(-24, -40), T(-20, -80)]); c.fill();
  }
  // neck + head: smooth, a shallow dent where a face should be
  limb(c, 0, -114 + b, 3, -124 + b, 4.2, 4, dk);
  c.fillStyle = lt; ellipse(c, 4, -134 + b, 10.5, 12.5, 0.15); c.fill();
  c.fillStyle = rgba(dk, 0.55); ellipse(c, 8, -132 + b, 5, 7.5, 0.15); c.fill();
  c.strokeStyle = rgba('#ffffff', 0.25); c.lineWidth = 1.2; c.beginPath(); arcS(c, 4, -134 + b, 9.5, 3.6, 4.6); c.stroke();
  // front arm reaching slightly
  limb(c, 11, -112 + b, 18, -86, 5.2, 4.6, col); limb(c, 18, -86, 24 + S(t + 1) * 3, -62, 4.6, 3.8, col);
  // flaking edges
  c.fillStyle = rgba(lt, 0.85);
  for (let i = 0; i < 16; i++) { const q = (t * 0.28 + i / 16) % 1; c.fillRect(-18 - q * 34 + S(i * 2.1) * 6, -18 - (i % 8) * 14 - q * 18, 3.2 * (1 - q), 3.2 * (1 - q)); }
  c.restore();
}

const EN = {
  reedwight(c, t) {
    const sw = S(t * 1.6) * 0.06;
    c.save(); c.rotate(sw);
    c.strokeStyle = '#5a6a3a'; c.lineCap = 'round';
    for (let i = 0; i < 9; i++) { c.lineWidth = 3; c.beginPath(); c.moveTo(-10 + i * 2.5, 0); c.quadraticCurveTo(-14 + i * 3.5, -60, -6 + i * 1.6, -110); c.stroke(); }
    c.fillStyle = '#6a7a44'; shape(c, [T(-16, -60), T(16, -60), T(12, -112), T(-12, -112)]); c.fill();
    c.strokeStyle = '#3a4a24'; c.lineWidth = 2; for (let y = -100; y < -60; y += 12) { c.beginPath(); c.moveTo(-14, y); c.lineTo(14, y + 3); c.stroke(); }
    // arms of reeds
    c.strokeStyle = '#6a7a44'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(-12, -100); c.quadraticCurveTo(-36, -80, -30 + S(t * 2) * 4, -40); c.stroke();
    c.beginPath(); c.moveTo(12, -100); c.quadraticCurveTo(40, -90, 44 + S(t * 2 + 1) * 4, -56); c.stroke();
    c.lineWidth = 1.5; for (const [x, y] of [[-30, -40], [44, -56]]) for (let k = -1; k <= 1; k++) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + k * 5, y + 10); c.stroke(); }
    // woven head with cattail crown
    c.fillStyle = '#7a8a50'; ellipse(c, 0, -124, 15, 17); c.fill();
    c.strokeStyle = '#4a5a2a'; c.lineWidth = 1.5; for (let k = -2; k <= 2; k++) { c.beginPath(); c.moveTo(k * 6, -140); c.quadraticCurveTo(k * 8, -124, k * 5, -108); c.stroke(); }
    for (const [x, h] of [[-6, 20], [3, 26], [10, 16]]) { c.strokeStyle = '#5a6a3a'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, -138); c.lineTo(x + 2, -138 - h); c.stroke(); c.fillStyle = '#6a3a24'; ellipse(c, x + 2, -138 - h, 3, 7); c.fill(); }
    eyes(c, 2, -124, 6, '#d8ff8a', 2.4);
    c.restore();
  },
  boglamp(c, t, p, hov) {
    const y = -40 - hov;
    streaks(c, 0, y + 40, 50, t, 'rgba(200,255,180,.45)');
    const pc = c.globalCompositeOperation; c.globalCompositeOperation = 'lighter';
    // flame tail
    for (let i = 0; i < 7; i++) { const k = i / 7; glow(c, -k * 34 + S(t * 8 + i) * 3, y + S(t * 5 + i) * 4 * k, 22 * (1 - k * 0.7), '#9aff9a', 0.5 * (1 - k)); }
    glow(c, 0, y, 40, '#b8ff8a', 0.7);
    c.globalCompositeOperation = pc;
    c.fillStyle = '#eaffd0'; ellipse(c, 0, y, 14, 15); c.fill();
    c.fillStyle = '#1a2a14'; ellipse(c, 4, y - 2, 2.2, 3.4); c.fill(); ellipse(c, 10, y - 2, 1.8, 3); c.fill();
    c.strokeStyle = '#1a2a14'; c.lineWidth = 1.2; c.beginPath(); arcS(c, 7, y + 4, 3, 0.3, Math.PI - 0.3); c.stroke();
  },
  mirecrab(c, t) {
    const b = S(t * 3) * 1.5;
    // legs
    c.strokeStyle = '#4a3a2a'; c.lineWidth = 5; c.lineCap = 'round';
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { const x0 = s * (20 + i * 12), k = S(t * 6 + i + s) * 3; c.beginPath(); c.moveTo(x0, -30); c.lineTo(x0 + s * 18, -22 + k); c.lineTo(x0 + s * 24, 0); c.stroke(); }
    // shell
    c.fillStyle = '#5a4a30'; shape(c, [T(-66, -30 + b), T(-50, -64 + b), T(0, -78 + b), T(50, -64 + b), T(66, -30 + b), T(40, -22), T(-40, -22)]); c.fill();
    // bronze plates
    for (let i = 0; i < 4; i++) { c.fillStyle = i % 2 ? '#b07a3a' : '#c88a40'; shape(c, [T(-48 + i * 24, -36 + b), T(-44 + i * 24, -62 + b + Math.abs(i - 1.5) * 4), T(-24 + i * 24, -64 + b + Math.abs(i - 1.5) * 4), T(-24 + i * 24, -36 + b)]); c.fill(); }
    c.strokeStyle = '#f2c070'; c.lineWidth = 2; c.beginPath(); c.moveTo(-50, -60 + b); c.quadraticCurveTo(0, -80 + b, 50, -60 + b); c.stroke();
    c.fillStyle = '#4a6a3a'; for (const [x, y] of [[-30, -70], [10, -76], [40, -64]]) { ellipse(c, x, y + b, 8, 3); c.fill(); }
    // big claw forward
    c.fillStyle = '#c88a40';
    c.save(); c.translate(64, -40 + b); c.rotate(-0.3 + S(t * 2) * 0.1);
    shape(c, [T(0, 0), T(22, -14), T(42, -12), T(48, -2, 1), T(30, -2), T(46, 6, 1), T(26, 12), T(4, 10)]); c.fill(); c.restore();
    c.fillStyle = '#1a1410'; circle(c, 40, -66 + b, 3); c.fill(); circle(c, 50, -62 + b, 3); c.fill();
    c.fillStyle = '#ffe0a0'; circle(c, 41, -67 + b, 1); c.fill(); circle(c, 51, -63 + b, 1); c.fill();
  },
  fenwarden(c, t, pose) {
    const b = S(t * 1.2) * 2;
    // legs
    c.fillStyle = '#4a3e34'; c.fillRect(-46, -110, 34, 110); c.fillRect(14, -110, 34, 110);
    c.fillStyle = '#7a5a3a'; c.fillRect(-50, -40, 42, 40); c.fillRect(10, -40, 42, 40);
    c.fillStyle = '#8a5a30'; c.fillRect(-50, -90, 42, 14); c.fillRect(10, -90, 42, 14);
    // body armour
    c.fillStyle = '#6a5038'; shape(c, [T(-70, -220 + b), T(70, -220 + b), T(60, -110), T(-60, -110)]); c.fill();
    c.fillStyle = '#8a6a44'; for (let k = 0; k < 4; k++) { c.fillRect(-62 + k * 2, -200 + k * 22 + b, 124 - k * 4, 14); }
    c.fillStyle = 'rgba(160,80,40,.6)'; for (let i = 0; i < 9; i++) c.fillRect(-55 + i * 13, -205 + b + (i % 3) * 20, 4, 30 + (i % 4) * 10);
    // shoulders: bell-like pauldrons
    for (const s of [-1, 1]) { c.fillStyle = '#9a7040'; bellPath(c, s * 76, -236 + b, 56); c.fill(); c.strokeStyle = '#d8a050'; c.lineWidth = 2; c.stroke(); }
    // arm + great anchor-halberd
    c.save(); c.translate(80, -190 + b); c.rotate(pose === 'attack' ? -1 + S(t * 4) : 0.1);
    c.fillStyle = '#5a4434'; c.fillRect(-10, 0, 20, 70);
    c.fillStyle = '#3a2a20'; c.fillRect(-4, -60, 8, 220);
    c.fillStyle = '#8a8070'; shape(c, [T(-4, 140), T(-40, 150), T(-46, 136, 1), T(-30, 166), T(0, 180, 1), T(30, 166), T(46, 136, 1), T(40, 150), T(4, 140)]); c.fill();
    c.restore();
    // bell helm
    c.fillStyle = '#a87a40'; bellPath(c, 0, -300 + b, 90); c.fill();
    c.strokeStyle = '#e0aa58'; c.lineWidth = 3; c.beginPath(); ellS(c, 0, -218 + b, 48, 6, 0, 0, Math.PI); c.stroke();
    c.fillStyle = 'rgba(140,70,40,.55)'; for (let i = 0; i < 6; i++) c.fillRect(-30 + i * 11, -280 + b + (i % 2) * 10, 4, 40);
    c.fillStyle = '#120c0a'; c.fillRect(-30, -250 + b, 60, 8);
    eyes(c, 0, -246 + b, 14, '#ffb050', 3);
    // reeds and weed trailing
    c.strokeStyle = '#4a6a3a'; c.lineWidth = 2; for (let i = 0; i < 8; i++) { c.beginPath(); c.moveTo(-60 + i * 16, -112); c.quadraticCurveTo(-60 + i * 16 + S(t + i) * 6, -90, -58 + i * 16, -70 - (i % 3) * 6); c.stroke(); }
  },
  inkmoth(c, t, p, hov) {
    const y = -50 - hov, fl = S(t * 10);
    for (const s of [-1, 1]) {
      c.save(); c.translate(0, y); c.scale(1, 0.6 + 0.4 * Math.abs(fl) * (s > 0 ? 1 : 0.9));
      c.fillStyle = '#16121e'; shape(c, [T(0, 0), T(s * 30, -50), T(s * 70, -46), T(s * 62, -6), T(s * 50, 18), T(s * 20, 26)]); c.fill();
      c.fillStyle = '#d8d0e8'; for (let i = 0; i < 5; i++) c.fillRect(s * (18 + i * 8) - (s < 0 ? 6 : 0), -30 + (i % 2) * 8, 6, 1.4);
      c.strokeStyle = '#7a6aa8'; c.lineWidth = 1.5; c.beginPath(); arcS(c, s * 40, -16, 10, 0, TAU); c.stroke();
      c.fillStyle = '#b8a8ff'; circle(c, s * 40, -16, 4); c.fill();
      c.restore();
    }
    c.fillStyle = '#2a2236'; ellipse(c, 0, y, 8, 26); c.fill();
    c.strokeStyle = '#2a2236'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-2, y - 22); c.quadraticCurveTo(-10, y - 40, -18, y - 40); c.moveTo(2, y - 22); c.quadraticCurveTo(10, y - 40, 18, y - 40); c.stroke();
    eyes(c, 0, y - 18, 4, '#c8b8ff', 1.8);
    c.fillStyle = 'rgba(20,16,30,.6)'; for (let i = 0; i < 4; i++) { const k = (t * 0.6 + i / 4) % 1; circle(c, S(i * 3) * 10, y + 30 + k * hov, 2 * (1 - k)); c.fill(); }
  },
  pageghast(c, t, p, hov) {
    const y = -70 - hov * 0.4;
    ward(c, 0, y + 10, 62, t);
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4 + t * 0.6, r = 14 + (i % 4) * 8;
      c.save(); c.translate(Co(a) * r * 0.7, y + S(a) * r * 1.1 - 10 + (i % 3) * 6); c.rotate(S(t * 2 + i) * 0.5);
      c.fillStyle = i % 2 ? '#efe6d0' : '#d8ccb0'; c.fillRect(-9, -12, 18, 24);
      c.fillStyle = 'rgba(60,50,40,.5)'; for (let k = 0; k < 4; k++) c.fillRect(-6, -8 + k * 5, 12, 1);
      c.restore();
    }
    c.fillStyle = '#efe6d0'; shape(c, [T(-20, y - 30), T(0, y - 50), T(20, y - 30), T(26, y + 30), T(10, y + 50, 1), T(0, y + 36), T(-12, y + 52, 1), T(-26, y + 30)]); c.fill();
    c.fillStyle = '#1a1420'; ellipse(c, -6, y - 26, 4, 6); c.fill(); ellipse(c, 8, y - 26, 4, 6); c.fill(); ellipse(c, 1, y - 10, 5, 8); c.fill();
  },
  lampwraith(c, t, p, hov) {
    const y = -hov * 0.5;
    streaks(c, 0, y, 140, t, 'rgba(255,210,140,.4)');
    c.fillStyle = '#1e1a2a';
    shape(c, [T(-10, y - 140), T(14, y - 136), T(26, y - 90), T(24, y - 40), T(30, y - 4, 1), T(14, y - 18), T(6, y + 2, 1), T(-6, y - 16), T(-24, y - 2, 1), T(-20, y - 50), T(-30, y - 100)]); c.fill();
    c.fillStyle = '#2e283e'; shape(c, [T(-12, y - 150), T(10, y - 150), T(16, y - 126), T(-16, y - 124)]); c.fill();
    eyes(c, 2, y - 134, 5, '#ffcf80', 2);
    // lantern on a crooked arm
    c.strokeStyle = '#1e1a2a'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(14, y - 110); c.quadraticCurveTo(40, y - 100, 44, y - 76); c.stroke();
    const sw = S(t * 3) * 0.2;
    c.save(); c.translate(44, y - 76); c.rotate(sw);
    c.strokeStyle = '#3a3020'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 10); c.stroke();
    c.fillStyle = '#3a3020'; c.fillRect(-8, 10, 16, 4); c.fillRect(-6, 28, 12, 4);
    c.fillStyle = '#ffd890'; c.fillRect(-6, 14, 12, 14);
    const pc = c.globalCompositeOperation; c.globalCompositeOperation = 'lighter'; glow(c, 0, 21, 40 + S(t * 9) * 4, '#ffb060', 0.7); c.globalCompositeOperation = pc;
    c.restore();
  },
  index(c, t, pose) {
    const b = S(t * 1.1) * 2;
    ward(c, 0, -150, 140, t, '#c8a8ff');
    // tower of drawers and books, tapering
    const rows = 9;
    for (let r = 0; r < rows; r++) {
      const w = 160 - r * 9, y = -r * 30 - 30 + (r > 0 ? b * r * 0.15 : 0);
      c.fillStyle = r % 3 === 1 ? '#4a3a5a' : '#5a4432';
      c.fillRect(-w / 2, y, w, 30);
      if (r % 3 === 1) { // books
        let x = -w / 2 + 2; let k = 0; while (x < w / 2 - 6) { const bw = 6 + (k * 7) % 6; c.fillStyle = ['#8a3a3a', '#3a5a8a', '#c8a050', '#3a7a5a', '#6a3a7a'][k % 5]; c.fillRect(x, y + 4 + (k % 3), bw - 1, 26 - (k % 3)); x += bw; k++; }
      } else { // drawers sliding
        const n = Math.max(2, Math.floor(w / 36));
        for (let i = 0; i < n; i++) {
          const dw = w / n, slide = Math.max(0, S(t * 1.5 + r * 1.7 + i * 2.3)) * 10;
          c.fillStyle = '#7a5a3e'; c.fillRect(-w / 2 + i * dw + 2, y + 3 - slide * 0.2, dw - 4, 24);
          c.fillStyle = '#efe6d0'; if (slide > 4) c.fillRect(-w / 2 + i * dw + 6, y - slide * 0.6, dw - 12, 6);
          c.fillStyle = '#d8b060'; c.fillRect(-w / 2 + i * dw + dw / 2 - 4, y + 13, 8, 3);
        }
      }
      c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(w / 2 - 20, y, 20, 30);
    }
    // crowning lens-eye
    const ey = -rows * 30 - 30 + b * 1.2;
    c.fillStyle = '#3a2a40'; ellipse(c, 0, ey, 44, 30); c.fill();
    c.fillStyle = '#e8e0f8'; ellipse(c, 0, ey, 32, 20); c.fill();
    c.fillStyle = '#6a4aa8'; circle(c, 6 + S(t * 0.8) * 8, ey, 12); c.fill();
    c.fillStyle = '#100818'; circle(c, 6 + S(t * 0.8) * 8, ey, 5); c.fill();
    c.fillStyle = '#ffffff'; circle(c, 2 + S(t * 0.8) * 8, ey - 4, 3); c.fill();
    // floating cards
    for (let i = 0; i < 8; i++) { const a = t * 0.7 + i * TAU / 8; c.save(); c.translate(Co(a) * 120, -160 + S(a) * 40); c.rotate(a); c.fillStyle = '#efe6d0'; c.fillRect(-7, -10, 14, 20); c.restore(); }
  },
  snowkite(c, t, p, hov) {
    const y = -50 - hov, fl = S(t * 4);
    c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(-10, y); for (let i = 1; i < 12; i++) c.lineTo(-10 - i * 7, y + S(t * 5 - i * 0.6) * 8 + i * 2); c.stroke();
    for (let i = 2; i < 12; i += 3) { c.fillStyle = i % 2 ? '#c8423a' : '#3a7aa8'; c.fillRect(-10 - i * 7 - 3, y + S(t * 5 - i * 0.6) * 8 + i * 2 - 3, 6, 6); }
    c.fillStyle = '#f2f6ff'; shape(c, [T(36, y, 1), T(0, y - 40 - fl * 16, 1), T(-14, y, 1), T(0, y + 30 + fl * 6, 1)]); c.fill();
    c.fillStyle = '#d0dcf0'; shape(c, [T(36, y, 1), T(0, y + 30 + fl * 6, 1), T(-14, y, 1)]); c.fill();
    c.strokeStyle = '#a8b8d8'; c.lineWidth = 1; c.beginPath(); c.moveTo(36, y); c.lineTo(-14, y); c.moveTo(0, y - 40 - fl * 16); c.lineTo(0, y + 30 + fl * 6); c.stroke();
    c.fillStyle = '#e0a030'; shape(c, [T(36, y - 3), T(48, y, 1), T(36, y + 3)]); c.fill();
    c.fillStyle = '#1a2030'; circle(c, 28, y - 3, 2.2); c.fill();
  },
  cairnback(c, t) {
    const b = S(t * 2) * 1;
    c.fillStyle = '#4a4a5a'; for (const x of [-46, -16, 18, 46]) { c.fillRect(x - 8, -24, 16, 24 - (x % 2)); c.fillStyle = '#3a3a4a'; }
    c.fillStyle = '#5a5a6a'; shape(c, [T(-70, -24), T(-60, -50 + b), T(60, -50 + b), T(74, -24), T(40, -16), T(-40, -16)]); c.fill();
    const stones = [[-40, -60, 26, 14], [0, -64, 32, 16], [38, -60, 24, 13], [-20, -84, 24, 13], [18, -86, 22, 12], [0, -104, 18, 11], [2, -120, 12, 8]];
    for (const [x, y, w, h] of stones) { c.fillStyle = '#7a7a8a'; ellipse(c, x, y + b, w, h); c.fill(); c.fillStyle = '#c08a40'; ellipse(c, x, y - h * 0.5 + b, w * 0.7, h * 0.35); c.fill(); c.fillStyle = 'rgba(255,240,200,.6)'; ellipse(c, x - w * 0.3, y - h * 0.6 + b, w * 0.25, 2); c.fill(); }
    c.fillStyle = '#eef2fa'; ellipse(c, 2, -128 + b, 10, 4); c.fill();
    c.fillStyle = '#5a5a6a'; shape(c, [T(60, -40 + b), T(90, -46 + b), T(96, -30 + b), T(70, -24)]); c.fill();
    c.fillStyle = '#ffd890'; circle(c, 88, -38 + b, 2.4); c.fill();
  },
  choirshade(c, t) {
    const b = S(t * 1.4) * 2;
    ward(c, 0, -70, 56, t, '#ffe0a0');
    c.fillStyle = '#2a2440'; shape(c, [T(-16, -128 + b), T(16, -128 + b), T(30, -60), T(34, 0, 1), T(-34, 0, 1), T(-30, -60)]); c.fill();
    c.fillStyle = '#3a3458'; shape(c, [T(-22, -112 + b), T(0, -150 + b), T(22, -112 + b), T(18, -96 + b), T(-18, -96 + b)]); c.fill();
    c.fillStyle = '#0a0812'; ellipse(c, 2, -116 + b, 11, 13); c.fill();
    c.fillStyle = '#ffe8b0'; ellipse(c, 4, -112 + b, 3, 4 + S(t * 4) * 1.5); c.fill();
    // floating notes
    c.fillStyle = '#ffe0a0';
    for (let i = 0; i < 4; i++) { const k = (t * 0.4 + i / 4) % 1; const x = 20 + k * 40, y = -120 - k * 40 + S(k * 8 + i) * 6; c.globalAlpha = 1 - k; ellipse(c, x, y, 3, 2.2, -0.4); c.fill(); c.fillRect(x + 2, y - 10, 1.2, 10); c.globalAlpha = 1; }
  },
  choirkite(c, t, p, hov) {
    const y = -150 - hov * 0.6, fl = S(t * 1.8);
    // banner wings
    for (const s of [-1, 1]) {
      for (let i = 0; i < 6; i++) {
        const d = -(0.02 + i * 0.21) - fl * 0.16, L = 150 - i * 14;
        c.save(); c.translate(s * 10, y); c.rotate(s > 0 ? d : Math.PI - d);
        c.fillStyle = ['#c8423a', '#e8c25a', '#3a7aa8', '#f2ecdc', '#4a9a6a', '#8a4a9a'][i];
        shape(c, [T(0, -8), T(L, -10 + S(t * 4 + i) * 4), T(L + 14, 0, 1), T(L, 10 + S(t * 4 + i) * 4), T(0, 8)]); c.fill();
        c.fillStyle = 'rgba(0,0,0,.15)'; c.fillRect(0, 2, L, 6);
        c.restore();
      }
    }
    // streamer tail
    c.lineWidth = 6; c.lineCap = 'round';
    for (let k = 0; k < 3; k++) { c.strokeStyle = ['#f2ecdc', '#c8423a', '#e8c25a'][k]; c.beginPath(); c.moveTo(0, y + 30); for (let i = 1; i < 10; i++) c.lineTo(-i * 10 + k * 6 - 10, y + 30 + i * 12 + S(t * 3 - i * 0.6 + k) * 10); c.stroke(); }
    // body: kite frame
    c.fillStyle = '#efe6d0'; shape(c, [T(0, y - 60, 1), T(26, y, 1), T(0, y + 50, 1), T(-26, y, 1)]); c.fill();
    c.strokeStyle = '#6a4a2a'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, y - 60); c.lineTo(0, y + 50); c.moveTo(-26, y); c.lineTo(26, y); c.stroke();
    // bell head and beak
    c.fillStyle = '#d8a840'; bellPath(c, 10, y - 96, 44); c.fill();
    c.fillStyle = '#c88a30'; shape(c, [T(28, y - 66), T(62, y - 58, 1), T(28, y - 54)]); c.fill();
    eyes(c, 14, y - 72, 0.1, '#fff0a0', 3.5);
    c.fillStyle = 'rgba(255,255,255,.6)'; for (let i = 0; i < 6; i++) { const k = (t * 0.5 + i / 6) % 1; c.fillRect(-120 + k * 240, y + 70 + (i % 3) * 20, 8, 1.5); }
  },
  hollow(c, t) { hollowMan(c, t, 150, '#9a9ca2'); },
  hollowhound(c, t) {
    const ph = t * 8, b = Math.abs(S(ph)) * 3;
    streaks(c, -40, -10, 70, t, 'rgba(220,224,232,.5)');
    c.fillStyle = '#8a8c92';
    for (const [x, o] of [[-40, 0], [-28, 2], [30, 1], [42, 3]]) { c.save(); c.translate(x, -36); c.rotate(S(ph + o) * 0.5); c.fillRect(-3, 0, 6, 36); c.restore(); }
    shape(c, [T(-56, -40 - b), T(-30, -58 - b), T(30, -56 - b), T(54, -54 - b), T(60, -36 - b), T(40, -30), T(-40, -28)]); c.fill();
    c.fillStyle = '#9a9ca2'; shape(c, [T(46, -56 - b), T(70, -70 - b), T(92, -60 - b, 1), T(80, -48 - b), T(56, -40 - b)]); c.fill();
    c.fillStyle = '#7a7c82'; shape(c, [T(66, -68 - b), T(70, -84 - b, 1), T(76, -68 - b)]); c.fill();
    c.strokeStyle = '#8a8c92'; c.lineWidth = 4; c.beginPath(); c.moveTo(-56, -44 - b); c.quadraticCurveTo(-76, -56, -86, -46 + S(t * 6) * 4); c.stroke();
    c.fillStyle = 'rgba(220,224,232,.7)'; for (let i = 0; i < 10; i++) { const k = (t * 0.5 + i / 10) % 1; c.fillRect(-60 - k * 40, -60 + (i % 5) * 7, 3 * (1 - k), 3 * (1 - k)); }
  },
  stillbell(c, t) {
    const ph = t * 3, b = Math.abs(S(ph)) * 2;
    c.fillStyle = '#6a6c72'; c.fillRect(-26, -20, 12, 20 - S(ph) * 4); c.fillRect(14, -20, 12, 20 + S(ph) * 4);
    c.fillStyle = '#8c8e94'; bellPath(c, 0, -140 - b, 130); c.fill();
    c.fillStyle = '#a8aab0'; c.beginPath(); ellS(c, -24, -80 - b, 8, 40, 0.1, 0, TAU); c.fill();
    c.fillStyle = '#6a6c72'; c.fillRect(-8, -150 - b, 16, 12);
    c.strokeStyle = '#3a3a40'; c.lineWidth = 3; c.beginPath(); c.moveTo(10, -130 - b); c.lineTo(-4, -96 - b); c.lineTo(14, -60 - b); c.lineTo(2, -24 - b); c.stroke();
    c.fillStyle = '#2a2a30'; ellipse(c, 0, -20 - b, 60, 8); c.fill();
    c.fillStyle = 'rgba(220,224,232,.6)'; for (let i = 0; i < 8; i++) { const k = (t * 0.3 + i / 8) % 1; c.fillRect(-50 - k * 20, -120 + i * 12 - k * 20, 3 * (1 - k), 3 * (1 - k)); }
  },
  nameless(c, t) {
    // Edric: a tall Hollow in rotted Toll vestments; one clear eye; the hush rings around him
    const b = S(t * 1.1) * 2;
    for (let i = 0; i < 3; i++) { const q = (t * 0.22 + i / 3) % 1; c.strokeStyle = `rgba(210,215,230,${0.35 * (1 - q)})`; c.lineWidth = 2; c.beginPath(); ellS(c, 0, -6, 40 + q * 90, 8 + q * 16, 0, 0, TAU); c.stroke(); }
    // long ragged cope behind
    c.fillStyle = '#3e3c42';
    shape(c, [T(-34, -236 + b), T(36, -238 + b), T(58, -120), T(70, -4, 1), T(52, -22), T(40, 0, 1), T(26, -18), T(10, 2, 1), T(-6, -16), T(-22, 2, 1), T(-36, -20), T(-56, -2, 1), T(-60, -110)]); c.fill();
    hollowMan(c, t, 270, '#8c8e96', 1);
    // Toll stole: two hanging bands with a faded bell sigil, torn
    c.fillStyle = '#6a5e58';
    for (const x0 of [-10, 8]) { shape(c, [T(x0 - 4, -226 + b), T(x0 + 5, -226 + b), T(x0 + 6, -96, 1), T(x0 + 2, -104, 1), T(x0 - 1, -92, 1), T(x0 - 4, -108, 1)]); c.fill(); }
    c.strokeStyle = '#a89a8a'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(-14, -160); c.quadraticCurveTo(-10, -170, -6, -160); c.lineTo(-5, -152); c.lineTo(-15, -152); c.closePath(); c.stroke();
    // bell-rope belt with a broken little bell
    c.strokeStyle = '#7a6a58'; c.lineWidth = 3; c.beginPath(); c.moveTo(-22, -128); c.quadraticCurveTo(0, -120, 24, -130); c.stroke();
    c.beginPath(); c.moveTo(18, -128); c.quadraticCurveTo(24, -110, 20 + S(t * 1.5) * 3, -92); c.stroke();
    c.fillStyle = '#8a8478'; bellPath(c, 20 + S(t * 1.5) * 3, -92, 18); c.fill();
    c.strokeStyle = '#3a3a40'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(22, -88); c.lineTo(18, -80); c.lineTo(23, -76); c.stroke();
    // hood
    c.fillStyle = '#4a464c'; shape(c, [T(-14, -232 + b), T(-12, -262 + b), T(4, -276 + b), T(22, -262 + b), T(24, -238 + b), T(14, -236 + b), T(16, -256 + b), T(4, -266 + b), T(-6, -254 + b), T(-6, -234 + b)]); c.fill();
    // one clear eye
    eyes(c, 10, -244 + b, 0.1, '#8ac0ff', 2.6);
  },
  verger(c, t, pose) {
    const b = S(t * 2) * 1;
    c.fillStyle = '#3a4050'; c.fillRect(-14, -66, 11, 66); c.fillRect(4, -66, 11, 66);
    c.fillStyle = '#4a4e5a'; c.fillRect(-16, -14, 14, 14); c.fillRect(3, -14, 14, 14);
    c.fillStyle = '#8a94a6'; shape(c, [T(-20, -122 + b), T(20, -122 + b), T(18, -66), T(-18, -66)]); c.fill();
    c.fillStyle = '#e8e0d0'; c.fillRect(-8, -118 + b, 16, 70);
    c.fillStyle = '#c8a050'; bellPath(c, 0, -104 + b, 12); c.fill();
    c.fillStyle = '#6a7486'; circle(c, -20, -118 + b, 10); c.fill(); circle(c, 20, -118 + b, 10); c.fill();
    // helm with bell crest
    c.fillStyle = '#7a8496'; ellipse(c, 0, -138 + b, 13, 15); c.fill();
    c.fillStyle = '#1a1a22'; c.fillRect(-2, -140 + b, 14, 4);
    c.fillStyle = '#c8a050'; bellPath(c, 0, -162 + b, 10); c.fill();
    // shield + halberd
    c.fillStyle = '#5a6476'; shape(c, [T(-36, -110 + b), T(-12, -112 + b), T(-12, -70), T(-24, -56, 1), T(-36, -70)]); c.fill();
    c.fillStyle = '#c8a050'; circle(c, -24, -90 + b, 5); c.fill();
    c.save(); c.translate(24, -100 + b); c.rotate(pose === 'attack' ? 1.2 : 0.08);
    c.fillStyle = '#4a3a2a'; c.fillRect(-1.5, -70, 3, 150);
    c.fillStyle = '#c8d0dc'; shape(c, [T(0, -70), T(12, -60), T(12, -44), T(0, -50)]); c.fill(); shape(c, [T(-2, -86, 1), T(2, -86, 1), T(0, -70)]); c.fill();
    c.restore();
  },
  cantor(c, t) {
    const b = S(t * 1.6) * 1.5;
    ward(c, 0, -70, 50, t, '#ffe8a8');
    c.fillStyle = '#e8e0d0'; shape(c, [T(-16, -120 + b), T(16, -120 + b), T(26, -10), T(28, 0, 1), T(-28, 0, 1), T(-26, -10)]); c.fill();
    c.fillStyle = '#d8a840'; c.fillRect(-3, -118 + b, 6, 118);
    c.fillStyle = '#c8baa0'; c.fillRect(10, -110 + b, 10, 100);
    c.fillStyle = '#dca886'; ellipse(c, 2, -132 + b, 10, 12); c.fill();
    c.fillStyle = '#e8e0d0'; shape(c, [T(-12, -132 + b), T(0, -150 + b), T(14, -134 + b), T(10, -126 + b), T(-10, -124 + b)]); c.fill();
    c.fillStyle = '#3a1a1a'; ellipse(c, 8, -128 + b, 2.4, 3 + S(t * 5)); c.fill();
    c.fillStyle = '#4a2a1a'; c.fillRect(8, -98 + b, 20, 14); c.fillStyle = '#f2ead6'; c.fillRect(10, -97 + b, 16, 11);
  },
  censer(c, t, p, hov) {
    const y = -36 - hov, sw = S(t * 2) * 0.25;
    c.save(); c.translate(0, y - 60); c.rotate(sw);
    c.strokeStyle = '#a88a4a'; c.lineWidth = 1.5; for (const dx of [-16, 0, 16]) { c.beginPath(); c.moveTo(0, -20); c.lineTo(dx, 40); c.stroke(); }
    c.fillStyle = '#c8a050'; c.fillRect(-4, -26, 8, 6);
    c.fillStyle = '#c89a4a'; shape(c, [T(-24, 40), T(24, 40), T(28, 60), T(16, 82), T(-16, 82), T(-28, 60)]); c.fill();
    c.fillStyle = '#a87a3a'; shape(c, [T(-20, 40), T(0, 22), T(20, 40)]); c.fill();
    c.fillStyle = '#2a1a10'; for (let i = 0; i < 5; i++) { ellipse(c, -16 + i * 8, 62, 2, 5); c.fill(); }
    const pc = c.globalCompositeOperation; c.globalCompositeOperation = 'lighter'; glow(c, 0, 62, 30, '#ff9a40', 0.6 + S(t * 6) * 0.1); c.globalCompositeOperation = pc;
    c.fillStyle = '#ffe0a0'; for (let i = 0; i < 5; i++) { ellipse(c, -16 + i * 8, 62, 1, 3); c.fill(); }
    // wings of brass
    for (const s of [-1, 1]) { c.fillStyle = '#d8b060'; shape(c, [T(s * 26, 50), T(s * 56, 30 + S(t * 9) * 8), T(s * 60, 44), T(s * 46, 60)]); c.fill(); }
    c.restore();
    c.fillStyle = 'rgba(200,190,180,.35)'; for (let i = 0; i < 6; i++) { const k = (t * 0.3 + i / 6) % 1; circle(c, S(i * 2) * 10 + k * 20, y + 20 - k * 80, 6 + k * 14); c.fill(); }
  },
  ossian(c, t, pose) {
    const b = S(t * 1.2) * 1.5;
    // robes
    c.fillStyle = '#d4cfc4'; shape(c, [T(-30, -150 + b), T(30, -150 + b), T(44, -20), T(50, 0, 1), T(-50, 0, 1), T(-44, -20)]); c.fill();
    c.fillStyle = '#f2eee6'; shape(c, [T(-30, -150 + b), T(14, -150 + b), T(20, -20), T(18, 0, 1), T(-50, 0, 1), T(-44, -20)]); c.fill();
    for (const s of [-1, 1]) { c.fillStyle = '#d8a840'; c.fillRect(s * 12 - 4, -148 + b, 8, 140); }
    c.strokeStyle = '#e8c060'; c.lineWidth = 2; c.beginPath(); c.moveTo(-20, -146 + b); c.quadraticCurveTo(0, -110 + b, 20, -146 + b); c.stroke();
    c.fillStyle = '#f0c858'; bellPath(c, 0, -120 + b, 12); c.fill();
    // head: old, white hair
    c.fillStyle = '#ecc8ac'; ellipse(c, 2, -168 + b, 14, 17); c.fill();
    c.fillStyle = '#eeebe4'; shape(c, [T(-14, -160 + b), T(-14, -176 + b), T(-4, -186 + b), T(-8, -172 + b), T(-10, -158 + b)]); c.fill();
    c.fillStyle = '#3a2a2a'; c.fillRect(6, -170 + b, 5, 1.5);
    c.strokeStyle = '#b07a70'; c.lineWidth = 1.4; c.beginPath(); arcS(c, 8, -160 + b, 4, 0.3, Math.PI - 0.3); c.stroke();
    // bell-staff
    c.save(); c.translate(36, -110 + b); c.rotate(pose === 'attack' ? 0.6 : 0.05);
    c.fillStyle = '#e8dcc0'; c.fillRect(-2, -80, 4, 190);
    c.fillStyle = '#d8a840'; bellPath(c, 0, -100, 26); c.fill(); c.fillRect(-14, -104, 28, 4);
    c.restore();
    c.fillStyle = '#ecc8ac'; circle(c, 36, -110 + b, 5); c.fill();
    const pc = c.globalCompositeOperation; c.globalCompositeOperation = 'lighter'; glow(c, 0, -100, 110, '#fff0c8', 0.12 + 0.04 * S(t * 2)); c.globalCompositeOperation = pc;
  },
  firstringer(c, t, pose) {
    const b = S(t * 0.8) * 4;
    // vast grey robe
    c.fillStyle = '#5a5c64';
    shape(c, [T(-50, -230 + b), T(50, -230 + b), T(110, -110), T(150, 0, 1), T(100, -10), T(60, 0, 1), T(20, -14), T(-20, 0, 1), T(-60, -12), T(-110, 0, 1), T(-150, -6, 1), T(-110, -110)]); c.fill();
    c.fillStyle = '#6e7078'; shape(c, [T(-50, -230 + b), T(10, -230 + b), T(-10, -100), T(-60, -12), T(-110, 0, 1), T(-150, -6, 1), T(-110, -110)]); c.fill();
    // arms like falling cloth
    for (const s of [-1, 1]) { c.fillStyle = '#4e5058'; shape(c, [T(s * 44, -220 + b), T(s * 110, -170 + b + S(t + s) * 6), T(s * 140, -90 + S(t * 1.3 + s) * 8, 1), T(s * 96, -120), T(s * 50, -160)]); c.fill(); }
    // a pale rim of cold light along the shoulders, so the shape holds against a dark bell behind it
    c.strokeStyle = 'rgba(200,214,255,.55)'; c.lineWidth = 2.5;
    c.beginPath(); c.moveTo(-150, -6); c.lineTo(-110, -110); c.lineTo(-50, -230 + b); c.lineTo(50, -230 + b); c.lineTo(110, -110); c.lineTo(150, 0); c.stroke();
    // the bell head, with a faint inner glow and a pale rim
    { const pc0 = c.globalCompositeOperation; c.globalCompositeOperation = 'lighter'; glow(c, 0, -290 + b, 120, '#7a8ab8', 0.22 + 0.06 * S(t * 1.3)); c.globalCompositeOperation = pc0; }
    c.fillStyle = '#3a3c44'; bellPath(c, 0, -330 + b, 110); c.fill();
    c.strokeStyle = 'rgba(214,224,255,.7)'; c.lineWidth = 2.2; bellPath(c, 0, -330 + b, 110); c.stroke();
    c.strokeStyle = 'rgba(214,224,255,.35)'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(14, -320 + b); c.lineTo(4, -290 + b); c.lineTo(16, -262 + b); c.lineTo(6, -236 + b); c.stroke();
    c.fillStyle = 'rgba(200,210,255,.15)'; c.beginPath(); ellS(c, -26, -280 + b, 10, 44, 0.1, 0, TAU); c.fill();
    c.fillStyle = '#05050a'; c.beginPath(); ellS(c, 0, -230 + b, 58, 12, 0, 0, TAU); c.fill();
    // silence: concentric dark rings
    c.strokeStyle = 'rgba(200,205,220,.25)'; c.lineWidth = 1.5;
    for (let i = 0; i < 3; i++) { const k = (t * 0.25 + i / 3) % 1; c.globalAlpha = 1 - k; c.beginPath(); ellS(c, 0, -160, 60 + k * 120, 20 + k * 40, 0, 0, TAU); c.stroke(); }
    c.globalAlpha = 1;
    const pc = c.globalCompositeOperation; c.globalCompositeOperation = 'lighter'; glow(c, 0, -232 + b, 40, '#9ab0ff', 0.4 + 0.2 * S(t * 2)); c.globalCompositeOperation = pc;
    c.fillStyle = 'rgba(220,224,232,.6)'; for (let i = 0; i < 20; i++) { const k = (t * 0.2 + i / 20) % 1; c.fillRect(S(i * 7) * 140, -k * 300, 3 * (1 - k), 3 * (1 - k)); }
  },
  wisp(c, t, p, hov) {
    // a small drifting light: soft halo, bright core, a short comet tail and a couple of orbiting sparks
    const y = -38 - hov * 0.6 + S(t * 1.7) * 3, x = S(t * 0.9) * 4;
    const pc = c.globalCompositeOperation; c.globalCompositeOperation = 'lighter';
    for (let i = 1; i <= 5; i++) glow(c, x - i * 4 - S(t * 2) * 2, y + i * 2.5, 9 - i, '#9fd4ff', 0.35 * (1 - i / 6));
    glow(c, x, y, 24, '#8cc8ff', 0.45);
    glow(c, x, y, 8, '#ffffff', 0.95, 1);
    for (let i = 0; i < 2; i++) { const a = t * 2.4 + i * Math.PI; glow(c, x + Co(a) * 13, y + S(a) * 5, 3.2, '#e8f6ff', 0.75); }
    c.globalCompositeOperation = pc;
    const k = (t * 0.8) % 1; c.fillStyle = `rgba(255,255,255,${0.8 * (1 - k)})`; c.fillRect(x + 6, y - 10 - k * 8, 1.4, 1.4);
  },
};

// ------------------------------------------------------------------ props
function _drawProp(ctx, kind, x, y, scale = 1, t = 0, opts = {}) {
  const c = ctx;
  c.save(); c.translate(x, y); c.scale(scale, scale);
  if (kind !== 'wisp' && kind !== 'bell_big' && kind !== 'heart' && kind !== 'barge_stall') { c.fillStyle = 'rgba(0,0,0,.28)'; ellipse(c, 0, 0, 26, 5); c.fill(); }
  switch (kind) {
    case 'chest': case 'chest_open': {
      const open = kind === 'chest_open';
      c.fillStyle = '#6a3e22'; c.fillRect(-22, -24, 44, 24);
      c.fillStyle = '#8a5430'; c.fillRect(-22, -24, 44, 5);
      c.fillStyle = '#c89a4a'; c.fillRect(-22, -24, 4, 24); c.fillRect(18, -24, 4, 24); c.fillRect(-22, -4, 44, 3);
      if (open) {
        c.fillStyle = '#3a2010'; c.fillRect(-20, -26, 40, 4);
        c.fillStyle = '#7a4a28'; shape(c, [T(-22, -26, 1), T(22, -26, 1), T(24, -44, 1), T(-20, -46, 1)]); c.fill();
        c.fillStyle = '#c89a4a'; c.fillRect(-22, -46, 4, 20);
        const pc = c.globalCompositeOperation; c.globalCompositeOperation = 'lighter'; glow(c, 0, -26, 28, '#ffd890', 0.35); c.globalCompositeOperation = pc;
      } else {
        c.fillStyle = '#7a4a28'; c.beginPath(); c.moveTo(-22, -24); c.quadraticCurveTo(0, -40, 22, -24); c.fill();
        c.fillStyle = '#c89a4a'; c.fillRect(-22, -26, 4, 3); c.fillRect(18, -26, 4, 3);
        c.fillStyle = '#e8c060'; c.fillRect(-4, -22, 8, 9); c.fillStyle = '#3a2010'; c.fillRect(-1, -18, 2, 4);
        const k = (t % 2.5) / 2.5; if (k < 0.2) { c.fillStyle = `rgba(255,255,230,${1 - k * 5})`; c.save(); c.translate(14, -34); c.rotate(k * 3); c.fillRect(-4, -0.6, 8, 1.2); c.fillRect(-0.6, -4, 1.2, 8); c.restore(); }
      }
      break;
    }
    case 'campfire': {
      c.fillStyle = '#5a5a62'; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; ellipse(c, Co(a) * 22, S(a) * 5 - 2, 6, 4); c.fill(); }
      c.strokeStyle = '#4a2e1a'; c.lineWidth = 5; c.lineCap = 'round';
      c.beginPath(); c.moveTo(-16, -2); c.lineTo(14, -10); c.moveTo(16, -2); c.lineTo(-12, -10); c.stroke();
      const pc = c.globalCompositeOperation; c.globalCompositeOperation = 'lighter';
      glow(c, 0, -14, 90 + S(t * 9) * 6, '#ff9040', 0.35);
      for (let i = 0; i < 5; i++) {
        const ph = t * 6 + i * 1.7, hgt = 24 + S(ph) * 6 + (i === 2 ? 10 : 0), x0 = (i - 2) * 5;
        c.fillStyle = i % 2 ? 'rgba(255,120,40,.85)' : 'rgba(255,190,80,.85)';
        c.beginPath(); c.moveTo(x0 - 6, -8); c.quadraticCurveTo(x0 - 6, -hgt * 0.6, x0 + S(ph * 1.3) * 3, -8 - hgt); c.quadraticCurveTo(x0 + 6, -hgt * 0.5, x0 + 6, -8); c.fill();
      }
      c.fillStyle = 'rgba(255,240,180,.9)'; ellipse(c, 0, -12, 5, 7); c.fill();
      for (let i = 0; i < 6; i++) { const k = (t * 0.7 + i / 6) % 1; glow(c, S(i * 5 + t) * 10 + k * 6, -20 - k * 60, 3, '#ffb050', 1 - k); }
      c.globalCompositeOperation = pc;
      break;
    }
    case 'savebell': {
      c.fillStyle = '#4a3428'; c.fillRect(-3, -70, 6, 70);
      c.fillRect(-3, -70, 24, 4);
      const sw = S(t * 1.8) * 0.15;
      c.save(); c.translate(16, -66); c.rotate(sw);
      c.strokeStyle = '#2a1c14'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 5); c.stroke();
      c.fillStyle = '#d8a050'; bellPath(c, 0, 5, 18); c.fill();
      c.fillStyle = '#ffe0a0'; c.fillRect(-4, 10, 2, 8);
      c.restore();
      const pc = c.globalCompositeOperation; c.globalCompositeOperation = 'lighter'; glow(c, 16, -52, 26, '#ffd27a', 0.35 + 0.15 * S(t * 2)); c.globalCompositeOperation = pc;
      c.fillStyle = '#c8a050'; c.fillRect(-6, -4, 12, 4);
      break;
    }
    case 'signpost': {
      c.fillStyle = '#5a3e28'; c.fillRect(-3, -76, 6, 76);
      c.fillStyle = '#8a6a44'; shape(c, [T(-6, -72, 1), T(30, -72, 1), T(38, -64, 1), T(30, -56, 1), T(-6, -56, 1)]); c.fill();
      shape(c, [T(4, -50, 1), T(-30, -50, 1), T(-38, -42, 1), T(-30, -34, 1), T(4, -34, 1)]); c.fill();
      c.fillStyle = 'rgba(40,24,14,.6)'; c.fillRect(0, -66, 24, 2); c.fillRect(0, -62, 18, 2); c.fillRect(-28, -44, 26, 2); c.fillRect(-24, -40, 18, 2);
      break;
    }
    case 'door': {
      c.fillStyle = '#6a6a74'; shape(c, [T(-38, 0, 1), T(-38, -80, 1), T(0, -112), T(38, -80, 1), T(38, 0, 1)]); c.fill();
      c.fillStyle = '#4a3020'; shape(c, [T(-26, 0, 1), T(-26, -72, 1), T(0, -96), T(26, -72, 1), T(26, 0, 1)]); c.fill();
      c.strokeStyle = '#2a1a10'; c.lineWidth = 2; for (let i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(i * 9, 0); c.lineTo(i * 9, -86 + Math.abs(i) * 8); c.stroke(); }
      c.fillStyle = '#c8a050'; circle(c, 14, -40, 3); c.fill();
      c.fillStyle = '#d8a050'; bellPath(c, 0, -104, 10); c.fill();
      const pc = c.globalCompositeOperation; c.globalCompositeOperation = 'lighter'; glow(c, 0, -98, 18, '#ffd890', 0.4 + 0.2 * S(t * 2)); c.globalCompositeOperation = pc;
      break;
    }
    case 'shop': {
      c.fillStyle = '#4a3020'; c.fillRect(-36, -70, 4, 70); c.fillRect(32, -70, 4, 70);
      c.fillStyle = '#7a4a2a'; c.fillRect(-40, -34, 80, 34);
      c.fillStyle = '#9a6a3a'; c.fillRect(-42, -36, 84, 5);
      for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? '#c8423a' : '#efe6d0'; c.beginPath(); c.moveTo(-44 + i * 15, -82); c.lineTo(-29 + i * 15, -82); c.lineTo(-29 + i * 15, -70); c.quadraticCurveTo(-36.5 + i * 15, -64, -44 + i * 15, -70); c.fill(); }
      c.fillStyle = '#5a3420'; c.fillRect(-46, -86, 92, 5);
      // goods
      c.fillStyle = '#3a7a5a'; c.fillRect(-30, -46, 10, 10); c.fillStyle = '#c8a050'; circle(c, -8, -42, 5); c.fill(); c.fillStyle = '#7a3a8a'; c.fillRect(4, -48, 8, 12); c.fillStyle = '#e8e0cc'; c.fillRect(18, -44, 12, 8);
      // hanging lantern
      const sw = S(t * 1.5) * 0.1;
      c.save(); c.translate(26, -64); c.rotate(sw);
      c.fillStyle = '#2a1a10'; c.fillRect(-1, 0, 2, 6); c.fillRect(-6, 6, 12, 3); c.fillStyle = '#ffd890'; c.fillRect(-5, 9, 10, 11);
      const pc = c.globalCompositeOperation; c.globalCompositeOperation = 'lighter'; glow(c, 0, 14, 40 + S(t * 7) * 3, '#ffb060', 0.6); c.globalCompositeOperation = pc;
      c.restore();
      break;
    }
    case 'wisp': EN.wisp(c, t, 'idle', 10 + S(t * 2) * 6); break;
    case 'trace': {
      // a low wayside cairn with a faint shimmer: something someone left behind
      c.fillStyle = '#5a5a66'; for (const [x, y, rx, ry] of [[-10, -6, 12, 7], [9, -6, 10, 6], [0, -16, 10, 6], [2, -25, 7, 5], [1, -32, 4, 3]]) { ellipse(c, x, y, rx, ry); c.fill(); }
      c.fillStyle = 'rgba(255,255,255,.18)'; for (const [x, y, rx] of [[-12, -9, 6], [-2, -19, 5], [0, -27, 3]]) { ellipse(c, x, y, rx, 2); c.fill(); }
      c.fillStyle = '#e8dcc0'; c.fillRect(-3, -14, 7, 5); c.fillStyle = '#7a6a54'; c.fillRect(-2, -13, 5, 0.8);
      const pc = c.globalCompositeOperation; c.globalCompositeOperation = 'lighter';
      const f = 0.6 + 0.4 * S(t * 2.2);
      glow(c, 0, -22, 26, '#bfe0ff', 0.28 * f);
      for (let i = 0; i < 4; i++) { const k = (t * 0.35 + i / 4) % 1; glow(c, S(i * 2.3 + t) * 7, -30 - k * 34, 3, '#e8f4ff', 0.8 * S(k * Math.PI)); }
      c.globalCompositeOperation = pc;
      break;
    }
    case 'heart': {
      // a small lantern floating at chest height whose flame is shaped like a heart; a soft warm halo
      const by = -64 + S(t * 1.6) * 4, sw = S(t * 1.1) * 0.06;
      c.save(); c.translate(0, by); c.rotate(sw);
      const pc = c.globalCompositeOperation; c.globalCompositeOperation = 'lighter';
      glow(c, 0, 4, 34 + S(t * 5) * 2, '#ffb070', 0.45);
      c.globalCompositeOperation = pc;
      c.strokeStyle = '#6a4a2a'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(-7, -9); c.quadraticCurveTo(0, -18, 7, -9); c.stroke();
      c.fillStyle = '#4a3220'; c.fillRect(-9, -9, 18, 3); c.fillRect(-8, 15, 16, 3);
      c.fillStyle = 'rgba(255,232,190,.35)'; c.fillRect(-8, -6, 16, 21);
      c.strokeStyle = '#4a3220'; c.lineWidth = 1.2; c.strokeRect(-8, -6, 16, 21);
      const fl = 1 + S(t * 9) * 0.06;
      c.save(); c.translate(0, 5); c.scale(fl, fl);
      c.fillStyle = '#ff8a5a'; c.beginPath(); c.moveTo(0, 6); c.bezierCurveTo(-7, 0, -6, -6, -2.6, -5.6); c.quadraticCurveTo(-0.6, -5.4, 0, -3); c.quadraticCurveTo(0.6, -5.4, 2.6, -5.6); c.bezierCurveTo(6, -6, 7, 0, 0, 6); c.fill();
      c.fillStyle = '#ffe6b0'; c.beginPath(); c.moveTo(0, 3.6); c.bezierCurveTo(-3.4, 0.4, -3, -3, -1.3, -2.8); c.quadraticCurveTo(0, -2.4, 0, -1.2); c.quadraticCurveTo(0, -2.4, 1.3, -2.8); c.bezierCurveTo(3, -3, 3.4, 0.4, 0, 3.6); c.fill();
      c.restore();
      c.restore();
      c.fillStyle = 'rgba(255,170,100,.12)'; ellipse(c, 0, 0, 16, 3); c.fill();
      break;
    }
    case 'barge_stall': {
      // a trader's barge moored at the bank: prow, awning, crates, a lantern
      c.fillStyle = '#3a2a1e'; c.beginPath(); c.moveTo(-60, -20); c.lineTo(56, -20); c.quadraticCurveTo(76, -22, 82, -40); c.lineTo(72, -6); c.lineTo(-54, -2); c.closePath(); c.fill();
      c.fillStyle = '#5a3e28'; c.fillRect(-58, -24, 120, 5);
      c.fillStyle = '#2a4a5a'; c.fillRect(-60, -6, 132, 6);
      c.fillStyle = '#4a3020'; c.fillRect(-46, -74, 4, 52); c.fillRect(34, -74, 4, 52);
      for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? '#2a6a6a' : '#e8dcc4'; c.beginPath(); c.moveTo(-50 + i * 15, -80); c.lineTo(-35 + i * 15, -80); c.lineTo(-35 + i * 15, -70); c.quadraticCurveTo(-42.5 + i * 15, -64, -50 + i * 15, -70); c.fill(); }
      c.fillStyle = '#3a2818'; c.fillRect(-52, -84, 96, 5);
      c.fillStyle = '#7a5a34'; c.fillRect(-36, -44, 22, 20); c.fillRect(-12, -38, 18, 14); c.fillStyle = '#c8a050'; c.fillRect(-36, -36, 22, 2);
      c.fillStyle = '#6a8a4a'; circle(c, 14, -30, 6); c.fill(); c.fillStyle = '#c84a3a'; circle(c, 22, -28, 4); c.fill();
      const sw2 = S(t * 1.4) * 0.1;
      c.save(); c.translate(30, -66); c.rotate(sw2);
      c.fillStyle = '#2a1a10'; c.fillRect(-1, 0, 2, 5); c.fillRect(-6, 5, 12, 3); c.fillStyle = '#ffd890'; c.fillRect(-5, 8, 10, 10);
      const pc = c.globalCompositeOperation; c.globalCompositeOperation = 'lighter'; glow(c, 0, 13, 36 + S(t * 7) * 3, '#ffb060', 0.55); c.globalCompositeOperation = pc;
      c.restore();
      c.fillStyle = 'rgba(255,200,140,.12)'; c.fillRect(-60, 2, 130, 4);
      break;
    }
    case 'bell_big': {
      const sw = (opts.swing || 0) * S(t * 3) * 0.35, g = opts.glow || 0, hue = opts.hue != null ? opts.hue : 38;
      c.fillStyle = '#3a2a20'; c.fillRect(-60, -170, 120, 10); c.fillRect(-56, -170, 8, 170); c.fillRect(48, -170, 8, 170);
      c.save(); c.translate(0, -160); c.rotate(sw);
      c.strokeStyle = '#2a1c14'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 10); c.stroke();
      const base = `hsl(${hue},55%,${45 + g * 15}%)`, hi = `hsl(${hue},70%,${70 + g * 15}%)`, dk = `hsl(${hue},45%,28%)`;
      c.fillStyle = base; bellPath(c, 0, 10, 100); c.fill();
      c.fillStyle = dk; c.beginPath(); ellS(c, 0, 102, 52, 7, 0, 0, TAU); c.fill();
      c.fillStyle = hi; c.beginPath(); ellS(c, -18, 54, 6, 30, 0.12, 0, TAU); c.fill();
      c.strokeStyle = hi; c.lineWidth = 1.5; c.beginPath(); ellS(c, 0, 40, 22, 3, 0, 0, Math.PI); c.stroke(); c.beginPath(); ellS(c, 0, 86, 44, 5, 0, 0, Math.PI); c.stroke();
      c.fillStyle = dk; circle(c, -sw * 40, 108, 7); c.fill();
      if (g > 0) { const pc = c.globalCompositeOperation; c.globalCompositeOperation = 'lighter'; glow(c, 0, 60, 120 * (0.6 + g * 0.6), `hsl(${hue},90%,65%)`, g * 0.6); c.globalCompositeOperation = pc; }
      c.restore();
      break;
    }
    default: {
      c.fillStyle = '#8a7a6a'; c.fillRect(-12, -24, 24, 24);
    }
  }
  c.restore();
}

export function drawFigure(ctx, who, x, y, scale = 1, o = {}) {
  if (!fin(x) || !fin(y) || !fin(scale) || scale <= 0 || scale > 50) return;
  o = (o && typeof o === 'object') ? o : {};
  if (!fin(o.t)) o = Object.assign({}, o, { t: 0 });
  guarded(ctx, () => _drawFigure(ctx, who, x, y, scale, o));
}

export function drawEnemy(ctx, look, x, y, scale = 1, o = {}) {
  if (!fin(x) || !fin(y) || !fin(scale) || scale <= 0 || scale > 50) return;
  o = (o && typeof o === 'object') ? o : {};
  if (!fin(o.t)) o = Object.assign({}, o, { t: 0 });
  if (o.fade != null && !fin(o.fade)) o = Object.assign({}, o, { fade: 0.5 });
  guarded(ctx, () => _drawEnemy(ctx, look, x, y, scale, o));
}

export function drawProp(ctx, kind, x, y, scale = 1, t = 0, opts = {}) {
  if (!fin(x) || !fin(y) || !fin(scale) || scale <= 0 || scale > 50) return;
  if (!fin(t)) t = 0;
  opts = (opts && typeof opts === 'object') ? opts : {};
  for (const k of ['swing', 'glow', 'hue']) if (opts[k] != null && !fin(opts[k])) opts = Object.assign({}, opts, { [k]: 0 });
  guarded(ctx, () => _drawProp(ctx, kind, x, y, scale, t, opts));
}

// Prop kinds drawProp understands (used by the road to pick real props over fallbacks).
export const PROP_IDS = ['chest', 'chest_open', 'campfire', 'savebell', 'signpost', 'door', 'shop', 'wisp', 'trace', 'heart', 'barge_stall', 'bell_big'];
