// Skills for Seven Bells North. Battle-owned data.
// Fields: name, desc, mp, rank (turn cost 1..6, 3 = normal), target ('foe'|'foes'|'ally'|'allies'|'self'|'down'|'none'),
// kind ('phys'|'mag'|'heal'|'buff'|'util'), power, elem, pierce, sure, ranged, status:[{id,turns,chance?,self?}],
// delay (pushes target's turn back), cleanse, revive (fraction), hint (matchup line shown in the menu), fx, sfx.

export const SKILLS = {
  // ---- basic attacks (per weapon kind) ----
  atk_hammer: { name: 'Attack', desc: 'A swing of the bell-hammer.', mp: 0, rank: 3, target: 'foe', kind: 'phys', power: 1, fx: 'hit', sfx: 'hit' },
  atk_warhammer: { name: 'Attack', desc: 'A heavy blow of the war-hammer.', mp: 0, rank: 3, target: 'foe', kind: 'phys', power: 1, fx: 'hit', sfx: 'hit' },
  atk_knives: { name: 'Attack', desc: 'Quick knives. Never misses.', mp: 0, rank: 2.4, target: 'foe', kind: 'phys', power: 0.85, sure: true, fx: 'slash', sfx: 'slash', hint: 'Never misses swift foes' },
  atk_staff: { name: 'Attack', desc: 'A rap of the ironwood staff. Ilyas is not a fighter.', mp: 0, rank: 3, target: 'foe', kind: 'phys', power: 0.7, fx: 'hit', sfx: 'hit' },
  atk_bow: { name: 'Attack', desc: 'A choir-bow arrow. Strong against fliers.', mp: 0, rank: 3, target: 'foe', kind: 'phys', power: 1, ranged: true, fx: 'slash', sfx: 'slash', hint: 'Grounds fliers' },
  atk_foe: { name: 'Strike', desc: '', mp: 0, rank: 3, target: 'foe', kind: 'phys', power: 1, fx: 'hit', sfx: 'hit' },

  // ---- Orrin: Tones ----
  tone_strike: { name: 'Tone', desc: 'Strike a pure note that rings through a foe. Tone damage.', mp: 3, rank: 3, target: 'foe', kind: 'mag', power: 1.15, elem: 'tone', hint: 'Bites Hollows', fx: 'tone', sfx: 'tone' },
  mend: { name: 'Mending Hum', desc: 'A low hum that knits wounds. Small heal.', mp: 4, rank: 3, target: 'ally', kind: 'heal', power: 0.9, fx: 'heal', sfx: 'heal' },
  quicken: { name: 'Quicken', desc: 'A bright, fast peal: Haste on one ally (acts sooner).', mp: 5, rank: 2, target: 'ally', kind: 'buff', status: [{ id: 'haste', turns: 4 }], fx: 'sparkle', sfx: 'buff' },
  steady: { name: 'Steady Note', desc: 'A held note that shelters: Ward on one ally (takes 40% less).', mp: 4, rank: 2, target: 'ally', kind: 'buff', status: [{ id: 'ward', turns: 4 }], fx: 'sparkle', sfx: 'buff' },
  toll_wave: { name: 'Tolling Wave', desc: 'A rolling toll over every foe. Tone damage to all.', mp: 8, rank: 4, target: 'foes', kind: 'mag', power: 0.8, elem: 'tone', hint: 'Bites Hollows', fx: 'tone', sfx: 'tone' },
  chorus: { name: 'Round', desc: 'Sing a round: Regen on the whole line.', mp: 9, rank: 3, target: 'allies', kind: 'buff', status: [{ id: 'regen', turns: 4 }], fx: 'heal', sfx: 'buff' },
  dampen: { name: 'Dampen', desc: 'A dead, flat note: Slow one foe.', mp: 5, rank: 2, target: 'foe', kind: 'util', status: [{ id: 'slow', turns: 3 }], sure: true, fx: 'hush', sfx: 'debuff', hint: 'Slows a foe' },
  peal_ember: { name: 'Ember Peal', desc: 'The Second Bell\'s note: a great ringing of fire on one foe.', mp: 10, rank: 4, target: 'foe', kind: 'mag', power: 2.3, elem: 'flame', fx: 'peal', sfx: 'peal' },
  peal_rime: { name: 'Rime Peal', desc: 'The Third Bell\'s note: frost rings out over every foe.', mp: 12, rank: 4, target: 'foes', kind: 'mag', power: 1.35, elem: 'frost', fx: 'peal', sfx: 'peal' },
  peal_gale: { name: 'Gale Peal', desc: 'The Fourth Bell\'s note: storm over every foe, and Slow.', mp: 14, rank: 4, target: 'foes', kind: 'mag', power: 1.35, elem: 'storm', status: [{ id: 'slow', turns: 2, chance: 0.6 }], fx: 'peal', sfx: 'peal' },
  peal_true: { name: 'True Peal', desc: 'The Fifth Bell\'s note: a perfectly true tone. Massive Tone damage to one foe.', mp: 14, rank: 4, target: 'foe', kind: 'mag', power: 3.0, elem: 'tone', hint: 'Bites Hollows', fx: 'peal', sfx: 'peal' },
  peal_open: { name: 'The Open Peal', desc: 'Ring the Last Bell open. Hold the note. Everything forgotten comes home.', mp: 0, rank: 3, target: 'foes', kind: 'mag', power: 9, elem: 'tone', finale: true, fx: 'peal', sfx: 'bigbell' },

  // ---- Hal: vanguard ----
  sunder: { name: 'Sunder', desc: 'A slow, two-handed blow that splits plate. Ignores armor.', mp: 0, rank: 4, target: 'foe', kind: 'phys', power: 1.35, pierce: true, hint: 'Breaks armor', fx: 'hit', sfx: 'crit' },
  cover: { name: 'Stand Before', desc: 'Until his next turn, Hal takes every single-target blow meant for an ally, and halves area blows on them.', mp: 0, rank: 2, target: 'self', kind: 'buff', status: [{ id: 'cover', turns: 1, self: true }], fx: 'sparkle', sfx: 'buff', hint: 'Shields the line' },
  provoke: { name: 'Challenge', desc: 'Hal draws every eye: Taunt and Ward on himself.', mp: 3, rank: 2, target: 'self', kind: 'buff', status: [{ id: 'taunt', turns: 3, self: true }, { id: 'ward', turns: 3, self: true }], fx: 'sparkle', sfx: 'buff' },
  quake: { name: 'Groundswell', desc: 'Strike the earth: armor-piercing damage to all foes.', mp: 6, rank: 4, target: 'foes', kind: 'phys', power: 0.85, pierce: true, hint: 'Breaks armor', fx: 'hit', sfx: 'crit' },
  bulwark: { name: 'Bulwark', desc: 'Ward on the whole line.', mp: 8, rank: 3, target: 'allies', kind: 'buff', status: [{ id: 'ward', turns: 3 }], fx: 'sparkle', sfx: 'buff' },
  stagger_blow: { name: 'Bell-Ringer', desc: 'A ringing blow to the head: damage and Stagger.', mp: 4, rank: 3, target: 'foe', kind: 'phys', power: 1.0, pierce: true, delay: 30, fx: 'hit', sfx: 'crit', hint: 'Breaks armor' },

  // ---- Jas: knives ----
  steal: { name: 'Lift', desc: 'Help yourself to whatever the foe is carrying.', mp: 0, rank: 2, target: 'foe', kind: 'util', steal: true, sure: true, fx: 'sparkle', sfx: 'coin' },
  trip: { name: 'Trip', desc: 'A quick cut at the ankle: light damage and pushes the foe\'s turn back.', mp: 3, rank: 2, target: 'foe', kind: 'phys', power: 0.6, sure: true, delay: 40, fx: 'slash', sfx: 'slash', hint: 'Delays a foe' },
  fan: { name: 'Fan of Knives', desc: 'Knives for everyone. Never misses.', mp: 5, rank: 3, target: 'foes', kind: 'phys', power: 0.7, sure: true, fx: 'slash', sfx: 'slash', hint: 'Never misses swift foes' },
  rust_blade: { name: 'Bog-Rust', desc: 'A blade dipped in fen-water: damage and Rust (harm over time).', mp: 4, rank: 3, target: 'foe', kind: 'phys', power: 0.8, sure: true, status: [{ id: 'rust', turns: 4 }], fx: 'slash', sfx: 'slash' },
  shadowstep: { name: 'Light Feet', desc: 'Haste on himself, and a guard against the next blow.', mp: 3, rank: 1, target: 'self', kind: 'buff', status: [{ id: 'haste', turns: 3, self: true }], fx: 'sparkle', sfx: 'buff' },
  hamstring: { name: 'Hamstring', desc: 'Damage and Slow. Never misses.', mp: 5, rank: 3, target: 'foe', kind: 'phys', power: 0.9, sure: true, status: [{ id: 'slow', turns: 3 }], fx: 'slash', sfx: 'slash' },

  // ---- Ilyas: elements ----
  cinder: { name: 'Cinder', desc: 'Flame on one foe.', mp: 4, rank: 3, target: 'foe', kind: 'mag', power: 1.25, elem: 'flame', hint: 'Cracks wards', fx: 'flame', sfx: 'flame' },
  rime: { name: 'Rime', desc: 'Frost on one foe.', mp: 4, rank: 3, target: 'foe', kind: 'mag', power: 1.25, elem: 'frost', hint: 'Cracks wards', fx: 'frost', sfx: 'frost' },
  spark: { name: 'Spark', desc: 'Storm on one foe.', mp: 4, rank: 3, target: 'foe', kind: 'mag', power: 1.25, elem: 'storm', hint: 'Cracks wards', fx: 'storm', sfx: 'storm' },
  blaze: { name: 'Conflagration', desc: 'Flame on all foes.', mp: 9, rank: 4, target: 'foes', kind: 'mag', power: 0.9, elem: 'flame', hint: 'Cracks wards', fx: 'flame', sfx: 'flame' },
  hail: { name: 'Hailstorm', desc: 'Frost on all foes.', mp: 9, rank: 4, target: 'foes', kind: 'mag', power: 0.9, elem: 'frost', hint: 'Cracks wards', fx: 'frost', sfx: 'frost' },
  tempest: { name: 'Tempest', desc: 'Storm on all foes.', mp: 9, rank: 4, target: 'foes', kind: 'mag', power: 0.9, elem: 'storm', hint: 'Cracks wards', fx: 'storm', sfx: 'storm' },
  annotate: { name: 'Annotate', desc: 'Read a foe like a manuscript: it takes more damage (Rust) and loses its Ward.', mp: 3, rank: 2, target: 'foe', kind: 'util', sure: true, strip: true, status: [{ id: 'rust', turns: 3 }], fx: 'sparkle', sfx: 'page' },
  focus: { name: 'Marginal Note', desc: 'Gather himself: restore some MP.', mp: 0, rank: 3, target: 'self', kind: 'util', mpGain: 0.3, fx: 'sparkle', sfx: 'page' },

  // ---- Lucan: archer-chorister ----
  hymn: { name: 'Hymn', desc: 'A clear, healing hymn for one ally.', mp: 4, rank: 3, target: 'ally', kind: 'heal', power: 1.5, fx: 'heal', sfx: 'heal' },
  cleanse: { name: 'Lustration', desc: 'Wash an ally clean of Hush, Rust, Slow and marks.', mp: 3, rank: 2, target: 'ally', kind: 'util', cleanse: true, fx: 'heal', sfx: 'heal', hint: 'Cures Hushed' },
  raise: { name: 'Call by Name', desc: 'Call a fallen ally back by name. Revives at 40%.', mp: 10, rank: 3, target: 'down', kind: 'heal', revive: 0.4, fx: 'heal', sfx: 'heal' },
  pin: { name: 'Pinning Shot', desc: 'An arrow through the wing: grounds a flier for a while.', mp: 3, rank: 3, target: 'foe', kind: 'phys', power: 1.0, ranged: true, ground: 2, hint: 'Grounds fliers', fx: 'slash', sfx: 'slash' },
  psalm: { name: 'Psalm', desc: 'Heal the whole line.', mp: 10, rank: 3, target: 'allies', kind: 'heal', power: 1.0, fx: 'heal', sfx: 'heal' },
  volley: { name: 'Volley', desc: 'Arrows on all foes.', mp: 6, rank: 3, target: 'foes', kind: 'phys', power: 0.75, ranged: true, hint: 'Grounds fliers', fx: 'slash', sfx: 'slash' },
  grace: { name: 'Grace', desc: 'Regen and Ward on one ally.', mp: 6, rank: 2, target: 'ally', kind: 'buff', status: [{ id: 'regen', turns: 4 }, { id: 'ward', turns: 3 }], fx: 'heal', sfx: 'buff' },

  // ---- Resonance moves (cost the full gauge) ----
  res_orrin: { name: 'Carry the Note', desc: 'Orrin holds one note for all of them: Tone damage to every foe, then Haste and Regen on the line.', res: true, rank: 3, target: 'foes', kind: 'mag', power: 1.6, elem: 'tone', allyStatus: [{ id: 'haste', turns: 3 }, { id: 'regen', turns: 3 }], fx: 'peal', sfx: 'resonance' },
  res_hal: { name: 'Anvil Fall', desc: 'Everything Hal has: a colossal armor-breaking blow, then Taunt and Ward on himself.', res: true, rank: 3, target: 'foe', kind: 'phys', power: 3.6, pierce: true, sure: true, selfStatus: [{ id: 'taunt', turns: 3 }, { id: 'ward', turns: 3 }], fx: 'peal', sfx: 'resonance' },
  res_jas: { name: 'Ledger Closed', desc: 'Seven knives, seven debts settled: sure hits at random foes, and every foe Staggers.', res: true, rank: 2, target: 'foes', kind: 'phys', power: 0.55, hits: 7, random: true, sure: true, delay: 30, fx: 'slash', sfx: 'resonance' },
  res_ilyas: { name: 'Errata', desc: 'Ilyas corrects the world: each foe is struck by whichever element it fears most.', res: true, rank: 3, target: 'foes', kind: 'mag', power: 1.7, elem: 'best', fx: 'flame', sfx: 'resonance' },
  res_lucan: { name: 'Gloria', desc: 'A hymn the Highchoir never taught him: full heal, revive and cleanse the line.', res: true, rank: 3, target: 'allies', kind: 'heal', power: 99, revive: 1, cleanse: true, fx: 'heal', sfx: 'resonance' },

  // ---- Duets (Orrin + route partner; both gauges >= 50; consumes both) ----
  duet_hal: { name: 'Duet: Two Hands on the Rope', desc: 'Orrin and Hal pull the same rope. A toll that cracks the ground under every foe; the line is Warded.', duet: 'hal', rank: 3, target: 'foes', kind: 'mag', power: 3.0, elem: 'tone', pierce: true, allyStatus: [{ id: 'ward', turns: 4 }], fx: 'peal', sfx: 'peal' },
  duet_jas: { name: 'Duet: Written Down', desc: 'Jas writes Orrin\'s name in the ledger as Orrin rings. Every foe is cut and struck dumb with Slow; the line is Hasted.', duet: 'jas', rank: 3, target: 'foes', kind: 'mag', power: 2.8, elem: 'tone', sure: true, status: [{ id: 'slow', turns: 3 }], allyStatus: [{ id: 'haste', turns: 3 }], fx: 'peal', sfx: 'peal' },
  duet_ilyas: { name: 'Duet: Illumination', desc: 'Ilyas reads the note aloud while Orrin rings it. Every element at once, on every foe.', duet: 'ilyas', rank: 3, target: 'foes', kind: 'mag', power: 3.2, elem: 'best', fx: 'peal', sfx: 'peal' },
  duet_lucan: { name: 'Duet: Antiphon', desc: 'Call and answer. Arrows of light on every foe; the line is healed and Regens.', duet: 'lucan', rank: 3, target: 'foes', kind: 'mag', power: 2.8, elem: 'tone', ranged: true, healAll: 0.5, allyStatus: [{ id: 'regen', turns: 4 }], fx: 'peal', sfx: 'peal' },

  // ---- Enemy skills ----
  e_claw: { name: 'Claw', mp: 0, rank: 3, target: 'foe', kind: 'phys', power: 1, fx: 'slash', sfx: 'slash' },
  e_bite: { name: 'Bite', mp: 0, rank: 2.5, target: 'foe', kind: 'phys', power: 0.85, fx: 'slash', sfx: 'slash' },
  e_heavy: { name: 'Crush', mp: 0, rank: 4, target: 'foe', kind: 'phys', power: 1.5, fx: 'hit', sfx: 'hit' },
  e_flicker: { name: 'Flicker', mp: 0, rank: 2.5, target: 'foe', kind: 'mag', power: 0.9, elem: 'flame', fx: 'flame', sfx: 'flame' },
  e_bogfire: { name: 'Bog-Fire', mp: 0, rank: 3, target: 'foes', kind: 'mag', power: 0.55, elem: 'flame', fx: 'flame', sfx: 'flame' },
  e_rustspit: { name: 'Rust Spit', mp: 0, rank: 3, target: 'foe', kind: 'phys', power: 0.6, status: [{ id: 'rust', turns: 3, chance: 0.7 }], fx: 'hit', sfx: 'debuff' },
  e_ink: { name: 'Inkfall', mp: 0, rank: 3, target: 'foe', kind: 'mag', power: 1, fx: 'hush', sfx: 'debuff' },
  e_papercut: { name: 'Paper Storm', mp: 0, rank: 3, target: 'foes', kind: 'mag', power: 0.55, fx: 'slash', sfx: 'slash' },
  e_shush: { name: 'Shush', mp: 0, rank: 3, target: 'foe', kind: 'util', status: [{ id: 'hushed', turns: 2, chance: 0.7 }], fx: 'hush', sfx: 'hush' },
  e_frostbreath: { name: 'Frost Breath', mp: 0, rank: 3, target: 'foes', kind: 'mag', power: 0.6, elem: 'frost', fx: 'frost', sfx: 'frost' },
  e_icicle: { name: 'Icicle', mp: 0, rank: 3, target: 'foe', kind: 'mag', power: 1.1, elem: 'frost', fx: 'frost', sfx: 'frost' },
  e_dirge: { name: 'Dirge', mp: 0, rank: 3, target: 'foe', kind: 'util', status: [{ id: 'slow', turns: 3, chance: 0.8 }], fx: 'hush', sfx: 'debuff' },
  e_wardself: { name: 'Vespers', mp: 0, rank: 2, target: 'self', kind: 'buff', status: [{ id: 'ward', turns: 3, self: true }], fx: 'sparkle', sfx: 'buff' },
  e_grey: { name: 'Grey Touch', mp: 0, rank: 3, target: 'foe', kind: 'mag', power: 1.0, status: [{ id: 'hushed', turns: 2, chance: 0.3 }], fx: 'hush', sfx: 'hush' },
  e_shatter: { name: 'Cracked Toll', mp: 0, rank: 4, target: 'foes', kind: 'mag', power: 0.7, fx: 'tone', sfx: 'bell' },
  e_halberd: { name: 'Halberd', mp: 0, rank: 3, target: 'foe', kind: 'phys', power: 1.1, fx: 'slash', sfx: 'slash' },
  e_chant: { name: 'Plainchant', mp: 0, rank: 3, target: 'foes', kind: 'mag', power: 0.6, elem: 'storm', fx: 'storm', sfx: 'storm' },
  e_mend: { name: 'Absolution', mp: 0, rank: 3, target: 'ally', kind: 'heal', power: 1.2, fx: 'heal', sfx: 'heal' },
  e_smoke: { name: 'Holy Smoke', mp: 0, rank: 3, target: 'foes', kind: 'mag', power: 0.5, elem: 'flame', status: [{ id: 'rust', turns: 2, chance: 0.4 }], fx: 'flame', sfx: 'flame' },

  // ---- Boss skills ----
  b_hammer: { name: 'Bell-Hammer', mp: 0, rank: 3, target: 'foe', kind: 'phys', power: 1.3, fx: 'hit', sfx: 'hit' },
  b_windup: { name: 'Draws Back…', mp: 0, rank: 5.5, target: 'self', kind: 'util', windup: true, fx: 'sparkle', sfx: 'debuff' },
  b_greattoll: { name: 'Great Toll', mp: 0, rank: 3, target: 'foes', kind: 'phys', power: 2.0, fx: 'peal', sfx: 'bigbell', telegraphed: true },
  b_catalogue: { name: 'Catalogue', mp: 0, rank: 3, target: 'foe', kind: 'mag', power: 0.6, status: [{ id: 'hushed', turns: 2 }], fx: 'hush', sfx: 'page' },
  b_paperstorm: { name: 'Card Storm', mp: 0, rank: 3, target: 'foes', kind: 'mag', power: 0.75, fx: 'slash', sfx: 'page' },
  b_reshelve: { name: 'Re-shelve', mp: 0, rank: 2, target: 'self', kind: 'util', reshelve: true, fx: 'sparkle', sfx: 'page' },
  b_dive: { name: 'Dive', mp: 0, rank: 3, target: 'foe', kind: 'phys', power: 1.75, fx: 'slash', sfx: 'crit' },
  b_gust: { name: 'Banner Gust', mp: 0, rank: 3, target: 'foes', kind: 'mag', power: 0.55, elem: 'storm', delay: 22, fx: 'storm', sfx: 'storm' },
  b_forget: { name: 'Forget', mp: 0, rank: 3, target: 'foes', kind: 'util', forget: true, fx: 'hush', sfx: 'hush' },
  b_greyhand: { name: 'Grey Hand', mp: 0, rank: 3, target: 'foe', kind: 'mag', power: 1.3, status: [{ id: 'hushed', turns: 2, chance: 0.35 }], fx: 'hush', sfx: 'hush' },
  b_echo: { name: 'Toll\'s Echo', mp: 0, rank: 3, target: 'foes', kind: 'mag', power: 0.9, fx: 'tone', sfx: 'bell' },
  b_benediction: { name: 'Benediction', mp: 0, rank: 3, target: 'self', kind: 'heal', power: 1.2, status: [{ id: 'ward', turns: 2, self: true }], fx: 'heal', sfx: 'heal' },
  b_summon: { name: 'Call the Vergers', mp: 0, rank: 3, target: 'none', kind: 'util', summon: 'verger', fx: 'sparkle', sfx: 'bell' },
  b_sermon: { name: 'Sermon', mp: 0, rank: 3, target: 'foe', kind: 'mag', power: 0.7, status: [{ id: 'hushed', turns: 2, chance: 0.6 }], fx: 'hush', sfx: 'hush' },
  b_censure: { name: 'Censure', mp: 0, rank: 3, target: 'foe', kind: 'mag', power: 1.35, fx: 'tone', sfx: 'tone' },
  b_litany: { name: 'Litany', mp: 0, rank: 3, target: 'foes', kind: 'mag', power: 0.95, fx: 'tone', sfx: 'bell' },
  b_unname: { name: 'Unname', mp: 0, rank: 3, target: 'foe', kind: 'util', status: [{ id: 'unnamed', turns: 9 }], fx: 'hush', sfx: 'hush' },
  b_ringout: { name: 'Toll the Unnamed', mp: 0, rank: 3, target: 'none', kind: 'util', ringout: true, fx: 'hush', sfx: 'bigbell' },
  b_silence: { name: 'Silence', mp: 0, rank: 3, target: 'foes', kind: 'mag', power: 0.95, fx: 'hush', sfx: 'hush' },
  b_greytoll: { name: 'Grey Toll', mp: 0, rank: 3, target: 'foe', kind: 'mag', power: 1.5, fx: 'hush', sfx: 'bigbell' },
  b_unmake: { name: 'Unmake', mp: 0, rank: 4, target: 'foes', kind: 'mag', power: 1.35, fx: 'hush', sfx: 'bigbell' },
};

