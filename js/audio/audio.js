// Seven Bells North — public audio API (contract: docs/architecture.md "Audio interface").
// audio.init() on first user gesture; every method is a safe no-op before init or without WebAudio.
import { createMixer, Player, MUSIC_BASE, SFX_BASE } from './engine.js';
import { TRACKS } from './score.js';
import { SFX } from './sfx.js';
import { VOICES, stats } from './voices.js';
import { BELLS } from './theory.js';

let ctx = null, mix = null, timer = null, failed = false;
let cur = null, curId = null;          // current Player and its id
const old = [];                        // players fading out
let pending = undefined;               // music request made before init: { id, fade }
let vols = { music: 1, sfx: 1 };
let hushAmt = 0;
const lastSfx = {};

const LOOK_VISIBLE = 0.3, LOOK_HIDDEN = 1.6, TICK = 40;
const lookahead = () => (typeof document !== 'undefined' && document.hidden ? LOOK_HIDDEN : LOOK_VISIBLE);
const curve = (v) => { v = Math.max(0, Math.min(1, +v || 0)); return v * v; };

function tick() {
  if (!ctx) return;
  try {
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
        ctx = new AC({ latencyHint: 'interactive' });
        mix = createMixer(ctx);
        applyVolumes();
        if (hushAmt) audio.hush(hushAmt);
        timer = setInterval(tick, TICK);
        if (typeof document !== 'undefined') {
          document.addEventListener('visibilitychange', () => { if (!document.hidden) { try { ctx.resume(); } catch (e) { /* */ } } tick(); });
        }
        if (pending !== undefined) { const p = pending; pending = undefined; startMusic(p.id, p.fade); }
      }
      if (ctx.state !== 'running') ctx.resume().catch(() => {});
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
      SFX[id](ctx, [mix.sfxIn], [mix.sfxIn, mix.sfxRevIn], t);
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
      if (!mix) return;
      const t = ctx.currentTime;
      mix.hushLP.frequency.setTargetAtTime(20000 * Math.pow(220 / 20000, hushAmt), t, 0.4);
      mix.hushG.gain.setTargetAtTime(1 - 0.75 * hushAmt, t, 0.4);
    } catch (e) { /* */ }
  },
};

// dev/test hooks (not part of the contract)
export const audioDev = {
  get ctx() { return ctx; }, get mix() { return mix; }, get current() { return curId; },
  get player() { return cur; }, stats, tracks: TRACKS, sfxIds: Object.keys(SFX),
};
