// main.js — boots a run from the seed in the address (?seed=...), binds
// keyboard turns to the rules, and stages the four screenshot states from
// real game states (cover encounter, pass map, changed return, run's end).

import { createRun, playerAction, giveGear, enterRegion, say, settleQuest } from './rules.js';
import { render } from './render.js';
import { bindInput } from './input.js';
import { PASSABLE } from './worldgen.js';

const params = new URLSearchParams(location.search);
const seed = params.get('seed') || '20261244';
let state = createRun(seed);
let view = 'play';
const els = {
  map: document.getElementById('map'),
  panel: document.getElementById('panel'),
  overlay: document.getElementById('overlay'),
};
const draw = () => render(state, els, view);

function regionOfKind(kind) { return state.pass.regions.find((r) => r.kind === kind); }
function openTile(region, nearX, nearY) {
  let best = null, bestD = 1e9;
  for (let y = 1; y < region.grid.length - 1; y++)
    for (let x = 1; x < region.grid[0].length - 1; x++)
      if (PASSABLE.has(region.grid[y][x]) && region.grid[y][x] !== 'H') {
        const d = Math.abs(x - nearX) + Math.abs(y - nearY);
        if (d < bestD) { bestD = d; best = { x, y }; }
      }
  return best;
}
function markVisited(upto) {
  for (const r of state.pass.regions) if (r.index <= upto) r.visited = true;
}

// Cover: an ordinary encounter mid-choice in the wind col — a wolf marking
// the player's tile, a gloam owl about to gaze, pitons and bell readied.
function stageCover() {
  const wind = regionOfKind('windcol');
  markVisited(wind.index);
  giveGear(state, 'pitons', 0);
  giveGear(state, 'bell', 1);
  for (const g of ['oil', 'rope', 'mirror']) giveGear(state, g);
  const spot = openTile(wind, 18, 10);
  enterRegion(state, wind.index, spot.x, spot.y);
  state.player.hp = 9;
  state.turn = 47;
  const [wolf, owl] = wind.beasts;
  if (wolf) {
    wolf.kind = 'wolf'; wolf.name = 'wolf'; wolf.glyph = 'w'; wolf.hp = 4;
    wolf.x = spot.x + 3; wolf.y = spot.y;
    wolf.intent = { kind: 'charge', tx: spot.x, ty: spot.y };
  }
  if (owl) {
    owl.kind = 'owl'; owl.name = 'gloam owl'; owl.glyph = 'e'; owl.hp = 3;
    owl.x = spot.x - 2; owl.y = spot.y - 3;
    owl.intent = { kind: 'gaze', tx: spot.x, ty: spot.y };
  }
  say(state, 'Wind lanes howl east and west. Your piton-hand holds.');
  say(state, 'The wolf marks your tile. The owl opens its eyes.');
}

// Pass map: six regions seen, quest and clue on screen.
function stageMap() {
  markVisited(5);
  giveGear(state, 'pitons', 0);
  giveGear(state, 'crampons', 1);
  for (const g of ['bell', 'oil', 'mirror']) giveGear(state, g);
  const r = state.pass.regions[4];
  const spot = openTile(r, 18, 10);
  enterRegion(state, 4, spot.x, spot.y);
  state.turn = 63;
  view = 'map';
}

// Changed return: quest settled, the pass altered, home still far.
function stageReturn() {
  markVisited(8);
  giveGear(state, 'pitons', 0);
  giveGear(state, 'rope', 1);
  for (const g of ['bell', 'oil', 'crampons']) giveGear(state, g);
  settleQuest(state);
  const r = state.pass.regions[1];
  const spot = openTile(r, 14, 10);
  enterRegion(state, 1, spot.x, spot.y);
  state.player.hp = 7;
  state.turn = 96;
  say(state, 'Quest settled. The way back is not the way up.');
}

// Run's end: death with the quest settled, outcome and credits shown.
function stageEnd() {
  markVisited(7);
  giveGear(state, 'pitons', 0);
  giveGear(state, 'mirror', 1);
  settleQuest(state);
  const r = state.pass.regions[1];
  const spot = openTile(r, 18, 10);
  enterRegion(state, 1, spot.x, spot.y);
  state.turn = 118;
  state.kills = 5;
  state.player.hp = 0;
  state.outcome = 'dead';
  say(state, 'So close to the shrine. The mountain keeps you.');
}

const shot = params.get('shot');
if (shot === 'cover') stageCover();
else if (shot === 'map') stageMap();
else if (shot === 'return') stageReturn();
else if (shot === 'end') stageEnd();

bindInput(
  (action) => { view = 'play'; playerAction(state, action); draw(); },
  (next) => { view = view === next ? 'play' : next; draw(); },
  () => {
    const nextSeed = String(100000 + Math.floor(Math.random() * 900000));
    location.search = '?seed=' + nextSeed;
  },
);
draw();
