// Dialogue box, choices, title cards and the backlog viewer.
import { el, html, button, layer, markup, sleep, portraitCanvas, drawPortraitInto, escapeHtml, HEART, guardLayer, navHandler } from './dom.js';
import { pushHandler, isFast, held } from '../core/input.js';
import { G, settings } from '../core/state.js';
import { S } from '../core/game.js';
import { FAST, TS, view, TOUCH } from '../core/view.js';
import { audio } from '../core/deps.js';
import { lineSeen, markLine } from '../core/meta.js';

export const NAMES = {
  orrin: 'Orrin', hal: 'Hal', jas: 'Jas', ilyas: 'Ilyas', lucan: 'Lucan', ossian: 'Precentor Ossian',
  tam: 'Old Tam', edric: 'Edric', monk: 'Monk', bargeman: 'Bargeman', elder: 'Elder', guard: 'Guard',
  scholar: 'Scholar', innkeep: 'Innkeeper',
};
const CPS = [32, 72, 130, Infinity];   // Normal is brisk; a tap always completes the line at once

let root = null, box, nameEl, textEl, nextEl, portWrap, portCanvas, toolbar, autoBtn, fastBtn;
let onSkipCb = null, autoOn = false, popInput = null, current = null;

function build() {
  root = layer('dlg-layer', 20);
  const wrap = el('div', 'dlg-wrap');
  box = el('div', 'dlg panel');
  nameEl = el('div', 'dlg-name');
  textEl = el('div', 'dlg-text');
  nextEl = html('div', 'dlg-next', '<span></span>');
  portWrap = el('div', 'dlg-portrait');
  box.append(nameEl, textEl, nextEl);
  wrap.append(portWrap, box);
  toolbar = el('div', 'dlg-tools');
  autoBtn = button('Auto', 'tool', () => { autoOn = !autoOn; autoBtn.classList.toggle('on', autoOn); if (autoOn && current && !current.typing) current.kick(); });
  fastBtn = button('Fast', 'tool', () => {});
  const setFast = v => e => { e.preventDefault(); held.fastBtn = v; fastBtn.classList.toggle('on', v); if (v && current) current.kick(); };
  fastBtn.addEventListener('pointerdown', setFast(true));
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) fastBtn.addEventListener(ev, setFast(false));
  fastBtn.title = 'Hold to fast-forward (or hold Ctrl)';
  const logBtn = button('Log', 'tool', () => openLog());
  const skipBtn = button('Skip scene', 'tool skip', () => skipScene());
  const pauseBtn = button('<span aria-hidden="true">☰</span>', 'tool pause-btn', () => openPause());
  pauseBtn.setAttribute('aria-label', 'Pause menu');
  toolbar.append(pauseBtn, autoBtn, fastBtn, logBtn, skipBtn);
  root.append(wrap, toolbar);
  root.addEventListener('click', e => { if (e.target.closest('.dlg-tools')) return; advance(); });
}

export function skipScene() {
  if (!onSkipCb) return;
  onSkipCb();
  if (current) { const c = current; if (c.typing) c.finish(); c.done(); }
}

export function openDialogue(onSkip) {
  onSkipCb = onSkip;
  if (!root || !root.isConnected) build();
  root.classList.add('open');
  root.classList.remove('hidden-box');
  if (!popInput) popInput = pushHandler((a) => {
    if (a === 'confirm') { advance(); return true; }
    if (a === 'log') { openLog(); return true; }
    if (a === 'menu') { openPause(); return true; }
    if (a === 'fastToggle') { autoOn = !autoOn; autoBtn.classList.toggle('on', autoOn); return true; }
    return false;
  }, { repeat: true });   // holding Enter/Space may rush plain dialogue (only)
}
export function closeDialogue() {
  if (root) { root.classList.remove('open'); root.classList.add('hidden-box'); }
  if (popInput) { popInput(); popInput = null; }
  S.dialogue = null; S.advanceFn = null; current = null;
  held.fastBtn = false;
}
export function hideBox(v) { if (root) root.classList.toggle('hidden-box', !!v); }

function advance() {
  if (!current) return;
  if (current.typing) current.finish();
  else current.done();
}

