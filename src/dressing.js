/* DRESSING a generated deck: what makes a layout a place.

   Three things, each optional, laid on what generateDeck made:

     traps     hidden traps in the corridors and side rooms, each one an
               event card: the lead tests Awareness to spot it, and the GM
               presses what happened (missed it and it goes off, spotted and
               disarmed, spotted and gone round)
     rooms     a line of description for every room, read out when the
               party first sees it: a trigger that goes off on sight and
               does nothing but tell, so the GM can rewrite any of it
     gate      a barred gate on the way to the deepest room, and the lever
               that raises it somewhere the party can reach first

   All of it is made of things the map already keeps: triggers, doors and
   markers. The descriptions and the trap notes are this builder's own.

   Pure: see dressing.check.mjs. */

import { TRIGGER_PRESETS } from './triggers.js';
import { questRooms } from './missions.js';

export const TRAPS_MAX = 6;
export const MAX_TRIGGERS_HERE = 40;

const key = (x, y) => `${x},${y}`;
const parse = (k) => { const [x, y] = k.split(',').map(Number); return { x, y }; };

function rngFrom(seed) {
  let h = 2166136261;
  for (const ch of String(seed || 'dress')) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  let a = h >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (rng, list) => list[Math.floor(rng() * list.length)];

let seq = 0;
const tid = (rng, tag) => 't' + tag + (seq++).toString(36) + Math.floor(rng() * 1e9).toString(36);

function walk(floor, from, blocked = null) {
  const dist = { [from]: 0 };
  const prev = {};
  const q = [from];
  for (let i = 0; i < q.length; i++) {
    const p = parse(q[i]);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = key(p.x + dx, p.y + dy);
      if (!floor[k] || dist[k] != null || (blocked && blocked.has(k))) continue;
      dist[k] = dist[q[i]] + 1; prev[k] = q[i]; q.push(k);
    }
  }
  return { dist, prev };
}

/* ---------------------------------- traps ---------------------------------- */

// Where each kind of trap goes: a corridor gets the ones you step on, a room
// the ones that shut it or wake it.
const CORRIDOR_TRAPS = ['frag_mine', 'plasma_vent', 'deck_collapse'];
const ROOM_TRAPS = ['gas_trap', 'alarm', 'lumen_failure', 'hull_breach'];
const EFFECTS = ['reveal', 'contacts', 'doors', 'light', 'hazard', 'noise'];

/* A trap as an event card. It goes off as the party steps in; the GM asks
   for the Awareness Test and presses what came of it. Missing it is the
   preset's own effects, landed on its squares. */
export function trapTrigger(presetId, cells, rng = Math.random) {
  const p = TRIGGER_PRESETS.find((x) => x.id === presetId);
  if (!p || !cells.length) return null;
  const effects = Object.fromEntries(EFFECTS.map((e) => [e, p.patch[e]]));
  return {
    id: tid(rng, 'x'), name: `Trap: ${p.name}`, cells: cells.slice(0, 400),
    when: 'entered', armed: true, once: true,
    reveal: false, contacts: false, doors: '', light: '', hazard: '', noise: '', cue: '', handout: '',
    note: 'A hidden trap. Ask for the Awareness Test, then press what happened.',
    scene: `Hidden ${p.name.toLowerCase()}. Before it goes off, the lead character tests Awareness (-10) to spot it.`,
    choices: [
      { label: 'Missed it', outcome: p.patch.note, ...effects },
      { label: 'Spotted: disarm it', outcome: 'Tech-Use (+0), a Full Action. Passed: it is safe. Failed by three degrees or more: it goes off after all, as if missed.' },
      { label: 'Spotted: go round', outcome: 'They mark it and step round. It is still there for anyone who does not know.' }
    ]
  };
}

// The squares of the deck that are corridor: floor in no room and no door.
function corridorCells(gen, rooms) {
  const inRoom = new Set(rooms.flatMap((r) => r.cells));
  return Object.keys(gen.floor || {}).filter((k) => gen.floor[k] && !inRoom.has(k) && !(gen.doors || {})[k]);
}

/* `count` traps, kept out of the room the party arrives in and off squares
   another trigger already uses. Corridor traps are a short run of corridor;
   room traps take the room. Spread as far from each other as they go. */
