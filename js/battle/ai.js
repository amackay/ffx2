// Enemy AI (incl. boss scripts) and the auto-battle policy.
import { SKILLS } from '../data/skills.js';
import { ITEMS } from '../data/items.js';

const pickW = (rng, list) => { const tot = list.reduce((a, x) => a + x[1], 0); let r = rng() * tot; for (const x of list) { r -= x[1]; if (r <= 0) return x[0]; } return list[list.length - 1][0]; };

// Spread the pain: no man is picked twice running unless he alone stands (or has Challenge up).
function heroTarget(b, u, prefer = 'any') {
  const hs = b.opp(u); if (!hs.length) return null;
  const taunt = hs.find(h => b.has(h, 'taunt')); if (taunt) return taunt.uid;
  const pool = hs.length > 1 ? hs.filter(h => h.uid !== b.lastFoeTarget) : hs;
  const pick = (prefer === 'low' || b.rng() < 0.2) ? pool.slice().sort((a, c) => a.hp / a.mhp - c.hp / c.mhp)[0] : pool[Math.floor(b.rng() * pool.length)];
  b.lastFoeTarget = pick.uid;
  return pick.uid;
}
function act(b, u, skill, extra = {}) {
  const sk = SKILLS[skill];
  let target = null;
  if (sk.target === 'foe') target = heroTarget(b, u);
  else if (sk.target === 'ally') { const m = b.mates(u).sort((a, c) => a.hp / a.mhp - c.hp / c.mhp)[0]; target = m?.uid; }
  else if (sk.target === 'self') target = u.uid;
  return { type: 'skill', skill, target, ...extra };
}

const OSSIAN_LINES = [
  '"I remember every one of them, my son, so that you need not."',
  '"Aldo sang off-key. Tobiah was afraid of horses. I carry them all. Let me carry you."',
  '"I am not angry with you. I was never angry with any of them."',
  '"Forgetting is a mercy. I have watched what remembering does to fathers."',
  '"Put down the rope, my son. I will hold your name. I always have."',
  '"After the Grey Summer, this country could not stand for grief. I will not let it fall again."',
]

