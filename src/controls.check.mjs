// Self-check for control panels, jammers and valves. Run: node src/controls.check.mjs
import assert from 'node:assert/strict';
import { readMap, cellKey, playDoor, doorPassable } from './battlemap.js';
import { doorRun, doorsOfRoom, controlDoors, workControl, setJammer, nearestHazard, turnValve, WORKED_KINDS } from './controls.js';

// A room (1..4) with three doors out: a double bulkhead east, a hatch south,
// a breach point north; a second room east of the bulkhead.
const floor = {}, doors = {};
const room = (x0, y0, x1, y1) => { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) floor[cellKey(x, y)] = true; };
room(1, 1, 4, 4); room(7, 1, 10, 4); room(1, 7, 4, 9); room(1, -2, 4, -1);
for (const k of ['5,2', '5,3']) { floor[k] = true; doors[k] = { kind: 'bulkhead', state: 'closed' }; }
floor['6,2'] = floor['6,3'] = true;
floor['2,5'] = floor['2,6'] = true; doors['2,5'] = { kind: 'hatch', state: 'closed' };
floor['2,0'] = true; doors['2,0'] = { kind: 'breach', state: 'closed' };
const base = readMap({ cols: 12, rows: 12, floor, doors });

// A double door is one run.
assert.deepEqual(doorRun(base, { x: 5, y: 3 }).sort(), ['5,2', '5,3']);
// The doors of the room: the bulkhead (once) and the hatch; never the breach.
const own = doorsOfRoom(base, { x: 2, y: 2 });
assert.equal(own.length, 2);
assert.ok(own.includes('2,5') && (own.includes('5,2') || own.includes('5,3')));
assert.ok(WORKED_KINDS.includes('bulkhead') && !WORKED_KINDS.includes('breach'));

// A panel in the room works them.
let m = readMap({ ...base, markers: { '1,1': { type: 'control', label: 'Panel', doors: own } } });
assert.deepEqual(controlDoors(m, { x: 1, y: 1 }).sort(), own.slice().sort());
let r = workControl(m, { x: 1, y: 1 });
assert.equal(r.act, 'open', 'shut doors: the toggle opens them');
assert.equal(r.worked, 2);
m = readMap({ ...m, ...r.patch });
for (const k of ['5,2', '5,3', '2,5']) assert.equal(m.doors[k].state, 'open', `${k} open, the whole double door`);
r = workControl(m, { x: 1, y: 1 });
assert.equal(r.act, 'close');
m = readMap({ ...m, ...r.patch });
for (const k of ['5,2', '5,3', '2,5']) assert.equal(m.doors[k].state, 'closed');
r = workControl(m, { x: 1, y: 1 }, 'lock');
m = readMap({ ...m, ...r.patch });
for (const k of ['5,2', '5,3', '2,5']) assert.equal(m.doors[k].state, 'jammed', 'locked: shut and jammed');
r = workControl(m, { x: 1, y: 1 }, 'unlock');
m = readMap({ ...m, ...r.patch });
for (const k of ['5,2', '5,3', '2,5']) assert.equal(m.doors[k].state, 'closed');
// Nothing to do: no patch.
assert.equal(workControl(m, { x: 1, y: 1 }, 'close').patch, null);
// A panel with no doors, or not a panel, works nothing.
assert.equal(workControl(base, { x: 2, y: 2 }).worked, 0);
// The breach point is never on a panel, even if named.
const named = readMap({ ...base, markers: { '1,1': { type: 'control', doors: ['2,0'] } } });
assert.deepEqual(controlDoors(named, { x: 1, y: 1 }), []);
// A door taken off the deck drops off the panel.
const gone = readMap({ ...m, doors: { ...m.doors, '2,5': undefined } });
assert.ok(!controlDoors({ ...gone, doors: Object.fromEntries(Object.entries(gone.doors).filter(([k]) => k !== '2,5')) }, { x: 1, y: 1 }).includes('2,5'));