export function placeTraps(gen, { count = 3, seed = '', start = null, taken = [] } = {}) {
  const n = Math.max(0, Math.min(TRAPS_MAX, Math.round(Number(count)) || 0));
  if (!n) return [];
  const rng = rngFrom(`${seed}:traps`);
  const rooms = questRooms(gen);
  const startKey = start ? key(start.x, start.y) : null;
  const startRoom = rooms.find((r) => startKey && r.cells.includes(startKey));
  const used = new Set([...(taken || []), ...(startRoom ? startRoom.cells : [])]);
  const corridors = corridorCells(gen, rooms).filter((k) => !used.has(k));
  const sideRooms = rooms.filter((r) => r !== startRoom && !r.cells.some((k) => used.has(k)));
  // Candidates: a place, and how to make the trap there.
  const spots = [
    ...corridors.map((k) => ({ at: k, kind: 'corridor' })),
    ...sideRooms.map((r) => ({ at: r.mid, kind: 'room', room: r }))
  ];
  const out = [];
  const placed = [];
  while (out.length < n && spots.length) {
    // The spot farthest from every trap so far (and from the start), a
    // little shuffled so two seeds do not lay the same pattern.
    const anchors = [...placed, ...(startKey ? [startKey] : [])];
    let best = -1, bestD = -1;
    for (let i = 0; i < spots.length; i++) {
      const p = parse(spots[i].at);
      const d = anchors.length
        ? Math.min(...anchors.map((a) => { const q = parse(a); return Math.abs(p.x - q.x) + Math.abs(p.y - q.y); }))
        : 0;
      const score = d + rng() * 3 + (spots[i].kind === 'room' ? 1 : 0);
      if (score > bestD) { best = i; bestD = score; }
    }
    const s = spots.splice(best, 1)[0];
    let cells;
    let preset;
    if (s.kind === 'room') {
      if (s.room.cells.some((k) => used.has(k))) continue;
      cells = s.room.cells;
      preset = pick(rng, ROOM_TRAPS);
    } else {
      if (used.has(s.at)) continue;
      // The square and its corridor neighbours: a party walking the corridor
      // cannot step past it.
      const p = parse(s.at);
      cells = [s.at, ...[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => key(p.x + dx, p.y + dy))
        .filter((k) => corridors.includes(k) && !used.has(k))].slice(0, 3);
      preset = pick(rng, CORRIDOR_TRAPS);
    }
    const t = trapTrigger(preset, cells, rng);
    if (!t) continue;
    cells.forEach((k) => used.add(k));
    placed.push(s.at);
    out.push(t);
  }
  return out;
}

/* ------------------------------ room descriptions ------------------------------ */

// What a room was, and what is still there. Original to this builder.
export const ROOM_KINDS = [
  { name: 'Crew quarters', bits: ['Bunks stacked four high, most of them stripped bare', 'Lockers hang open, their contents long since looted', 'A devotional pict of the Emperor is still pinned above one cot'] },
  { name: 'Mess hall', bits: ['Long iron tables bolted to the deck, trays still on some of them', 'A nutrient dispenser drips something grey into a cracked bowl', 'Benches are piled against one wall as if someone made a barricade'] },
  { name: 'Chapel', bits: ['Candle stubs crowd a small altar beneath a defaced aquila', 'Prayer strips flutter in the air from the vents', 'Someone has scratched tally marks into the lectern, hundreds of them'] },
  { name: 'Armoury', bits: ['Empty weapon racks line the walls, their locks burnt out', 'A single lasgun lies on the floor, its power pack missing', 'Spent shell casings carpet the deck in drifts'] },
  { name: 'Cogitator bay', bits: ['Banks of dead cogitators, screens cracked, one still flickering', 'Cables hang from the ceiling like vines', 'Tape spools have spilled across the floor in loops'] },
  { name: 'Cargo hold', bits: ['Crates stamped with a dynasty seal, some of them pried open', 'A loading servitor stands frozen mid-lift, its eyes dark', 'Chains swing gently from an overhead gantry'] },
  { name: 'Medicae', bits: ['Surgical slabs stained dark, instruments scattered', 'A cabinet of vials, half of them smashed', 'Something has been strapped down here recently: the restraints are torn'] },
  { name: 'Engine annex', bits: ['Pipes thick as a man run overhead, warm to the touch', 'Pressure gauges twitch at their red lines', 'Soot streaks the walls around a scorched maintenance hatch'] },
  { name: 'Storeroom', bits: ['Shelves of ration bricks, most of them gnawed open', 'Barrels of lubricant leak a slick across the floor', 'Inventory slates are piled by the door, the last entry unfinished'] },
  { name: 'Servitor alcoves', bits: ['A row of niches, each with a servitor slumped in its cradle', 'Wires trail from empty alcoves where servitors once stood', 'A single servitor turns its head as you enter, then stops'] },
  { name: 'Brig', bits: ['Cells with doors hanging open, one still locked', 'Scratches on the inside of a cell door spell out a name', 'A guard’s chair lies overturned beside a blood-smeared desk'] },
  { name: 'Observation gallery', bits: ['A wide armourglass port looks out into the void', 'Starlight falls across rows of empty seats', 'A telescope array points at nothing, its lens cracked'] },
  { name: 'Shrine to the Omnissiah', bits: ['A cog-toothed altar, incense burners cold', 'Machine parts laid out as offerings, oiled and polished', 'A binary litany is painted around the walls in fading red'] },
  { name: 'Ruined compartment', bits: ['Debris and twisted plating make the room hard to cross', 'The deck is buckled, as if something heavy fell here', 'Scorch marks and blast scars cover every surface'] }
];
const SENSES = [
  'The air smells of ozone and old blood.',
  'Somewhere a pipe knocks, slow and regular.',
  'It is cold enough to see your breath.',
  'A faint machine hum comes up through the soles of your boots.',
  'Dust hangs in the lumen light, undisturbed.',
  'Water drips from a cracked conduit overhead.',
  'The vox-grilles hiss with static, now and then a word.',
  'It stinks of promethium.',
  'The lumens flicker, never quite going out.',
  'Everything here is very, very quiet.'
];

