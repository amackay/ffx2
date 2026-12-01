// Side-on road exploration.
// runRoad(areaId, x) -> Promise<{kind:'area', area, x} | {kind:'credits'}>
import { AREAS } from '../data/areas.js';
import { G, autosave, healAll, flag, setFlag, storageOK } from '../core/state.js';
import { S, Jump } from '../core/game.js';
import { A, audio } from '../core/deps.js';
import { view, canvas, TS, FAST } from '../core/view.js';
import { held, pushHandler } from '../core/input.js';
import { el, html, layer, button, fade, toast, bellIcon, sleep, guardLayer, navHandler } from '../ui/dom.js';
import { runScene, giveItems, giveCoin, flushGifts } from '../core/script.js';
import { runBattle } from './battle.js';
import { openMenu, openSaveMenu, anyBuyable, anyUpgrade, autoSpendAll } from '../ui/menu.js';
import { openShop } from '../ui/shop.js';

const SPEED = 290;          // logical px / s (walking); running is RUN x this
const RUN = 1.8;
const SPACING_MAX = 78;     // between party members
// portrait phones: the whole line must fit on screen, so the spacing tightens with party size
const spacingFor = n => view.portrait ? Math.min(SPACING_MAX, Math.max(46, (view.W * 0.5) / Math.max(1, n - 1))) : SPACING_MAX;
const NEAR = 78;            // interaction radius
const PROMPT = { trace: 'Something by the road', heart: 'A quiet word', npc: 'Talk', echo: 'Fight the echo', chest: 'Open', camp: 'Rest', save: 'Ring the save-bell', shop: 'Browse', exit: 'Go' };

export function areaName(id) { return (AREAS[id] && AREAS[id].name) || id; }