export function chooseEnemyAction(b, u) {
  const n = u.mem.n = (u.mem.n ?? -1) + 1;
  // a wind-up always resolves on the foe's very next action
  if (b.has(u, 'windup') && u.mem.windNext) return act(b, u, u.mem.windNext, u.ai === 'ossian' ? { say: OSSIAN_LINES[n % OSSIAN_LINES.length] } : {});
  switch (u.ai) {
    case 'fenwarden': {
      if (b.has(u, 'windup')) return act(b, u, 'b_greattoll');
      // hammer → winds up → GREAT TOLL → rust spit → … (telegraph comes early so everyone learns it)
      const k = n % 4;
      if (k === 1) return act(b, u, 'b_windup');
      return act(b, u, k === 3 ? 'e_rustspit' : 'b_hammer');
    }
    case 'index': {
      const k = (u.mem.k = (u.mem.k ?? -1) + 1) % 4; // its own cycle (wind-up resolutions don't use a slot)
      if (k === 0 && n === 0) { u.mem.k = 0; } // opens with a Card Storm wind-up
      if (k === 3) return act(b, u, 'b_reshelve');
      if (k === 1) {
        const last = b.unit(b.lastHeroActor);
        const t = last && b.inPlay(last) ? last.uid : heroTarget(b, u);
        return { type: 'skill', skill: 'b_catalogue', target: t, say: last ? `The Index catalogues ${last.name} — he acted last, so it files him away: Hushed, no skills for a while.` : null };
      }
      return act(b, u, k === 0 ? 'b_riffle' : 'e_ink');
    }
    case 'choirkite': {
      if (b.has(u, 'grounded')) return act(b, u, 'e_claw');
      if (b.has(u, 'windup')) return act(b, u, 'b_stoop');
      const k = n % 4;
      return act(b, u, k === 1 ? 'b_climb' : k === 3 ? 'b_gust' : 'b_dive');
    }
    case 'nameless': {
      const k = n % 4;
      if (k === 2) return act(b, u, 'b_forget');
      return act(b, u, k === 1 ? 'b_echo' : 'b_greyhand');
    }
    case 'ossian': {
      const censers = b.livingFoes().filter(f => f.mem.summoned === u.uid).length;
      const say = n % 2 === 0 ? OSSIAN_LINES[(n / 2) % OSSIAN_LINES.length] : null;
      if ((n === 1 || n % 9 === 1) && censers === 0) return act(b, u, 'b_summon', { say });
      if (u.hp < u.mhp * 0.6 && !u.mem.healedRecently && n % 3 === 0) { u.mem.healedRecently = 3; return act(b, u, 'b_benediction', { say }); }
      if (u.mem.healedRecently) u.mem.healedRecently--;
      if (b.has(u, 'windup')) return act(b, u, 'b_mercy', { say });
      if (n === 2 || n % 5 === 3) return act(b, u, 'b_lift', { say });
      const k = n % 3;
      return act(b, u, k === 0 ? 'b_sermon' : k === 1 ? 'b_censure' : 'b_litany', { say });
    }
    case 'firstringer': {
      if (u.mem.forceGather) { u.mem.forceGather = false; return act(b, u, 'b_gather'); }
      const marked = b.heroes().some(h => b.unitAlive(h) && b.has(h, 'unnamed'));
      if (u.mem.markAt != null && n - u.mem.markAt >= 2) { u.mem.markAt = null; return act(b, u, 'b_ringout'); }
      const p2 = !!u.mem.phase2;
      const k = (u.mem.k = (u.mem.k ?? -1) + 1) % 5;
      if (!p2 && k === 2 && !marked && u.mem.markAt == null) {
        const t = heroTarget(b, u); const h = b.unit(t);
        u.mem.markAt = n;
        return { type: 'skill', skill: 'b_unname', target: t, say: h ? `The Ringer turns its bell toward ${h.name}. It is forgetting him. Cleanse the mark, or have Hal Stand Before him — before it tolls again.` : null };
      }
      if (p2) return act(b, u, k === 1 ? 'b_breath' : k === 3 ? 'b_gather' : 'b_greytoll');
      return act(b, u, k === 0 ? 'b_breath' : 'b_greytoll');
    }
  }
  // summoned censers swing their incense over the Precentor (heal + Ward) — knock them out of the air
  if (u.mem.summoned) {
    const lord = b.unit(u.mem.summoned);
    if (lord && b.unitAlive(lord) && (lord.hp < lord.mhp * 0.95 || !b.has(lord, 'ward')) && n % 2 === 0) return { type: 'skill', skill: 'e_incense', target: lord.uid };
  }
  // generic
  let skill = pickW(b.rng, u.moves);
  const sk = SKILLS[skill];
  if (sk.target === 'ally' && !b.mates(u).some(m => m.hp < m.mhp * 0.6)) skill = u.moves.find(m => SKILLS[m[0]].target !== 'ally' && SKILLS[m[0]].target !== 'self')?.[0] || 'atk_foe';
  if (sk.target === 'self' && b.has(u, 'ward')) skill = u.moves.find(m => SKILLS[m[0]].target === 'foe' || SKILLS[m[0]].target === 'foes')?.[0] || 'atk_foe';
  return act(b, u, skill);
}

// ---------- auto-battle policy ----------
const OFFENSE = new Set(['phys', 'mag']);

