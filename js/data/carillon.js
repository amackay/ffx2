// The Carillon: each man has three strands of bells, bought in order with Chimes.
// CARILLON[id] = {strands:[{name, desc, nodes:[{id,name,desc,cost,stat?,skill?}]}]}

const S = (id, name, cost, stat, desc) => ({ id, name, cost, stat, desc: desc || Object.entries(stat).map(([k, v]) => `+${v}${k.endsWith('Pct') ? '%' : ''} ${STAT_NAMES[k] || k}`).join(', ') });
const K = (id, name, cost, skill, desc) => ({ id, name, cost, skill, desc });
export const STAT_NAMES = { hp: 'HP', mp: 'MP', str: 'Strength', mag: 'Magic', def: 'Defence', res: 'Resolve', spd: 'Speed', hpPct: 'Max HP', magPct: 'Magic dmg', crit: 'Crit' };

export const CARILLON = {
  orrin: { strands: [
    { name: 'The Founder\'s Strand', desc: 'Bronze poured true: the tones that bite, and the Peal-craft of a caster.', nodes: [
      S('o_a1', 'Treble Bell', 1, { mag: 3 }),
      K('o_a2', 'Tolling Wave', 1, 'toll_wave', 'Learn Tolling Wave: Tone damage to all foes.'),
      S('o_a3', 'Tenor Bell', 2, { mag: 4, mp: 6 }),
      S('o_a4', 'Bell-Metal', 2, { magPct: 10 }),
      S('o_a5', 'Great Tenor', 3, { mag: 6 }),
      S('o_a6', 'Cast Without Flaw', 3, { magPct: 12, mp: 8 }) ] },
    { name: 'The Rope Strand', desc: 'The ringer\'s rope binds the line together: songs that shelter and quicken.', nodes: [
      K('o_b1', 'Steady Note', 1, 'steady', 'Learn Steady Note: Ward on one ally.'),
      S('o_b2', 'Rope-Burned Palms', 1, { res: 3, mp: 4 }),
      K('o_b3', 'Round', 2, 'chorus', 'Learn Round: the whole line is Mending.'),
      S('o_b4', 'Change-Ringing', 2, { spd: 2 }),
      K('o_b5', 'Dampen', 3, 'dampen', 'Learn Dampen: leave one foe Dragging.'),
      S('o_b6', 'Full Circle', 3, { res: 5, spd: 2 }) ] },
    { name: 'The Journeyman\'s Strand', desc: 'A journeyman\'s scarred hands from the casting-pit: the body that has to carry the note north.', nodes: [
      S('o_c1', 'Calloused', 1, { hp: 25 }),
      S('o_c2', 'Foundry Heat', 1, { def: 2, str: 2 }),
      S('o_c3', 'Old Tam\'s Lessons', 2, { hp: 35 }),
      S('o_c4', 'Quenched', 2, { def: 3, res: 2 }),
      S('o_c5', 'Seasoned', 3, { hpPct: 10 }),
      S('o_c6', 'Annealed', 3, { hp: 50, def: 3 }) ] },
  ] },
  hal: { strands: [
    { name: 'The Wall Strand', desc: 'A Warden stands in the road so others don\'t have to.', nodes: [
      S('h_a1', 'Iron Bell', 1, { def: 3 }),
      K('h_a2', 'Challenge', 1, 'provoke', 'Learn Challenge: Taunt and Ward on himself.'),
      S('h_a3', 'Broad Shoulders', 2, { hp: 50 }),
      K('h_a4', 'Bulwark', 2, 'bulwark', 'Learn Bulwark: Ward on the whole line.'),
      S('h_a5', 'Tower Bell', 3, { def: 5, res: 3 }),
      S('h_a6', 'Thirty Years Standing', 3, { hpPct: 15 }) ] },
    { name: 'The Hammer Strand', desc: 'What a war-hammer is for, when there\'s no wall left to be.', nodes: [
      S('h_b1', 'Weighted Head', 1, { str: 3 }),
      K('h_b2', 'Bell-Ringer', 1, 'stagger_blow', 'Learn Bell-Ringer: armor-piercing blow that Staggers.'),
      S('h_b3', 'Heavy Swing', 2, { str: 4 }),
      K('h_b4', 'Groundswell', 2, 'quake', 'Learn Groundswell: armor-piercing damage to all foes.'),
      S('h_b5', 'Bronze-Breaker', 3, { str: 6 }),
      S('h_b6', 'Warden\'s Weight', 3, { str: 5, crit: 8 }) ] },
    { name: 'The Vigil Strand', desc: 'Long nights awake, praying to something he\'s starting to doubt.', nodes: [
      S('h_c1', 'Night Watch', 1, { res: 3 }),
      S('h_c2', 'Plain Bread', 1, { hp: 30, mp: 4 }),
      S('h_c3', 'Old Prayers', 2, { res: 4 }),
      S('h_c4', 'Second Wind', 2, { spd: 2, mp: 4 }),
      S('h_c5', 'Doubt', 3, { res: 5, spd: 1 }),
      S('h_c6', 'Conscience', 3, { hp: 60, res: 4 }) ] },
  ] },
  jas: { strands: [
    { name: 'The Ledger Strand', desc: 'Barge-folk write everything down. Some of it is other people\'s purses.', nodes: [
      S('j_a1', 'Light Fingers', 1, { spd: 2 }),
      K('j_a2', 'Bog-Rust', 1, 'rust_blade', 'Learn Bog-Rust: damage and Rust.'),
      S('j_a3', 'Quick Hands', 2, { str: 3, spd: 1 }),
      K('j_a4', 'Hamstring', 2, 'hamstring', 'Learn Hamstring: damage, and the foe is left Dragging.'),
      S('j_a5', 'Double Entry', 3, { crit: 10 }),
      S('j_a6', 'Balanced Books', 3, { str: 5, spd: 2 }) ] },
    { name: 'The Current Strand', desc: 'Never fight the river. Go where it goes, faster.', nodes: [
      K('j_b1', 'Fan of Knives', 1, 'fan', 'Learn Fan of Knives: sure hits on all foes.'),
      S('j_b2', 'Riverlegs', 1, { spd: 2 }),
      K('j_b3', 'Light Feet', 2, 'shadowstep', 'Learn Light Feet: he is Quickened.'),
      S('j_b4', 'Undertow', 2, { str: 4 }),
      S('j_b5', 'Slipstream', 3, { spd: 3 }),
      S('j_b6', 'Floodwater', 3, { str: 6 }) ] },
    { name: 'The Lantern Strand', desc: 'The light he keeps lit for whoever is coming home.', nodes: [
      S('j_c1', 'Barge-Lamp', 1, { hp: 25 }),
      S('j_c2', 'Tarred Coat', 1, { def: 3 }),
      S('j_c3', 'Mooring Rope', 2, { hp: 35, res: 2 }),
      S('j_c4', 'Old Songs', 2, { mp: 6, res: 3 }),
      S('j_c5', 'Staying', 3, { hpPct: 12 }),
      S('j_c6', 'Home Port', 3, { def: 4, hp: 40 }) ] },
  ] },
  ilyas: { strands: [
    { name: 'The Flame Strand', desc: 'Lamp-oil and argument: the Archive\'s oldest heresy is heat.', nodes: [
      S('i_a1', 'Lamp-Wick', 1, { mag: 3 }),
      K('i_a2', 'Conflagration', 1, 'blaze', 'Learn Conflagration: Flame on all foes.'),
      S('i_a3', 'Midnight Oil', 2, { mag: 4, mp: 6 }),
      K('i_a4', 'Hailstorm', 2, 'hail', 'Learn Hailstorm: Frost on all foes.'),
      S('i_a5', 'Burning Question', 3, { magPct: 12 }),
      K('i_a6', 'Tempest', 3, 'tempest', 'Learn Tempest: Storm on all foes.') ] },
    { name: 'The Margin Strand', desc: 'Everything true in a book is written in the margins.', nodes: [
      K('i_b1', 'Annotate', 1, 'annotate', 'Learn Annotate: strip a foe\'s Ward and Rust it.'),
      S('i_b2', 'Fine Nib', 1, { mp: 8 }),
      K('i_b3', 'Marginal Note', 2, 'focus', 'Learn Marginal Note: restore MP.'),
      S('i_b4', 'Cross-Reference', 2, { mag: 4, res: 2 }),
      S('i_b5', 'Errata', 3, { mp: 10, magPct: 8 }),
      S('i_b6', 'Last Word', 3, { mag: 6 }) ] },
    { name: 'The Spine Strand', desc: 'A body he keeps forgetting to feed. Someone will remind him.', nodes: [
      S('i_c1', 'Remembering to Eat', 1, { hp: 25 }),
      S('i_c2', 'Spectacles', 1, { res: 3 }),
      S('i_c3', 'Ink-Stained', 2, { def: 3, hp: 25 }),
      S('i_c4', 'Library Stairs', 2, { spd: 2 }),
      S('i_c5', 'Being Cared For', 3, { hpPct: 15 }),
      S('i_c6', 'Stubborn', 3, { res: 5, def: 3 }) ] },
  ] },
  lucan: { strands: [
    { name: 'The Hymn Strand', desc: 'The First Voice of the Highchoir. He was born for this.', nodes: [
      S('l_a1', 'Clear Voice', 1, { mag: 3 }),
      K('l_a2', 'Grace', 1, 'grace', 'Learn Grace: one ally Mending and Warded.'),
      S('l_a3', 'Long Breath', 2, { mp: 8 }),
      S('l_a4', 'Antiphonal', 2, { mag: 3, res: 3 }),
      S('l_a5', 'Descant', 3, { mag: 5 }),
      S('l_a6', 'Choirmaster', 3, { mag: 4, mp: 10 }) ] },
    { name: 'The Bow Strand', desc: 'Gold leaf and white ash, and a pride that never once missed.', nodes: [
      S('l_b1', 'Steady Draw', 1, { str: 3 }),
      K('l_b2', 'Volley', 1, 'volley', 'Learn Volley: arrows on all foes.'),
      S('l_b3', 'Fletching', 2, { str: 4 }),
      S('l_b4', 'Keen Eye', 2, { crit: 10 }),
      S('l_b5', 'Heavy Draw', 3, { str: 5 }),
      S('l_b6', 'Never Once Missed', 3, { str: 4, spd: 2 }) ] },
    { name: 'The Rival Strand', desc: 'Wanting to be chosen, and learning to choose.', nodes: [
      S('l_c1', 'Pride', 1, { hp: 25 }),
      S('l_c2', 'Passed Over', 1, { res: 3, def: 2 }),
      S('l_c3', 'Secret Orders', 2, { spd: 2 }),
      S('l_c4', 'Confession', 2, { hp: 40 }),
      S('l_c5', 'Choosing', 3, { hpPct: 12 }),
      S('l_c6', 'Chosen', 3, { res: 5, def: 3 }) ] },
  ] },
};

