// Seven Bells North — synthesised sound effects. All pitched sfx sit in the bells' D major.
import { VOICES, noiseBuffer, stats } from './voices.js';
import { BELLS } from './theory.js';

const { bell, harp, drum, kick, snare, hat, wind, pad } = VOICES;

function sweep(ctx, dests, t, dur, type, f1, f2, q, peak, att = 0.01) {
  const s = ctx.createBufferSource(); s.buffer = noiseBuffer(ctx); s.loop = true;
  const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f1, t); f.frequency.exponentialRampToValueAtTime(f2, t + dur);
  const g = ctx.createGain(); g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + att); g.gain.setTargetAtTime(0, t + att, Math.max(0.01, (dur - att) / 4));
  s.connect(f); f.connect(g); for (const d of dests) g.connect(d);
  s.start(t, (t * 13.7) % 1.5); s.stop(t + dur + 0.05);
  stats.active++; s.onended = () => { stats.active--; try { g.disconnect(); f.disconnect(); s.disconnect(); } catch (e) { /* */ } };
}
function tone(ctx, dests, t, wave, f1, f2, dur, peak, att = 0.005) {
  const o = ctx.createOscillator(); o.type = wave;
  o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  const g = ctx.createGain(); g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + att); g.gain.setTargetAtTime(0, t + att, Math.max(0.01, dur / 4));
  o.connect(g); for (const d of dests) g.connect(d);
  o.start(t); o.stop(t + dur + 0.05);
  stats.active++; o.onended = () => { stats.active--; try { g.disconnect(); o.disconnect(); } catch (e) { /* */ } };
}

const B = BELLS; // A4 E5 D5 F#5 C#5 B4 G4
const D5 = 74, A5 = 81, D6 = 86, F5s = 78, E5 = 76, A4 = 69;

