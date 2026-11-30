// Battle balance simulator: plays the whole encounter sequence in order with the auto-battle policy,
// level-ups, joins, Peal learning and a simple auto chime spender, across many seeds.
// Usage: node tests/battle-sim.mjs [seeds=50] [--verbose]
// Assumptions (mirror the intended road): every visible foe fought once, no echoes, no shop purchases,
// a full rest at each chapter's camp (before its third fight), bosses start whole (engine rule),
// inventory = start tonics + the chests in js/data/areas.js (tonics only).
import { battleFromGame, makeRng, settleBattle } from '../js/battle/engine.js';
import { chooseEnemyAction, chooseAutoAction, chooseManualAction, chooseNaiveAction, chooseCasualAction } from '../js/battle/ai.js';
import { initChar, joinLevel, grantXp, grantChimes, computeStats, learnSkill, fullHeal } from '../js/data/chars.js';
import { autoSpend } from '../js/data/carillon.js';
import { ENCOUNTERS, BATTLE_ORDER } from '../js/data/encounters.js';

const SEEDS = +(process.argv.find(a => /^\d+$/.test(a)) || 50);
const VERBOSE = process.argv.includes('--verbose');
const NOSPEND = process.argv.includes('--nospend');
const arg = k => (process.argv.find(a => a.startsWith(`--${k}=`)) || '').split('=')[1];
const POLICIES = { auto: chooseAutoAction, manual: chooseManualAction, casual: chooseCasualAction, naive: chooseNaiveAction };
// --policy=auto|manual|naive (--manual is shorthand), --difficulty=gentle|standard|stern, --table for the full matrix
let POLICY = POLICIES[arg('policy') || (process.argv.includes('--manual') ? 'manual' : 'auto')];
let DIFF = arg('difficulty') || 'standard'; // models a player who never opens the Carillon
const JOINS = { 1: 'jas', 2: 'ilyas', 3: 'lucan' };
const PEALS = { boss_fenwarden: 'peal_ember', boss_index: 'peal_rime', boss_choirkite: 'peal_gale', boss_nameless: 'peal_true', boss_ossian: 'peal_open' };
const CHESTS = { 1: { tonic: 3 }, 2: { tonic: 3 }, 3: { tonic: 2 }, 4: { tonic: 2 }, 5: { tonic: 3 } };
const ROUTES = ['hal', 'jas', 'ilyas', 'lucan', 'none'];

export function simFight(G, encId, seed, policy = chooseAutoAction, extra = {}) {
  const b = battleFromGame(encId, G, makeRng(seed), extra); if (process.env.NOCAP) b.noCap = true;
  let minRatio = 1, downed = false, heroActs = 0, n = 0;
  while (!b.isOver() && n++ < 1500) {
    const u = b.current();
    const a = u.side === 'foe' ? chooseEnemyAction(b, u) : policy(b, u);
    if (u.side === 'hero' && a.type !== 'swap') heroActs++;
    const ev = b.act(a);
    if (ev.some(e => e.t === 'down' && b.unit(e.uid).side === 'hero')) downed = true;
    const hs = b.activeHeroes(); const r = hs.reduce((s, h) => s + h.hp, 0) / hs.reduce((s, h) => s + h.mhp, 0);
    minRatio = Math.min(minRatio, r);
  }
  const result = b.isOver() || 'lose';
  const finale = b.usedFinale;
  return { b, result, minRatio, downed, heroActs, rounds: heroActs / Math.min(3, b.heroes().length), finale };
}

