// Credits roller.
import { S } from '../core/game.js';
import { G } from '../core/state.js';
import { A, audio } from '../core/deps.js';
import { el, html, layer, button, escapeHtml } from '../ui/dom.js';
import { pushHandler } from '../core/input.js';
import { FAST } from '../core/view.js';

// [kind, text]: h = heading, n = name/line, s = small line, gap = spacer, big = title
export const CREDITS = [
  ['big', 'Seven Bells North'],
  ['s', 'a pilgrimage in seven rings'],
  ['gap'],
  ['h', 'Written, drawn, scored and wired'],
  ['n', 'in a single long day and a night'],
  ['s', 'by a small company of very determined machines'],
  ['gap'],
  ['h', 'Story & Script'], ['n', 'The Writers\' Table'],
  ['h', 'Battle & the Carillon'], ['n', 'The Battle Hall'],
  ['h', 'Portraits, Figures & Skies'], ['n', 'The Lamp Painters'],
  ['h', 'Music & Bells'], ['n', 'The Founders\' Choir'],
  ['s', 'every note synthesised in your browser, live'],
  ['h', 'Roads, Menus & Glue'], ['n', 'The Spine'],
  ['gap'],
  ['h', 'Starring'],
  ['n', 'Orrin Vael, the Toll'], ['n', 'Haldane Brandt'], ['n', 'Jasko Marrow'], ['n', 'Ilyas Venn'], ['n', 'Lucan Ashby'],
  ['s', 'with Old Tam Corrow, Precentor Ossian Maudlin, and Edric, remembered'],
  ['gap'],
  ['h', 'Made with'],
  ['n', 'a canvas, a speaker, and no libraries at all'],
  ['gap'],
  ['h', 'Special thanks'],
  ['n', 'to everyone who ever kept a chair for someone'],
  ['gap'],
  ['h', 'For a friend'],
  ['n', 'who deserved a better game, and a gayer one'],
  ['gap'], ['gap'],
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
    roll.append(html('div', 'cr-end', 'Thank you for playing.'));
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
