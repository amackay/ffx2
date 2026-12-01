// Seven Bells North — the score, composed as data.
// Lines are built with the notation helpers in theory.js; parts name a voice from voices.js.
// Beat = quarter note unless a track says otherwise (camp: eighths in 12/8; battle: eighths in 7/8).
import { N, cat, rep, tr, vel, aug, par, rest, slice, motif, prog, padLine, bassLine, arpLine, hits, trProg, catProg, compLine, ringing, BELLS } from './theory.js';

const D4 = 62;
const P = (v, line, vol, o = {}) => ({ v, line, vol, ...o });

// ============================================================== TITLE — D major, 4/4, 66 bpm, 20 bars
// Bars 1–8: an open D–A drone, the seven bells rung plainly, a lonely answer on the flute.
// Bars 9–16: warm — the motif sung over D Bm A G | D/F# G Em7 A, harp and bass enter.
// Bars 17–20: the bells again, harmonised; the phrase ends on G (IV) and the loop falls home to D.
function title() {
  const pA = prog('D5:16 D5add9:16');
  const pB = prog('D:4 Bm:4 A:4 G:4 D/F#:4 G:4 Em7:4 Asus4:2 A:2 D:4 Bm:4 A:4 G:4');
  const bells = cat(
    motif(D4, 'major', [2, 2, 2, 2, 2, 2, 4]),
    N('r:8 A5:2@0.5 E6:6@0.45'),
    rest(32),
    motif(D4, 'major', [2, 2, 2, 2, 2, 2, 4], { v: 0.85 }),
  );
  const flute = cat(
    rest(16),
    N('F#4:3 G4:1 A4:2 B4:1 A4:1 F#4:2 E4:2 E4:4', 0.8),
    N('A4:1 E5:3 D5:1 F#5:3 C#5:2 B4:2 G4:4 F#4:1 A4:1 D5:2 B4:1 D5:1 G5:2 F#5:2 E5:1 D5:1 E5:4'),
    rest(16),
  );
  return {
    bpm: 66, delay: 1.5,
    parts: [
      P('bell', bells, 0.9, { rev: 0.55, dly: 0.2, lead: 1 }),
      P('flute', flute, 0.85, { rev: 0.45, dly: 0.12, lead: 1 }),
      P('pad', cat(padLine(pA, { lo: 50, hi: 64 }), padLine(pB, { lo: 55, hi: 71 })), 0.7, { rev: 0.5, o: { cut: 1100 } }),
      P('harp', cat(rest(32), arpLine(pB, '0 2 1 3 2 4 3 1', 0.5, { lo: 50, v: 0.8 })), 0.6, { rev: 0.4, pan: -0.25 }),
      P('bass', cat(N('D2:16 D2:16', 0.6), bassLine(pB, 'R:4', { lo: 35, v: 0.8 })), 0.68, { rev: 0.1 }),
    ],
  };
}

// ============================================================== ROAD_FENS — E dorian, 4/4, 92 bpm, 24 bars
// A walking tune in the mist. A: flute tune (opens with the motif's dorian shape, B F# E G...).
// B: the bells ring the dorian motif whole (B F# E G D C# A) over Em C G A, flute answers.
// A': the tune on plucked harp with the flute holding a high line. Gentle frame-drum pulse.
function road_fens() {
  const pA = prog('Em:4 A:4 Em:4 A:4 Cmaj7:4 D:4 Em:4 Bm:4');
  const pB = prog('Em:4 C:4 G:4 A:4 Cmaj7:4 D:4 Am7:4 B7:4');
  const tune = N('B4:1 F#5:2 E5:1 | G5:1 F#5:1 E5:1 C#5:1 | D5:1.5 E5:.5 B4:2 | C#5:1 E5:1 A4:2 | G4:1 B4:1 E5:1.5 D5:.5 | F#5:2 A5:1 F#5:1 | E5:1 D5:1 B4:1 G4:1 | F#4:3 r:1');
  const answer = N('r:16 E5:1.5 D5:.5 B4:2 | A4:1 B4:1 D5:2 | C5:1.5 B4:.5 A4:1 G4:1 | F#4:1 A4:1 D#5:2');
  const bellsB = cat(motif(64, 'dorian', [2, 2, 4, 2, 2, 2, 2], {}), rest(16));
  const high = N('B5:8 A5:8 G5:8 F#5:8', 0.5);
  const p3 = { ch: [...pA.ch, ...pB.ch.map((c) => ({ ...c, t: c.t + 32 })), ...pA.ch.map((c) => ({ ...c, t: c.t + 64 }))], len: 96 };
  return {
    bpm: 92, delay: 0.75,
    parts: [
      P('flute', cat(tune, answer, rest(32)), 0.85, { rev: 0.4, dly: 0.15, lead: 1 }),
      P('flute', cat(rest(64), high), 0.5, { rev: 0.5, pan: 0.3, o: { vib: 0.004 } }),
      P('bell', cat(rest(32), bellsB, rest(32)), 0.75, { rev: 0.55, dly: 0.2, lead: 1 }),
      P('harp', cat(rest(64), tune), 0.9, { rev: 0.35, pan: -0.15, o: { decay: 1.6 } }),
      P('harp', arpLine(p3, '0 - 3 - 1 - 2 -', 0.5, { lo: 52, v: 0.7 }), 0.45, { rev: 0.35, pan: -0.35 }),
      P('pad', padLine(p3, { lo: 55, hi: 69 }), 0.55, { rev: 0.5, o: { cut: 900, att: 1.2 } }),
      P('bass', bassLine(p3, 'R:1.5 R:.5 5:2', { lo: 36, v: 0.75 }), 0.75, { rev: 0.05, o: { pluck: 1.2 } }),
      P('drum', rep(hits('X.......o.......', 0.25), 24), 0.5, { rev: 0.2 }),
      P('shaker', rep(hits('.x.x.x.o', 0.5), 24), 0.35, { rev: 0.15, pan: 0.3 }),
    ],
  };
}

// ============================================================== CAMP — C major, 12/8 (beat = eighth), 168 bpm, 16 bars
// Firelight. Guitar-like plucks rock in 12/8. Bars 1–8 a hummed voice sings the motif softly
// in C (G D C E B A F) and lets it settle on F; bars 9–16 the flute answers, higher, tender.
function camp() {
  const p = prog('C:12 Em/B:12 Am:12 F:12 C/G:12 F:12 Dm7:12 G:12 C:12 Am:12 F:12 G:12 Em:12 Am:12 Dm7:12 Gsus4:6 G:6');
  const hum = cat(
    motif(60, 'major', [3, 6, 3, 12, 6, 6, 12]),
    N('E5:3 G5:6 E5:3 | D5:3 C5:3 A4:6 | C5:3 D5:3 F5:3 E5:3 | D5:12'),
  );
  const fl = N('G5:6 E5:3 C5:3 | A5:6 E5:6 | F5:3 E5:3 D5:3 C5:3 | D5:9 r:3 | B4:3 E5:6 G5:3 | A5:6 G5:3 E5:3 | F5:3 A5:3 G5:3 F5:3 | D5:6 B4:6');
  return {
    bpm: 168, delay: 3,
    parts: [
      P('voice', cat(tr(hum, -12), rest(96)), 1.0, { rev: 0.5, lead: 1, o: { cut: 800 } }),
      P('flute', cat(rest(96), fl), 0.75, { rev: 0.5, dly: 0.15, lead: 1 }),
      P('harp', arpLine(p, '0 3 2 4 1 3 0 3 2 4 1 3', 1, { lo: 48, v: 0.85 }), 0.65, { rev: 0.35, pan: -0.2, o: { guitar: 1, decay: 1.4 } }),
      P('bass', bassLine(p, 'R:6 5:6', { lo: 36, v: 0.7 }), 0.7, { rev: 0.1, o: { pluck: 2 } }),
      P('pad', padLine(p, { lo: 57, hi: 72 }), 0.35, { rev: 0.6, o: { wave: 'triangle', cut: 1200 } }),
    ],
  };
}

