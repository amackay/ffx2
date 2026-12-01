// Heroes of Seven Bells North. Battle-owned data + progression helpers used by spine menus.
import { ITEMS } from './items.js';
import { SKILLS } from './skills.js';
import { allNodes } from './carillon.js';

export const HERO_IDS = ['orrin', 'hal', 'jas', 'ilyas', 'lucan'];

export const CHARS = {
  orrin: {
    name: 'Orrin', age: 26, role: 'The Toll — Tones & support · 26', color: '#d08a4a',
    blurb: 'Rings pure Tones: the only clean damage against Hollows. Buffs and heals the line. Learns a Peal at every bell.',
    base: { hp: 112, mp: 28, str: 9, mag: 11, def: 7, res: 8, spd: 11 },
    growth: { hp: 17, mp: 3, str: 1.3, mag: 1.9, def: 1.1, res: 1.3, spd: 0.45 },
    attack: 'atk_hammer', skills: ['tone_strike', 'mend', 'quicken'], weapon: 'hammer_1',
    resName: 'Carry the Note', resMove: 'res_orrin', resRule: 'Fills when his companions act, and when he sings for them.',
  },
  hal: {
    name: 'Hal', age: 34, role: 'Warden — vanguard · 34', color: '#8ea3c0',
    blurb: 'The wall. Sunder breaks armored foes; Stand Before takes blows meant for others.',
    base: { hp: 165, mp: 10, str: 12, mag: 4, def: 12, res: 6, spd: 8 },
    growth: { hp: 25, mp: 1.2, str: 1.9, mag: 0.4, def: 1.6, res: 0.9, spd: 0.35 },
    attack: 'atk_warhammer', skills: ['sunder', 'cover'], weapon: 'warhammer_1',
    resName: 'Anvil Fall', resMove: 'res_hal', resRule: 'Fills when he takes damage — faster while he stands before others.',
  },
  jas: {
    name: 'Jas', age: 27, role: 'Smuggler — knives · 27', color: '#d0493b',
    blurb: 'Fastest man on the road. His knives never miss swift foes. Steals, and Trips enemies back down the queue.',
    base: { hp: 104, mp: 14, str: 11, mag: 5, def: 7, res: 6, spd: 16 },
    growth: { hp: 15, mp: 1.6, str: 1.7, mag: 0.5, def: 1.0, res: 0.9, spd: 0.7 },
    attack: 'atk_knives', skills: ['steal', 'trip'], weapon: 'knives_1',
    resName: 'Ledger Closed', resMove: 'res_jas', resRule: 'Fills every time he acts, dodges, or lifts something.',
  },
  ilyas: {
    name: 'Ilyas', age: 30, role: 'Archivist — elements · 30', color: '#6a6fd0',
    blurb: 'Flame, frost and storm. Cracks warded foes; finds every weakness.',
    base: { hp: 92, mp: 34, str: 6, mag: 14, def: 5, res: 11, spd: 10 },
    growth: { hp: 13, mp: 3.6, str: 0.6, mag: 2.3, def: 0.8, res: 1.6, spd: 0.45 },
    attack: 'atk_staff', skills: ['cinder', 'rime', 'spark'], weapon: 'staff_1',
    resName: 'Errata', resMove: 'res_ilyas', resRule: 'Fills when he hits a weakness.',
  },
  lucan: {
    name: 'Lucan', age: 27, role: 'First Voice — bow & hymns · 27', color: '#e8d48a',
    blurb: 'Heals, revives and cleanses. His bow drops airborne foes and grounds them.',
    base: { hp: 112, mp: 28, str: 11, mag: 10, def: 8, res: 10, spd: 12 },
    growth: { hp: 16, mp: 2.8, str: 1.6, mag: 1.6, def: 1.1, res: 1.4, spd: 0.5 },
    attack: 'atk_bow', skills: ['hymn', 'psalm', 'cleanse', 'raise', 'pin'], weapon: 'bow_1',
    resName: 'Gloria', resMove: 'res_lucan', resRule: 'Fills when he heals, and when he lands a critical shot.',
  },
};

export const MAX_LV = 30;
export function xpToNext(lv) { return Math.round(16 + 12 * Math.pow(lv, 1.65)); }

export function initChar(id, lv = 1) {
  const C = CHARS[id];
  const c = { lv: Math.max(1, Math.min(MAX_LV, lv | 0)), xp: 0, chimes: Math.max(0, (lv | 0) - 1), nodes: [], learned: [], hp: null, mp: null, weapon: C.weapon, charm: null, res: 0 };
  const G = { chars: { [id]: c } };
  const s = computeStats(id, G); c.hp = s.mhp; c.mp = s.mmp;
  return c;
}

// Level for a man joining now: near the party average (slightly under, never below 1).
export function joinLevel(G) {
  const lvs = (G.party || []).map(p => G.chars[p]?.lv).filter(Boolean);
  if (!lvs.length) return 1;
  return Math.max(1, Math.round(lvs.reduce((a, b) => a + b, 0) / lvs.length));
}

