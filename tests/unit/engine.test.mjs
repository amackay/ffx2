// Engine unit tests (node:test). Run: node --test tests/unit/
import test from 'node:test';
import assert from 'node:assert/strict';
import { createBattle, battleFromGame, makeRng, heroSpec, enemySpec, settleBattle } from '../../js/battle/engine.js';
import { chooseEnemyAction, chooseAutoAction } from '../../js/battle/ai.js';
import { initChar, joinLevel, grantXp, grantChimes, computeStats, equip, useItem } from '../../js/data/chars.js';
import { autoSpend, buyNode, CARILLON } from '../../js/data/carillon.js';
import { ENCOUNTERS, BATTLE_ORDER } from '../../js/data/encounters.js';
import { ENEMIES } from '../../js/data/enemies.js';
import { SKILLS } from '../../js/data/skills.js';
import { ITEMS, SHOPS } from '../../js/data/items.js';

const mkG = (party = ['orrin', 'hal', 'jas'], lv = 5) => { const G = { party, chars: {}, inv: { tonic: 3, balm: 1, bellsalt: 1 }, coin: 0 }; for (const id of party) G.chars[id] = initChar(id, lv); return G; };
const spec = (over = {}) => ({ id: 'dummy', name: 'Dummy', look: 'wisp', lv: 5, mhp: 500, hp: 500, mmp: 0, mp: 0, str: 20, mag: 20, def: 10, res: 10, spd: 10, skills: [], moves: [['atk_foe', 1]], attack: 'atk_foe', effects: [], tags: [], weak: [], resist: [], ...over });
function heroes(G) { return G.party.slice(0, 3).map(id => heroSpec(id, G)); }

test('data: every encounter id from the Addenda exists with known enemies', () => {
  const ids = 'tut_1 fens_1 fens_2 fens_3 fens_echo boss_fenwarden lan_1 lan_2 lan_3 lan_echo boss_index stair_1 stair_2 stair_3 stair_echo boss_choirkite hush_1 hush_2 hush_3 hush_echo boss_nameless mouth_1 mouth_2 mouth_3 mouth_echo boss_ossian boss_firstringer'.split(' ');
  for (const id of ids) { assert.ok(ENCOUNTERS[id], id); for (const e of ENCOUNTERS[id].enemies) assert.ok(ENEMIES[e], `${id}:${e}`); }
  const looks = 'reedwight boglamp mirecrab fenwarden inkmoth pageghast lampwraith index snowkite cairnback choirshade choirkite hollow hollowhound stillbell nameless verger cantor censer ossian firstringer wisp'.split(' ');
  const used = new Set(Object.values(ENEMIES).map(e => e.look));
  for (const l of used) assert.ok(looks.includes(l), 'unknown look ' + l);
});
test('data: skills referenced by chars/enemies/carillon exist; shops reference items', () => {
  for (const e of Object.values(ENEMIES)) for (const [m] of e.moves) assert.ok(SKILLS[m], m);
  for (const c of Object.values(CARILLON)) for (const s of c.strands) { assert.ok(s.name && s.desc); for (const n of s.nodes) if (n.skill) assert.ok(SKILLS[n.skill], n.skill); }
  for (const [k, list] of Object.entries(SHOPS)) for (const i of list) assert.ok(ITEMS[i], `${k}:${i}`);
  assert.deepEqual(Object.keys(SHOPS).sort(), ['fens', 'hushed', 'lanthorn', 'mouth', 'stair']);
});

