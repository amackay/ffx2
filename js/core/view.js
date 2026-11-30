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

export function layout() {
  const iw = window.innerWidth, ih = window.innerHeight, aspect = iw / ih;
  let W, H;
  if (aspect >= 1) { H = 540; W = Math.round(Math.min(1200, Math.max(720, 540 * aspect))); }
  else { W = 540; H = Math.round(Math.min(1100, Math.max(720, 540 / aspect))); }
  const scale = Math.min(iw / W, ih / H);
  const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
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
  resetTransform();
  for (const f of listeners) try { f(view); } catch (e) { console.error(e); }
}
export function resetTransform() { ctx.setTransform(view.k, 0, 0, view.k, 0, 0); }
window.addEventListener('resize', layout);
window.addEventListener('orientationchange', () => setTimeout(layout, 120));
