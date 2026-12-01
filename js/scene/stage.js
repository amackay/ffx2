// Scene staging: the people in a scene stand on the backdrop while they talk.
// Orrin on the left facing right; the current speaker (and up to two recent others) on the right
// facing him. Narration keeps the cast; a {bg} change clears it. Camp backdrops get a fire between them.
import { A } from '../core/deps.js';
import { G } from '../core/state.js';
import { view } from '../core/view.js';
import { markCg } from '../core/meta.js';

const CAMP_BY_CHAPTER = { 1: 'camp_fens', 2: 'camp_lanthorn', 3: 'camp_stair', 4: 'camp_hushed', 5: 'camp_mouth' };
const NO_FIGURE = new Set(['narrator']);
let cast = [];            // [{key, look, born, speaking}] most recent first (not Orrin)
let orrinOn = true;
let speakerKey = null;

const BG_FALLBACK = { eve_grass_laid: 'eve_grass', eve_hollow: 'night_sky', eve_rocks: 'night_sky', eve_grass: 'night_sky', eve_ledge: 'night_sky', lanthorn_dawn: 'lanthorn', inn_lamp: 'reading_room' };
export function resolveBg(id) {
  while (id && BG_FALLBACK[id] && A.BACKDROP_IDS && A.BACKDROP_IDS.length && !A.BACKDROP_IDS.includes(id)) id = BG_FALLBACK[id];
  if (id && /^camp_/.test(id) && A.BACKDROP_IDS && A.BACKDROP_IDS.length && !A.BACKDROP_IDS.includes(id)) id = 'camp';
  if (id === 'camp') {
    const v = CAMP_BY_CHAPTER[G.chapter];
    if (v && (A.BACKDROP_IDS || []).includes(v)) return v;
  }
  return id;
}
let poses = {};           // {who|npc-key|look: pose} from {pose:{...}}; reset on bg change
let closeMode = null;     // {close:true|false}; null = default (intimate scenes sit close)
let intimate = 0;         // >0 while inside a two-hander (campN_<man>, night_*, eve_*)
export function resetCast() { cast = []; speakerKey = null; orrinOn = true; }
export function onBg() { resetCast(); poses = {}; closeMode = null; }
// {pose:{who:'sit'}}: sets a pose (and brings that figure on stage if he isn't there yet); null resets to idle
export const stageLayout = [];
export function setPoses(obj) {
  for (const [k, v] of Object.entries(obj || {})) {
    if (v == null) { delete poses[k]; continue; }
    poses[k] = String(v);
    if (G.party.includes(k)) orrinOn = true;   // staging the company means Orrin is with them
    if (['hal', 'jas', 'ilyas', 'lucan'].includes(k) && !G.party.includes(k)) continue;   // never stage a man who isn't with you
    if (k !== 'orrin' && !cast.some(m => m.key === k || m.look === k)) { cast.push({ key: k, look: k, born: performance.now(), spoke: ++spokeN }); trimCast(); }
  }
}
// party members who speak in the coming shot stand on stage from its first line
export function setOrrin(on) { orrinOn = !!on; }
export function preStage(ids) {
  for (const id of ids) if (id !== 'orrin' && !cast.some(m => m.key === id) && cast.length < CAST_MAX) cast.push({ key: id, look: id, born: performance.now() });
}
export function setClose(v) { closeMode = v == null ? null : !!v; }
export function enterIntimate() { intimate++; }
export function leaveIntimate() { intimate = Math.max(0, intimate - 1); }