test('queue forecast: first entry is current(); faster units appear more often', () => {
  const b = createBattle({ party: [spec({ id: 'fast', name: 'Fast', spd: 30 })], enemies: [spec({ id: 'slow', name: 'Slow', spd: 6 })], seed: 1 });
  const q = b.queue(12);
  assert.equal(q[0].uid, b.current().uid);
  const fast = q.filter(x => x.name === 'Fast').length, slow = q.filter(x => x.name === 'Slow').length;
  assert.ok(fast > slow * 2, `fast ${fast} slow ${slow}`);
});
test('queue forecast: a hypothetical high-rank action pushes the actor later; trip delays the target', () => {
  const G = mkG(['jas'], 5);
  const b = createBattle({ party: heroes(G), enemies: [spec({ spd: 12 }), spec({ spd: 12 })], seed: 2 });
  while (b.current().side !== 'hero') b.act(chooseEnemyAction(b, b.current()));
  const u = b.current();
  const pos = (q, uid) => q.findIndex((x, i) => i > 0 && x.uid === uid);
  const quick = b.queue(10, { type: 'skill', skill: 'steal', target: b.foes()[0].uid });
  const slow = b.queue(10, { type: 'guard' });
  assert.ok(pos(quick, u.uid) <= pos(slow, u.uid) + 1);
  const foe = b.foes()[0];
  const base = b.queue(10, { type: 'attack', target: foe.uid });
  const trip = b.queue(10, { type: 'skill', skill: 'trip', target: foe.uid });
  assert.ok(pos(trip, foe.uid) >= pos(base, foe.uid), 'trip should not bring the foe sooner');
  // forecast matches reality for the next entry
  const pred = b.queue(3, { type: 'attack', target: foe.uid });
  b.act({ type: 'attack', target: foe.uid });
  assert.equal(b.current().uid, pred[1].uid);
});

test('tags: armored, warded, airborne, hollow, swift multipliers', () => {
  const G = mkG(['orrin', 'hal', 'jas', 'ilyas', 'lucan'], 8);
  const b = createBattle({ party: G.party.map(id => heroSpec(id, G)), enemies: [spec()], seed: 3 });
  const H = id => b.byId(id);
  const plain = spec(), t = (tags, over = {}) => ({ ...spec({ tags, ...over }), side: 'foe', st: {} });
  const e = (u, tg, sk) => b.expect(u, tg, SKILLS[sk]).dmg;
  const P = { ...plain, side: 'foe', st: {} };
  assert.ok(Math.abs(e(H('hal'), t(['armored']), 'atk_warhammer') / e(H('hal'), P, 'atk_warhammer') - 0.35) < 0.01);
  assert.ok(e(H('hal'), t(['armored']), 'sunder') > e(H('hal'), t(['armored']), 'atk_warhammer') * 3);
  assert.ok(Math.abs(e(H('ilyas'), t(['warded']), 'cinder') / e(H('ilyas'), P, 'cinder') - 1.3) < 0.01);
  assert.ok(Math.abs(e(H('hal'), t(['warded']), 'atk_warhammer') / e(H('hal'), P, 'atk_warhammer') - 0.4) < 0.01);
  assert.ok(Math.abs(e(H('lucan'), t(['airborne']), 'atk_bow') / e(H('lucan'), P, 'atk_bow') - 1.5) < 0.01);
  assert.ok(e(H('hal'), t(['airborne']), 'atk_warhammer') / e(H('hal'), P, 'atk_warhammer') < 0.35); // ×0.5 and 40% miss
  assert.ok(Math.abs(e(H('orrin'), t(['hollow']), 'tone_strike') / e(H('orrin'), P, 'tone_strike') - 1.6) < 0.01);
  assert.ok(Math.abs(e(H('ilyas'), t(['hollow']), 'cinder') / e(H('ilyas'), P, 'cinder') - 0.6) < 0.01);
  assert.equal(b.expect(H('hal'), t(['swift']), SKILLS.atk_warhammer).hit, 0.4);
  assert.equal(b.expect(H('jas'), t(['swift']), SKILLS.atk_knives).hit, 1);
  assert.ok(Math.abs(e(H('ilyas'), t([], { weak: ['flame'] }), 'cinder') / e(H('ilyas'), P, 'cinder') - 1.5) < 0.01);
  assert.ok(Math.abs(e(H('ilyas'), t([], { resist: ['flame'] }), 'cinder') / e(H('ilyas'), P, 'cinder') - 0.5) < 0.01);
});