// ============================================================== BATTLE — D minor, 7/8 (2+2+3, beat = eighth), 300 bpm, 32 bars
// A: bells strike the motif in minor (A E D F C Bb G) as hits; flute+pluck answer.
// B: the running tune. C: break — the motif and its inversion over a thinned groove. A2: return, fuller.
// D (contrast, 16 bars): relative major, half-time, a long-breathed flute song over rippling harp —
// the fight's second wind. T (turnaround, 4 bars): the motif whirls in harmonic minor over Gm–A
// while stabs and snare build back into A.
function battle() {
  const pA = prog('Dm:7 F:7 Gm:7 C:7 Dm:7 Bb:7 Gm:7 A:7');
  const pB = prog('Bb:7 C:7 Am:7 Dm:7 Gm:7 C:7 F:7 A:7');
  const pC = prog('Dm:7 F:7 Gm:7 Gm:7 Dm:7 F:7 Gm:7 A:7');
  const pD = prog('Bb:7 C:7 F:7 F:7 Bb:7 C:7 Dm:7 Dm:7 Gm:7 Am:7 Bb:7 C:7 Gm:7 Am:7 Bb:7 A:7');
  const pT = prog('Gm:7 Gm:7 A:7 A7:7');
  const all = catProg(pA, pB, pC, pA, pD, pT);
  const bellA = cat(motif(D4, 'minor', [2, 2, 3, 2, 2, 3, 7]), rest(7), rest(28));
  const leadA = cat(rest(28), N('D5:1 E5:1 F5:2 A5:3 | Bb5:2 A5:2 F5:3 | G5:1 F5:1 E5:2 D5:3 | C#5:2 E5:2 A5:3'));
  const leadB = N('F5:2 D5:2 F5:3 | G5:2 E5:2 C5:3 | E5:1 F5:1 G5:2 A5:3 | F5:2 E5:2 D5:3 | Bb5:2 A5:2 G5:3 | G5:1 F5:1 E5:2 C5:3 | F5:2 A5:2 C6:3 | E5:2 C#5:2 A4:3');
  const leadD = N('F5:4 D5:3 | E5:4 G5:3 | A5:7 | C6:2 A5:2 F5:3 | D6:4 C6:3 | G5:2 E5:2 C6:3 | A5:4 F5:3 | D5:7 | ' +
    'G5:4 Bb5:3 | A5:4 C6:3 | D6:4 Bb5:3 | C6:7 | Bb5:2 A5:2 G5:3 | A5:2 G5:2 E5:3 | F5:4 D5:3 | E5:2 C#5:2 A4:3', 0.9);
  const bellC = cat(motif(D4, 'minor', [2, 2, 3, 2, 2, 3, 14]), motif(D4, 'minor', [2, 2, 3, 2, 2, 3, 7], { inv: 1, oct: 1 }), rest(7));
  const whirl = cat(motif(D4, 'harmonic', 1, { v: 0.7 }), motif(D4, 'harmonic', 1, { v: 0.8 }), motif(D4, 'harmonic', 1, { oct: 1, v: 0.9 }), motif(D4, 'harmonic', 1, { oct: 1 }));
  const lead = cat(leadA, leadB, rest(56), leadA, rest(140));
  const bells = cat(bellA, rest(56), bellC, vel(bellA, 1.1), rest(112), whirl);
  const groove = { kick: hits('X...x..', 1), snare: hits('..x...X', 1), hat: hits('XoXoXoo', 1), drum: hits('.......', 1) };
  const brk = { kick: rep(hits('X......', 1), 8), snare: rep(hits('.......', 1), 8), hat: rep(hits('x.o.x.o', 1), 8), drum: rep(hits('.......', 1), 8) };
  const half = { kick: rep(hits('X......', 1), 16), snare: rep(hits('.......', 1), 16), hat: rep(hits('o.x.o.x', 1), 16), drum: rep(hits('....X.o', 1), 16) };
  const turn = { kick: rep(hits('X..X..X', 1), 4), snare: cat(hits('..x...x', 1), hits('x.x.x.x', 1), hits('xxxxxxx', 1), hits('XXXXXXX', 1)), hat: rep(hits('xxxxxxx', 1), 4), drum: hits('.....................XoXoXoX', 1) };
  const dr = (k) => cat(rep(groove[k], 8), rep(groove[k], 8), brk[k], rep(groove[k], 8), half[k], turn[k]);
  const stabs = (pp) => padLine(pp, { lo: 57, hi: 72, hold: 2 / 7 });
  const ramp = compLine(pT, 'x', 1, { lo: 57, hi: 72, len: 0.6 });
  ramp.ev.forEach((e) => { e.v = 0.45 + 0.75 * (e.t / 28); });
  return {
    bpm: 270, delay: 3,
    parts: [
      P('bell', bells, 0.9, { rev: 0.4, dly: 0.1, lead: 1, o: { decay: 2.6, bright: 1.1 } }),
      P('flute', cat(slice(lead, 0, 224), leadD, rest(28)), 0.8, { rev: 0.25, lead: 1, o: { vib: 0.004, att: 0.02 } }),
      P('harp', cat(tr(slice(lead, 0, 224), -12), rest(140)), 0.55, { rev: 0.2, pan: 0.25, o: { guitar: 1, decay: 0.5 } }),
      P('brass', cat(stabs(pA), stabs(pB), rest(56), stabs(pA), rest(112), ramp), 0.55, { rev: 0.3, pan: -0.2 }),
      P('pad', padLine(all, { lo: 50, hi: 64 }), 0.35, { rev: 0.4, o: { cut: 900, att: 0.3 } }),
      P('bass', cat(bassLine(catProg(pA, pB, pC, pA), 'R:1 R:1 8:1 R:1 R:1 5:1 8:1', { lo: 38 }), bassLine(pD, 'R:4 5:3', { lo: 38 }), bassLine(pT, 'R:1', { lo: 38 })), 0.85, { rev: 0.05, o: { pluck: 0.5, cut: 900 } }),
      P('harp', cat(rest(112), arpLine(pC, '0 2 1 3 2 4 1', 1, { lo: 62, v: 0.7 }), rest(56), arpLine(pD, '0 3 1 4 2 3 1', 1, { lo: 57, v: 0.75 }), rest(28)), 0.45, { rev: 0.35, pan: -0.3, o: { decay: 0.9 } }),
      P('kick', dr('kick'), 0.75, { rev: 0.05 }),
      P('snare', dr('snare'), 0.55, { rev: 0.15 }),
      P('hat', dr('hat'), 0.3, { rev: 0.05, pan: 0.2 }),
      P('drum', dr('drum'), 0.45, { rev: 0.25, pan: -0.15, o: { f: 110, ring: 0.35 } }),
    ],
  };
}

// ============================================================== CALDMERE — G major, 3/4, 108 bpm, 32 bars
// Home. A folk tune over oom-pah-pah (A, A' cadencing home), then B: the bells ring the motif in G
// (D A G B F# E C) as if from the village tower, the flute answers; A' returns with a bell descant.
function caldmere() {
  const pA = prog('G:3 G/B:3 C:3 D:3 Em:3 C:3 Am7:3 D:3');
  const pA2 = prog('G:3 G/B:3 C:3 D:3 Em:3 C:3 D7:3 G:3');
  const pB = prog('D:3 G:3 Bm:3 C:3 Am:3 G/B:3 Am7:3 D:3');
  const p = catProg(pA, pA2, pB, pA2);
  const a = N('D5:1.5 E5:.5 D5:1 | B4:2 G4:1 | C5:1 E5:1 G5:1 | F#5:2 A4:1 | B4:1.5 C5:.5 B4:1 | G4:1 C5:1 E5:1 | D5:1 C5:1 A4:1 | D5:3');
  const a2 = cat(slice4(a), N('G5:1.5 F#5:.5 E5:1 | E5:1 D5:1 C5:1 | D5:1 F#5:1 A5:1 | G5:3'));
  const bAns = N('r:12 E5:1 D5:1 C5:1 | B4:1 D5:1 G5:1 | E5:2 C5:1 | D5:2 r:1');
  const bells = cat(rest(48), motif(55, 'major', [1, 2, 1, 2, 1, 2, 3], { oct: 1 }), rest(12), N('B5:3 D6:3 E6:3 F#6:3 G6:3 E6:3 F#6:3 G6:3', 0.4));
  return {
    bpm: 108, delay: 1.5,
    parts: [
      P('flute', cat(a, a2, bAns, a2), 0.85, { rev: 0.35, dly: 0.1, lead: 1, o: { vib: 0.005 } }),
      P('bell', bells, 0.8, { rev: 0.5, dly: 0.2, lead: 1, o: { decay: 3 } }),
      P('harp', arpLine(p, '0 2 1 3 2 1', 0.5, { lo: 50, v: 0.75 }), 0.55, { rev: 0.3, pan: -0.25 }),
      P('bass', bassLine(p, 'R:2 5:1', { lo: 36, v: 0.8 }), 0.75, { rev: 0.05, o: { pluck: 1.2 } }),
      P('pad', padLine(p, { lo: 55, hi: 69 }), 0.35, { rev: 0.5, o: { wave: 'triangle', cut: 1500 } }),
      P('shaker', rep(hits('o.x.x.', 0.5), 32), 0.3, { rev: 0.1, pan: 0.3 }),
    ],
  };
}
const slice4 = (l) => ({ len: 12, ev: l.ev.filter((e) => e.t < 12) });

