# Architecture (read with docs/design.md)

Static site. No build step, no dependencies. Plain ES modules loaded from `index.html`.
Canvas 2D for the world and battle stage; DOM overlay for all text and controls (crisp, touch-friendly).
Everything must work with keyboard, mouse and touch, on a phone in either orientation.

**Rules for every contributor (agents): only edit the files you own (listed below). Never run git
commands. Don't add dependencies. Keep the public interfaces below exactly. If you need something
from another module that isn't there, code defensively and note it in your final report.**

## Stage
`#game` fills the viewport. `view = {W, H, scale}`: logical size. Landscape: H=540, W=540*aspect
clamped to 720..1200. Portrait: W=540, H=540/aspect clamped to 720..1100. All drawing code takes
w,h — never assume 960x540. `#stage` canvas is backed at W*dpr x H*dpr. `#ui` is a DOM layer over it;
root font-size is set from the scale so `rem` units track the stage.

## Files and owners
```
index.html, css/style.css            spine
js/main.js                           spine  boot, scene manager, main loop
js/core/state.js                     spine  G (game state), newGame, save/load (localStorage), settings
js/core/rng.js                       spine  seeded RNG: rng(), rint(a,b), pick(arr), seed(n)
js/core/script.js                    spine  scene interpreter
js/core/input.js                     spine  keyboard/mouse/touch -> actions
js/ui/*.js                           spine  dialogue, choice, title, menus (party/carillon/items/save/settings/log), toast, shop
js/scene/road.js                     spine  side-on exploration
js/scene/puzzle.js                   spine  bell-phrase puzzle
js/data/areas.js                     spine  road layouts (content polish later)
js/battle/engine.js                  battle pure logic, no DOM, importable from node
js/battle/ai.js                      battle enemy AI + auto-battle policy
js/battle/view.js                    battle battle scene (canvas + DOM)
js/data/chars.js skills.js enemies.js encounters.js items.js carillon.js   battle
js/art/portraits.js figures.js backdrops.js fx.js   art
js/audio/audio.js (+ js/audio/*.js)  audio
js/data/script/*.js                  writers (one file per chapter / per route)
tests/*                              spine (playthrough), battle (engine unit tests)
```

## Game state (js/core/state.js)
```js
export const G = {
  chapter:0, area:'caldmere', x:120, flags:{}, aff:{hal:0,jas:0,ilyas:0,lucan:0}, route:null,
  party:['orrin','hal'],        // joined, in order; first 3 are the active line
  chars:{ orrin:{lv:1,xp:0,chimes:0,nodes:[], hp, mp, weapon:'id', charm:null, res:0}, ... },
  inv:{tonic:3}, coin:0, cleared:{}, opened:{}, seen:{}, log:[], playMs:0, seedN:1
};
export const settings = { textSpeed:1, battleSpeed:1, music:0.7, sfx:0.8, auto:false };
```
Helpers: `flag(k)`, `setFlag(k,v)`, `addAff(who,n)`, `bond(who)` → 0..3 (aff 0-2:0, 3-5:1, 6-8:2, 9+:3),
`joined(who)`, `save(slot)`, `load(slot)`, `autosave()`, `hasSave()`.

