// Seven Bells North — synthesis voices. Pure WebAudio; works with AudioContext and OfflineAudioContext.
// Every voice: fn(ctx, dests[], t, midi, durSeconds, vel 0..1, opts) -> end time (seconds).
// A voice builds a few short-lived nodes, connects its final gain to every node in `dests`,
// schedules its own envelope and stops its sources at the end (so nothing leaks).

export const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

const noiseCache = new WeakMap();
export function noiseBuffer(ctx) {
  let b = noiseCache.get(ctx);
  if (b) return b;
  const len = Math.floor(ctx.sampleRate * 2);
  b = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = b.getChannelData(0);
  let s = 0x2468ace;
  for (let i = 0; i < len; i++) { s = (s * 1103515245 + 12345) >>> 0; d[i] = (s / 4294967296) * 2 - 1; }
  noiseCache.set(ctx, b);
  return b;
}

// live-note accounting (used by the engine for polyphony limits and by the lab for stats)
export const stats = { active: 0, peak: 0, total: 0 };
function track(src, nodes) {
  stats.active++; stats.total++; if (stats.active > stats.peak) stats.peak = stats.active;
  src.onended = () => {
    stats.active--;
    for (const n of nodes) { try { n.disconnect(); } catch (e) { /* ignore */ } }
  };
}

function connectAll(node, dests) { for (const d of dests) if (d) node.connect(d); }

function osc(ctx, type, freq, t) {
  const o = ctx.createOscillator();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  return o;
}
function gain(ctx, v = 0) { const g = ctx.createGain(); g.gain.value = v; return g; }
function noiseSrc(ctx, t) {
  const s = ctx.createBufferSource();
  s.buffer = noiseBuffer(ctx); s.loop = true;
  // pseudo-random start offset so repeated hits are not identical
  s._off = ((t * 7919.31) % 1.9);
  return s;
}
function startNoise(s, t, end) { s.start(t, s._off); s.stop(end); }

// percussive exponential envelope: 0 -> peak in att, then decays (reaches -60 dB at `ring` seconds)
function pluckEnv(g, t, peak, att, ring) {
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + att);
  g.gain.setTargetAtTime(0, t + att, Math.max(0.005, ring / 6.9));
}
// sustained envelope: attack, hold until t+dur, release
function susEnv(g, t, dur, peak, att, rel) {
  const a = Math.min(att, Math.max(0.005, dur));
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + a);
  if (dur > a) g.gain.setValueAtTime(peak, t + dur);
  g.gain.linearRampToValueAtTime(0, t + Math.max(dur, a) + rel);
  return t + Math.max(dur, a) + rel + 0.02;
}

// ---------------------------------------------------------------- FM bell (signature)
// Carrier + inharmonic modulator (ratio 1.4) whose index decays: a bright strike that mellows
// into a warm, slightly beating hum. Plus a "hum" partial an octave below and a shimmering
// detuned nominal an octave above.
export function bell(ctx, dests, t, m, dur, vel, o = {}) {
  const f = mtof(m);
  const ring = o.decay ?? Math.max(1.2, Math.min(7, 5.5 - (m - 60) * 0.06));
  const bright = o.bright ?? 1;
  const out = gain(ctx, vel * 0.3);
  const car = osc(ctx, 'sine', f, t);
  const mod = osc(ctx, 'sine', f * (o.ratio ?? 1.4), t);
  const modG = gain(ctx, 0);
  const idx0 = 2.4 * bright * Math.min(1, 1400 / f) * f * 1.4, idx1 = 0.25 * f * 1.4;
  modG.gain.setValueAtTime(idx0, t);
  modG.gain.setTargetAtTime(idx1, t, 0.12 + 0.25 / bright);
  mod.connect(modG); modG.connect(car.frequency);
  const carG = gain(ctx); pluckEnv(carG, t, 1, 0.003, ring);
  car.connect(carG); carG.connect(out);
  const hum = osc(ctx, 'sine', f * 0.5 * 1.0008, t);
  const humG = gain(ctx); pluckEnv(humG, t, (o.hum ?? 0.4), 0.02, ring * 1.25);
  hum.connect(humG); humG.connect(out);
  const nom = osc(ctx, 'sine', f * 2.003, t);
  const nomG = gain(ctx); pluckEnv(nomG, t, 0.16 * bright, 0.002, ring * 0.35);
  nom.connect(nomG); nomG.connect(out);
  connectAll(out, dests);
  const end = t + ring * 1.25 + 0.05;
  for (const s of [car, mod, hum, nom]) { s.start(t); s.stop(end); }
  track(car, [out, car, mod, modG, carG, hum, humG, nom, nomG]);
  return end;
}

