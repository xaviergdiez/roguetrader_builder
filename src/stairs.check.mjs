// Self-check for the stairs between decks in battlemap.js. Run: node src/stairs.check.mjs
import assert from 'node:assert/strict';
import { readMap, paintCells, stairsOut, arrivalOn, arriveFrom, publishMap } from './battlemap.js';

const room = (x0, y0, w, h) => { const c = []; for (let x = x0; x < x0 + w; x++) for (let y = y0; y < y0 + h; y++) c.push({ x, y }); return c; };
const floor = paintCells({}, [...room(0, 0, 4, 4), ...room(6, 0, 4, 4), { x: 4, y: 1 }, { x: 5, y: 1 }]);

// The marker keeps where it goes and which way, and nothing it should not.
const upper = readMap({ floor, cols: 12, rows: 6, markers: {
  '1,1': { type: 'stairs', to: 'lower-deck', dir: 'down' },
  '2,2': { type: 'stairs', to: 'bad id!' }
} });
assert.deepEqual(upper.markers['1,1'], { type: 'stairs', label: '', to: 'lower-deck', dir: 'down' });
assert.equal(upper.markers['2,2'].to, null, 'an id that could not be a deck is dropped');
assert.equal(upper.markers['2,2'].dir, 'down');
assert.equal(stairsOut(upper, { x: 1, y: 1 }), 'lower-deck');
assert.equal(stairsOut(upper, { x: 2, y: 2 }), null, 'stairs going nowhere');
assert.equal(stairsOut(upper, { x: 0, y: 0 }), null);

// Arriving: at the stairs that lead back, else the start, else any stairs.
const lower = readMap({ floor, cols: 12, rows: 6, fog: true, start: { x: 7, y: 2 }, doors: { '5,1': { kind: 'bulkhead', state: 'closed' } },
  markers: { '8,3': { type: 'stairs', to: 'upper-deck', dir: 'up' }, '0,3': { type: 'stairs', to: 'hold' } } });
assert.deepEqual(arrivalOn(lower, 'upper-deck'), { x: 8, y: 3 });
assert.deepEqual(arrivalOn(lower, 'somewhere-else'), { x: 7, y: 2 }, 'no stairs back: the start');
assert.deepEqual(arrivalOn({ ...lower, start: null }, 'somewhere-else'), { x: 8, y: 3 }, 'no start: the first stairs');
assert.equal(arrivalOn(readMap({ floor }), 'x'), null);

// The party stands there, and with fog on sees the room it came out in.
const came = arriveFrom(lower, 'upper-deck');
assert.deepEqual(came.viewpoint, { x: 8, y: 3 });
assert.ok(came.explored['9,0'] && came.explored['6,3'], 'the room at the foot of the stairs');
assert.ok(!came.explored['1,1'], 'not the room across the corridor');
// Coming back to a deck keeps what it had.
const back = arriveFrom({ ...came, explored: { ...came.explored, '0,0': true } }, 'upper-deck');
assert.ok(back.explored['0,0']);
// Fog off: no fog is lifted, the party is simply there.
assert.deepEqual(arriveFrom({ ...lower, fog: false, explored: {} }, 'upper-deck').explored, {});

// Publishing keeps the stairs where they go.
assert.equal(publishMap({ id: 'upper-deck', name: 'Upper', map: upper }).markers['1,1'].to, 'lower-deck');

console.log('stairs OK');