// each: (ctx, dry[], wet[], t)  dry = [sfxIn], wet = [sfxIn, reverb send]
export const SFX = {
  bell: (c, d, w, t) => { bell(c, w, t, D5, 0, 0.8, { decay: 3.2 }); },
  bigbell: (c, d, w, t) => {
    bell(c, w, t, 50, 0, 1.0, { decay: 7, bright: 0.8, hum: 0.6 });
    bell(c, w, t + 0.002, 62, 0, 0.5, { decay: 5 });
    drum(c, d, t, 0, 0, 0.6, { f: 55, ring: 0.9 });
  },
  step: (c, d, w, t) => { sweep(c, d, t, 0.07, 'lowpass', 900, 300, 0.7, 0.18, 0.004); },
  confirm: (c, d, w, t) => { bell(c, w, t, A5, 0, 0.45, { decay: 0.9, bright: 0.6 }); bell(c, w, t + 0.07, D6, 0, 0.5, { decay: 1.2, bright: 0.6 }); },
  cancel: (c, d, w, t) => { harp(c, w, t, D5, 0, 0.7, { decay: 0.5 }); harp(c, w, t + 0.07, A4, 0, 0.7, { decay: 0.6 }); },
  cursor: (c, d, w, t) => { harp(c, d, t, 88, 0, 0.35, { decay: 0.12, bright: 4 }); },
  hit: (c, d, w, t) => { drum(c, d, t, 0, 0, 0.9, { f: 85, ring: 0.3 }); snare(c, d, t, 0, 0, 0.6); },
  slash: (c, d, w, t) => {
    sweep(c, w, t, 0.18, 'bandpass', 6000, 1200, 2.5, 0.55, 0.02);
    tone(c, w, t + 0.03, 'triangle', 2400, 2200, 0.25, 0.05);
    drum(c, d, t + 0.05, 0, 0, 0.5, { f: 110, ring: 0.2 });
  },
  crit: (c, d, w, t) => {
    sweep(c, w, t, 0.2, 'bandpass', 7000, 900, 2, 0.6, 0.015);
    kick(c, d, t + 0.04, 0, 0, 0.9); snare(c, d, t + 0.04, 0, 0, 0.8);
    bell(c, w, t + 0.04, 81, 0, 0.6, { decay: 1.5, bright: 1.4 }); bell(c, w, t + 0.04, 88, 0, 0.35, { decay: 1.2 });
  },
  miss: (c, d, w, t) => { sweep(c, w, t, 0.28, 'bandpass', 2500, 500, 1.5, 0.3, 0.06); },
  flame: (c, d, w, t) => {
    sweep(c, w, t, 0.7, 'lowpass', 300, 3500, 0.8, 0.5, 0.15);
    sweep(c, d, t, 0.6, 'bandpass', 120, 60, 1, 0.5, 0.05);
    for (let i = 0; i < 6; i++) hat(c, d, t + 0.08 + i * 0.07 + (i % 2) * 0.023, 0, 0, 0.5);
  },
  frost: (c, d, w, t) => {
    for (const [k, n] of [[0, 93], [0.05, 88], [0.1, 98], [0.16, 95]]) bell(c, w, t + k, n, 0, 0.35, { decay: 1.2, ratio: 2.76, bright: 1.3 });
    sweep(c, w, t, 0.6, 'highpass', 4000, 9000, 0.7, 0.18, 0.1);
  },
  storm: (c, d, w, t) => {
    sweep(c, w, t, 0.08, 'highpass', 2000, 6000, 0.7, 0.6, 0.002);
    sweep(c, w, t + 0.04, 1.3, 'lowpass', 900, 90, 0.9, 0.85, 0.02);
    tone(c, d, t + 0.02, 'sawtooth', 160, 45, 0.6, 0.12);
  },
  tone: (c, d, w, t) => {
    bell(c, w, t, B[0], 0, 0.65, { decay: 2.5, bright: 1.2 }); bell(c, w, t + 0.04, B[1], 0, 0.55, { decay: 2.5 });
    pad(c, w, t, B[0] - 12, 0.4, 0.8, { att: 0.05, rel: 0.6, wave: 'triangle' });
  },
  heal: (c, d, w, t) => {
    [D5, F5s, A5, D6].forEach((n, i) => harp(c, w, t + i * 0.07, n, 0, 0.6, { decay: 1.6 }));
    pad(c, w, t, 74, 0.5, 0.9, { att: 0.2, rel: 0.8, wave: 'triangle', cut: 2500 });
  },
  buff: (c, d, w, t) => { bell(c, w, t, E5, 0, 0.5, { decay: 1.4 }); bell(c, w, t + 0.1, 83, 0, 0.55, { decay: 1.8 }); },
  debuff: (c, d, w, t) => {
    harp(c, w, t, 77, 0, 0.6, { decay: 0.7 }); harp(c, w, t + 0.1, 72, 0, 0.6, { decay: 0.9 });
    tone(c, d, t + 0.1, 'triangle', 300, 150, 0.5, 0.08);
  },
  down: (c, d, w, t) => { tone(c, w, t, 'triangle', 420, 70, 0.7, 0.18); drum(c, d, t + 0.4, 0, 0, 0.8, { f: 60, ring: 0.6 }); },
  levelup: (c, d, w, t) => {
    [62, 66, 69, 74].forEach((n, i) => bell(c, w, t + i * 0.09, n + 12, 0, 0.5, { decay: 1.3 }));
    for (const n of [74, 78, 81]) pad(c, w, t + 0.36, n, 0.7, 0.7, { att: 0.04, rel: 1, cut: 3000 });
    bell(c, w, t + 0.36, 86, 0, 0.55, { decay: 2.5 });
  },
  chest: (c, d, w, t) => {
    drum(c, d, t, 0, 0, 0.5, { f: 120, ring: 0.2 });
    [69, 74, 76, 78, 81, 86].forEach((n, i) => harp(c, w, t + 0.08 + i * 0.045, n, 0, 0.55, { decay: 1.2 }));
    bell(c, w, t + 0.38, 93, 0, 0.35, { decay: 1.5 });
  },
  save: (c, d, w, t) => { bell(c, w, t, D5, 0, 0.5, { decay: 3 }); bell(c, w, t + 0.18, A5, 0, 0.4, { decay: 3 }); bell(c, w, t + 0.36, F5s, 0, 0.45, { decay: 3.5 }); },
  swap: (c, d, w, t) => { sweep(c, d, t, 0.16, 'bandpass', 800, 2600, 1.5, 0.3, 0.05); harp(c, d, t + 0.1, 81, 0, 0.35, { decay: 0.2 }); },
  resonance: (c, d, w, t) => {
    wind(c, w, t, 0, 1.2, 0.7, { f1: 600, f2: 3000, q: 3 });
    [B[0], B[1], B[3]].forEach((n, i) => bell(c, w, t + 0.5 + i * 0.12, n + 12, 0, 0.4, { decay: 2.5 }));
  },
  peal: (c, d, w, t) => {
    bell(c, w, t, 50, 0, 0.95, { decay: 6, hum: 0.6 });
    kick(c, d, t, 0, 0, 0.8);
    B.forEach((n, i) => bell(c, w, t + 0.1 + i * 0.085, n + 12, 0, 0.42, { decay: 2.2 }));
  },
  hush: (c, d, w, t) => {
    wind(c, w, t, 0, 1.6, 0.6, { f1: 1800, f2: 250, q: 2 });
    tone(c, w, t, 'sine', 300, 150, 1.4, 0.06, 0.6);
  },
  door: (c, d, w, t) => {
    drum(c, w, t, 0, 0, 0.8, { f: 70, ring: 0.5 });
    tone(c, d, t + 0.02, 'sawtooth', 110, 85, 0.35, 0.03, 0.08);
    sweep(c, d, t, 0.06, 'bandpass', 1200, 800, 3, 0.3, 0.002);
  },
  coin: (c, d, w, t) => { bell(c, w, t, 83, 0, 0.4, { decay: 0.6, ratio: 3.5 }); bell(c, w, t + 0.07, 88, 0, 0.45, { decay: 1, ratio: 3.5 }); },
  // the held route-lock card can now be dismissed: two soft harp notes, a rising fourth, very quiet
  ready: (c, d, w, t) => { harp(c, w, t, 69, 0, 0.45, { decay: 1.4, bright: 3 }); harp(c, w, t + 0.16, 74, 0, 0.5, { decay: 2, bright: 3 }); },
  // "the bells' favour" granted: a warm D-major bell chord rolled upward over a low hum and a swell
  favour: (c, d, w, t) => {
    bell(c, w, t, 62, 0, 0.45, { decay: 4.5, bright: 0.6, hum: 0.5 });
    [74, 78, 81].forEach((n, i) => bell(c, w, t + 0.12 + i * 0.11, n, 0, 0.42, { decay: 3.2, bright: 0.7 }));
    pad(c, w, t + 0.1, 69, 0.9, 0.7, { att: 0.35, rel: 1.4, wave: 'triangle', cut: 1800 });
  },
  // equip confirm: a small buckle-clink and a bright pluck
  equip: (c, d, w, t) => {
    sweep(c, d, t, 0.05, 'bandpass', 4200, 3000, 4, 0.35, 0.002);
    bell(c, w, t + 0.01, 88, 0, 0.3, { decay: 0.35, ratio: 3.5, bright: 0.8 });
    harp(c, w, t + 0.05, 81, 0, 0.5, { decay: 0.7, bright: 4 });
  },
  page: (c, d, w, t) => { sweep(c, d, t, 0.2, 'bandpass', 2500, 5000, 0.8, 0.22, 0.06); },
};

// loudness trim per sfx (linear), set from measurement so sfx sit consistently above the music
export const SFX_GAIN = {ready: 0.8, favour: 0.9, equip: 1.8, bell: 0.87, bigbell: 0.78, step: 14.21, confirm: 1.52, cancel: 1.74, cursor: 5.14, hit: 2.86, slash: 2.89, crit: 1.14, miss: 3.81, flame: 1.76, frost: 0.95, storm: 1.41, tone: 0.83, heal: 0.69, buff: 1.01, debuff: 1.34, down: 1.31, levelup: 0.83, chest: 0.82, save: 0.87, swap: 2.49, resonance: 0.85, peal: 0.78, hush: 2.04, door: 1.38, coin: 1.33, page: 2.17};
