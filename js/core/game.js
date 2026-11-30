// Shared runtime (non-saved) state + flow control.
export const S = {
  mode: 'boot',      // title | scene | road | battle | menu | puzzle | credits
  draw: null,        // (ctx, w, h, t, dt) called each frame unless mode === 'battle'
  update: null,      // (dt) called each frame
  t: 0,
  bg: null,          // scene backdrop id
  sceneId: null,
  dialogue: null,    // {who, name, text, typing}
  choices: null,     // array for tests
  chooseFn: null,
  advanceFn: null,
  road: null,        // road runtime info for tests
  puzzle: null,
  menuOpen: false,
  gameover: false,
  ended: false,
  busy: false,
  battleSummary: null,
};
// Thrown to unwind the whole flow: {title:true} | {load:slot} | {newGame:true}
export class Jump extends Error { constructor(to) { super('flow-jump'); this.to = to; } }

const modeStack = [];
export function setMode(m) { S.mode = m; }
export function pushMode(m) { modeStack.push(S.mode); S.mode = m; }
export function popMode() { S.mode = modeStack.pop() || S.mode; }