// Render text with the first n visible characters; the rest is laid out invisibly so the box never reflows.
function segs(t) {
  const out = []; const re = /\*([^*]+)\*/g; let last = 0, m;
  while ((m = re.exec(t))) { if (m.index > last) out.push({ s: t.slice(last, m.index), em: false }); out.push({ s: m[1], em: true }); last = re.lastIndex; }
  if (last < t.length) out.push({ s: t.slice(last), em: false });
  return out;
}
function renderPartial(sg, n) {
  let h = '', left = n, ghost = '';
  for (const g of sg) {
    const vis = g.s.slice(0, Math.max(0, left)), rest = g.s.slice(Math.max(0, left));
    left -= g.s.length;
    const wrapT = (s) => g.em ? `<em>${escapeHtml(s)}</em>` : escapeHtml(s);
    if (vis) h += wrapT(vis);
    if (rest) ghost += wrapT(rest);
  }
  return h + (ghost ? `<span class="ghost">${ghost}</span>` : '');
}

// line: {who, name, look, e, t, nar}
export function showLine(line, opts = {}) {
  if (!root || !root.isConnected) build();
  const isNar = !line.who;
  const who = line.who === 'npc' ? (line.look || null) : line.who;
  const name = line.name || NAMES[line.who] || (line.who ? line.who[0].toUpperCase() + line.who.slice(1) : '');
  const text = String(line.t || '');
  G.log.push(isNar ? { t: text } : { n: name, w: who, t: text });
  if (G.log.length > 400) G.log.splice(0, G.log.length - 400);

  box.classList.toggle('nar', isNar);
  // over an illustration, a short narration line gets a slim box so the art shows
  box.classList.toggle('slim', isNar && text.length < 110 && document.body.classList.contains('cg-on'));
  const left = who === 'orrin';
  root.classList.toggle('left', !isNar && !!who && left);
  root.classList.toggle('right', !isNar && !!who && !left);
  root.classList.toggle('noport', isNar || !who);
  nameEl.textContent = isNar ? '' : name;
  portWrap.innerHTML = '';
  if (!isNar && who) {
    const size = 168;
    if (!portCanvas || portCanvas.dataset.size != size || portCanvas.dataset.k != view.k) { portCanvas = portraitCanvas(who, line.e, size); portCanvas.dataset.size = size; portCanvas.dataset.k = view.k; }
    drawPortraitInto(portCanvas, who, line.e || 'neutral', { flip: !left });
    portWrap.append(portCanvas);
    portWrap.classList.remove('pop'); void portWrap.offsetWidth; portWrap.classList.add('pop');
  }
  const sg = segs(text), total = sg.reduce((a, g) => a + g.s.length, 0);
  return new Promise(resolve => {
    let n = 0, raf = 0, autoT = 0, lastRendered = -1;
    // "Skip read text": lines read in any earlier playthrough flick past; new ones stop as usual
    const known = !!settings.skipRead && lineSeen(text);
    markLine(text);
    const instant = FAST || settings.textSpeed >= 3 || opts.instant || known;
    const state = { typing: !instant, finish, done, kick };
    current = state;
    S.dialogue = { who: line.who || null, name, text, typing: state.typing };
    S.advanceFn = advance;
    nextEl.classList.remove('show');
    const render = () => { const k = Math.floor(n); if (k !== lastRendered) { textEl.innerHTML = renderPartial(sg, k); lastRendered = k; } };
    let t0 = performance.now();
    function tick(now) {
      if (!state.typing) return;
      const cps = CPS[settings.textSpeed | 0] || 55;
      n = Math.min(total, n + (now - t0) / 1000 * cps * (isFast() ? 8 : 1));
      t0 = now;
      render();
      if (n >= total) finish(); else raf = requestAnimationFrame(tick);
    }
    function finish() {
      cancelAnimationFrame(raf); n = total; render(); state.typing = false; if (S.dialogue) S.dialogue.typing = false;
      nextEl.classList.add('show'); kick();
    }
    function kick() {
      clearTimeout(autoT);
      if (state.typing) return;
      if (S.paused) { autoT = setTimeout(kick, 150); return; }   // nothing advances behind the pause panel
      if (known && settings.skipRead) autoT = setTimeout(done, FAST ? 10 : 90);
      else if (isFast()) autoT = setTimeout(() => { if (isFast() || autoOn) done(); else kick(); }, FAST ? 10 : 70);
      else if (autoOn) autoT = setTimeout(done, 1100 + total * 28);
      else autoT = setTimeout(kick, 120); // poll for fast-hold starting later
    }
    function done() {
      if (current !== state) return;
      clearTimeout(autoT); cancelAnimationFrame(raf);
      current = null; S.dialogue = null; S.advanceFn = null;
      audio.sfx('page');
      resolve();
    }
    if (instant) { finish(); }
    else { render(); raf = requestAnimationFrame(tick); }
  });
}

