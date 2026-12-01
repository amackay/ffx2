// Seven Bells North — tiny music notation + harmony helpers. Pure functions, no WebAudio.
// A "line" is { ev: [{ t, n:[midi...], d, v }], len } with t/d/len in beats.

const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function nm(s) {
  const m = /^([A-G])(#|b)?(-?\d)$/.exec(s);
  if (!m) throw new Error('bad note ' + s);
  return 12 * (+m[3] + 1) + PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}
const NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
export const nn = (m) => NAMES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);

// N("A4:2 E5:1@0.8 r:1 | D4+F#4:4") — tokens: note[+note...]:beats[@vel]; 'r' = rest; '|' = bar (ignored).
// Duration carries forward when omitted ("A4:1 B4 C5" = three crotchets).
export function N(str, defVel = 1) {
  const ev = []; let t = 0, d = 1;
  for (const tok of str.trim().split(/\s+/)) {
    if (!tok || tok === '|') continue;
    const m = /^([^:@]+)(?::([\d.\/]+))?(?:@([\d.]+))?$/.exec(tok);
    if (!m) throw new Error('bad token ' + tok);
    if (m[2]) d = m[2].includes('/') ? m[2].split('/').reduce((a, b) => a / b) : +m[2];
    const v = m[3] ? +m[3] : defVel;
    if (m[1] !== 'r') ev.push({ t, n: m[1].split('+').map(nm), d, v });
    t += d;
  }
  return { ev, len: t };
}
export const rest = (len) => ({ ev: [], len });
export function cat(...lines) {
  const ev = []; let t = 0;
  for (const l of lines) { for (const e of l.ev) ev.push({ ...e, t: e.t + t }); t += l.len; }
  return { ev, len: t };
}
export const rep = (l, k) => cat(...Array(k).fill(l));
export const tr = (l, s) => ({ len: l.len, ev: l.ev.map((e) => ({ ...e, n: e.n.map((x) => x + s) })) });
export const vel = (l, k) => ({ len: l.len, ev: l.ev.map((e) => ({ ...e, v: e.v * k })) });
export const aug = (l, k) => ({ len: l.len * k, ev: l.ev.map((e) => ({ ...e, t: e.t * k, d: e.d * k })) });
// keep only events whose start lies in [a,b) (beats), shifted to 0
export const slice = (l, a, b) => ({ len: b - a, ev: l.ev.filter((e) => e.t >= a && e.t < b).map((e) => ({ ...e, t: e.t - a })) });
// stack lines in parallel (one part)
export function par(...lines) {
  return { len: Math.max(...lines.map((l) => l.len)), ev: lines.flatMap((l) => l.ev).sort((x, y) => x.t - y.t) };
}

// ---------------------------------------------------------------- scales & the leitmotif
export const SCALE = {
  major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], harmonic: [0, 2, 3, 5, 7, 8, 11],
  dorian: [0, 2, 3, 5, 7, 9, 10], mixolydian: [0, 2, 4, 5, 7, 9, 10], lydian: [0, 2, 4, 6, 7, 9, 11],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
};
export function degree(tonic, scale, d) {
  const s = SCALE[scale] || scale;
  const o = Math.floor(d / 7), i = ((d % 7) + 7) % 7;
  return tonic + 12 * o + s[i];
}

// THE SEVEN BELLS. The leitmotif is the seven great bells rung in the order of the Bell Road,
// First to Last. In D major: A4 E5 D5 F#5 C#5 B4 G4 — every note of the scale exactly once,
// a rising open fifth then a long falling answer that comes to rest on the subdominant: the
// tune never reaches the tonic. (Only in "ending" does it finally step down to F# and D.)
// As scale degrees (0 = tonic) with octave placement:
export const MOTIF_DEG = [4, 8, 7, 9, 6, 5, 3];
export const BELL_TONIC = 62; // D4
export const BELLS = MOTIF_DEG.map((d) => degree(BELL_TONIC, 'major', d)); // [69,76,74,78,73,71,67]