// ============================================================== LANTHORN — D minor / F major, 3/4, 138 bpm, 40 bars
// Lamplit, waltzing, clever: the motif in D harmonic minor (A E D F C# Bb G) slips through a
// diminished seventh (C#dim7 holds C#, Bb, G at once). A | B (F major, twinkling) | C (bells take the
// tune, flute counter-line) | B | A. Pizzicato oom-pah, ticking shaker.
function lanthorn() {
  const pA = prog('Dm:3 F:1 C#dim7:2 C#dim7:3 Dm:3 F:3 Bb:3 A7:3 Dm:3');
  const pB = prog('F:3 C/E:3 Dm:3 A/C#:3 Bb:3 F/A:3 Gm7:3 A7:3');
  const p = catProg(pA, pB, pA, pB, pA);
  const a = N('A4:1 E5:1 D5:1 | F5:1 C#5:1 Bb4:1 | G4:2 E5:1 | D5:3 | C5:1 G5:1 F5:1 | D5:1 F5:1 Bb5:1 | G5:1 E5:1 C#5:1 | D5:2 r:1');
  const b = N('A5:1.5 G5:.5 F5:1 | G5:1 E5:1 C5:1 | F5:1 D5:1 A4:1 | E5:2 C#5:1 | D5:1 F5:1 Bb5:1 | A5:1 F5:1 C5:1 | Bb4:1 D5:1 F5:1 | E5:1 G5:1 C#5:1');
  const counter = N('F5:3 G5:3 E5:3 F5:3 A5:3 Bb5:3 G5:2 E5:1 F5:3', 0.7);
  return {
    bpm: 138, delay: 1,
    parts: [
      P('flute', cat(a, b, tr(counter, -12), b, a), 0.8, { rev: 0.3, dly: 0.12, lead: 1, o: { legato: 0.7, vib: 0.004 } }),
      P('bell', cat(rest(48), vel(a, 0.9), N('r:24'), rest(18), N('D6:3@0.5 D6:3@0.4')), 0.8, { rev: 0.45, dly: 0.15, lead: 1, o: { decay: 2.4 } }),
      P('harp', compLine(p, '- x x', 1, { lo: 57, hi: 70, len: 0.3, v: 0.6 }), 0.45, { rev: 0.25, pan: -0.25, o: { decay: 0.5 } }),
      P('bass', bassLine(p, 'R:1 r:2', { lo: 38 }), 0.8, { rev: 0.05, o: { pluck: 0.7 } }),
      P('pad', padLine(p, { lo: 53, hi: 67 }), 0.25, { rev: 0.5, o: { cut: 900, wave: 'triangle' } }),
      P('shaker', rep(hits('o.x.x.', 0.5), 40), 0.25, { rev: 0.1, pan: 0.35 }),
      P('harp', cat(rest(96), rep(N('A6:1@0.4 r:2 r:3 F6:1@0.3 r:2 r:3'), 2)), 0.4, { rev: 0.6, pan: 0.4, o: { decay: 1.2 } }),
    ],
  };
}

// ============================================================== STAIR — A mixolydian, 4/4, 60 bpm, 16 bars
// Thin air: open fifths in parallel (A5 G5 ... F5 C5 G5 Esus4), wind sweeping through, a high flute,
// and the motif in A mixolydian (E B A C# G F# D) chanted in parallel fifths like an old organum.
function stair() {
  const p = prog('A5:8 G5:8 A5:16 G5:8 D5:8 F5:8 G5:4 Esus4:4');
  const chant = cat(rest(16), motif(57, 'mixolydian', [4, 4, 2, 6, 4, 4, 8], { organum: 1 }), rest(16));
  return {
    bpm: 60, delay: 1.5,
    parts: [
      P('voice', chant, 0.9, { rev: 0.7, lead: 1, o: { cut: 1000, att: 0.4, rel: 1 } }),
      P('flute', cat(N('r:4 E6:3 D6:1 | B5:4 A5:4', 0.6), rest(32), N('C6:3 A5:1 F5:4 | G5:2 B5:2 A5:2 B5:2', 0.6)), 0.6, { rev: 0.7, dly: 0.3, lead: 1, o: { breath: 2.5 } }),
      P('bell', cat(N('A2:32@0.5'), N('E5:2@0.5 B5:2@0.5 A5:4@0.5 F#5:2@0.45 E5:2@0.45 D5:4@0.45'), rest(16)), 0.7, { rev: 0.7, dly: 0.25 }),
      P('pad', padLine(p, { lo: 45, hi: 60 }), 0.6, { rev: 0.6, o: { cut: 700, att: 2.5, rel: 2.5 } }),
      P('wind', N('A5:16 E6:16 B5:16 F#6:16', 0.7), 0.5, { rev: 0.4, pan: 0.3 }),
      P('wind', N('r:8 D5:16 A5:16 E5:16 r:8', 0.6), 0.45, { rev: 0.4, pan: -0.35, o: { q: 8 } }),
      P('bass', bassLine(p, 'R:8', { lo: 33, v: 0.6 }), 0.6, { rev: 0.2 }),
    ],
  };
}

// ============================================================== HUSHED — D, 4/4, 48 bpm, 16 bars
// Almost nothing. A muffled drone; the motif with notes missing, muted, as if the bells have
// forgotten their own tune — first D and C# are gone, then on the second pass only three remain.
function hushed() {
  const p = prog('D5:24 C5:8 D5:16 G5:16');
  const m1 = motif(D4, 'major', [4, 4, 4, 4, 4, 4, 8], { skip: [2, 4], v: 0.55 });
  const m2 = motif(D4, 'major', [4, 4, 4, 4, 4, 4, 8], { skip: [1, 3, 5, 6], oct: -1, v: 0.5 });
  return {
    bpm: 48, delay: 2,
    parts: [
      P('bell', cat(m1, m2), 0.8, { rev: 0.8, dly: 0.35, lead: 1, o: { bright: 0.35, hum: 0.6 } }),
      P('pad', padLine(p, { lo: 38, hi: 52 }), 0.8, { rev: 0.6, o: { cut: 320, att: 4, rel: 4 } }),
      P('voice', N('r:20 A4:12@0.4 r:20 D5:12@0.3'), 0.5, { rev: 0.9, o: { cut: 500, att: 3, rel: 3 } }),
      P('wind', N('D4:32@0.4 A3:32@0.35'), 0.35, { rev: 0.5, o: { q: 3 } }),
    ],
  };
}

// ============================================================== MOUTH — D minor, 4/4, 72 bpm, 24 bars
// Dread and resolve, building. I: low bells toll the minor motif over a D pedal and a heartbeat.
// II: bass ostinato, choir, a brass line climbing. III: full — motif in brass and bells, and at the
// last bar the harmony turns to D major (the F becomes F#): resolve. Then the dark returns.
function mouth() {
  const p1 = prog('Dm:8 Bb/D:8 Gm/D:8 Dm:4 A/C#:4');
  const p2 = prog('Dm:4 F:4 Bb:4 C:4 Gm:4 Bb:4 A:8');
  const p3 = prog('Dm:4 Bb:4 F:4 C:4 Gm:4 Bb:4 Asus4:4 D:4');
  const p = catProg(p1, p2, p3);
  const brass2 = N('A4:3 D5:1 | C5:2 A4:2 | F5:3 D5:1 | E5:2 C5:2 | D5:3 Bb4:1 | F5:2 D5:2 | E5:4 C#5:4');
  const fin = cat(motif(D4, 'minor', [2, 2, 4, 4, 4, 4, 4]), N('D5:2 E5:2 F#5:4'));
  return {
    bpm: 72, delay: 1,
    parts: [
      P('bell', cat(motif(D4, 'minor', [4, 4, 4, 4, 4, 4, 8], { oct: -1, v: 0.8 }), rest(32), vel(fin, 0.8)), 0.9, { rev: 0.6, dly: 0.15, lead: 1, o: { bright: 0.8 } }),
      P('brass', cat(rest(32), brass2, fin), 0.7, { rev: 0.45, lead: 1 }),
      P('voice', cat(rest(32), padLine(p2, { lo: 57, hi: 69, v: 0.7 }), padLine(p3, { lo: 57, hi: 72 })), 0.6, { rev: 0.6 }),
      P('pad', padLine(p, { lo: 48, hi: 60 }), 0.6, { rev: 0.5, o: { cut: 600, att: 2 } }),
      P('bass', cat(N('D2:32', 0.7), bassLine(catProg(p2, p3), 'R:.5 R:.5 8:.5 R:.5', { lo: 36, v: 0.8 })), 0.62, { rev: 0.05, o: { pluck: 0.6 } }),
      P('drum', cat(rep(hits('X...o...........', 0.25), 8), rep(hits('X...o.......X.o.', 0.25), 8), rep(hits('X.o.X.o.X.o.XoXo', 0.25), 8)), 0.7, { rev: 0.3, o: { f: 60, ring: 0.8 } }),
      P('snare', cat(rest(64), rep(hits('....X.......X..o', 0.25), 7), hits('X.X.X.XoXoXoXXXX', 0.25, 60, 0.7)), 0.4, { rev: 0.3 }),
    ],
  };
}

