/* WORKING FURNITURE: the pieces a boarding party fights round, laid in one
   click with what they do.

   Props (props.js) are pictures that give cover. These are the ship's own
   machinery and fittings, as Kill Team's Gallowdark expansions furnish a
   space hulk (Into the Dark's dynamos, tanks and panels; Shadowvaults'
   security panel and weapons lockers; Gallowfall's stasis and escape pods),
   each laid as the deck's own working parts: cover that wears and bursts,
   a terminal or a door panel that works, a leak with the valve that shuts
   it, a pod with something asleep in it.

   A piece is a set of squares, from its corner, each with any of:
     cover    a cover id (battlemap.js COVER_TYPES)
     marker   a marker ({ type, label, ... })
     hazard   a hazard id
     contact  a hidden contact's name
   A valve in a piece takes the piece's own hazard squares. Turned a quarter,
   a piece's squares turn with it (x, y -> -y, x). Squares off the deck or
   on a door are skipped. Pure: see furniture.check.mjs. */
import { readMap, cellKey } from './battlemap.js';
import { doorsOfRoom } from './controls.js';

const F = (id, name, group, cells, note) => ({ id, name, group, cells, note });

export const FURNITURE = [
  // Into the Dark
  F('dynamo', 'Dynamo', 'Machinery', [[0, 0, { cover: 'machinery' }], [1, 0, { cover: 'conduit' }]],
    'Machinery to hide behind, and the power conduit beside it that arcs live current when it is shot.'),
  F('tanks', 'Promethium tanks', 'Machinery', [[0, 0, { cover: 'tank' }], [1, 0, { cover: 'tank' }]],
    'Two tanks: cover until they go up, and then fire.'),
  F('canisters', 'Gas canisters', 'Machinery', [[0, 0, { cover: 'canisters' }]],
    'Stacked and pressurised. Burst, they fill the space round them with gas.'),
  F('pipes', 'Pipe run', 'Machinery', [[0, 0, { cover: 'low' }], [1, 0, { cover: 'low' }], [2, 0, { cover: 'low' }]],
    'A run of pipework at waist height: low cover, shot over.'),
  F('broken_pipe', 'Broken pipe and its valve', 'Machinery',
    [[0, 0, { hazard: 'toxic' }], [1, 0, { hazard: 'toxic' }], [0, 1, { marker: { type: 'valve', label: 'Shut-off valve' } }]],
    'A ruptured line venting gas, and the valve that shuts it off.'),
  F('power_panel', 'Power panel', 'Panels', [[0, 0, { marker: { type: 'cogitator', label: 'Power panel', state: 'locked' } }]],
    'A terminal: broken into, it works the doors of its room, the deck plan and the defence grid.'),
  F('control_panel', 'Door control panel', 'Panels', [[0, 0, { marker: { type: 'control', label: 'Door control' } }]],
    'Works the doors of the room it stands in: open, shut, lock.'),
  F('barricade', 'Barricade', 'Machinery', [[0, 0, { cover: 'low' }], [1, 0, { cover: 'low' }]],
    'Plate welded across a corridor: low cover.'),
  // Shadowvaults
  F('security_panel', 'Security panel', 'Panels', [[0, 0, { marker: { type: 'cogitator', label: 'Security panel', state: 'locked' } }]],
    'A terminal: broken into, it switches the deck\u2019s turrets and cameras off.'),
  F('weapons_locker', 'Weapons locker', 'Stores', [[0, 0, { cover: 'crates' }, ], [1, 0, { marker: { type: 'objective', label: 'Weapons locker' } }]],
    'A locker worth opening: something to take, beside cover to take it from.'),
  // Gallowfall
  F('stasis_pods', 'Stasis pods', 'Medicae and pods',
    [[0, 0, { cover: 'machinery', contact: 'Something in stasis' }], [1, 0, { cover: 'machinery' }]],
    'Two pods, one occupied: a hidden contact, asleep until something wakes it.'),
  F('escape_pod', 'Escape pod', 'Medicae and pods', [[0, 0, { marker: { type: 'exit', label: 'Escape pod' } }], [1, 0, { cover: 'machinery' }]],
    'A way off the deck: an exit point, and its launch cradle.'),
  F('medicae', 'Medicae table', 'Medicae and pods', [[0, 0, { cover: 'low' }], [1, 0, { cover: 'low' }]],
    'An autopsy table or a surgical slab: low cover.'),
  // Xenos
  F('nest', 'Xenos nest', 'Xenos', [[0, 0, { cover: 'nest' }], [1, 0, { cover: 'nest' }], [0, 1, { cover: 'nest' }], [1, 1, { cover: 'nest' }]],
    'Resin and egg sacs: heavy cover until it bursts, spraying acid.')
];
export const furnitureById = (id) => FURNITURE.find((f) => f.id === id) || null;
export const FURNITURE_GROUPS = [...new Set(FURNITURE.map((f) => f.group))];

// A square of a piece, turned `turns` quarters clockwise about its corner.
const turned = (x, y, turns) => {
  const t = ((turns % 4) + 4) % 4;
  return t === 1 ? [-y, x] : t === 2 ? [-x, -y] : t === 3 ? [y, -x] : [x, y];
};

/* Lay a piece with its corner at `pos`. Returns the patch (cover, markers,
   hazards, contacts) and the squares used, or null for an unknown piece or
   one with no square on the deck. */
export function layFurniture(map, id, pos, turns = 0) {
  const m = readMap(map);
  const f = furnitureById(id);
  if (!f || !pos) return null;
  const cover = { ...m.cover }, markers = { ...m.markers }, hazards = { ...m.hazards }, contacts = { ...m.contacts };
  const used = [];
  const hazardCells = [];
  const valves = [];
  for (const [dx, dy, what] of f.cells) {
    const [ox, oy] = turned(dx, dy, turns);
    const x = pos.x + ox, y = pos.y + oy;
    const k = cellKey(x, y);
    if (!m.floor[k] || m.doors[k]) continue;
    used.push(k);
    if (what.cover) cover[k] = what.cover;
    if (what.hazard) { hazards[k] = what.hazard; hazardCells.push(k); }
    if (what.contact) contacts[k] = { name: what.contact, state: 'hidden' };
    if (what.marker) {
      const mk = { ...what.marker };
      if (mk.type === 'valve') valves.push(k);
      if (mk.type === 'control') mk.doors = doorsOfRoom(m, { x, y });
      markers[k] = mk;
    }
  }
  if (!used.length) return null;
  for (const k of valves) {
    markers[k] = { ...markers[k], hazard: hazardCells.length ? hazards[hazardCells[0]] : null, cells: hazardCells, on: true };
  }
  return { patch: { cover, markers, hazards, contacts }, used };
}