// motif(tonic, scale, durs, opts) -> line. durs: array (7) or number. opts.skip: indices to omit
// (rests in their place), opts.inv: melodic inversion about the first note, opts.oct: octave shift,
// opts.only: [a,b) slice of the motif notes, opts.v: velocity or array of velocities.
export function motif(tonic, scale, durs, o = {}) {
  let degs = MOTIF_DEG.slice();
  if (o.inv) degs = degs.map((d) => 2 * degs[0] - d);
  if (o.retro) degs = degs.reverse();
  const [a, b] = o.only || [0, 7];
  const ev = []; let t = 0;
  for (let i = a; i < b; i++) {
    const d = Array.isArray(durs) ? durs[i - a] ?? durs[durs.length - 1] : durs;
    const v = Array.isArray(o.v) ? o.v[i - a] ?? 1 : o.v ?? 1;
    if (!(o.skip && o.skip.includes(i))) {
      const n = [degree(tonic, scale, degs[i]) + 12 * (o.oct || 0)];
      if (o.dbl) n.push(n[0] + o.dbl);
      if (o.organum) { // perfect fifth below if it is in the mode, else a perfect fourth below
        const s = SCALE[scale] || scale, pc = (x) => (((x - tonic) % 12) + 12) % 12;
        n.push(s.includes(pc(n[0] - 7)) ? n[0] - 7 : n[0] - 5);
      }
      ev.push({ t, n, d: o.hold ? d * o.hold : d, v });
    }
    t += d;
  }
  return { ev, len: t };
}