## Script DSL (js/data/script/*.js)
Each file: `export default { sceneId: [ ...commands ], ... }`. All files are merged into one table by
`js/data/script/index.js` (spine owns index.js; writers tell the integrator the file name).
Commands are plain objects:
```js
{bg:'caldmere_square'}                    // backdrop id for scene mode (see backdrops list)
{music:'road'} / {music:null}             // track id
{sfx:'bell'}
{card:['Chapter One','The Marrow Fens']}  // full-screen title card (auto-closes after ~2.6 s or on tap)
{card:['Tonight decides…','…'], hold:true}  // a card that waits for a deliberate tap (accepted after ~1.5 s, with a cue); skip stops here
{nar:'Narration text.'}
{say:'hal', e:'soft', t:'Line.'}          // speaker id, expression, text. e optional (default 'neutral')
{say:'npc', name:'Old Tam', look:'tam', t:'Line.'}  // one-off NPC: name + portrait look id (optional)
{choice:[ {t:'Option text', aff:{hal:1}, set:{k:true}, go:'label'}, ... ]}   // aff/set/go optional
{label:'x'} {goto:'x'}
{if:(G)=>G.aff.hal>=6, go:'label'}        // jump if true
{set:{flagName:true}} {aff:{jas:1}}
{join:'jas'} {leave:'lucan'}
{give:{tonic:2}} {coin:50}
{battle:'enc_id', lose:'label'}           // lose optional; default = retry/game over flow
{fade:'out'} {fade:'in'} {wait:600} {shake:300}
{call:'otherScene'}                       // run then return
{learn:['orrin','peal_ember']}            // teach a skill
{route:'hal'}                             // set G.route
{puzzle:'bell2', win:'label'}             // bell-phrase puzzle
{credits:true}                            // roll credits, return to title
{checkpoint:'cp_bell2'}                   // sets the flag and autosaves at once (the save still resumes on the road at the
                                          //   trigger); pair it with a guard at the scene top:
                                          //   {if:(G)=>!!G.flags.cp_bell2, go:'cp_bell2'} … {battle} {label:'cp_bell2'} {bg} {music} {checkpoint}
                                          //   so a reload replays only the post-boss lines (used in every bell/boss scene)
{battle:'boss_x', flee:true}              // scripted battles offer no Flee unless flee:true
{cg:'kiss_jas'} / {cg:null}               // full-stage illustration (drawCG from js/art/cg.js, CG_IDS) with a 600 ms
                                          //   crossfade over the staged scene; {cg:null} or any {bg} returns to it; unknown ids ignored
{pose:{orrin:'sit', jas:'sit'}}           // persistent figure poses for cast members (keys: speaker ids, npc look or 'npc:<name>');
                                          //   value null resets to idle; all poses reset on a bg change
{close:true} / {close:false}              // Orrin and the principal other figure stand/sit shoulder to shoulder (and back)
{costume:{hal:'plain'}} / {costume:{hal:null}}  // a costume variant for a figure (art id '<look>_<costume>', e.g. hal_plain,
                                          //   lucan_shirt, edric_plain, ossian_dirty; via art's figureFor); falls back to the plain look if art lacks it; lasts
                                          //   across {bg} cuts until set to null or the top-level scene ends
```
Expressions (all portraits must support): `neutral, smile, soft, grin, sad, angry, surprised, wry, hurt, shy, determined, closed` (closed = eyes closed).
Speaker ids: `orrin, hal, jas, ilyas, lucan, ossian, tam, edric` + generic looks `monk, bargeman, elder, guard, scholar, innkeep, child`→ no: adults only, so `youth` is not used.
Route locks: in a choice where every option carries a `route` tag, options hidden by `if` for men in the party are
shown greyed out and unselectable ("you haven't grown close enough") so the player sees who they could not pick.
Staging cuts: every `{bg}` (even the same id again) clears the stage — except `{bg:'x', keep:true}`, which swaps the backdrop and keeps figures, poses and costumes; party members who speak before the next `{bg}`
stand on stage from the start. `{pose:{who:'idle'}}` also brings a silent figure on stage (e.g. `edric`); poses: idle, sit, kneel, down.
Enemy looks (e.g. `firstringer`) given to an `npc` speaker are drawn as the enemy, scaled to the stage.
Staging defaults: Orrin stands left, the current speaker and up to two recent others right; camp two-handers
(called `campN_<man>`, `night_*`, `eve_*`) default to both men sitting close by the fire.
Text markup: `*emphasis*` renders italic. `{pause}` is not supported — keep lines short instead (≤ 220 chars per box).
The interpreter must support **skip** (hold to fast-forward; a Skip Scene button jumps to the next
choice/battle while still applying set/aff/join/give/learn/route) and a backlog.