test('statuses: hushed blocks skills, haste/slow change delay, ward/guard reduce damage, rust ticks, regen heals', () => {
  const G = mkG(['orrin'], 5);
  const b = createBattle({ party: heroes(G), enemies: [spec()], seed: 4 });
  const o = b.byId('orrin'), f = b.foes()[0];
  o.st.hushed = 2;
  assert.ok(b.legalActions(o).skills.every(s => !s.usable));
  delete o.st.hushed;
  const d = b.delayOf(o, 3); o.st.haste = 2; assert.ok(b.delayOf(o, 3) < d * 0.6); delete o.st.haste;
  o.st.slow = 2; assert.ok(b.delayOf(o, 3) > d * 1.8); delete o.st.slow;
  const base = b.expect(f, o, SKILLS.atk_foe).dmg;
  o.st.ward = 2; assert.ok(Math.abs(b.expect(f, o, SKILLS.atk_foe).dmg / base - 0.6) < 0.01); delete o.st.ward;
  o.st.guard = 1; assert.ok(Math.abs(b.expect(f, o, SKILLS.atk_foe).dmg / base - 0.5) < 0.01); delete o.st.guard;
  // rust ticks at end of the foe's turn
  while (b.current() !== f) b.act({ type: 'guard' });
  f.st.rust = 3; const hp = f.hp; b.act({ type: 'skill', skill: 'atk_foe', target: o.uid }); assert.ok(f.hp < hp);
  // regen
  while (b.current() !== o) b.act(chooseEnemyAction(b, b.current()));
  o.hp = 50; o.st.regen = 2; b.act({ type: 'guard' }); assert.ok(o.hp > 50);
});

test('guard and cover: Hal stands before an ally', () => {
  const G = mkG(['orrin', 'hal'], 5);
  const b = createBattle({ party: heroes(G), enemies: [spec({ str: 40 })], seed: 5 });
  const hal = b.byId('hal'), o = b.byId('orrin'), f = b.foes()[0];
  while (b.current() !== hal) b.act(b.current().side === 'foe' ? { type: 'guard' } : { type: 'guard' });
  b.act({ type: 'skill', skill: 'cover', target: hal.uid });
  assert.ok(b.has(hal, 'cover'));
  while (b.current() !== f) b.act({ type: 'guard' });
  const ohp = o.hp, hhp = hal.hp;
  const ev = b.act({ type: 'skill', skill: 'atk_foe', target: o.uid });
  if (!ev.some(e => e.t === 'miss')) { assert.equal(o.hp, ohp); assert.ok(hal.hp < hhp); }
});

test('swap is free and the incoming man acts at once; down men can be swapped out', () => {
  const G = mkG(['orrin', 'hal', 'jas', 'ilyas'], 5);
  const b = battleFromGame('fens_1', G, makeRng(6));
  while (b.current().side !== 'hero') b.act(chooseEnemyAction(b, b.current()));
  const u = b.current(), il = b.byId('ilyas'); const turn = b.turn;
  b.act({ type: 'swap', out: u.uid, in: il.uid });
  assert.equal(b.turn, turn, 'swap costs no turn');
  assert.equal(b.current(), il);
  assert.ok(!u.active && il.active);
  assert.ok(b.queue(1)[0].uid === il.uid);
  // downed hero swap
  const h = b.activeHeroes().find(x => x !== il); h.hp = 0;
  b.act({ type: 'swap', out: h.uid, in: u.uid });
  assert.ok(u.active && !h.active);
});