// ============================================================== LOVE — F major, 4/4, 70 bpm, 24 bars
// The romance theme. 16-bar song: A (reaching up a sixth, falling back), A2 (higher, cadencing home),
// B (quotes the motif's opening C G F A — "I know your name" — then turns to A major, yearning),
// A3 (climbs to D6, settles on F). Then an 8-bar bridge: a low wordless voice over harp.
export const LOVE_PROG = 'F:4 Dm:4 Bb:4 C:4 F:4 Dm7:4 Gm7:4 C7:2 F:2 Bbmaj7:4 Am7:4 Gm7:4 Asus4:2 A:2 Dm:4 Bb:4 Gm7:2 C7:2 F:4';
export const LOVE_TUNE = 'C5:1 F5:1.5 E5:.5 F5:1 | A5:2 G5:1 F5:1 | D5:1.5 F5:.5 Bb5:1 A5:1 | G5:3 r:1 | ' +
  'C5:1 F5:1.5 E5:.5 F5:1 | C6:2 Bb5:1 A5:1 | Bb5:1.5 A5:.5 G5:1 F5:1 | E5:1 G5:1 F5:2 | ' +
  'C5:1 G5:2 F5:1 | A5:3 G5:1 | F5:1.5 E5:.5 D5:1 C5:1 | D5:2 C#5:2 | ' +
  'A5:1.5 F5:.5 D6:2 | C6:1 Bb5:1 A5:1 G5:1 | A5:1 G5:1 E5:1 G5:1 | F5:4';
function love() {
  const pt = prog(LOVE_PROG);
  const pb = prog('Bbmaj7:4 F/A:4 Gm7:4 F:4 Bbmaj7:4 Am7:4 Gm7:4 Csus4:2 C:2');
  const p = catProg(pt, pb);
  const tune = N(LOVE_TUNE);
  const hum = N('D4:1.5 F4:.5 A4:2 | G4:1 F4:1 C4:2 | Bb3:1 D4:1 F4:1 A4:1 | G4:2 F4:2 | D4:1.5 F4:.5 C5:2 | A4:1 G4:1 E4:2 | F4:1 G4:1 Bb4:1 A4:1 | G4:2 E4:2', 0.9);
  return {
    bpm: 70, delay: 1.5,
    parts: [
      P('flute', cat(tune, rest(32)), 0.9, { rev: 0.45, dly: 0.15, lead: 1, o: { vib: 0.007 } }),
      P('voice', cat(rest(64), hum), 1.0, { rev: 0.55, lead: 1 }),
      P('harp', arpLine(p, '0 2 1 3 2 4 1 3', 0.5, { lo: 48, v: 0.75 }), 0.55, { rev: 0.4, pan: -0.2 }),
      P('pad', padLine(p, { lo: 53, hi: 69 }), 0.4, { rev: 0.6, o: { wave: 'triangle', cut: 1400, att: 1.5 } }),
      P('bass', bassLine(p, 'R:2 5:2', { lo: 36, v: 0.7 }), 0.7, { rev: 0.1 }),
      P('bell', cat(rest(64), N('F5:16@0.35 A5:16@0.3'), ), 0.6, { rev: 0.7, dly: 0.3 }),
    ],
  };
}

// ============================================================== BOSS — C minor, 4/4, 152 bpm, 32 bars
// Heavier, urgent. A: riff + brass lead; B: the lead climbs to G major; C: bells and brass hammer the
// motif in C minor (G D C Eb Bb Ab F); C': the motif inverted (G C D Bb Eb F Ab), straining upward.
function boss() {
  const pA = prog('Cm:4 Cm:4 Ab:4 Bb:4 Cm:4 Cm:4 Fm:4 G:4');
  const pB = prog('Ab:4 Bb:4 Eb:4 Cm:4 Ab:4 Fm:4 G:8');
  const pC = prog('Cm:4 Ab:4 Eb:4 Bb:4 Fm:8 G7:8');
  const pC2 = prog('Cm:4 Bb:4 Gm:4 Cm:4 Fm:8 G:8');
  const pD = prog('Ab:4 Eb/G:4 Fm:4 Db:4 Ab:4 Eb/G:4 Db:4 G:4 Ab:4 Bb:4 Gm:4 Cm:4 Fm:4 Db:4 G:8');
  const pT = prog('G:8 G7:8');
  const drive = catProg(pA, pB, pC, pC2);
  const p = catProg(drive, pD, pT);
  const la = N('C5:1.5 D5:.5 Eb5:1 G5:1 | F5:1 Eb5:1 D5:2 | C5:1.5 Eb5:.5 Ab5:2 | G5:1 F5:1 D5:2 | Eb5:1.5 F5:.5 G5:1 C6:1 | Bb5:1 G5:1 Eb5:2 | Ab5:1 G5:1 F5:1 Ab5:1 | D5:2 B4:2');
  const lb = N('Eb5:2 C5:1 Eb5:1 | F5:2 D5:1 F5:1 | G5:3 Bb5:1 | G5:2 Eb5:2 | Ab5:2 Eb5:1 C5:1 | F5:2 Ab5:1 C6:1 | B5:3 A5:.5 B5:.5 D6:4');
  // D: the weight lifts for a moment — half-time, Ab major, a broad line for brass and choir
  const ld = N('Eb5:3 C5:1 | Bb4:2 Eb5:2 | Ab5:3 G5:1 | F5:4 | Eb5:3 C5:1 | Bb4:2 G5:2 | Ab5:2 F5:2 | G5:2 B4:2 | ' +
    'C6:3 Bb5:1 | Bb5:2 F5:2 | G5:3 D5:1 | Eb5:4 | F5:2 Ab5:2 | Ab5:2 F5:2 | G5:4 | B5:2 D6:2');
  const mc = cat(motif(60, 'minor', [2, 2, 4, 4, 4, 4, 8], { dbl: -12 }), rest(4));
  const mc2 = cat(motif(60, 'minor', [2, 2, 4, 4, 4, 4, 8], { inv: 1, oct: 1, dbl: -12 }), rest(4));
  const whirl = cat(motif(60, 'harmonic', 0.5, { v: 0.7 }), motif(60, 'harmonic', 0.5, { v: 0.8 }), motif(60, 'harmonic', 0.5, { oct: 1, v: 0.9 }), motif(60, 'harmonic', 0.5, { oct: 1 }), N('G5:2'));
  const q = (s, n) => rep(hits(s, 0.25), n);
  const kick = cat(q('X.....x.X.......', 16), q('X.....x.X.....x.', 14), hits('X.....x.X.X.X.X.', 0.25), hits('X.X.X.X.XXXXXXXX', 0.25), q('X.........X.....', 16), q('X...X...X...X...', 4));
  const snare = cat(q('....X.......X..o', 32), q('........X.......', 16), q('..x...x...x...x.', 2), hits('x.x.x.x.xxxxxxxx', 0.25), hits('XXXXXXXXXXXXXXXX', 0.25, 60, 0.9));
  const ramp = compLine(pT, 'x x x x x x x x', 0.5, { lo: 55, hi: 70, len: 0.35 });
  ramp.ev.forEach((e) => { e.v = 0.4 + 0.8 * (e.t / 16); });
  return {
    bpm: 152, delay: 1.5,
    parts: [
      P('brass', cat(la, lb, mc, mc2, ld, ramp), 0.75, { rev: 0.3, lead: 1 }),
      P('flute', cat(tr(la, 12), rest(32), rest(64), rest(64), rest(16)), 0.35, { rev: 0.3, o: { vib: 0.003 } }),
      P('voice', cat(rest(128), ld, rest(16)), 0.9, { rev: 0.5, lead: 1, o: { cut: 1100 } }),
      P('bell', cat(rest(64), mc, mc2, N('Ab2:16@0.6 Ab2:16@0.55 Ab2:16@0.6 F2:16@0.6'), whirl), 0.85, { rev: 0.4, dly: 0.1, lead: 1, o: { decay: 2.4, bright: 1.1 } }),
      P('pad', padLine(p, { lo: 48, hi: 63 }), 0.45, { rev: 0.4, o: { cut: 900, att: 0.2 } }),
      P('bass', cat(bassLine(drive, 'R:.5 R:.5 8:.5 R:.5 5:.5 R:.5 8:.5 5:.5', { lo: 36 }), bassLine(pD, 'R:3 5:1', { lo: 36 }), bassLine(pT, 'R:.5', { lo: 36 })), 0.7, { o: { pluck: 0.4, cut: 900, wave: 'sawtooth', edge: 0.25 } }),
      P('harp', cat(rest(128), arpLine(pD, '0 3 1 4 2 3 1 2', 0.5, { lo: 55, v: 0.7 }), rest(16)), 0.4, { rev: 0.4, pan: -0.3, o: { decay: 1 } }),
      P('kick', kick, 0.75, { rev: 0.05 }),
      P('snare', snare, 0.55, { rev: 0.15 }),
      P('hat', cat(q('x.x.x.x.x.x.x.x.', 32), q('x...x...x...x...', 16), q('xxxxxxxxxxxxxxxx', 4)), 0.3, { pan: 0.25 }),
      P('drum', cat(rest(64), q('X.o.x.o.X.o.x.o.', 16), q('....X.....o.X...', 16), q('X.o.X.o.X.o.X.o.', 4)), 0.5, { rev: 0.25, o: { f: 75, ring: 0.4 } }),
    ],
  };
}