/* ------------------------------- jammers ------------------------------- */
{
  // Open the hatch, then clamp it: it shuts and stays shut.
  let j = readMap({ ...m, ...playDoor(m, { x: 2, y: 5 }) });
  assert.equal(j.doors['2,5'].state, 'open');
  j = readMap({ ...j, ...setJammer(j, { x: 2, y: 5 }, true) });
  assert.equal(j.doors['2,5'].jammer, true);
  assert.equal(j.doors['2,5'].state, 'closed');
  assert.ok(!doorPassable(j.doors['2,5']));
  assert.deepEqual(playDoor(j, { x: 2, y: 5 }), {}, 'a jammed-on door does not open by hand');
  assert.deepEqual(playDoor(j, { x: 2, y: 5 }, 'open'), {}, 'nor asked by name');
  // The panel opens the bulkhead and is held at the hatch.
  const w = workControl(j, { x: 1, y: 1 }, 'open');
  assert.equal(w.worked, 1); assert.equal(w.held, 1);
  const after = readMap({ ...j, ...w.patch });
  assert.equal(after.doors['5,2'].state, 'open');
  assert.equal(after.doors['2,5'].state, 'closed');
  // A double door takes one jammer across both squares.
  const dbl = readMap({ ...j, ...setJammer(j, { x: 5, y: 2 }, true) });
  assert.ok(dbl.doors['5,2'].jammer && dbl.doors['5,3'].jammer);
  // Taken off, the hatch is shut and free.
  const off = readMap({ ...j, ...setJammer(j, { x: 2, y: 5 }, false) });
  assert.equal(off.doors['2,5'].jammer, undefined);
  assert.equal(playDoor(off, { x: 2, y: 5 }).doors['2,5'].state, 'open');
  // No jammer on a breach point or a viewport.
  assert.equal(setJammer(base, { x: 2, y: 0 }, true), null);
  // Read back: a jammer on an open door is a shut door.
  assert.equal(readMap({ ...base, doors: { ...base.doors, '2,5': { kind: 'hatch', state: 'open', jammer: true } } }).doors['2,5'].state, 'closed');
}

/* -------------------------------- valves -------------------------------- */
{
  const hazards = { '8,1': 'toxic', '9,1': 'toxic', '9,2': 'toxic', '2,8': 'fire' };
  const hm = readMap({ ...base, hazards });
  const near = nearestHazard(hm, { x: 10, y: 4 });
  assert.equal(near.hazard, 'toxic');
  assert.deepEqual(near.cells.sort(), ['8,1', '9,1', '9,2']);
  let v = readMap({ ...hm, markers: { '10,4': { type: 'valve', label: 'Gas valve', ...near, on: true } } });
  assert.deepEqual([v.markers['10,4'].hazard, v.markers['10,4'].cells.length, v.markers['10,4'].on], ['toxic', 3, true]);
  let t = turnValve(v, { x: 10, y: 4 });
  assert.equal(t.on, false);
  v = readMap({ ...v, ...t.patch });
  assert.deepEqual(Object.keys(v.hazards), ['2,8'], 'shut: the gas goes, the fire stays');
  t = turnValve(v, { x: 10, y: 4 });
  v = readMap({ ...v, ...t.patch });
  assert.equal(t.on, true);
  assert.deepEqual(Object.keys(v.hazards).sort(), ['2,8', '8,1', '9,1', '9,2'], 'open: the gas is back');
  // A square the GM set burning since is left burning.
  const lit = readMap({ ...v, hazards: { ...v.hazards, '9,1': 'fire' } });
  const shut = readMap({ ...lit, ...turnValve(lit, { x: 10, y: 4 }).patch });
  assert.equal(shut.hazards['9,1'], 'fire');
  // A valve with nothing linked works nothing.
  assert.equal(turnValve(readMap({ ...base, markers: { '1,1': { type: 'valve' } } }), { x: 1, y: 1 }), null);
  assert.equal(nearestHazard(base, { x: 1, y: 1 }), null);
}

console.log('controls.check: ok');