## Areas (js/data/areas.js)
```js
export const AREAS = { fens_road: { name:'The Marrow Fens', backdrop:'fens', music:'road_fens', length:4200,
  hush:false, objects:[
   {x:300, type:'npc', look:'bargeman', name:'Bargeman', scene:'fens_bargeman'},
   {x:900, type:'foe', enc:'fens_1', look:'reedwight'},           // visible encounter; cleared once (G.cleared)
   {x:1500,type:'echo', enc:'fens_echo', look:'wisp'},            // optional, respawns
   {x:1800,type:'chest', id:'fens_c1', give:{tonic:1}},
   {x:2400,type:'trigger', scene:'fens_mid', once:true},          // auto-runs when crossed
   {x:3000,type:'camp', scene:'camp1'},                           // rest: heal + camp scene picker
   {x:3600,type:'save'}, {x:3300,type:'shop', shop:'fens'},
   {x:4100,type:'exit', to:'fens_shrine', atX:100, need:'flag', label:'Shrine'} ] } };
```
Walk with ←/→ or A/D, hold on-screen arrows, or tap/click a spot to walk there; ↑/Enter/Space/tap on
the prompt to interact. Party members follow in a line. `Esc`/menu button opens the menu.

## Art interfaces (js/art)
```js
// portraits.js
drawPortrait(ctx, who, expr, x, y, size, opts={flip:false, t:0})  // bust in a size x size box at x,y (top-left)
PORTRAIT_IDS  // array of supported `who`/look ids
// figures.js — full-body figures for the road and battle. (x,y) = feet position. scale 1 ≈ 150px tall hero.
drawFigure(ctx, who, x, y, scale, {pose:'idle'|'walk'|'attack'|'cast'|'hurt'|'down'|'guard'|'victory', t:seconds, facing:1|-1})
drawEnemy(ctx, look, x, y, scale, {pose:'idle'|'attack'|'hurt'|'down', t, facing})
enemySize(look) -> {w,h}   // logical px at scale 1, for layout/targets
drawProp(ctx, kind, x, y, scale, t)  // 'chest','chest_open','campfire','savebell','signpost','door','shop','wisp'
// backdrops.js
drawBackdrop(ctx, id, camX, w, h, t)   // parallax layered landscape; ground line at y = h*0.78 for road scenes
GROUND_Y(h) -> number
BACKDROP_IDS
// fx.js
spawnFx(kind, x, y, opts) ; updateFx(dt) ; drawFx(ctx)   // 'slash','hit','flame','frost','storm','tone','heal','peal','hush','sparkle', 'number'(opts.text,color)
```
Style: flat layered vector illustration, dusk palettes, soft gradients, strong silhouettes; warm
lamplight against cold blues. Characters are stylised, attractive adult men, each instantly readable
by silhouette and colour: Orrin (copper/teal, leather apron-coat, bell-hammer at belt), Hal (grey-blue
plate and cloak, big, short beard, war-hammer), Jas (red sash, dark curls, earring, knives), Ilyas
(indigo robe, spectacles, long tied-back hair, book), Lucan (white-and-gold choir coat, fair hair, bow).

## Audio interface (js/audio/audio.js)
```js
export const audio = { init() /*call on first user gesture*/, music(id|null, {fade=1}={}), sfx(id), setVolumes({music,sfx}),
  bellNote(i) /* play note i (0..6) of the seven-bell scale, for the puzzle */ , hush(amount 0..1) /* muffle music */ };
```
Tracks: `title, caldmere, road_fens, lanthorn, stair, hushed, mouth, camp, love, battle, boss, final, shrine, victory, sorrow, ending`.
Sfx: `bell, bigbell, step, confirm, cancel, cursor, hit, slash, crit, miss, flame, frost, storm, tone, heal, buff, debuff, down, levelup, chest, save, swap, resonance, peal, hush, door, coin, page`.
All synthesised with WebAudio (FM bells are the signature sound). A seven-note bell leitmotif recurs.

