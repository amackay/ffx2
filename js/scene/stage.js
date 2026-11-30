// Scene staging: the people in a scene stand on the backdrop while they talk.
// Orrin on the left facing right; the current speaker (and up to two recent others) on the right
// facing him. Narration keeps the cast; a {bg} change clears it. Camp backdrops get a fire between them.
import { A } from '../core/deps.js';
import { G } from '../core/state.js';
import { view } from '../core/view.js';

const CAMP_BY_CHAPTER = { 1: 'camp_fens', 2: 'camp_lanthorn', 3: 'camp_stair', 4: 'camp_hushed', 5: 'camp_mouth' };
const NO_FIGURE = new Set(['narrator']);
let cast = [];            // [{key, look, born, speaking}] most recent first (not Orrin)
let orrinOn = true;
let speakerKey = null;

export function resolveBg(id) {
  if (id === 'camp') {
    const v = CAMP_BY_CHAPTER[G.chapter];
    if (v && (A.BACKDROP_IDS || []).includes(v)) return v;
  }
  return id;
}
export function resetCast() { cast = []; speakerKey = null; orrinOn = true; }
export function onBg() { resetCast(); }
// c = a {say:...} command
export function onSay(c) {
  if (c.say === 'orrin') { speakerKey = 'orrin'; orrinOn = true; return; }
  let look = c.say === 'npc' ? (c.look || null) : c.say;
  if (look && A.FIGURE_IDS && !A.FIGURE_IDS.includes(look) && A.FIGURE_IDS.includes(look.replace(/_.*$/, ''))) look = look.replace(/_.*$/, '');
  if (!look || NO_FIGURE.has(look)) { speakerKey = null; return; }
  const key = c.say === 'npc' ? 'npc:' + (c.name || look) : c.say;
  const i = cast.findIndex(m => m.key === key);
  const m = i >= 0 ? cast.splice(i, 1)[0] : { key, look, born: performance.now() };
  cast.unshift(m);
  cast.length = Math.min(cast.length, 3);
  speakerKey = key;
}
export function onNar() { speakerKey = null; }

let boxTop = 0, boxCheck = 0;
function measureBox(h) {
  const now = performance.now();
  if (now - boxCheck > 250) {
    boxCheck = now;
    const w = document.querySelector('.dlg-layer.open .dlg-wrap');
    boxTop = w ? w.offsetTop : h;
  }
  return boxTop || h;
}

export function drawStage(c, bg, w, h, t) {
  const camp = /^camp/.test(bg);
  if (!cast.length && !camp && !orrinOn) return;
  const portrait = view.portrait;
  const gy = A.GROUND_Y(h);
  // feet stand on the ground line, but never under the dialogue box
  // (in portrait the speaker's portrait card stands ~95px above the box: keep people clear of it too)
  const feet = Math.min(gy + 6, measureBox(h) - (portrait ? 100 : 8));
  const avail = feet - h * (portrait ? 0.2 : 0.1);
  const sc = Math.max(0.7, Math.min(portrait ? 1.35 : 1.45, avail / 180));
  const others = cast.slice(0, portrait ? 2 : 3);
  const n = others.length;
  const now = performance.now();
  // positions: Orrin left, others right (speaker nearest the middle)
  const lx = portrait ? 0.24 : (n <= 1 ? 0.33 : 0.27);
  const rx = portrait ? [0.7, 0.88] : n <= 1 ? [0.66] : n === 2 ? [0.6, 0.75] : [0.57, 0.69, 0.81];   // clear of the portrait card
  const fireX = w * (portrait ? 0.49 : (n <= 1 ? 0.5 : 0.44));
  const people = [];
  people.push({ look: 'orrin', x: w * lx, facing: 1, speaking: speakerKey === 'orrin', born: 0 });
  others.forEach((m, i) => people.push({ look: m.look, x: w * rx[i], facing: -1, speaking: speakerKey === m.key, born: m.born, back: i > 0 }));
  // back-most first
  people.sort((a, b) => (b.back ? 1 : 0) - (a.back ? 1 : 0));
  if (camp) { try { A.drawProp(c, 'campfire', fireX, feet, sc * 0.9, t); } catch (e) { /* */ } }
  // in the grey Hushed Lands the world is pale: give people a soft dark ground so they keep their contrast
  const pale = /hush/.test(bg);
  for (const p of people) {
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
    if (pale) c.filter = dim ? 'contrast(1.12) brightness(0.92)' : 'contrast(1.15)';
    else if (dim) c.filter = 'brightness(0.78) saturate(0.9)';
    const s = sc * (p.back ? 0.92 : 1);
    try { A.drawFigure(c, p.look, p.x, feet - (p.back ? 4 : 0), s, { pose: 'idle', t: t * 0.9 + p.x * 0.01, facing: p.facing }); } catch (e) { /* */ }
    c.restore();
  }
  if (camp) {
    // warm firelight over everyone
    const flick = 0.85 + Math.sin(t * 7) * 0.05 + Math.sin(t * 13) * 0.03;
    const g = c.createRadialGradient(fireX, feet - 20 * sc, 10, fireX, feet - 40 * sc, w * 0.42);
    g.addColorStop(0, `rgba(255,170,80,${0.32 * flick})`); g.addColorStop(0.5, `rgba(255,130,60,${0.12 * flick})`); g.addColorStop(1, 'rgba(255,120,60,0)');
    const pc = c.globalCompositeOperation; c.globalCompositeOperation = 'lighter';
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = pc;
  }
}
