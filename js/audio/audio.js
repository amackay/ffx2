// Seven Bells North — public audio API (contract: docs/architecture.md "Audio interface").
// audio.init() on first user gesture; every method is a safe no-op before init or without WebAudio.
import { createMixer, Player, setHush, MUSIC_BASE, SFX_BASE } from './engine.js';
import { TRACKS } from './score.js';
import { SFX, SFX_GAIN } from './sfx.js';
import { VOICES, stats } from './voices.js';
import { BELLS } from './theory.js';

let ctx = null, mix = null, timer = null, failed = false;
let cur = null, curId = null;          // current Player and its id
const old = [];                        // players fading out
let pending = undefined;               // music request made before init: { id, fade }
let vols = { music: 1, sfx: 1 };
let hushAmt = 0;
const lastSfx = {};
function resume() { try { const r = ctx && ctx.resume && ctx.resume(); if (r && r.catch) r.catch(() => {}); } catch (e) { /* */ } }

const LOOK_VISIBLE = 0.3, LOOK_HIDDEN = 1.6, TICK = 40;
// Adaptive lookahead: if the main thread is slow (low-end phone, heavy frames) the gap between timer
// ticks grows, so we schedule further ahead: 1.5x the worst recent gap + 0.1 s (decaying), 0.3–2 s.
let lastTick = 0, slowGap = 0;
const lookahead = () => {
  if (typeof document !== 'undefined' && document.hidden) return LOOK_HIDDEN;
  return Math.min(2, Math.max(LOOK_VISIBLE, slowGap * 1.5 + 0.1));
};
const curve = (v) => { v = Math.max(0, Math.min(1, +v || 0)); return v * v; };

function tick() {
  if (!ctx) return;
  try {
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (lastTick) { const gap = (nowMs - lastTick) / 1000; slowGap = gap > slowGap ? Math.min(gap, 1.2) : slowGap * 0.995; }
    lastTick = nowMs;
    const until = ctx.currentTime + lookahead();
    if (cur) cur.pump(until);
    for (let i = old.length - 1; i >= 0; i--) if (old[i].dead < ctx.currentTime) old.splice(i, 1);
  } catch (e) { /* never let the scheduler die */ }
}

function applyVolumes() {
  if (!mix) return;
  const t = ctx.currentTime;
  mix.musicVol.gain.setTargetAtTime(MUSIC_BASE * curve(vols.music), t, 0.05);
  mix.sfxVol.gain.setTargetAtTime(SFX_BASE * curve(vols.sfx), t, 0.05);
}

function startMusic(id, fade) {
  const t = ctx.currentTime + 0.06;
  if (cur) { cur.stop(t, fade); cur.dead = t + fade + 8; old.push(cur); cur = null; }
  curId = id;
  if (id && TRACKS[id]) {
    cur = new Player(ctx, mix, TRACKS[id], t + (fade > 0.3 ? fade * 0.25 : 0), fade > 0.3 ? Math.min(fade, 2) : 0);
    cur.pump(ctx.currentTime + lookahead());
  }
}

export const audio = {
  init() {
    if (failed) return;
    try {
      if (!ctx) {
        const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
        if (!AC) { failed = true; return; }
        try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { ctx = new AC(); }
        // iOS/Safari unlock: start a silent one-sample buffer inside the user gesture
        try { const b = ctx.createBuffer(1, 1, ctx.sampleRate), s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); s.start(0); } catch (e) { /* */ }
        mix = createMixer(ctx);
        applyVolumes();
        if (hushAmt) audio.hush(hushAmt);
        timer = setInterval(tick, TICK);
        if (typeof document !== 'undefined') {
          const wake = () => { if (!document.hidden && ctx && ctx.state !== 'running') { resume(); } tick(); };
          document.addEventListener('visibilitychange', wake);
          window.addEventListener('pageshow', wake);
          window.addEventListener('focus', wake);
          ctx.onstatechange = () => { if (ctx.state === 'interrupted' && !document.hidden) setTimeout(wake, 300); };
        }
        if (pending !== undefined) { const p = pending; pending = undefined; startMusic(p.id, p.fade); }
      }
      if (ctx.state !== 'running') resume();
    } catch (e) { failed = true; ctx = null; mix = null; }
  },
  music(id, opts) {
    try {
      const fade = opts && opts.fade != null ? +opts.fade : 1;
      id = id || null;
      if (id && !TRACKS[id]) return;           // unknown track: ignore
      if (!ctx) { pending = { id, fade }; return; }
      if (id === curId) return;
      startMusic(id, Math.max(0, +fade || 0));
    } catch (e) { /* */ }
  },
  sfx(id) {
    try {
      if (!ctx || !SFX[id]) return;
      const t = ctx.currentTime + 0.005;
      if (lastSfx[id] && t - lastSfx[id] < 0.03) return; // de-dupe accidental double fires
      lastSfx[id] = t;
      const k = SFX_GAIN[id] ?? 1;
      if (k === 1) { SFX[id](ctx, [mix.sfxIn], [mix.sfxIn, mix.sfxRevIn], t); return; }
      const dry = ctx.createGain(), wet = ctx.createGain();
      dry.gain.value = k; wet.gain.value = k;
      dry.connect(mix.sfxIn); wet.connect(mix.sfxRevIn);
      SFX[id](ctx, [dry], [dry, wet], t);
      setTimeout(() => { try { dry.disconnect(); wet.disconnect(); } catch (e) { /* */ } }, 9000);
    } catch (e) { /* */ }
  },
  setVolumes(v = {}) {
    try {
      if (v.music != null) vols.music = +v.music;
      if (v.sfx != null) vols.sfx = +v.sfx;
      applyVolumes();
    } catch (e) { /* */ }
  },
  bellNote(i) {
    try {
      if (!ctx) return;
      i = Math.round(+i);
      if (!(i >= 0 && i < 7)) return;
      const t = ctx.currentTime + 0.005;
      VOICES.bell(ctx, [mix.sfxIn, mix.sfxRevIn], t, BELLS[i], 0, 0.85, { decay: 3.6 });
    } catch (e) { /* */ }
  },
  hush(a) {
    try {
      hushAmt = Math.max(0, Math.min(1, +a || 0));
      if (mix) setHush(ctx, mix, hushAmt);
    } catch (e) { /* */ }
  },
};

// dev/test hooks (not part of the contract)
export const audioDev = {
  get ctx() { return ctx; }, get mix() { return mix; }, get current() { return curId; },
  get player() { return cur; }, stats, tracks: TRACKS, sfxIds: Object.keys(SFX),
};
