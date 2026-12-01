// Defensive access to modules owned by other contributors (art, audio, battle data).
// Everything is loaded with dynamic import + try/catch so a missing or broken file never
// stops the game from booting. `A` (art), `audio` and `D` (battle data) are live objects:
// call sites always go through them, so a later successful reload is picked up.

import { markTrack } from './meta.js';
const noop = () => {};

// ---------- art ----------
const artFallback = {
  drawPortrait(ctx, who, expr, x, y, size) {
    ctx.save(); ctx.fillStyle = '#2b2f52'; ctx.fillRect(x, y, size, size);
    ctx.fillStyle = '#e9d6b0'; ctx.beginPath(); ctx.arc(x + size / 2, y + size * 0.45, size * 0.26, 0, 7); ctx.fill(); ctx.restore();
  },
  PORTRAIT_IDS: [],
  drawFigure(ctx, who, x, y, scale = 1) {
    ctx.save(); ctx.fillStyle = '#8a7a6a'; ctx.fillRect(x - 16 * scale, y - 120 * scale, 32 * scale, 120 * scale);
    ctx.beginPath(); ctx.arc(x, y - 132 * scale, 14 * scale, 0, 7); ctx.fill(); ctx.restore();
  },
  drawEnemy(ctx, look, x, y, scale = 1) {
    ctx.save(); ctx.fillStyle = '#5a3d6b'; ctx.beginPath(); ctx.ellipse(x, y - 60 * scale, 50 * scale, 60 * scale, 0, 0, 7); ctx.fill(); ctx.restore();
  },
  enemySize() { return { w: 120, h: 140 }; },
  drawProp(ctx, kind, x, y, scale = 1) {
    ctx.save(); ctx.fillStyle = '#d9b45a'; ctx.fillRect(x - 15 * scale, y - 30 * scale, 30 * scale, 30 * scale); ctx.restore();
  },
  drawBackdrop(ctx, id, camX, w, h) {
    const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#141832'); g.addColorStop(1, '#5a3b4a');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); ctx.fillStyle = '#100d18'; ctx.fillRect(0, h * 0.78, w, h);
  },
  GROUND_Y: h => h * 0.78,
  BACKDROP_IDS: [],
  spawnFx: noop, updateFx: noop, drawFx: noop,
};
export const A = { ...artFallback };

// ---------- audio ----------
const audioImpl = { init: noop, music: noop, sfx: noop, setVolumes: noop, bellNote: noop, hush: noop };
export const audio = {
  init(...a) { return safe(() => audioImpl.init(...a)); },
  music(...a) { if (a[0]) markTrack(a[0]); return safe(() => audioImpl.music(...a)); },
  sfx(...a) { return safe(() => audioImpl.sfx(...a)); },
  setVolumes(...a) { return safe(() => audioImpl.setVolumes(...a)); },
  bellNote(...a) { return safe(() => audioImpl.bellNote(...a)); },
  hush(...a) { return safe(() => audioImpl.hush(...a)); },
  get raw() { return audioImpl.__mod || null; },
};
function safe(f) { try { return f(); } catch (e) { console.warn('[audio]', e); } }

// ---------- battle-owned data ----------
// D.CHARS, D.initChar, D.computeStats, D.grantXp, D.CARILLON, D.buyNode, D.SKILLS, D.ITEMS, D.useItem, D.equip, D.SHOPS ...
export const D = {};
const DATA_FILES = ['chars', 'skills', 'items', 'carillon', 'enemies', 'encounters'];
const loaded = {};

// Dynamic import with retries. A failed module fetch is memoised by URL, so each retry adds a
// cache-busting query; backoff 250 ms, 500 ms, 1 s, 2 s.
export const failed = new Set();
async function tryImport(path, tries = 5) {
  for (let i = 0; i < tries; i++) {
    try { return await import(i ? `${path}${path.includes("?") ? "&" : "?"}retry=${i}-${Date.now()}` : path); }
    catch (e) { if (i < tries - 1) await new Promise(r => setTimeout(r, 250 * 2 ** i)); }
  }
  failed.add(path);
  return null;
}

export async function loadArt() {
  const files = ['portraits', 'figures', 'backdrops', 'fx'];
  await Promise.all(files.map(async f => {
    const m = await tryImport(`../art/${f}.js`);
    if (!m) { console.warn(`[deps] art/${f}.js unavailable`); return; }
    for (const [k, v] of Object.entries(m)) if (v != null) A[k] = v;
  }));
}

export async function loadAudio() {
  const m = await tryImport('../audio/audio.js');
  if (m && m.audio) { Object.assign(audioImpl, m.audio); audioImpl.__mod = m.audio;
    // keep method `this` bound to the real object
    for (const k of ['init', 'music', 'sfx', 'setVolumes', 'bellNote', 'hush'])
      if (typeof m.audio[k] === 'function') audioImpl[k] = m.audio[k].bind(m.audio);
  }
}

// (Re)load battle data. Files that failed earlier are tried again each call.
export async function loadData() {
  await Promise.all(DATA_FILES.map(async f => {
    if (loaded[f]) return;
    const m = await tryImport(`../data/${f}.js`);
    if (!m) return;
    loaded[f] = true;
    for (const [k, v] of Object.entries(m)) if (k !== 'default' && v != null) D[k] = v;
  }));
  return D;
}
export const hasData = f => !!loaded[f];
