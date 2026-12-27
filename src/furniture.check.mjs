// Self-check for working furniture. Run: node src/furniture.check.mjs
import assert from 'node:assert/strict';
import { FURNITURE, FURNITURE_GROUPS, furnitureById, layFurniture } from './furniture.js';
import { readMap, cellKey, COVER_TYPES, MARKER_TYPES, HAZARD_TYPES, detonateTank } from './battlemap.js';
import { turnValve, controlDoors } from './controls.js';

// Every piece names real cover, markers and hazards.
const covers = new Set(COVER_TYPES.map((c) => c.id)), marks = new Set(MARKER_TYPES.map((t) => t.id)), hz = new Set(HAZARD_TYPES.map((h) => h.id));
assert.ok(FURNITURE.length >= 12);
assert.equal(new Set(FURNITURE.map((f) => f.id)).size, FURNITURE.length);
for (const f of FURNITURE) {
  assert.ok(f.note && f.name && FURNITURE_GROUPS.includes(f.group));
  for (const [, , w] of f.cells) {
    if (w.cover) assert.ok(covers.has(w.cover), `${f.id}: cover ${w.cover}`);
    if (w.marker) assert.ok(marks.has(w.marker.type), `${f.id}: marker ${w.marker.type}`);
    if (w.hazard) assert.ok(hz.has(w.hazard), `${f.id}: hazard ${w.hazard}`);
  }
}

const floor = {};
for (let x = 0; x < 10; x++) for (let y = 0; y < 6; y++) floor[cellKey(x, y)] = true;
floor['10,2'] = true;
const base = readMap({ cols: 12, rows: 6, floor, doors: { '10,2': { kind: 'bulkhead', state: 'closed' } } });

// A dynamo: machinery and a conduit side by side; turned, one above the other.
let r = layFurniture(base, 'dynamo', { x: 2, y: 2 });
assert.deepEqual(r.used, ['2,2', '3,2']);
assert.equal(r.patch.cover['2,2'], 'machinery');
assert.equal(r.patch.cover['3,2'], 'conduit');
r = layFurniture(base, 'dynamo', { x: 2, y: 2 }, 1);
assert.deepEqual(r.used, ['2,2', '2,3'], 'a quarter turn stands it on end');
// The conduit bursts with live current.
const shot = detonateTank(readMap({ ...base, ...r.patch }), { x: 2, y: 3 });
assert.equal(shot.hazards['2,3'], 'electrical');

// A broken pipe: gas, and its valve linked to that gas.
r = layFurniture(base, 'broken_pipe', { x: 5, y: 1 });
const m = readMap({ ...base, ...r.patch });
assert.equal(m.hazards['5,1'], 'toxic'); assert.equal(m.hazards['6,1'], 'toxic');
assert.deepEqual(m.markers['5,2'].cells.sort(), ['5,1', '6,1']);
const shut = readMap({ ...m, ...turnValve(m, { x: 5, y: 2 }).patch });
assert.equal(shut.hazards['5,1'], undefined, 'the valve shuts the leak');

// A door control panel takes the doors of its room.
r = layFurniture(base, 'control_panel', { x: 8, y: 2 });
assert.deepEqual(controlDoors(readMap({ ...base, ...r.patch }), { x: 8, y: 2 }), ['10,2']);

// Stasis pods: one occupied, by a hidden contact.
r = layFurniture(base, 'stasis_pods', { x: 0, y: 4 });
assert.deepEqual(r.patch.contacts['0,4'], { name: 'Something in stasis', state: 'hidden' });
// An escape pod is a way off the deck.
r = layFurniture(base, 'escape_pod', { x: 0, y: 0 });
assert.equal(r.patch.markers['0,0'].type, 'exit');

// Squares off the deck or on a door are skipped; nothing on the deck at all: null.
r = layFurniture(base, 'pipes', { x: 8, y: 2 });
assert.deepEqual(r.used, ['8,2', '9,2'], 'not onto the door');
assert.equal(layFurniture(base, 'tanks', { x: 20, y: 20 }), null);
assert.equal(layFurniture(base, 'nonsense', { x: 1, y: 1 }), null);
assert.equal(furnitureById('nest').cells.length, 4);

console.log('furniture.check: ok');