/* A trigger a room, going off when the party first sees it, with a line
   of description and nothing else. `max` keeps room for other triggers. */
export function describeRooms(gen, { seed = '', max = MAX_TRIGGERS_HERE } = {}) {
  const rng = rngFrom(`${seed}:rooms`);
  const rooms = questRooms(gen);
  const kinds = ROOM_KINDS.slice();
  const out = [];
  for (const r of rooms) {
    if (out.length >= max) break;
    // Each kind once until they run out, then again.
    if (!kinds.length) kinds.push(...ROOM_KINDS);
    const kind = kinds.splice(Math.floor(rng() * kinds.length), 1)[0];
    out.push({
      id: tid(rng, 'r'), name: `Room: ${kind.name}`, cells: r.cells.slice(0, 400),
      when: 'seen', armed: true, once: true,
      reveal: false, contacts: false, doors: '', light: '', hazard: '', noise: '', cue: '', handout: '',
      note: `${pick(rng, kind.bits)}. ${pick(rng, SENSES)}`
    });
  }
  return out;
}

/* ---------------------------------- gate ---------------------------------- */

/* A barred gate on the way from the start to the deepest room: the last door
   the walk passes through. The lever goes in the room farthest from the start
   that can still be reached with the gate shut, so the party has to look for
   it. A gate is seen and shot through, never walked through until raised. */
export function placeGate(gen, { seed = '', start = null, deep = null } = {}) {
  const floor = gen.floor || {};
  const doors = gen.doors || {};
  const rooms = questRooms(gen);
  if (rooms.length < 3 || !start) return null;
  const s = key(start.x, start.y);
  const { dist, prev } = walk(floor, s);
  /* The gate has to SHUT something off, or the party walks round it. Back
     along the walk to a room, the first door that, barred, leaves that room
     out of reach: the deepest room first (or the one asked for), then the
     next farthest, and so on, for a deck where the far end has two ways in. */
  const cuts = (gk, target) => walk(floor, s, new Set([gk])).dist[target] == null;
  const asked = deep ? key(deep.x, deep.y) : null;
  const targets = [
    ...(asked && dist[asked] != null ? [asked] : []),
    ...rooms.map((r) => r.mid).filter((k) => dist[k] != null && k !== asked).sort((a, b) => dist[b] - dist[a])
  ];
  let gate = null;
  for (const far of targets) {
    for (let k = far; k && k !== s; k = prev[k]) {
      if (doors[k] && cuts(k, far)) { gate = k; break; }
    }
    if (gate) break;
  }
  if (!gate) return null;
  const reach = walk(floor, s, new Set([gate])).dist;
  const startRoom = rooms.find((r) => r.cells.includes(s));
  const near = rooms.filter((r) => reach[r.mid] != null && r !== startRoom);
  const room = near.length
    ? near.reduce((a, b) => (reach[b.mid] > reach[a.mid] ? b : a))
    : startRoom;
  if (!room) return null;
  const spot = room.cells.find((k) => k !== s && !doors[k]) || room.mid;
  return {
    doors: { [gate]: { kind: 'gate', state: 'closed' } },
    markers: { [spot]: { type: 'lever', label: 'Gate lever', gate } },
    gate: parse(gate),
    lever: parse(spot)
  };
}