export const STATUS_INFO = {
  hushed: { name: 'Hushed', icon: '🔇', desc: 'Cannot use skills.', bad: true },
  slow: { name: 'Slow', icon: '🐌', desc: 'Turns come twice as slowly.', bad: true },
  haste: { name: 'Haste', icon: '»', desc: 'Turns come twice as fast.' },
  rust: { name: 'Rust', icon: '☍', desc: 'Loses HP each turn.', bad: true },
  ward: { name: 'Ward', icon: '◈', desc: 'Takes 40% less damage.' },
  regen: { name: 'Regen', icon: '✚', desc: 'Recovers HP each turn.' },
  taunt: { name: 'Taunt', icon: '!', desc: 'Foes must strike him.' },
  guard: { name: 'Guard', icon: '⛨', desc: 'Guarding: half damage until his next turn.' },
  cover: { name: 'Covering', icon: '⛉', desc: 'Taking blows for the line.' },
  unnamed: { name: 'Unnamed', icon: '∅', desc: 'Being forgotten. Cleanse it, or have Hal stand before him, before the Ringer tolls.', bad: true },
  grounded: { name: 'Grounded', icon: '⤓', desc: 'Pinned down: no longer airborne, and takes +25% damage.', exposure: true },
  broken: { name: 'Armor broken', icon: '⛉', desc: 'Armor cracked open: full physical damage, +25% from everything.', exposure: true },
  wardcrack: { name: 'Ward cracked', icon: '✧', desc: 'Ward shattered: blades bite fully, +25% from everything.', exposure: true },
  stilled: { name: 'Stilled', icon: '◎', desc: 'Held by a true note: no longer Hollow, +25% from everything.', exposure: true },
  windup: { name: 'Winding up', icon: '⚠', desc: 'A heavy blow is coming. Guard or Cover!' },
  stagger: { name: 'Staggered', icon: '≈', desc: 'Turn pushed back.', bad: true },
};