// ---------- CG illustrations ({cg:'id'}) ----------
let cgMod = null, cgTried = false, cgId = null, cgShownAt = 0, cgPrev = null, cgHiddenAt = 0;
export async function setCg(id) {
  if (id && !cgMod && !cgTried) { cgTried = true; try { cgMod = await import('../art/cg.js'); } catch (e) { console.warn('[stage] art/cg.js not available yet'); } }
  if (id && (!cgMod || typeof cgMod.drawCG !== 'function' || (Array.isArray(cgMod.CG_IDS) && !cgMod.CG_IDS.includes(id)))) { console.warn('[stage] unknown cg', id); id = null; }
  if (id) markCg(id);
  if (id === cgId) return;
  if (cgId) { cgPrev = cgId; cgHiddenAt = performance.now(); }
  cgId = id || null; cgShownAt = performance.now();
  document.body.classList.toggle('cg-on', !!cgId);
}
export function clearCg() { if (cgId) setCg(null); }
// Draws the CG layer (with a 600 ms crossfade) over the staged scene. Returns true when the CG fully covers it.
export function drawCg(c, w, h, t) {
  const now = performance.now();
  let covered = false;
  if (cgPrev && now - cgHiddenAt < 600) {
    c.save(); c.globalAlpha = 1 - (now - cgHiddenAt) / 600;
    try { cgMod.drawCG(c, cgPrev, w, h, t); } catch (e) { /* */ }
    c.restore();
  } else cgPrev = null;
  if (cgId) {
    const a = Math.min(1, (now - cgShownAt) / 600);
    c.save(); c.globalAlpha = a;
    try { cgMod.drawCG(c, cgId, w, h, t); } catch (e) { /* */ }
    c.restore();
    covered = a >= 1;
  }
  return covered;
}
// c = a {say:...} command
const CAST_MAX = 6;        // everyone but Orrin: the whole company plus Ossian and the First Ringer
export function onSay(c) {
  if (c.say === 'orrin') { speakerKey = 'orrin'; orrinOn = true; return; }
  const look = c.say === 'npc' ? (c.look || null) : c.say;
  if (!look || NO_FIGURE.has(look)) { speakerKey = null; return; }
  const key = c.say === 'npc' ? 'npc:' + (c.name || look) : c.say;
  let i = cast.findIndex(m => m.key === key);
  // a figure brought on silently by {pose:{look:…}} becomes this speaker (never two of the same man)
  if (i < 0) { i = cast.findIndex(m => m.key === look && m.look === look); if (i >= 0) { cast[i].key = key; if (poses[look] && !poses[key]) poses[key] = poses[look]; } }
  // stable slots: a man keeps his place when he speaks or changes pose; newcomers join at the end
  const m = i >= 0 ? cast[i] : { key, look, born: performance.now() };
  m.look = look; m.spoke = ++spokeN;
  if (i < 0) { cast.push(m); trimCast(); }
  speakerKey = key;
}
let spokeN = 0;
// over the cap: the man who has spoken least recently steps off (never the scene's partner)
function trimCast() {
  while (cast.length > CAST_MAX) {
    let k = -1;
    cast.forEach((m, j) => { if (m.key === partner || m.look === partner) return; if (k < 0 || (m.spoke || 0) < (cast[k].spoke || 0)) k = j; });
    cast.splice(k < 0 ? 0 : k, 1);
  }
}
// ---------- romance two-handers: the partner keeps the place beside Orrin ----------
let partner = null, pairDepth = 0;
export function setPartner(id) { partner = id || null; }
export function getPartner() { return partner; }
export function enterPair() { pairDepth++; }
export function leavePair() { pairDepth = Math.max(0, pairDepth - 1); }
// {exit:'jas'}: a visitor walks off stage (stage only; party membership is unchanged)
export function exitCast(ids) { for (const id of [].concat(ids)) { const j = cast.findIndex(m => m.key === id || m.look === id); if (j >= 0) cast.splice(j, 1); delete poses[id]; if (speakerKey === id) speakerKey = null; } }

// ---------- costumes ({costume:{hal:'plain'}}) ----------
let costumes = {};
export function setCostumes(obj) { for (const [k, v] of Object.entries(obj || {})) { if (v == null) delete costumes[k]; else costumes[k] = String(v); } }
export function resetCostumes() { costumes = {}; }
const known = id => (A.FIGURE_IDS || A.PORTRAIT_IDS || []).includes(id);
// the figure id to draw for a cast member: '<look>_<costume>' when art has that variant, else the plain look
function figureId(look) {
  const base = look === 'edric_whole' ? 'edric' : look;
  const c = costumes[look] || costumes[base];
  if (!c) return look;
  if (typeof A.figureFor === 'function') { const id = A.figureFor(look, c); if (id && id !== look) return id; const id2 = A.figureFor(base, c); if (id2 && id2 !== base) return id2; }
  for (const id of [`${look}_${c}`, `${base}_${c}`]) if (known(id)) return id;
  return look;
}
// looks that are enemies (the First Ringer…) rather than people: drawn with drawEnemy, scaled to fit
const isEnemyLook = id => ['firstringer', 'nameless', 'hollow', 'stillbell', 'hollowhound'].includes(id);
export function onNar() { speakerKey = null; }

