// Merges every script file into one table. Files are imported dynamically so a missing or
// broken chapter never stops the game from booting. Placeholder scenes below keep the game
// playable end-to-end; any scene a writer file defines overrides its placeholder.
// Only list files that exist (a missing file would still be survived, but logs a 404).
export const SCRIPT_FILES = ['ch0', 'ch1', 'ch2', 'ch3', 'ch4', 'ch5', 'camps', 'side',
  'routes_hal', 'routes_jas', 'routes_ilyas', 'routes_lucan', 'routes_none'];

const campScene = (n) => [
  { bg: 'camp' }, { music: 'camp' },
  { nar: 'The fire takes. Somebody puts the kettle on; somebody else complains about it.' },
  { choice: [
    { t: 'Sit with Hal.', aff: { hal: 2 }, if: G => G.party.includes('hal') },
    { t: 'Sit with Jas.', aff: { jas: 2 }, if: G => G.party.includes('jas') },
    { t: 'Sit with Ilyas.', aff: { ilyas: 2 }, if: G => G.party.includes('ilyas') },
    { t: 'Sit with Lucan.', aff: { lucan: 2 + (n >= 3 ? 1 : 0) }, if: G => G.party.includes('lucan') },
    { t: 'Sit alone for a while.' },
  ] },
  { nar: 'The night is long and kind. In the morning the road is still there.' },
];

const bellScene = (n, nextArea, boss, puzzle, card) => [
  { bg: nextArea === 'fens_road' ? 'caldmere_square' : null },
  { music: 'shrine' },
  { nar: `The ${n} Bell hangs in the dark, waiting.` },
  ...(boss ? [{ battle: boss }] : []),
  ...(puzzle ? [{ puzzle, win: 'won' }, { goto: 'ring' }, { label: 'won' }, { nar: 'The phrase comes back true. The bell seems pleased.' }, { give: { tonic: 1 } }, { label: 'ring' }] : []),
  { sfx: 'bigbell' }, { shake: 400 },
  { nar: 'Orrin rings it. The sound goes north ahead of them.' },
  ...(card ? [{ card }] : []),
  { area: nextArea, x: 100 },
];

