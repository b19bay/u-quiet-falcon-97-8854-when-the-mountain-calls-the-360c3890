// rules.js — keyboard turns, telegraphed beast intents, and the two-hands
// gear system. An ordinary encounter is a choice you can read: every beast
// shows its next move, swapping hands costs a turn, and each tool is a verb.

import { generatePass, W, H, PASSABLE } from './worldgen.js';
import { GEAR, INTENTS, CHANGES } from './content.js';
import { makeRng } from './rng.js';

export function createRun(seed) {
  const pass = generatePass(seed);
  const state = {
    pass, seed: pass.seed, rng: makeRng(pass.seed + ':run'),
    region: pass.start.region, turn: 0, log: [], outcome: null,
    changed: false, changeText: '', stunned: false, yetiScares: 0,
    slicks: {}, facing: [1, 0], kills: 0,
    player: {
      x: pass.start.x, y: pass.start.y, hp: 12, maxHp: 12,
      hands: [null, null], pack: [], anchored: false,
      charges: Object.fromEntries(Object.entries(GEAR).map(([k, v]) => [k, v.charges])),
    },
  };
  say(state, 'The shrine bell is silent. The pass is open.');
  say(state, pass.quest.clue);
  ensureIntents(state);
  return state;
}

export const region = (s) => s.pass.regions[s.region];
export const tileAt = (s, x, y) => region(s).grid[y]?.[x] ?? '#';
export const beastAt = (s, x, y) => region(s).beasts.find((b) => b.hp > 0 && b.x === x && b.y === y);
export const readied = (s, gear) => s.player.hands.includes(gear);
export function say(s, text) { s.log.push(text); if (s.log.length > 40) s.log.shift(); }
const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function giveGear(s, gear, hand = -1) {
  if (hand >= 0) s.player.hands[hand] = gear;
  else if (!s.player.pack.includes(gear) && !readied(s, gear)) s.player.pack.push(gear);
}
export function enterRegion(s, index, x, y) {
  s.region = index;
  s.player.x = x; s.player.y = y;
  region(s).visited = true;
  ensureIntents(s);
}

function rollIntent(s, b) {
  const d = dist(b, s.player);
  if (b.hp * 2 <= b.maxHp && s.rng.chance(0.55)) b.intent = { kind: 'flee' };
  else if (b.kind === 'owl' && d <= 5 && s.rng.chance(0.7)) b.intent = { kind: 'gaze', tx: s.player.x, ty: s.player.y };
  else if (d <= 4 && s.rng.chance(0.75)) b.intent = { kind: 'charge', tx: s.player.x, ty: s.player.y };
  else if (s.rng.chance(0.18)) b.intent = { kind: 'sleep' };
  else if (s.rng.chance(0.16)) b.intent = { kind: 'call' };
  else b.intent = { kind: 'prowl' };
}
export function ensureIntents(s) {
  for (const b of region(s).beasts) if (b.hp > 0 && !b.intent) rollIntent(s, b);
}
export const intentText = (b) => INTENTS[b.intent?.kind ?? 'prowl'];

function stepToward(s, b, tx, ty, steps) {
  for (let i = 0; i < steps; i++) {
    const dx = Math.sign(tx - b.x), dy = Math.sign(ty - b.y);
    const tries = Math.abs(tx - b.x) > Math.abs(ty - b.y) ? [[dx, 0], [0, dy]] : [[0, dy], [dx, 0]];
    let moved = false;
    for (const [mx, my] of tries) {
      if (!mx && !my) continue;
      const nx = b.x + mx, ny = b.y + my;
      if (PASSABLE.has(tileAt(s, nx, ny)) && !beastAt(s, nx, ny) && !(nx === s.player.x && ny === s.player.y)) {
        b.x = nx; b.y = ny; moved = true;
        const slick = s.slicks[s.region];
        if (slick?.has(nx + ',' + ny)) {
          say(s, `The ${b.name} hits the oil and goes down hard.`);
          b.hp -= 1; b.intent = { kind: 'sleep' };
          const sx = nx + mx, sy = ny + my;
          if (PASSABLE.has(tileAt(s, sx, sy)) && !beastAt(s, sx, sy)) { b.x = sx; b.y = sy; }
          return;
        }
        break;
      }
    }
    if (!moved) break;
  }
}

