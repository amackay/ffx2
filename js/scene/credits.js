// Credits roller.
import { S } from '../core/game.js';
import { G } from '../core/state.js';
import { A, audio } from '../core/deps.js';
import { el, html, layer, button, escapeHtml, guardLayer } from '../ui/dom.js';
import { meta, markEnding, markName } from '../core/meta.js';
import { ENDINGS } from '../ui/keepsakes.js';
import { pushHandler } from '../core/input.js';
import { FAST } from '../core/view.js';

// [kind, text]: h = heading, n = name/line, s = small line, gap = spacer, big = title
export const CREDITS = [
  ['s', 'For a friend, who asked for exactly this.'],
  ['gap'],
  ['big', 'Seven Bells North'],
  ['s', 'one road · five men · seven bells'],
  ['gap'],
  ['h', 'Walking north'],
  ['n', 'Orrin Vael, the Toll'],
  ['n', 'Haldane “Hal” Brandt'],
  ['n', 'Jasko “Jas” Marrow'],
  ['n', 'Ilyas Venn'],
  ['n', 'Lucan Ashby'],
  ['h', 'And those who waited, and remembered'],
  ['n', 'Old Tam Corrow'],
  ['n', 'Edric Brandt'],
  ['n', 'Precentor Ossian Maudlin'],
  ['gap'],
  ['h', 'Story, art, music and code'],
  ['n', 'made in one day, for you'],
  ['s', 'every bell you heard was rung live, in your browser'],
  ['gap'],
  ['n', 'Every name comes home.'],
];

// the ending just seen, named on the last card (same titles as the held card after each epilogue)
export const ENDING_TITLES = {
  hal: 'Hal\'s ending — The Bench at Gannet Hill', jas: 'Jas\'s ending — Written in Ink',
  ilyas: 'Ilyas\'s ending — The Margin, Kept', lucan: 'Lucan\'s ending — The Voice That Chose',
  none: 'The Companions\' ending — Seven at the Table',
};

export function runCredits() {
  return new Promise(resolve => {
    S.mode = 'credits'; S.update = null;
    audio.music('ending');
    const bg = 'title';
    S.draw = (c, w, h, t) => {
      try { A.drawBackdrop(c, bg, t * 6, w, h, t); } catch (e) { c.fillStyle = '#0d1020'; c.fillRect(0, 0, w, h); }
      c.fillStyle = 'rgba(6,7,18,0.55)'; c.fillRect(0, 0, w, h);
    };
    markEnding(G.route || 'none');
    for (let n = 1; n <= 9; n++) if (G.flags['name_' + n]) markName(n);
    const lay = layer('credits-layer', 40);
    const roll = el('div', 'roll');
    for (const [k, txt] of CREDITS) roll.append(k === 'gap' ? el('div', 'cr-gap') : html('div', 'cr-' + k, escapeHtml(txt)));
    const route = G.route && G.route !== 'none' ? G.route : null;
    if (route) roll.append(html('div', 'cr-s', `This road was walked with ${escapeHtml({ hal: 'Hal', jas: 'Jas', ilyas: 'Ilyas', lucan: 'Lucan' }[route])}.`));
    else if (G.route === 'none') roll.append(html('div', 'cr-s', 'This road was walked with all of them.'));
    roll.append(el('div', 'cr-gap'));
    roll.append(html('div', 'cr-s cr-made', 'Made with Claude'));
    roll.append(html('div', 'cr-end', 'Thank you for walking north.'));
    lay.append(roll);
    const skip = button('Skip', 'tool cr-skip', () => end());
    lay.append(skip);
    const dur = FAST ? 600 : Math.max(38000, CREDITS.length * 950);
    let finished = false;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const dist = roll.scrollHeight + lay.clientHeight;
      roll.animate([{ transform: `translateY(${lay.clientHeight}px)` }, { transform: `translateY(${-roll.scrollHeight + lay.clientHeight * 0.45}px)` }],
        { duration: dur, easing: 'linear', fill: 'forwards' }).finished.then(() => setTimeout(end, FAST ? 50 : 4000));
      void dist;
    }));
    const pop = pushHandler(a => { if (a === 'menu' || a === 'cancel') { end(); return true; } return 'block'; });
    function end() {
      if (finished) return; finished = true;
      pop(); lay.classList.add('out');
      setTimeout(() => { lay.remove(); finalCard(); }, FAST ? 30 : 900);
    }
    // "The road is still there." — then back to the title
    function finalCard() {
      const found = ENDINGS.filter(e => meta.routes.includes(e[0])).length;
      const fl = layer('card-layer final-card in', 92);
      const title = ENDING_TITLES[G.route || 'none'] || '';
      fl.innerHTML = `<div class="card"><div class="card-rule"></div>${title ? `<div class="card-a">${escapeHtml(title)}</div>` : ''}<div class="card-b">The road is still there.</div>
        <div class="card-a">${found} of 5 endings found</div><div class="end-pips big">${ENDINGS.map(e => `<i class="${meta.routes.includes(e[0]) ? 'on' : ''}"></i>`).join('')}</div><div class="card-rule"></div></div>`;
      const b = button('Return to the title', 'primary final-go', () => close());
      fl.querySelector('.card').append(b);
      const ready = guardLayer(fl);
      const p2 = pushHandler(a => { if ((a === 'confirm' || a === 'menu' || a === 'cancel') && ready()) close(); return 'block'; });
      let shut = false;
      function close() { if (shut) return; shut = true; p2(); fl.remove(); S.ended = true; resolve(); }
      S.advanceFn = close;
      if (FAST) setTimeout(close, 300);
    }
  });
}
