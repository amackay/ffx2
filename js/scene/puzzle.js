// Bell-phrase puzzle: listen to a phrase, ring it back. Three attempts; "Let it be" always skips.
import { S } from '../core/game.js';
import { G } from '../core/state.js';
import { A, audio } from '../core/deps.js';
import { view, FAST, TS, TOUCH } from '../core/view.js';
import { el, layer, button, sleep, bellIcon } from '../ui/dom.js';
import { pushHandler } from '../core/input.js';

export const PUZZLES = {
  bell2: { phrase: [0, 2, 4], name: 'The Second Bell' },
  bell3: { phrase: [4, 2, 0, 3], name: 'The Third Bell' },
  bell4: { phrase: [0, 4, 6, 5, 2], name: 'The Fourth Bell' },
  bell5: { phrase: [3, 1, 3, 5, 0], name: 'The Fifth Bell' },
  bell6: { phrase: [6, 4, 2, 5, 1, 0], name: 'The Sixth Bell' },
};
const NOTE_NAMES = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

function bellLayout(W, H) {
  const out = [];
  if (W >= 700) {
    const span = Math.min(W - 200, 820), gap = span / 6, beam = H * 0.34;
    for (let i = 0; i < 7; i++) { const r = 46 - i * 3.6; out.push({ x: W / 2 - span / 2 + i * gap, y: beam + r * 1.48, r, beam }); }
  } else {
    for (let i = 0; i < 7; i++) {
      const row = i < 4 ? 0 : 1, n = row ? 3 : 4, j = row ? i - 4 : i, gap = Math.min(120, (W - 60) / n);
      const beam = H * (row ? 0.53 : 0.33), r = 46 - i * 3;
      out.push({ x: W / 2 + (j - (n - 1) / 2) * gap, y: beam + r * 1.48, r, beam });
    }
  }
  return out;
}

function drawBell(c, b, swing, glow, t) {
  const { x, y, r } = b;
  c.save();
  c.translate(x, y - r * 1.3);
  c.rotate(Math.sin(swing * 14) * swing * 0.5);
  // halo
  if (glow > 0) {
    const g = c.createRadialGradient(0, r * 1.2, 2, 0, r * 1.2, r * 2.6);
    g.addColorStop(0, `rgba(255,214,140,${0.55 * glow})`); g.addColorStop(1, 'rgba(255,214,140,0)');
    c.fillStyle = g; c.beginPath(); c.arc(0, r * 1.2, r * 2.6, 0, 7); c.fill();
  }
  // yoke
  c.fillStyle = '#3b2a22'; c.fillRect(-r * 0.5, -r * 0.18, r, r * 0.2);
  // body
  const body = c.createLinearGradient(-r, 0, r, 0);
  body.addColorStop(0, '#6b4524'); body.addColorStop(0.35, glow > 0 ? '#ffd88c' : '#d49a52'); body.addColorStop(0.6, '#a8692f'); body.addColorStop(1, '#4e3019');
  c.fillStyle = body;
  c.beginPath();
  c.moveTo(-r * 0.42, 0);
  c.bezierCurveTo(-r * 0.55, r * 0.05, -r * 0.62, r * 0.9, -r * 0.78, r * 1.55);
  c.quadraticCurveTo(-r * 0.95, r * 1.85, -r * 1.02, r * 1.95);
  c.lineTo(r * 1.02, r * 1.95);
  c.quadraticCurveTo(r * 0.95, r * 1.85, r * 0.78, r * 1.55);
  c.bezierCurveTo(r * 0.62, r * 0.9, r * 0.55, r * 0.05, r * 0.42, 0);
  c.closePath(); c.fill();
  c.strokeStyle = 'rgba(255,230,180,0.35)'; c.lineWidth = 1.5; c.stroke();
  // lip band
  c.fillStyle = 'rgba(40,22,12,0.35)'; c.fillRect(-r * 0.98, r * 1.72, r * 1.96, r * 0.08);
  // clapper
  c.fillStyle = '#2a1c15'; c.beginPath(); c.arc(Math.sin(t * 3 + swing * 20) * swing * r * 0.4, r * 2.02, r * 0.16, 0, 7); c.fill();
  c.restore();
}