function hurt(s, dmg, why) {
  s.player.hp -= dmg;
  say(s, `${why} (-${dmg} hp)`);
  if (s.player.hp <= 0) { s.outcome = 'dead'; say(s, 'The mountain keeps you.'); }
}

function questDone(s) {
  s.pass.quest.done = true;
  say(s, s.pass.quest.doneText);
  changePass(s);
}

export function settleQuest(s) { if (!s.pass.quest.done) questDone(s); }

function changePass(s) {
  s.changed = true;
  s.changeText = CHANGES[s.pass.changeType];
  say(s, s.changeText);
  if (s.pass.changeType === 'flood') {
    for (const idx of [1, 3]) {
      const r = s.pass.regions[idx];
      for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++)
        if ((r.grid[y][x] === '.' || r.grid[y][x] === ',') && (x + y) % 3 === 0) r.grid[y][x] = '~';
    }
  } else if (s.pass.changeType === 'avalanche') {
    const r = s.pass.regions[4];
    if (r.gates.S) { r.grid[r.gates.S.y - 1][r.gates.S.x] = 'O'; r.grid[r.gates.S.y - 1][r.gates.S.x - 1] = 'O'; }
    for (let x = 4; x < W - 4; x += 3) if (r.grid[3][x] === '#') r.grid[3][x] = '%';
  } else {
    for (const r of s.pass.regions)
      for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++)
        if (r.grid[y][x] === ',' && (x * y) % 7 === 0) r.grid[y][x] = ':';
    for (const b of region(s).beasts) if (b.hp > 0) b.intent = { kind: 'charge', tx: s.player.x, ty: s.player.y };
  }
}

function beastsTurn(s) {
  for (const b of region(s).beasts) {
    if (b.hp <= 0 || s.outcome) continue;
    const it = b.intent ?? { kind: 'prowl' };
    if (it.kind === 'charge') {
      stepToward(s, b, it.tx, it.ty, 2);
      if (s.player.x === it.tx && s.player.y === it.ty && dist(b, s.player) <= 1)
        hurt(s, s.player.anchored ? Math.max(1, b.dmg - 1) : b.dmg, `The ${b.name} strikes the marked tile`);
      else if (dist(b, s.player) <= 1) say(s, `The ${b.name} lunges past where you stood.`);
    } else if (it.kind === 'prowl') stepToward(s, b, s.player.x, s.player.y, 1);
    else if (it.kind === 'flee') {
      stepToward(s, b, b.x + Math.sign(b.x - s.player.x) * 4, b.y + Math.sign(b.y - s.player.y) * 4, 2);
      if (b.questBeast && dist(b, s.player) > 6) { b.hp = 0; questDone(s); }
    } else if (it.kind === 'call') {
      say(s, `The ${b.name} calls. Heads lift across the slope.`);
      for (const o of region(s).beasts) if (o !== b && o.hp > 0) o.intent = { kind: 'charge', tx: s.player.x, ty: s.player.y };
    } else if (it.kind === 'gaze') {
      if (readied(s, 'mirror')) { say(s, `Your mirror turns the ${b.name}'s gaze back on itself.`); b.intent = { kind: 'flee' }; continue; }
      if (dist(b, s.player) <= 5) { s.stunned = true; hurt(s, 1, `The ${b.name}'s gaze stills your hands`); }
    }
    if (b.hp > 0 && b.intent?.kind !== 'sleep') rollIntent(s, b);
    else if (b.hp > 0) b.intent = s.rng.chance(0.5) ? { kind: 'prowl' } : { kind: 'sleep' };
  }
  region(s).beasts = region(s).beasts.filter((b) => b.hp > 0 || b.questBeast);
}

function strike(s, b) {
  let dmg = 2;
  if (readied(s, 'crampons')) dmg = 3;
  b.hp -= dmg;
  say(s, `You strike the ${b.name} (-${dmg}).`);
  if (b.hp <= 0) {
    s.kills++;
    say(s, `The ${b.name} is down.`);
    if (b.questBeast) questDone(s);
  } else if (b.questBeast && b.hp <= 3) {
    b.hp = 0; say(s, 'Wounded, the yeti breaks for the far side.'); questDone(s);
  }
}

