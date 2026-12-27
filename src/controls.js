/* CONTROLS: the deck worked from somewhere else.

   A boarding party meets a ship that fights back with its own machinery: a
   panel that seals a section, a jammer clamped on a hatch, a valve that
   floods a corridor with gas. Three pieces, all on top of what the map
   already has:

     control panel   a marker (`type: 'control'`) naming a set of doors by a
                     square of each (`doors`). Worked, every one of them
                     opens, shuts, locks (shut and jammed) or unlocks.
                     Placed, it takes the doors of the room it stands in.
     jammer          a flag on a door (`jammer: true`). It holds the door
                     shut against hands and panels alike until it is taken
                     off. Planted by either side.
     valve           a marker (`type: 'valve'`) with a hazard and the squares
                     it covers. Shut, the hazard on those squares goes; open,
                     it comes back. Placed, it takes the hazard nearest it.

   Every door is worked through playDoor, so the fog, the way back and a
   breach point's one-way rule behave as a hand on the door would. Pure:
   see controls.check.mjs. */
import { readMap, cellKey, parseKey, playDoor, regionAt, wallBetween } from './battlemap.js';

const N4 = [[0, -1], [1, 0], [0, 1], [-1, 0]];
// What a panel can work: powered doors and shutters, not a rockfall, a
// breach point or a secret door (whose point is that nobody wires it up).
export const WORKED_KINDS = ['bulkhead', 'hatch', 'airlock', 'gate', 'window'];
export const CONTROL_ACTS = [
  { id: 'open', name: 'Open them' },
  { id: 'close', name: 'Shut them' },
  { id: 'lock', name: 'Lock them (shut and jammed)' },
  { id: 'unlock', name: 'Unlock them' }
];

// The squares of the door run a square belongs to (a double door is one).
export function doorRun(map, pos) {
  const m = readMap(map);
  const k0 = cellKey(pos.x, pos.y);
  if (!m.doors[k0]) return [];
  const run = [k0];
  for (let i = 0; i < run.length; i++) {
    const [x, y] = run[i].split(',').map(Number);
    for (const [dx, dy] of N4) {
      const k = cellKey(x + dx, y + dy);
      if (m.doors[k] && !run.includes(k)) run.push(k);
    }
  }
  return run;
}

// The doors round the room a square is in: a square of each run.
export function doorsOfRoom(map, pos) {
  const m = readMap(map);
  if (!pos || !m.floor[cellKey(pos.x, pos.y)]) return [];
  const out = [];
  const seen = new Set();
  for (const c of regionAt(m, pos)) {
    for (const [dx, dy] of N4) {
      const k = cellKey(c.x + dx, c.y + dy);
      const d = m.doors[k];
      if (!d || seen.has(k) || wallBetween(m, c.x, c.y, dx, dy)) continue;
      const run = doorRun(m, parseKey(k));
      run.forEach((r) => seen.add(r));
      if (WORKED_KINDS.includes(d.kind)) out.push(run[0]);
    }
  }
  return out.slice(0, 24);
}

// The doors a panel works, as squares that still hold a door it can work.
export function controlDoors(map, pos) {
  const m = readMap(map);
  if (!pos) return [];
  const mk = m.markers[cellKey(pos.x, pos.y)];
  if (!mk || mk.type !== 'control') return [];
  return mk.doors.filter((k) => m.doors[k] && WORKED_KINDS.includes(m.doors[k].kind));
}

/* Work a panel. `act` is open, close, lock or unlock, or toggle: open them
   if any is shut, else shut them. Returns { patch, worked, held, act }: the
   patch to write, how many doors moved, how many a jammer held. */
export function workControl(map, pos, act = 'toggle') {
  let m = readMap(map);
  const doors = controlDoors(m, pos);
  if (!doors.length) return { patch: null, worked: 0, held: 0, act };
  const runs = doors.map((k) => doorRun(m, parseKey(k)));
  let a = act;
  if (a === 'toggle') a = runs.some((r) => r.some((k) => m.doors[k].state !== 'open')) ? 'open' : 'close';
  const to = { open: 'open', close: 'closed', lock: 'jammed', unlock: 'closed' }[a];
  let worked = 0, held = 0;
  const patch = {};
  for (const run of runs) {
    if (run.some((k) => m.doors[k].jammer)) { held++; continue; }
    let moved = false;
    for (const k of run) {
      const d = m.doors[k];
      if (!d || !WORKED_KINDS.includes(d.kind)) continue;
      if (a === 'unlock' && d.state !== 'jammed') continue;
      if (d.state === to) continue;
      const p = playDoor(m, parseKey(k), to);
      if (!p || !p.doors) continue;
      Object.assign(patch, p);
      m = readMap({ ...m, ...p });
      moved = true;
    }
    if (moved) worked++;
  }
  return { patch: worked ? patch : null, worked, held, act: a };
}

/* A jammer planted on a door (on: true) or taken off it. Planted, the door
   shuts if it was open; taken off, it is shut and free to open. A run of
   doors takes one jammer across it. */
export function setJammer(map, pos, on) {
  const m = readMap(map);
  const run = doorRun(m, pos);
  if (!run.length) return null;
  const doors = { ...m.doors };
  for (const k of run) {
    const d = doors[k];
    if (d.kind === 'breach' || d.kind === 'window') return null;
    if (on) doors[k] = { ...d, jammer: true, state: 'closed' };
    else { const { jammer, ...rest } = d; doors[k] = { ...rest, state: d.state === 'open' ? 'open' : 'closed' }; }
  }
  return { doors };
}

// The connected squares of the hazard nearest a square: what a valve takes.
export function nearestHazard(map, pos) {
  const m = readMap(map);
  let best = null, bd = Infinity;
  for (const [k, h] of Object.entries(m.hazards)) {
    const p = parseKey(k);
    const d = Math.abs(p.x - pos.x) + Math.abs(p.y - pos.y);
    if (d < bd) { bd = d; best = k; }
  }
  if (!best) return null;
  const type = m.hazards[best];
  const cells = [best];
  for (let i = 0; i < cells.length && cells.length < 400; i++) {
    const p = parseKey(cells[i]);
    for (const [dx, dy] of N4) {
      const k = cellKey(p.x + dx, p.y + dy);
      if (m.hazards[k] === type && !cells.includes(k)) cells.push(k);
    }
  }
  return { hazard: type, cells };
}

/* Turn a valve: open (on) puts its hazard back on its squares, shut (off)
   takes it off. Returns { patch, on } or null for a valve with nothing to
   work. Squares the GM has since put another hazard on are left alone. */
export function turnValve(map, pos, on = null) {
  const m = readMap(map);
  const k = cellKey(pos.x, pos.y);
  const mk = m.markers[k];
  if (!mk || mk.type !== 'valve' || !mk.hazard || !mk.cells.length) return null;
  const next = on == null ? !mk.on : Boolean(on);
  const hazards = { ...m.hazards };
  for (const c of mk.cells) {
    if (!m.floor[c]) continue;
    if (next) { if (!hazards[c]) hazards[c] = mk.hazard; }
    else if (hazards[c] === mk.hazard) delete hazards[c];
  }
  return { patch: { hazards, markers: { ...m.markers, [k]: { ...mk, on: next } } }, on: next };
}