export function computeStats(id, G) {
  const C = CHARS[id], c = G.chars[id] || {}; const lv = c.lv || 1;
  const s = {}; for (const k of Object.keys(C.base)) s[k] = C.base[k] + C.growth[k] * (lv - 1);
  const add = st => { for (const [k, v] of Object.entries(st || {})) s[k] = (s[k] || 0) + v; };
  const skills = [...C.skills];
  const nodes = new Set(c.nodes || []);
  for (const n of allNodes(id)) if (nodes.has(n.id)) { add(n.stat); if (n.skill && !skills.includes(n.skill)) skills.push(n.skill); }
  for (const sk of (c.learned || [])) if (SKILLS[sk] && !skills.includes(sk)) skills.push(sk);
  const w = ITEMS[c.weapon]; if (w) add(w.stats);
  const ch = ITEMS[c.charm]; if (ch) add(ch.stats);
  const out = {
    mhp: Math.round((s.hp) * (1 + (s.hpPct || 0) / 100)), mmp: Math.round(s.mp),
    str: Math.round(s.str), mag: Math.round(s.mag), def: Math.round(s.def), res: Math.round(s.res), spd: Math.round(s.spd),
    magPct: s.magPct || 0, crit: s.crit || 0, skills, attack: C.attack,
    effects: ch?.effect ? [ch.effect] : [],
  };
  return out;
}

export function learnSkill(G, id, skill) {
  const c = G.chars[id]; if (!c) return false;
  c.learned = c.learned || []; if (!c.learned.includes(skill)) c.learned.push(skill);
  return true;
}

// Every joined man shares the xp (the whole company walks the road together).
export function grantXp(G, xp) {
  const ups = [];
  for (const id of (G.party || [])) {
    const c = G.chars[id]; if (!c) continue;
    c.xp = (c.xp || 0) + xp;
    while (c.lv < MAX_LV && c.xp >= xpToNext(c.lv)) {
      const before = computeStats(id, G);
      c.xp -= xpToNext(c.lv); c.lv++; c.chimes = (c.chimes || 0) + 1;
      const after = computeStats(id, G);
      c.hp = Math.min(after.mhp, (c.hp ?? before.mhp) + (after.mhp - before.mhp));
      c.mp = Math.min(after.mmp, (c.mp ?? before.mmp) + (after.mmp - before.mmp));
      ups.push({ id, lv: c.lv });
    }
  }
  return ups;
}

export function grantChimes(G, n) { for (const id of (G.party || [])) if (G.chars[id]) G.chars[id].chimes = (G.chars[id].chimes || 0) + n; }

// Field use of an item. Returns true if consumed.
export function useItem(G, itemId, charId) {
  const it = ITEMS[itemId], c = G.chars[charId];
  if (!it || it.type !== 'consumable' || !c || !(G.inv?.[itemId] > 0)) return false;
  const s = computeStats(charId, G);
  let used = false;
  if (it.revive && c.hp <= 0) { c.hp = Math.round(s.mhp * it.revive); used = true; }
  else if (c.hp > 0) {
    if (it.heal && c.hp < s.mhp) { c.hp = Math.min(s.mhp, c.hp + Math.round(s.mhp * it.heal)); used = true; }
    if (it.mpHeal && c.mp < s.mmp) { c.mp = Math.min(s.mmp, c.mp + Math.round(s.mmp * it.mpHeal)); used = true; }
  }
  if (used) { G.inv[itemId]--; if (G.inv[itemId] <= 0) delete G.inv[itemId]; }
  return used;
}

// Equip a weapon/charm from inventory (swaps the old one back into the bag). itemId null unequips a charm.
export function equip(G, charId, itemId) {
  const c = G.chars[charId]; if (!c) return false;
  G.inv = G.inv || {};
  if (itemId == null) { if (c.charm) { G.inv[c.charm] = (G.inv[c.charm] || 0) + 1; c.charm = null; } return true; }
  const it = ITEMS[itemId]; if (!it || !(G.inv[itemId] > 0)) return false;
  const slot = it.type === 'weapon' ? 'weapon' : it.type === 'charm' ? 'charm' : null;
  if (!slot || (slot === 'weapon' && it.for !== charId)) return false;
  const old = c[slot];
  G.inv[itemId]--; if (G.inv[itemId] <= 0) delete G.inv[itemId];
  if (old) G.inv[old] = (G.inv[old] || 0) + 1;
  c[slot] = itemId;
  const s = computeStats(charId, G); c.hp = Math.min(c.hp ?? s.mhp, s.mhp); c.mp = Math.min(c.mp ?? s.mmp, s.mmp);
  return true;
}

export function fullHeal(G) {
  for (const id of (G.party || [])) { const c = G.chars[id]; if (!c) continue; const s = computeStats(id, G); c.hp = s.mhp; c.mp = s.mmp; }
}