// Expected value per tick of the best offensive option, and the option itself.
export function bestOffense(b, u) {
  const L = b.legalActions(u); if (!L) return { value: 0, action: { type: 'guard' } };
  const foes = b.livingFoes().filter(f => f.active);
  const opts = [{ type: 'attack', id: u.attack }];
  for (const s of L.skills) if (s.usable && OFFENSE.has(SKILLS[s.id].kind) && !SKILLS[s.id].finale) opts.push({ type: 'skill', id: s.id });
  let best = { value: 0, action: { type: 'attack', target: foes[0]?.uid } };
  const mpFrac = u.mmp ? u.mp / u.mmp : 1;
  for (const o of opts) {
    const sk = SKILLS[o.id];
    const delay = b.delayOf(u, sk.rank || 3);
    let mpw = 1;
    if (sk.mp) mpw = mpFrac > 0.5 ? 0.97 : mpFrac > 0.25 ? 0.85 : 0.7;
    if (sk.target === 'foes') {
      let tot = 0; for (const f of foes) tot += Math.min(f.hp, b.expect(u, f, sk).dmg);
      const v = tot / delay * mpw;
      if (v > best.value) best = { value: v, action: { type: o.type, skill: o.type === 'skill' ? o.id : undefined, target: 'all' } };
    } else {
      for (const f of foes) {
        let d = Math.min(f.hp, b.expect(u, f, sk).dmg);
        if (sk.delay) d *= 1.15;
        if (sk.ground && f.tags.includes('airborne') && !b.has(f, 'grounded')) d *= 1.6;
        if (d >= f.hp) d *= 1.25; // kills are worth it
        const v = d / delay * mpw;
        if (v > best.value) best = { value: v, action: { type: o.type, skill: o.type === 'skill' ? o.id : undefined, target: f.uid } };
      }
    }
  }
  return best;
}

function healOptions(b, u) {
  const L = b.legalActions(u);
  return L.skills.filter(s => s.usable && SKILLS[s.id].kind === 'heal').map(s => s.id);
}

