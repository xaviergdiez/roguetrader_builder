// Self-check for joining two decks. Run: node src/deckjoin.check.mjs
import assert from 'node:assert/strict';
import { joinDecks, JOIN_SIDES } from './deckjoin.js';
import { readMap, cellKey, wallBetween, ventPartner, MAX_GRID } from './battlemap.js';
import { controlDoors } from './controls.js';

const room = (floor, x0, y0, x1, y1) => { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) floor[cellKey(x, y)] = true; };

// A: 10 x 6, a room with a gate and its lever, a crawlway pair d1.
const fa = {}; room(fa, 1, 1, 8, 4);
const A = readMap({
  cols: 10, rows: 6, theme: 'voidship', lighting: 'clear', floor: fa,
  walls: { '4,2': 1 },
  doors: { '8,2': { kind: 'gate', state: 'closed' } },
  markers: { '2,2': { type: 'lever', gate: '8,2' }, '1,1': { type: 'vent', pair: 'd1' }, '7,4': { type: 'vent', pair: 'd1' } },
  triggers: [{ id: 'talpha', name: 'Alarm', cells: ['3,3'] }],
  areas: [{ id: 'abay', name: 'Bay', cells: ['1,1'] }],
  start: { x: 3, y: 3 }
});
// B: 8 x 8, its own crawlway also called d1, a panel wired to its door, a
// trigger and an area with the same ids as A's, a hazard, another look.
const fb = {}; room(fb, 0, 0, 6, 6);
const B = readMap({
  cols: 8, rows: 8, theme: 'hive_city', lighting: 'dim', floor: fb,
  walls: { '2,2': 2 },
  doors: { '6,3': { kind: 'bulkhead', state: 'closed' } },
  hazards: { '1,5': 'fire' },
  markers: { '0,0': { type: 'vent', pair: 'd1' }, '5,5': { type: 'vent', pair: 'd1' }, '1,3': { type: 'control', doors: ['6,3'] } },
  contacts: { '4,4': { name: 'Cultist', state: 'hidden' } },
  triggers: [{ id: 'talpha', name: 'Other alarm', cells: ['2,2'] }],
  areas: [{ id: 'abay', name: 'Hold', cells: ['3,3'] }],
  start: { x: 1, y: 1 }
});

assert.deepEqual(JOIN_SIDES.map((s) => s.id), ['right', 'below']);

// Beside it, with a gap of 2: B starts at x = 12.
{
  const J = readMap(joinDecks(A, B, { side: 'right', gap: 2 }));
  assert.equal(J.cols, 10 + 2 + 8);
  assert.equal(J.rows, 8, 'as tall as the taller');
  assert.equal(Object.keys(J.floor).length, Object.keys(A.floor).length + Object.keys(B.floor).length);
  assert.ok(J.floor['12,0'] && J.floor['18,6'] && !J.floor['10,0'] && !J.floor['11,3'], 'B moved, the gap empty');
  // Walls and doors moved with their squares.
  assert.ok(wallBetween(J, 4, 2, 1, 0), 'A\u2019s wall kept');
  assert.ok(wallBetween(J, 14, 2, 0, 1), 'B\u2019s wall moved');
  assert.equal(J.doors['18,3'].kind, 'bulkhead');
  assert.equal(J.hazards['13,5'], 'fire');
  assert.equal(J.contacts['16,4'].name, 'Cultist');
  // References follow: A's lever its gate, B's panel its door.
  assert.equal(J.markers['2,2'].gate, '8,2');
  assert.deepEqual(controlDoors(J, { x: 13, y: 3 }), ['18,3']);
  // Two crawlways both called d1 stay two crawlways.
  assert.deepEqual(ventPartner(J, { x: 1, y: 1 }), { x: 7, y: 4 });
  assert.deepEqual(ventPartner(J, { x: 12, y: 0 }), { x: 17, y: 5 });
  assert.notEqual(J.markers['12,0'].pair, J.markers['1,1'].pair);
  // Triggers and areas: both kept, ids made unique, squares moved.
  assert.equal(J.triggers.length, 2);
  assert.equal(new Set(J.triggers.map((t) => t.id)).size, 2);
  assert.deepEqual(J.triggers[1].cells, ['14,2']);
  assert.equal(J.areas.length, 2);
  assert.equal(new Set(J.areas.map((a) => a.id)).size, 2);
  assert.deepEqual(J.areas[1].cells, ['15,3']);
  // B keeps its look: its theme as ground and its lighting as light, on its own squares only.
  assert.equal(J.theme, 'voidship');
  assert.equal(J.ground['12,0'], 'hive_city');
  assert.equal(J.ground['1,1'], undefined);
  assert.equal(J.light['12,0'], 'dim');
  assert.equal(J.light['1,1'], undefined);
  // A's start is the deck's.
  assert.deepEqual(J.start, { x: 3, y: 3 });
}

// Below it, no gap.
{
  const J = readMap(joinDecks(A, B, { side: 'below' }));
  assert.equal(J.cols, 10); assert.equal(J.rows, 6 + 8);
  assert.ok(J.floor['0,6'] && J.floor['6,12']);
  assert.equal(J.doors['6,9'].kind, 'bulkhead');
}

// A deck with no start takes the second's, moved.
{
  const noStart = readMap({ ...A, start: null });
  assert.deepEqual(readMap(joinDecks(noStart, B)).start, { x: 11, y: 1 });
}

// Too big to be one deck: nothing.
{
  const wide = readMap({ cols: MAX_GRID - 5, rows: 6, floor: { '1,1': true } });
  assert.equal(joinDecks(wide, B), null);
}

console.log('deckjoin.check: ok');