// ============================================================== FINAL — D minor -> D major, 4/4, 132 bpm, 48 bars
// Phase one (24 bars, D minor): the motif at full power in brass, bells and octaves over a driving
// bass; a heroic counter-tune; the motif again higher. Phase two (24 bars, D major): transcendence —
// the motif in its true major form over D – G/D, with choir and the harp ringing changes on the seven bells, a new soaring line, the motif once
// more in octaves. It still ends on G, unresolved; only the ending lets it come home.
function final() {
  const p1a = prog('Dm:8 Bb:8 C:4 Gm:4 A7:8');
  const p1b = prog('Dm:4 C:4 Bb:4 A:4 Gm:4 Bb:4 A:8');
  const p2a = prog('D:8 G/D:8 A:4 Em:4 G:8');
  const p2b = prog('Bm:4 G:4 D:4 A:4 Bm:4 G:4 Em7:4 A:4');
  const p1 = catProg(p1a, p1b, p1a), p2 = catProg(p2a, p2b, p2a);
  const p = catProg(p1, p2);
  const mm = motif(D4, 'minor', [4, 4, 4, 4, 4, 4, 8], { dbl: -12 });
  const cA = N('D5:2 F5:1 A5:1 | G5:2 E5:2 | F5:1.5 G5:.5 A5:1 Bb5:1 | A5:4 | Bb5:2 A5:1 G5:1 | F5:2 D5:2 | E5:2 F5:1 E5:1 C#5:4');
  const mM = motif(D4, 'major', [4, 4, 4, 4, 4, 4, 8], { dbl: -12 });
  const soar = N('F#5:2 B5:2 | A5:1.5 G5:.5 D5:2 | F#5:2 A5:2 | E5:4 | F#5:2 D6:2 | B5:1.5 A5:.5 G5:2 | A5:2 B5:1 G5:1 | A5:4');
  const half = (s) => rep(hits(s, 0.25), 24);
  return {
    bpm: 132, delay: 1.5,
    parts: [
      P('brass', cat(mm, cA, tr(mm, 12), rest(96)), 0.75, { rev: 0.35, lead: 1 }),
      P('bell', cat(mm, rest(32), tr(mm, 12), mM, rest(32), tr(mM, 12)), 0.85, { rev: 0.5, dly: 0.15, lead: 1, o: { bright: 1.2 } }),
      P('flute', cat(rest(32), tr(cA, 12), rest(32), rest(32), soar, rest(32)), 0.55, { rev: 0.4, lead: 1 }),
      P('voice', cat(rest(96), padLine(p2, { lo: 57, hi: 74 })), 0.8, { rev: 0.6 }),
      P('pad', padLine(p, { lo: 48, hi: 64 }), 0.45, { rev: 0.45, o: { cut: 1100, att: 0.4 } }),
      P('harp', cat(rest(96), ringing(BELLS, 96, 0.5, { v: 0.6 })), 0.4, { rev: 0.45, pan: -0.3, o: { decay: 0.9, bright: 4 } }),
      P('bass', cat(bassLine(p1, 'R:.5 R:.5 8:.5 R:.5 R:.5 5:.5 8:.5 R:.5', { lo: 36 }), bassLine(p2, 'R:1.5 5:.5 8:2', { lo: 36 })), 0.8, { o: { pluck: 0.5, cut: 900 } }),
      P('kick', cat(half('X.......X.x.....'), half('X.........x.....')), 0.7),
      P('snare', cat(half('....X.......X...'), half('........X.......')), 0.5, { rev: 0.25 }),
      P('hat', cat(half('x.x.x.x.x.x.x.x.'), half('..x...x...x...x.')), 0.28, { pan: 0.25 }),
      P('drum', cat(rep(hits('X.o.o.X.o.o.X.o.', 0.25), 8), rest(160)), 0.5, { rev: 0.3, o: { f: 70 } }),
    ],
  };
}

// ============================================================== FINAL2 — D major, 4/4, 132 bpm, 34 bars
// Phase two on its own: transcendence. The motif in its true major form in octaves (bells + brass)
// over choir, D – G/D (not I–vi), the harp ringing plain-hunt changes on the motif; the soaring line sung by the choir, then by the flute with a brass
// counter-line; then the motif once more — and this time it does not stop on G: G -> F# -> E -> D.
// The loop returns to D, so the resolution holds every time round.
function final2() {
  const pa = prog('D:8 G/D:8 A:4 Em:4 G:8');
  const pb = prog('Bm:4 G:4 D:4 A:4 Bm:4 G:4 Em7:4 A:4');
  const pr = prog('D:8 G/D:8 A:4 Em:4 G:4 D/F#:4 A:2 D:6');
  const p = catProg(pa, pb, pb, pr);
  const mM = motif(D4, 'major', [4, 4, 4, 4, 4, 4, 8], { dbl: -12 });
  const res = cat(motif(D4, 'major', [4, 4, 4, 4, 4, 4, 4], { dbl: -12 }), N('F#5+F#4:4 E5+E4:2 D5+D4:6'));
  const soar = N('F#5:2 B5:2 | A5:1.5 G5:.5 D5:2 | F#5:2 A5:2 | E5:4 | F#5:2 D6:2 | B5:1.5 A5:.5 G5:2 | A5:2 B5:1 G5:1 | A5:4');
  const counter = N('D5:4 D5:4 F#5:4 E5:4 D5:4 D5:4 B4:4 C#5:4', 0.8);
  const q = (s, n) => rep(hits(s, 0.25), n);
  return {
    bpm: 132, delay: 1.5,
    parts: [
      P('bell', cat(mM, rest(64), res), 0.85, { rev: 0.5, dly: 0.15, lead: 1, o: { bright: 1.1 } }),
      P('brass', cat(vel(mM, 0.8), rest(32), counter, res), 0.6, { rev: 0.4 }),
      P('voice', cat(rest(32), tr(soar, -12), tr(soar, -12), rest(40)), 0.9, { rev: 0.55, lead: 1 }),
      P('flute', cat(rest(64), soar, rest(40)), 0.85, { rev: 0.45, dly: 0.12, lead: 1 }),
      P('voice', padLine(p, { lo: 57, hi: 74, v: 0.7 }), 0.6, { rev: 0.6 }),
      P('pad', padLine(p, { lo: 48, hi: 64 }), 0.4, { rev: 0.45, o: { cut: 1200, att: 0.6 } }),
      P('harp', ringing(BELLS, 136, 0.5, { v: 0.6 }), 0.4, { rev: 0.45, pan: -0.3, o: { decay: 0.9, bright: 4 } }),
      P('bass', bassLine(p, 'R:1.5 5:.5 8:2', { lo: 36 }), 0.75, { o: { pluck: 0.8, cut: 800 } }),
      P('kick', cat(q('X.........x.....', 16), q('X.......X.x.....', 18)), 0.6),
      P('snare', cat(q('........X.......', 16), q('....X.......X...', 18)), 0.45, { rev: 0.3 }),
      P('hat', cat(q('..x...x...x...x.', 16), q('x.x.x.x.x.x.x.x.', 18)), 0.25, { pan: 0.25 }),
    ],
  };
}

// ============================================================== SHRINE — D, 4/4, 56 bpm, 16 bars
// Still, ritual. The seven bells rung one at a time, eight beats apart, over an open-fifth drone and
// a low ritual bell; a soft frame drum on the first of every bar.
function shrine() {
  const p = prog('D5:32 A5:8 G5:24');
  return {
    bpm: 56, delay: 2,
    parts: [
      P('bell', motif(D4, 'major', [8, 8, 8, 8, 8, 8, 16], { v: 0.75 }), 0.85, { rev: 0.7, dly: 0.25, lead: 1, o: { decay: 6 } }),
      P('bell', N('D3:16@0.45 A2:16@0.4 D3:16@0.45 G2:16@0.4'), 0.7, { rev: 0.6, o: { decay: 7, bright: 0.6 } }),
      P('pad', padLine(p, { lo: 50, hi: 64 }), 0.5, { rev: 0.6, o: { wave: 'triangle', cut: 800, att: 3, rel: 3 } }),
      P('voice', N('A3:16@0.5 A3:16@0.45 A3:8@0.5 B3:8@0.4 B3:16@0.4'), 0.6, { rev: 0.7, o: { cut: 700, att: 2, rel: 2 } }),
      P('drum', rep(hits('X...............', 0.25), 16), 0.35, { rev: 0.5, o: { f: 80, ring: 1 } }),
    ],
  };
}