export function runPuzzle(id) {
  const spec = PUZZLES[id] || { phrase: [0, 2, 4], name: 'A Bell' };
  return new Promise(resolve => {
    const prevDraw = S.draw, prevMode = S.mode;
    S.mode = 'puzzle';
    const st = { id, phrase: spec.phrase.slice(), phase: 'intro', attempts: 3, input: [], result: null };
    S.puzzle = st;
    const swing = new Array(7).fill(0), glow = new Array(7).fill(0);
    let bells = bellLayout(view.W, view.H), success = 0;
    const bg = S.bg || 'camp';
    S.draw = (c, w, h, t, dt) => {
      bells = bellLayout(w, h);
      try { A.drawBackdrop(c, bg, 0, w, h, t); } catch (e) { c.fillStyle = '#111'; c.fillRect(0, 0, w, h); }
      c.fillStyle = 'rgba(8,8,22,0.62)'; c.fillRect(0, 0, w, h);
      // beams
      c.fillStyle = '#2c1e18';
      const rows = w >= 700 ? [[0, 6]] : [[0, 3], [4, 6]];
      for (const [a, z] of rows) { c.fillRect(bells[a].x - 60, bells[a].beam - 10, bells[z].x - bells[a].x + 120, 10); c.fillStyle = '#4a3226'; c.fillRect(bells[a].x - 60, bells[a].beam - 10, bells[z].x - bells[a].x + 120, 2); c.fillStyle = '#2c1e18'; }
      for (let i = 0; i < 7; i++) {
        swing[i] = Math.max(0, swing[i] - dt * 1.4 * TS);
        glow[i] = Math.max(0, glow[i] - dt * 1.6 * TS);
        drawBell(c, bells[i], swing[i], Math.max(glow[i], success), t);
      }
      placeButtons();
    };

    const lay = layer('puzzle-layer', 25);
    const head = el('div', 'pz-head');
    const title = el('div', 'pz-title sc', spec.name);
    const msg = el('div', 'pz-msg', 'Listen. The bell remembers a phrase.');
    const tries = el('div', 'pz-tries');
    const prog = el('div', 'pz-prog');
    head.append(title, msg, el('div', 'pz-meta', [prog, tries]));
    const hits = el('div', 'pz-hits');
    const btns = [];
    for (let i = 0; i < 7; i++) {
      const b = button(`<span>${NOTE_NAMES[i]}</span>`, 'pz-bell', () => press(i));
      b.setAttribute('aria-label', 'Bell ' + (i + 1));
      hits.append(b); btns.push(b);
    }
    const foot = el('div', 'pz-foot');
    const replay = button('Hear it again', 'ghost', () => { if (st.phase === 'input' && st.input.length === 0) play(); });
    const skip = button('Let it be', 'ghost letbe', () => askLeave());
    foot.append(replay, skip);
    lay.append(head, hits, foot);
    function placeButtons() {
      for (let i = 0; i < 7; i++) {
        const b = bells[i], s = Math.max(b.r * 2.3, 64);
        Object.assign(btns[i].style, { left: (b.x - s / 2) + 'px', top: (b.y - b.r * 1.4) + 'px', width: s + 'px', height: (b.r * 2.6 + 18) + 'px' });
        btns[i].disabled = st.phase !== 'input';
      }
    }
    function drawTries() {
      tries.innerHTML = `<span class="pz-k sc">Tries</span>${[0, 1, 2].map(i => bellIcon(i < st.attempts)).join('')}`;
      const m = st.phrase.length, n = st.phase === 'input' || st.phase === 'wrong' || st.phase === 'done-ok' ? st.input.length : 0;
      prog.innerHTML = `<span class="pz-k sc">Phrase</span>${st.phrase.map((_, i) => `<i class="pz-dot${i < n ? ' on' : ''}"></i>`).join('')}<span class="pz-n">${n} of ${m}</span>`;
    }
    S.puzzleRedraw = drawTries;
    drawTries();

    function ring(i) { swing[i] = 1; glow[i] = 1; audio.bellNote(i); }
    let token = 0;
    async function play() {
      const my = ++token;
      st.phase = 'listen'; st.input = []; drawTries();
      msg.textContent = 'Listen…';
      await sleep(FAST ? 100 : 700);
      for (const n of st.phrase) { if (my !== token || st.phase === 'done') return; ring(n); await sleep(FAST ? 60 : 640); }
      if (my !== token || st.phase === 'done') return;
      st.phase = 'input'; drawTries();
      msg.textContent = TOUCH ? 'Now you. Tap the bells to ring it back.' : 'Now you. Ring it back: click the bells, or keys 1–7.';
    }
    async function press(i) {
      if (st.phase !== 'input') return;
      ring(i);
      const want = st.phrase[st.input.length];
      st.input.push(i); drawTries();
      if (i !== want) {
        st.attempts--; drawTries();
        st.phase = 'wrong';
        lay.classList.remove('err'); void lay.offsetWidth; lay.classList.add('err');
        if (st.attempts <= 0) { msg.textContent = 'The note slips away. The bell is patient; it will ring all the same.'; await sleep(FAST ? 100 : 1600); finish(false); return; }
        msg.textContent = 'Not quite. Listen again.';
        await sleep(FAST ? 100 : 900);
        play();
        return;
      }
      if (st.input.length === st.phrase.length) {
        st.phase = 'done-ok'; skip.disabled = true;   // solved: nothing can turn it into a skip now
        msg.textContent = 'The phrase comes back true.';
        await sleep(FAST ? 60 : 350);
        audio.sfx('bigbell');
        for (let k = 0; k < 20; k++) { success = Math.min(1, success + 0.05); await sleep(FAST ? 2 : 30); }
        await sleep(FAST ? 50 : 900);
        finish(true);
      }
    }
    // "Let it be" / Esc: a small confirm, never a silent abandon; nothing at all once the phrase is solved
    function askLeave() {
      if (st.phase === 'done-ok' || st.phase === 'done' || document.querySelector('.pz-confirm')) return;
      import('../ui/menu.js').then(m => {
        if (st.phase === 'done-ok' || st.phase === 'done') return;
        m.confirmBox('Leave the bell be? You can still ring it; you just won\'t get its gift.', 'Let it be', () => finish(false, true));
        const box = document.querySelector('.sub-modal:last-of-type'); if (box) box.classList.add('pz-confirm');
      });
    }
    function finish(won, skipped = false) {
      if (skipped && (st.phase === 'done-ok' || st.phase === 'done')) return;
      if (st.phase === 'done') return;
      st.phase = 'done'; st.result = won ? 'win' : skipped ? 'skip' : 'fail'; token++;
      pop(); lay.classList.add('out');
      setTimeout(() => lay.remove(), 300);
      S.draw = prevDraw; S.mode = prevMode; S.puzzle = null;
      G.flags['puzzle_' + id] = won ? 'win' : (G.flags['puzzle_' + id] || st.result);
      if (won) { G.flags['puzzle_' + id + '_tries'] = 4 - st.attempts; G.flags['puzzle_' + id + '_clean'] = st.attempts === 3; }   // flawless or after a miss
      resolve(won);
    }
    const pop = pushHandler(a => {
      if (/^n[1-7]$/.test(a)) { press(+a[1] - 1); return true; }
      if (a === 'cancel' || a === 'menu') { askLeave(); return true; }
      return 'block';
    });
    st.press = press; st.skip = () => finish(false, true);
    play();
  });
}