let boxTop = 0, boxCheck = 0;
function measureBox(h) {
  const now = performance.now();
  if (now - boxCheck > 250) {
    boxCheck = now;
    const w = document.querySelector('.dlg-layer.open:not(.choosing) .dlg-wrap');
    boxTop = w ? w.offsetTop : h;
    // a docked choice list: the people you are choosing between stand above it, not behind it
    const ch = document.querySelector('.choice-layer:not(.out) .choices');
    if (ch && view.portrait) boxTop = Math.min(boxTop, ch.offsetTop + 6);
  }
  return boxTop || h;
}

// offscreen helper: draw something, tint only its own pixels (source-atop), then blit — a cheap stand-in for ctx.filter
let off = null, offx = null;
function drawTinted(c, draw, bx, by, bw, bh, tint, alpha = 1) {
  const k = view.k, W = Math.ceil(view.W * k), H = Math.ceil(view.H * k);
  if (!off) { off = document.createElement('canvas'); offx = off.getContext('2d'); }
  if (off.width !== W || off.height !== H) { off.width = W; off.height = H; }
  const x0 = Math.max(0, Math.floor(bx * k)), y0 = Math.max(0, Math.floor(by * k));
  const x1 = Math.min(W, Math.ceil((bx + bw) * k)), y1 = Math.min(H, Math.ceil((by + bh) * k));
  if (x1 <= x0 || y1 <= y0) return;
  offx.setTransform(1, 0, 0, 1, 0, 0); offx.globalCompositeOperation = 'source-over'; offx.clearRect(x0, y0, x1 - x0, y1 - y0);
  offx.setTransform(k, 0, 0, k, 0, 0);
  try { draw(offx); } catch (e) { /* */ }
  offx.globalCompositeOperation = 'source-atop'; offx.fillStyle = tint; offx.fillRect(bx, by, bw, bh);
  offx.globalCompositeOperation = 'source-over';
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha *= alpha;
  c.drawImage(off, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0);
  c.restore();
}