function useGear(s, hand) {
  const gear = s.player.hands[hand];
  if (!gear) { say(s, 'That hand is empty.'); return false; }
  const p = s.player;
  if (gear === 'pitons') {
    p.anchored = !p.anchored;
    say(s, p.anchored ? 'You drive the pitons and anchor. Wind and scree cannot move you.' : 'You pull the pitons free.');
  } else if (gear === 'bell') {
    say(s, 'You ring the hand-bell. Every head turns toward the sound.');
    for (const b of region(s).beasts) {
      if (b.hp <= 0) continue;
      b.intent = { kind: 'charge', tx: p.x, ty: p.y };
      if (b.questBeast && dist(b, p) <= 4) {
        s.yetiScares++;
        say(s, `The yeti flinches from the bell (${s.yetiScares}/2).`);
        if (s.yetiScares >= 2) { b.hp = 0; questDone(s); }
      }
    }
  } else if (gear === 'oil') {
    if (p.charges.oil <= 0) { say(s, 'The oil flask is dry.'); return false; }
    p.charges.oil--;
    const tx = p.x + s.facing[0], ty = p.y + s.facing[1];
    (s.slicks[s.region] ??= new Set()).add(tx + ',' + ty);
    say(s, `You pour oil on the tile ahead (${p.charges.oil} pours left).`);
  } else if (gear === 'rope') {
    const near = region(s).beasts.filter((b) => b.hp > 0 && dist(b, p) <= 3 && dist(b, p) > 1)
      .sort((a, b) => dist(a, p) - dist(b, p))[0];
    if (!near) { say(s, 'Nothing within rope reach.'); return false; }
    const nx = near.x + Math.sign(p.x - near.x), ny = near.y + Math.sign(p.y - near.y);
    if (PASSABLE.has(tileAt(s, nx, ny)) && !beastAt(s, nx, ny)) {
      near.x = nx; near.y = ny;
      say(s, `You drag the ${near.name} one tile toward you, off its mark.`);
      near.intent = { kind: 'prowl' };
    } else say(s, 'The rope snags; the beast holds.');
  } else if (gear === 'mirror') {
    if (p.charges.mirror <= 0) { say(s, 'The mirror is cracked dark.'); return false; }
    p.charges.mirror--;
    let any = false;
    for (const b of region(s).beasts) if (b.hp > 0 && b.kind === 'owl') { b.intent = { kind: 'flee' }; any = true; }
    say(s, any ? `You flash the mirror; the gloam owl breaks away (${p.charges.mirror} flashes left).`
               : `You flash the mirror over the slope (${p.charges.mirror} flashes left).`);
  } else if (gear === 'crampons') {
    const near = region(s).beasts.find((b) => b.hp > 0 && dist(b, p) <= 1);
    if (!near) { say(s, 'You stamp the crampons; ice and stone hold.'); return true; }
    near.hp -= 1;
    const nx = near.x + Math.sign(near.x - p.x), ny = near.y + Math.sign(near.y - p.y);
    if (PASSABLE.has(tileAt(s, nx, ny)) && !beastAt(s, nx, ny)) { near.x = nx; near.y = ny; }
    say(s, `You kick the ${near.name} back with the crampons.`);
    if (near.hp <= 0) { s.kills++; say(s, `The ${near.name} is down.`); if (near.questBeast) questDone(s); }
  }
  return true;
}

function cycleHand(s, hand) {
  const p = s.player;
  if (!p.pack.length) { say(s, 'Your pack holds nothing to ready.'); return false; }
  const next = p.pack.shift();
  if (p.hands[hand]) p.pack.push(p.hands[hand]);
  p.hands[hand] = next;
  say(s, `You ready the ${GEAR[next].name} in your ${hand === 0 ? 'left' : 'right'} hand. The swap costs a turn.`);
  return true;
}