export function runRoad(areaId, startX) {
  return new Promise((resolve, reject) => {
    const area = AREAS[areaId] || { name: areaId, backdrop: 'caldmere', length: 1600, objects: [{ x: 1400, type: 'exit', scene: 'demo_end', label: 'Onward' }] };
    const len = area.length;
    G.area = areaId;
    if (area.chapter != null && area.chapter > (G.chapter || 0)) G.chapter = area.chapter;
    const objs = area.objects.map((o, i) => ({ ...o, i, gone: false }));
    const party = () => G.party.slice();
    let SPACING = spacingFor(G.party.length);
    // start far enough in that the whole line of followers is on screen
    const P = { x: clamp(Math.max(startX ?? 100, 46 + SPACING * (party().length - 1)), 40, len - 40), facing: 1, walking: false, t: 0 };
    G.x = P.x;
    let fol = [], folSig = '';
    // the leader's path, newest first; followers walk it at even spacing
    let trail = [];
    for (let d = 0; d <= SPACING * 5 + 40; d += 8) trail.push(P.x - d);
    let padRun = false;
    const lastDown = { '-1': 0, '1': 0 };
    function trailAt(dist) {
      let acc = 0;
      for (let i = 1; i < trail.length; i++) {
        const seg = Math.abs(trail[i] - trail[i - 1]);
        if (acc + seg >= dist) return trail[i - 1] + (trail[i] - trail[i - 1]) * ((dist - acc) / (seg || 1));
        acc += seg;
      }
      return trail[trail.length - 1] - (dist - acc) * P.facing;
    }
    function syncFollowers() {
      const ids = party().filter(id => id !== 'orrin');
      const sig = ids.join(',');
      if (sig === folSig) return;
      folSig = sig;
      const old = new Map(fol.map(f => [f.id, f]));
      let lastX = P.x;
      fol = ids.map((id, i) => {
        const f = old.get(id) || { id, x: Math.max(30, lastX - SPACING * (P.facing || 1)), facing: P.facing || 1, walking: false };
        lastX = f.x; return f;
      });
    }
    syncFollowers();
    let camX = clamp(P.x - view.W * 0.42, 0, Math.max(0, len - view.W));
    let target = null;      // {x, obj}
    let busy = false, ended = false, near = null, padDir = 0, edgeFired = false, snapCam = false;
    S.mode = 'road'; S.bg = null;

    audio.music(area.music || null);
    audio.hush(area.hush ? 1 : 0);
    autosave();

    // ---------- HUD ----------
    const hud = layer('road-hud', 8);
    const top = el('div', 'hud-top');
    const place = el('div', 'hud-place', [el('div', 'hud-area sc', area.name), el('div', 'hud-coin')]);
    const menuBtn = button(`${bellIcon(true)}<span>Menu</span>`, 'hud-menu', () => doMenu());
    top.append(place, menuBtn);
    const pad = el('div', 'hud-pad');
    const mkArrow = (dir, glyph) => {
      const b = button(glyph, 'pad-btn', null);
      b.setAttribute('aria-label', dir < 0 ? 'Walk left' : 'Walk right');
      const on = e => {
        e.preventDefault(); padDir = dir; target = null; b.classList.add('on');
        const now = performance.now(); padRun = now - lastDown[dir] < 320; lastDown[dir] = now;   // double-tap-hold runs
        try { b.setPointerCapture(e.pointerId); } catch (_) { /* */ }
      };
      const off = () => { if (padDir === dir) { padDir = 0; padRun = false; } b.classList.remove('on'); };
      b.addEventListener('pointerdown', on);
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => b.addEventListener(ev, off));
      return b;
    };
    pad.append(mkArrow(-1, '<svg viewBox="0 0 24 24"><path d="M15 4 7 12l8 8"/></svg>'), mkArrow(1, '<svg viewBox="0 0 24 24"><path d="m9 4 8 8-8 8"/></svg>'));
    const actBtn = button('', 'hud-act', () => interact());
    const prompt = button('', 'road-prompt', () => interact());
    // the bubble holds still under the pointer: hovering it stops the walk and the camera drift
    let hoverPrompt = false;
    prompt.addEventListener('pointerenter', () => { hoverPrompt = true; if (target && !target.obj) target = null; });
    prompt.addEventListener('pointerleave', () => { hoverPrompt = false; });
    hud.append(top, pad, actBtn, prompt);
    const coinEl = place.querySelector('.hud-coin');
    const refreshHud = () => {
      coinEl.innerHTML = `<span class="coin-dot"></span>${G.coin || 0}`;
      const b = anyBuyable(), u = anyUpgrade(); menuBtn.classList.toggle('badge', b || u);
      menuBtn.dataset.badge = b ? '♪' : '▲';
      menuBtn.title = b ? 'Menu — chimes to spend in the Carillon' : u ? 'Menu — better gear to put on (Party)' : 'Menu';
    };
    refreshHud();

    // banner
    const banner = el('div', 'area-banner', [el('div', 'ab-sub sc', area.sub || ''), el('div', 'ab-name', area.name), el('div', 'ab-rule')]);
    hud.append(banner);
    requestAnimationFrame(() => banner.classList.add('in'));
    setTimeout(() => banner.classList.remove('in'), FAST ? 200 : 2800);

    // ---------- input ----------
    const pop = pushHandler((a) => {
      if (busy || S.mode !== 'road') return false;
      if (a === 'confirm' || a === 'up') { interact(); return true; }
      if (a === 'menu' || a === 'cancel') { doMenu(); return true; }
      if (a === 'log') { doMenu('log'); return true; }
      return false;
    });
    const onTap = e => {
      if (busy || S.mode !== 'road' || e.button > 0) return;
      const r = canvas.getBoundingClientRect();
      const lx = (e.clientX - r.left) / view.scale, wx = lx + camX;
      // tapped an object? walk to it and interact on arrival
      let best = null, bd = 60;
      for (const o of objs) if (isInteractive(o) && Math.abs(o.x - wx) < bd) { bd = Math.abs(o.x - wx); best = o; }
      target = { x: clamp(best ? best.x - (best.type === 'npc' ? 58 : 40) * Math.sign(best.x - P.x || 1) : wx, 40, len - 40), obj: best, run: Math.abs(wx - P.x) > view.W * 0.45 };
    };
    canvas.addEventListener('pointerdown', onTap);

    // ---------- logic ----------
    // side content: `if` hides an object; a heart disappears once its scene has run
    function hidden(o) {
      if (o.if) { try { if (!o.if(G)) return true; } catch (e) { return true; } }
      if (o.type === 'heart' && flag(o.scene)) return true;
      if (o.type === 'heart' && o.man && !G.party.includes(o.man)) return true;
      return false;
    }
    function isInteractive(o) {
      if (o.gone || hidden(o)) return false;
      switch (o.type) {
        case 'npc': case 'camp': case 'save': case 'shop': case 'exit': case 'echo': case 'heart': case 'trace': return true;
        case 'chest': return !G.opened[o.id];
        default: return false;
      }
    }
    const foeLive = o => o.type === 'foe' && !G.cleared[o.enc];
    const trigKey = o => 'trig:' + (o.scene || o.x);

    function nearest() {
      let best = null, bd = NEAR;
      for (const o of objs) {
        if (!isInteractive(o)) continue;
        let d = Math.abs(o.x - P.x);
        // no dead zone between an end-of-road exit and the edge of the world
        if (o.type === 'exit' && (o.back ? P.x <= o.x : P.x >= o.x)) d = 0;
        if (d < bd) { bd = d; best = o; }
      }
      return best;
    }

    async function guard(f) {
      if (busy || ended) return;
      busy = true; target = null; padDir = 0; held.left = held.right = false;
      hud.classList.add('dim'); prompt.classList.remove('show'); actBtn.classList.remove('show');
      try { const r = await f(); if (r && r.kind && r.kind !== 'end') { leave(r); return; } }
      catch (e) { if (!ended) { ended = true; cleanup(); reject(e); } return; }
      finally {
        busy = false;
        if (!ended) { hud.classList.remove('dim'); S.mode = 'road'; document.body.dataset.mode = 'road'; snapCam = true; refreshHud(); audio.music(area.music || null); audio.hush(area.hush ? 1 : 0); G.x = P.x; autosave(); }
      }
    }
    async function sceneFrom(id) {
      const r = await runScene(id);
      return r;
    }

    function interact(o = near) {
      if (!o || busy) return;
      P.facing = o.x >= P.x ? 1 : -1;
      switch (o.type) {
        case 'npc': case 'heart': case 'trace': return guard(() => sceneFrom(o.scene));
        case 'echo': return guard(() => fight(o, true));
        case 'chest': return guard(async () => {
          G.opened[o.id] = true; audio.sfx('chest');
          if (o.give) giveItems(o.give, false, true);
          if (o.coin) giveCoin(o.coin, true);
          flushGifts('Found');
          try { A.spawnFx('sparkle', o.x - camX, A.GROUND_Y(view.H) - 30, {}); } catch (e) { /* */ }
          await sleep(200);
        });
        case 'camp': return guard(async () => {
          healAll(); audio.sfx('heal');
          const key = o.scene + '_done';
          if (o.scene && !flag(key)) {
            setFlag(key, true);
            await fade('out', 500);
            const r = await runScene(o.scene, { noAutosave: true });
            await fade('in', 500);
            autosave();
            return r;
          }
          toast('You rest a while by the fire. Everyone is restored.');
        });
        case 'save': return guard(async () => {
          // the bell rests and autosaves; manual slots live in the menu's Save tab
          healAll(); autosave(); audio.sfx('save');
          toast(storageOK ? 'The save-bell hums. Saved, and everyone is rested.' : 'The save-bell hums. Everyone is rested — but this browser won\'t keep saves.');
        });
        case 'shop': return guard(() => openShop(o.shop, o.name));
        case 'exit': return guard(async () => {
          if (o.need && !o.back && !flag(o.need)) { toast(o.needMsg || 'The way isn\'t open yet.'); return; }
          if (o.to) { audio.sfx('door'); await fade('out', 450); return { kind: 'area', area: o.to, x: o.atX ?? 100 }; }
          if (o.scene) {
            // no nag until the Carillon has been met (after the first fight), and only when a bell is affordable
            if (G.flags.won_tut_1 && anyBuyable()) {
              const pick = await chimeConfirm();
              if (pick === 'carillon') { await openMenu('carillon'); return; }
              if (pick === 'auto') autoSpendAll();
              if (!pick) return;
            }
            return runScene(o.scene);
          }
        });
      }
    }

    async function fight(o, echo) {
      const r = await runBattle(o.enc, {});
      if (r === 'win') {
        if (!echo) G.cleared[o.enc] = true; else o.gone = true;
        try { A.spawnFx('hush', o.x - camX, A.GROUND_Y(view.H) - 60, {}); } catch (e) { /* */ }
        autosave();
      } else if (r === 'fled') {
        P.x = clamp(P.x - 140, 40, len - 40); fol.forEach((f, i) => f.x = P.x - (i + 1) * SPACING);
        trail = []; for (let d = 0; d <= SPACING * 5 + 40; d += 8) trail.push(P.x - d);
      }
      return { kind: 'end' };
    }

    async function doMenu(tab) {
      if (busy) return;
      return guard(() => openMenu(tab));
    }

    function leave(order) {
      if (ended) return;
      ended = true;
      cleanup();
      resolve(order);
    }
    function cleanup() {
      pop(); canvas.removeEventListener('pointerdown', onTap);
      hud.remove(); S.road = null;
    }

    // ---------- per-frame ----------
    S.update = (dt) => {
      if (ended) return;
      G.x = P.x;
      if (busy || S.mode !== 'road') { P.walking = false; fol.forEach(f => f.walking = false); return; }
      dt = Math.min(dt, 0.05) * TS;
      let dir = 0;
      if (held.left || padDir < 0) dir = -1; else if (held.right || padDir > 0) dir = 1;
      if (dir) target = null;
      else if (target) {
        const d = target.x - P.x;
        if (Math.abs(d) < 2) { const o = target.obj; target = null; if (o && Math.abs(o.x - P.x) < NEAR + 10) { near = o; interact(o); return; } }
        else dir = Math.sign(d);
      }
      const px = P.x;
      if (dir) {
        P.facing = dir; P.walking = true;
        P.running = held.run || padRun || !!(target && target.run);
        let step = SPEED * (P.running ? RUN : 1) * (S.walkMul || 1) * dt;
        if (target && !(held.left || held.right || padDir)) step = Math.min(step, Math.abs(target.x - P.x));
        let nx = P.x + dir * step;
        // foes block the road
        for (const o of objs) if (foeLive(o) && px <= o.x - 70 && nx > o.x - 70) {
          nx = o.x - 70; P.x = nx; P.walking = false;
          guard(() => fight(o, false));
          return;
        }
        P.x = clamp(nx, 40, len - 40);
        if (Math.abs(P.x - px) < 0.01) P.walking = false;
        P.t += dt;
        if (Math.floor(P.t * 3.2) !== Math.floor((P.t - dt) * 3.2)) audio.sfx('step');
      } else P.walking = false;
      // walking into either end of the road takes its exit (once per push)
      const atEdge = (dir > 0 && P.x >= len - 41) || (dir < 0 && P.x <= 41);
      if (atEdge && !edgeFired && (held.left || held.right || padDir)) {
        const ex = objs.filter(o => o.type === 'exit' && !hidden(o) && (dir > 0 ? !o.back && o.x >= P.x - 200 : o.back)).sort((a, b) => dir > 0 ? b.x - a.x : a.x - b.x)[0];
        if (ex) { edgeFired = true; interact(ex); return; }
      }
      if (!dir) edgeFired = false;
      // triggers
      for (const o of objs) if (o.type === 'trigger' && !(o.once !== false && flag(trigKey(o))) && px < o.x && P.x >= o.x) {
        if (o.once !== false) setFlag(trigKey(o), true);
        guard(() => sceneFrom(o.scene));
        return;
      }
      // followers (rebuilt when someone joins or leaves mid-road) walk the leader's trail
      syncFollowers();
      SPACING = spacingFor(G.party.length);
      if (Math.abs(P.x - trail[0]) >= 2) {
        trail.unshift(P.x);
        let acc = 0;
        for (let i = 1; i < trail.length; i++) { acc += Math.abs(trail[i] - trail[i - 1]); if (acc > SPACING * 6 + 60) { trail.length = i + 1; break; } }
      }
      const fspeed = SPEED * RUN * 1.25 * (S.walkMul || 1) * dt;
      fol.forEach((f, i) => {
        let want = trailAt((i + 1) * SPACING);
        // don't stand on top of chests, people, shops…
        const side = Math.sign(want - P.x) || -P.facing;
        for (const o of objs) if (o.type !== 'foe' && o.type !== 'trigger' && o.type !== 'echo' && isInteractive(o) && Math.abs(want - o.x) < 36) want = o.x + side * 36;
        const d = want - f.x;
        if (Math.abs(d) > 3) { f.x += Math.sign(d) * Math.min(Math.abs(d), fspeed); f.facing = Math.sign(d); f.walking = true; }
        else { f.walking = false; f.facing = P.facing; }
      });
      near = nearest();
    };

    S.draw = (c, w, h, t, dt) => {
      const gy = A.GROUND_Y(h);
      const fs = clamp(h / 610, 0.82, 1.08);
      // portrait: the leader stays well ahead of centre so the line behind him fits on screen
      const lead = view.portrait ? (P.facing > 0 ? 0.8 : 0.2) : 0.42 - P.facing * 0.06;
      const want = clamp(P.x - w * lead, 0, Math.max(0, len - w));
      if (snapCam) { camX = want; snapCam = false; fol.forEach((f, i) => { f.x = trailAt((i + 1) * SPACING); }); }   // back from a scene: whole party in view at once
      else if (!hoverPrompt) camX += (want - camX) * Math.min(1, dt * 4 * Math.min(TS, 5));
      // lets the main loop paint at half rate on phones while nothing on the road is moving
      S.roadIdle = !busy && !P.walking && !fol.some(f => f.walking) && Math.abs(want - camX) < 0.5;
      try { A.drawBackdrop(c, area.backdrop, camX, w, h, t); } catch (e) { c.fillStyle = '#141832'; c.fillRect(0, 0, w, h); }
      const shadow = (x, r) => { c.fillStyle = 'rgba(5,6,14,0.35)'; c.beginPath(); c.ellipse(x, gy + 2, r, r * 0.22, 0, 0, 7); c.fill(); };
      // objects
      for (const o of objs) {
        const sx = o.x - camX;
        if (sx < -220 || sx > w + 220) continue;
        if (o.if && hidden(o)) continue;
        try {
          switch (o.type) {
            case 'heart': if (!hidden(o)) drawSide(c, 'heart', sx, gy, fs, t + o.i, false); break;
            case 'trace': drawSide(c, 'trace', sx, gy, fs, t + o.i, flag(o.scene)); break;
            case 'npc': shadow(sx, 26 * fs);
              if (o.enemy) A.drawEnemy(c, o.look, sx, gy, fs * 0.85, { pose: 'idle', t: t + o.i, facing: o.x > P.x ? -1 : 1 });
              else {
                if (o.pair) A.drawFigure(c, (A.PORTRAIT_IDS || []).includes(o.pair) ? o.pair : o.look, sx + 46 * fs, gy - 2, fs * 0.96, { pose: 'idle', t: t + o.i + 1.3, facing: -1 });
                A.drawFigure(c, (o.sprite && (A.PORTRAIT_IDS || []).includes(o.sprite)) ? o.sprite : o.look, sx, gy, fs, { pose: 'idle', t: t + o.i, facing: o.x > P.x ? -1 : 1 });
              }
              break;
            case 'foe': if (foeLive(o)) { const es = A.enemySize(o.look) || { w: 120 }; shadow(sx, es.w * 0.36 * fs); A.drawEnemy(c, o.look, sx, gy, fs * 0.85, { pose: 'idle', t: t + o.i, facing: -1 }); } break;
            case 'echo': if (!o.gone) { c.save(); c.globalAlpha = 0.65 + 0.25 * Math.sin(t * 2 + o.i); A.drawEnemy(c, o.look || 'wisp', sx, gy - 10 + Math.sin(t * 1.7) * 6, fs * 0.75, { pose: 'idle', t, facing: -1 }); c.restore(); } break;
            case 'chest': A.drawProp(c, G.opened[o.id] ? 'chest_open' : 'chest', sx, gy, fs, t); break;
            case 'camp': A.drawProp(c, 'campfire', sx, gy, fs, t); break;
            case 'save': A.drawProp(c, 'savebell', sx, gy, fs, t); break;
            case 'shop': A.drawProp(c, 'shop', sx, gy, fs, t); break;
            case 'exit': A.drawProp(c, o.prop || 'signpost', sx, gy, fs, t); break;
          }
        } catch (e) { /* art in progress */ }
      }
      // party (back to front)
      syncFollowers();
      for (let i = fol.length - 1; i >= 0; i--) {
        const f = fol[i];
        drawHero(c, f.id, f.x - camX, gy, fs, f.walking, f.facing, t + i * 0.37, shadow);
      }
      drawHero(c, 'orrin', P.x - camX, gy, fs, P.walking, P.facing, t, shadow);
      try { A.updateFx(dt * TS); A.drawFx(c); } catch (e) { /* */ }
      // prompt
      positionPrompt(gy, fs);
    };
    function drawHero(c, id, x, gy, fs, walking, facing, t, shadow) {
      shadow(x, 24 * fs);
      try { A.drawFigure(c, id, x, gy, fs, { pose: walking ? 'walk' : 'idle', t, facing }); } catch (e) { /* */ }
    }
    function positionPrompt(gy, fs) {
      const o = !busy && S.mode === 'road' && !banner.classList.contains('in') ? near : null;   // never over the area title
      if (!o) { prompt.classList.remove('show'); actBtn.classList.remove('show'); return; }
      let label = PROMPT[o.type] || 'Look';
      if (o.type === 'heart' && o.man) label = `A quiet word with ${({ hal: 'Hal', jas: 'Jas', ilyas: 'Ilyas', lucan: 'Lucan' })[o.man] || o.man}`;
      if (o.type === 'npc' && o.name) label = `Talk to ${o.name}`;
      if (o.type === 'exit' && o.label) label = o.label;
      if (o.type === 'shop' && o.name) label = o.name;
      if (o.type === 'camp') label = o.scene && !flag(o.scene + '_done') ? 'Make camp' : 'Rest';
      if (prompt.dataset.label !== label) { prompt.innerHTML = `<span>${label}</span>`; actBtn.innerHTML = `<span>${label}</span>`; prompt.dataset.label = label; }
      const sx = o.x - camX;
      const hgt = 178;   // fixed height: the bubble must not jump as the party arrives
      prompt.style.left = clamp(sx, 70, view.W - 70) + 'px';
      prompt.style.top = (gy - hgt * fs - 30) + 'px';
      prompt.classList.add('show'); actBtn.classList.add('show');
    }

    // test hooks
    S.road = {
      get info() {
        return { area: areaId, x: Math.round(P.x), length: len, busy, near: near && { type: near.type, x: near.x, i: near.i },
          objects: objs.map(o => ({ i: o.i, type: o.type, x: o.x, scene: o.scene || null, enc: o.enc || null, back: !!o.back,
            hidden: hidden(o), done: o.type === 'heart' || o.type === 'trace' ? flag(o.scene) : o.type === 'foe' ? !foeLive(o) : o.type === 'chest' ? !!G.opened[o.id] : o.type === 'trigger' ? flag(trigKey(o)) : o.type === 'camp' ? flag(o.scene + '_done') : !!o.gone })) };
      },
      walkTo(x) { if (!busy) { target = { x: clamp(x, 40, len - 40), obj: null }; } },
      interact(i) { if (i != null) { const o = objs[i]; if (o && Math.abs(o.x - P.x) < NEAR + 10) interact(o); } else interact(near); },
    };

    fade('in', 500);
  });
}

