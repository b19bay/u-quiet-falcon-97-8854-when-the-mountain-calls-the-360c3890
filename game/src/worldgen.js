// worldgen.js — grows one seeded pass: nine connected regions in a 3x3
// climb, one quest with a true clue, and gear placed before the danger it
// gates. Pure and deterministic: same seed, same mountain, every time.

import { makeRng } from './rng.js';
import { REGION_KINDS, QUESTS, BEASTS } from './content.js';

export const W = 38;
export const H = 21;
export const PASSABLE = new Set(['.', ',', '%', '=', ':', '~', '>', '<', '+', 'H', '*', '&']);

const DIRS = { N: [0, -1], S: [0, 1], W: [-1, 0], E: [1, 0] };
export function neighbours(index) {
  const col = index % 3, row = Math.floor(index / 3), out = {};
  if (row > 0) out.N = index - 3;
  if (row < 2) out.S = index + 3;
  if (col > 0) out.W = index - 1;
  if (col < 2) out.E = index + 1;
  return out;
}

function carve(grid, x0, y0, x1, y1, floor, verticalFirst) {
  let x = x0, y = y0;
  const stamp = () => { if (x > 0 && y > 0 && x < W - 1 && y < H - 1) grid[y][x] = floor; };
  const walkX = () => { while (x !== x1) { stamp(); x += Math.sign(x1 - x); } };
  const walkY = () => { while (y !== y1) { stamp(); y += Math.sign(y1 - y); } };
  if (verticalFirst) { walkY(); walkX(); } else { walkX(); walkY(); }
  stamp();
}

function freeTile(rng, grid, taken) {
  for (let tries = 0; tries < 400; tries++) {
    const x = rng.range(2, W - 3), y = rng.range(2, H - 3);
    if (PASSABLE.has(grid[y][x]) && grid[y][x] !== 'H' && !taken.has(x + ',' + y)) {
      taken.add(x + ',' + y);
      return { x, y };
    }
  }
  return { x: W >> 1, y: H >> 1 };
}

const BEAST_POOL = {
  pinewood: ['wolf', 'lynx'], scree: ['lynx', 'boar'], windcol: ['wolf', 'lynx'],
  icefall: ['lynx', 'wolf'], darktarn: ['owl', 'wolf'], hollow: ['boar', 'wolf'],
  ruins: ['owl', 'boar'], summit: ['wolf', 'boar'], trailhead: [],
};