// ---------- choices ----------
const MAN = { hal: ['Hal', '#8ea3c0'], jas: ['Jas', '#d0493b'], ilyas: ['Ilyas', '#6a6fd0'], lucan: ['Lucan', '#e8d48a'] };
// locked: options shown but not selectable (route lock: men Orrin hasn't grown close enough to)
export function showChoices(options, locked = []) {
  return new Promise(resolve => {
    const lay = layer('choice-layer', 30);
    const list = el('div', 'choices' + (options.length + locked.length >= 5 ? ' many' : ''));
    // the line that leads into the choice stays readable above the options (the box may sit underneath)
    const last = G.log.length ? G.log[G.log.length - 1] : null;
    if (last && last.t && !/^» /.test(last.t)) { if (root) root.classList.add('choosing'); lay.classList.add('has-lead'); list.append(html('div', 'choice-lead' + (last.n ? '' : ' nar'), (last.n ? `<span class="cl-n">${escapeHtml(last.n)}</span>` : '') + markup(last.t))); }
    const pick = i => {
      cleanup(); audio.sfx('confirm'); resolve(i);
    };
    let sel = 0;
    const heartFor = r => {
      const m = MAN[r]; if (!m) return '';
      return HEART.replace('<svg class="heart"', `<svg class="heart" style="fill:${m[1]};filter:drop-shadow(0 0 4px ${m[1]}aa)"`).replace('aria-label="route"', `aria-label="${m[0]}'s heart" role="img"`).replace('</svg>', `<title>${m[0]}</title></svg>`);
    };
    const all = [...options.map((o, i) => ({ o, i })), ...locked.map(o => ({ o, i: -1 }))]
      .sort((x, y) => (x.o.__order ?? 0) - (y.o.__order ?? 0));
    const btns = [];
    all.forEach(({ o, i }, k) => {
      const heart = o.route && o.route !== 'none' && MAN[o.route];
      if (i < 0) {
        const b = button(`<span class="ct">${markup(o.t)}<small class="lock-note">You haven't grown close enough.</small></span>${heart ? heartFor(o.route) : ''}`, 'choice locked' + (heart ? ' route' : ''));
        b.disabled = true; b.style.animationDelay = (k * 60) + 'ms';
        list.append(b); return;
      }
      const b = button(`<span class="ct">${markup(o.t)}</span>${heart ? heartFor(o.route) : ''}`, 'choice' + (heart ? ' route' : ''), () => pick(i));
      if (heart) b.style.setProperty('--man', MAN[o.route][1]);
      b.style.animationDelay = (k * 60) + 'ms';
      const idx = btns.length;
      b.addEventListener('pointerenter', () => setSel(idx));
      list.append(b); btns.push({ b, i });
    });
    const setSel = j => { sel = (j + btns.length) % btns.length; btns.forEach((x, n) => x.b.classList.toggle('sel', n === sel)); };
    setSel(0);
    lay.append(list);
    // steady tapping through dialogue must not land on a choice: 650 ms guard, fresh tap-down required
    const ready = guardLayer(lay, FAST ? 120 : 650);
    const pop = pushHandler(a => {
      if (a === 'up' || a === 'left') { setSel(sel - 1); audio.sfx('cursor'); return true; }
      if (a === 'down' || a === 'right') { setSel(sel + 1); audio.sfx('cursor'); return true; }
      if (a === 'confirm') { if (ready()) pick(btns[sel].i); return true; }
      if (/^n[1-7]$/.test(a) && +a[1] <= btns.length) { if (ready()) pick(btns[+a[1] - 1].i); return true; }
      return 'block';
    });
    S.choices = options.map((o, i) => ({ i, t: o.t, aff: o.aff || null, route: o.route || null, go: o.go || null }));
    S.chooseFn = i => { if (i >= 0 && i < options.length) pick(i); };
    function cleanup() { pop(); if (root) root.classList.remove('choosing'); lay.classList.add('out'); setTimeout(() => lay.remove(), 220); S.choices = null; S.chooseFn = null; }
  });
}