// ============================================================== VICTORY — D major, 4/4, 120 bpm
// Intro: a 4-second fanfare (the motif's rising fifth, then up to D6). Loop (20 bars): a gentle,
// contented tune; the bells ring the motif in the middle, and the flute sighs home.
function victory() {
  const fp = prog('D:2 G:1 A:1 D:4');
  const fan = N('A4:.5 E5:.5 A5:1 F#5:.5 G5:.5 A5:.5 C#6:.5 | D6:4');
  const p = prog('D:4 G:4 D/F#:4 A:4 Bm:4 G:4 Em7:4 A:4 D:4 G:4 D/F#:4 A:4 Bm:4 G:4 Em7:4 A:4 G:4 Em7:4 Asus4:4 A:4');
  const tune = N('F#5:2 E5:1 D5:1 | B4:2 D5:2 | A4:1 D5:1 F#5:2 | E5:4 | D5:2 C#5:1 B4:1 | B4:1 D5:1 G5:2 | F#5:1 E5:1 D5:1 B4:1 | C#5:4');
  const t2 = N('r:24 E5:2 F#5:2 | E5:4 | D5:2 B4:2 | G4:2 B4:2 | D5:4 | C#5:4');
  return {
    bpm: 120, delay: 1.5,
    intro: [
      P('brass', fan, 0.8, { rev: 0.4, lead: 1 }),
      P('bell', fan, 0.7, { rev: 0.5, lead: 1, o: { decay: 2 } }),
      P('brass', compLine(fp, 'X', 1, { lo: 50, hi: 66, len: 0.6 }), 0.55, { rev: 0.4 }),
      P('kick', hits('X...X...X.X.X...', 0.25), 0.5),
      P('drum', hits('................X...............', 0.25), 0.6, { o: { f: 70 } }),
      P('bass', N('D2:2 G2:1 A2:1 D2:4'), 0.8),
    ],
    parts: [
      P('flute', cat(tune, t2), 0.8, { rev: 0.4, dly: 0.12, lead: 1 }),
      P('bell', cat(rest(32), motif(D4, 'major', [2, 2, 4, 4, 4, 4, 4]), rest(8), rest(16)), 0.75, { rev: 0.5, dly: 0.2, lead: 1, o: { decay: 3 } }),
      P('harp', arpLine(p, '0 3 1 4 2 3 1 4', 0.5, { lo: 50, v: 0.75 }), 0.5, { rev: 0.35, pan: -0.25 }),
      P('pad', padLine(p, { lo: 55, hi: 69 }), 0.35, { rev: 0.5, o: { wave: 'triangle', cut: 1500 } }),
      P('bass', bassLine(p, 'R:2 5:2', { lo: 36, v: 0.75 }), 0.7, { o: { pluck: 1.5 } }),
      P('shaker', rep(hits('x.o.x.o.', 0.5), 20), 0.25, { pan: 0.3 }),
    ],
  };
}

// ============================================================== SORROW — B minor, 4/4, 60 bpm, 16 bars
// The motif in B minor (F# C# B D A G E), its rising fifth now a sigh. A: Bm G Em F# | Bm Em
// C#m7b5 F#. B: G D/F# Em Bm/D | C (a Neapolitan ache) Em7 F#sus4 F#. A low bell tolls.
function sorrow() {
  const p = prog('Bm:4 G:4 Em:4 F#:4 Bm:4 Em:4 C#m7b5:4 F#:4 G:4 D/F#:4 Em:4 Bm/D:4 C:4 Em7:4 F#sus4:4 F#:4');
  const tune = cat(
    motif(59, 'minor', [1, 3, 1, 3, 2, 2, 2], { oct: 0 }), N('F#4:2'),
    N('D5:2 C#5:1 B4:1 | G5:2 F#5:1 E5:1 | E5:1.5 D5:.5 C#5:2 | C#5:2 A#4:2'),
    N('B4:1 D5:1 G5:2 | F#5:2 A5:2 | G5:1.5 F#5:.5 E5:2 | D5:2 B4:2 | E5:2 G5:2 | G5:1 F#5:1 E5:1 D5:1 | B4:4 | A#4:4'),
  );
  return {
    bpm: 60, delay: 1,
    parts: [
      P('flute', tune, 0.85, { rev: 0.5, dly: 0.15, lead: 1, o: { vib: 0.007 } }),
      P('harp', arpLine(p, '0 2 1 3 0 2 1 3', 0.5, { lo: 47, v: 0.7 }), 0.5, { rev: 0.45, pan: -0.25 }),
      P('pad', padLine(p, { lo: 52, hi: 67 }), 0.45, { rev: 0.6, o: { cut: 1000, att: 1.5 } }),
      P('voice', cat(rest(32), padLine(prog('G:4 D/F#:4 Em:4 Bm/D:4 C:4 Em7:4 F#sus4:4 F#:4'), { lo: 50, hi: 62, v: 0.6 })), 0.6, { rev: 0.6 }),
      P('bass', bassLine(p, 'R:4', { lo: 35, v: 0.7 }), 0.7, { rev: 0.1 }),
      P('bell', N('B2:16@0.4 B2:16@0.35 B2:16@0.4 F#2:16@0.35'), 0.6, { rev: 0.6, o: { decay: 6, bright: 0.5 } }),
    ],
  };
}

// ============================================================== ENDING — D major, 4/4, 72 bpm, 26 bars
// The bells ring the motif plainly (as in the title); the love theme sings in D; then the two are
// braided — flute singing the love theme's opening while the bells ring the motif beneath it — and
// at last the motif goes on past its old resting place: G falls to F#, and F# to D. Home.
function ending() {
  const lp = trProg(prog(LOVE_PROG), -3);
  const braidP = prog('D:4 Bm:4 G:4 A7:4 D:8');
  const p = catProg(prog('D5:16'), lp, braidP);
  const loveD = tr(N(LOVE_TUNE), -3);
  const braidTune = cat(slice16(loveD), N('F#5:2 E5:1 C#5:1 | D5:4'));
  const bellsBraid = cat(motif(D4, 'major', [2, 2, 2, 2, 2, 2, 4], { oct: -1 }), N('F#3:4 D3:4'));
  return {
    bpm: 72, delay: 1.5,
    parts: [
      P('bell', cat(motif(D4, 'major', [2, 2, 2, 2, 2, 2, 4]), rest(64), bellsBraid), 0.85, { rev: 0.6, dly: 0.2, lead: 1, o: { decay: 5 } }),
      P('flute', cat(rest(16), loveD, braidTune), 0.85, { rev: 0.5, dly: 0.12, lead: 1, o: { vib: 0.007 } }),
      P('voice', cat(rest(80), N('A3:4 B3:4 B3:4 C#4:4 D4:8', 0.8)), 0.8, { rev: 0.6 }),
      P('harp', cat(rest(16), arpLine(catProg(lp, braidP), '0 2 1 3 2 4 1 3', 0.5, { lo: 48, v: 0.7 })), 0.5, { rev: 0.4, pan: -0.2 }),
      P('pad', padLine(p, { lo: 50, hi: 67 }), 0.45, { rev: 0.6, o: { wave: 'triangle', cut: 1300, att: 1.5 } }),
      P('bass', cat(N('D2:16', 0.6), bassLine(catProg(lp, braidP), 'R:2 5:2', { lo: 36, v: 0.7 })), 0.7, { rev: 0.1 }),
    ],
  };
}
const slice16 = (l) => ({ len: 16, ev: l.ev.filter((e) => e.t < 16) });

// ============================================================== CHARACTER THEMES
// Four short loops, one per man. Each is built from (or answers) the seven-bell motif, and each has a
// section over the love theme's own first-phrase harmony (F Dm Bb C | F Dm7 Gm7 C7-F), in F, so any
// of them can be braided against `love` / the love tune in counterpoint.
const LOVE_A = 'F:4 Dm:4 Bb:4 C:4 F:4 Dm7:4 Gm7:4 C7:2 F:2';