// ---------------------------------------------------------------- soft pad
export function pad(ctx, dests, t, m, dur, vel, o = {}) {
  const f = mtof(m);
  const out = gain(ctx);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass';
  const cut = o.cut ?? 1300;
  lp.frequency.setValueAtTime(cut * 0.6, t);
  lp.frequency.linearRampToValueAtTime(cut, t + Math.min(dur, 2));
  lp.Q.value = 0.4;
  const type = o.wave ?? 'sawtooth';
  const a = osc(ctx, type, f, t); a.detune.value = -6;
  const b = osc(ctx, type, f, t); b.detune.value = 7;
  a.connect(lp); b.connect(lp); lp.connect(out);
  const end = susEnv(out, t, dur, vel * 0.09, o.att ?? 0.9, o.rel ?? 1.4);
  connectAll(out, dests);
  a.start(t); b.start(t); a.stop(end); b.stop(end);
  track(a, [out, lp, a, b]);
  return end;
}

// ---------------------------------------------------------------- harp / plucked string
export function harp(ctx, dests, t, m, dur, vel, o = {}) {
  const f = mtof(m);
  const ring = o.decay ?? Math.max(0.8, 3.2 - (m - 55) * 0.04);
  const out = gain(ctx);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.7;
  const top = Math.min(9000, f * (o.bright ?? 8));
  lp.frequency.setValueAtTime(top, t);
  lp.frequency.setTargetAtTime(Math.max(f * 1.5, 500), t + 0.005, 0.12);
  const a = osc(ctx, o.guitar ? 'sawtooth' : 'triangle', f, t);
  const b = osc(ctx, 'sine', f * 2, t);
  const bG = gain(ctx, 0.25);
  a.connect(lp); b.connect(bG); bG.connect(lp); lp.connect(out);
  pluckEnv(out, t, vel * (o.guitar ? 0.26 : 0.4), 0.003, ring);
  connectAll(out, dests);
  const end = t + ring + 0.05;
  a.start(t); b.start(t); a.stop(end); b.stop(end);
  track(a, [out, lp, a, b, bG]);
  return end;
}

// ---------------------------------------------------------------- warm bass
export function bass(ctx, dests, t, m, dur, vel, o = {}) {
  const f = mtof(m);
  const out = gain(ctx);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.8;
  lp.frequency.setValueAtTime(o.cut ?? 600, t);
  const a = osc(ctx, 'sine', f, t);
  const b = osc(ctx, o.wave ?? 'triangle', f, t);
  const bG = gain(ctx, o.edge ?? 0.45);
  a.connect(lp); b.connect(bG); bG.connect(lp); lp.connect(out);
  let end;
  if (o.pluck) { pluckEnv(out, t, vel * 0.26, 0.008, o.pluck); end = t + o.pluck + 0.05; }
  else end = susEnv(out, t, dur * 0.95, vel * 0.17, 0.015, 0.12);
  connectAll(out, dests);
  a.start(t); b.start(t); a.stop(end); b.stop(end);
  track(a, [out, lp, a, b, bG]);
  return end;
}