export const PLACEHOLDERS = {
  prologue_open: [
    { bg: 'caldmere_square' }, { music: 'caldmere' },
    { card: ['Seven Bells North', 'Prologue — Caldmere'] },
    { nar: 'Every thirty years the Hush comes down the Bell Road, and every thirty years the Order sends a man north to meet it.' },
    { say: 'tam', e: 'sad', t: 'They drew your name, Orrin. I\'m sorry. I\'d have drawn mine if they let me.' },
    { say: 'orrin', e: 'wry', t: 'You\'d have rigged it. That\'s what worries me. *Somebody* did.' },
    { say: 'hal', e: 'neutral', t: 'Haldane Brandt, Warden of the Order. I\'m to walk you north, Toll.' },
    { choice: [
      { t: '“Then walk. I\'ll keep up.”', aff: { hal: 1 } },
      { t: '“Do I get a say in any of this?”' },
    ] },
    { say: 'hal', e: 'soft', t: 'Not much of one. I\'m sorry for that.' },
    { area: 'caldmere', x: 160 },
  ],
  cald_tam: [{ say: 'tam', e: 'soft', t: 'Mind your hands on the rope. You only get the ones you\'ve got.' }],
  cald_townsman: [{ say: 'npc', name: 'Townsman', look: 'elder', t: 'Good luck, Toll. We\'ll keep a chair for you. We always do.' }],
  cald_bell: [
    { bg: 'caldmere_square' }, { music: 'shrine' },
    { nar: 'The First Bell. Something grey stirs in the bell-yard.' },
    { battle: 'tut_1' },
    { sfx: 'bigbell' }, { shake: 400 },
    { nar: 'The First Bell rings, and the town goes quiet to listen.' },
    { card: ['Chapter One', 'The Marrow Fens'] },
    { area: 'fens_road', x: 100 },
  ],
  fens_arrive: [
    { say: 'npc', name: 'A voice in the reeds', look: 'bargeman', t: 'You\'ll drown inside an hour without a guide. Lucky you, I\'m cheap.' },
    { join: 'jas' },
    { say: 'jas', e: 'grin', t: 'Jasko Marrow. Jas, if you\'re buying.' },
    { choice: [
      { t: '“We\'re not buying. We\'re hiring.”', aff: { jas: 1 } },
      { t: 'Let Hal do the haggling.', aff: { hal: 1 } },
    ] },
  ],
  fens_bargeman: [{ say: 'npc', name: 'Bargeman', look: 'bargeman', t: 'Fog\'s thick today. Keep your lamp high and your name close.' }],
  camp1: campScene(1), camp2: campScene(2), camp3: campScene(3), camp4: campScene(4), camp5: campScene(5),
  fens_bell: bellScene('Second', 'lanthorn_road', 'boss_fenwarden', 'bell2', ['Chapter Two', 'Lanthorn, the Lamp City']),
  lan_arrive: [{ say: 'ilyas', e: 'wry', t: 'You\'re the Toll. You\'re smaller than the engravings.' }, { join: 'ilyas' }],
  lan_bell: bellScene('Third', 'stair_road', 'boss_index', 'bell3', ['Chapter Three', 'The Stair of Saints']),
  stair_arrive: [{ say: 'lucan', e: 'neutral', t: 'The Highchoir sends its compliments. And me.' }, { join: 'lucan' }],
  stair_bell: bellScene('Fourth', 'hushed_road', 'boss_choirkite', 'bell4', ['Chapter Four', 'The Hushed Lands']),
  hush_arrive: [{ nar: 'Sound thins here. Even footsteps seem to apologise.' }],
  hush_edric: [{ say: 'hal', e: 'hurt', t: 'That one. I know that one. I don\'t know how I know.' }],
  hush_bell: [
    { music: 'shrine' }, { nar: 'The Fifth Bell. Something tall and grey has been waiting a long time.' },
    { battle: 'boss_nameless' },
    { sfx: 'bigbell' },
    { bg: 'camp' }, { music: 'love' },
    { nar: 'That night, the camp is very quiet. Orrin could say what he feels. Or keep it.' },
    { choice: [
      { t: 'Go to Hal.', route: 'hal', if: G => G.aff.hal >= 6, go: 'r_hal' },
      { t: 'Go to Jas.', route: 'jas', if: G => G.aff.jas >= 6, go: 'r_jas' },
      { t: 'Go to Ilyas.', route: 'ilyas', if: G => G.aff.ilyas >= 6, go: 'r_ilyas' },
      { t: 'Go to Lucan.', route: 'lucan', if: G => G.aff.lucan >= 6, go: 'r_lucan' },
      { t: 'Keep your own counsel. Sit with all of them.', go: 'r_none' },
    ] },
    { label: 'r_hal' }, { route: 'hal' }, { goto: 'next' },
    { label: 'r_jas' }, { route: 'jas' }, { goto: 'next' },
    { label: 'r_ilyas' }, { route: 'ilyas' }, { goto: 'next' },
    { label: 'r_lucan' }, { route: 'lucan' }, { goto: 'next' },
    { label: 'r_none' }, { route: 'none' },
    { label: 'next' },
    { card: ['Chapter Five', 'The Mouth'] },
    { area: 'mouth_road', x: 100 },
  ],
  mouth_arrive: [{ nar: 'The road ends where the world opens its mouth.' }],
  mouth_gate: bellScene('Sixth', 'lastbell', null, 'bell6', null),
  last_bell: [
    { music: 'boss' }, { say: 'ossian', e: 'soft', t: 'Forgetting is a mercy, my son. Let me show you.' },
    { battle: 'boss_ossian' }, { battle: 'boss_firstringer' },
    { sfx: 'bigbell' }, { shake: 600 },
    { nar: 'Orrin rings the Last Bell open, and holds the note, and is held.' },
    { music: 'ending' },
    { nar: 'Every name comes home.' },
    { credits: true },
  ],
  demo_end: [{ nar: 'The road goes on — but this is where the bell-founders stopped for the night.' }, { credits: true }],
};

export const SCRIPTS = { ...PLACEHOLDERS };
export const loadedFiles = [];

export const ready = (async () => {
  const mods = await Promise.all(SCRIPT_FILES.map(async f => {
    try { return [f, await import(`./${f}.js`)]; }
    catch (e) { if (!/Failed to fetch|Cannot find|404|Importing a module script failed|error loading/i.test(String(e))) console.warn(`[script] ${f}.js failed to load:`, e); return [f, null]; }
  }));
  for (const [f, m] of mods) {
    if (!m || !m.default) continue;
    loadedFiles.push(f);
    Object.assign(SCRIPTS, m.default);
  }
  return SCRIPTS;
})();