// HAL — F major, 4/4, 63 bpm, 16 bars. A hymn a big man might hum: low wordless voice over low
// strings, all steps and plain halves. A (over LOVE_A) cadences home; B begins with the motif's
// C G F A and ends with an "amen" (Bb -> F) under a held F.
function theme_hal() {
  const pA = prog(LOVE_A);
  const pB = prog('F:4 Dm:4 Bb:4 C:4 Dm:4 Gm7:4 C7:4 Bb:2 F:2');
  const p = catProg(pA, pB);
  const a = N('C3:1 F3:1 F3:1 G3:1 | A3:2 F3:2 | Bb3:1 A3:1 G3:1 F3:1 | G3:4 | A3:1 C4:1 F4:1 C4:1 | D4:2 C4:2 | Bb3:2 G3:2 | G3:1 E3:1 F3:2');
  const b = N('C4:1 G4:2 F4:1 | A4:3 G4:1 | F4:2 D4:2 | E4:2 C4:2 | D4:1 F4:1 A4:2 | G4:2 F4:2 | E4:2 G4:2 | F4:4');
  return {
    bpm: 63, delay: 1.5,
    parts: [
      P('voice', cat(a, b), 1.0, { rev: 0.45, lead: 1, o: { cut: 1000, att: 0.12 } }),
      P('flute', cat(rest(32), tr(b, 12)), 0.4, { rev: 0.5, o: { vib: 0.004 } }),
      P('pad', padLine(p, { lo: 48, hi: 62 }), 0.6, { rev: 0.5, o: { cut: 900, att: 0.9, rel: 1.2 } }),
      P('pad', padLine(p, { lo: 53, hi: 67, v: 0.6 }), 0.4, { rev: 0.5, pan: 0.25, o: { wave: 'triangle', cut: 1400 } }),
      P('bass', bassLine(p, 'R:4', { lo: 33, v: 0.75 }), 0.6, { rev: 0.15 }),
      P('bell', N('F3:32@0.4 C4:32@0.35'), 0.6, { rev: 0.6, o: { decay: 6, bright: 0.6 } }),
    ],
  };
}

// JAS — F major, 6/8 (beat = eighth), 198 bpm, 32 bars. A river tune. Sly: plucked, off-the-beat
// entries and a mixolydian Eb (F Eb F Bb). Sincere: the flute sings legato over LOVE_A, climbing to D6.
function theme_jas() {
  const pA = prog('F:6 Eb:6 F:6 Bb:6 F:6 Eb:6 Gm7:6 C7:6');
  const pB = prog('F:6 Dm:6 Bb:6 C:6 F:6 Dm7:6 Gm7:6 C7:3 F:3');
  const p = catProg(pA, pB, pA, pB);
  const a = N('r:1 C5:1 G5:2 F5:1 A5:1 | G5:1 Eb5:2 F5:1 r:1 C5:1 | r:1 A4:1 C5:2 F5:1 G5:1 | F5:2 D5:1 Bb4:3 | ' +
    'r:1 C5:1 G5:2 F5:1 A5:1 | Bb5:2 G5:1 Eb5:2 C5:1 | D5:1 F5:2 D5:1 Bb4:2 | E5:1 G5:1 Bb5:1 G5:2 E5:1');
  const b = N('C5:2 F5:1 A5:3 | A5:2 G5:1 F5:1 E5:1 D5:1 | D5:2 F5:1 Bb5:2 A5:1 | G5:3 E5:3 | ' +
    'C5:2 F5:1 A5:2 C6:1 | D6:3 C6:2 A5:1 | Bb5:2 A5:1 G5:2 F5:1 | E5:3 F5:3');
  return {
    bpm: 198, delay: 3,
    parts: [
      P('harp', cat(a, rest(48), a, rest(48)), 0.9, { rev: 0.3, dly: 0.12, lead: 1, o: { guitar: 1, decay: 0.7 } }),
      P('flute', cat(rest(48), b, vel(a, 0.6), b), 0.75, { rev: 0.4, lead: 1, o: { vib: 0.006 } }),
      P('voice', cat(rest(144), tr(b, -12)), 0.55, { rev: 0.5 }),
      P('harp', cat(compLine(pA, '- x x - x -', 1, { lo: 57, hi: 70, len: 0.3, v: 0.55 }), arpLine(pB, '0 2 1 3 1 2', 1, { lo: 53, v: 0.6 }), compLine(pA, '- x x - x -', 1, { lo: 57, hi: 70, len: 0.3, v: 0.55 }), arpLine(pB, '0 2 1 3 1 2', 1, { lo: 53, v: 0.6 })), 0.45, { rev: 0.3, pan: -0.3, o: { decay: 0.8 } }),
      P('bass', cat(bassLine(pA, 'R:2 R:1 5:3', { lo: 36 }), bassLine(pB, 'R:3 5:3', { lo: 36 }), bassLine(pA, 'R:2 R:1 5:3', { lo: 36 }), bassLine(pB, 'R:3 5:3', { lo: 36 })), 0.75, { o: { pluck: 0.9 } }),
      P('pad', cat(rest(48), padLine(pB, { lo: 55, hi: 69 }), rest(48), padLine(pB, { lo: 55, hi: 69 })), 0.35, { rev: 0.5, o: { wave: 'triangle', cut: 1300 } }),
      P('shaker', cat(rep(hits('x.ox.o', 1), 8), rest(48), rep(hits('x.ox.o', 1), 8), rest(48)), 0.3, { pan: 0.3 }),
    ],
  };
}

// ILYAS — D minor -> F major, 4/4, 100 bpm, 24 bars. A two-voice invention for two harps. Subject =
// the motif in D harmonic minor with a turn (A E D-C# D F C# Bb-A G), answered an octave down,
// then in F and G minor; free counterpoint is checked to be consonant on every beat. Bars 9–16 repeat
// with bells marking the entries and turn toward F; bars 17–24 soften: the motif sung slowly by the
// flute over LOVE_A, the second voice dissolved into arpeggios.
function theme_ilyas() {
  const up = N('A4:.5 E5:.5 D5:.25 C#5:.25 D5:.5 F5:.5 C#5:.5 Bb4:.25 A4:.25 G4:.5 | F5:1 A5:1 F5:1 D5:1 | ' +
    'C5:.5 G5:.5 F5:.25 E5:.25 F5:.5 A5:.5 E5:.5 D5:.25 C5:.25 Bb4:.5 | A5:1 C6:1 F5:1 G5:1 | ' +
    'D5:.5 A5:.5 G5:.25 F#5:.25 G5:.5 Bb5:.5 F#5:.5 Eb5:.25 D5:.25 C5:.5 | Bb5:1 D6:1 Bb5:1 G5:1 | ' +
    'Bb5:.5 A5:.5 G5:.5 D5:.5 E5:.5 C#5:.5 A4:.5 G5:.5 | F5:.5 E5:.5 D5:1 A4:.5 C#5:.5 E5:.5 G5:.5');
  const lo = N('D3:1 F3:1 A3:1 A2:1 | A3:.5 E4:.5 D4:.25 C#4:.25 D4:.5 F4:.5 C#4:.5 Bb3:.25 A3:.25 G3:.5 | ' +
    'F3:1 A3:1 C4:1 C3:1 | C4:.5 G4:.5 F4:.25 E4:.25 F4:.5 A4:.5 E4:.5 D4:.25 C4:.25 Bb3:.5 | ' +
    'G3:1 Bb3:1 D4:1 D3:1 | D4:.5 A4:.5 G4:.25 F#4:.25 G4:.5 Bb4:.5 F#4:.5 Eb4:.25 D4:.25 C4:.5 | ' +
    'G3:1 Bb3:1 A3:1 A2:1 | D3:1 A2:1 D2:2');
  const up2 = cat(slice(up, 0, 28), N('F5:.5 E5:.5 D5:1 E5:.5 G5:.5 Bb5:.5 G5:.5'));
  const lo2 = cat(slice(lo, 0, 28), N('D3:1 A2:1 C3:2'));
  const pInv = prog('Dm:3 A7:1 Dm:4 F:3 C7:1 F:4 Gm:3 D7:1 Gm:4 Gm:2 A7:2 Dm:4');
  const pInv2 = prog('Dm:3 A7:1 Dm:4 F:3 C7:1 F:4 Gm:3 D7:1 Gm:4 Gm:2 A7:2 Dm:2 C7:2');
  const pS = prog(LOVE_A);
  const soft = N('C5:1 G5:2 F5:1 | A5:3 G5:1 | F5:2 D5:2 | E5:4 | C5:1 A5:2 G5:1 | F5:2 E5:1 D5:1 | D5:2 Bb4:1 G4:1 | E5:2 F5:2');
  const entries = N('A5:4@0.5 r:4 C6:4@0.45 r:4 D6:4@0.45 r:12');
  return {
    bpm: 100, delay: 0.75,
    parts: [
      P('harp', cat(up, up2, rest(32)), 0.85, { rev: 0.3, pan: 0.2, lead: 1, o: { decay: 1.1, bright: 6 } }),
      P('harp', cat(lo, lo2, rest(32)), 0.85, { rev: 0.3, pan: -0.2, lead: 1, o: { decay: 1.1, guitar: 1 } }),
      P('flute', cat(rest(64), soft), 0.85, { rev: 0.45, dly: 0.12, lead: 1, o: { vib: 0.006 } }),
      P('bell', cat(rest(32), entries, rest(32)), 0.6, { rev: 0.5, o: { decay: 2 } }),
      P('pad', cat(rest(32), padLine(pInv2, { lo: 53, hi: 67, v: 0.6 }), padLine(pS, { lo: 53, hi: 69 })), 0.3, { rev: 0.5, o: { wave: 'triangle', cut: 1200, att: 1.2 } }),
      P('harp', cat(rest(64), arpLine(pS, '0 2 1 3 2 4 1 3', 0.5, { lo: 48, v: 0.65 })), 0.5, { rev: 0.4, pan: -0.2 }),
      P('bass', cat(rest(64), bassLine(pS, 'R:2 5:2', { lo: 36, v: 0.7 })), 0.6, { rev: 0.1 }),
      P('pad', cat(padLine(pInv, { lo: 50, hi: 62, v: 0.4 }), rest(64)), 0.15, { rev: 0.4, o: { wave: 'triangle', cut: 800 } }),
    ],
  };
}

