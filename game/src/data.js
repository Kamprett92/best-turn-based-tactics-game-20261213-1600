// PASANG — Tidebound Tactics: every name, class, ability and map in the game.
// The engine reads these tables; nothing here knows about canvas or input.

export const BOARD_W = 12;
export const BOARD_H = 8;

export const TERRAIN = {
  '.': { name: 'Causeway stone', cost: 1, cover: 0, elev: 0, pass: true, blurb: 'Firm footing. No cover.' },
  '=': { name: 'Bamboo bridge', cost: 1, cover: 0, elev: 0, pass: true, blurb: 'Narrow planks over the channel.' },
  '~': { name: 'Shallows', cost: 2, cover: 0, elev: -1, pass: true, blurb: 'Wading: slow, and attackers above you hit harder.' },
  'F': { name: 'Mangrove', cost: 2, cover: 25, elev: 0, pass: true, blurb: 'Roots and leaves: 25% cover, slow to cross.' },
  '^': { name: 'Reef crest', cost: 2, cover: 10, elev: 1, pass: true, blurb: 'High ground: +10% hit, +1 damage, 10% cover.' },
  'S': { name: 'Tide shrine', cost: 1, cover: 10, elev: 0, pass: true, blurb: 'Restores 4 HP at the start of your turn.' },
  '#': { name: 'Black rock', cost: 99, cover: 0, elev: 0, pass: false, blurb: 'Impassable. Blocks line of sight.' },
  'W': { name: 'Deep channel', cost: 99, cover: 0, elev: 0, pass: false, blurb: 'Too deep to cross. Blocks nothing but feet.' },
};

export const HEROES = [
  {
    id: 'laras', name: 'Laras', cls: 'Spear Warden', glyph: 'spear', color: '#ffb454', trim: '#7a3b12',
    hp: 30, move: 5, speed: 7, atk: 9, def: 3, hit: 90, range: [1, 1],
    blurb: 'Holds the causeway one thrust at a time.',
    abilities: [
      { id: 'pierce', name: 'Piercing Thrust', icon: '➤', cd: 2, kind: 'line', range: 2, power: 7, hit: 90,
        blurb: 'Strike the target and the foe directly behind it.' },
      { id: 'holdline', name: 'Hold the Line', icon: '⬢', cd: 3, kind: 'shieldAllies', range: 1, power: 8,
        blurb: 'Laras and adjacent allies gain an 8-point shield.' },
    ],
  },
  {
    id: 'bima', name: 'Bima', cls: 'Tide Archer', glyph: 'bow', color: '#5fd68a', trim: '#14532d',
    hp: 22, move: 5, speed: 9, atk: 8, def: 1, hit: 88, range: [2, 4],
    blurb: 'Reads the wind off the water; never shoots uphill twice.',
    abilities: [
      { id: 'volley', name: 'Arrow Volley', icon: '✦', cd: 3, kind: 'aoe', range: 4, power: 6, hit: 85, radius: 1,
        blurb: 'Rain arrows on a 3×3 patch. Hits friend and foe.' },
      { id: 'pin', name: 'Pinning Shot', icon: '◎', cd: 2, kind: 'shot', range: 4, power: 5, hit: 92, status: 'rooted',
        blurb: 'A shot through the foot: the target cannot move next turn.' },
    ],
  },
  {
    id: 'sinta', name: 'Sinta', cls: 'Shell Guardian', glyph: 'shell', color: '#f2e3c6', trim: '#8a6d3b',
    hp: 40, move: 4, speed: 4, atk: 8, def: 5, hit: 88, range: [1, 1],
    blurb: 'Carries a door of living shell. The tide breaks on her.',
    abilities: [
      { id: 'slam', name: 'Shell Slam', icon: '✸', cd: 2, kind: 'shot', range: 1, power: 7, hit: 85, knock: 1, status: 'stunned',
        blurb: 'Knock the target back a tile; it may lose its next turn.' },
      { id: 'aegis', name: 'Aegis of Foam', icon: '◍', cd: 3, kind: 'shieldSelf', range: 0, power: 12,
        blurb: 'Gain a 12-point shield and cleanse poison.' },
    ],
  },
  {
    id: 'raka', name: 'Raka', cls: 'Storm Caller', glyph: 'storm', color: '#7cc7ff', trim: '#1e3a8a',
    hp: 21, move: 5, speed: 8, atk: 9, def: 1, hit: 86, range: [1, 3],
    blurb: 'Bargains with the monsoon. The monsoon usually agrees.',
    abilities: [
      { id: 'chain', name: 'Chain Lightning', icon: 'ϟ', cd: 3, kind: 'chain', range: 3, power: 8, hit: 90,
        blurb: 'Lightning leaps to up to 2 more foes near the target.' },
      { id: 'monsoon', name: 'Monsoon Blessing', icon: '☂', cd: 4, kind: 'rain', range: 3, power: 9, radius: 1,
        blurb: 'Healing rain on a 3×3 patch: allies mend, foes are slowed.' },
    ],
  },
  {
    id: 'dara', name: 'Dara', cls: 'Reef Runner', glyph: 'dagger', color: '#ff7d9c', trim: '#831843',
    hp: 25, move: 7, speed: 11, atk: 7, def: 2, hit: 94, range: [1, 1],
    blurb: 'Crosses the reef at low tide without wetting her ankles.',
    abilities: [
      { id: 'lunge', name: 'Tide Lunge', icon: '»', cd: 2, kind: 'shot', range: 1, power: 10, hit: 92, critBonus: 25,
        blurb: 'A lunging strike with +25% critical chance.' },
      { id: 'smoke', name: 'Smoke Veil', icon: '≈', cd: 3, kind: 'veil', range: 0, power: 35,
        blurb: 'Vanish into smoke: +35% evasion until your next turn.' },
    ],
  },
];