export function runCampaign(seed, { route = null, log = null, onBefore = null } = {}) {
  const G = { party: ['orrin', 'hal'], chars: { orrin: initChar('orrin', 1), hal: initChar('hal', 2) }, inv: { tonic: 5 }, coin: 0, route: null, seen: {} };
  const rows = [];
  let chapter = 0;
  for (const encId of BATTLE_ORDER) {
    const enc = ENCOUNTERS[encId];
    if (enc.chapter !== chapter) {
      chapter = enc.chapter;
      if (JOINS[chapter]) { const id = JOINS[chapter]; G.chars[id] = initChar(id, joinLevel(G)); G.party.push(id); }
      if (chapter === 4) G.route = route;
      for (const [k, n] of Object.entries(CHESTS[chapter] || {})) G.inv[k] = (G.inv[k] || 0) + n;
    }
    // camps sit before the third regular fight of each chapter; bosses start whole (engine rule)
    if (/_3$/.test(encId)) fullHeal(G);
    if (!NOSPEND) autoSpend(G);
    if (onBefore) onBefore(encId, G);
    let tries = 0, f;
    const snap = JSON.stringify(G);
    for (;;) {
      f = simFight(G, encId, (seed * 1009 + tries * 7919 + encId.length * 31) >>> 0, POLICY, { difficulty: DIFF });
      tries++;
      if (f.result === 'win' || tries >= 5) break;
      Object.assign(G, JSON.parse(snap));
    }
    const out = settleBattle(G, f.b, f.result, { grantXp, grantChimes, computeStats });
    if (PEALS[encId] && f.result === 'win') learnSkill(G, 'orrin', PEALS[encId]);
    const lv = G.party.map(id => G.chars[id].lv);
    rows.push({ encId, boss: !!enc.boss, firstWin: tries === 1 && f.result === 'win', tries, rounds: f.rounds, acts: f.heroActs, minRatio: f.minRatio, downed: f.downed, lv: lv.join('/'), coin: G.coin, finale: f.finale });
    if (log) log(`${encId.padEnd(18)} ${f.result} tries=${tries} rounds=${f.rounds.toFixed(1)} minHP=${(f.minRatio * 100).toFixed(0)}% down=${f.downed} lv=${lv.join('/')} xp+${out.xp} coin=${G.coin}`);
  }
  return { rows, G };
}

if (import.meta.url === `file://${process.argv[1]}` && process.argv.includes('--table')) {
  const bosses = BATTLE_ORDER.filter(id => ENCOUNTERS[id].boss);
  console.log(`First-try boss win % / avg hero turns (${SEEDS} seeds, bells auto-bought${NOSPEND ? ' — NO bells' : ''})`);
  console.log('policy  difficulty  ' + bosses.map(b => b.replace('boss_', '').slice(0, 9).padStart(10)).join(''));
  for (const pol of (arg('policy') ? [arg('policy')] : ['naive', 'casual', 'manual', 'auto'])) for (const d of (arg('difficulty') ? [arg('difficulty')] : ['gentle', 'standard', 'stern'])) {
    POLICY = POLICIES[pol]; DIFF = d; const w = {};
    const t = {};
    for (let sd = 1; sd <= SEEDS; sd++) for (const r of runCampaign(sd, { route: ROUTES[sd % ROUTES.length] }).rows) if (r.boss) { w[r.encId] = (w[r.encId] || 0) + (r.firstWin ? 1 : 0); t[r.encId] = (t[r.encId] || 0) + r.acts; }
    console.log(`${pol.padEnd(8)}${d.padEnd(12)}` + bosses.map(b => `${Math.round(100 * w[b] / SEEDS)}%/${Math.round(t[b] / SEEDS)}t`.padStart(10)).join(''));
  }
} else if (import.meta.url === `file://${process.argv[1]}`) {
  const agg = {};
  for (let s = 1; s <= SEEDS; s++) {
    const route = ROUTES[s % ROUTES.length];
    const { rows } = runCampaign(s, { route, log: VERBOSE && s === 1 ? console.log : null });
    for (const r of rows) {
      const a = agg[r.encId] = agg[r.encId] || { n: 0, wins: 0, acts: 0, rounds: 0, minHP: 0, dipped: 0, downed: 0, lv: {}, coin: 0, finale: 0 };
      a.n++; if (r.firstWin) a.wins++; a.rounds += r.rounds; a.acts += r.acts; a.minHP += r.minRatio; if (r.minRatio < 0.4) a.dipped++; if (r.downed) a.downed++;
      a.lv[r.lv] = (a.lv[r.lv] || 0) + 1; a.coin += r.coin; if (r.finale) a.finale++;
    }
  }
  console.log(`\nSeeds: ${SEEDS}  (win% = first-try auto win rate)`);
  console.log('encounter          win%  heroActs rounds  avgMinHP  dip<40%  downed  levels(after, mode)   coin');
  for (const id of BATTLE_ORDER) {
    const a = agg[id]; const lvMode = Object.entries(a.lv).sort((x, y) => y[1] - x[1])[0][0];
    console.log(`${id.padEnd(18)} ${(100 * a.wins / a.n).toFixed(0).padStart(4)}  ${(a.acts / a.n).toFixed(1).padStart(7)}  ${(a.rounds / a.n).toFixed(1).padStart(6)}  ${(100 * a.minHP / a.n).toFixed(0).padStart(7)}%  ${(100 * a.dipped / a.n).toFixed(0).padStart(6)}%  ${(100 * a.downed / a.n).toFixed(0).padStart(5)}%  ${lvMode.padEnd(20)} ${Math.round(a.coin / a.n)}`);
  }
}
