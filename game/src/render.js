// render.js — draws the pass and the panel. Everything the brief requires
// is on screen at once: seed, region n/9, quest, true clue, both hands,
// the pack, every beast's next move, and the choice it forces.

import { W, H } from './worldgen.js';
import { GEAR, CREDITS } from './content.js';
import { region, readied, intentText, choiceHint } from './rules.js';

const TILE_CLASS = {
  '#': 'rock', '.': 'trail', ',': 'grass', 'T': 'pine', '%': 'scree',
  '=': 'ice', '~': 'water', ':': 'dark', '>': 'wind', '<': 'wind',
  '+': 'shrine', 'H': 'gate', '*': 'relic', '&': 'curse', 'O': 'boulder',
};
const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;');

export function renderMap(s) {
  const r = region(s);
  const slicks = s.slicks[s.region] ?? new Set();
  const marks = new Set();
  for (const b of r.beasts)
    if (b.hp > 0 && (b.intent?.kind === 'charge' || b.intent?.kind === 'gaze'))
      marks.add(b.intent.tx + ',' + b.intent.ty);
  const dark = r.kind === 'darktarn';
  const viewR = readied(s, 'mirror') ? 8 : 4;
  let html = '';
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let glyph = r.grid[y][x], cls = TILE_CLASS[glyph] ?? 'trail';
      const item = r.items.find((i) => i.x === x && i.y === y);
      const beast = r.beasts.find((b) => b.hp > 0 && b.x === x && b.y === y);
      if (item) { glyph = '!'; cls = 'gear'; }
      if (slicks.has(x + ',' + y) && !beast) { glyph = 'o'; cls = 'oil'; }
      if (beast) { glyph = beast.glyph; cls = beast.questBeast ? 'yeti' : 'beast'; }
      if (x === s.player.x && y === s.player.y) { glyph = '@'; cls = 'player'; }
      if (marks.has(x + ',' + y)) cls += ' marked';
      if (dark && Math.abs(x - s.player.x) + Math.abs(y - s.player.y) > viewR) cls += ' unseen';
      html += `<span class="${cls}">${esc(glyph)}</span>`;
    }
    html += '\n';
  }
  return html;
}

function handLine(s, hand, label) {
  const gear = s.player.hands[hand];
  if (!gear) return `<div class="hand empty">${label}: empty hand</div>`;
  const g = GEAR[gear];
  const charges = g.charges === null ? '' : ` (${s.player.charges[gear]} left)`;
  return `<div class="hand">${label}: <b>${g.name}</b>${charges} — ${g.verb}. <i>${g.cost}.</i></div>`;
}

export function renderPanel(s) {
  const r = region(s);
  const q = s.pass.quest;
  const hp = '♥'.repeat(Math.max(0, s.player.hp)) + '·'.repeat(Math.max(0, s.player.maxHp - s.player.hp));
  const beasts = r.beasts.filter((b) => b.hp > 0)
    .sort((a, b) => (Math.abs(a.x - s.player.x) + Math.abs(a.y - s.player.y)) -
                    (Math.abs(b.x - s.player.x) + Math.abs(b.y - s.player.y)))
    .slice(0, 4)
    .map((b) => `<div class="intent"><b>${b.glyph}</b> ${b.name} hp ${b.hp} — ${intentText(b)}</div>`)
    .join('') || '<div class="intent">No beast in this region.</div>';
  const pack = s.player.pack.length
    ? s.player.pack.map((g) => GEAR[g].name).join(', ')
    : 'empty';
  const log = s.log.slice(-5).map((l) => `<div>${esc(l)}</div>`).join('');
  return `
    <div class="seed">Seed <b>${esc(s.seed)}</b> · Region <b>${s.region + 1}/9 — ${esc(r.name)}</b> · Turn ${s.turn}</div>
    <div class="hp">${hp} <span>${s.player.hp}/${s.player.maxHp}</span>${s.player.anchored ? ' <b>ANCHORED</b>' : ''}</div>
    <div class="quest"><b>Quest: ${q.title}</b>${q.done ? ' — done, get home' : ''}<br>${esc(q.clue)}</div>
    ${s.changed ? `<div class="changed">${esc(s.changeText)}</div>` : ''}
    <div class="hands">${handLine(s, 0, 'Left hand [Q]')}${handLine(s, 1, 'Right hand [E]')}
      <div class="pack">Pack (Z/X ready, costs a turn): ${pack}</div></div>
    <div class="intents"><b>Next moves, shown:</b>${beasts}</div>
    <div class="hint">${esc(choiceHint(s))}</div>
    <div class="log">${log}</div>`;
}

export function renderPassMap(s) {
  const cells = s.pass.regions.map((r) => {
    const marks = [
      r.index === s.region ? '@ you' : r.visited ? 'visited' : 'unseen',
      r.index === s.pass.quest.targetRegion ? '! quest' : '',
      s.changed ? '~ changed' : '',
    ].filter(Boolean).join(' · ');
    return `<div class="cell${r.index === s.region ? ' here' : ''}"><b>${r.index + 1}. ${esc(r.name)}</b><br>${marks}</div>`;
  }).join('');
  return `<div class="overlay"><h2>The pass — nine regions</h2>
    <div class="passgrid">${cells}</div>
    <p>Quest: ${s.pass.quest.title}. ${esc(s.pass.quest.clue)}</p>
    <p class="dim">M closes the map. H on the trail is a pass gate.</p></div>`;
}

export function renderOutcome(s) {
  const won = s.outcome === 'won';
  const visited = s.pass.regions.filter((r) => r.visited).length;
  return `<div class="overlay outcome">
    <h2>${won ? 'THE PASS LETS YOU GO' : 'THE MOUNTAIN KEEPS YOU'}</h2>
    <p>${won ? 'Quest settled, changed pass crossed back, shrine reached.'
              : 'Death ends the run. The pass keeps its quest for the next seed.'}</p>
    <p>Seed ${esc(s.seed)} · Quest: ${s.pass.quest.title} (${s.pass.quest.done ? 'settled' : 'unsettled'})
       · Regions seen ${visited}/9 · Turns ${s.turn} · Beasts down ${s.kills}</p>
    <p>Hands at the end: ${s.player.hands.map((g) => (g ? GEAR[g].name : 'empty')).join(' + ')}</p>
    <p class="dim">R climbs again on a new seed. ${CREDITS}</p></div>`;
}

export function render(s, els, view) {
  els.map.innerHTML = renderMap(s);
  els.panel.innerHTML = renderPanel(s);
  els.overlay.innerHTML = s.outcome ? renderOutcome(s)
    : view === 'map' ? renderPassMap(s) : '';
  els.overlay.style.display = els.overlay.innerHTML ? 'flex' : 'none';
}