export function chooseAutoAction(b, u) {
  u = u || b.current();
  const L = b.legalActions(u);
  const line = b.activeHeroes();
  const H = line.filter(h => b.unitAlive(h));
  const D = line.filter(h => !b.unitAlive(h));
  const foes = b.livingFoes();
  const boss = foes.find(f => f.boss);
  const reserves = b.reserves().filter(r => b.unitAlive(r));
  const inv = b.inv;
  const hasItem = id => (inv[id] || 0) > 0;
  b.autoMem = b.autoMem || { swapTurn: -1, swaps: 0 };

  // 0. the finale
  const open = L.skills.find(s => s.id === 'peal_open' && s.usable);
  if (open) return { type: 'skill', skill: 'peal_open', target: 'all' };
  if (b.finale && !b.usedFinale && u.id !== 'orrin') {
    const o = b.reserves().find(r => r.id === 'orrin' && b.unitAlive(r));
    if (o && b.autoMem.swapTurn !== b.turn) { b.autoMem.swapTurn = b.turn; return { type: 'swap', out: u.uid, in: o.uid }; }
  }

  // 1. clear fallen men off the line (free)
  if (D.length && reserves.length && b.autoMem.swapTurn !== b.turn + 0.5) {
    const canRaise = H.some(h => h.id === 'lucan' && h.skills.includes('raise') && h.mp >= 10 && !b.has(h, 'hushed'));
    if (!canRaise || D.length > 1) {
      const r = bestReserve(b, reserves);
      b.autoMem.swapTurn = b.turn + 0.5;
      return { type: 'swap', out: D[0].uid, in: r.uid };
    }
  }

  // 2. Duet / Resonance
  if (L.duet && L.duet.usable && (boss || foes.reduce((a, f) => a + f.hp, 0) > u.mhp * 1.5)) return { type: 'duet', target: 'all' };
  const lowest = H.slice().sort((a, c) => a.hp / a.mhp - c.hp / c.mhp)[0];
  const lowR = lowest ? lowest.hp / lowest.mhp : 1;
  if (L.res && L.res.usable) {
    if (u.id === 'lucan') { if (D.length || lowR < 0.5 || H.filter(h => h.hp < h.mhp * 0.6).length >= 2) return { type: 'res', target: 'all' }; }
    else if (boss || foes.reduce((a, f) => a + f.hp, 0) > u.mhp) {
      const sk = SKILLS[u.resMove];
      const t = sk.target === 'foe' ? (boss || foes.slice().sort((a, c) => c.hp - a.hp)[0]).uid : 'all';
      return { type: 'res', target: t };
    }
  }

  // 3. the Unname mark
  const marked = H.find(h => b.has(h, 'unnamed'));
  if (marked) {
    if (L.skills.find(s => s.id === 'cleanse' && s.usable)) return { type: 'skill', skill: 'cleanse', target: marked.uid };
    if (hasItem('balm')) return { type: 'item', item: 'balm', target: marked.uid };
    if (u.id === 'hal' && L.skills.find(s => s.id === 'cover' && s.usable)) return { type: 'skill', skill: 'cover', target: u.uid };
  }

  // 4. revive
  if (D.length) {
    if (L.skills.find(s => s.id === 'raise' && s.usable)) return { type: 'skill', skill: 'raise', target: D[0].uid };
    if (hasItem('bellsalt') && (boss || H.length === 1)) return { type: 'item', item: 'bellsalt', target: D[0].uid };
  }

  // 5. heal
  const threshold = boss ? 0.5 : 0.38;
  if (lowest && lowR < threshold) {
    const heals = healOptions(b, u);
    const many = H.filter(h => h.hp < h.mhp * 0.6).length >= 2;
    if (many && heals.includes('psalm')) return { type: 'skill', skill: 'psalm', target: 'all' };
    if (heals.includes('hymn')) return { type: 'skill', skill: 'hymn', target: lowest.uid };
    if (heals.includes('mend') && (lowR < 0.3 || !H.some(h => h.id === 'lucan'))) return { type: 'skill', skill: 'mend', target: lowest.uid };
    if (lowR < 0.28 && hasItem('strong_tonic')) return { type: 'item', item: 'strong_tonic', target: lowest.uid };
    if (lowR < 0.28 && hasItem('tonic') && (lowest === u || !H.some(h => h.id === 'lucan' && h !== u))) return { type: 'item', item: 'tonic', target: lowest.uid };
  }

  // 6. telegraphed blows
  const winding = foes.find(f => b.has(f, 'windup'));
  if (winding) {
    const hal = H.find(h => h.id === 'hal');
    if (u.id === 'hal' && L.skills.find(s => s.id === 'cover' && s.usable)) return { type: 'skill', skill: 'cover', target: u.uid };
    if (!(hal && b.has(hal, 'cover'))) {
      const q = b.queue(8).map(x => x.uid);
      const halFirst = hal && q.indexOf(hal.uid) > -1 && q.indexOf(hal.uid) < q.indexOf(winding.uid);
      if (!halFirst) return { type: 'guard' };
    }
  }

  // 7. MP top-up for casters
  if (u.mmp >= 20 && u.mp < u.mmp * 0.2 && (u.id === 'ilyas' || u.id === 'orrin' || u.id === 'lucan')) {
    if (L.skills.find(s => s.id === 'focus' && s.usable)) return { type: 'skill', skill: 'focus', target: u.uid };
    if (hasItem('draught') && (boss || u.mp < 6)) return { type: 'item', item: 'draught', target: u.uid };
  }

  // 8. swap for the matchup (free; incoming acts now)
  const mine = bestOffense(b, u);
  if (reserves.length && b.autoMem.swapTurn !== b.turn && !(u.id === 'lucan' && lowR < 0.6) && !(u.id === 'orrin' && b.finale)) {
    let bestR = null, bestV = 0;
    for (const r of reserves) { const v = bestOffense(b, r).value * (r.hp / r.mhp < 0.35 ? 0.4 : 1); if (v > bestV) { bestV = v; bestR = r; } }
    const needHealer = H.some(h => h.hp < h.mhp * 0.5) && !H.some(h => h.id === 'lucan');
    const lucanR = reserves.find(r => r.id === 'lucan');
    if (needHealer && lucanR && u.id !== 'orrin') { b.autoMem.swapTurn = b.turn; return { type: 'swap', out: u.uid, in: lucanR.uid }; }
    if (bestR && bestV > mine.value * 1.45 + 0.05) { b.autoMem.swapTurn = b.turn; return { type: 'swap', out: u.uid, in: bestR.uid }; }
  }

  // 9. support
  if (boss) {
    if (u.id === 'orrin') {
      const q = L.skills.find(s => s.id === 'quicken' && s.usable);
      const target = H.filter(h => h !== u && !b.has(h, 'haste')).sort((a, c) => bestOffense(b, c).value - bestOffense(b, a).value)[0];
      if (q && target && u.mp >= 10 && bestOffense(b, target).value > bestOffense(b, u).value * 1.3) return { type: 'skill', skill: 'quicken', target: target.uid };
      const ch = L.skills.find(s => s.id === 'chorus' && s.usable);
      if (ch && H.filter(h => h.hp < h.mhp * 0.75 && !b.has(h, 'regen')).length >= 2) return { type: 'skill', skill: 'chorus', target: 'all' };
    }
    if (u.id === 'hal' && L.skills.find(s => s.id === 'provoke' && s.usable) && !b.has(u, 'taunt') && u.hp > u.mhp * 0.6 && b.rng() < 0.35) return { type: 'skill', skill: 'provoke', target: u.uid };
    if (u.id === 'lucan' && lowR < 0.7) { const heals = healOptions(b, u); if (heals.includes('hymn')) return { type: 'skill', skill: 'hymn', target: lowest.uid }; }
  }

  // 10. steal on regular fights, once, if cheap
  if (u.id === 'jas' && !boss) {
    const t = foes.find(f => f.steal && !f.mem.stolen && f.hp > f.mhp * 0.5);
    if (t && b.rng() < 0.3) return { type: 'skill', skill: 'steal', target: t.uid };
  }

  return mine.action;
}