// ---------------------------------------------------------------- flute / voice-like lead
export function flute(ctx, dests, t, m, dur, vel, o = {}) {
  const f = mtof(m);
  const out = gain(ctx);
  const a = osc(ctx, 'sine', f, t);
  const b = osc(ctx, 'triangle', f * 2, t);
  const bG = gain(ctx, 0.08);
  const lfo = osc(ctx, 'sine', 4.8 + (m % 3) * 0.2, t);
  const lfoG = gain(ctx, 0);
  const depth = f * (o.vib ?? 0.006);
  lfoG.gain.setValueAtTime(0, t);
  if (dur > 0.35) lfoG.gain.linearRampToValueAtTime(depth, t + Math.min(dur, 0.25 + dur * 0.4));
  lfo.connect(lfoG); lfoG.connect(a.frequency); lfoG.connect(b.detune);
  // breath: a puff of band-passed noise at the onset
  const n = noiseSrc(ctx, t);
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = Math.min(8000, f * 2.5); bp.Q.value = 1.2;
  const nG = gain(ctx); nG.gain.setValueAtTime(0, t);
  nG.gain.linearRampToValueAtTime(vel * 0.05 * (o.breath ?? 1), t + 0.03); nG.gain.setTargetAtTime(vel * 0.008 * (o.breath ?? 1), t + 0.03, 0.08);
  n.connect(bp); bp.connect(nG); nG.connect(out);
  const sum = gain(ctx, 1);
  a.connect(sum); b.connect(bG); bG.connect(sum); sum.connect(out);
  const end = susEnv(out, t, dur * (o.legato ?? 0.96), vel * 0.16, o.att ?? 0.06, o.rel ?? 0.18);
  connectAll(out, dests);
  for (const s of [a, b, lfo]) { s.start(t); s.stop(end); }
  startNoise(n, t, end);
  track(a, [out, a, b, bG, lfo, lfoG, n, bp, nG, sum]);
  return end;
}

// a soft wordless "oo" voice: detuned saws through a low formant filter
export function voice(ctx, dests, t, m, dur, vel, o = {}) {
  const f = mtof(m);
  const out = gain(ctx);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = o.cut ?? 900; lp.Q.value = 2.5;
  const a = osc(ctx, 'sawtooth', f, t); a.detune.value = -5;
  const b = osc(ctx, 'triangle', f, t); b.detune.value = 5;
  const lfo = osc(ctx, 'sine', 5.1, t); const lfoG = gain(ctx, 0);
  lfoG.gain.setValueAtTime(0, t); lfoG.gain.linearRampToValueAtTime(f * 0.007, t + Math.min(dur, 0.6));
  lfo.connect(lfoG); lfoG.connect(a.frequency); lfoG.connect(b.frequency);
  a.connect(lp); b.connect(lp); lp.connect(out);
  const end = susEnv(out, t, dur, vel * 0.1, o.att ?? 0.18, o.rel ?? 0.5);
  connectAll(out, dests);
  for (const s of [a, b, lfo]) { s.start(t); s.stop(end); }
  track(a, [out, lp, a, b, lfo, lfoG]);
  return end;
}

// brassy swell for the heavy tracks: saws through an enveloped low-pass
export function brass(ctx, dests, t, m, dur, vel, o = {}) {
  const f = mtof(m);
  const out = gain(ctx);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 1;
  lp.frequency.setValueAtTime(f * 1.2, t);
  lp.frequency.linearRampToValueAtTime(Math.min(7000, f * (o.open ?? 5)), t + 0.08);
  lp.frequency.setTargetAtTime(Math.min(5000, f * 2.6), t + 0.1, 0.3);
  const a = osc(ctx, 'sawtooth', f, t); a.detune.value = -4;
  const b = osc(ctx, 'sawtooth', f, t); b.detune.value = 5;
  a.connect(lp); b.connect(lp); lp.connect(out);
  const end = susEnv(out, t, dur * 0.95, vel * 0.1, o.att ?? 0.05, o.rel ?? 0.2);
  connectAll(out, dests);
  a.start(t); b.start(t); a.stop(end); b.stop(end);
  track(a, [out, lp, a, b]);
  return end;
}

