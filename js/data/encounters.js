// Encounters. ENCOUNTERS[id] = {enemies:[enemyId], backdrop, music, boss?, intro?, outro?, teach?, bonusChimes?, chapter}
// `teach` is the matchup this fight rewards (shown as a first-time hint line).

export const ENCOUNTERS = {
  tut_1: { chapter: 0, enemies: ['stray', 'stray'], backdrop: 'caldmere', music: 'battle',
    intro: 'Grey Strays. They flinch from a true note — try Orrin\'s Tone.', teach: 'hollow' },

  fens_1: { chapter: 1, enemies: ['reedwight', 'boglamp', 'reedwight'], backdrop: 'fens', music: 'battle',
    intro: 'The Bog-Lamp is Swift: blows slide off it. Jas\'s knives never miss.', teach: 'swift' },
  fens_2: { chapter: 1, enemies: ['mirecrab', 'reedwight'], backdrop: 'fens', music: 'battle',
    intro: 'A Mirecrab: Armored. Hal\'s Sunder goes straight through.', teach: 'armored' },
  fens_3: { chapter: 1, enemies: ['boglamp', 'mirecrab', 'boglamp'], backdrop: 'fens', music: 'battle', teach: 'mixed' },
  fens_echo: { chapter: 1, enemies: ['wisp', 'wisp'], backdrop: 'fens', music: 'battle', echo: true },
  boss_fenwarden: { chapter: 1, enemies: ['fenwarden'], backdrop: 'fens_shrine', music: 'boss', boss: true, bonusChimes: 2,
    intro: 'The Fen-Warden bars the Second Bell. Watch it wind up — Guard, or let Hal stand before you.',
    outro: 'The drowned knight kneels, and is still. The Second Bell is free.' },

  lan_1: { chapter: 2, enemies: ['pageghast', 'pageghast'], backdrop: 'lanthorn', music: 'battle',
    intro: 'Pageghasts are Warded: blades barely bite, but spells crack them open.', teach: 'warded' },
  lan_2: { chapter: 2, enemies: ['lampwraith', 'inkmoth', 'lampwraith'], backdrop: 'lanthorn', music: 'battle', teach: 'swift' },
  lan_3: { chapter: 2, enemies: ['pageghast', 'inkmoth', 'lampwraith'], backdrop: 'archive', music: 'battle', teach: 'mixed' },
  lan_echo: { chapter: 2, enemies: ['wisp', 'inkmoth'], backdrop: 'lanthorn', music: 'battle', echo: true },
  boss_index: { chapter: 2, enemies: ['index'], backdrop: 'archive', music: 'boss', boss: true, bonusChimes: 2,
    intro: 'The Index catalogues whoever acts last — and re-shelves its weakness. Read the tag before you cast.',
    outro: 'Ten thousand cards drift down like snow. Somewhere beneath them, the Third Bell hums.' },

  stair_1: { chapter: 3, enemies: ['snowkite', 'snowkite'], backdrop: 'stair', music: 'battle',
    intro: 'Snowkites are Airborne: hammers swing at air. Arrows and spells bring them down.', teach: 'airborne' },
  stair_2: { chapter: 3, enemies: ['cairnback', 'choirshade'], backdrop: 'stair', music: 'battle', teach: 'mixed' },
  stair_3: { chapter: 3, enemies: ['snowkite', 'cairnback', 'choirshade'], backdrop: 'highchoir', music: 'battle', teach: 'mixed' },
  stair_echo: { chapter: 3, enemies: ['wisp', 'snowkite'], backdrop: 'stair', music: 'battle', echo: true },
  boss_choirkite: { chapter: 3, enemies: ['choirkite'], backdrop: 'highchoir', music: 'boss', boss: true, bonusChimes: 2,
    intro: 'The Choir-Kite rides the wind. Arrows can pin it to the ground — then hit it with everything.',
    outro: 'The banners fold. The wind drops. Lucan lowers his bow, and doesn\'t look at anyone.' },

  hush_1: { chapter: 4, enemies: ['hollow', 'hollow', 'hollow'], backdrop: 'hushed', music: 'battle',
    intro: 'Hollows. Only a true Tone bites deep. Keep Orrin on the line.', teach: 'hollow' },
  hush_2: { chapter: 4, enemies: ['hollowhound', 'hollow', 'hollowhound'], backdrop: 'hushed', music: 'battle', teach: 'mixed' },
  hush_3: { chapter: 4, enemies: ['stillbell', 'hollowhound'], backdrop: 'hushed', music: 'battle', teach: 'mixed' },
  hush_echo: { chapter: 4, enemies: ['wisp', 'hollow'], backdrop: 'hushed', music: 'battle', echo: true },
  boss_nameless: { chapter: 4, enemies: ['nameless'], backdrop: 'hushed', music: 'boss', boss: true, bonusChimes: 2,
    intro: 'It forgets for you: your blessings, your rising note. Only Tones bite.',
    outro: 'It stops. It looks at Hal for a long moment, as if trying to remember a word.' },

  mouth_1: { chapter: 5, enemies: ['verger', 'cantor', 'verger'], backdrop: 'mouth', music: 'battle', teach: 'mixed',
    intro: 'The Order holds the gate. Vergers are Armored; the Cantor is Warded.' },
  mouth_2: { chapter: 5, enemies: ['censer', 'cantor', 'censer'], backdrop: 'mouth', music: 'battle', teach: 'mixed' },
  mouth_3: { chapter: 5, enemies: ['verger', 'censer', 'cantor'], backdrop: 'mouth', music: 'battle', teach: 'mixed' },
  mouth_echo: { chapter: 5, enemies: ['wisp', 'censer'], backdrop: 'mouth', music: 'battle', echo: true },
  boss_ossian: { chapter: 5, enemies: ['ossian'], backdrop: 'lastbell', music: 'boss', boss: true, bonusChimes: 2,
    intro: '"Forgetting is mercy, child. Let me show you mercy."',
    outro: 'Ossian falls to his knees. Something grey rises out of him, and keeps rising.' },
  boss_firstringer: { chapter: 5, enemies: ['firstringer'], backdrop: 'lastbell', music: 'final', boss: true, final: true, bonusChimes: 0,
    intro: 'The First Ringer. It Unnames — cleanse the mark, or have Hal stand before him, before it tolls.',
    outro: 'The note is held. It does not end.' },
};

export const BATTLE_ORDER = ['tut_1',
  'fens_1', 'fens_2', 'fens_3', 'boss_fenwarden',
  'lan_1', 'lan_2', 'lan_3', 'boss_index',
  'stair_1', 'stair_2', 'stair_3', 'boss_choirkite',
  'hush_1', 'hush_2', 'hush_3', 'boss_nameless',
  'mouth_1', 'mouth_2', 'mouth_3', 'boss_ossian', 'boss_firstringer'];