function bestReserve(b, reserves) {
  return reserves.slice().sort((a, c) => (bestOffense(b, c).value * (c.hp / c.mhp)) - (bestOffense(b, a).value * (a.hp / a.mhp)))[0];
}

void ITEMS;

// A competent-but-not-optimal human, for balance sims: knows the matchups, heals around 35%, guards the
// telegraphed blow, uses Resonance when full; never swaps for matchups, never uses Duets/Cover cleverly,
// and a quarter of the time just takes a plain Attack.
export function chooseManualAction(b, u) {
  u = u || b.current();
  const L = b.legalActions(u);
  const H = b.activeHeroes().filter(h => b.unitAlive(h)), D = b.activeHeroes().filter(h => !b.unitAlive(h));
  const foes = b.livingFoes(); const inv = b.inv; const has = id => (inv[id] || 0) > 0;
  const open = L.skills.find(s => s.id === 'peal_open' && s.usable); if (open) return { type: 'skill', skill: 'peal_open', target: 'all' };
  if (D.length) { const r = b.reserves().find(x => b.unitAlive(x)); if (r && !H.some(h => h.id === 'lucan')) return { type: 'swap', out: D[0].uid, in: r.uid }; }
  const low = H.slice().sort((a, c) => a.hp / a.mhp - c.hp / c.mhp)[0];
  if (D.length && L.skills.find(s => s.id === 'raise' && s.usable)) return { type: 'skill', skill: 'raise', target: D[0].uid };
  if (D.length && has('bellsalt')) return { type: 'item', item: 'bellsalt', target: D[0].uid };
  const marked = H.find(h => b.has(h, 'unnamed'));
  if (marked && L.skills.find(s => s.id === 'cleanse' && s.usable)) return { type: 'skill', skill: 'cleanse', target: marked.uid };
  if (marked && has('balm')) return { type: 'item', item: 'balm', target: marked.uid };
  if (low && low.hp < low.mhp * 0.35) {
    for (const h of ['hymn', 'mend']) if (L.skills.find(s => s.id === h && s.usable)) return { type: 'skill', skill: h, target: low.uid };
    if (has('tonic')) return { type: 'item', item: 'tonic', target: low.uid };
  }
  if (foes.some(f => b.has(f, 'windup'))) return { type: 'guard' };
  // follows the intro's advice once: bring in the man who answers the boss's tag
  const boss = foes.find(f => f.boss);
  if (boss && !b.manualSwapped) {
    const ans = { armored: 'hal', swift: 'jas', warded: 'ilyas', airborne: 'lucan', hollow: 'orrin' };
    const need = boss.tags.map(t => ans[t]).find(id => id && !H.some(h => h.id === id));
    const r = need && b.reserves().find(x => x.id === need && b.unitAlive(x));
    if (r && u.id !== 'orrin') { b.manualSwapped = true; return { type: 'swap', out: u.uid, in: r.uid }; }
  }
  if (L.res && L.res.usable) return { type: 'res', target: (foes[0] || {}).uid || 'all' };
  if (b.rng() < 0.25) return { type: 'attack', target: foes[Math.floor(b.rng() * foes.length)]?.uid };
  return bestOffense(b, u).action;
}

