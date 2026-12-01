// Scene interpreter for the script DSL (docs/architecture.md + addenda).
// runScene(id) -> {kind:'end'} | {kind:'area', area, x} | {kind:'credits'}
import { SCRIPTS } from '../data/script/index.js';
import { G, addAff, join, leave, autosave, maxStats } from './state.js';
import { markName, saveMeta } from './meta.js';
import { S, Jump } from './game.js';
import { A, D, audio } from './deps.js';
import { wrap, TS, ui, view } from './view.js';
import { closePause, openDialogue, closeDialogue, showLine, showChoices, showCard, hideBox } from '../ui/dialogue.js';
import { fade, sleep, toast, getFader } from '../ui/dom.js';
import { runBattle } from '../scene/battle.js';
import { runPuzzle } from '../scene/puzzle.js';
import { drawStage, resolveBg, onBg, onSay, onNar, resetCast, preStage, setOrrin, setPartner, getPartner, enterPair, leavePair, exitCast, setPoses, setCostumes, resetCostumes, setClose, setCg, clearCg, drawCg, enterIntimate, leaveIntimate } from '../scene/stage.js';

let skipping = false;
let depth = 0;

export function itemName(id) { return (D.ITEMS && D.ITEMS[id] && D.ITEMS[id].name) || id.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()); }

// Gifts in one beat (a chest, or back-to-back give/coin commands) share one toast, shown the moment the
// last of them runs: never held over to a later line or the next scene.
let gift = [], giftAt = -1e9;
export function flushGifts(prefix = 'Received') {
  if (!gift.length) return;
  toast(`${prefix}: ${gift.join(' · ')}`); audio.sfx('chest');
  gift = []; giftAt = performance.now();
}
export function giveItems(obj, quiet = false, batch = false) {
  const parts = [];
  for (const [k, n] of Object.entries(obj || {})) {
    G.inv[k] = (G.inv[k] || 0) + n;
    if (G.inv[k] <= 0) delete G.inv[k];
    if (n > 0) parts.push(`${itemName(k)}${n > 1 ? ' ×' + n : ''}`);
  }
  if (quiet || !parts.length) return parts;
  gift.push(...parts);
  if (!batch) flushGifts();
  return parts;
}
export function giveCoin(n, batch = false) {
  G.coin = Math.max(0, (G.coin || 0) + n);
  if (n > 0) { gift.push(`${n} coin`); audio.sfx('coin'); if (!batch) flushGifts(); }
}

function noteNames(set) { for (const k of Object.keys(set || {})) { const m = /^name_(\d)$/.exec(k); if (m) markName(m[1]); } }
function applyState(c) {
  if (c.set) { Object.assign(G.flags, c.set); noteNames(c.set); }
  if (c.aff) for (const [k, n] of Object.entries(c.aff)) addAff(k, n);
  if (c.join) { join(c.join); if (!skipping) toast(`*${nameOf(c.join)}* joins the road.`); }
  if (c.leave) leave(c.leave);
  if (c.give) giveItems(c.give, skipping, true);
  if (c.coin) { if (skipping) G.coin = Math.max(0, (G.coin || 0) + c.coin); else giveCoin(c.coin, true); }
  if (c.learn) {
    const [who, sk] = c.learn;
    const ch = G.chars[who];
    if (ch) {
      ch.learned = ch.learned || [];
      if (!ch.learned.includes(sk)) ch.learned.push(sk);
      try { if (D.learnSkill) D.learnSkill(G, who, sk); } catch (e) { console.warn(e); }
      if (!skipping) { const nm = (D.SKILLS && D.SKILLS[sk] && D.SKILLS[sk].name) || sk; toast(`${nameOf(who)} learned *${nm}*`, 2800, 'gold'); audio.sfx('levelup'); }
    }
  }
  if (c.route !== undefined && !c.choice) G.route = c.route;
}
const nameOf = id => ({ orrin: 'Orrin', hal: 'Hal', jas: 'Jas', ilyas: 'Ilyas', lucan: 'Lucan' })[id] || id;