// All nodes of a man, flat.
export function allNodes(id) { return (CARILLON[id]?.strands || []).flatMap(s => s.nodes); }

// The next purchasable node in each strand (or null).
export function nextNodes(G, id) {
  const owned = new Set(G.chars[id]?.nodes || []);
  return (CARILLON[id]?.strands || []).map(s => s.nodes.find(n => !owned.has(n.id)) || null);
}

export function canBuy(G, id, nodeId) {
  const c = G.chars[id]; if (!c) return false;
  const nx = nextNodes(G, id).find(n => n && n.id === nodeId);
  return !!nx && (c.chimes || 0) >= nx.cost;
}

export function buyNode(G, id, nodeId) {
  if (!canBuy(G, id, nodeId)) return false;
  const c = G.chars[id]; const n = allNodes(id).find(n => n.id === nodeId);
  c.chimes -= n.cost; c.nodes = [...(c.nodes || []), nodeId];
  return true;
}

// Simple auto-spender: for each joined man, keep buying the cheapest next node
// (ties → strand order, rotating so strands grow evenly). Returns number of nodes bought.
export function autoSpend(G) {
  let bought = 0;
  for (const id of (G.party || [])) {
    const c = G.chars[id]; if (!c) continue;
    for (;;) {
      const opts = nextNodes(G, id).map((n, i) => n && { n, i }).filter(Boolean).filter(o => o.n.cost <= (c.chimes || 0));
      if (!opts.length) break;
      opts.sort((a, b) => a.n.cost - b.n.cost || a.i - b.i);
      if (!buyNode(G, id, opts[0].n.id)) break;
      bought++;
    }
  }
  return bought;
}