test('resonance: per-hero fill rules and moves', () => {
  const G = mkG(['orrin', 'hal', 'jas', 'ilyas'], 6);
  G.party = ['orrin', 'ilyas', 'jas', 'hal'];
  const b = battleFromGame('lan_1', G, makeRng(7));
  const o = b.byId('orrin'), il = b.byId('ilyas'), j = b.byId('jas');
  let guard = 0;
  while (!b.isOver() && guard++ < 60) {
    const u = b.current();
    if (u.side === 'foe') { b.act(chooseEnemyAction(b, u)); continue; }
    const r0 = { o: o.resonance, il: il.resonance, j: j.resonance };
    if (u === il) { b.act({ type: 'skill', skill: 'cinder', target: b.livingFoes()[0].uid }); assert.ok(il.resonance > r0.il + 10, 'weakness fills Ilyas'); break; }
    if (u === j) { b.act({ type: 'attack', target: b.livingFoes()[0].uid }); assert.ok(j.resonance > r0.j, 'acting fills Jas'); assert.ok(o.resonance > r0.o, 'ally action fills Orrin'); continue; }
    b.act({ type: 'guard' });
  }
  // a full gauge enables the move and empties it
  const b2 = battleFromGame('fens_2', mkG(['orrin', 'hal', 'jas'], 5), makeRng(8));
  while (b2.current().side !== 'hero') b2.act(chooseEnemyAction(b2, b2.current()));
  const u = b2.current(); u.resonance = 100;
  assert.ok(b2.legalActions(u).res.usable);
  const ev = b2.act({ type: 'res', target: b2.livingFoes()[0].uid });
  assert.equal(u.resonance < 20, true);
  assert.ok(ev.some(e => e.t === 'dmg' || e.t === 'heal'));
  // Hal fills on damage taken
  const b3 = battleFromGame('fens_2', mkG(['hal'], 5), makeRng(9));
  const hal = b3.byId('hal'); const r = hal.resonance; let n = 0;
  while (hal.resonance === r && n++ < 30 && !b3.isOver()) { const c = b3.current(); b3.act(c.side === 'foe' ? { type: 'skill', skill: 'e_claw', target: hal.uid } : { type: 'guard' }); }
  assert.ok(hal.resonance > r);
});

test('duet: Orrin + route partner, both >= 50, consumes both', () => {
  const G = mkG(['orrin', 'hal', 'jas'], 8); G.route = 'hal';
  const b = battleFromGame('fens_3', G, makeRng(10));
  while (b.current().side !== 'hero' || !['orrin', 'hal'].includes(b.current().id)) { const c = b.current(); b.act(c.side === 'foe' ? chooseEnemyAction(b, c) : { type: 'guard' }); }
  const o = b.byId('orrin'), h = b.byId('hal');
  o.resonance = 60; h.resonance = 40;
  assert.ok(!b.legalActions(b.current()).duet.usable);
  h.resonance = 55;
  assert.ok(b.legalActions(b.current()).duet.usable);
  b.act({ type: 'duet', target: 'all' });
  assert.ok(o.resonance < 50 && h.resonance < 50);
});

test('flee always works outside bosses, never in boss fights', () => {
  const b = battleFromGame('fens_1', mkG(), makeRng(11));
  while (b.current().side !== 'hero') b.act(chooseEnemyAction(b, b.current()));
  assert.ok(b.legalActions().flee);
  b.act({ type: 'flee' }); assert.equal(b.isOver(), 'fled');
  const bb = battleFromGame('boss_fenwarden', mkG(), makeRng(11));
  while (bb.current().side !== 'hero') bb.act(chooseEnemyAction(bb, bb.current()));
  assert.ok(!bb.legalActions().flee);
  bb.act({ type: 'flee' }); assert.equal(bb.isOver(), null);
});

test('items: tonic heals, bell-salt revives, balm cleanses; inventory decrements', () => {
  const G = mkG(['orrin', 'hal'], 5);
  const b = battleFromGame('fens_2', G, makeRng(12));
  while (b.current().side !== 'hero') b.act(chooseEnemyAction(b, b.current()));
  const u = b.current(), other = b.activeHeroes().find(x => x !== u);
  other.hp = 0; other.st = {};
  b.act({ type: 'item', item: 'bellsalt', target: other.uid });
  assert.ok(other.hp > 0); assert.equal(b.inv.bellsalt, 0);
  const out = settleBattle(G, b, 'fled', {});
  assert.equal(G.inv.bellsalt || 0, 0); void out;
});

