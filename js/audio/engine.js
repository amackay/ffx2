// Seven Bells North — mixer graph + sequencer player. Works with live or offline contexts.
import { VOICES, stats } from './voices.js';

// Generated reverb impulse: stereo decaying noise that darkens over time (no files).
function impulse(ctx, secs, decay, dark) {
  const len = Math.floor(ctx.sampleRate * secs);
  const b = ctx.createBuffer(2, len, ctx.sampleRate);
  let seed = 0x1234567;
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const x = (seed / 4294967296) * 2 - 1;
      const p = i / len;
      const k = 0.9 - dark * p * 0.8; // one-pole lowpass gets darker with time
      lp = lp + (1 - k) * (x - lp) * 1;
      const pre = i < ctx.sampleRate * 0.012 ? 0 : 1;
      d[i] = pre * (lp * 0.6 + x * 0.4 * (1 - p)) * Math.pow(1 - p, decay);
    }
  }
  return b;
}

// soft-clip curve: linear to 0.62, then smoothly approaches 0.89 (-1 dBFS) — a hard guarantee against clipping
function clipCurve() {
  const n = 2048, c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1, a = Math.abs(x);
    const y = a < 0.62 ? a : 0.62 + 0.27 * Math.tanh((a - 0.62) / 0.27); // ceiling 0.89 = -1 dBFS
    c[i] = Math.sign(x) * y;
  }
  return c;
}

// The Hush eats sound: the music bus low-pass sweeps 20 kHz -> 220 Hz and the level drops by up to
// 12 dB. The cutoff moves on an exponential ramp (constant octaves per second, so no sudden "opening"
// at the bottom) and the gain on a linear ramp, both over 1.2 s, re-anchored from the analytically
// known current value so interrupting a transition never jumps.
const HUSH_T = 1.2;
export function setHush(ctx, mix, a) {
  a = Math.max(0, Math.min(1, +a || 0));
  const t = ctx.currentTime, h = mix._hush || (mix._hush = { t0: 0, f0: 20000, f1: 20000, g0: 1, g1: 1 });
  const k = Math.max(0, Math.min(1, (t - h.t0) / HUSH_T));
  const fNow = h.f0 * Math.pow(h.f1 / h.f0, k), gNow = h.g0 + (h.g1 - h.g0) * k;
  const f1 = 20000 * Math.pow(220 / 20000, a), g1 = 1 - 0.75 * a;
  const F = mix.hushLP.frequency, G = mix.hushG.gain;
  F.cancelScheduledValues(t); G.cancelScheduledValues(t);
  F.setValueAtTime(fNow, t); G.setValueAtTime(gNow, t);
  F.exponentialRampToValueAtTime(f1, t + HUSH_T); G.linearRampToValueAtTime(g1, t + HUSH_T);
  mix._hush = { t0: t, f0: fNow, f1, g0: gNow, g1 };
}

export const MUSIC_BASE = 0.42, SFX_BASE = 0.85;

