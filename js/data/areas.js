// Road layouts. Object types: npc foe echo chest trigger camp save shop exit (see docs/architecture.md).
// Exits either go `to` an area (at `atX`) or run a `scene` (which usually ends with {area:...}).
// `chapter` is applied to G.chapter on entry.
export const AREAS = {
  caldmere: {
    name: 'Caldmere', sub: 'The foundry town', backdrop: 'caldmere', music: 'caldmere', length: 2600, chapter: 0,
    objects: [
      { x: 520, type: 'npc', look: 'tam', name: 'Old Tam', scene: 'cald_tam' },
      { x: 1080, type: 'npc', look: 'elder', name: 'Townsman', scene: 'cald_townsman' },
      { x: 1480, type: 'chest', id: 'cald_c1', give: { tonic: 2 } },
      { x: 1900, type: 'save' },
      { x: 2440, type: 'exit', scene: 'cald_bell', label: 'The First Bell', prop: 'door' },
    ],
  },
  fens_road: {
    name: 'The Marrow Fens', sub: 'Chapter One', backdrop: 'fens', music: 'road_fens', length: 4600, chapter: 1,
    objects: [
      { x: 400, type: 'trigger', scene: 'fens_arrive', once: true },
      { x: 720, type: 'npc', look: 'bargeman', name: 'Bargeman', scene: 'fens_bargeman' },
      { x: 1120, type: 'foe', enc: 'fens_1', look: 'reedwight' },
      { x: 1460, type: 'chest', id: 'fens_c1', give: { tonic: 2 } },
      { x: 1820, type: 'echo', enc: 'fens_echo', look: 'wisp' },
      { x: 2180, type: 'shop', shop: 'fens', name: 'Barge Stall' },
      { x: 2650, type: 'foe', enc: 'fens_2', look: 'boglamp' },
      { x: 3020, type: 'chest', id: 'fens_c2', coin: 80, give: { tonic: 1 } },
      { x: 3420, type: 'camp', scene: 'camp1' },
      { x: 3780, type: 'save' },
      { x: 4440, type: 'exit', to: 'fens_shrine', atX: 100, label: 'The Shrine' },
    ],
  },
  fens_shrine: {
    name: 'Shrine of the Second Bell', sub: 'The Marrow Fens', backdrop: 'fens_shrine', music: 'shrine', length: 2200, chapter: 1,
    objects: [
      { x: 820, type: 'foe', enc: 'fens_3', look: 'mirecrab' },
      { x: 1400, type: 'save' },
      { x: 2040, type: 'exit', scene: 'fens_bell', label: 'The Second Bell', prop: 'door' },
    ],
  },
  lanthorn_road: {
    name: 'Lanthorn, the Lamp City', sub: 'Chapter Two', backdrop: 'lanthorn', music: 'lanthorn', length: 4400, chapter: 2,
    objects: [
      { x: 380, type: 'trigger', scene: 'lan_arrive', once: true },
      { x: 980, type: 'foe', enc: 'lan_1', look: 'inkmoth' },
      { x: 1380, type: 'chest', id: 'lan_c1', give: { tonic: 2 } },
      { x: 1700, type: 'echo', enc: 'lan_echo', look: 'wisp' },
      { x: 2100, type: 'shop', shop: 'lanthorn', name: 'Lamp-Market' },
      { x: 2560, type: 'foe', enc: 'lan_2', look: 'pageghast' },
      { x: 2960, type: 'chest', id: 'lan_c2', coin: 120 },
      { x: 3300, type: 'camp', scene: 'camp2' },
      { x: 3650, type: 'save' },
      { x: 4260, type: 'exit', to: 'archive', atX: 100, label: 'The Archive' },
    ],
  },
  archive: {
    name: 'The Archive', sub: 'Beneath Lanthorn', backdrop: 'archive', music: 'shrine', length: 2200, chapter: 2,
    objects: [
      { x: 820, type: 'foe', enc: 'lan_3', look: 'lampwraith' },
      { x: 1180, type: 'chest', id: 'arc_c1', give: { tonic: 1 } },
      { x: 1450, type: 'save' },
      { x: 2040, type: 'exit', scene: 'lan_bell', label: 'The Third Bell', prop: 'door' },
    ],
  },
  stair_road: {
    name: 'The Stair of Saints', sub: 'Chapter Three', backdrop: 'stair', music: 'stair', length: 4400, chapter: 3,
    objects: [
      { x: 400, type: 'trigger', scene: 'stair_arrive', once: true },
      { x: 1000, type: 'foe', enc: 'stair_1', look: 'snowkite' },
      { x: 1400, type: 'chest', id: 'stair_c1', give: { tonic: 2 } },
      { x: 1760, type: 'echo', enc: 'stair_echo', look: 'wisp' },
      { x: 2160, type: 'shop', shop: 'stair', name: 'Pilgrim\'s Rest' },
      { x: 2600, type: 'foe', enc: 'stair_2', look: 'cairnback' },
      { x: 3000, type: 'chest', id: 'stair_c2', coin: 150 },
      { x: 3340, type: 'camp', scene: 'camp3' },
      { x: 3680, type: 'save' },
      { x: 4260, type: 'exit', to: 'highchoir', atX: 100, label: 'The Highchoir' },
    ],
  },
  highchoir: {
    name: 'The Highchoir', sub: 'The Stair of Saints', backdrop: 'highchoir', music: 'shrine', length: 2200, chapter: 3,
    objects: [
      { x: 820, type: 'foe', enc: 'stair_3', look: 'choirshade' },
      { x: 1450, type: 'save' },
      { x: 2040, type: 'exit', scene: 'stair_bell', label: 'The Fourth Bell', prop: 'door' },
    ],
  },
  hushed_road: {
    name: 'The Hushed Lands', sub: 'Chapter Four', backdrop: 'hushed', music: 'hushed', length: 4600, chapter: 4, hush: true,
    objects: [
      { x: 400, type: 'trigger', scene: 'hush_arrive', once: true },
      { x: 1050, type: 'foe', enc: 'hush_1', look: 'hollow' },
      { x: 1420, type: 'chest', id: 'hush_c1', give: { tonic: 2 } },
      { x: 1900, type: 'trigger', scene: 'hush_edric', once: true },
      { x: 2300, type: 'echo', enc: 'hush_echo', look: 'wisp' },
      { x: 2700, type: 'foe', enc: 'hush_2', look: 'hollowhound' },
      { x: 3080, type: 'shop', shop: 'hushed', name: 'Abandoned Stall' },
      { x: 3420, type: 'camp', scene: 'camp4' },
      { x: 3760, type: 'save' },
      { x: 4440, type: 'exit', to: 'hushed_shrine', atX: 100, label: 'The Silent Shrine' },
    ],
  },
  hushed_shrine: {
    name: 'The Silent Shrine', sub: 'The Hushed Lands', backdrop: 'hushed', music: 'hushed', length: 2200, chapter: 4, hush: true,
    objects: [
      { x: 820, type: 'foe', enc: 'hush_3', look: 'stillbell' },
      { x: 1450, type: 'save' },
      { x: 2040, type: 'exit', scene: 'hush_bell', label: 'The Fifth Bell', prop: 'door' },
    ],
  },
  mouth_road: {
    name: 'The Mouth', sub: 'Chapter Five', backdrop: 'mouth', music: 'mouth', length: 4400, chapter: 5,
    objects: [
      { x: 400, type: 'trigger', scene: 'mouth_arrive', once: true },
      { x: 1000, type: 'foe', enc: 'mouth_1', look: 'verger' },
      { x: 1400, type: 'chest', id: 'mouth_c1', give: { tonic: 3 } },
      { x: 1760, type: 'echo', enc: 'mouth_echo', look: 'wisp' },
      { x: 2160, type: 'shop', shop: 'mouth', name: 'Last Market' },
      { x: 2600, type: 'foe', enc: 'mouth_2', look: 'cantor' },
      { x: 3340, type: 'camp', scene: 'camp5' },
      { x: 3680, type: 'save' },
      { x: 4260, type: 'exit', scene: 'mouth_gate', label: 'The Sixth Bell', prop: 'door' },
    ],
  },
  lastbell: {
    name: 'The Last Bell', sub: 'At the Mouth of the world', backdrop: 'lastbell', music: 'final', length: 2000, chapter: 5,
    objects: [
      { x: 700, type: 'foe', enc: 'mouth_3', look: 'censer' },
      { x: 1250, type: 'save' },
      { x: 1840, type: 'exit', scene: 'last_bell', label: 'The Last Bell', prop: 'door' },
    ],
  },
};