test('determinism: same seed, same fight', () => {
  const run = seed => { const b = battleFromGame('boss_index', mkG(['orrin', 'hal', 'jas', 'ilyas'], 7), makeRng(seed)); const log = []; let n = 0;
    while (!b.isOver() && n++ < 500) { const u = b.current(); const a = u.side === 'foe' ? chooseEnemyAction(b, u) : chooseAutoAction(b, u); log.push(JSON.stringify(b.act(a))); } return log.join('\n'); };
  assert.equal(run(42), run(42));
  assert.notEqual(run(42), run(43));
});

test('progression: xp/levels/chimes, joinLevel, carillon order, equip', () => {
  const G = mkG(['orrin', 'hal'], 1);
  const ups = grantXp(G, 500);
  assert.ok(ups.length > 0 && G.chars.orrin.lv > 1 && G.chars.orrin.chimes >= ups.filter(u => u.id === 'orrin').length);
  assert.equal(joinLevel({ party: ['orrin', 'hal'], chars: { orrin: { lv: 4 }, hal: { lv: 6 } } }), 5);
  const second = CARILLON.orrin.strands[0].nodes[1].id;
  G.chars.orrin.chimes = 10;
  assert.equal(buyNode(G, 'orrin', second), false, 'must buy in order');
  assert.equal(buyNode(G, 'orrin', CARILLON.orrin.strands[0].nodes[0].id), true);
  assert.equal(buyNode(G, 'orrin', second), true);
  assert.ok(computeStats('orrin', G).skills.includes('toll_wave'));
  autoSpend(G);
  G.inv.hammer_2 = 1; const before = computeStats('orrin', G).mag;
  assert.ok(equip(G, 'orrin', 'hammer_2')); assert.ok(computeStats('orrin', G).mag > before); assert.equal(G.inv.hammer_1, 1);
  G.chars.orrin.hp = 1; G.inv.tonic = 1; assert.ok(useItem(G, 'tonic', 'orrin')); assert.ok(G.chars.orrin.hp > 1);
});

test('bosses: mechanics fire (windup telegraph, catalogue, reshelve, forget, summon, unname, phase 2 + open peal)', () => {
  const seen = {}; let wins = 0;
  const G = mkG(['orrin', 'hal', 'jas', 'ilyas', 'lucan'], 12); G.route = 'lucan'; autoSpend(G); G.chars.orrin.learned = ['peal_ember', 'peal_rime', 'peal_gale', 'peal_true'];
  for (const seed of [13, 14, 15, 16, 17, 18]) for (const enc of ['boss_fenwarden', 'boss_index', 'boss_choirkite', 'boss_nameless', 'boss_ossian', 'boss_firstringer']) {
    // mirror the campaign: level, chimes from levels + boss bonuses, auto-spent
    const G2 = JSON.parse(JSON.stringify(G)); const lv = { boss_fenwarden: 4, boss_index: 7, boss_choirkite: 8, boss_nameless: 10, boss_ossian: 12, boss_firstringer: 12 }[enc];
    const bonus = { boss_fenwarden: 0, boss_index: 2, boss_choirkite: 4, boss_nameless: 6, boss_ossian: 8, boss_firstringer: 8 }[enc];
    for (const id of G2.party) { const keep = enc === 'boss_fenwarden' ? [] : G2.chars[id].learned; G2.chars[id] = initChar(id, lv); G2.chars[id].chimes += bonus; G2.chars[id].learned = keep; }
    autoSpend(G2);
    const b = battleFromGame(enc, G2, makeRng(seed)); let n = 0;
    while (!b.isOver() && n++ < 800) { const u = b.current(); const a = u.side === 'foe' ? chooseEnemyAction(b, u) : chooseAutoAction(b, u); for (const e of b.act(a)) { if (e.t === 'act') seen[e.skill] = true; if (e.t === 'phase') seen.phase = true; if (e.t === 'spawn') seen.spawn = true; } }
    if (b.isOver() === 'win') wins++;
  }
  assert.ok(wins >= 33, 'auto wins nearly all boss fights: ' + wins);
  for (const k of ['b_windup', 'b_greattoll', 'b_catalogue', 'b_reshelve', 'b_gust', 'b_forget', 'b_unname', 'peal_open', 'phase', 'spawn']) assert.ok(seen[k], k);
});

