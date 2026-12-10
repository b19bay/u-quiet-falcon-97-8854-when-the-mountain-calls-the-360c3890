// content.js — the pass's nouns: six gear verbs, five beasts, nine region
// kinds, three quests. Gear is never a stat bonus; each piece is an action
// with a visible cost, and only two pieces can be readied at once.

export const GEAR = {
  pitons: {
    name: 'pitons', glyph: 'i', charges: null,
    verb: 'anchor against wind and scree',
    cost: 'anchored, you cannot move',
    gate: 'strong wind lets a piton-hand through',
  },
  bell: {
    name: 'hand-bell', glyph: 'o', charges: null,
    verb: 'ring: beasts turn toward the sound',
    cost: 'everything awake hears you',
    gate: 'sleepers wake; a driven beast breaks',
  },
  oil: {
    name: 'oil flask', glyph: '!', charges: 3,
    verb: 'pour a slick a beast slides on',
    cost: '3 pours, then the flask is dry',
    gate: 'a charging beast falls on oil',
  },
  rope: {
    name: 'rope', glyph: 'r', charges: null,
    verb: 'drag a beast or boulder one tile',
    cost: 'the dragged thing ends beside you',
    gate: 'pull a foe off its telegraphed tile',
  },
  mirror: {
    name: 'mirror', glyph: 'm', charges: 3,
    verb: 'flash a gaze blind; light the dark',
    cost: '3 flashes before it cracks',
    gate: 'a readied mirror turns every gaze',
  },
  crampons: {
    name: 'crampons', glyph: 'c', charges: null,
    verb: 'hold on ice; kick a beast back',
    cost: 'loud on stone: sleepers stir',
    gate: 'ice holds a crampon-hand fast',
  },
};
export const GEAR_IDS = Object.keys(GEAR);

export const BEASTS = {
  wolf:  { name: 'wolf',       glyph: 'w', hp: 4,  dmg: 2, note: 'charges the tile it marks' },
  boar:  { name: 'boar',       glyph: 'b', hp: 6,  dmg: 3, note: 'slow, then very sudden' },
  lynx:  { name: 'lynx',       glyph: 'l', hp: 3,  dmg: 1, note: 'flees when hurt, calls kin' },
  owl:   { name: 'gloam owl',  glyph: 'e', hp: 3,  dmg: 1, note: 'its gaze stills you' },
  yeti:  { name: 'pass yeti',  glyph: 'Y', hp: 10, dmg: 3, note: 'the beast of the quest' },
};

export const INTENTS = {
  charge: 'CHARGE — strikes the red tile',
  prowl:  'PROWL — closing in',
  sleep:  'SLEEP — will not move',
  call:   'CALL — wakes the others',
  flee:   'FLEE — breaking away',
  gaze:   'GAZE — stills you unless mirrored',
};

export const REGION_KINDS = {
  trailhead: { names: ['Trailhead Shrine'],        floor: '.', scatter: [',', ',', 'T'] },
  pinewood:  { names: ['Pinewood', 'Old Pines'],    floor: ',', scatter: ['T', 'T', '.'] },
  scree:     { names: ['Scree Slope', 'Loose Shoulder'], floor: '%', scatter: ['%', '.', 'O'] },
  windcol:   { names: ['Wind Col', 'Howling Saddle'],    floor: '.', scatter: ['#', '%', ','] },
  icefall:   { names: ['Icefall', 'Blue Ice'],      floor: '=', scatter: ['=', '=', '#'] },
  darktarn:  { names: ['Dark Tarn', 'Black Water'], floor: ':', scatter: ['~', '~', ':'] },
  hollow:    { names: ['Beast Hollow', 'Den Hollow'],    floor: ',', scatter: ['T', 'O', '.'] },
  ruins:     { names: ['Shrine Ruins', 'Broken Steps'],  floor: '.', scatter: ['#', '+', ','] },
  summit:    { names: ['Summit Cairn', 'The High Cairn'], floor: '.', scatter: ['#', '%', '='] },
};

export const QUESTS = {
  relic: {
    title: 'Recover the relic',
    clue: (r) => `Clue: iron smell and old prayer flags — the relic sleeps in region ${r.n} (${r.name}).`,
    done: 'Relic in hand. Now bring it home.',
  },
  curse: {
    title: 'Break the curse',
    clue: (r) => `Clue: crows circle one stone and will not land — the curse stone stands in region ${r.n} (${r.name}).`,
    done: 'The curse stone cracks. The pass answers.',
  },
  beast: {
    title: 'Drive out the beast',
    clue: (r) => `Clue: prints too wide for any wolf, always uphill — the pass yeti dens in region ${r.n} (${r.name}).`,
    done: 'The yeti breaks for the far side. The pass is yours.',
  },
};

export const CHANGES = {
  flood:     'THE PASS HAS CHANGED: thaw flood drowned the low road home.',
  avalanche: 'THE PASS HAS CHANGED: an avalanche sealed one gate and opened a scree cut.',
  marks:     'THE PASS HAS CHANGED: curse marks spread over the trail; beasts wake angry.',
};

export const CREDITS = 'Code and ASCII art: original, drawn in glyphs. No external assets.';
