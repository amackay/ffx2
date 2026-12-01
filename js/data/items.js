// Items, weapons, charms and shops. Battle-owned data.
// ITEMS[id] = {name, desc, type:'consumable'|'weapon'|'charm'|'key', price, for?, stats?, keep?, ...effect}
// keep:true = a keepsake from the story: never sold, never stocked

export const ITEMS = {
  // ---- consumables ----
  tonic: { name: 'Tonic', desc: 'Bitter fen-herb tonic. Restores 45% HP to one man.', type: 'consumable', price: 20, heal: 0.45, target: 'ally' },
  strong_tonic: { name: 'Strong Tonic', desc: 'Lanthorn-distilled. Restores all HP to one man.', type: 'consumable', price: 60, heal: 1, target: 'ally' },
  draught: { name: 'Clear Draught', desc: 'Cold spring-water with a bell\'s chime in it. Restores 40% MP.', type: 'consumable', price: 35, mpHeal: 0.4, target: 'ally' },
  bellsalt: { name: 'Bell-Salt', desc: 'Scraped from the lip of a great bell. Revives a fallen man at 50% HP.', type: 'consumable', price: 80, revive: 0.5, target: 'down' },
  balm: { name: 'Hush-Balm', desc: 'Beeswax and lavender. Cures Hushed, Rust, Dragging and the Unnamed mark.', type: 'consumable', price: 25, cleanse: true, target: 'ally' },
  smokepot: { name: 'Stink-Pot', desc: 'Barge-folk\'s favourite. Every foe Staggers (turns pushed back).', type: 'consumable', price: 40, delayAll: 35, target: 'foes' },
  honeycake: { name: 'Honey-Cake', desc: 'Shared round the line: Mending for everyone.', type: 'consumable', price: 45, regenAll: 4, target: 'allies' },

  // ---- weapons: Orrin (bell-hammers, +mag mostly) ----
  hammer_1: { name: 'Journeyman\'s Hammer', desc: 'The tuning-hammer Orrin earned his journeyman\'s papers with.', type: 'weapon', for: 'orrin', price: 0, stats: { str: 3, mag: 3 } },
  hammer_2: { name: 'Founder\'s Peen', desc: 'Balanced for long work. Tones ring truer.', type: 'weapon', for: 'orrin', price: 140, stats: { str: 6, mag: 8 } },
  hammer_3: { name: 'Clapper of Saint Wend', desc: 'A clapper from a cracked bell, re-hafted.', type: 'weapon', for: 'orrin', price: 520, stats: { str: 9, mag: 14 } },
  // Hal (war-hammers)
  warhammer_1: { name: 'Warden\'s Maul', desc: 'Order-issue. Plain and honest.', type: 'weapon', for: 'hal', price: 0, stats: { str: 5 } },
  warhammer_2: { name: 'Fen-Iron Maul', desc: 'Black iron that does not rust.', type: 'weapon', for: 'hal', price: 150, stats: { str: 10, def: 2 } },
  warhammer_3: { name: 'Brother\'s Hammer', desc: 'He doesn\'t know why it fits his hand so well.', type: 'weapon', for: 'hal', price: 560, stats: { str: 16, def: 4 } },
  // Jas (knives)
  knives_1: { name: 'Bargeman\'s Knives', desc: 'For rope, bread and trouble.', type: 'weapon', for: 'jas', price: 0, stats: { str: 4 } },
  knives_2: { name: 'Lamplighter\'s Pair', desc: 'Thin, bright, quick.', type: 'weapon', for: 'jas', price: 140, stats: { str: 8, spd: 1 } },
  knives_3: { name: 'Ledger-Knives', desc: 'Names are scratched down the fullers.', type: 'weapon', for: 'jas', price: 540, stats: { str: 13, spd: 2 } },
  // Ilyas (staves / books)
  staff_1: { name: 'Ironwood Staff', desc: 'Mostly for pointing at shelves.', type: 'weapon', for: 'ilyas', price: 0, stats: { mag: 4 } },
  staff_2: { name: 'Annotated Grimoire', desc: 'Someone else\'s notes. Mostly wrong. Useful.', type: 'weapon', for: 'ilyas', price: 160, stats: { mag: 9, res: 2 } },
  staff_3: { name: 'Proscribed Index', desc: 'The book the Archive burned. One copy survived.', type: 'weapon', for: 'ilyas', price: 560, stats: { mag: 15, res: 3 } },
  // Lucan (bows)
  bow_1: { name: 'Choir-Bow', desc: 'White ash, gold leaf on the grip.', type: 'weapon', for: 'lucan', price: 0, stats: { str: 5, mag: 3 } },
  bow_2: { name: 'Highchoir Longbow', desc: 'For the First Voice. He earned it.', type: 'weapon', for: 'lucan', price: 180, stats: { str: 9, mag: 6 } },
  bow_3: { name: 'Antiphon', desc: 'Strung with gut from the Stair\'s old harp.', type: 'weapon', for: 'lucan', price: 560, stats: { str: 14, mag: 9 } },

  // ---- charms ----
  copper_bell: { name: 'Copper Handbell', desc: 'Old Tam\'s farewell. +12% max HP.', type: 'charm', price: 150, keep: true, stats: { hpPct: 12 } },
  reed_whistle: { name: 'Reed Whistle', desc: '+3 Speed.', type: 'charm', price: 120, stats: { spd: 3 } },
  ink_seal: { name: 'Archivist\'s Seal', desc: '+15% magic damage.', type: 'charm', price: 200, stats: { magPct: 15 } },
  ward_knot: { name: 'Warding Knot', desc: 'Begin each battle with Ward.', type: 'charm', price: 160, effect: 'startWard' },
  quick_rope: { name: 'Bell-Rope Braid', desc: 'Begin each battle Quickened.', type: 'charm', price: 220, effect: 'startHaste' },
  salt_ring: { name: 'Salt Ring', desc: 'Cannot be Hushed.', type: 'charm', price: 200, effect: 'noHush' },
  ledger_page: { name: 'Ledger Page', desc: 'Resonance fills 30% faster.', type: 'charm', price: 180, effect: 'resFast' },
  lantern_shard: { name: 'Lantern Shard', desc: 'Mending through the first turns of each battle.', type: 'charm', price: 170, effect: 'startRegen' },
  grey_thread: { name: 'Grey Thread', desc: 'A thread from a tuner\'s coat. +25% Tone damage.', type: 'charm', price: 190, keep: true, effect: 'toneUp' },
  // ---- late, dear charms: something worth saving for (stats only) ----
  saints_bell: { name: 'Saint\'s Small Bell', desc: 'Rung once a year on the Stair. +20% max HP, +4 Defence, +4 Resolve.', type: 'charm', price: 650, stats: { hpPct: 20, def: 4, res: 4 } },
  founders_mark: { name: 'Founder\'s Mark', desc: 'A maker\'s stamp in bronze. +6 Strength, +6 Magic, +2 Speed.', type: 'charm', price: 720, stats: { str: 6, mag: 6, spd: 2 } },
  last_light: { name: 'Last Light', desc: 'A lamp-wick that will not go out. +25% magic damage, +20 MP.', type: 'charm', price: 680, stats: { magPct: 25, mp: 20 } },
};

export const SHOPS = {
  fens: ['tonic', 'draught', 'balm', 'bellsalt', 'smokepot', 'hammer_2', 'warhammer_2', 'knives_2', 'reed_whistle'],
  lanthorn: ['tonic', 'strong_tonic', 'draught', 'balm', 'bellsalt', 'honeycake', 'staff_2', 'knives_2', 'hammer_2', 'warhammer_2', 'ink_seal', 'ward_knot', 'ledger_page'],
  stair: ['tonic', 'strong_tonic', 'draught', 'balm', 'bellsalt', 'honeycake', 'bow_2', 'staff_2', 'hammer_3', 'warhammer_3', 'quick_rope', 'lantern_shard', 'salt_ring', 'saints_bell'],
  mouth: ['tonic', 'strong_tonic', 'draught', 'balm', 'bellsalt', 'honeycake', 'hammer_3', 'warhammer_3', 'knives_3', 'staff_3', 'bow_3', 'salt_ring', 'saints_bell', 'founders_mark', 'last_light'],
  hushed: ['tonic', 'strong_tonic', 'draught', 'balm', 'bellsalt', 'knives_3', 'staff_3', 'bow_3', 'salt_ring', 'founders_mark', 'last_light'],
};
