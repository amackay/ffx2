// Responsive stage. view = {W, H, scale, k}: logical size; scale = CSS px per logical unit;
// k = backing pixels per logical unit (scale * devicePixelRatio). The 2D context is kept with
// transform k so everybody draws in logical units.
const qs = new URLSearchParams(location.search);
export const FAST = qs.get('fast') === '1';
// Animation time scale: >1 means faster. ?fast=1 => ~20x.
export const TS = FAST ? 20 : 1;
window.SBN_FAST = FAST;

export const view = { W: 960, H: 540, scale: 1, k: 1, dpr: 1, portrait: false };
export const canvas = document.getElementById('stage');
export const ctx = canvas.getContext('2d');
export const ui = document.getElementById('ui');
export const wrap = document.getElementById('stage-wrap');

const listeners = [];
export function onResize(f) { listeners.push(f); }

export const TOUCH = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
document.documentElement.classList.toggle('touch', TOUCH);
const game = document.getElementById('game');

// View rules (logical stage size):
//  landscape: H = 540 (440 when the usable height is < 500 CSS px, i.e. phones), W = H*aspect clamped to [4/3 H, 20/9 H]
//  portrait:  W = 540 (440 when the usable width is < 500 CSS px),  H = W/aspect clamped to [4/3 W, 2.04 W]
// Usable size excludes the safe-area insets.
export function layout() {
  const cs = getComputedStyle(game);
  const iw = Math.max(200, window.innerWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight));
  const ih = Math.max(200, window.innerHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom));
  const aspect = iw / ih;
  let W, H;
  if (aspect >= 1) { H = ih < 500 ? 440 : 540; W = Math.round(Math.min(H * 20 / 9, Math.max(H * 4 / 3, H * aspect))); }
  else { W = iw < 500 ? 440 : 540; H = Math.round(Math.min(W * 2.04, Math.max(W * 4 / 3, W / aspect))); }
  const scale = Math.min(iw / W, ih / H);
  const dpr = Math.min(window.devicePixelRatio || 1, TOUCH ? 1.5 : 2);
  Object.assign(view, { W, H, scale, dpr, k: scale * dpr, portrait: aspect < 1 });
  const cw = Math.round(W * scale), ch = Math.round(H * scale);
  wrap.style.width = cw + 'px'; wrap.style.height = ch + 'px';
  canvas.width = Math.round(W * view.k); canvas.height = Math.round(H * view.k);
  canvas.style.width = cw + 'px'; canvas.style.height = ch + 'px';
  ui.style.width = W + 'px'; ui.style.height = H + 'px';
  ui.style.transform = `scale(${scale})`;
  document.documentElement.style.setProperty('--W', W);
  document.documentElement.style.setProperty('--H', H);
  // minimum touch target (44 CSS px) expressed in logical px
  document.documentElement.style.setProperty('--tap', Math.max(44, Math.ceil(44 / scale)) + 'px');
  document.body.classList.toggle('portrait', view.portrait);
  document.body.classList.toggle('compact', scale < 0.98);
  document.body.classList.toggle('short', H < 500);
  // text floors for small phones: secondary text >= ~12 CSS px, body text >= ~15 CSS px whatever the scale
  document.documentElement.style.setProperty('--fmin2', Math.max(15, Math.ceil(12 / scale)) + 'px');
  document.documentElement.style.setProperty('--fmin1', Math.max(17, Math.ceil(15 / scale)) + 'px');
  resetTransform();
  watchDpr();
  for (const f of listeners) try { f(view); } catch (e) { console.error(e); }
}
// Re-layout when only the device pixel ratio changes (zoom, moving to another monitor).
let dprMq = null;
function watchDpr() {
  if (!window.matchMedia) return;
  if (dprMq) dprMq.removeEventListener('change', layout);
  dprMq = window.matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
  dprMq.addEventListener('change', layout);
}
export function resetTransform() { ctx.setTransform(view.k, 0, 0, view.k, 0, 0); }
window.addEventListener('resize', layout);
// #ui is overflow:hidden but focus()/scrollIntoView can still scroll it, shifting every layer: pin it
ui.addEventListener('scroll', () => { if (ui.scrollTop || ui.scrollLeft) { ui.scrollTop = 0; ui.scrollLeft = 0; } });
wrap.addEventListener('scroll', () => { if (wrap.scrollTop || wrap.scrollLeft) { wrap.scrollTop = 0; wrap.scrollLeft = 0; } });
window.addEventListener('orientationchange', () => setTimeout(layout, 120));