// ---------------------------------------------------------------- percussion
export function kick(ctx, dests, t, m, dur, vel) {
  const out = gain(ctx);
  const a = osc(ctx, 'sine', 120, t);
  a.frequency.exponentialRampToValueAtTime(44, t + 0.12);
  pluckEnv(out, t, vel * 0.6, 0.003, 0.45);
  a.connect(out); connectAll(out, dests);
  const end = t + 0.5;
  a.start(t); a.stop(end);
  track(a, [out, a]);
  return end;
}
export function drum(ctx, dests, t, m, dur, vel, o = {}) { // frame drum / low tom
  const f0 = o.f ?? 98;
  const out = gain(ctx);
  const a = osc(ctx, 'sine', f0 * 1.3, t);
  a.frequency.exponentialRampToValueAtTime(f0, t + 0.06);
  const aG = gain(ctx); pluckEnv(aG, t, vel * 0.55, 0.004, o.ring ?? 0.7);
  const n = noiseSrc(ctx, t);
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f0 * 3.5; bp.Q.value = 1.1;
  const nG = gain(ctx); pluckEnv(nG, t, vel * 0.35, 0.002, 0.12);
  a.connect(aG); aG.connect(out); n.connect(bp); bp.connect(nG); nG.connect(out);
  out.gain.value = 1; connectAll(out, dests);
  const end = t + (o.ring ?? 0.7) + 0.05;
  a.start(t); a.stop(end); startNoise(n, t, end);
  track(a, [out, a, aG, n, bp, nG]);
  return end;
}
export function snare(ctx, dests, t, m, dur, vel) {
  const out = gain(ctx, 1);
  const n = noiseSrc(ctx, t);
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2200; bp.Q.value = 0.6;
  const nG = gain(ctx); pluckEnv(nG, t, vel * 0.32, 0.002, 0.22);
  const a = osc(ctx, 'triangle', 196, t); a.frequency.exponentialRampToValueAtTime(150, t + 0.05);
  const aG = gain(ctx); pluckEnv(aG, t, vel * 0.3, 0.002, 0.12);
  n.connect(bp); bp.connect(nG); nG.connect(out); a.connect(aG); aG.connect(out);
  connectAll(out, dests);
  const end = t + 0.3;
  a.start(t); a.stop(end); startNoise(n, t, end);
  track(a, [out, n, bp, nG, a, aG]);
  return end;
}
function noiseHit(ctx, dests, t, vel, type, freq, q, att, ring, peak) {
  const out = gain(ctx);
  const n = noiseSrc(ctx, t);
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  n.connect(f); f.connect(out);
  pluckEnv(out, t, vel * peak, att, ring);
  connectAll(out, dests);
  const end = t + ring + 0.03;
  startNoise(n, t, end);
  track(n, [out, n, f]);
  return end;
}
export function hat(ctx, dests, t, m, dur, vel, o = {}) {
  return noiseHit(ctx, dests, t, vel, 'highpass', 7500, 0.7, 0.001, o.open ? 0.35 : 0.06, 0.55);
}
export function shaker(ctx, dests, t, m, dur, vel) {
  return noiseHit(ctx, dests, t, vel, 'bandpass', 5500, 0.9, 0.025, 0.09, 0.8);
}
// wind: band-passed noise sweeping between two centre frequencies across the note
export function wind(ctx, dests, t, m, dur, vel, o = {}) {
  const out = gain(ctx);
  const n = noiseSrc(ctx, t);
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = o.q ?? 5;
  const f1 = o.f1 ?? mtof(m), f2 = o.f2 ?? mtof(m) * 1.6;
  bp.frequency.setValueAtTime(f1, t);
  bp.frequency.exponentialRampToValueAtTime(f2, t + dur * 0.55);
  bp.frequency.exponentialRampToValueAtTime(f1 * 0.9, t + dur);
  n.connect(bp); bp.connect(out);
  const end = susEnv(out, t, dur * 0.6, vel * 0.5, dur * 0.4, dur * 0.4);
  connectAll(out, dests);
  startNoise(n, t, end);
  track(n, [out, n, bp]);
  return end;
}

export const VOICES = { bell, pad, harp, bass, flute, voice, brass, kick, drum, snare, hat, shaker, wind };