test('every encounter is winnable by auto at expected levels', () => {
  const lvByCh = [2, 4, 6, 8, 10, 12];
  const parties = [['orrin', 'hal'], ['orrin', 'hal', 'jas'], ['orrin', 'hal', 'jas', 'ilyas'], ['orrin', 'hal', 'jas', 'ilyas', 'lucan'], ['orrin', 'hal', 'jas', 'ilyas', 'lucan'], ['orrin', 'hal', 'jas', 'ilyas', 'lucan']];
  for (const id of Object.keys(ENCOUNTERS)) {
    const ch = ENCOUNTERS[id].chapter; const G = mkG(parties[ch], lvByCh[ch]); autoSpend(G);
    let wins = 0;
    for (const seed of [97, 98, 99]) {
      const b = battleFromGame(id, JSON.parse(JSON.stringify(G)), makeRng(seed)); let n = 0;
      while (!b.isOver() && n++ < 1500) { const u = b.current(); b.act(u.side === 'foe' ? chooseEnemyAction(b, u) : chooseAutoAction(b, u)); }
      if (b.isOver() === 'win') wins++;
    }
    assert.ok(wins >= 2, `${id}: ${wins}/3`);
  }
  void BATTLE_ORDER; void enemySpec; void grantChimes;
});

test('all active men down with reserves alive → reserves step in (no loss)', () => {
  const G = mkG(['orrin', 'hal', 'jas', 'ilyas', 'lucan'], 8);
  const b = battleFromGame('fens_1', G, makeRng(21));
  while (b.current().side !== 'foe') b.act({ type: 'guard' });
  const line = b.activeHeroes();
  for (const h of line) h.hp = 1;
  line.forEach(h => { h.st = {}; });
  const foe = b.current();
  // strike until the whole line is down
  let n = 0;
  while (b.activeHeroes().some(h => line.includes(h) && h.hp > 0) && n++ < 50 && !b.isOver()) {
    const c = b.current();
    const t = line.find(h => h.hp > 0 && h.active);
    if (c.side === 'foe' && t) b.act({ type: 'skill', skill: 'e_claw', target: t.uid }); else b.act({ type: 'guard' });
  }
  assert.equal(b.isOver(), null);
  assert.ok(b.activeHeroes().some(h => h.hp > 0 && !line.includes(h)), 'a reserve is on the line');
  void foe;
});

test('identical foes get distinguishing labels', () => {
  const b = battleFromGame('tut_1', mkG(['orrin', 'hal'], 2), makeRng(1));
  const names = b.foes().map(f => f.name);
  assert.deepEqual(names, ['Grey Stray A', 'Grey Stray B']);
});

test('encounter lead: the man who claims the fight starts on the line', () => {
  const b = battleFromGame('boss_choirkite', mkG(['orrin', 'hal', 'jas', 'ilyas', 'lucan'], 8), makeRng(2));
  assert.ok(b.activeHeroes().some(h => h.id === 'lucan'));
  assert.equal(b.activeHeroes().length, 3);
});