function movePlayer(s, dx, dy) {
  const p = s.player;
  s.facing = [dx, dy];
  if (p.anchored) { say(s, 'Anchored by the pitons, you cannot move.'); return false; }
  const nx = p.x + dx, ny = p.y + dy;
  const beast = beastAt(s, nx, ny);
  if (beast) { strike(s, beast); return true; }
  const tile = tileAt(s, nx, ny);
  if (tile === 'H') {
    const gate = Object.values(region(s).gates).find((g) => g.x === nx && g.y === ny);
    const dest = s.pass.regions[gate.to];
    const back = Object.values(dest.gates).find((g) => g.to === s.region);
    enterRegion(s, gate.to, back.x + Math.sign((W >> 1) - back.x), back.y + Math.sign((H >> 1) - back.y));
    say(s, `Region ${gate.to + 1}/9 — ${dest.name}.`);
    return true;
  }
  if (!PASSABLE.has(tile)) { say(s, tile === 'T' ? 'Pines block the way.' : 'Rock. No way through.'); return false; }
  if ((tile === '>' || tile === '<') && !readied(s, 'pitons')) {
    say(s, 'The wind lane shoves you back. A piton-hand could cross.');
    return true; // the attempt costs the turn: gear gates danger
  }
  p.x = nx; p.y = ny;
  if (tile === '=' && (dx || dy) && !readied(s, 'crampons')) {
    let sx = nx, sy = ny;
    while (tileAt(s, sx + dx, sy + dy) === '=' && !beastAt(s, sx + dx, sy + dy)) { sx += dx; sy += dy; }
    if (sx !== nx || sy !== ny) { p.x = sx; p.y = sy; say(s, 'Ice takes your feet; you slide. Crampons would hold.'); }
  }
  if (tile === '%' && !readied(s, 'pitons') && !readied(s, 'rope') && s.rng.chance(0.4)) {
    hurt(s, 1, 'Scree gives way under you');
  }
  const item = region(s).items.find((i) => i.x === p.x && i.y === p.y);
  if (item) {
    region(s).items = region(s).items.filter((i) => i !== item);
    const empty = p.hands.indexOf(null);
    if (empty >= 0) { p.hands[empty] = item.gear; say(s, `You take the ${GEAR[item.gear].name} in your ${empty === 0 ? 'left' : 'right'} hand: ${GEAR[item.gear].verb}.`); }
    else { p.pack.push(item.gear); say(s, `You pack the ${GEAR[item.gear].name}: ${GEAR[item.gear].verb}.`); }
  }
  if (tile === '*' && !s.pass.quest.done) { region(s).grid[p.y][p.x] = '.'; questDone(s); }
  if (tile === '&' && !s.pass.quest.done) { region(s).grid[p.y][p.x] = '.'; questDone(s); }
  if (tile === '+' && s.region === 0 && s.pass.quest.done && !s.outcome) {
    s.outcome = 'won';
    say(s, 'You lay the quest down at the shrine. The pass lets you go.');
  }
  return true;
}

export function playerAction(s, action) {
  if (s.outcome) return s;
  if (s.stunned) { s.stunned = false; say(s, 'Stillness holds you; the turn passes.'); s.turn++; beastsTurn(s); return s; }
  let spent = false;
  if (action.type === 'move') spent = movePlayer(s, action.dx, action.dy);
  else if (action.type === 'wait') { say(s, 'You wait, watching the intents.'); spent = true; }
  else if (action.type === 'use') spent = useGear(s, action.hand);
  else if (action.type === 'cycle') spent = cycleHand(s, action.hand);
  if (spent && !s.outcome) { s.turn++; beastsTurn(s); ensureIntents(s); }
  return s;
}

export function choiceHint(s) {
  const near = region(s).beasts.filter((b) => b.hp > 0)
    .sort((a, b) => dist(a, s.player) - dist(b, s.player))[0];
  if (!near) return 'No beast near. Cross, read the clue, mind the gear gates.';
  const hands = s.player.hands.map((g) => (g ? GEAR[g].name : 'empty')).join(' + ');
  if (near.intent?.kind === 'charge')
    return `Choice: step off the red tile, spend a tool (${hands}), or swap hands — swapping costs the turn it charges.`;
  if (near.intent?.kind === 'gaze')
    return readied(s, 'mirror') ? 'Choice: your mirror turns the gaze — press in, or flash it to drive the owl off.'
      : 'Choice: break its line of sight, or ready the mirror before the gaze stills you.';
  if (near.intent?.kind === 'sleep')
    return 'Choice: slip past the sleeper, or ring the bell and pull every beast toward you.';
  return `Choice: strike, spend a tool (${hands}), or give ground — its next move is shown.`;
}