export const FOES = {
  raider: {
    cls: 'Brine Raider', glyph: 'cutlass', color: '#e0655a', trim: '#571c16',
    hp: 24, move: 5, speed: 6, atk: 8, def: 2, hit: 86, range: [1, 1],
    blurb: 'A causeway toll-collector with a rusted cutlass.',
  },
  slinger: {
    cls: 'Reef Slinger', glyph: 'sling', color: '#c98be0', trim: '#4a1d5e',
    hp: 18, move: 5, speed: 8, atk: 7, def: 1, hit: 84, range: [2, 4],
    blurb: 'Hurls coral shards from the mangroves.',
  },
  brute: {
    cls: 'Coral Brute', glyph: 'brute', color: '#ff9d5c', trim: '#6e2f0e',
    hp: 44, move: 4, speed: 3, atk: 11, def: 4, hit: 82, range: [1, 1],
    blurb: 'Half man, half reef. All temper.',
  },
  hexer: {
    cls: 'Eel Hexer', glyph: 'eel', color: '#6ee7c8', trim: '#0b4f3f',
    hp: 19, move: 5, speed: 7, atk: 7, def: 1, hit: 88, range: [1, 3], poison: true,
    blurb: 'Her darts carry eel venom: 3 poison a turn.',
  },
  captain: {
    cls: 'Captain Wira', glyph: 'captain', color: '#ffd166', trim: '#5e4300',
    hp: 52, move: 5, speed: 6, atk: 11, def: 4, hit: 90, range: [1, 2], boss: true,
    blurb: 'Took the shrine bell and means to keep it. Defeat him.',
  },
};

export const MISSIONS = [
  {
    id: 'causeway', title: 'I. The Drowned Causeway', objective: 'rout',
    goal: 'Defeat every raider on the causeway.',
    intro: 'Raiders toll the causeway at low tide. Laras takes the Wardens out to reopen the road before the water returns.',
    map: [
      'WW..F...F..W',
      'W...~~..#..W',
      '..F.~~..F...',
      '....==......',
      '.^..==..F.^.',
      '....~~......',
      '..F.~~..#...',
      'W....F....^W',
    ],
    heroes: [[1, 3], [0, 2], [1, 4], [0, 5], [2, 6]],
    foes: [
      ['raider', 8, 3], ['raider', 9, 4], ['slinger', 10, 2],
      ['raider', 9, 6], ['hexer', 10, 5], ['brute', 8, 5],
    ],
  },
  {
    id: 'shrine', title: 'II. The Shrine of Returning Water', objective: 'seize',
    goal: 'Defeat the guard, or end a turn with a Warden on the shrine (S).',
    intro: 'The tide shrine keeps the channel charts. Take it back — by force, or by standing where the bell should ring.',
    map: [
      'WW.F....F.WW',
      'W..#..S..#..',
      '..F...==..F.',
      '.^....==....',
      '....~~..F.^.',
      '.F..~~......',
      '....#...F...',
      'WW....^...WW',
    ],
    heroes: [[1, 6], [0, 5], [2, 7], [0, 7], [3, 6]],
    foes: [
      ['raider', 7, 2], ['slinger', 9, 1], ['hexer', 8, 3],
      ['brute', 6, 1], ['raider', 9, 4], ['slinger', 10, 6], ['raider', 6, 4],
    ],
  },
  {
    id: 'bell', title: 'III. The Bell at High Water', objective: 'boss',
    goal: 'Defeat Captain Wira before the tide covers the reef.',
    intro: 'High water is coming and Wira holds the bell tower reef. One fight, on ground that is already disappearing.',
    map: [
      'WW..^..#..WW',
      'W.F....F....',
      '...~~==~~...',
      '.^..==S=..^.',
      '....==..F...',
      '..F.~~..#...',
      'W...~~....^W',
      'WW.F....F.WW',
    ],
    heroes: [[1, 3], [0, 2], [1, 4], [0, 5], [2, 6]],
    foes: [
      ['captain', 9, 3], ['brute', 8, 4], ['hexer', 10, 2],
      ['slinger', 10, 5], ['raider', 8, 2], ['raider', 7, 5], ['hexer', 9, 6],
    ],
  },
];

export const DIFFICULTIES = [
  { id: 'calm', name: 'Calm Water', foeHp: 0.85, foeAtk: -1, blurb: 'gentler foes' },
  { id: 'tide', name: 'Turning Tide', foeHp: 1, foeAtk: 0, blurb: 'the intended fight' },
  { id: 'storm', name: 'Storm Surge', foeHp: 1.2, foeAtk: 2, blurb: 'harder foes' },
];
