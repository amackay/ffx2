// Seven Bells North — boot, main loop, scene manager.
import { layout, view, ctx, ui, resetTransform, FAST, TOUCH } from './core/view.js';
import { S, Jump } from './core/game.js';
import { G, settings, newGame, load, setAreaNamer, saveSettings, autosave } from './core/state.js';
import { loadArt, loadAudio, loadData, audio, A, failed } from './core/deps.js';
import { onFirstGesture, onEveryGesture, clearHandlers } from './core/input.js';
import { ready as scriptsReady, loadedFiles } from './data/script/index.js';
import { runScene } from './core/script.js';
import { runRoad, areaName } from './scene/road.js';
import { runTitle } from './ui/title.js';
import { runCredits } from './scene/credits.js';
import { closeDialogue } from './ui/dialogue.js';
import { fade, fadeInstant, toast } from './ui/dom.js';
import { battleModule } from './scene/battle.js';
import { anyBuyable } from './ui/menu.js';

layout();

// ---------- main loop ----------
// A throwing update/draw is logged once (per function) and the loop keeps going.
const failedFns = new WeakSet();
function logOnce(fn, tag, e) { if (fn && !failedFns.has(fn)) { failedFns.add(fn); console.error(tag, e); } }
let last = performance.now(), frameN = 0, lastWall = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  S.t += dt;
  if (document.body.dataset.mode !== S.mode) document.body.dataset.mode = S.mode;
  // play time: wall-clock while the tab is visible, in every in-game mode (battles and menus included)
  const wall = now - lastWall; lastWall = now;
  if (S.mode !== 'title' && S.mode !== 'credits' && S.mode !== 'boot' && document.visibilityState === 'visible' && wall > 0 && wall < 5000)
    G.playMs = (G.playMs || 0) + wall;
  try { if (S.update) S.update(dt); } catch (e) { logOnce(S.update, '[update]', e); }
  // ?fast=1 (tests): paint every 3rd frame; phones: half rate while the road is idle. Logic runs every frame.
  frameN++;
  const paint = FAST ? frameN % 3 === 0 : !(TOUCH && S.mode === 'road' && S.roadIdle && frameN % 2);
  if (S.mode !== 'battle' && S.draw && paint) {
    resetTransform();
    try { S.draw(ctx, view.W, view.H, S.t, dt); } catch (e) { logOnce(S.draw, '[draw]', e); }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---------- flow ----------
function resetUI() {
  closeDialogue();
  clearHandlers();
  ui.querySelectorAll('.layer').forEach(l => l.remove());
  document.body.classList.remove('in-battle');
  S.pendingJump = null; S.paused = false;
  S.update = null; S.road = null; S.puzzle = null; S.choices = null; S.chooseFn = null; S.advanceFn = null; S.gameover = false; S.menuOpen = false;
  audio.hush(0);
}

async function play(start) {
  let next = start;
  for (;;) {
    let r;
    if (next.scene) r = await runScene(next.scene);
    else r = await runRoad(next.road, next.x);
    if (r.kind === 'area') next = { road: r.area, x: r.x };
    else if (r.kind === 'credits') { await fade('out', 800); fadeInstant(false); await runCredits(); return; }
    else next = { road: G.area, x: G.x };
  }
}

async function session(start) {
  for (;;) {
    try { await play(start); return; }
    catch (e) {
      if (!(e instanceof Jump)) throw e;
      await fade('out', 300);
      resetUI();
      if (e.to.load && load(e.to.load)) { start = { road: G.area, x: G.x }; toast('Loaded.'); continue; }
      return; // title
    }
  }
}

// Couldn't load a module even after retries: say so plainly instead of playing on placeholder art.
function loadFailedScreen(list) {
  const splash = document.getElementById('splash');
  if (splash) splash.remove();
  const box = document.createElement('div');
  box.id = 'load-failed';
  box.innerHTML = `<div class="lf-t">Couldn't load the game</div><p>The connection dropped while the bells were being hung.</p><button type="button">Tap to retry</button><small>${list.map(p => p.replace(/^\.\.\//, '')).join(', ')}</small>`;
  box.querySelector('button').addEventListener('click', () => location.reload());
  document.body.append(box);
  window.__t && (window.__t.loadFailed = list);
}

async function main() {
  await Promise.all([loadArt(), loadAudio(), loadData(), scriptsReady]);
  if (failed.size) { loadFailedScreen([...failed]); return; }
  setAreaNamer(areaName);
  audio.setVolumes({ music: settings.music, sfx: settings.sfx });
  onFirstGesture(() => { audio.init(); audio.setVolumes({ music: settings.music, sfx: settings.sfx }); });
  // iOS suspends/locks the AudioContext; init() is idempotent and resumes it if not running
  onEveryGesture(() => audio.init());
  document.getElementById('game').classList.add('ready');
  for (;;) {
    resetUI();
    const choice = await runTitle();
    S.ended = false;   // stays true on the title after the credits (tests poll it), cleared when play resumes
    await fade('out', 500);
    ui.querySelectorAll('.title-layer').forEach(l => l.remove());   // never let the title show through scene one
    try {
      if (choice.newGame) { newGame(); await session({ scene: 'prologue_open' }); }
      else if (choice.load && load(choice.load)) await session({ road: G.area, x: G.x });
    } catch (e) {
      console.error('[flow]', e);
      await new Promise(r => setTimeout(r, 300));
    }
    await fade('out', 400);
  }
}

// keep progress when a phone backgrounds the tab
const saveOnHide = () => {
  if (S.mode === 'road' && S.road && !S.road.info.busy) autosave();
  // mid-scene after a checkpoint: make sure the checkpoint save is the latest one on disk
  else if (S.cpSave) { try { localStorage.setItem('sbn.save.v1.auto', S.cpSave); } catch (e) { /* */ } }
};
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveOnHide(); });
window.addEventListener('pagehide', saveOnHide);