// ---------- title cards ----------
// opts.hold: the card stays until a deliberate tap/confirm, accepted only after ~1.5 s, with a cue
export function showCard(lines, ms = 2600, opts = {}) {
  return new Promise(resolve => {
    const hold = !!opts.hold;
    const lay = layer('card-layer' + (hold ? ' hold' : ''), 92);
    const [a, b] = Array.isArray(lines) ? lines : [lines];
    lay.innerHTML = `<div class="card"><div class="card-rule"></div><div class="card-a">${markup(a || '')}</div>${b ? `<div class="card-b">${markup(b)}</div>` : ''}<div class="card-rule"></div>${hold ? `<div class="card-cue">${TOUCH ? 'tap to continue' : 'click or press Enter'}</div>` : ''}</div>`;
    let finished = false;
    const end = () => { if (finished) return; finished = true; pop(); S.advanceFn = null; lay.classList.add('out'); setTimeout(() => { lay.remove(); resolve(); }, 500 / Math.min(TS, 5)); };
    const ready = guardLayer(lay, hold ? (FAST ? 100 : 1500) : undefined);
    if (hold) setTimeout(() => { lay.classList.add('ready'); try { audio.sfx('ready'); } catch (e) { /* no audio */ } }, FAST ? 100 : 1500);
    const pop = pushHandler(a => { if (a === 'confirm') { if (ready()) end(); return true; } return 'block'; });
    lay.addEventListener('click', end);
    S.advanceFn = end;
    requestAnimationFrame(() => lay.classList.add('in'));
    if (!hold) sleep(ms).then(end);
  });
}

// ---------- backlog ----------
export function openLog() {
  if (document.querySelector('.log-layer')) return;
  const lay = layer('log-layer modal', 60);
  const pane = el('div', 'panel log-pane');
  const head = el('div', 'pane-head', [html('h2', 'sc', 'Backlog'), button('Close', 'tool close', () => close())]);
  const body = el('div', 'log-body');
  const items = G.log.slice(-200);
  if (!items.length) body.append(el('p', 'muted', 'Nothing has been said yet.'));
  for (const it of items) {
    const p = el('div', 'log-line' + (it.n ? '' : ' nar'));
    p.innerHTML = (it.n ? `<span class="log-n">${escapeHtml(it.n)}</span>` : '') + `<span class="log-t">${markup(it.t)}</span>`;
    body.append(p);
  }
  pane.append(head, body); lay.append(pane);
  guardLayer(lay);
  requestAnimationFrame(() => { body.scrollTop = body.scrollHeight; });
  lay.addEventListener('click', e => { if (e.target === lay) close(); });
  const pop = pushHandler(a => { if (a === 'cancel' || a === 'menu' || a === 'log') { close(); return true; } if (a === 'up') { body.scrollTop -= 80; return true; } if (a === 'down') { body.scrollTop += 80; return true; } return 'block'; });
  function close() { pop(); lay.remove(); }
}

// ---------- pause panel (Esc during a scene) ----------
let menuMod = null;
let pauseCloser = null;
export function closePause() { if (pauseCloser) pauseCloser(); S.paused = false; }
export async function openPause() {
  if (document.querySelector('.pause-layer')) return;
  menuMod = menuMod || await import('./menu.js');
  const lay = layer('pause-layer modal', 65);
  const box = el('div', 'panel pause-box');
  box.append(html('h2', 'sc pause-title', 'Paused'));
  S.paused = true; held.fastBtn = false;
  const close = () => { pop(); lay.remove(); S.paused = false; pauseCloser = null; if (current && !current.typing) current.kick(); };
  pauseCloser = close;
  const list = el('div', 'pause-list');
  list.append(
    button('Resume', 'primary', close),
    button('Settings', '', () => {
      const l2 = layer('menu-layer modal sub-modal', 80);
      const b2 = el('div', 'panel save-box');
      const c2 = () => { p2(); l2.remove(); };
      b2.append(el('div', 'pane-head', [html('h2', 'sc', 'Settings'), button('Close', 'tool close', c2)]), menuMod.settingsPanel());
      l2.append(b2);
      guardLayer(l2);
      l2.addEventListener('click', e => { if (e.target === l2) c2(); });
      const p2 = pushHandler(a => { if (a === 'cancel' || a === 'menu') { c2(); return true; } return 'block'; });
    }),
    button('Log', '', () => openLog()),
  );
  const saveB = button('Save<small>saving happens on the road, between scenes</small>', 'save-dis');
  saveB.disabled = true;
  list.append(saveB, button('Return to title', 'danger', () => menuMod.confirmBox('Return to the title screen? Progress since the last autosave is lost.', 'Return', () => {
    close(); S.pendingJump = { title: true };
    if (current) { const c = current; if (c.typing) c.finish(); c.done(); }
  })));
  box.append(list); lay.append(box);
  const ready = guardLayer(lay), nav = navHandler(box, ready);
  lay.addEventListener('click', e => { if (e.target === lay) close(); });
  const pop = pushHandler(a => {
    if (document.querySelector('.sub-modal, .log-layer')) return false;
    if (a === 'menu' || a === 'cancel') { if (ready()) close(); return true; }
    return nav(a) || 'block';
  });
  requestAnimationFrame(() => list.querySelector('button')?.focus({ preventScroll: true }));
}
