# Checkpoint saves for playtesting

`node tests/make-saves.mjs <outdir> [route ...]` plays each route (hal, jas, ilyas, lucan, none) in fast mode
with the playthrough driver and writes `<outdir>/<route>__<checkpoint>.json`: a snapshot of **every**
localStorage key the game uses (save slots, `sbn.meta.v1` keepsakes, settings, `sbn.diffAsked`).
Settings in the snapshot are reset for a human: text speed Normal, battle speed 1×, auto-battle off,
difficulty `standard`, skip-read off. Takes ~10–15 min for all five routes.

## Checkpoints

Only route `none` has the early ones; all five routes have `camp4_before` onward.

| checkpoint | where you land after Continue |
|---|---|
| `fens_shrine_before_boss` | Shrine of the Second Bell, a few steps before the bell door (Fen-Warden fight is in the door scene) |
| `lanthorn_start` | start of the Lanthorn road (arrival scene plays as you walk in) |
| `archive_before_boss` | the Archive, just before the Third Bell door (the Index) |
| `stair_before_boss` | the Highchoir, just before the Fourth Bell door (the Choir-Kite) |
| `hushed_start` | start of the Hushed Lands |
| `camp4_before` | Hushed road, a few steps before the camp: making camp runs the **route lock** |
| `after_lock` | Hushed road, first moment after camp4 (route chosen) |
| `shrine5_before_boss` | the Silent Shrine, just before the Fifth Bell door (the Nameless) |
| `mouth_start` | start of the Mouth road |
| `camp5_before` | Mouth road, a few steps before camp5 (the eve scene) |
| `lastbell_before_ossian` | the Last Bell area, just before the final door (Ossian → First Ringer → ending → credits) |
| `after_credits` | title screen with that ending recorded in Keepsakes (ending pip lit, gallery unlocked) |

## Load one (5 lines)

```js
import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs';
const snap = JSON.parse((await import('node:fs')).readFileSync('SAVES/jas__camp4_before.json', 'utf8'));
const page = await (await chromium.launch()).newPage({ viewport: { width: 1280, height: 720 } });
await page.addInitScript(s => { if (!sessionStorage.loaded) { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); sessionStorage.loaded = 1; } }, snap);
await page.goto('http://localhost:8101/'); await page.waitForTimeout(1500); await page.getByRole('button', { name: /Continue/ }).click();
```

Serve the repo first (`python3 -m http.server 8101` from the repo root). Do **not** add `?fast=1` — that is the
test speed-up (instant text, 20× animation). The `sessionStorage` guard stops the init script from re-writing
the keys on every reload, so your own saves survive a reload. The title ignores input for ~350 ms after it
appears, so wait a moment (or retry the click) before pressing Continue.
For a phone, use `{ ...devices['iPhone 13'] }` from the same import as the context options (and `tap()`).

## Reading state

`window.__t.state()` returns `{mode, scene, area, chapter, route, aff, party, dialogue?, choices?, road?, puzzle?, battle?, gameover, ended, menu}`:

- `mode` is one of `title`, `scene`, `road`, `battle`, `menu`, `puzzle`, `credits`.
- `road` is `{area, x, length, near, objects: [{i, type, x, scene, done, hidden}]}`.

`window.__t.G` is the whole save state (flags, inventory, characters).
`window.__t.battle()` returns the live battle summary.

## Playing by hand: real inputs

- **Keyboard**
  - ←/→ or A/D walk; Shift runs.
  - ↑, Enter, Space or E interact with what the bubble names.
  - Enter or Space advances dialogue; hold Ctrl to fast-forward; Tab toggles Auto.
  - In choices, ↑/↓ then Enter, or the number keys.
  - Esc opens the menu on the road and the pause panel in scenes; it closes any panel.
  - L opens the backlog; keys 1–7 ring the bell puzzle.
- **Mouse**
  - Click the ground to walk there; click an object to walk up and use it.
  - Click the prompt bubble, the dialogue box, or the buttons.
- **Touch**
  - The same taps; hold the ◀ ▶ pads to walk (double-tap and hold to run).
  - The big bronze button bottom-right does the prompt action; the bell button top-right opens the menu.
- **Battle**
  - Click or tap a command, then a target.
  - The top-right toggles are battle speed and Auto.
  - Esc goes back one menu.
