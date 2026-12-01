// Game state, settings, save/load.
import { D } from './deps.js';
import { seed } from './rng.js';

export const MEN = ['hal', 'jas', 'ilyas', 'lucan'];
export const HEROES = ['orrin', ...MEN];

function freshState() {
  return {
    chapter: 0, area: 'caldmere', x: 120, flags: {}, aff: { hal: 0, jas: 0, ilyas: 0, lucan: 0 }, route: null,
    party: ['orrin', 'hal'],
    chars: {},
    inv: { tonic: 3 }, coin: 0, cleared: {}, opened: {}, seen: {}, log: [], playMs: 0, seedN: 1,
  };
}

export const G = freshState();

// Can this browser keep saves at all? (localStorage access throws when storage is blocked, e.g. Safari with
// "Block All Cookies", some private / embedded modes.) Everything still runs without it; the title says so.
export const storageOK = (() => { try { const k = 'sbn.probe'; localStorage.setItem(k, '1'); localStorage.removeItem(k); return true; } catch (e) { return false; } })();

const SETTINGS_KEY = 'sbn.settings.v1';
export const settings = { textSpeed: 1, battleSpeed: 1, music: 0.7, sfx: 0.8, auto: false, skipRead: false, difficulty: 'standard' };
try { Object.assign(settings, JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}')); } catch (e) { /* ignore */ }
export function saveSettings() { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) { /* ignore */ } }

export function makeChar(id, lv = 1) {
  let c = null;
  try { if (D.initChar) c = D.initChar(id, lv); } catch (e) { console.warn('[state] initChar failed', e); }
  if (!c) {
    const base = D.CHARS && D.CHARS[id];
    c = { lv, xp: 0, chimes: 0, nodes: [], hp: base?.base?.hp ?? 100, mp: base?.base?.mp ?? 20,
      weapon: base?.weapon ?? null, charm: null, res: 0 };
  }
  return c;
}

export function ensureChars() {
  for (const id of G.party) if (!G.chars[id]) G.chars[id] = makeChar(id, avgLevel());
}
function avgLevel() {
  const lv = Object.values(G.chars).map(c => c.lv || 1);
  return lv.length ? Math.max(1, Math.round(lv.reduce((a, b) => a + b, 0) / lv.length)) : 1;
}

export function newGame() {
  const f = freshState();
  for (const k of Object.keys(G)) delete G[k];
  Object.assign(G, f);
  G.seedN = (Math.random() * 1e9) | 0;
  seed(G.seedN);
  G.flags.met_hal = true;
  G.chars.orrin = makeChar('orrin', 1);
  G.chars.hal = makeChar('hal', 2);
  ensureChars();
}

// ---------- helpers ----------
export const flag = k => !!G.flags[k];
export function setFlag(k, v = true) { G.flags[k] = v; }
export function addAff(who, n) { if (who in G.aff) G.aff[who] = (G.aff[who] || 0) + n; }
export function bond(who) { const a = G.aff[who] || 0; return a >= 9 ? 3 : a >= 6 ? 2 : a >= 3 ? 1 : 0; }
export const joined = who => G.party.includes(who);

export function join(who) {
  if (!G.party.includes(who)) G.party.push(who);
  G.flags['met_' + who] = true;
  if (!G.chars[who]) {
    let lv = avgLevel();
    try { if (D.joinLevel) lv = D.joinLevel(G); } catch (e) { /* */ }
    G.chars[who] = makeChar(who, lv);
  }
}
export function leave(who) { G.party = G.party.filter(p => p !== who); }

export function maxStats(id) {
  try { if (D.computeStats) { const s = D.computeStats(id, G); if (s) return s; } } catch (e) { /* fall through */ }
  const c = G.chars[id] || {}; return { mhp: Math.max(c.hp || 100, 100), mmp: Math.max(c.mp || 20, 20), str: 10, mag: 10, def: 10, res: 10, spd: 10, skills: [] };
}
export function healAll() {
  for (const id of Object.keys(G.chars)) {
    const s = maxStats(id), c = G.chars[id];
    c.hp = s.mhp; c.mp = s.mmp;
  }
}

// ---------- save / load ----------
const SAVE_PREFIX = 'sbn.save.v1.';
export const SLOTS = ['auto', '1', '2', '3'];
export let areaNameOf = id => id; // set by main once areas are known
export function setAreaNamer(f) { areaNameOf = f; }

export function save(slot) {
  try {
    const data = JSON.parse(JSON.stringify(G));
    if (data.log.length > 300) data.log = data.log.slice(-300);
    const meta = { chapter: G.chapter, area: G.area, areaName: areaNameOf(G.area), playMs: G.playMs, time: Date.now(),
      party: G.party.slice(), lv: G.chars.orrin?.lv || 1 };
    localStorage.setItem(SAVE_PREFIX + slot, JSON.stringify({ v: 1, meta, G: data }));
    return true;
  } catch (e) { console.warn('[save] failed', e); return false; }
}
export function autosave() { return save('auto'); }
export function readSlot(slot) {
  try { const raw = localStorage.getItem(SAVE_PREFIX + slot); if (!raw) return null; const d = JSON.parse(raw); return d && d.v === 1 ? d : null; }
  catch (e) { return null; }
}
export function load(slot) {
  const d = readSlot(slot); if (!d) return false;
  const f = freshState();
  for (const k of Object.keys(G)) delete G[k];
  Object.assign(G, f, d.G);
  G.aff = Object.assign({ hal: 0, jas: 0, ilyas: 0, lucan: 0 }, d.G.aff);
  seed((G.seedN ^ (G.playMs | 0)) >>> 0);
  ensureChars();
  return true;
}
export function deleteSlot(slot) { try { localStorage.removeItem(SAVE_PREFIX + slot); } catch (e) { /* ignore */ } }
export function hasSave() { return SLOTS.some(s => readSlot(s)); }
export function latestSlot() {
  let best = null, t = -1;
  for (const s of SLOTS) { const d = readSlot(s); if (d && d.meta.time > t) { t = d.meta.time; best = s; } }
  return best;
}
// "12 min", "1 h 05 min"; empty under a minute (callers drop empty fields)
export function fmtTime(ms) {
  const m = Math.floor((ms || 0) / 60000), h = Math.floor(m / 60);
  if (m < 1) return '';
  return h ? `${h} h ${String(m % 60).padStart(2, '0')} min` : `${m} min`;
}
export function snapshot() { return JSON.stringify(G); }
export function restore(snap) {
  const d = JSON.parse(snap);
  for (const k of Object.keys(G)) delete G[k];
  Object.assign(G, d);
}
