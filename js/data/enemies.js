// Enemies of Seven Bells North. `look` ids are drawn by js/art (drawEnemy).
// Stats are generated from a level and multipliers so the curve can be tuned in one place.

export const TAG_INFO = {
  armored: { name: 'Armored', icon: '⛊', base: 'Physical damage ×0.35 unless armor-breaking. Breaking it leaves the foe open (+25%) for two turns.', answer: 'Hal\'s Sunder breaks it.', who: 'hal' },
  swift: { name: 'Swift', icon: '➶', base: 'Evades 60% of blows — except sure hits.', answer: 'Jas\'s knives never miss.', who: 'jas' },
  warded: { name: 'Warded', icon: '✦', base: 'Physical ×0.4, magic ×1.3. A spell cracks the ward: blades bite fully (+25%) for two turns.', answer: 'Ilyas\'s spells crack it.', who: 'ilyas' },
  airborne: { name: 'Airborne', icon: '⇡', base: 'Melee ×0.5 and often misses; arrows and spells fly true.', answer: 'Lucan\'s bow (×1.5) can ground it.', who: 'lucan' },
  hollow: { name: 'Hollow', icon: '◌', base: 'Everything ×0.6 except Tone ×1.6. A Tone stills it: everyone hits it fully (+25%) for two turns.', answer: 'Orrin\'s Tones are the answer.', who: 'orrin' },
};
for (const t of Object.values(TAG_INFO)) t.desc = `${t.base} ${t.answer}`;

export const ELEM_INFO = {
  flame: { name: 'Flame', icon: '🔥', color: '#ff8a3d' },
  frost: { name: 'Frost', icon: '❄', color: '#9fd8ff' },
  storm: { name: 'Storm', icon: '⚡', color: '#e8e05a' },
  tone: { name: 'Tone', icon: '♪', color: '#f6d58a' },
};

export function mk(lv, o = {}) {
  const m = k => o[k] ?? 1;
  return {
    lv,
    hp: Math.round((36 + lv * 19 + lv * lv * 1.6) * m('hp')),
    str: Math.round((10 + lv * 2.6) * m('str') * (o.boss ? 1.55 : 1)),
    mag: Math.round((10 + lv * 2.6) * m('mag') * (o.boss ? 1.55 : 1)),
    def: Math.round((4 + lv * 1.15) * m('def')),
    res: Math.round((4 + lv * 1.15) * m('res')),
    spd: Math.round((9.5 + lv * 0.55) * m('spd') * (o.boss ? 1.45 : 1)),
    xp: Math.round((8 + lv * 5) * m('xp')),
    coin: Math.round((6 + lv * 2.4) * m('coin')),
  };
}

const E = (name, look, lv, mul, rest) => ({ name, look, ...mk(lv, mul), tags: [], weak: [], resist: [], moves: [['atk_foe', 1]], ...rest });