export function shake(ms = 300) {
  wrap.animate([
    { transform: 'translate(0,0)' }, { transform: 'translate(-6px,3px)' }, { transform: 'translate(5px,-4px)' },
    { transform: 'translate(-4px,-2px)' }, { transform: 'translate(3px,4px)' }, { transform: 'translate(0,0)' },
  ], { duration: Math.max(60, ms / TS), iterations: 1 });
}

// Scene backdrops are painted into an offscreen canvas and re-rendered at ~15 fps (their ambient
// animation is slow drift), then blitted every frame — the backdrops' soft glows are costly on phones.
let bdCanvas = null, bdKey = '', bdAt = 0;
function drawBackdropCached(ctx, bg, w, h, t) {
  const k = view.k, W = Math.ceil(w * k), H = Math.ceil(h * k);
  if (!bdCanvas) bdCanvas = document.createElement('canvas');
  const key = `${bg}|${W}x${H}`, now = performance.now();
  if (key !== bdKey || now - bdAt > 66) {
    if (bdCanvas.width !== W || bdCanvas.height !== H) { bdCanvas.width = W; bdCanvas.height = H; }
    const x = bdCanvas.getContext('2d');
    x.setTransform(k, 0, 0, k, 0, 0);
    try { A.drawBackdrop(x, bg, 0, w, h, t); } catch (e) { x.fillStyle = '#121528'; x.fillRect(0, 0, w, h); }
    bdKey = key; bdAt = now;
  }
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(bdCanvas, 0, 0); ctx.restore();
}