export function generatePass(seed) {
  const rng = makeRng(seed);
  // Region kinds by altitude band, shuffled inside each band by the seed.
  const kinds = ['trailhead',
    ...rng.shuffle(['pinewood', 'scree']),
    ...rng.shuffle(['windcol', 'icefall', 'darktarn']),
    ...rng.shuffle(['hollow', 'ruins']),
    'summit'];
  const questType = rng.pick(['relic', 'curse', 'beast']);
  const targetIndex = rng.pick([7, 8]);
  const changeType = rng.pick(['flood', 'avalanche', 'marks']);

  // Gate positions on shared edges, agreed by both neighbours.
  const gateAt = {}; // "index:dir" -> coordinate along the edge
  for (let i = 0; i < 9; i++) {
    const col = i % 3, row = Math.floor(i / 3);
    if (col < 2) gateAt[i + ':E'] = rng.range(4, H - 5);
    if (row < 2) gateAt[i + ':S'] = rng.range(5, W - 6);
  }

  const regions = kinds.map((kind, index) => {
    const spec = REGION_KINDS[kind];
    const grid = [];
    for (let y = 0; y < H; y++) {
      const row = [];
      for (let x = 0; x < W; x++) {
        if (x === 0 || y === 0 || x === W - 1 || y === H - 1) row.push('#');
        else if (rng.chance(0.16)) row.push(rng.pick(spec.scatter));
        else row.push(spec.floor);
      }
      grid.push(row);
    }
    if (kind === 'windcol') { // two marked wind lanes across the saddle
      for (const [y, dir] of [[7, '>'], [13, '<']])
        for (let x = 3; x < W - 3; x++) if (grid[y][x] !== '#') grid[y][x] = x % 2 ? dir : '.';
    }
    if (kind === 'darktarn') { // a black lake to walk around
      for (let y = 8; y < 13; y++) for (let x = 15; x < 24; x++) grid[y][x] = '~';
    }
    const gates = {};
    for (const [dir, to] of Object.entries(neighbours(index))) {
      let gx, gy;
      if (dir === 'E') { gx = W - 1; gy = gateAt[index + ':E']; }
      if (dir === 'W') { gx = 0; gy = gateAt[to + ':E']; }
      if (dir === 'S') { gx = gateAt[index + ':S']; gy = H - 1; }
      if (dir === 'N') { gx = gateAt[to + ':S']; gy = 0; }
      grid[gy][gx] = 'H';
      gates[dir] = { x: gx, y: gy, to };
      carve(grid, gx, gy, W >> 1, H >> 1, spec.floor === '~' ? '.' : spec.floor, dir === 'N' || dir === 'S');
      grid[gy][gx] = 'H'; // carving starts on the gate; stamp it back
    }
    return {
      index, kind, name: rng.pick(spec.names), grid, gates,
      beasts: [], items: [], visited: index === 0,
    };
  });

  // Shrine at the trailhead: where the run starts and must end.
  const home = regions[0];
  home.grid[H >> 1][W >> 1] = '+';
  const start = { region: 0, x: (W >> 1) - 2, y: H >> 1 };

  // Gear before its gate: pitons and bell low, oil/crampons/mirror mid,
  // rope higher. The wind col and icefall sit in regions 4-6 (index 3-5).
  const gearPlan = [['pitons', 1], ['bell', 1], ['oil', 2], ['crampons', 2], ['mirror', 3], ['rope', 4]];
  for (const [gear, regionIndex] of gearPlan) {
    const region = regions[regionIndex];
    const taken = new Set(region.items.map((i) => i.x + ',' + i.y));
    const spot = freeTile(rng, region.grid, taken);
    region.items.push({ gear, x: spot.x, y: spot.y });
  }

  // Beasts, thicker the higher you climb.
  for (const region of regions) {
    const count = region.index === 0 ? 0 : region.index < 3 ? 2 : 3;
    const taken = new Set(region.items.map((i) => i.x + ',' + i.y));
    for (let i = 0; i < count; i++) {
      const kind = rng.pick(BEAST_POOL[region.kind]);
      const spot = freeTile(rng, region.grid, taken);
      region.beasts.push({
        kind, name: BEASTS[kind].name, glyph: BEASTS[kind].glyph,
        x: spot.x, y: spot.y, hp: BEASTS[kind].hp, maxHp: BEASTS[kind].hp,
        dmg: BEASTS[kind].dmg, intent: null, questBeast: false,
      });
    }
  }

  // The quest object (or the yeti) in the target region, clue naming it.
  const target = regions[targetIndex];
  const taken = new Set([...target.items, ...target.beasts].map((i) => i.x + ',' + i.y));
  const spot = freeTile(rng, target.grid, taken);
  if (questType === 'relic') target.grid[spot.y][spot.x] = '*';
  if (questType === 'curse') target.grid[spot.y][spot.x] = '&';
  if (questType === 'beast') {
    target.beasts.push({
      kind: 'yeti', name: BEASTS.yeti.name, glyph: 'Y', x: spot.x, y: spot.y,
      hp: BEASTS.yeti.hp, maxHp: BEASTS.yeti.hp, dmg: BEASTS.yeti.dmg,
      intent: null, questBeast: true,
    });
  }
  const quest = {
    type: questType, title: QUESTS[questType].title,
    targetRegion: targetIndex, done: false,
    clue: QUESTS[questType].clue({ n: targetIndex + 1, name: target.name }),
    doneText: QUESTS[questType].done,
  };

  return { seed: String(seed), regions, quest, changeType, start };
}
