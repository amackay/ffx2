// Seven Bells North — boot, main loop, scene manager.
import { layout, view, ctx, ui, resetTransform, FAST } from './core/view.js';
import { S, Jump } from './core/game.js';
import { G, settings, newGame, load, setAreaNamer, saveSettings, autosave } from './core/state.js';
import { loadArt, loadAudio, loadData, audio, A } from './core/deps.js';
import { onFirstGesture, clearHandlers } from './core/input.js';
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
let last = performance.now(), frameN = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  S.t += dt;
  if (document.body.dataset.mode !== S.mode) document.body.dataset.mode = S.mode;
  if (S.mode !== 'title' && S.mode !== 'credits' && S.mode !== 'boot') G.playMs = (G.playMs || 0) + dt * 1000;
  try { if (S.update) S.update(dt); } catch (e) { console.error(e); S.update = null; }
  // ?fast=1 (tests): paint every 3rd frame only; logic still runs every frame
  if (S.mode !== 'battle' && S.draw && (!FAST || (++frameN % 3 === 0))) {
    resetTransform();
    try { S.draw(ctx, view.W, view.H, S.t, dt); } catch (e) { console.error('[draw]', e); S.draw = null; }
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

async function main() {
  await Promise.all([loadArt(), loadAudio(), loadData(), scriptsReady]);
  setAreaNamer(areaName);
  audio.setVolumes({ music: settings.music, sfx: settings.sfx });
  onFirstGesture(() => { audio.init(); audio.setVolumes({ music: settings.music, sfx: settings.sfx }); });
  document.getElementById('game').classList.add('ready');
  for (;;) {
    resetUI();
    S.ended = false;
    const choice = await runTitle();
    await fade('out', 500);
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
const saveOnHide = () => { if (S.mode === 'road' && S.road && !S.road.info.busy) autosave(); };
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveOnHide(); });
window.addEventListener('pagehide', saveOnHide);

// ---------- test hooks ----------
window.__t = {
  G, settings, S,
  get ended() { return S.ended; },
  state() {
    const o = { mode: S.mode, scene: S.sceneId, area: G.area, chapter: G.chapter, route: G.route, aff: { ...G.aff },
      party: G.party.slice(), gameover: S.gameover, ended: S.ended, menu: S.menuOpen };
    if (S.dialogue) o.dialogue = { ...S.dialogue };
    if (S.choices) o.choices = S.choices;
    if (S.advanceFn) o.canAdvance = true;
    if (S.road) o.road = S.road.info;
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
    try { if (m && typeof m.summary === 'function') extra = m.summary(); else if (m && typeof m.battleSummary === 'function') extra = m.battleSummary(); } catch (e) { /* */ }
    return { ...(S.battleSummary || {}), ...(extra || {}) };
  },
  setSpeed(n) { settings.battleSpeed = n; saveSettings(); },
  setAuto(b) { settings.auto = !!b; saveSettings(); },
  chimesReady() { return anyBuyable(); },
  puzzlePress(i) { if (S.puzzle && S.puzzle.press) S.puzzle.press(i); },
  scripts: loadedFiles,
  fast: FAST,
};

main().catch(e => console.error('[boot]', e));