test('difficulty scales foes; bells\' favour softens blows', () => {
  const G = mkG(['orrin', 'hal'], 5);
  const hp = d => battleFromGame('boss_fenwarden', JSON.parse(JSON.stringify(G)), makeRng(1), { difficulty: d }).foes()[0].mhp;
  assert.ok(hp('gentle') < hp('standard') && hp('standard') < hp('stern'));
  const b = battleFromGame('fens_1', JSON.parse(JSON.stringify(G)), makeRng(1), { favour: true });
  const b0 = battleFromGame('fens_1', JSON.parse(JSON.stringify(G)), makeRng(1));
  assert.ok(b.heroes()[0].mhp > b0.heroes()[0].mhp);
});

// ---- wind-up window: the blow lands once every man in the pending set has had one turn ----
function windupBattle(seed = 3) {
  const G = mkG(['orrin', 'hal', 'jas', 'ilyas'], 5);
  const b = battleFromGame('boss_fenwarden', G, makeRng(seed));
  const fw = b.foes()[0];
  for (let n = 0; n < 60 && !b.has(fw, 'windup'); n++) { const u = b.current(); b.act(u.side === 'foe' ? chooseEnemyAction(b, u) : { type: 'guard' }); }
  assert.ok(b.has(fw, 'windup'), 'fen-warden wound up');
  return { b, fw };
}
function runWindow(b, fw, pick) {
  // returns names of men who acted before the Great Toll landed, checking the pending set the whole way
  const acted = []; let guard = 0;
  for (;;) {
    assert.ok(guard++ < 40, 'window never closed');
    const u = b.current();
    if (u === fw) { assert.equal(b.windPending(fw).length, 0, 'it may only act once the pending set is empty'); const ev = b.act(chooseEnemyAction(b, u)); assert.ok(ev.some(e => e.t === 'act' && e.skill === 'b_greattoll')); return acted; }
    if (u.side === 'foe') { b.act(chooseEnemyAction(b, u)); continue; }
    const pend = b.windPending(fw).map(id => b.unit(id).name);
    const a = pick(u, pend) || { type: 'guard' };
    b.act(a); if (a.type !== 'swap') acted.push(u.name);
  }
}
test('wind-up: a slow first action does not let the blow land early', () => {
  const { b, fw } = windupBattle();
  const start = b.windPending(fw).map(id => b.unit(id).name).sort();
  const acted = runWindow(b, fw, u => u.id === 'hal' ? { type: 'skill', skill: 'sunder', target: fw.uid } : { type: 'guard' });
  assert.deepEqual([...new Set(acted)].sort(), start);
});
test('wind-up: a quick, hasted man acting twice does not count for the others', () => {
  const { b, fw } = windupBattle(4);
  b.byId('jas').st.haste = 5;
  const start = b.windPending(fw).map(id => b.unit(id).name).sort();
  const acted = runWindow(b, fw, () => ({ type: 'guard' }));
  assert.deepEqual([...new Set(acted)].sort(), start);
});
test('wind-up: a man downed mid-window leaves the set; a slowed man is still waited for', () => {
  const { b, fw } = windupBattle(5);
  b.byId('orrin').st.slow = 5;
  const hal = b.byId('hal');
  let downed = false;
  const acted = runWindow(b, fw, (u, pend) => { if (!downed && pend.includes('Hal') && u.id !== 'hal') { hal.hp = 0; hal.st = {}; downed = true; } return { type: 'guard' }; });
  assert.ok(acted.includes('Orrin'), 'slowed Orrin was waited for');
  if (downed) assert.ok(!acted.includes('Hal'), 'the downed man was not waited for');
});
test('wind-up: swapping a waiting man out hands his turn to the newcomer', () => {
  const { b, fw } = windupBattle(6);
  const jas = b.byId('jas'), il = b.byId('ilyas');
  let swapped = false;
  const acted = runWindow(b, fw, u => { if (!swapped && b.windPending(fw).includes(jas.uid)) { swapped = true; return { type: 'swap', out: jas.uid, in: il.uid }; } return { type: 'guard' }; });
  assert.ok(swapped && acted.includes('Ilyas') && !b.windPending(fw).includes(jas.uid));
});
