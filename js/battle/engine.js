// Seven Bells North — battle engine. Pure logic: no DOM, importable from node.
// Turn-queue engine: every unit has a counter (ctr). The lowest counter acts; acting adds a delay that depends on the
// action's rank and the unit's speed. queue(n, hypotheticalAction) forecasts the order for the UI.
import { SKILLS } from '../data/skills.js';
import { ITEMS } from '../data/items.js';
import { ENEMIES } from '../data/enemies.js';
import { ENCOUNTERS } from '../data/encounters.js';
import { CHARS, computeStats } from '../data/chars.js';

export const ELEMS = ['flame', 'frost', 'storm', 'tone'];
const WAIT_CTR = 1e6;
// settings.difficulty: foe damage / HP multipliers; stern bosses also act a little faster.
export const DIFFICULTY = {
  gentle: { dmg: 0.75, hp: 0.85, bossDmg: 0.75, bossHp: 0.85, bossSpd: 1 },
  standard: { dmg: 1, hp: 1, bossDmg: 1.1, bossHp: 1.0, bossSpd: 1 },
  stern: { dmg: 1.25, hp: 1.2, bossDmg: 1.5, bossHp: 1.3, bossSpd: 1.1 },
};
const TICK_K = 360, TICK_C = 6;
const BUFFS = ['haste', 'ward', 'regen', 'taunt', 'cover', 'guard'];
const BAD = ['hushed', 'slow', 'rust', 'unnamed'];

