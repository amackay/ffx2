// Credits roller.
import { S } from '../core/game.js';
import { G } from '../core/state.js';
import { A, audio } from '../core/deps.js';
import { el, html, layer, button, escapeHtml } from '../ui/dom.js';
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

export function runCredits() {
  return new Promise(resolve => {
    S.mode = 'credits'; S.update = null;
    audio.music('ending');
    const bg = 'title';
    S.draw = (c, w, h, t) => {
      try { A.drawBackdrop(c, bg, t * 6, w, h, t); } catch (e) { c.fillStyle = '#0d1020'; c.fillRect(0, 0, w, h); }
      c.fillStyle = 'rgba(6,7,18,0.55)'; c.fillRect(0, 0, w, h);
    };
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
      setTimeout(() => { lay.remove(); S.ended = true; resolve(); }, FAST ? 30 : 900);
    }
  });
}