// Gentle reminder before a bell (boss) exit while chimes are unspent.
// Resolves 'carillon' | 'auto' | 'go' | null (cancelled).
function chimeConfirm() {
  return new Promise(resolve => {
    const prevMode = S.mode; S.mode = 'menu';
    const lay = layer('sub-modal modal chime-confirm', 80);
    const box = el('div', 'panel pick-box confirm');
    const done = v => { pop(); lay.remove(); S.mode = prevMode; resolve(v); };
    box.append(html('p', '', 'You have Chimes to spend in the Carillon. Go on anyway?'),
      el('div', 'go-row', [
        button('Open the Carillon', '', () => done('carillon')),
        button('Let the bells choose', 'primary auto-choose', () => done('auto')),
        button('Go on', 'ghost', () => done('go')),
      ]));
    lay.append(box);
    const ready = guardLayer(lay), nav = navHandler(box, ready);
    lay.addEventListener('click', e => { if (e.target === lay) done(null); });
    const pop = pushHandler(a => { if (a === 'cancel' || a === 'menu') { done(null); return true; } return nav(a) || 'block'; });
    requestAnimationFrame(() => box.querySelector('.auto-choose')?.focus({ preventScroll: true }));
  });
}

// Heart / trace markers: art's prop when it has one, else a soft glowing mote.
function drawSide(c, kind, x, gy, fs, t, dim) {
  if ((A.PROP_IDS || []).includes(kind)) { c.save(); if (dim) c.globalAlpha = 0.45; A.drawProp(c, kind, x, gy, fs, t); c.restore(); return; }
  const y = gy - 46 * fs + Math.sin(t * 1.6) * 5 * fs;
  const col = kind === 'heart' ? '255,150,170' : '255,226,160';
  const a = dim ? 0.3 : 0.85;
  c.save();
  const g = c.createRadialGradient(x, y, 1, x, y, 28 * fs);
  g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(0.35, `rgba(${col},${a * 0.35})`); g.addColorStop(1, `rgba(${col},0)`);
  c.fillStyle = g; c.beginPath(); c.arc(x, y, 28 * fs, 0, 7); c.fill();
  c.fillStyle = `rgba(255,250,240,${dim ? 0.4 : 0.95})`;
  if (kind === 'heart') {
    const r = 5 * fs; c.beginPath(); c.moveTo(x, y + r * 1.2); c.bezierCurveTo(x - r * 2.2, y - r * 0.4, x - r * 0.9, y - r * 2, x, y - r * 0.6); c.bezierCurveTo(x + r * 0.9, y - r * 2, x + r * 2.2, y - r * 0.4, x, y + r * 1.2); c.fill();
  } else { c.beginPath(); c.arc(x, y, 3.2 * fs, 0, 7); c.fill(); }
  c.fillStyle = 'rgba(5,6,14,0.25)'; c.beginPath(); c.ellipse(x, gy + 2, 14 * fs, 3 * fs, 0, 0, 7); c.fill();
  c.restore();
}

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