export const ENEMIES = {
  // ---- Prologue ----
  stray: E('Grey Stray', 'hollow', 1, { hp: 0.8, str: 0.85, def: 0.8, xp: 1.2 }, { tags: ['hollow'], moves: [['e_claw', 1]], desc: 'Someone from the next village. He doesn\'t remember which.' }),
  // ---- Ch1 fens ----
  reedwight: E('Reedwight', 'reedwight', 2, { hp: 1.0 }, { weak: ['flame'], moves: [['e_claw', 3], ['e_rustspit', 1]], drop: { item: 'tonic', chance: 0.3 }, steal: 'tonic', desc: 'Reeds and mud and a grudge.' }),
  boglamp: E('Bog-Lamp', 'boglamp', 2, { hp: 0.55, def: 0.7, spd: 1.35 }, { tags: ['swift'], weak: ['frost'], resist: ['flame'], moves: [['e_flicker', 2], ['e_bogfire', 1]], steal: 'draught', desc: 'A light that leads travellers into deep water.' }),
  mirecrab: E('Mirecrab', 'mirecrab', 3, { hp: 1.05, def: 1.3, spd: 0.8 }, { tags: ['armored'], weak: ['storm'], moves: [['e_claw', 2], ['e_heavy', 1]], drop: { item: 'tonic', chance: 0.4 }, steal: 'balm', desc: 'A shell like a capsized boat.' }),
  wisp: E('Wisp', 'wisp', 2, { hp: 0.6, xp: 1.4 }, { moves: [['e_flicker', 1]], desc: 'An echo of something that once glowed.' }),
  fenwarden: E('The Fen-Warden', 'fenwarden', 5, { hp: 2.55, str: 1.05, def: 1.25, xp: 4, coin: 4, boss: 1 }, {
    tags: ['armored'], weak: ['storm'], boss: true, ai: 'fenwarden', moves: [['b_hammer', 1]], steal: 'bellsalt',
    desc: 'A drowned bell-knight. It still keeps the shrine. It keeps it from everyone.' }),
  // ---- Ch2 Lanthorn ----
  inkmoth: E('Inkmoth', 'inkmoth', 5, { hp: 0.637, spd: 1.1 }, { tags: ['airborne'], weak: ['flame'], moves: [['e_ink', 2], ['e_shush', 1]], steal: 'balm', desc: 'They eat the words off pages. Sometimes off tongues.' }),
  pageghast: E('Pageghast', 'pageghast', 5, { hp: 0.807, res: 0.8 }, { tags: ['warded'], weak: ['flame'], moves: [['e_papercut', 1], ['e_ink', 2]], drop: { item: 'draught', chance: 0.3 }, steal: 'draught', desc: 'A ghost bound into a ledger it never finished.' }),
  lampwraith: E('Lampwraith', 'lampwraith', 6, { hp: 0.51, spd: 1.35, def: 0.7 }, { tags: ['swift'], weak: ['frost'], resist: ['flame'], moves: [['e_flicker', 2], ['e_claw', 1]], steal: 'tonic', desc: 'The canal-lamps\' shadows, gone loose.' }),
  index: E('The Index', 'index', 7, { hp: 5.5, mag: 1.55, res: 1.0, xp: 4, coin: 4, boss: 1 }, {
    tags: ['warded'], weak: ['flame'], resist: ['frost'], boss: true, ai: 'index', moves: [['e_ink', 1]], steal: 'strong_tonic',
    desc: 'The Archive\'s catalogue, grown a will. It files you away.' }),
  // ---- Ch3 Stair ----
  snowkite: E('Snowkite', 'snowkite', 8, { hp: 0.637, spd: 1.15 }, { tags: ['airborne'], weak: ['storm'], resist: ['frost'], moves: [['e_claw', 2], ['e_frostbreath', 1]], steal: 'tonic', desc: 'Rides the updraft off the Stair. Hates bells.' }),
  cairnback: E('Cairnback', 'cairnback', 8, { hp: 0.935, def: 1.35, spd: 0.75 }, { tags: ['armored'], weak: ['flame'], resist: ['frost'], moves: [['e_claw', 2], ['e_heavy', 1]], drop: { item: 'strong_tonic', chance: 0.25 }, steal: 'bellsalt', desc: 'A pile of saints\' cairn-stones that got up and walked.' }),
  choirshade: E('Choirshade', 'choirshade', 9, { hp: 0.722 }, { tags: ['warded'], weak: ['storm'], moves: [['e_icicle', 2], ['e_dirge', 1], ['e_wardself', 1]], steal: 'draught', desc: 'A chorister who sang himself out of his body.' }),
  choirkite: E('The Choir-Kite', 'choirkite', 10, { hp: 3.0, str: 0.92, spd: 1.05, xp: 4, coin: 4, boss: 1 }, {
    tags: ['airborne'], weak: ['storm'], boss: true, ai: 'choirkite', moves: [['b_dive', 1]], steal: 'quick_rope',
    desc: 'A vast bird of torn choir-banners, riding the wind off the Highchoir.' }),
  // ---- Ch4 Hushed lands ----
  hollow: E('Hollow', 'hollow', 11, { hp: 0.383 }, { tags: ['hollow'], moves: [['e_grey', 2], ['e_claw', 2]], steal: 'balm', desc: 'A man who has forgotten what he was. Grey, faceless, patient.' }),
  hollowhound: E('Hollowhound', 'hollowhound', 11, { hp: 0.23, spd: 1.35 }, { tags: ['swift', 'hollow'], moves: [['e_bite', 2]], steal: 'tonic', desc: 'Somebody\'s dog. Nobody\'s dog now.' }),
  stillbell: E('Stillbell', 'stillbell', 12, { hp: 0.595, def: 1.35, spd: 0.75 }, { tags: ['armored', 'hollow'], moves: [['e_heavy', 1], ['e_shatter', 1]], drop: { item: 'bellsalt', chance: 0.3 }, steal: 'bellsalt', desc: 'A cracked bell that walks. It cannot ring. It tries.' }),
  nameless: E('The Nameless', 'nameless', 13, { hp: 1.65, mag: 0.85, xp: 4, coin: 4, boss: 1 }, {
    tags: ['hollow'], deepHollow: true, boss: true, ai: 'nameless', moves: [['b_greyhand', 1]], steal: 'grey_thread',
    desc: 'A tall Hollow in rotted Toll vestments. Hal can\'t stop looking at its hands.' }),
  // ---- Ch5 The Mouth ----
  verger: E('Verger', 'verger', 13, { hp: 1.0, def: 1.3, spd: 0.85 }, { tags: ['armored'], weak: ['storm'], moves: [['e_halberd', 3], ['e_heavy', 1]], drop: { item: 'strong_tonic', chance: 0.25 }, steal: 'tonic', desc: 'A soldier of the Order. He believes he is keeping you safe.' }),
  cantor: E('Cantor', 'cantor', 13, { hp: 0.85 }, { tags: ['warded'], weak: ['frost'], moves: [['e_chant', 2], ['e_mend', 1], ['e_shush', 1]], steal: 'draught', desc: 'An Order chanter. His voice is a wall.' }),
  censer: E('Censer', 'censer', 13, { hp: 0.7, spd: 1.15 }, { tags: ['airborne'], weak: ['frost'], resist: ['flame'], moves: [['e_smoke', 2], ['e_flicker', 1]], steal: 'balm', desc: 'A brass censer swinging on no chain at all.' }),
  ossian: E('Precentor Ossian', 'ossian', 15, { hp: 1.3, mag: 0.95, res: 1.1, xp: 4, coin: 5, boss: 1 }, {
    tags: [], boss: true, ai: 'ossian', moves: [['b_censure', 1]], steal: 'strong_tonic',
    desc: 'Gentle, grandfatherly, sincere. He believes forgetting is mercy.' }),
  firstringer: E('The First Ringer', 'firstringer', 16, { hp: 1.25, mag: 1.12, str: 1.0, xp: 0, coin: 0, boss: 1 }, {
    tags: [], boss: true, ai: 'firstringer', moves: [['b_greytoll', 1]], final: true,
    desc: 'The Hush wearing a voice. A robed shape of grey silence with a bell for a head.' }),
};
