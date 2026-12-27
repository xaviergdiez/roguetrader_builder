// Self-check for security cameras. Run: node src/cameras.check.mjs
import assert from 'node:assert/strict';
import { readMap, cellKey, cameraCells, setCamera, setDeckTurrets, CAMERA_SQUARES } from './battlemap.js';
import { camerasSpotting } from './cameras.js';

// A long corridor, y = 2, x 0..29, and a wall across it at x = 20 (a shut door).
const floor = {};
for (let x = 0; x < 30; x++) floor[cellKey(x, 2)] = true;
const base = readMap({
  cols: 30, rows: 5, floor,
  doors: { '20,2': { kind: 'bulkhead', state: 'closed' } },
  markers: { '0,2': { type: 'camera', label: 'Corridor camera', facing: 2 } },
  contacts: { '25,2': { name: 'Guard', state: 'hidden' } }
});
assert.equal(base.markers['0,2'].state, 'active');
assert.equal(base.markers['0,2'].tripped, false);

// It watches east, out to its reach, and not through the shut door.
const cells = cameraCells(base, { x: 0, y: 2 }).map((c) => c.x);
assert.ok(cells.includes(5) && cells.includes(12));
assert.ok(Math.max(...cells) <= CAMERA_SQUARES && !cells.includes(21));
// Turned to face west, it watches nothing (the deck ends).
assert.deepEqual(cameraCells(readMap({ ...base, ...setCamera(base, { x: 0, y: 2 }, { facing: 6 }) }), { x: 0, y: 2 }), []);

// The party placed in its arc: it trips, once, and the alarm is heard.
const placed = readMap({ ...base, viewpoint: { x: 8, y: 2 } });
const r = camerasSpotting(base, placed);
assert.equal(r.fired.length, 1);
assert.equal(r.fired[0].name, 'Corridor camera');
assert.equal(r.map.markers['0,2'].tripped, true);
assert.equal(r.map.contacts['25,2'].state, 'ping', 'everything within earshot hears it');
// Moving on in its arc: it has already gone off.
const again = camerasSpotting(r.map, readMap({ ...r.map, viewpoint: { x: 9, y: 2 } }));
assert.equal(again.fired.length, 0);
// Out of its arc, or not moving: nothing.
assert.equal(camerasSpotting(base, readMap({ ...base, viewpoint: { x: 22, y: 2 } })).fired.length, 0, 'behind the door');
assert.equal(camerasSpotting(placed, placed).fired.length, 0, 'the party did not move');
// Switched off, by hand or by the defence grid, it sees nothing.
const off = readMap({ ...base, ...setCamera(base, { x: 0, y: 2 }, { state: 'off' }) });
assert.equal(camerasSpotting(off, readMap({ ...off, viewpoint: { x: 8, y: 2 } })).fired.length, 0);
const grid = readMap({ ...base, ...setDeckTurrets(base, 'off') });
assert.equal(grid.markers['0,2'].state, 'off', 'the defence grid takes the cameras');
// Re-armed by the GM, it goes off again.
const rearmed = readMap({ ...r.map, ...setCamera(r.map, { x: 0, y: 2 }, { tripped: false }), viewpoint: { x: 3, y: 2 } });
assert.equal(camerasSpotting(readMap({ ...rearmed, viewpoint: { x: 2, y: 2 } }), rearmed).fired.length, 1);

console.log('cameras.check: ok');
