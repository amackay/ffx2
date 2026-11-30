// Persistent meta-save (across all playthroughs; never touched by New Game or the save slots).
// localStorage 'sbn.meta.v1' = {v, routes:[...], cgs:[...], tracks:[...], names:[n...], endings:n, lines:'<base64 u32 hashes>'}
const KEY = 'sbn.meta.v1';
const MAX_LINES = 24000;           // ~96 KB of hashes, ~128 KB base64

export const meta = { routes: [], cgs: [], tracks: [], names: [], endings: 0 };
let lines = new Set();
let dirty = false, timer = 0;

function b64ToSet(s) {
  const out = new Set();
  if (!s) return out;
  try {
    const bin = atob(s), u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    const v = new Uint32Array(u.buffer, 0, Math.floor(u.length / 4));
    for (const x of v) out.add(x);
  } catch (e) { /* corrupt: start over */ }
  return out;
}
function setToB64(set) {
  const arr = [...set].slice(-MAX_LINES);
  const u = new Uint8Array(new Uint32Array(arr).buffer);
  let bin = '';
  for (let i = 0; i < u.length; i += 0x8000) bin += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
  return btoa(bin);
}

(function loadMeta() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (d && d.v === 1) {
      for (const k of ['routes', 'cgs', 'tracks', 'names']) if (Array.isArray(d[k])) meta[k] = d[k];
      meta.endings = d.endings | 0;
      lines = b64ToSet(d.lines);
    }
  } catch (e) { /* ignore */ }
})();

function flush() {
  clearTimeout(timer);
  if (!dirty) return; dirty = false;
  // merge with whatever is stored (another tab may have added keepsakes meanwhile)
  try {
    const d = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (d && d.v === 1) {
      for (const k of ['routes', 'cgs', 'tracks', 'names']) if (Array.isArray(d[k])) for (const v of d[k]) if (!meta[k].includes(v)) meta[k].push(v);
      meta.endings = Math.max(meta.endings, d.endings | 0);
      for (const h of b64ToSet(d.lines)) lines.add(h);
    }
  } catch (e) { /* ignore */ }
  try { localStorage.setItem(KEY, JSON.stringify({ v: 1, ...meta, lines: setToB64(lines) })); } catch (e) { /* storage full or blocked */ }
}
export function saveMeta(now = false) {
  dirty = true;
  clearTimeout(timer);
  if (now) flush(); else timer = setTimeout(flush, 1500);
}
// only writes when something changed (never clobbers the store with an untouched copy)
window.addEventListener('pagehide', flush);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });

const add = (k, v) => { if (v == null || meta[k].includes(v)) return false; meta[k].push(v); saveMeta(); return true; };
export const markCg = id => add('cgs', id);
export const markTrack = id => add('tracks', id);
export const markName = n => add('names', +n);
export function markEnding(route) {
  meta.endings++;
  add('routes', route || 'none');
  saveMeta(true);
}
export const hasAnything = () => meta.routes.length > 0 || meta.cgs.length > 0 || meta.names.length > 0;

// ---------- read text ----------
export function lineHash(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export const lineSeen = text => lines.has(lineHash(text));
export function markLine(text) {
  const h = lineHash(text);
  if (lines.has(h)) return;
  lines.add(h);
  if (lines.size > MAX_LINES) lines = new Set([...lines].slice(-MAX_LINES));
  saveMeta();
}
