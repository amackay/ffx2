#!/usr/bin/env node
// Lint for the Seven Bells North script DSL (js/data/script/*.js). Exits 1 on any issue.
// Usage: node tests/lint-script.mjs [--verbose]
// Checks: command/option keys; labels; if-expressions (callable on a mock G); speakers, expressions
// and portrait looks; bg / music / sfx ids; give / battle / learn / puzzle / area / call targets;
// box length; em-dashes; fade balance; music left on a road by npc/trigger scenes; route scenes;
// and an affection reachability simulation up to the camp4 route lock.
import { readdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SCRIPT_DIR = join(ROOT, 'js/data/script');
const VERBOSE = process.argv.includes('--verbose');
const imp = async (rel) => import(pathToFileURL(join(ROOT, rel)).href);
const tryImp = async (rel, pick, fallback) => { try { return pick(await imp(rel)); } catch (e) { console.log(`(note) could not import ${rel}: ${e.message}; using fallback`); return fallback; } };


// ---- npc rewards must be once-only: a give/coin in a road npc/heart/trace scene needs an earlier
//      {if} on a flag that the same scene sets (so talking twice never gives twice) ----
async function checkNpcGives(S, bad) {
  let AREAS = {}; try { ({ AREAS } = await import(pathToFileURL(join(ROOT, 'js/data/areas.js')).href)); } catch (e) { return; }
  const ids = new Set(); for (const a of Object.values(AREAS)) for (const o of a.objects) if (['npc', 'heart', 'trace'].includes(o.type) && o.scene) ids.add(o.scene);
  for (const id of ids) {
    const cmds = S[id]; if (!Array.isArray(cmds)) continue;
    const sets = new Set(); for (const c of cmds) { for (const k of Object.keys(c.set || {})) sets.add(k); for (const o of (c.choice || [])) for (const k of Object.keys(o.set || {})) sets.add(k); }
    cmds.forEach((c, i) => {
      if (!(c.give || c.coin)) return;
      const ok = cmds.slice(0, i).some(p => typeof p.if === 'function' && [...sets].some(f => p.if.toString().includes(f)));
      if (!ok) bad(`${id}[${i}]`, 'npc scene gives an item/coin without a once-only flag guard');
    });
  }
}
// ---- vocabularies ---------------------------------------------------------------------------
const CMD = new Set(['bg', 'music', 'sfx', 'card', 'hold', 'nar', 'say', 'e', 't', 'name', 'look', 'choice', 'label', 'goto', 'if', 'go',
  'set', 'aff', 'join', 'leave', 'give', 'coin', 'battle', 'lose', 'boss', 'fade', 'ms', 'wait', 'shake', 'call', 'learn', 'route',
  'puzzle', 'win', 'credits', 'area', 'x', 'cg', 'pose', 'close', 'costume', 'flee', 'checkpoint', 'partner', 'exit', 'keep']);
const OPT = new Set(['t', 'aff', 'set', 'go', 'if', 'route', 'give']);
const EXPR = new Set(['neutral', 'smile', 'soft', 'grin', 'sad', 'angry', 'surprised', 'wry', 'hurt', 'shy', 'determined', 'closed']);
const SPEAKERS = new Set(['orrin', 'hal', 'jas', 'ilyas', 'lucan', 'ossian', 'tam', 'edric', 'npc']);
const MEN = ['hal', 'jas', 'ilyas', 'lucan'];
const ROUTES = [...MEN, 'none'];
const ROUTE_SCENES = ['night', 'banter', 'eve', 'anchor', 'epi'];
const PUZZLES = new Set(['bell2', 'bell3', 'bell4', 'bell5', 'bell6']);
const FALLBACK_TRACKS = 'title caldmere road_fens lanthorn stair hushed mouth camp love battle boss final final2 shrine theme_hal theme_jas theme_ilyas theme_lucan victory sorrow ending'.split(' ');
const FALLBACK_SFX = 'bell bigbell step confirm cancel cursor hit slash crit miss flame frost storm tone heal buff debuff down levelup chest save swap resonance peal hush door coin page'.split(' ');

const LOOKS = new Set(await tryImp('js/art/portraits.js', m => m.PORTRAIT_IDS,
  ['orrin', 'hal', 'jas', 'ilyas', 'lucan', 'ossian', 'tam', 'edric', 'monk', 'bargeman', 'elder', 'guard', 'scholar', 'innkeep']));
const BG = new Set(await tryImp('js/art/backdrops.js', m => m.BACKDROP_IDS,
  ['title', 'caldmere', 'caldmere_square', 'foundry', 'fens', 'fens_shrine', 'lanthorn', 'archive', 'stair', 'highchoir', 'hushed',
    'hushed_shrine', 'mouth', 'lastbell', 'camp', 'night_sky', 'epilogue_dawn']));
const CGS = new Set(await tryImp('js/art/cg.js', m => m.CG_IDS,
  ['chair', 'kiss_hal', 'kiss_jas', 'kiss_ilyas', 'kiss_lucan', 'eve_hal', 'eve_jas', 'eve_ilyas', 'eve_lucan', 'vigil', 'bell_open', 'epi_hal', 'epi_jas', 'epi_ilyas', 'epi_lucan', 'epi_none']));
const POSES = new Set(['idle', 'sit', 'kneel', 'down']);
const COSTUMES = new Set(['plain', 'shirt', 'dirty', 'ledger']);
// backdrops art is still painting: the stage falls back (eve_* → night_sky, lanthorn_dawn → lanthorn)
const PENDING_BG = ['eve_grass_laid', 'eve_hollow', 'eve_rocks', 'eve_grass', 'eve_ledge', 'lanthorn_dawn'];
const MUSIC = new Set(await tryImp('js/audio/score.js', m => Object.keys(m.TRACKS), FALLBACK_TRACKS));
const SFX = new Set(await tryImp('js/audio/sfx.js', m => Object.keys(m.SFX), FALLBACK_SFX));
const ITEMS = await tryImp('js/data/items.js', m => m.ITEMS, null);
const ENCS = await tryImp('js/data/encounters.js', m => m.ENCOUNTERS, null);
const SKILLS = await tryImp('js/data/skills.js', m => m.SKILLS, null);
const AREAS = await tryImp('js/data/areas.js', m => m.AREAS, null);

// ---- load script files ----------------------------------------------------------------------
const files = readdirSync(SCRIPT_DIR).filter(f => f.endsWith('.js') && f !== 'index.js').sort();
const ALL = {}; const fileOf = {};
let issues = 0, boxes = 0, words = 0;
const bad = (where, msg) => { issues++; console.log(`  ✗ ${where}: ${msg}`); };
for (const f of files) {
  let mod;
  try { mod = (await import(pathToFileURL(join(SCRIPT_DIR, f)).href)).default; }
  catch (e) { bad(f, `failed to import: ${e.message}`); continue; }
  if (!mod || typeof mod !== 'object') { bad(f, 'no default export object'); continue; }
  for (const [sid, cmds] of Object.entries(mod)) {
    if (ALL[sid]) bad(`${f} ${sid}`, `scene id also defined in ${fileOf[sid]}`);
    if (!Array.isArray(cmds)) { bad(`${f} ${sid}`, 'scene is not an array'); continue; }
    ALL[sid] = cmds; fileOf[sid] = f;
  }
}

// mock state for evaluating if-expressions
const mockG = () => ({ chapter: 0, area: 'caldmere', x: 0, flags: {}, aff: { hal: 0, jas: 0, ilyas: 0, lucan: 0 }, route: null,
  party: ['orrin', 'hal'], chars: {}, inv: {}, coin: 0, cleared: {}, opened: {}, seen: {}, log: [] });
const fnOk = (fn) => { try { fn(mockG()); return true; } catch (e) { return false; } };

// ---- per-command checks -----------------------------------------------------------------------
const calls = [];
for (const [sid, cmds] of Object.entries(ALL)) {
  const W = (i) => `${fileOf[sid]} ${sid}[${i}]`;
  const labels = new Set();
  cmds.forEach((c, i) => { if (c && c.label) { if (labels.has(c.label)) bad(W(i), `duplicate label ${c.label}`); labels.add(c.label); } });
  const hasLabel = (l) => labels.has(l);
  cmds.forEach((c, i) => {
    if (!c || typeof c !== 'object') { bad(W(i), 'not an object'); return; }
    for (const k of Object.keys(c)) if (!CMD.has(k)) bad(W(i), `unknown key "${k}"`);
    for (const tk of ['t', 'nar']) if (c[tk] !== undefined) {
      if (typeof c[tk] !== 'string' || !c[tk].trim()) { bad(W(i), `empty ${tk}`); continue; }
      boxes++; words += c[tk].split(/\s+/).length;
      if (c[tk].length > 220) bad(W(i), `box is ${c[tk].length} chars (max 220)`);
      if (c[tk].includes('—')) bad(W(i), 'em-dash in text');
    }
    if (c.say !== undefined) {
      if (!SPEAKERS.has(c.say)) bad(W(i), `unknown speaker "${c.say}"`);
      if (c.say === 'npc' && !c.name) bad(W(i), 'npc line without name');
      if (!c.t) bad(W(i), 'say without t');
    }
    if (c.look !== undefined && !LOOKS.has(c.look)) bad(W(i), `look "${c.look}" not in PORTRAIT_IDS`);
    if (c.e !== undefined && !EXPR.has(c.e)) bad(W(i), `unknown expression "${c.e}"`);
    if (c.bg !== undefined && c.bg !== null && !BG.has(c.bg) && !PENDING_BG.includes(c.bg)) bad(W(i), `bg "${c.bg}" not in BACKDROP_IDS`);
    if (c.music !== undefined && c.music !== null && !MUSIC.has(c.music)) bad(W(i), `unknown music "${c.music}"`);
    if (c.sfx !== undefined && !SFX.has(c.sfx)) bad(W(i), `unknown sfx "${c.sfx}"`);
    if (c.fade !== undefined && !['in', 'out'].includes(c.fade)) bad(W(i), `fade must be in|out`);
    if (c.cg !== undefined && c.cg !== null && !CGS.has(c.cg)) bad(W(i), `cg "${c.cg}" not in CG_IDS`);
    if (c.pose !== undefined) {
      if (!c.pose || typeof c.pose !== 'object') bad(W(i), 'pose must be an object');
      else for (const [who, p] of Object.entries(c.pose)) { if (p !== null && !POSES.has(p)) bad(W(i), `pose ${who}: "${p}"`); if (!LOOKS.has(who)) bad(W(i), `pose for unknown figure "${who}"`); }
    }
    if (c.close !== undefined && typeof c.close !== 'boolean') bad(W(i), 'close must be true|false');
    if (c.costume !== undefined) {
      if (!c.costume || typeof c.costume !== 'object') bad(W(i), 'costume must be an object');
      else for (const [who, v] of Object.entries(c.costume)) { if (v !== null && !COSTUMES.has(v)) bad(W(i), `costume ${who}: "${v}"`); if (!LOOKS.has(who) && who !== 'edric_whole') bad(W(i), `costume for unknown figure "${who}"`); }
    }
    if (c.card !== undefined && !(Array.isArray(c.card) || typeof c.card === 'string')) bad(W(i), 'card must be array or string');
    for (const k of ['goto', 'win', 'lose']) if (c[k] !== undefined && !hasLabel(c[k])) bad(W(i), `${k} to missing label "${c[k]}"`);
    if (c.go !== undefined && !c.choice && !hasLabel(c.go)) bad(W(i), `go to missing label "${c.go}"`);
    if (c.if !== undefined && !c.choice) { if (typeof c.if !== 'function') bad(W(i), 'if is not a function'); else if (!fnOk(c.if)) bad(W(i), 'if throws on a fresh G'); if (!c.go) bad(W(i), 'if without go'); }
    if (c.aff) for (const [k, n] of Object.entries(c.aff)) { if (!MEN.includes(k)) bad(W(i), `aff for "${k}"`); if (typeof n !== 'number') bad(W(i), 'aff not a number'); }
    if (c.route !== undefined && !ROUTES.includes(c.route)) bad(W(i), `route "${c.route}"`);
    if (c.join !== undefined && !MEN.includes(c.join)) bad(W(i), `join "${c.join}"`);
    if (c.give) for (const k of Object.keys(c.give)) if (ITEMS && !ITEMS[k]) bad(W(i), `give: item "${k}" not in ITEMS`);
    if (c.battle !== undefined && ENCS && !ENCS[c.battle]) bad(W(i), `battle "${c.battle}" not in ENCOUNTERS`);
    if (c.learn !== undefined) {
      if (!Array.isArray(c.learn) || c.learn.length !== 2) bad(W(i), 'learn must be [who, skill]');
      else if (SKILLS && !SKILLS[c.learn[1]]) bad(W(i), `learn: skill "${c.learn[1]}" not in SKILLS`);
    }
    if (c.puzzle !== undefined && !PUZZLES.has(c.puzzle)) bad(W(i), `puzzle "${c.puzzle}" not bell2..bell6`);
    if (c.area !== undefined && AREAS && !AREAS[c.area]) bad(W(i), `area "${c.area}" not in AREAS`);
    if (c.call !== undefined) calls.push([sid, i, c.call]);
    if (c.choice) {
      if (!Array.isArray(c.choice) || !c.choice.length) bad(W(i), 'empty choice');
      else c.choice.forEach((o, j) => {
        for (const k of Object.keys(o)) if (!OPT.has(k)) bad(W(i), `option ${j}: unknown key "${k}"`);
        if (!o.t) bad(W(i), `option ${j}: no text`); else if (o.t.length > 220) bad(W(i), `option ${j}: ${o.t.length} chars`);
        else if (o.t.includes('—')) bad(W(i), `option ${j}: em-dash`);
        if (o.go !== undefined && !hasLabel(o.go)) bad(W(i), `option ${j}: go to missing label "${o.go}"`);
        if (o.if !== undefined && (typeof o.if !== 'function' || !fnOk(o.if))) bad(W(i), `option ${j}: bad if`);
        if (o.aff) for (const k of Object.keys(o.aff)) if (!MEN.includes(k)) bad(W(i), `option ${j}: aff for "${k}"`);
        if (o.route !== undefined && !ROUTES.includes(o.route)) bad(W(i), `option ${j}: route "${o.route}"`);
        if (o.give) for (const k of Object.keys(o.give)) if (ITEMS && !ITEMS[k]) bad(W(i), `option ${j}: item "${k}" not in ITEMS`);
      });
      if (c.choice.every(o => o.if)) bad(W(i), 'every option is conditional: a choice could show nothing');
    }
  });
}
for (const [sid, i, target] of calls) if (!ALL[target]) bad(`${fileOf[sid]} ${sid}[${i}]`, `call to missing scene "${target}"`);

// ---- area references ------------------------------------------------------------------------
const reachable = new Set(['prologue_open']);
if (AREAS) for (const [aid, a] of Object.entries(AREAS)) for (const o of a.objects || []) if (o.scene) {
  reachable.add(o.scene);
  if (!ALL[o.scene]) bad(`areas.js ${aid}`, `scene "${o.scene}" is not written`);
}
let grew = true;
while (grew) { grew = false; for (const sid of [...reachable]) for (const c of ALL[sid] || []) if (c && c.call && !reachable.has(c.call)) { reachable.add(c.call); grew = true; } }
const orphans = Object.keys(ALL).filter(s => !reachable.has(s));
if (orphans.length) console.log(`  (note) scenes not placed in any area or call yet: ${orphans.join(', ')}`);

// ---- route scenes ---------------------------------------------------------------------------
for (const r of ROUTES) for (const p of ROUTE_SCENES) if (!ALL[`${p}_${r}`]) bad('routes', `missing scene ${p}_${r}`);

// ---- fade balance (linear scan; a called scene that ends faded leaves the caller faded) -----
const endsFaded = {};
const scanFade = (sid, seen = new Set()) => {
  if (sid in endsFaded) return endsFaded[sid];
  if (seen.has(sid) || !ALL[sid]) return false;
  seen.add(sid);
  let faded = false;
  ALL[sid].forEach((c, i) => {
    if (!c) return;
    if (c.fade === 'out') faded = true;
    else if (c.fade === 'in') faded = false;
    else if (c.call) { if (scanFade(c.call, seen)) faded = true; }
    else if (faded && (c.say !== undefined || c.nar !== undefined || c.choice)) bad(`${fileOf[sid]} ${sid}[${i}]`, 'visible text while faded out (needs {fade:\'in\'})');
    if (c.label && i > 0) { /* labels after a goto may be reached unfaded; keep the conservative linear state */ }
  });
  endsFaded[sid] = faded;
  return faded;
};
for (const sid of Object.keys(ALL)) scanFade(sid);

// ---- CG release: every {cg:id} needs a later {cg:null} or {bg} in the same scene; a scene that ends
// with a CG up is only allowed at top level (runScene clears it) or in an epi_* scene (held into credits). -------------
const calledScenes = new Set(calls.map(([, , t]) => t));
for (const [sid, cmds] of Object.entries(ALL)) {
  let up = null;
  cmds.forEach((c, i) => {
    if (!c) return;
    if (c.bg !== undefined || c.cg === null) up = null;
    else if (c.cg) up = i;
    if (c.call && up !== null && (ALL[c.call] || []).some(d => d && (d.bg !== undefined || d.cg !== undefined))) bad(`${fileOf[sid]} ${sid}[${i}]`, `call to a scene that changes bg/cg while cg (set at [${up}]) is up`);
  });
  if (up !== null && calledScenes.has(sid) && !/^epi_/.test(sid)) bad(`${fileOf[sid]} ${sid}[${up}]`, 'cg never released before the end of a called scene');
}

// ---- music left behind by road scenes (npc/trigger scenes return to the road without a reset) --
if (AREAS) for (const [aid, a] of Object.entries(AREAS)) for (const o of a.objects || []) {
  if (!['npc', 'trigger'].includes(o.type) || !ALL[o.scene]) continue;
  const cmds = ALL[o.scene];
  if (cmds.some(c => c && (c.area || c.credits))) continue;
  let last; for (const c of cmds) if (c && c.music !== undefined) last = c.music;
  if (last !== undefined && last !== (a.music ?? null)) bad(`${fileOf[o.scene]} ${o.scene}`, `ends with music ${last} on road ${aid} (area music ${a.music}); reset it`);
}

// ---- affection reachability up to the camp4 lock ----------------------------------------------
// Story order: each area's scenes in x order. Each scene is solved by exhaustive search of its
// choice tree (calls followed) for the path that maximises the target man's affection.
const order = [];
if (AREAS) {
  order.push('prologue_open');
  for (const a of Object.values(AREAS)) for (const o of [...(a.objects || [])].sort((p, q) => p.x - q.x)) if (o.scene && ALL[o.scene]) order.push(o.scene);
}
function runPaths(sid, G, depth = 0) {
  // returns array of resulting G clones (one per distinct path), capped
  const out = [];
  const cmds = ALL[sid]; if (!cmds || depth > 6) return [G];
  const labels = {}; cmds.forEach((c, i) => { if (c && c.label) labels[c.label] = i; });
  const step = (pc, g, budget) => {
    while (pc < cmds.length) {
      if (out.length > 400) return;
      const c = cmds[pc++]; if (!c) continue;
      if (c.set) Object.assign(g.flags, c.set);
      if (c.aff) for (const [k, n] of Object.entries(c.aff)) g.aff[k] += n;
      if (c.join && !g.party.includes(c.join)) g.party.push(c.join);
      if (c.route !== undefined && !c.choice) g.route = c.route;
      if (c.choice) {
        if (sid === 'camp4') { out.push(g); return; } // stop at the lock
        const opts = c.choice.filter(o => { try { return !o.if || o.if(g); } catch (e) { return false; } });
        if (!opts.length) continue;
        for (const o of opts) {
          const h = structuredClone({ ...g, seen: g.seen });
          if (o.aff) for (const [k, n] of Object.entries(o.aff)) h.aff[k] += n;
          if (o.set) Object.assign(h.flags, o.set);
          step(o.go ? labels[o.go] : pc, h, budget);
        }
        return;
      }
      if (c.goto) { pc = labels[c.goto]; continue; }
      if (c.if && !c.choice) { let ok = false; try { ok = c.if(g); } catch (e) { /* */ } if (ok) pc = labels[c.go]; continue; }
      if (c.call) {
        const subs = runPaths(c.call, g, depth + 1);
        if (subs.length === 1) { Object.assign(g, subs[0]); continue; }
        for (const s of subs) step(pc, s, budget);
        return;
      }
      if (c.area || c.credits) break;
    }
    out.push(g);
  };
  step(0, structuredClone(G), 0);
  return out.length ? out : [G];
}
const report = {};
if (order.length) {
  for (const man of MEN) {
    let G = mockG();
    for (const sid of order) {
      const paths = runPaths(sid, G);
      paths.sort((p, q) => (q.aff[man] - p.aff[man]) || (Object.keys(q.flags).length - Object.keys(p.flags).length));
      G = paths[0];
      if (sid === 'camp4') break;
    }
    report[man] = G.aff[man];
  }
  // mandatory-only floor: the same walk, never taking an option that raises anyone
  console.log(`  affection reachable by the camp4 lock (best play for each man): ${MEN.map(m => `${m} ${report[m]}`).join(', ')}`);
  for (const m of MEN) if (report[m] < 6) bad('affection', `${m} cannot reach 6 by camp4 (max ${report[m]})`);
  if (!order.includes('camp4')) bad('affection', 'camp4 is not placed in any area');
}

await checkNpcGives(ALL, bad);
console.log(`${issues ? '✗' : '✓'} ${issues} issue(s) in ${files.length} files, ${Object.keys(ALL).length} scenes; ${boxes} boxes, ~${words} words`);
if (VERBOSE) console.log(JSON.stringify(report));
process.exit(issues ? 1 : 0);