// ---------- test hooks ----------
window.__t = {
  G, settings, S,
  get ended() { return S.ended; },
  state() {
    const o = { mode: S.mode, scene: S.sceneId, area: G.area, chapter: G.chapter, route: G.route, aff: { ...G.aff },
      party: G.party.slice(), gameover: S.gameover, battleError: !!S.battleError, ended: S.ended, menu: S.menuOpen };
    if (S.dialogue) o.dialogue = { ...S.dialogue };
    if (S.choices) o.choices = S.choices;
    if (S.advanceFn) o.canAdvance = true;
    if (S.road) o.road = S.road.info;
    if (S.innerScene) o.inner = S.innerScene;
    if (S.bg) o.bg = S.bg;
    if (S.puzzle) o.puzzle = { id: S.puzzle.id, phase: S.puzzle.phase, phrase: S.puzzle.phrase, attempts: S.puzzle.attempts, input: S.puzzle.input.length };
    if (S.mode === 'battle') o.battle = window.__t.battle();
    return o;
  },
  advance() { if (S.advanceFn) { S.advanceFn(); return true; } return false; },
  choices() { return S.choices || []; },
  choose(i) { if (S.chooseFn) { S.chooseFn(i); return true; } return false; },
  walkTo(x) { if (S.road) { S.road.walkTo(x); return true; } return false; },
  interact(i) { if (S.road) { S.road.interact(i); return true; } return false; },
  battle() {
    const m = battleModule();
    let extra = null;
    try {
      if (m && typeof m.summary === 'function') extra = m.summary();
      else if (S.mode === 'battle' && window.__battle && typeof window.__battle.summary === 'function') {
        const x = window.__battle.summary();
        extra = { turn: x.turn, over: x.over, current: x.current, hp: (x.units || []).map(u => u.hp).join(',') };
      }
    } catch (e) { /* */ }
    return { ...(S.battleSummary || {}), ...(extra || {}) };
  },
  setSpeed(n) { settings.battleSpeed = n; saveSettings(); },
  setAuto(b) { settings.auto = !!b; saveSettings(); },
  // review tooling (tests/shots.mjs): speed up walking / battles without ?fast visuals
  setTravel(mul) { S.walkMul = +mul || 1; },
  setBattleFast(b) { S.battleFast = !!b; },
  chimesReady() { return anyBuyable(); },
  puzzlePress(i) { if (S.puzzle && S.puzzle.press) S.puzzle.press(i); },
  scripts: loadedFiles,
  fast: FAST,
};

main().catch(e => console.error('[boot]', e));