export function createMixer(ctx) {
  const g = (v = 1) => { const n = ctx.createGain(); n.gain.value = v; return n; };
  const m = {};
  m.comp = ctx.createDynamicsCompressor();
  m.comp.threshold.value = -12; m.comp.knee.value = 8; m.comp.ratio.value = 8;
  m.comp.attack.value = 0.004; m.comp.release.value = 0.25;
  m.clip = ctx.createWaveShaper(); m.clip.curve = clipCurve();
  m.master = g(1);
  m.comp.connect(m.clip); m.clip.connect(m.master); m.master.connect(ctx.destination);

  // music: tracks -> musicIn (dry) / musicRevIn / own delay -> musicPost -> hush LP -> hushG -> musicVol -> comp
  m.musicIn = g(1); m.musicRevIn = g(1); m.musicPost = g(1);
  m.rev = ctx.createConvolver(); m.rev.normalize = true; m.rev.buffer = impulse(ctx, 3.4, 2.6, 0.9);
  m.revOut = g(0.9);
  m.musicRevIn.connect(m.rev); m.rev.connect(m.revOut); m.revOut.connect(m.musicPost);
  // (each Player owns its echo line — see Player — so a track change never re-times old echoes)
  m.musicIn.connect(m.musicPost);
  // tone: remove rumble/DC below ~40 Hz and take a little weight off the low end
  m.musicHP = ctx.createBiquadFilter(); m.musicHP.type = 'highpass'; m.musicHP.frequency.value = 40; m.musicHP.Q.value = 0.7;
  m.musicShelf = ctx.createBiquadFilter(); m.musicShelf.type = 'lowshelf'; m.musicShelf.frequency.value = 140; m.musicShelf.gain.value = -3;
  m.hushLP = ctx.createBiquadFilter(); m.hushLP.type = 'lowpass'; m.hushLP.frequency.value = 20000; m.hushLP.Q.value = 0.5;
  m.hushG = g(1); m.musicVol = g(MUSIC_BASE);
  m.musicPost.connect(m.musicHP); m.musicHP.connect(m.musicShelf); m.musicShelf.connect(m.hushLP);
  m.hushLP.connect(m.hushG); m.hushG.connect(m.musicVol); m.musicVol.connect(m.comp);

  // sfx: sfxIn / sfxRevIn (short room) -> sfxVol -> comp
  m.sfxIn = g(1); m.sfxRevIn = g(1); m.sfxVol = g(SFX_BASE);
  m.sfxRev = ctx.createConvolver(); m.sfxRev.normalize = true; m.sfxRev.buffer = impulse(ctx, 1.8, 3, 0.7);
  m.sfxRevOut = g(0.8);
  m.sfxRevIn.connect(m.sfxRev); m.sfxRev.connect(m.sfxRevOut); m.sfxRevOut.connect(m.sfxVol);
  m.sfxHP = ctx.createBiquadFilter(); m.sfxHP.type = 'highpass'; m.sfxHP.frequency.value = 35; m.sfxHP.Q.value = 0.7;
  m.sfxIn.connect(m.sfxVol); m.sfxVol.connect(m.sfxHP); m.sfxHP.connect(m.comp);
  return m;
}

// ---------------------------------------------------------------- track compilation
// track def: { bpm, delay:beats, intro?:[parts], parts:[{ v:'bell', line, vol, rev, dly, pan, o }] }
export function compile(def) {
  if (def._c) return def._c;
  const parts = [], sections = [];
  const mk = (list) => {
    if (!list || !list.length) return null;
    const ev = []; let len = 0;
    for (const p of list) {
      const pi = parts.length; parts.push(p);
      len = Math.max(len, p.line.len);
      for (const e of p.line.ev) ev.push({ t: e.t, p: pi, n: e.n, d: e.d, v: e.v });
    }
    ev.sort((a, b) => a.t - b.t || a.p - b.p);
    return { ev: ev.filter((e) => e.t < len - 1e-6), len: def.len || len };
  };
  const intro = mk(def.intro), loop = mk(def.parts);
  if (intro) sections.push(intro);
  def._c = { spb: 60 / def.bpm, intro, loop, parts, delay: def.delay ?? 1.5 };
  return def._c;
}

const MAX_ACTIVE = 72; // phone-friendly ceiling on simultaneously sounding notes