## Battle interface
```js
// engine.js (pure). createBattle({party:[unitSpec], reserve:[unitSpec], enemies:[unitSpec], seed, boss})
//   -> battle object with: units, queue(n, hypotheticalAction?) -> [{unitId, ...}], current(), legalActions(unit),
//      act(action) -> [events], isOver() -> null|'win'|'lose'|'fled'. Events drive the view's animation.
// view.js
export async function runBattle(encId, ctxObj) -> 'win'|'lose'|'fled'   // owns the screen until done; awards xp/coin/items; shows results
// ai.js
chooseEnemyAction(battle, unit), chooseAutoAction(battle, unit)
```
Mechanics summary: CTB (each unit has a counter; lowest acts; actions add delay by rank / speed).
Tags: `armored` (physical ×0.35 unless skill `pierce` — Hal's hammer), `swift` (60% evade unless `sure` — Jas),
`warded` (physical ×0.4; magic ×1.3), `airborne` (melee ×0.5 & 40% miss; ranged/magic fine — Lucan's bow ×1.5),
`hollow` (everything ×0.6 except `tone` ×1.6 — Orrin). Elements: flame, frost, storm, tone; weak ×1.5, resist ×0.5.
Statuses: hushed (no skills), slow, haste, rust (damage over time), ward (damage ×0.6), stagger (next turn delayed),
regen, taunt. Resonance 0..100 per hero, own fill rule; at 100 unlocks his Resonance move; route partner
unlocks a Duet with Orrin (both gauges ≥ 50... consumes both).

## Test hooks
`window.__t` (always present; cheap): `{ G, settings, state() -> {mode:'title'|'scene'|'road'|'battle'|'menu'|'puzzle'|'credits', ...},
advance(), choices() -> [{i,t,aff,route,go}], choose(i), walkTo(x), interact(), battle() -> summary, setSpeed(n), setAuto(bool), ended }`.
`?fast=1` in the URL makes text instant and animations ~20x faster (used by the playthrough test).
`tests/playthrough.mjs <route>` plays title → credits for route ∈ hal|jas|ilyas|lucan|none using real
UI paths (auto-battle is a real player feature). `npm test` runs engine unit tests + all five routes.

## Addenda (authoritative)
- Extra script commands: `{area:'fens_road', x:100}` ends the scene and puts the player on that road.
  Choice options may have `if:(G)=>bool` (hidden when false) and `route:'hal'` (tag for tests/UI heart icon).
- New game runs scene `prologue_open`. Camps: `{type:'camp', scene:'camp1'}` — resting always heals; the
  scene runs once (flag `<scene>_done` set by the spine). Camp scenes themselves offer "who do you sit with".
- Data interfaces (battle-owned, used by spine menus):
  `CHARS[id] = {name, role, base:{hp,mp,str,mag,def,res,spd}, growth, skills:[...], weapon, resName}`;
  `initChar(id, lv) -> G.chars entry`; `computeStats(id, G) -> {mhp,mmp,str,mag,def,res,spd, skills:[ids]}`;
  `grantXp(G, xp) -> [{id, lv}]`; `CARILLON[id] = {strands:[{name, desc, nodes:[{id,name,desc,cost,stat?,skill?}]}]}`;
  `buyNode(G, charId, nodeId) -> bool` (nodes in a strand bought in order; cost in chimes);
  `SKILLS[id] = {name, desc, mp, ...}`; `ITEMS[id] = {name, desc, type:'consumable'|'weapon'|'charm'|'key', price, for?, stats?}`;
  `useItem(G, itemId, charId) -> bool` (field use); `equip(G, charId, itemId)`; `SHOPS[id] = [itemIds]`.
- Encounter ids: tut_1; fens_1 fens_2 fens_3 fens_echo boss_fenwarden; lan_1 lan_2 lan_3 lan_echo boss_index;
  stair_1 stair_2 stair_3 stair_echo boss_choirkite; hush_1 hush_2 hush_3 hush_echo boss_nameless;
  mouth_1 mouth_2 mouth_3 mouth_echo boss_ossian boss_firstringer.
- Enemy looks (art draws these; battle data references them): reedwight, boglamp(swift wisp), mirecrab(armored),
  fenwarden(boss: rusted bell-knight, armored), inkmoth(airborne), pageghast(warded), lampwraith(swift),
  index(boss: a tower of card-drawers and books, warded), snowkite(airborne), cairnback(armored), choirshade(warded),
  choirkite(boss: vast kite-like bird of banners, airborne), hollow(grey faceless man), hollowhound(swift hollow),
  stillbell(armored hollow, a walking cracked bell), nameless(boss: Edric as a tall Hollow in rotted Toll vestments),
  verger(Order soldier, armored), cantor(Order chanter, warded), censer(flying brass censer, airborne),
  ossian(boss: old Precentor in white), firstringer(boss: huge, a robed shape of grey silence with a bell for a head), wisp(echo).
- Local dev: `python3 -m http.server <port>` from repo root. Playwright: `import { chromium } from '/opt/node-tools/node_modules/playwright/index.mjs'`
  (or createRequire → require('playwright')); `chromium.launch()` needs no options. Never `playwright install`.