function sceneDraw(prevDraw) {
  return (ctx, w, h, t, dt) => {
    if (S.bg) {
      const bg = resolveBg(S.bg);
      drawBackdropCached(ctx, bg, w, h, t);
      // soft vignette so the text box reads
      const g = ctx.createLinearGradient(0, h * 0.5, 0, h);
      g.addColorStop(0, 'rgba(8,9,20,0)'); g.addColorStop(1, 'rgba(8,9,20,0.45)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      if (S.mode === 'scene') { drawStage(ctx, bg, w, h, t); drawCg(ctx, w, h, t); }
    } else if (prevDraw) prevDraw(ctx, w, h, t, dt);
    else { ctx.fillStyle = '#0d1020'; ctx.fillRect(0, 0, w, h); }
  };
}

export async function runScene(id, opts = {}) {
  const prev = { mode: S.mode, draw: S.draw, bg: S.bg };
  if (!opts.keepBg) S.bg = null;
  if (depth === 0) { resetCast(); const hm = /^heart_(hal|jas|ilyas|lucan)_/.exec(id); setPartner(hm ? hm[1] : null); }
  S.mode = 'scene'; S.sceneId = id;
  S.draw = sceneDraw(prev.draw);
  skipping = false;
  openDialogue(() => { skipping = true; S.skipping = true; });
  if (depth === 0 && getFader().classList.contains('on') && !(SCRIPTS[id] && SCRIPTS[id][0] && SCRIPTS[id][0].fade)) fade('in', 700);
  depth++;
  let res;
  try {
    res = await exec(id);
    // a gift given on the scene's last beat: let its toast be seen over the scene before it closes
    if (depth === 1 && !skipping && performance.now() - giftAt < 700) await sleep(Math.max(0, 700 - (performance.now() - giftAt)) / Math.min(TS, 4));
  }
  finally {
    depth--;
    if (depth === 0) {
      closeDialogue(); skipping = false; S.skipping = false; clearCg(); onBg(); resetCostumes(); S.cpSave = null;
      closePause();   // a scene that ends under the pause panel closes it
      S.sceneId = null;
    }
  }
  // "Return to title" chosen in the pause panel on the scene's last line: honour it now, never later
  if (depth === 0 && S.pendingJump) { const j = S.pendingJump; S.pendingJump = null; throw new Jump(j); }
  G.seen[id] = true;
  if (res.kind === 'end' && depth === 0) {
    S.mode = prev.mode === 'scene' ? 'road' : prev.mode;
    S.draw = prev.draw; S.bg = prev.bg;
    if (!opts.noAutosave) autosave();
  }
  return res;
}

async function exec(id) {
  const outer = S.innerScene; S.innerScene = id;
  try { return await execInner(id); } finally { S.innerScene = outer; }
}
async function execInner(id) {
  const cmds = SCRIPTS[id];
  if (!cmds) { console.warn('[script] missing scene', id); toast(`(scene “${id}” not written yet)`); return { kind: 'end' }; }
  const labels = {};
  cmds.forEach((c, i) => { if (c && c.label) labels[c.label] = i; });
  const jump = lbl => { if (!(lbl in labels)) { console.warn('[script] missing label', lbl, 'in', id); return cmds.length; } return labels[lbl]; };
  let pc = 0;
  while (pc < cmds.length) {
    if (S.pendingJump) { const j = S.pendingJump; S.pendingJump = null; throw new Jump(j); }
    const c = cmds[pc++];
    if (!c || typeof c !== 'object') continue;
    if (c.bg !== undefined && c.keep) { S.bg = c.bg; }   // {bg, keep:true}: the same shot, a changed backdrop — figures and poses stay
    else if (c.bg !== undefined) {
      // every {bg} is a cut: the stage clears (even for the same backdrop), then the party members who speak
      // before the next cut are placed on stage at once, so nobody talks from off-stage
      onBg(); S.bg = c.bg; clearCg();
      const ids = []; let orrinSpeaks = false;
      for (let j = pc; j < cmds.length && !(cmds[j] && cmds[j].bg !== undefined); j++) {
        const w = cmds[j] && cmds[j].say;
        if (w === 'orrin') orrinSpeaks = true;
        if (w && w !== 'npc' && w !== 'orrin' && G.party.includes(w) && !ids.includes(w)) ids.push(w);
      }
      preStage(ids);
      // Orrin stands in a shot only when he or his company speak in it: narration-only vignettes of other
      // places (the names roll, epilogues) show an empty stage or just the people who talk there
      const pt = getPartner();
      if (pt && G.party.includes(pt) && !ids.includes(pt)) { preStage([pt]); ids.push(pt); }   // the partner is in every shot of his scene
      setOrrin(orrinSpeaks || ids.length > 0);
    }
    if (c.cg !== undefined) await setCg(c.cg);
    if (c.pose) setPoses(c.pose);
    if (c.costume) setCostumes(c.costume);
    if (c.close !== undefined) setClose(c.close);
    if (c.partner !== undefined) setPartner(c.partner);
    if (c.exit) exitCast(c.exit);
    if (c.music !== undefined) audio.music(c.music);
    if (c.sfx && !skipping) audio.sfx(c.sfx);
    applyState(c);
    if (gift.length) { const nx = cmds[pc]; if (!(nx && (nx.give || nx.coin))) flushGifts(); }   // the toast fires as the give runs

    if (c.choice || c.say !== undefined || c.nar !== undefined || c.card || c.battle || c.puzzle || c.area || c.credits) flushGifts();
    if (c.choice) {
      skipping = false; S.skipping = false;
      const ok = o => { try { return !o.if || o.if(G); } catch (e) { return false; } };
      const opts = c.choice.filter(ok);
      if (!opts.length) continue;
      // a route lock (every option carries a route tag) shows the men you can't choose too, greyed out
      const isLock = c.choice.length > 1 && c.choice.every(o => o.route);
      const locked = isLock ? c.choice.filter(o => !ok(o) && o.route !== 'none' && G.party.includes(o.route)) : [];
      c.choice.forEach((o, n) => { o.__order = n; });
      hideBox(false);
      const i = await showChoices(opts, locked);
      const o = opts[i];
      G.log.push({ n: 'Orrin', w: 'orrin', t: '» ' + o.t });
      if (o.aff) for (const [k, n] of Object.entries(o.aff)) addAff(k, n);
      if (o.set) { Object.assign(G.flags, o.set); noteNames(o.set); }
      if (o.route) G.flags['offered_' + o.route] = true;
      if (o.give) giveItems(o.give);
      if (o.go) pc = jump(o.go);
      continue;
    }
    if (c.checkpoint) {
      // a safe mid-scene point: set the flag and autosave now (the save resumes on the road at the trigger;
      // the scene's own guard then jumps straight back here)
      G.flags[c.checkpoint] = true;
      autosave();
      try { saveMeta(true); } catch (e) { /* keepsakes are best-effort */ }
      try { S.cpSave = localStorage.getItem('sbn.save.v1.auto'); } catch (e) { S.cpSave = null; }
      continue;
    }
    if (c.goto) { pc = jump(c.goto); continue; }
    if (c.if && !c.choice) { let ok = false; try { ok = !!c.if(G); } catch (e) { console.warn(e); } if (ok && c.go) pc = jump(c.go); continue; }
    if (c.say !== undefined) {
      onSay(c);
      if (skipping) { G.log.push({ n: c.name || nameOf(c.say), w: c.say, t: c.t }); continue; }
      hideBox(false);
      await showLine({ who: c.say, name: c.name, look: c.look, e: c.e, t: c.t });
      continue;
    }
    if (c.nar !== undefined) {
      onNar();
      if (skipping) { G.log.push({ t: c.nar }); continue; }
      hideBox(false);
      await showLine({ t: c.nar });
      continue;
    }
    if (c.card) { if (!skipping || c.hold) { skipping = false; hideBox(true); await showCard(c.card, 2600, { hold: !!c.hold }); } continue; }
    if (c.fade) { if (c.fade === 'out') hideBox(true); /* the last line never lingers over the next backdrop */ if (!skipping) await fade(c.fade, c.ms || 700); else await fade(c.fade, 60); continue; }
    if (c.wait) { if (!skipping) { hideBox(true); await sleep(c.wait); } continue; }
    if (c.shake) { if (!skipping) shake(c.shake); continue; }
    if (c.call) {
      if (/^(night|eve|anchor|epi|morning)_|^camp\d+_/.test(c.call)) resetCast();
      const two = /^(night|eve|morning)_(hal|jas|ilyas|lucan)$|^camp\d+_/.test(c.call);   // two-handers: both men sit close by the fire
      // romance scenes: the man named in the scene id keeps the place beside Orrin; anyone else is a visitor
      const pm = /^(night|morning|eve|anchor|heart)_(hal|jas|ilyas|lucan)\b/.exec(c.call);
      const prevPartner = getPartner();
      if (pm) { setPartner(pm[2]); enterPair(); preStage([pm[2]]); setOrrin(true); }
      if (two) enterIntimate();
      let r; try { r = await exec(c.call); } finally { if (two) leaveIntimate(); if (pm) { leavePair(); setPartner(prevPartner); } } if (r.kind !== 'end') return r; continue; }
    if (c.battle) {
      skipping = false; S.skipping = false;
      hideBox(true);
      const savedDraw = S.draw, savedMode = S.mode;
      const r = await runBattle(c.battle, { lose: !!c.lose, boss: c.boss, noFlee: !c.flee });   // story battles: no Flee unless {flee:true}
      S.draw = savedDraw; S.mode = savedMode;
      // leave nothing of the battle on screen before the story continues: drop any stray battle DOM and
      // let two frames of the scene repaint the stage first
      ui.querySelectorAll('.battle-root, .bt-root, .bt-results').forEach(n => n.remove());
      await new Promise(res => requestAnimationFrame(() => requestAnimationFrame(res)));
      if (r === 'lose' && c.lose) pc = jump(c.lose);
      continue;
    }
    if (c.puzzle) {
      skipping = false; S.skipping = false;
      hideBox(true);
      const savedDraw = S.draw, savedMode = S.mode;
      const won = await runPuzzle(c.puzzle);
      S.draw = savedDraw; S.mode = savedMode;
      if (won && c.win) pc = jump(c.win);
      continue;
    }
    if (c.area) { skipping = false; return { kind: 'area', area: c.area, x: c.x ?? 100 }; }
    if (c.credits) { skipping = false; return { kind: 'credits' }; }
  }
  flushGifts();
  return { kind: 'end' };
}

// expose for menus (heal etc.)
export { maxStats };
