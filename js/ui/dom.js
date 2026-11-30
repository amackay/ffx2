// Small DOM helpers shared by all UI.
import { ui, view, TS } from '../core/view.js';
import { A } from '../core/deps.js';

export function el(tag, cls, content) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (content != null) {
    if (Array.isArray(content)) content.forEach(c => c != null && e.append(c));
    else if (content instanceof Node) e.append(content);
    else e.textContent = String(content);
  }
  return e;
}
export function html(tag, cls, h) { const e = el(tag, cls); e.innerHTML = h; return e; }

export function button(label, cls, onClick) {
  const b = el('button', 'btn ' + (cls || ''));
  if (label instanceof Node) b.append(label); else b.innerHTML = label;
  b.type = 'button';
  if (onClick) b.addEventListener('click', e => { e.stopPropagation(); onClick(e); });
  return b;
}

// Full-stage layer inside #ui. z = stacking order.
export function layer(cls, z = 10) {
  const l = el('div', 'layer ' + (cls || ''));
  l.style.zIndex = z;
  ui.append(l);
  return l;
}

export const sleep = ms => new Promise(r => setTimeout(r, Math.max(0, ms / TS)));
export const nextFrame = () => new Promise(r => requestAnimationFrame(() => r()));

export function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
// *emphasis* -> <em>
export function markup(s) { return escapeHtml(s).replace(/\*([^*]+)\*/g, '<em>$1</em>'); }

// A canvas holding a portrait, sized in logical px, backed at device resolution.
export function portraitCanvas(who, expr = 'neutral', size = 120, opts = {}) {
  const c = el('canvas', 'portrait ' + (opts.cls || ''));
  const k = Math.max(1, view.k);
  c.width = Math.round(size * k); c.height = Math.round(size * k);
  c.style.width = size + 'px'; c.style.height = size + 'px';
  drawPortraitInto(c, who, expr, opts);
  return c;
}
export function drawPortraitInto(c, who, expr, opts = {}) {
  const x = c.getContext('2d');
  x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height);
  try { A.drawPortrait(x, who, expr || 'neutral', 0, 0, c.width, { flip: !!opts.flip, t: opts.t || 0 }); }
  catch (e) { console.warn('[portrait]', who, e); }
}

// Fade overlay
let fader = null;
export function getFader() {
  if (!fader || !fader.isConnected) { fader = el('div', 'fader'); ui.append(fader); }
  return fader;
}
export async function fade(dir, ms = 600) {
  const f = getFader();
  f.style.transitionDuration = (ms / TS) + 'ms';
  // force layout so the transition runs
  void f.offsetWidth;
  f.classList.toggle('on', dir === 'out');
  await sleep(ms + 30);
}
export function fadeInstant(on) { const f = getFader(); f.style.transitionDuration = '0ms'; f.classList.toggle('on', !!on); void f.offsetWidth; }

// Toasts
let toastBox = null;
export function toast(text, ms = 2200, cls = '') {
  // never over the area title card: wait until it has faded
  if (document.querySelector('.area-banner.in')) { setTimeout(() => toast(text, ms, cls), 500); return; }
  if (!toastBox || !toastBox.isConnected) { toastBox = el('div', 'toasts'); ui.append(toastBox); }
  while (toastBox.children.length >= 3) toastBox.firstChild.remove();
  const t = html('div', 'toast ' + cls, markup(text));
  toastBox.append(t);
  requestAnimationFrame(() => t.classList.add('in'));
  setTimeout(() => { t.classList.remove('in'); setTimeout(() => t.remove(), 400); }, ms / Math.min(TS, 4));
}

export function bellIcon(filled = true, cls = '') {
  const s = `<svg class="bell-ico ${cls} ${filled ? 'f' : 'e'}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5c-3.6 0-5.6 3-5.6 6.8v4.1L4.3 17h15.4l-2.1-3.6V9.3c0-3.8-2-6.8-5.6-6.8z"/><circle cx="12" cy="19.6" r="2"/></svg>`;
  return s;
}
export const HEART = '<svg class="heart" viewBox="0 0 24 24" aria-label="route"><path d="M12 21s-7.5-4.6-9.6-9.4C.9 8.1 3 4.5 6.6 4.5c2.2 0 3.6 1.2 5.4 3.2 1.8-2 3.2-3.2 5.4-3.2 3.6 0 5.7 3.6 4.2 7.1C19.5 16.4 12 21 12 21z"/></svg>';

// Ghost-tap guard for newly shown choices / cards / modals: input is ignored for GUARD_MS after the
// element appears, and a pointer click only counts if its pointerdown also happened after that.
// Keyboard/programmatic clicks (detail 0) only need the time check. Returns ready() for key handlers.
export const GUARD_MS = 350;
export function guardLayer(el, ms = GUARD_MS) {
  const shown = performance.now();
  const ready = () => performance.now() - shown >= ms;
  let downOk = false;
  el.addEventListener('pointerdown', e => {
    downOk = ready();
    if (!downOk) { e.stopPropagation(); e.preventDefault(); }
  }, true);
  el.addEventListener('click', e => {
    const ok = ready() && (e.detail === 0 || downOk);
    if (!ok) { e.stopPropagation(); e.preventDefault(); }
  }, true);
  return ready;
}

// Arrow-key focus navigation among the buttons of a modal. Returns an input-action handler.
export function navHandler(root, ready = () => true) {
  return (a) => {
    const btns = [...root.querySelectorAll('button:not(:disabled)')].filter(b => b.offsetParent !== null);
    if (!btns.length) return false;
    let i = btns.indexOf(document.activeElement);
    if (a === 'down' || a === 'right') { btns[(i + 1 + btns.length) % btns.length].focus(); return true; }
    if (a === 'up' || a === 'left') { btns[(i - 1 + btns.length * 2) % btns.length].focus(); return true; }
    if (a === 'confirm') { if (ready() && i >= 0) btns[i].click(); return true; }
    return false;
  };
}

// Soft fade at the bottom of a scrollable list while there is more below. Returns a refresh function.
export function scrollCue(el) {
  const f = () => el.classList.toggle('scroll-cue', el.scrollHeight - el.scrollTop - el.clientHeight > 8);
  el.addEventListener('scroll', f, { passive: true });
  try { new ResizeObserver(f).observe(el); } catch (e) { /* */ }
  setTimeout(f, 60);
  return () => setTimeout(f, 30);
}