// ---------------------------------------------------------------- chords
const QUAL = {
  '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], sus4: [0, 5, 7],
  sus2: [0, 2, 7], 5: [0, 7], add9: [0, 4, 7, 14], madd9: [0, 3, 7, 14], m9: [0, 3, 7, 10, 14],
  maj9: [0, 4, 7, 11, 14], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9], dim: [0, 3, 6], '7sus4': [0, 5, 7, 10],
  aug: [0, 4, 8], m7b5: [0, 3, 6, 10], 9: [0, 4, 7, 10, 14], mmaj7: [0, 3, 7, 11], '5add9': [0, 7, 14], dim7: [0, 3, 6, 9], '7b9': [0, 4, 7, 10, 13],
};
export function chord(sym) {
  const m = /^([A-G](?:#|b)?)([^/]*)(?:\/([A-G](?:#|b)?))?$/.exec(sym);
  if (!m || !(m[2] in QUAL)) throw new Error('bad chord ' + sym);
  const r = nm(m[1] + '0') - 12;
  const iv = QUAL[m[2]];
  return { sym, root: ((r % 12) + 12) % 12, iv, bass: m[3] ? ((nm(m[3] + '0') % 12) + 12) % 12 : ((r % 12) + 12) % 12 };
}
// prog("D:4 A/C#:4 Bm:2 G:2 r:4") -> { ch:[{t,d,c}], len }
export function prog(str) {
  const ch = []; let t = 0, d = 4;
  for (const tok of str.trim().split(/\s+/)) {
    if (!tok || tok === '|') continue;
    const [s, dd] = tok.split(':');
    if (dd) d = +dd;
    if (s !== 'r') ch.push({ t, d, c: chord(s) });
    t += d;
  }
  return { ch, len: t };
}
const inRange = (pc, lo) => lo + ((((pc - lo) % 12) + 12) % 12); // lowest midi >= lo with pitch class pc

// sustained chords, smoothly voice-led inside [lo, hi]
export function padLine(p, o = {}) {
  const lo = o.lo ?? 52, hi = o.hi ?? 71;
  let center = (lo + hi) / 2;
  const ev = [];
  for (const { t, d, c } of p.ch) {
    const pcs = [...new Set(c.iv.map((i) => (c.root + i) % 12))];
    const notes = [];
    for (const pc of pcs) {
      let best = null;
      for (let m = inRange(pc, lo); m <= hi; m += 12) if (best === null || Math.abs(m - center) < Math.abs(best - center)) best = m;
      if (best !== null && !notes.includes(best)) notes.push(best);
    }
    notes.sort((a, b) => a - b);
    center = center * 0.5 + (notes.reduce((a, b) => a + b, 0) / notes.length) * 0.5;
    ev.push({ t, n: notes, d: d * (o.hold ?? 1), v: o.v ?? 1 });
  }
  return { ev, len: p.len };
}
// pattern tokens: R (bass/root), 3, 5, 7, 8 (octave root), 10 (third up an octave), 'r'; each "tok:beats"
function chordTone(c, tok, lo) {
  const root = inRange(c.bass, lo);
  const rr = inRange(c.root, lo);
  const iv = c.iv;
  switch (tok) {
    case 'R': return root;
    case '8': return root + 12;
    case '3': return rr + (iv[1] ?? 4) + (rr + (iv[1] ?? 4) < root ? 12 : 0);
    case '5': return rr + (iv[2] ?? iv[1]) + (rr + (iv[2] ?? iv[1]) <= root ? 12 : 0);
    case '7': return rr + (iv[3] ?? 12) + (rr + (iv[3] ?? 12) <= root ? 12 : 0);
    case '10': return rr + (iv[1] ?? 4) + 12 + (rr < root ? 12 : 0);
    case '-5': return rr + (iv[2] ?? 7) - 12 + (rr < root ? 12 : 0);
    default: return root;
  }
}
export function bassLine(p, pattern, o = {}) {
  const lo = o.lo ?? 38;
  const pat = pattern.trim().split(/\s+/).map((s) => { const [k, b] = s.split(':'); return { k, b: +b }; });
  const ev = [];
  for (const { t, d, c } of p.ch) {
    let x = 0, i = 0;
    while (x < d - 1e-6) {
      const { k, b } = pat[i % pat.length];
      const dur = Math.min(b, d - x);
      if (k !== 'r') ev.push({ t: t + x, n: [chordTone(c, k, lo)], d: dur, v: (o.v ?? 1) * (i % pat.length === 0 ? 1 : 0.85) });
      x += b; i++;
    }
  }
  return { ev, len: p.len };
}
// arpeggio: indexes into the chord's tones stacked upward from the root (>= lo). '-' = rest.
export function arpLine(p, pattern, step, o = {}) {
  const lo = o.lo ?? 50;
  const pat = pattern.trim().split(/\s+/);
  const ev = [];
  for (const { t, d, c } of p.ch) {
    const r = inRange(c.root, lo);
    const pcs = [...new Set(c.iv.map((i) => i % 12))].sort((a, b) => a - b);
    const tones = [];
    for (let k = 0; k < 4; k++) for (const i of pcs) tones.push(r + i + 12 * k);
    const n = Math.round(d / step);
    for (let i = 0; i < n; i++) {
      const s = pat[i % pat.length];
      if (s === '-') continue;
      const acc = s.endsWith('!');
      ev.push({ t: t + i * step, n: [tones[parseInt(s, 10)]], d: step * (o.hold ?? 1), v: (o.v ?? 1) * (acc ? 1.25 : i % pat.length === 0 ? 1 : 0.8) });
    }
  }
  return { ev, len: p.len };
}
// a rhythm on one pitch (percussion): "x..x..x." per step; x=1, X=accent, o=soft
export function hits(str, step, midi = 60, v = 1) {
  const ev = []; let i = 0;
  for (const ch of str.replace(/\s|\|/g, '')) {
    if (ch !== '.') ev.push({ t: i * step, n: [midi], d: step, v: v * (ch === 'X' ? 1.3 : ch === 'o' ? 0.55 : 1) });
    i++;
  }
  return { ev, len: i * step };
}

// transpose a progression by s semitones
export function trProg(p, s) {
  const m = (x) => (((x + s) % 12) + 12) % 12;
  return { len: p.len, ch: p.ch.map((x) => ({ ...x, c: { ...x.c, root: m(x.c.root), bass: m(x.c.bass) } })) };
}
// join progressions end to end
export function catProg(...ps) {
  const ch = []; let t = 0;
  for (const p of ps) { for (const x of p.ch) ch.push({ ...x, t: x.t + t }); t += p.len; }
  return { ch, len: t };
}
// rhythmic chord stabs: pattern like "x - x x" with one char-token per step
export function compLine(p, pattern, step, o = {}) {
  const pv = padLine(p, o);
  const pat = pattern.trim().split(/\s+/);
  const ev = [];
  for (const e of pv.ev) {
    const n = Math.round(e.d / (o.hold ?? 1) / step);
    for (let i = 0; i < n; i++) {
      const k = pat[i % pat.length];
      if (k === '-') continue;
      ev.push({ t: e.t + i * step, n: e.n, d: o.len ?? step * 0.8, v: (o.v ?? 1) * (k === 'X' ? 1.2 : k === 'o' ? 0.6 : 1) });
    }
  }
  return { ev, len: p.len };
}

// Change-ringing: "plain hunt" on the bells (as a tower rings them). Starting from `rounds` (the motif
// order), each row is rung in full; between rows, adjacent pairs swap — alternately (1-2, 3-4, 5-6)
// and (2-3, 4-5, 6-7) — so every bell "hunts" up and down the row. Fills `len` beats at `step`.
export function ringing(rounds, len, step, o = {}) {
  let row = rounds.slice(); const ev = []; let t = 0, k = 0, swap = 0;
  while (t < len - 1e-6) {
    const n = row[k];
    ev.push({ t, n: [n + (o.tr || 0)], d: step * (o.hold ?? 1), v: (o.v ?? 1) * (k === 0 ? 1.15 : 0.85 + 0.1 * ((k + 1) % 2)) });
    t += step; k++;
    if (k === row.length) {
      k = 0; const r = row.slice();
      for (let i = swap; i + 1 < r.length; i += 2) [r[i], r[i + 1]] = [r[i + 1], r[i]];
      row = r; swap = 1 - swap;
      if (o.gap) t += o.gap; // optional pause between rows ("handstroke gap")
    }
  }
  return { ev: ev.filter((e) => e.t < len - 1e-6), len };
}