export function drawStage(c, bg, w, h, t) {
  const camp = /^camp/.test(bg);
  const lit = camp && bg !== 'camp_dawn';      // morning camps: cold ashes, no fire, no warm light
  if (!cast.length && !camp && !orrinOn) return;
  const portrait = view.portrait;
  const gy = A.GROUND_Y(h);
  // feet stand on the ground line, but never under the dialogue box
  // portrait: the box is tall, so the ground line rises well clear of it (feet never touch the box)
  const feet = view.portrait ? Math.min(gy, measureBox(h) - 34) : Math.min(gy + 6, measureBox(h) - 8);
  const avail = feet - h * (portrait ? 0.12 : 0.1);
  // camps (outside the two-handers): the whole company sits in a ring, in a stable order, whoever speaks
  const ring = camp && intimate === 0;
  let others;
  if (ring) {
    const byKey = new Map(cast.map(m => [m.key, m]));
    others = G.party.filter(id => id !== 'orrin').slice(0, 4).map(id => byKey.get(id) || { key: id, look: id, born: 0 });
    for (const m of cast) if (!others.includes(m) && others.length < 4) others.push(m);   // a visiting npc
  } else {
    others = cast.slice(0, CAST_MAX);
    const pi = others.findIndex(m => m.key === partner || m.look === partner);
    if (pi > 0) others.unshift(others.splice(pi, 1)[0]);
  }
  // huge shapes (the First Ringer) are not given a slot: they loom behind the company, centred
  const looming = others.filter(m => isEnemyLook(m.look));
  others = others.filter(m => !isEnemyLook(m.look));
  const n = others.length;
  const crowd = n >= 3;
  let sc = Math.max(0.55, Math.min(portrait ? 1.35 : 1.45, avail / 180)) * (ring ? (portrait ? 0.7 : 0.82) : crowd ? (portrait ? 0.66 : 0.86) : 1);
  // the camp ring: seated men a fixed step apart (a seated figure is ~80-100 units wide), a wider gap for the
  // fire; shrink the company a little when that would not fit the width (phones with five round the fire)
  const RING_STEP = 78, RING_GAP = 172, RING_EDGE = 120;
  const ringN = n + 1;
  if (ring && ringN >= 3) sc = Math.min(sc, (w * 0.96) / (RING_GAP + (ringN - 2) * RING_STEP + RING_EDGE));
  const now = performance.now();
  // positions: Orrin left, others right (speaker nearest the middle), clear of the portrait card
  const lx = portrait ? (crowd ? 0.14 : 0.24) : (n <= 1 ? 0.33 : n >= 4 ? 0.2 : 0.27);
  const spread = (a, b) => others.map((_, i) => n === 1 ? (a + b) / 2 : a + (b - a) * i / (n - 1));
  const rx = portrait ? (n <= 2 ? [0.7, 0.88] : spread(0.36, 0.86)) : n <= 1 ? [0.66] : n === 2 ? [0.6, 0.75] : spread(n >= 4 ? 0.46 : 0.57, 0.84);
  let fireX = w * (portrait ? (crowd ? 0.27 : 0.49) : (n <= 1 ? 0.5 : n >= 4 ? 0.33 : 0.44));
  const people = [];
  const hasPartner = !!partner && others.length && (others[0].key === partner || others[0].look === partner);
  const close = closeMode == null ? ((intimate > 0 || pairDepth > 0) && n >= 1 && (hasPartner || !partner)) : (closeMode && n >= 1);
  const poseOf = (key, look) => poses[key] || poses[look] || (intimate > 0 || ring ? 'sit' : 'idle');
  if (orrinOn || ring) people.push({ look: 'orrin', x: w * lx, facing: 1, speaking: speakerKey === 'orrin', born: 0, pose: poseOf('orrin', 'orrin') });
  others.forEach((m, i) => people.push({ look: m.look, x: w * rx[i], facing: -1, speaking: speakerKey === m.key, born: m.born, back: !ring && i > 0, pose: poseOf(m.key, m.look) }));
  if (ring && people.length >= 3) {
    // a ring round the fire: half the company either side of it, facing in, each man a full step from the
    // next so no two figures sit on top of each other; the man nearest the fire on a side of two or more
    // sits a little back (behind the flames), the outer men in front
    const all = people.slice();
    const nl = Math.ceil(all.length / 2), left = all.slice(0, nl), right = all.slice(nl).reverse();
    const step = RING_STEP * sc, gap = RING_GAP * sc;
    // centre the whole group (the sides can differ by one man)
    const cx = w * 0.5 + (left.length - right.length) * step / 2;
    const place = (side, dir) => side.forEach((p, k) => {
      p.x = cx + dir * (gap / 2 + (side.length - 1 - k) * step);
      p.facing = -dir; p.back = false; p.row = 0;
      if (side.length >= 2 && k === side.length - 1) { p.back = true; p.row = 1; }
    });
    place(left, -1); place(right, 1);
    fireX = cx;
  } else if (crowd) {
    // larger groups stand in two staggered rows so everyone fits
    people.forEach((p, i) => { if (i >= 2 && i % 2 === 0) { p.back = true; p.row = 1; } });
  }
  if (close) {
    // shoulder to shoulder, leaning in a little; the fire (if any) to one side
    const mid = portrait ? 0.58 : 0.55, gap = portrait ? 0.21 : 0.1;
    people[0].x = w * (mid - gap / 2); people[0].lean = 0.08;
    people[1].x = w * (mid + gap / 2); people[1].lean = 0.08;
    fireX = w * (portrait ? 0.2 : 0.3);
    // anyone else in a two-hander is a visitor: on the far side, a step back
    people.slice(2).forEach((p, i, arr) => { p.x = w * (portrait ? 0.9 : 0.8 + 0.08 * (i - (arr.length - 1) / 2)); p.back = true; p.row = 1; p.lean = 0; p.facing = -1; });
  }
  for (const m of looming) people.push({ look: m.look, x: w * (portrait ? 0.55 : 0.62), facing: -1, speaking: speakerKey === m.key, born: m.born, loom: true, pose: poseOf(m.key, m.look) });
  // back-most first (looming shapes behind everyone)
  people.sort((a, b) => (b.loom ? 2 : b.back ? 1 : 0) - (a.loom ? 2 : a.back ? 1 : 0));
  stageLayout.length = 0;   // read by the tests (figure overlap checks)
  for (const p of people) stageLayout.push({ look: p.look, x: p.x, s: sc * (p.row ? 0.9 : p.back ? 0.92 : 1), facing: p.facing, pose: p.pose, row: p.row || 0, w, ring });
  let fireDrawn = false;
  const drawFire = () => { if (lit && !fireDrawn) { fireDrawn = true; try { A.drawProp(c, 'campfire', fireX, feet, sc * 0.9, t); } catch (e) { /* */ } } };
  // in the grey Hushed Lands the world is pale: give people a soft dark ground so they keep their contrast
  const pale = /hush/.test(bg);
  for (const p of people) {
    if (!p.row) drawFire();   // the fire sits in front of the back row, behind the front
    const appear = p.born ? Math.min(1, (now - p.born) / 350) : 1;
    const dim = speakerKey && !p.speaking;
    c.save();
    c.globalAlpha = appear;
    if (pale) {
      const hh = 170 * sc;
      const g = c.createRadialGradient(p.x, feet - hh * 0.5, 4, p.x, feet - hh * 0.5, hh * 0.62);
      g.addColorStop(0, 'rgba(24,24,34,0.32)'); g.addColorStop(1, 'rgba(24,24,34,0)');
      c.fillStyle = g; c.fillRect(p.x - hh, feet - hh * 1.2, hh * 2, hh * 1.3);
    }
    const s = sc * (p.row ? 0.9 : p.back ? 0.92 : 1);
    const fy = feet - (p.row ? 26 * sc : 0);   // second-rank men stand on the same ground (no lift onto walls behind)
    const opts = { pose: p.pose || 'idle', t: t * 0.9 + p.x * 0.01, facing: p.facing, lean: p.lean || 0 };
    // non-speakers are dimmed with a tint composited onto the figure alone (no per-frame ctx.filter: it is slow on phones)
    const fid = figureId(p.look);
    let draw, bw = 260 * s, bh = 252 * s;
    if (isEnemyLook(p.look)) {
      // a huge shape (the First Ringer) stands behind the people, scaled to the space above the ground
      const es = (A.enemySize && A.enemySize(p.look)) || { w: 120, h: 140 };
      const k2 = Math.min(s * 1.2, (feet - h * 0.08) / es.h);
      const epose = opts.pose === 'down' ? 'down' : 'idle';
      draw = x => A.drawEnemy(x, p.look, p.x, fy, k2, { pose: epose, t: opts.t, facing: p.facing });
      bw = es.w * k2 + 40; bh = es.h * k2 + 30;
    } else draw = x => A.drawFigure(x, fid, p.x, fy, s, opts);
    if (dim) drawTinted(c, draw, p.x - bw / 2, fy - bh, bw, bh + 12, pale ? 'rgba(12,14,32,0.14)' : 'rgba(12,14,32,0.26)', 1);
    else { try { draw(c); } catch (e) { /* */ } }
    c.restore();
  }
  drawFire();
  if (lit) {
    // warm firelight over everyone
    const flick = 0.85 + Math.sin(t * 7) * 0.05 + Math.sin(t * 13) * 0.03;
    const g = c.createRadialGradient(fireX, feet - 20 * sc, 10, fireX, feet - 40 * sc, w * 0.42);
    g.addColorStop(0, `rgba(255,170,80,${0.32 * flick})`); g.addColorStop(0.5, `rgba(255,130,60,${0.12 * flick})`); g.addColorStop(1, 'rgba(255,120,60,0)');
    const pc = c.globalCompositeOperation; c.globalCompositeOperation = 'lighter';
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = pc;
  }
}