export function makeRng(seed = 1) {
  let a = (seed >>> 0) || 1;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---------- unit specs ----------
export function heroSpec(id, G) {
  const s = computeStats(id, G), c = G.chars[id] || {}, C = CHARS[id];
  return { id, side: 'hero', name: C.name, look: id, lv: c.lv || 1, mhp: s.mhp, hp: c.hp == null ? s.mhp : Math.min(c.hp, s.mhp), mmp: s.mmp, mp: c.mp == null ? s.mmp : Math.min(c.mp, s.mmp),
    str: s.str, mag: s.mag, def: s.def, res: s.res, spd: s.spd, magPct: s.magPct, crit: s.crit, skills: s.skills, attack: s.attack, effects: s.effects,
    resonance: c.res || 0, resMove: C.resMove, tags: [], weak: [], resist: [] };
}
export function enemySpec(eid) {
  const e = ENEMIES[eid];
  return { id: eid, side: 'foe', name: e.name, look: e.look, lv: e.lv, mhp: e.hp, hp: e.hp, mmp: 0, mp: 0, str: e.str, mag: e.mag, def: e.def, res: e.res, spd: e.spd,
    magPct: 0, crit: 0, skills: e.moves.map(m => m[0]), moves: e.moves, attack: 'atk_foe', effects: [], tags: [...e.tags], weak: [...e.weak], resist: [...e.resist],
    boss: !!e.boss, ai: e.ai || null, deepHollow: !!e.deepHollow, xp: e.xp, coin: e.coin, drop: e.drop, steal: e.steal, desc: e.desc, final: !!e.final };
}

// Build a battle for an encounter from game state.
export function battleFromGame(encId, G, rng, extra = {}) {
  const enc = ENCOUNTERS[encId]; if (!enc) throw new Error('unknown encounter ' + encId);
  const ids = (G.party || []).filter(id => CHARS[id] && G.chars[id]);
  // An encounter may name a man who claims the fight (enc.lead): he starts on the line, taking the last slot.
  if (enc.lead && ids.includes(enc.lead) && ids.indexOf(enc.lead) > 2) { const i = ids.indexOf(enc.lead); [ids[2], ids[i]] = [ids[i], ids[2]]; }
  // From the route lock on, the route partner stands on the line in boss fights (beside any lead).
  if (enc.boss && G.route && G.route !== 'none' && ids.includes(G.route) && ids.indexOf(G.route) > 2) {
    const slot = [2, 1, 0].find(i => ids[i] !== 'orrin' && ids[i] !== enc.lead);
    if (slot != null) { const i = ids.indexOf(G.route); [ids[slot], ids[i]] = [ids[i], ids[slot]]; }
  }
  const party = ids.slice(0, 3).map(id => heroSpec(id, G)), reserve = ids.slice(3).map(id => heroSpec(id, G));
  if (enc.final) for (const h of [...party, ...reserve]) h.resonance = 40; // the Last Bell quiets every gauge to the same hum
  // Bell-shrine grace: every man enters a boss fight whole.
  if (enc.boss) for (const h of [...party, ...reserve]) { h.hp = h.mhp; h.mp = h.mmp; }
  // "The bells' favour" (offered after repeated defeats): +20% max HP, 15% less damage taken, for this fight only.
  if (extra.favour) for (const h of [...party, ...reserve]) { const f = h.hp / h.mhp; h.mhp = Math.round(h.mhp * 1.2); h.hp = Math.max(1, Math.round(h.mhp * f)); }
  return createBattle({ party, reserve, enemies: enc.enemies.map(enemySpec), rng, boss: !!enc.boss, enc: encId, route: G.route, inv: G.inv, favour: !!extra.favour, difficulty: extra.difficulty, noFlee: !!extra.noFlee });
}

// ---------- battle ----------
export function createBattle(opts) {
  const rng = opts.rng || makeRng(opts.seed ?? 1);
  const R = () => rng();
  let uidN = 0, tieN = 0;
  const units = [];
  const b = {
    noFlee: !!opts.noFlee,   // scripted story battles: no running
    units, rng, boss: !!opts.boss, enc: opts.enc || null, route: opts.route || null, turn: 0, over: null, finale: false,
    favour: !!opts.favour, diff: DIFFICULTY[opts.difficulty] || DIFFICULTY.standard, inv: { ...(opts.inv || {}) }, loot: {}, usedItems: {}, lastHeroActor: null, log: [], swapsDone: 0,
  };

  function mkUnit(spec, side, active, slot) {
    const u = { ...spec, uid: (side === 'hero' ? 'h' : 'e') + (uidN++), side, active, slot, st: {}, mem: {}, ctr: 0, tie: 0,
      resonance: spec.resonance || 0, skills: [...(spec.skills || [])] };
    units.push(u); return u;
  }
  (opts.party || []).forEach((s, i) => mkUnit(s, 'hero', true, i));
  (opts.reserve || []).forEach((s, i) => mkUnit(s, 'hero', false, 3 + i));
  (opts.enemies || []).forEach((s, i) => mkUnit(s, 'foe', true, i));
  for (const u of units) if (u.side === 'foe') { u.mhp = u.hp = Math.round(u.mhp * (u.boss ? b.diff.bossHp : b.diff.hp)); if (u.boss) u.spd = Math.round(u.spd * b.diff.bossSpd); }
  // Distinguish identical foes: "Grey Stray A", "Grey Stray B" (summons continue the lettering).
  function labelFoes() {
    const groups = {};
    for (const u of units) if (u.side === 'foe') (groups[u.baseName = u.baseName || u.name] = groups[u.baseName] || []).push(u);
    for (const list of Object.values(groups)) if (list.length > 1) list.forEach((u, i) => { u.name = `${u.baseName} ${String.fromCharCode(65 + i)}`; });
  }
  labelFoes();

  // ---- helpers ----
  const alive = u => u.hp > 0;
  const inPlay = u => u.active && alive(u);
  b.heroes = () => units.filter(u => u.side === 'hero');
  b.foes = () => units.filter(u => u.side === 'foe');
  b.activeHeroes = () => units.filter(u => u.side === 'hero' && u.active);
  b.reserves = () => units.filter(u => u.side === 'hero' && !u.active);
  b.livingFoes = () => units.filter(u => u.side === 'foe' && alive(u));
  b.unit = uid => units.find(u => u.uid === uid);
  b.byId = id => units.find(u => u.id === id);
  const opp = u => units.filter(x => x.side !== u.side && inPlay(x));
  const mates = u => units.filter(x => x.side === u.side && inPlay(x));
  const has = (u, s) => (u.st[s] || 0) > 0;
  b.has = has;
  // Exposure: the right answer opens a foe up for a while (its tag is suppressed and everything hits harder).
  const EXPOSE = { armored: 'broken', warded: 'wardcrack', airborne: 'grounded', hollow: 'stilled' };
  b.EXPOSE = EXPOSE;
  b.tagsOf = u => u.tags.filter(t => !(EXPOSE[t] && has(u, EXPOSE[t])));
  b.exposed = u => u.side === 'foe' && Object.values(EXPOSE).some(s => has(u, s));
  b.weakOf = u => u.weak;

  function delayOf(u, rank, st = u.st) {
    let d = rank * TICK_K / (Math.max(1, u.spd) + TICK_C);
    if ((st.haste || 0) > 0) d *= 0.5;
    if ((st.slow || 0) > 0) d *= 2;
    return Math.max(1, Math.round(d));
  }
  b.delayOf = delayOf;
  function setCtr(u, v) { u.ctr = v; u.tie = ++tieN; }

  // initial counters
  for (const u of units) {
    const d = delayOf(u, 3);
    setCtr(u, Math.round(d * (u.side === 'hero' ? 0.45 + R() * 0.4 : 0.7 + R() * 0.4)));
  }
  for (const u of units) if (u.side === 'hero') {
    if (u.effects?.includes('startWard')) u.st.ward = 3;
    if (u.effects?.includes('startHaste')) u.st.haste = 3;
    if (u.effects?.includes('startRegen')) u.st.regen = 3;
  }
  normalize();

  function normalize() {
    const live = units.filter(inPlay); if (!live.length) return;
    const m = Math.min(...live.map(u => u.ctr));
    for (const u of live) u.ctr -= m;
  }

  function current() {
    if (b.over) return null;
    let best = null;
    for (const u of units) if (inPlay(u)) { if (!best || u.ctr < best.ctr || (u.ctr === best.ctr && u.tie < best.tie)) best = u; }
    return best;
  }
  b.current = current;

  // ---- action resolution helpers ----
  function skillOf(u, a) {
    if (a.type === 'attack') return SKILLS[u.attack] || SKILLS.atk_foe;
    if (a.type === 'skill') return SKILLS[a.skill];
    if (a.type === 'res') return SKILLS[u.resMove];
    if (a.type === 'duet') return SKILLS['duet_' + b.route];
    if (a.type === 'item') return null;
    return null;
  }
  b.skillOf = skillOf;
  function rankOf(u, a) {
    if (!a) return 3;
    if (a.type === 'guard') return 2;
    if (a.type === 'item') return 2.5;
    if (a.type === 'swap' || a.type === 'flee') return 0;
    const sk = skillOf(u, a); return sk ? (sk.rank || 3) : 3;
  }
  b.rankOf = rankOf;

  function resolveTargets(u, targetType, target) {
    switch (targetType) {
      case 'foe': { let t = b.unit(target); if (!t || !inPlay(t) || t.side === u.side) t = opp(u)[0]; return t ? [t] : []; }
      case 'foes': return opp(u);
      case 'ally': { let t = b.unit(target); if (!t || !inPlay(t) || t.side !== u.side) t = u; return [t]; }
      case 'allies': return mates(u);
      case 'self': return [u];
      case 'down': { const t = b.unit(target); return t && t.side === u.side && t.active && !alive(t) ? [t] : []; }
      default: return [];
    }
  }

  function addRes(u, amt, ev) {
    if (u.side !== 'hero' || !alive(u) || amt <= 0) return;
    if (u.effects?.includes('resFast')) amt *= 1.3;
    const before = u.resonance;
    u.resonance = Math.min(100, u.resonance + amt);
    if (Math.floor(u.resonance) !== Math.floor(before)) ev.push({ t: 'res', uid: u.uid, value: Math.round(u.resonance), full: u.resonance >= 100 && before < 100 });
  }

  function elemMult(t, elem) {
    if (!elem) return 1;
    if (t.weak.includes(elem)) return 1.5;
    if (t.resist.includes(elem)) return 0.5;
    return 1;
  }
  function bestElem(t) {
    let best = 'flame', bv = -1;
    for (const e of ELEMS) { let v = elemMult(t, e); const tg = b.tagsOf(t); if (tg.includes('hollow')) v *= e === 'tone' ? 1.6 : (t.deepHollow ? 0.45 : 0.6); if (v > bv) { bv = v; best = e; } }
    return best;
  }

  // Core damage calc. mode 'expect' returns expected value without randomness.
  function calc(att, t, sk, expect) {
    const phys = sk.kind === 'phys';
    const elem = sk.elem === 'best' ? bestElem(t) : sk.elem;
    const tags = t.side === 'foe' ? b.tagsOf(t) : [];
    let hit = 1;
    const notes = [];
    if (tags.includes('swift')) { if (!sk.sure) hit *= 0.4; else notes.push('sure'); }
    if (tags.includes('airborne') && phys && !sk.ranged && !sk.sure) hit *= 0.6;
    if (t.side === 'hero' && t.id === 'jas' && phys && !has(t, 'guard')) hit *= 0.88;
    const atk = phys ? att.str : att.mag, df = phys ? t.def : t.res;
    let base = (sk.power || 1) * atk * 2.6 * 30 / (30 + df);
    let m = 1;
    const em = elemMult(t, elem); m *= em;
    if (em > 1) notes.push('weak'); else if (em < 1) notes.push('resist');
    if (tags.includes('armored') && phys && !sk.pierce) { m *= 0.35; notes.push('armored'); }
    if (tags.includes('armored') && phys && sk.pierce) notes.push('pierce');
    if (tags.includes('warded')) {
      if (phys) { m *= 0.4; notes.push('warded'); }
      else if (t.boss && t.weak.length && elem !== 'tone' && !t.weak.includes(elem)) notes.push('warded'); // a boss's ward only cracks to its weakness
      else { m *= 1.3; notes.push('cracked'); }
    }
    if (tags.includes('airborne')) { if (phys && !sk.ranged) { m *= 0.5; notes.push('airborne'); } else if (phys && sk.ranged) { m *= 1.5; notes.push('downed'); } }
    if (tags.includes('hollow')) { if (elem === 'tone') { m *= 1.6; notes.push('tone'); } else { m *= t.deepHollow ? 0.45 : 0.6; notes.push('hollow'); } }
    // Boss bulwark: a boss still wearing its defence shrugs off hits that don't answer it.
    if (t.boss && tags.some(x => ['armored', 'warded', 'airborne', 'hollow'].includes(x)) && !notes.some(n => ['pierce', 'cracked', 'downed', 'tone', 'weak'].includes(n))) { m *= 0.55; notes.push('blunted'); }
    if (!phys) m *= 1 + (att.magPct || 0) / 100;
    if (att.side === 'foe') m *= att.boss ? b.diff.bossDmg : b.diff.dmg;
    if (elem === 'tone' && att.effects?.includes('toneUp')) m *= 1.25;
    if (has(t, 'guard')) m *= 0.5;
    else if (has(t, 'cover')) m *= 0.6; // standing before the line, he is braced too
    if (t.side === 'hero' && b.favour) m *= 0.85;
    if (has(t, 'ward')) m *= 0.6;
    if (has(t, 'rust') && t.side === 'foe') m *= 1.1;
    if (b.exposed(t)) { m *= t.boss ? 1.4 : 1.25; notes.push('exposed'); }
    let critP = phys ? 0.05 + (att.crit || 0) / 100 + (att.id === 'jas' ? 0.08 : 0) + (att.id === 'lucan' ? 0.04 : 0) : 0;
    if (att.side === 'foe') critP = phys ? 0.03 : 0;
    if (expect) return { dmg: base * m * hit * (1 + critP * 0.5), hit, notes, elem };
    const miss = R() >= hit;
    if (miss) return { dmg: 0, miss: true, notes, elem };
    const crit = R() < critP;
    let dmg = base * m * (crit ? 1.5 : 1) * (0.92 + R() * 0.16);
    return { dmg: Math.max(1, Math.round(dmg)), crit, notes, elem, weak: em > 1 || notes.includes('sure') || notes.includes('cracked') || notes.includes('tone') || notes.includes('pierce') || notes.includes('downed') };
  }
  b.expect = (att, t, sk) => calc(att, t, sk, true);

  function healAmt(c, sk) { return Math.round((sk.power || 1) * (c.mag * 3 + 20)); }

  function applyStatus(u, t, id, turns, ev, fresh) {
    if (!alive(t)) return;
    if (id === 'hushed' && t.effects?.includes('noHush')) { ev.push({ t: 'text', text: `${t.name} shrugs off the Hush.`, kind: 'info' }); return; }
    if (t.boss && (id === 'slow' || id === 'hushed')) turns = Math.max(1, Math.ceil(turns / 2));
    if (id === 'haste') delete t.st.slow; if (id === 'slow') delete t.st.haste;
    t.st[id] = Math.max(t.st[id] || 0, turns);
    if (fresh) fresh.add(t.uid + ':' + id);
    ev.push({ t: 'status', uid: t.uid, id, on: true, turns });
  }
  function removeStatus(t, id, ev) { if (t.st[id]) { delete t.st[id]; ev.push({ t: 'status', uid: t.uid, id, on: false }); } }
  function pushBack(t, amt, ev) {
    if (!inPlay(t)) return;
    if (t.boss) {
      if (t.mem.pending) { ev.push({ t: 'text', text: `${t.name} will not be moved from its wind-up.`, kind: 'info' }); return; }
      t.mem.pushes = (t.mem.pushes || 0) + 1; amt = Math.round(amt * 0.55 / t.mem.pushes); // diminishing returns until it acts
      if (amt <= 0) return;
    }
    t.ctr += amt; ev.push({ t: 'delay', uid: t.uid, amount: amt });
  }

  function dealDamage(src, t, amount, ev, info = {}) {
    if (!alive(t)) return;
    t.hp = Math.max(0, t.hp - amount);
    if (t.ai === 'firstringer' && !info.finale) {
      if (t.mem.phase2 && !b.finale) t.hp = Math.max(t.hp, Math.round(t.mhp * 0.06)); // it gathers for Unmake; no ending yet
      t.hp = Math.max(t.hp, 1); // only the Open Peal ends the First Ringer
    }
    ev.push({ t: 'dmg', src: src?.uid, uid: t.uid, amount, crit: !!info.crit, weak: !!info.weak, notes: info.notes || [], elem: info.elem || null, hp: t.hp });
    if (t.side === 'hero') {
      const covering = has(t, 'cover');
      if (t.id === 'hal') addRes(t, amount / t.mhp * 100 * (covering ? 1.5 : 0.9) + (covering ? 4 : 0), ev);
    }
    if (t.hp <= 0) knockDown(t, ev);
    else if (t.side === 'foe' && t.ai === 'firstringer' && !t.mem.phase2 && t.hp <= t.mhp * 0.35) phase2(t, ev);
  }
  function knockDown(t, ev) {
    t.hp = 0; t.st = {}; if (t.side === 'hero') t.resonance = Math.min(t.resonance, 50);
    ev.push({ t: 'down', uid: t.uid, stilled: t.side === 'foe' && t.tags.includes('hollow') });
    if (t.side === 'foe') {
      if (t.boss) { const adds = units.filter(x => x.mem.summoned === t.uid && x.hp > 0); if (adds.length) { ev.push({ t: 'text', text: 'With the Precentor fallen, his censers sink to the stones and go out.', kind: 'info' }); for (const a of adds) { a.hp = 0; a.st = {}; ev.push({ t: 'down', uid: a.uid }); } } }
      if (t.drop && R() < t.drop.chance) { b.loot[t.drop.item] = (b.loot[t.drop.item] || 0) + 1; ev.push({ t: 'drop', uid: t.uid, item: t.drop.item }); }
    }
  }
  // The crack (35%): the bell breaks, the Ringer gathers every silence for Unmake; once the line survives it,
  // the partner (or the whole company) holds Orrin's name and the Open Peal is offered.
  function phase2(t, ev) {
    t.mem.phase2 = true;
    t.tags = [...t.tags, 'hollow'];
    t.str = Math.round(t.str * 1.08); t.mag = Math.round(t.mag * 1.08);
    t.mem.forceGather = true;
    ev.push({ t: 'phase', uid: t.uid });
    ev.push({ t: 'text', text: 'The Ringer\'s bell cracks. Its silence has a shape now — a Hollow shape — and it is gathering all of it for one last Unmake. Hold on.', kind: 'boss' });
  }
  b.anchor = function (ev) {
    if (b.finale) return;
    b.finale = true;
    const partner = b.route && b.route !== 'none' ? units.find(x => x.id === b.route && x.side === 'hero') : null;
    ev.push({ t: 'text', text: partner ? `${partner.name} says Orrin's name, and holds it. The rope is in Orrin's hands: ring it open.` : 'Hal, Jas, Ilyas and Lucan say his name together, and hold it. The rope is in Orrin\'s hands: ring it open.', kind: 'boss' });
    const o = b.byId('orrin'); if (o && !o.skills.includes('peal_open')) o.skills.push('peal_open');
    if (o && !o.active) { const out = b.activeHeroes().slice().sort((a, c) => (a.hp > 0) - (c.hp > 0) || c.slot - a.slot)[0]; if (out) { doSwap(out, { out: out.uid, in: o.uid }, ev); setCtr(o, 0); o.tie = -(++tieN); } }
    if (o) { if (o.hp <= 0) revive(null, o, 0.5, ev); o.mp = o.mmp; ev.push({ t: 'mp', uid: o.uid, amount: o.mmp }); }
    ev.push({ t: 'phase', uid: units.find(x => x.ai === 'firstringer')?.uid, anchor: true });
  };

  function heal(c, t, amt, ev) {
    if (!alive(t)) return 0;
    const before = t.hp; t.hp = Math.min(t.mhp, t.hp + Math.round(amt)); const got = t.hp - before;
    ev.push({ t: 'heal', uid: t.uid, amount: got, hp: t.hp });
    return got;
  }
  function revive(c, t, frac, ev) {
    if (alive(t)) return;
    t.hp = Math.max(1, Math.round(t.mhp * frac)); t.st = {};
    setCtr(t, delayOf(t, 3)); ev.push({ t: 'revive', uid: t.uid, hp: t.hp });
  }
  function cleanse(t, ev) { for (const s of BAD) removeStatus(t, s, ev); }

  // Redirect single-target hostile actions to a covering ally.
  function coverRedirect(u, t, ev) {
    if (u.side !== 'foe' || t.side !== 'hero') return t;
    const cov = units.find(x => x.side === 'hero' && inPlay(x) && has(x, 'cover') && x !== t);
    if (cov) { ev.push({ t: 'text', text: `${cov.name} stands before ${t.name}!`, kind: 'info' }); return cov; }
    const taunt = units.find(x => x.side === 'hero' && inPlay(x) && has(x, 'taunt'));
    if (taunt && taunt !== t) return taunt;
    return t;
  }

  // ---- skill resolution ----
  function useSkill(u, sk, a, ev, fresh) {
    let targets = resolveTargets(u, sk.target, a.target);
    if (sk.revive && sk.target === 'allies') targets = units.filter(x => x.side === u.side && x.active);
    const single = sk.target === 'foe';
    if (single && targets[0] && sk.kind !== 'heal') targets = [coverRedirect(u, targets[0], ev)];
    ev.push({ t: 'act', uid: u.uid, name: sk.name, skill: a.skill || (a.type === 'res' ? u.resMove : a.type === 'duet' ? 'duet_' + b.route : u.attack), kind: sk.kind, fx: sk.fx, sfx: sk.sfx, targets: targets.map(t => t.uid), elem: sk.elem, res: !!sk.res, duet: !!sk.duet });

    if (sk.windup) {
      u.st.windup = 2; fresh.add(u.uid + ':windup'); u.mem.windNext = sk.next || null; u.mem.windName = sk.next ? SKILLS[sk.next]?.name : null;
      u.mem.pending = units.filter(x => x.side === 'hero' && inPlay(x)).map(x => x.uid); // each of these men gets exactly one turn, then it lands
      ev.push({ t: 'status', uid: u.uid, id: 'windup', on: true });
      ev.push({ t: 'text', text: sk.say || `${u.name} draws back for a Great Toll! Guard, or have Hal Stand Before the line.`, kind: 'telegraph' });
      return;
    }
    if (sk.reshelve) {
      const order = ['flame', 'frost', 'storm'];
      const cur = order.indexOf(u.weak[0]); const nx = order[(cur + 1) % 3];
      u.weak = [nx]; u.resist = [order[(order.indexOf(nx) + 1) % 3]];
      ev.push({ t: 'text', text: `The Index re-shelves itself. It is now weak to ${nx[0].toUpperCase() + nx.slice(1)}.`, kind: 'telegraph' });
      ev.push({ t: 'weak', uid: u.uid, weak: u.weak, resist: u.resist });
      return;
    }
    if (sk.summon) {
      const living = b.livingFoes();
      const n = Math.min(sk.count || 1, 3 - living.length);
      for (let i = 0; i < n; i++) {
        const nu = mkUnit(enemySpec(sk.summon), 'foe', true, units.filter(x => x.side === 'foe').length);
        nu.mhp = nu.hp = Math.round(nu.mhp * 0.6 * b.diff.hp); nu.str = Math.round(nu.str * 0.75); nu.mag = Math.round(nu.mag * 0.75); nu.mem.summoned = u.uid; nu.xp = Math.round(nu.xp * 0.4); nu.coin = Math.round(nu.coin * 0.4); nu.drop = null;
        setCtr(nu, delayOf(nu, 3)); labelFoes(); ev.push({ t: 'spawn', uid: nu.uid });
      }
      if (n > 0) ev.push({ t: 'text', text: 'Censers rise around the Precentor, swinging. Their incense heals and wards him — bring them down.', kind: 'telegraph' });
      else ev.push({ t: 'text', text: 'No one else answers the Precentor\'s call.', kind: 'info' });
      return;
    }
    if (sk.forget) {
      let top = null;
      for (const t of b.activeHeroes().filter(alive)) {
        for (const s of BUFFS) removeStatus(t, s, ev);
        if (!top || t.resonance > top.resonance) top = t;
      }
      if (top && top.resonance > 0) { top.resonance = 0; ev.push({ t: 'res', uid: top.uid, value: 0 }); ev.push({ t: 'text', text: `The Nameless forgets for ${top.name}: his blessings, his rising note.`, kind: 'telegraph' }); }
      else ev.push({ t: 'text', text: 'The Nameless forgets for you. Your blessings fall away.', kind: 'telegraph' });
      return;
    }
    if (sk.ringout) {
      const m = units.find(x => x.side === 'hero' && alive(x) && has(x, 'unnamed'));
      if (!m) { ev.push({ t: 'text', text: 'The Ringer tolls for a name — and finds it still spoken.', kind: 'telegraph' }); return; }
      const hal = units.find(x => x.id === 'hal' && x.side === 'hero' && inPlay(x) && has(x, 'cover'));
      removeStatus(m, 'unnamed', ev);
      if (hal) { ev.push({ t: 'text', text: `Hal stands before ${m.name} and says his name aloud. The toll breaks on him.`, kind: 'telegraph' }); dealDamage(u, hal, Math.round(calc(u, hal, { kind: 'mag', power: 0.6 }, false).dmg || 1), ev, {}); return; }
      ev.push({ t: 'text', text: `The Ringer tolls ${m.name}'s name out of the world. He cannot find his voice.`, kind: 'telegraph' });
      const r = calc(u, m, { kind: 'mag', power: 1.2 }, false); if (!r.miss) dealDamage(u, m, r.dmg, ev, r);
      if (alive(m)) applyStatus(u, m, 'hushed', 6, ev, fresh);
      return;
    }
    if (sk.steal) {
      const t = targets[0]; if (!t) return;
      if (t.steal && !t.mem.stolen && R() < (t.boss ? 0.55 : 0.85)) {
        t.mem.stolen = true; b.loot[t.steal] = (b.loot[t.steal] || 0) + 1;
        ev.push({ t: 'steal', uid: u.uid, target: t.uid, item: t.steal }); addRes(u, 12, ev);
      } else ev.push({ t: 'steal', uid: u.uid, target: t.uid, item: null, empty: !!t.mem.stolen || !t.steal });
      return;
    }
    if (sk.mpGain) { const g = Math.round(u.mmp * sk.mpGain); u.mp = Math.min(u.mmp, u.mp + g); ev.push({ t: 'mp', uid: u.uid, amount: g }); return; }

    const hostile = sk.kind === 'phys' || sk.kind === 'mag' || (sk.kind === 'util' && (sk.target === 'foe' || sk.target === 'foes'));
    // multi-hit random (Ledger Closed)
    const hitList = sk.random ? Array.from({ length: sk.hits || 1 }, () => { const live = targets.filter(alive); return live.length ? live[Math.floor(R() * live.length)] : null; }).filter(Boolean) : targets;
    let weakHits = 0;
    for (const t0 of hitList) {
      if (!alive(t0) && !sk.revive) continue;
      const t = t0;
      if (sk.kind === 'phys' || sk.kind === 'mag') {
        const r = calc(u, t, sk, false);
        if (r.miss) {
          ev.push({ t: 'miss', src: u.uid, uid: t.uid, notes: r.notes });
          if (t.id === 'jas') addRes(t, 12, ev);
          continue;
        }
        let amt = r.dmg;
        if (sk.target === 'foes' && u.side === 'foe' && t.side === 'hero' && units.some(x => x.side === 'hero' && inPlay(x) && has(x, 'cover') && x !== t)) amt = Math.round(amt * 0.5);
        if (sk.finale) amt = Math.max(amt, Math.round(t.mhp * 0.4));
        if (r.weak && u.side === 'hero') weakHits++;
        dealDamage(u, t, amt, ev, sk.finale ? { ...r, finale: true } : r);
        if (u.side === 'hero' && r.crit && u.id === 'lucan') addRes(u, 18, ev);
        if (alive(t) && t.side === 'foe' && u.side === 'hero') {
          const open = (tag, st, text) => { if (t.tags.includes(tag) && !has(t, st)) { applyStatus(u, t, st, 2, ev, fresh); ev.push({ t: 'expose', uid: t.uid, tag, status: st }); ev.push({ t: 'text', text, kind: 'info' }); } };
          if (r.notes.includes('pierce')) open('armored', 'broken', `${t.name}'s armor is BROKEN — every blow lands harder!`);
          if (r.notes.includes('cracked')) open('warded', 'wardcrack', `${t.name}'s ward is CRACKED — blades bite now!`);
          if (r.notes.includes('tone') && sk.kind === 'mag') { if (t.tags.includes('hollow') && !has(t, 'stilled') && u.id === 'orrin') u.mp = Math.min(u.mmp, u.mp + 2); open('hollow', 'stilled', `${t.name} is STILLED by the true note — everyone can hurt it!`); }
        }
        if (alive(t) && t.side === 'foe' && u.id === 'lucan' && sk.ranged && t.tags.includes('airborne') && !has(t, 'grounded') && (sk.ground || R() < 0.35)) {
          applyStatus(u, t, 'grounded', sk.ground || 1, ev, fresh);
          ev.push({ t: 'expose', uid: t.uid, tag: 'airborne', status: 'grounded' }); if (t.st.windup) { delete t.st.windup; t.mem.pending = null; t.mem.windNext = null; setCtr(t, delayOf(t, 3)); ev.push({ t: 'status', uid: t.uid, id: 'windup', on: false }); ev.push({ t: 'text', text: `${t.name} is torn out of its climb!`, kind: 'telegraph' }); } ev.push({ t: 'text', text: `${t.name} is GROUNDED — melee hits it now, and harder!`, kind: 'info' });
          pushBack(t, 20, ev);
        }
      }
      if (sk.kind === 'heal' && sk.revive && !alive(t)) { revive(u, t, sk.revive, ev); if (u.id === 'lucan') addRes(u, 12, ev); }
      if (sk.kind === 'heal' && alive(t) && !sk.revive || (sk.kind === 'heal' && sk.power >= 99 && alive(t))) {
        const got = heal(u, t, sk.power >= 99 ? t.mhp : healAmt(u, sk), ev);
        if (u.id === 'lucan') addRes(u, Math.min(25, got / t.mhp * 100 * 0.45), ev);
      }
      if (sk.cleanse && alive(t)) cleanse(t, ev);
      if (sk.strip && alive(t)) removeStatus(t, 'ward', ev);
      if (sk.status && alive(t)) for (const s of sk.status) {
        if (s.self) continue;
        if (s.chance == null || R() < s.chance) applyStatus(u, t, s.id, s.turns, ev, fresh);
      }
      if (sk.delay && alive(t) && t.side !== u.side) pushBack(t, sk.delay, ev);
    }
    if (sk.status) for (const s of sk.status) if (s.self) applyStatus(u, u, s.id, s.turns, ev, fresh);
    if (sk.selfStatus) for (const s of sk.selfStatus) applyStatus(u, u, s.id, s.turns, ev, fresh);
    if (sk.allyStatus) for (const t of mates(u)) for (const s of sk.allyStatus) applyStatus(u, t, s.id, s.turns, ev, fresh);
    if (sk.healAll) for (const t of mates(u)) heal(u, t, t.mhp * sk.healAll, ev);
    if (u.id === 'ilyas' && weakHits) addRes(u, Math.min(36, 16 * weakHits), ev);
    if (u.id === 'orrin' && (sk.kind === 'buff' || sk.kind === 'heal') && targets.some(t => t !== u)) addRes(u, 6, ev);
    if (sk.windupRelease) delete u.st.windup;
    void hostile;
  }

  function useItem(u, a, ev, fresh) {
    const it = ITEMS[a.item]; if (!it || !(b.inv[a.item] > 0)) { ev.push({ t: 'text', text: 'Nothing left in the bag.', kind: 'info' }); return; }
    b.inv[a.item]--; b.usedItems[a.item] = (b.usedItems[a.item] || 0) + 1;
    let targets = [];
    if (it.target === 'foes') targets = opp(u); else if (it.target === 'allies') targets = mates(u);
    else { const t = b.unit(a.target); targets = t ? [t] : [u]; }
    ev.push({ t: 'act', uid: u.uid, name: it.name, item: a.item, kind: 'item', fx: it.revive || it.heal || it.regenAll ? 'heal' : 'sparkle', sfx: it.heal || it.revive ? 'heal' : 'confirm', targets: targets.map(t => t.uid) });
    for (const t of targets) {
      if (it.revive && !alive(t)) revive(u, t, it.revive, ev);
      else if (alive(t)) {
        if (it.heal) heal(u, t, t.mhp * it.heal, ev);
        if (it.mpHeal) { const g = Math.min(t.mmp - t.mp, Math.round(t.mmp * it.mpHeal)); t.mp += g; ev.push({ t: 'mp', uid: t.uid, amount: g }); }
        if (it.cleanse) cleanse(t, ev);
        if (it.delayAll) pushBack(t, it.delayAll, ev);
        if (it.regenAll) applyStatus(u, t, 'regen', it.regenAll, ev, fresh);
      }
    }
  }

  // Foes holding a wind-up wait (ctr parked) until their pending set is empty, then act next.
  function settleWindups() {
    for (const f of units) {
      if (f.side !== 'foe' || !f.mem.pending || !alive(f)) continue;
      f.mem.pending = f.mem.pending.filter(id => { const h = b.unit(id); return h && inPlay(h); });
      if (f.mem.pending.length) f.ctr = WAIT_CTR;
      else { f.mem.pending = null; f.ctr = 0; f.tie = -(++tieN); }
    }
  }
  b.windPending = f => (f.mem.pending || []).slice();
  function doSwap(u, a, ev) {
    const out = b.unit(a.out), inn = b.unit(a.in);
    if (!out || !inn || out.side !== 'hero' || inn.side !== 'hero' || !out.active || inn.active || !alive(inn)) return false;
    out.active = false; inn.active = true;
    const s = out.slot; out.slot = inn.slot; inn.slot = s;
    inn.ctr = out.ctr; inn.tie = out.tie;
    if (out === u) inn.tie = -(++tieN); // incoming man acts at once
    // a swapped-out man keeps his statuses except stance ones
    delete out.st.guard; delete out.st.cover;
    b.swapsDone++;
    for (const f of units) if (f.mem.pending) f.mem.pending = f.mem.pending.map(id => id === out.uid ? inn.uid : id);
    ev.push({ t: 'swap', out: out.uid, in: inn.uid });
    return true;
  }

  function autoFillLine(ev) {
    const act = b.activeHeroes();
    if (act.some(alive)) return;
    for (const o of act) {
      const r = b.reserves().find(alive); if (!r) break;
      doSwap(o, { out: o.uid, in: r.uid }, ev);
      ev.push({ t: 'text', text: `${r.name} steps into the line!`, kind: 'info' });
    }
    normalize();
  }

  function checkOver(ev) {
    if (b.over) return b.over;
    if (!b.livingFoes().length) b.over = 'win';
    else if (!b.heroes().some(alive)) b.over = 'lose';
    else if (!b.activeHeroes().some(alive)) { autoFillLine(ev); if (!b.activeHeroes().some(alive)) b.over = 'lose'; }
    if (b.over) ev.push({ t: 'end', result: b.over });
    return b.over;
  }

  function endOfTurn(u, ev, fresh) {
    if (!alive(u)) return;
    if (u.id === 'orrin' && u.side === 'hero' && u.mp < u.mmp) u.mp = Math.min(u.mmp, u.mp + 2); // the bell-hammer hums: a little MP back each turn
    if (has(u, 'rust')) { const d = Math.max(1, Math.round(u.mhp * (u.boss ? 0.025 : 0.07))); dealDamage(null, u, d, ev, { notes: ['rust'] }); }
    if (alive(u) && has(u, 'regen')) heal(u, u, u.mhp * 0.08, ev);
    for (const k of Object.keys(u.st)) {
      if (k === 'guard' || k === 'cover' || k === 'windup') continue;
      if (fresh.has(u.uid + ':' + k)) continue;
      u.st[k]--; if (u.st[k] <= 0) { delete u.st[k]; ev.push({ t: 'status', uid: u.uid, id: k, on: false }); }
    }
  }

  // ---- public: act ----
  b.act = function (a) {
    const ev = [];
    if (b.over) return ev;
    const u = current(); if (!u) return ev;
    a = a || { type: 'guard' };
    if (a.type === 'swap') {
      if (u.side !== 'hero') return ev;
      doSwap(u, a, ev); checkOver(ev); settleWindups(); return ev;
    }
    if (a.type === 'flee') {
      if (b.boss) { ev.push({ t: 'text', text: 'There is no running from this.', kind: 'info' }); return ev; }
      b.over = 'fled'; ev.push({ t: 'flee' }); ev.push({ t: 'end', result: 'fled' }); return ev;
    }
    const fresh = new Set();
    if (a.say) ev.push({ t: 'text', text: a.say, kind: 'boss', uid: u.uid });
    // stances end when the unit's turn comes round
    if (u.st.guard) delete u.st.guard;
    if (u.st.cover) { delete u.st.cover; ev.push({ t: 'status', uid: u.uid, id: 'cover', on: false }); }
    b.turn++;
    let rank = rankOf(u, a);
    if (a.type === 'guard') {
      u.st.guard = 1; ev.push({ t: 'act', uid: u.uid, name: 'Guard', kind: 'guard', targets: [u.uid] });
      ev.push({ t: 'status', uid: u.uid, id: 'guard', on: true });
    } else if (a.type === 'item') {
      useItem(u, a, ev, fresh);
    } else {
      let sk = skillOf(u, a);
      // validity: mp, hush, resonance
      if (!sk) sk = SKILLS[u.attack];
      if (a.type === 'skill' && u.side === 'hero') {
        if (has(u, 'hushed') && !sk.res) { sk = SKILLS[u.attack]; ev.push({ t: 'text', text: `${u.name} is Hushed — no skills.`, kind: 'info' }); a = { type: 'attack', target: a.target }; }
        else if ((sk.mp || 0) > u.mp) { sk = SKILLS[u.attack]; a = { type: 'attack', target: a.target }; }
        else if (sk.finale && (!b.finale || b.usedFinale)) { sk = SKILLS[u.attack]; a = { type: 'attack', target: a.target }; }
        else u.mp -= sk.mp || 0;
        if (sk.finale) b.usedFinale = true;
      }
      if (a.type === 'res') {
        if (u.resonance < 100) { sk = SKILLS[u.attack]; a = { type: 'attack', target: a.target }; }
        else { u.resonance = 0; ev.push({ t: 'res', uid: u.uid, value: 0 }); }
      }
      if (a.type === 'duet') {
        const ok = duetPartner(u);
        if (!ok) { sk = SKILLS[u.attack]; a = { type: 'attack', target: a.target }; }
        else { for (const x of (ok.all || [ok.o, ok.p])) { x.resonance = 0; ev.push({ t: 'res', uid: x.uid, value: 0 }); } }
      }
      rank = sk.rank || 3;
      useSkill(u, sk, a, ev, fresh);
      if (u.side === 'foe' && sk.telegraphed && u.ai === 'firstringer' && u.mem.phase2 && a.skill === 'b_unmake') b.anchor(ev);
      if (u.side === 'foe' && sk.telegraphed) { delete u.st.windup; u.mem.windNext = null; u.mem.pending = null; ev.push({ t: 'status', uid: u.uid, id: 'windup', on: false }); }
    }
    // resonance fills for actions
    if (u.side === 'hero') {
      const o = units.find(x => x.id === 'orrin' && x.side === 'hero' && inPlay(x));
      if (o && o !== u) addRes(o, 7, ev);
      if (u.id === 'jas') addRes(u, 7, ev);
      if (u.id === 'ilyas') addRes(u, 3, ev);
      b.lastHeroActor = u.uid;
    }
    if (alive(u)) { u.ctr = delayOf(u, rank); u.tie = ++tieN; }
    // wind-up window: the blow lands once every man in its pending set has had his turn (one source of truth)
    if (u.side === 'hero') for (const f of units) if (f.mem.pending) f.mem.pending = f.mem.pending.filter(id => id !== u.uid);
    settleWindups();
    // a boss always acts at least once every three hero turns, however much it is slowed or pushed back
    if (u.side === 'hero') for (const f of units) if (f.side === 'foe' && f.boss && inPlay(f)) { f.mem.since = (f.mem.since || 0) + 1; if (f.mem.since >= 4 && !b.noCap && !f.mem.pending) { f.ctr = Math.min(f.ctr, Math.max(0, Math.min(...units.filter(x => inPlay(x) && x !== f).map(x => x.ctr)) - 0)); f.tie = -(++tieN); } }
    if (u.side === 'foe' && u.boss) { u.mem.since = 0; u.mem.pushes = 0; }
    endOfTurn(u, ev, fresh);
    checkOver(ev);
    settleWindups();
    normalize();
    return ev;
  };

  function duetPartner(u) {
    if (b.route === 'none') { // Companions: Orrin and the two beside him, all at ≥50
      const o = units.find(x => x.id === 'orrin' && x.side === 'hero' && inPlay(x));
      const others = units.filter(x => x.side === 'hero' && inPlay(x) && x !== o);
      if (!o || others.length < 2 || !(u === o || others.includes(u))) return null;
      if (o.resonance < 50 || others.some(x => x.resonance < 50)) return null;
      return { o, p: others[0], all: [o, ...others] };
    }
    if (!b.route || !SKILLS['duet_' + b.route]) return null;
    const o = units.find(x => x.id === 'orrin' && x.side === 'hero' && inPlay(x));
    const p = units.find(x => x.id === b.route && x.side === 'hero' && inPlay(x));
    if (!o || !p || (u !== o && u !== p)) return null;
    if (o.resonance < 50 || p.resonance < 50) return null;
    return { o, p };
  }
  b.duetReady = u => !!duetPartner(u);

  // ---- legal actions (for UI and AI) ----
  b.targetsFor = function (u, targetType) {
    switch (targetType) {
      case 'foe': return opp(u).map(t => t.uid);
      case 'foes': return ['all'];
      case 'ally': return mates(u).map(t => t.uid);
      case 'allies': return ['all'];
      case 'self': return [u.uid];
      case 'down': return units.filter(x => x.side === u.side && x.active && !alive(x)).map(t => t.uid);
      default: return ['none'];
    }
  };
  b.legalActions = function (u) {
    u = u || current(); if (!u) return null;
    const hushed = has(u, 'hushed');
    const atk = SKILLS[u.attack];
    const skills = u.skills.filter(id => SKILLS[id] && !SKILLS[id].res && !SKILLS[id].duet).filter(id => !SKILLS[id].finale || b.finale).map(id => {
      const sk = SKILLS[id]; let reason = null;
      if (hushed) reason = 'Hushed';
      else if ((sk.mp || 0) > u.mp) reason = 'Not enough MP';
      else if (sk.finale && b.usedFinale) reason = 'Rung';
      const targets = b.targetsFor(u, sk.target);
      if (!reason && sk.target === 'down' && !targets.length) reason = 'No one has fallen';
      return { id, usable: !reason, reason, targets, target: sk.target };
    });
    const items = Object.entries(b.inv).filter(([id, n]) => n > 0 && ITEMS[id]?.type === 'consumable').map(([id, n]) => {
      const it = ITEMS[id]; const tt = it.target === 'down' ? 'down' : it.target;
      const targets = b.targetsFor(u, tt);
      return { id, count: n, targets, target: tt, usable: targets.length > 0 };
    });
    const swaps = u.side === 'hero' ? b.activeHeroes().flatMap(o => b.reserves().filter(alive).map(r => ({ out: o.uid, in: r.uid }))) : [];
    return {
      unit: u.uid, attack: { id: u.attack, targets: b.targetsFor(u, atk.target), target: atk.target }, skills, items, guard: true, swaps,
      res: u.side === 'hero' && u.resMove ? { id: u.resMove, usable: u.resonance >= 100, targets: b.targetsFor(u, SKILLS[u.resMove].target), target: SKILLS[u.resMove].target } : null,
      duet: u.side === 'hero' && b.route && SKILLS['duet_' + b.route] && (u.id === 'orrin' || u.id === b.route) ? { id: 'duet_' + b.route, usable: !!duetPartner(u), targets: ['all'], target: 'foes' } : null,
      flee: !b.boss && !b.noFlee,
    };
  };

  // ---- forecast ----
  b.queue = function (n = 10, hyp = null) {
    const cur = current(); if (!cur) return [];
    const sim = units.filter(inPlay).map(u => ({ u, uid: u.uid, ctr: u.ctr, tie: u.tie, st: { ...u.st }, spd: u.spd, pending: u.mem.pending ? [...u.mem.pending] : null }));
    const find = uid => sim.find(s => s.uid === uid);
    let seq = tieN + 1;
    const out = [];
    // apply hypothetical
    let firstRank = 3;
    if (hyp) {
      if (hyp.type === 'swap') {
        const o = find(hyp.out), inn = b.unit(hyp.in);
        if (o && inn) { const s = { u: inn, uid: inn.uid, ctr: o.ctr, tie: o.uid === cur.uid ? -1e9 : o.tie, st: { ...inn.st }, spd: inn.spd }; sim.splice(sim.indexOf(o), 1, s); }
        hyp = null;
      } else {
        firstRank = rankOf(cur, hyp);
        const sk = hyp.type === 'item' ? null : skillOf(cur, hyp);
        const it = hyp.type === 'item' ? ITEMS[hyp.item] : null;
        const tgts = [];
        const tt = sk ? sk.target : it?.target;
        if (tt === 'foes' || tt === 'allies') sim.forEach(s => { if ((tt === 'foes') === (s.u.side !== cur.side)) tgts.push(s); });
        else if (hyp.target) { const s = find(hyp.target); if (s) tgts.push(s); }
        const dl = sk?.delay || it?.delayAll || 0;
        for (const s of tgts) {
          if (dl && s.u.side !== cur.side) s.ctr += s.u.boss ? Math.round(dl * 0.55) : dl;
          for (const st of (sk?.status || [])) if (!st.self && (st.chance == null || st.chance >= 0.6)) s.st[st.id] = st.turns;
          for (const st of (sk?.allyStatus || [])) s.st[st.id] = st.turns;
          if (sk?.ground && s.u.tags.includes('airborne')) s.ctr += s.u.boss ? 11 : 20;
        }
        for (const st of [...(sk?.status || []).filter(x => x.self), ...(sk?.selfStatus || [])]) find(cur.uid).st[st.id] = st.turns;
        if (sk?.allyStatus) sim.filter(s => s.u.side === cur.side).forEach(s => sk.allyStatus.forEach(st => { s.st[st.id] = st.turns; }));
      }
    }
    let first = true;
    while (out.length < n && sim.length) {
      let best = sim[0];
      for (const s of sim) if (s.ctr < best.ctr || (s.ctr === best.ctr && s.tie < best.tie)) best = s;
      out.push({ uid: best.uid, id: best.u.id, side: best.u.side, name: best.u.name, look: best.u.look, ctr: Math.round(best.ctr) });
      const m = best.ctr; for (const s of sim) s.ctr -= m;
      const rank = first && best.uid === cur.uid ? firstRank : 3; first = false;
      best.ctr = delayOf(best.u, rank, best.st); best.tie = seq++;
      if (best.pending) best.pending = null; // its blow has landed in the forecast
      if (best.u.side === 'hero') for (const f of sim) if (f.pending) { f.pending = f.pending.filter(id => id !== best.uid); if (!f.pending.length) { f.pending = null; f.ctr = -1; f.tie = -1e9; } }
      for (const k of ['haste', 'slow']) if (best.st[k]) best.st[k]--;
    }
    return out;
  };

  b.isOver = () => b.over;

  b.summary = function () {
    return { turn: b.turn, over: b.over, enc: b.enc, boss: b.boss, finale: b.finale,
      units: units.map(u => ({ uid: u.uid, id: u.id, name: u.name, side: u.side, active: u.active, hp: u.hp, mhp: u.mhp, mp: u.mp, mmp: u.mmp, res: Math.round(u.resonance), st: { ...u.st }, tags: b.tagsOf(u) })),
      current: current()?.uid || null };
  };

  b.unitAlive = alive; b.inPlay = inPlay; b.opp = opp; b.mates = mates; b.bestElem = bestElem;
  b.healAmt = healAmt;
  return b;
}

// After a battle: write state back to G, award xp/coin/items. Returns {xp, coin, items, ups, chimes}.
// Requires grantXp/grantChimes passed in to avoid a data→engine cycle in callers that don't want it.
export function settleBattle(G, b, result, { grantXp, grantChimes, computeStats: cs = computeStats } = {}) {
  const enc = ENCOUNTERS[b.enc] || {};
  const out = { xp: 0, coin: 0, items: {}, ups: [], chimes: 0 };
  // write back hp/mp/res
  for (const u of b.heroes()) {
    const c = G.chars[u.id]; if (!c) continue;
    c.hp = u.hp; c.mp = u.mp; c.res = Math.round(u.resonance);
  }
  G.inv = G.inv || {};
  for (const [k, n] of Object.entries(b.usedItems)) { G.inv[k] = Math.max(0, (G.inv[k] || 0) - n); if (!G.inv[k]) delete G.inv[k]; }
  if (result === 'win') {
    for (const f of b.foes()) { out.xp += f.xp || 0; out.coin += f.coin || 0; }
    for (const [k, n] of Object.entries(b.loot)) { out.items[k] = n; G.inv[k] = (G.inv[k] || 0) + n; }
    G.coin = (G.coin || 0) + out.coin;
    // catch breath: fallen men stand, everyone recovers a little
    for (const u of b.heroes()) {
      const c = G.chars[u.id]; if (!c) continue; const s = cs(u.id, G);
      c.hp = Math.min(s.mhp, Math.max(c.hp, 0) + Math.round(s.mhp * 0.3)); if (c.hp <= 0) c.hp = 1;
      c.mp = Math.min(s.mmp, c.mp + Math.round(s.mmp * 0.2));
    }
    if (grantXp) out.ups = grantXp(G, out.xp);
    if (enc.bonusChimes && grantChimes) { grantChimes(G, enc.bonusChimes); out.chimes = enc.bonusChimes; }
    out.chimes += out.ups.length;
  } else if (result === 'lose') {
    for (const u of b.heroes()) { const c = G.chars[u.id]; if (!c) continue; const s = cs(u.id, G); c.hp = s.mhp; c.mp = s.mmp; c.res = 0; }
  } else {
    for (const u of b.heroes()) { const c = G.chars[u.id]; if (c && c.hp <= 0) c.hp = 1; }
  }
  return out;
}