export class Player {
  constructor(ctx, mix, def, t0, fade = 0) {
    this.ctx = ctx; this.mix = mix; this.c = compile(def); this.t0 = t0;
    const g = (v) => { const n = ctx.createGain(); n.gain.value = v; return n; };
    this.fader = [g(0), g(0), g(0)];
    this.fader[0].connect(mix.musicIn); this.fader[1].connect(mix.musicRevIn);
    // private feedback delay, timed to this track's tempo and never changed afterwards
    const dt = Math.min(2.4, Math.max(0.05, this.c.delay * this.c.spb));
    this.dl = ctx.createDelay(2.5); this.dl.delayTime.value = dt;
    this.dlLP = ctx.createBiquadFilter(); this.dlLP.type = 'lowpass'; this.dlLP.frequency.value = 2600;
    this.dlFb = g(0.38); this.dlOut = g(0.7); this.dlRev = g(0.35);
    this.fader[2].connect(this.dl); this.dl.connect(this.dlLP); this.dlLP.connect(this.dlFb); this.dlFb.connect(this.dl);
    this.dlLP.connect(this.dlOut); this.dlOut.connect(mix.musicPost); this.dlLP.connect(this.dlRev); this.dlRev.connect(mix.rev);
    for (const f of this.fader) {
      const ts = Math.max(0, t0, ctx.currentTime);
      f.gain.setValueAtTime(fade > 0 ? 0 : 1, ts);
      if (fade > 0) f.gain.linearRampToValueAtTime(1, ts + fade);
    }
    this.nodes = this.c.parts.map((p) => {
      const vol = (p.vol ?? 0.8) * (def.gain ?? 1);
      const dry = g(vol), rev = g(vol * (p.rev ?? 0.3)), dly = g(vol * (p.dly ?? 0));
      let head = dry;
      if (p.pan && ctx.createStereoPanner) { const pn = ctx.createStereoPanner(); pn.pan.value = p.pan; dry.connect(pn); head = pn; }
      head.connect(this.fader[0]); rev.connect(this.fader[1]); dly.connect(this.fader[2]);
      return [dry, rev, (p.dly ?? 0) > 0 ? dly : null, head];
    });
    this.sec = this.c.intro ? this.c.intro : this.c.loop;
    this.idx = 0; this.base = 0; this.loops = 0; this.stopped = false;
  }
  // schedule every event starting before `until` (seconds); events already in the past are skipped
  pump(until) {
    if (this.stopped || !this.sec) return;
    const { spb } = this.c, now = this.ctx.currentTime;
    for (let guard = 0; guard < 4000; guard++) {
      const sec = this.sec;
      if (this.idx >= sec.ev.length) {
        if (!sec.ev.length && sec.len <= 0) return;
        this.base += sec.len; this.idx = 0;
        if (sec === this.c.loop) this.loops++;
        this.sec = this.c.loop;
        if (!this.sec) { this.stopped = true; return; }
        continue;
      }
      const e = sec.ev[this.idx];
      const at = this.t0 + (this.base + e.t) * spb;
      if (at >= until) return;
      this.idx++;
      if (at < now - 0.03) continue; // fell behind (tab stalled): skip rather than burst
      const p = this.c.parts[e.p];
      const fn = VOICES[p.v];
      if (!fn) continue;
      if (stats.active > MAX_ACTIVE && !p.lead) continue;
      const nd = this.nodes[e.p];
      const dests = [nd[0], nd[1], nd[2]];
      for (const n of e.n) {
        try { fn(this.ctx, dests, at, n + (p.tr || 0), e.d * spb, Math.min(1.4, e.v), p.o || {}); } catch (err) { /* keep going */ }
      }
    }
  }
  // fade out from `at` over `fade` seconds and stop scheduling
  stop(at, fade) {
    this.stopped = true;
    for (const f of this.fader) {
      if (f.gain.cancelAndHoldAtTime) f.gain.cancelAndHoldAtTime(at);
      else { f.gain.cancelScheduledValues(at); f.gain.setValueAtTime(f.gain.value, at); }
      f.gain.linearRampToValueAtTime(0, at + Math.max(0.02, fade));
    }
    const kill = () => { for (const n of [...this.fader, this.dl, this.dlLP, this.dlFb, this.dlOut, this.dlRev]) { try { n.disconnect(); } catch (e) { /* */ } } };
    if (typeof setTimeout === 'function' && this.ctx.constructor.name !== 'OfflineAudioContext') setTimeout(kill, (fade + 8) * 1000);
  }
  // position in beats of the next unscheduled event (for diagnostics)
  get beat() { const e = this.sec && this.sec.ev[this.idx]; return this.base + (e ? e.t : 0); }
}
