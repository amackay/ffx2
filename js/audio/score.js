// Seven Bells North — the score, composed as data.
// Lines are built with the notation helpers in theory.js; parts name a voice from voices.js.
// Beat = quarter note unless a track says otherwise (camp: eighths in 12/8; battle: eighths in 7/8).
import { N, cat, rep, tr, vel, aug, par, rest, motif, prog, padLine, bassLine, arpLine, hits } from './theory.js';

const D4 = 62;
const P = (v, line, vol, o = {}) => ({ v, line, vol, ...o });

// ============================================================== TITLE — D major, 4/4, 66 bpm, 20 bars
// Bars 1–8: an open D–A drone, the seven bells rung plainly, a lonely answer on the flute.
// Bars 9–16: warm — the motif sung over D A/C# Bm G | D/F# G Em7 A, harp and bass enter.
// Bars 17–20: the bells again, harmonised; the phrase ends on G (IV) and the loop falls home to D.
function title() {
  const pA = prog('D5:16 D5add9:16');
  const pB = prog('D:4 A/C#:4 Bm:4 G:4 D/F#:4 G:4 Em7:4 Asus4:2 A:2 D:4 Bm:4 A:4 G:4');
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
      P('harp', cat(rest(32), arpLine(pB, '0 2 3 4 5 4 3 2', 0.5, { lo: 50, v: 0.8 })), 0.6, { rev: 0.4, pan: -0.25 }),
      P('bass', cat(N('D2:16 D2:16', 0.6), bassLine(pB, 'R:4', { lo: 35, v: 0.8 })), 0.8, { rev: 0.1 }),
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
      P('harp', arpLine(p3, '0 - 2 - 3 - 2 -', 0.5, { lo: 52, v: 0.7 }), 0.45, { rev: 0.35, pan: -0.35 }),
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
  const fl = N('G5:6 E5:3 C5:3 | A5:6 E5:6 | F5:3 E5:3 D5:3 C5:3 | D5:9 r:3 | B4:3 E5:6 G5:3 | A5:6 G5:3 E5:3 | F5:3 E5:3 D5:3 C5:3 | D5:9 r:3');
  return {
    bpm: 168, delay: 3,
    parts: [
      P('voice', cat(tr(hum, -12), rest(96)), 1.0, { rev: 0.5, lead: 1, o: { cut: 800 } }),
      P('flute', cat(rest(96), fl), 0.75, { rev: 0.5, dly: 0.15, lead: 1 }),
      P('harp', arpLine(p, '0 2 3 4 3 2 1 2 3 5 3 2', 1, { lo: 48, v: 0.85 }), 0.65, { rev: 0.35, pan: -0.2, o: { guitar: 1, decay: 1.4 } }),
      P('bass', bassLine(p, 'R:6 5:6', { lo: 36, v: 0.7 }), 0.7, { rev: 0.1, o: { pluck: 2 } }),
      P('pad', padLine(p, { lo: 57, hi: 72 }), 0.35, { rev: 0.6, o: { wave: 'triangle', cut: 1200 } }),
    ],
  };
}

// ============================================================== BATTLE — D minor, 7/8 (2+2+3, beat = eighth), 300 bpm, 32 bars
// A: bells strike the motif in minor (A E D F C Bb G) as hits; flute+pluck answer.
// B: the running tune. C: break — the motif and its inversion over a thinned groove. A2: return, fuller.
function battle() {
  const pA = prog('Dm:7 F:7 Gm:7 C:7 Dm:7 Bb:7 Gm:7 A:7');
  const pB = prog('Bb:7 C:7 Am:7 Dm:7 Gm:7 C:7 F:7 A:7');
  const pC = prog('Dm:7 F:7 Gm:7 Gm:7 Dm:7 F:7 Gm:7 A:7');
  const all = { ch: [...pA.ch, ...pB.ch.map((c) => ({ ...c, t: c.t + 56 })), ...pC.ch.map((c) => ({ ...c, t: c.t + 112 })), ...pA.ch.map((c) => ({ ...c, t: c.t + 168 }))], len: 224 };
  const bellA = cat(motif(D4, 'minor', [2, 2, 3, 2, 2, 3, 7]), rest(7), rest(28));
  const leadA = cat(rest(28), N('D5:1 E5:1 F5:2 A5:3 | Bb5:2 A5:2 F5:3 | G5:1 F5:1 E5:2 D5:3 | C#5:2 E5:2 A5:3'));
  const leadB = N('F5:2 D5:2 F5:3 | G5:2 E5:2 C5:3 | E5:1 F5:1 G5:2 A5:3 | F5:2 E5:2 D5:3 | Bb5:2 A5:2 G5:3 | G5:1 F5:1 E5:2 C5:3 | F5:2 A5:2 C6:3 | E5:2 C#5:2 A4:3');
  const bellC = cat(motif(D4, 'minor', [2, 2, 3, 2, 2, 3, 14]), motif(D4, 'minor', [2, 2, 3, 2, 2, 3, 7], { inv: 1, oct: 1 }), rest(7));
  const lead = cat(leadA, leadB, rest(56), leadA);
  const bells = cat(bellA, rest(56), bellC, vel(bellA, 1.1));
  const groove = { kick: hits('X...x..', 1), snare: hits('..x...X', 1), hat: hits('XoXoXoo', 1) };
  const drumsFull = (k) => rep(groove[k], 8);
  const brk = { kick: rep(hits('X......', 1), 8), snare: rep(hits('.......', 1), 8), hat: rep(hits('x.o.x.o', 1), 8) };
  const dr = (k) => cat(drumsFull(k), drumsFull(k), brk[k], drumsFull(k));
  const stabs = (pp) => padLine(pp, { lo: 57, hi: 72, hold: 2 / 7 });
  return {
    bpm: 300, delay: 3,
    parts: [
      P('bell', bells, 0.9, { rev: 0.4, dly: 0.1, lead: 1, o: { decay: 2.6, bright: 1.2 } }),
      P('flute', lead, 0.8, { rev: 0.25, lead: 1, o: { vib: 0.004, att: 0.02 } }),
      P('harp', tr(lead, -12), 0.55, { rev: 0.2, pan: 0.25, o: { guitar: 1, decay: 0.5 } }),
      P('brass', cat(stabs(pA), stabs(pB), rest(56), stabs(pA)), 0.55, { rev: 0.3, pan: -0.2 }),
      P('pad', padLine(all, { lo: 50, hi: 64 }), 0.35, { rev: 0.4, o: { cut: 900, att: 0.3 } }),
      P('bass', bassLine(all, 'R:1 R:1 8:1 R:1 R:1 5:1 8:1', { lo: 38 }), 0.85, { rev: 0.05, o: { pluck: 0.5, cut: 900 } }),
      P('harp', cat(rest(112), arpLine(pC, '0 2 3 4 3 2 1', 1, { lo: 62, v: 0.7 }), rest(56)), 0.4, { rev: 0.3, pan: -0.3, o: { decay: 0.7 } }),
      P('kick', dr('kick'), 0.75, { rev: 0.05 }),
      P('snare', dr('snare'), 0.55, { rev: 0.15 }),
      P('hat', dr('hat'), 0.3, { rev: 0.05, pan: 0.2 }),
    ],
  };
}

export const TRACKS = { title: title(), road_fens: road_fens(), camp: camp(), battle: battle() };