// A naive player: plain Attack on the first foe, a Tonic when someone is very low, nothing else.
export function chooseNaiveAction(b, u) {
  u = u || b.current();
  const H = b.activeHeroes().filter(h => b.unitAlive(h));
  const low = H.slice().sort((a, c) => a.hp / a.mhp - c.hp / c.mhp)[0];
  if (low && low.hp < low.mhp * 0.3 && (b.inv.tonic || 0) > 0) return { type: 'item', item: 'tonic', target: low.uid };
  const D = b.activeHeroes().filter(h => !b.unitAlive(h)); const r = b.reserves().find(x => b.unitAlive(x));
  if (D.length && r) return { type: 'swap', out: D[0].uid, in: r.uid };
  const f = b.livingFoes()[0];
  return { type: 'attack', target: f?.uid };
}

// A casual player: uses his men's skills at random (no matchup reasoning), heals when someone is low,
// never guards a telegraph, never swaps for a matchup.
export function chooseCasualAction(b, u) {
  u = u || b.current();
  const L = b.legalActions(u);
  const H = b.activeHeroes().filter(h => b.unitAlive(h)), D = b.activeHeroes().filter(h => !b.unitAlive(h));
  const low = H.slice().sort((a, c) => a.hp / a.mhp - c.hp / c.mhp)[0];
  const r = b.reserves().find(x => b.unitAlive(x));
  if (D.length && r) return { type: 'swap', out: D[0].uid, in: r.uid };
  if (D.length && L.skills.find(s => s.id === 'raise' && s.usable)) return { type: 'skill', skill: 'raise', target: D[0].uid };
  if (low && low.hp < low.mhp * 0.35) {
    for (const h of ['hymn', 'psalm', 'mend']) if (L.skills.find(s => s.id === h && s.usable)) return { type: 'skill', skill: h, target: SKILLS[h].target === 'allies' ? 'all' : low.uid };
    if ((b.inv.tonic || 0) > 0) return { type: 'item', item: 'tonic', target: low.uid };
  }
  if (L.res && L.res.usable) return { type: 'res', target: (b.livingFoes()[0] || {}).uid };
  const foes = b.livingFoes(); const f = foes[Math.floor(b.rng() * foes.length)];
  const openP = L.skills.find(s => s.id === 'peal_open' && s.usable); if (openP) return { type: 'skill', skill: 'peal_open', target: 'all' };
  if (b.finale && !b.usedFinale && foes.some(x => x.ai === 'firstringer' && x.hp <= 1)) return { type: 'guard' };
  const dmg = L.skills.filter(s => s.usable && ['phys', 'mag'].includes(SKILLS[s.id].kind) && !SKILLS[s.id].finale);
  if (dmg.length && b.rng() < 0.5) { const s = dmg[Math.floor(b.rng() * dmg.length)]; return { type: 'skill', skill: s.id, target: SKILLS[s.id].target === 'foes' ? 'all' : f?.uid }; }
  const open = L.skills.find(s => s.id === 'peal_open' && s.usable); if (open && b.rng() < 0.5) return { type: 'skill', skill: 'peal_open', target: 'all' };
  return { type: 'attack', target: f?.uid };
}