// LUCAN — F, 4/4, 72 bpm, 20 bars. Proud: a choir line in octaves over open fifths (F C Bb F Eb Bb C),
// opening with the motif's rising fifth twice over. Tender: one voice and the flute over LOVE_A.
// Coda: the bells ring the motif in F, quietly, and the loop climbs back to the open fifths.
function theme_lucan() {
  const pP = prog('F5:4 C5:4 Bb5:4 F5:4 Eb5:4 Bb5:4 C5:8');
  const pT = prog(LOVE_A);
  const pC = prog('F5:8 C5:4 Bb5:4');
  const p = catProg(pP, pT, pC);
  const proud = N('C4:1 G4:2 F4:1 | G4:1 C5:2 D5:1 | F5:3 D5:1 | C5:4 | Bb4:1 Eb5:2 D5:1 | D5:2 F5:2 | G5:4 | E5:2 C5:2');
  const tender = N('C5:2 A4:1 C5:1 | D5:3 A4:1 | Bb4:1.5 C5:.5 D5:1 F5:1 | E5:4 | F5:2 C5:1 A4:1 | D5:2 C5:2 | Bb4:1 A4:1 G4:1 Bb4:1 | G4:2 F4:2');
  return {
    bpm: 72, delay: 1.5,
    parts: [
      P('voice', cat(par(proud, tr(proud, -12)), tr(tender, -12), N('F4:8@0.7 E4:4@0.7 D4:4@0.7')), 0.95, { rev: 0.6, lead: 1, o: { cut: 1300, att: 0.25 } }),
      P('flute', cat(rest(32), tender, rest(16)), 0.75, { rev: 0.5, dly: 0.15, lead: 1, o: { vib: 0.006 } }),
      P('bell', cat(rest(64), motif(53, 'major', [2, 2, 2, 2, 2, 2, 4], { oct: 1, v: 0.7 })), 0.75, { rev: 0.6, dly: 0.2, lead: 1, o: { decay: 3.5 } }),
      P('brass', cat(padLine(pP, { lo: 41, hi: 57, v: 0.8 }), rest(48)), 0.45, { rev: 0.5, o: { att: 0.6, rel: 1, open: 3 } }),
      P('pad', padLine(p, { lo: 45, hi: 62 }), 0.55, { rev: 0.6, o: { cut: 900, att: 1.5, rel: 2 } }),
      P('harp', cat(rest(32), arpLine(pT, '0 2 1 3 2 4 1 3', 0.5, { lo: 48, v: 0.6 }), rest(16)), 0.45, { rev: 0.4, pan: -0.25 }),
      P('wind', N('C6:16 G5:16 r:32 F5:16', 0.5), 0.3, { rev: 0.4, pan: 0.3 }),
      P('bass', bassLine(p, 'R:4', { lo: 33, v: 0.7 }), 0.65, { rev: 0.15 }),
    ],
  };
}

// ============================================================== MORNING — F major, 4/4, 58 bpm, 14 bars
// The morning after, at a grey dawn. Few voices, lots of air: a far bell gives the motif's rising
// fifth (C G) as the light comes; the flute answers with a fragment of the love theme's middle (F A G);
// the bells carry on the motif (F A E | D | Bb) slowly; the flute recalls the love theme's first
// notes (C F E F) over a suspended C, and the loop opens again onto F. No percussion, nothing sweet:
// add9 / maj7 / sus colours, long rests. Sits a tier below `love`.
function morning() {
  const p = prog('Fadd9:8 Bbmaj7:8 Dm7:8 Csus4:4 C:4 Fadd9:8 Bbmaj7:4 Gm7:4 Csus4:8');
  const bell = N('C5:2@0.6 G5:6@0.55 r:24 F5:2@0.5 A5:2@0.5 E5:4@0.45 D5:4@0.45 Bb4:4@0.45 r:8');
  const fl = N('r:8 F5:2 A5:4 G5:2 | F5:3 E5:1 D5:4 | C5:4 r:4 | r:16 | C5:1 F5:1.5 E5:.5 F5:5', 0.75);
  return {
    bpm: 58, delay: 2,
    parts: [
      P('bell', bell, 0.75, { rev: 0.7, dly: 0.25, lead: 1, o: { decay: 5, bright: 0.7 } }),
      P('flute', fl, 0.7, { rev: 0.6, dly: 0.15, lead: 1, o: { vib: 0.005, breath: 1.5, att: 0.15, rel: 0.6 } }),
      P('harp', arpLine(p, '0 - 4 - 2 - - -', 1, { lo: 48, v: 0.5 }), 0.45, { rev: 0.55, pan: -0.25, o: { decay: 2.4 } }),
      P('pad', padLine(p, { lo: 53, hi: 69, v: 0.7 }), 0.3, { rev: 0.7, o: { wave: 'triangle', cut: 900, att: 3, rel: 3 } }),
      P('bass', bassLine(p, 'R:8', { lo: 36, v: 0.5 }), 0.5, { rev: 0.2 }),
      P('wind', N('C5:28@0.3 G4:28@0.25'), 0.2, { rev: 0.4, pan: 0.3, o: { q: 3 } }),
    ],
  };
}

export const TRACKS = {
  title: title(), caldmere: caldmere(), road_fens: road_fens(), lanthorn: lanthorn(), stair: stair(),
  hushed: hushed(), mouth: mouth(), camp: camp(), love: love(), battle: battle(), boss: boss(),
  final: final(), final2: final2(), shrine: shrine(), morning: morning(),
  theme_hal: theme_hal(), theme_jas: theme_jas(), theme_ilyas: theme_ilyas(), theme_lucan: theme_lucan(), victory: victory(), sorrow: sorrow(), ending: ending(),
};

// Loudness trims (linear), from measured integrated loudness (K-weighted, gated), in three tiers so
// track changes never jump: loud (battle, boss, final, final2) -17 LUFS; most tracks -18.5; quiet
// (camp, love, sorrow, hushed, shrine) -20.5; morning -22 (under quiet dialogue, below love).
const TRIM = {
  title: 1.03, caldmere: 0.97, road_fens: 1.06, lanthorn: 1.21, stair: 1.19, hushed: 1.75,
  mouth: 1.18, camp: 0.94, love: 0.74, battle: 1.05, boss: 1.04, final: 0.83,
  final2: 0.94, shrine: 1.5, morning: 1.18, theme_hal: 1.11, theme_jas: 1.23, theme_ilyas: 1.2,
  theme_lucan: 0.94, victory: 0.92, sorrow: 0.75, ending: 0.91,
};
for (const k in TRIM) TRACKS[k].gain = TRIM[k];

// Measured balance trims (per track, per voice; multiply part volume). From solo renders: melody
// 3–6 dB over pad/bass, percussion under the melody, less sub-120 Hz weight in mouth/boss/battle.
const MIX = {
  title: { pad: 0.64 }, mouth: { pad: 0.67, drum: 0.64, voice: 0.75, brass: 1.36 }, hushed: { pad: 0.62, bell: 1.9 },
  shrine: { pad: 0.64, bell: 1.23 }, theme_hal: { pad: 0.7 }, boss: { kick: 0.73, bass: 0.86 },
  victory: { shaker: 0.5, flute: 1.3 }, final2: { bell: 0.76, flute: 0.82, pad: 1.38 }, final: { pad: 1.22 },
  battle: { pad: 1.29, bass: 0.85 },
};
for (const id in MIX) for (const p of TRACKS[id].parts) if (MIX[id][p.v]) p.vol *= MIX[id][p.v];
