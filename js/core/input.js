// Keyboard / pointer -> actions. Modal handler stack: the top handler gets actions first.
// Actions: left right up down confirm cancel menu log fast digit(1..7 via action 'n1'..'n7').
const KEYMAP = {
  ArrowLeft: 'left', a: 'left', A: 'left',
  ArrowRight: 'right', d: 'right', D: 'right',
  ArrowUp: 'up', w: 'up', W: 'up',
  ArrowDown: 'down', s: 'down', S: 'down',
  Enter: 'confirm', ' ': 'confirm', z: 'confirm', Z: 'confirm', e: 'confirm', E: 'confirm',
  Escape: 'menu', x: 'cancel', X: 'cancel', Backspace: 'cancel', m: 'menu', M: 'menu',
  l: 'log', L: 'log', Tab: 'fastToggle',
  '1': 'n1', '2': 'n2', '3': 'n3', '4': 'n4', '5': 'n5', '6': 'n6', '7': 'n7',
};

const stack = [];
const gestureCbs = [];
let gestured = false;
export const held = { left: false, right: false, up: false, down: false, fast: false, fastBtn: false, run: false };

export function pushHandler(fn, opts = {}) { if (opts.repeat) fn.__repeat = true; stack.push(fn); return () => { const i = stack.lastIndexOf(fn); if (i >= 0) stack.splice(i, 1); }; }
// Key auto-repeat of confirm/cancel/menu only ever reaches a handler that opted in (plain dialogue advance);
// choices, cards, shops, pickers, modals and the road prompt need a fresh keydown.
const NO_REPEAT = new Set(['confirm', 'cancel', 'menu', 'log', 'fastToggle']);
export function dispatch(action, ev) {
  if (ev && ev.repeat && NO_REPEAT.has(action)) {
    const top = stack[stack.length - 1];
    if (!top || !top.__repeat || action !== 'confirm') return true;   // swallowed (and default prevented)
  }
  for (let i = stack.length - 1; i >= 0; i--) {
    const r = stack[i](action, ev);
    if (r === true || r === 'block') return true;
  }
  return false;
}
export function onFirstGesture(f) { if (gestured) f(); else gestureCbs.push(f); }
const everyCbs = [];
export function onEveryGesture(f) { everyCbs.push(f); }
function gesture() {
  for (const f of everyCbs) try { f(); } catch (e) { /* */ }
  if (gestured) return; gestured = true;
  for (const f of gestureCbs.splice(0)) try { f(); } catch (e) { console.warn(e); }
}
export const isFast = () => held.fast || held.fastBtn;

window.addEventListener('keydown', e => {
  gesture();
  if (e.key === 'Control') { held.fast = true; return; }
  if (e.key === 'Shift') { held.run = true; return; }
  const a = KEYMAP[e.key];
  if (!a) return;
  if (a in held) held[a] = true;
  // don't steal keys from form controls
  const tag = (e.target && e.target.tagName) || '';
  if (tag === 'INPUT' && e.target.type === 'range' && (a === 'left' || a === 'right')) return;
  if (dispatch(a, e)) e.preventDefault();
  else if (a === 'confirm' || a === 'fastToggle' || a.startsWith('arrow')) e.preventDefault();
});
window.addEventListener('keyup', e => {
  if (e.key === 'Control') { held.fast = false; return; }
  if (e.key === 'Shift') { held.run = false; return; }
  const a = KEYMAP[e.key];
  if (a && a in held) held[a] = false;
});
window.addEventListener('blur', () => { for (const k in held) held[k] = false; });
window.addEventListener('pointerdown', gesture, { capture: true });
window.addEventListener('touchstart', gesture, { capture: true, passive: true });
window.addEventListener('touchend', gesture, { capture: true, passive: true });
// iOS/Safari only treat touchend / pointerup / click (not touchstart or a touch pointerdown) as the user
// activation that may start or resume an AudioContext; listening to them too makes the unlock reliable
window.addEventListener('pointerup', gesture, { capture: true, passive: true });
window.addEventListener('click', gesture, { capture: true, passive: true });
export function clearHandlers() { stack.length = 0; for (const k in held) held[k] = false; }
