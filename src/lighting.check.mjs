// Self-check for lighting.js. Run: node src/lighting.check.mjs
import assert from 'node:assert/strict';
import { visibilityPolygon, insidePolygon, joinEdges, segmentsNear } from './lighting.js';
import {
  readMap, paintCells, cellKey, WALL_EAST, sightSegments, lampLight, lightAt, seenFrom, revealArea,
  playDoor, doorLine, SIGHT_SQUARES, LAMP_RADIUS
} from './battlemap.js';

/* ---- the geometry ---- */
{
  // A box 10 by 10 with a wall sticking into it from the top at x = 5.
  const box = [
    [{ x: 0, y: 0 }, { x: 10, y: 0 }], [{ x: 10, y: 0 }, { x: 10, y: 10 }],
    [{ x: 10, y: 10 }, { x: 0, y: 10 }], [{ x: 0, y: 10 }, { x: 0, y: 0 }],
    [{ x: 5, y: 0 }, { x: 5, y: 6 }]
  ];
  const poly = visibilityPolygon(box, { x: 2, y: 2 }, 20);
  assert.ok(insidePolygon(poly, { x: 4, y: 8 }), 'seen: same side of the wall');
  assert.ok(insidePolygon(poly, { x: 6, y: 9.5 }), 'seen: round the end of the wall');
  assert.ok(!insidePolygon(poly, { x: 8, y: 2 }), 'not seen: behind the wall');
  assert.ok(!insidePolygon(poly, { x: 12, y: 2 }), 'not seen: outside the box');
  // A reach stops the light short of the walls.
  const lamp = visibilityPolygon(box, { x: 2, y: 2 }, 2);
  assert.ok(insidePolygon(lamp, { x: 3, y: 3 }));
  assert.ok(!insidePolygon(lamp, { x: 4.5, y: 4.5 }), 'past its reach');
  assert.equal(segmentsNear(box, { x: 2, y: 2 }, 2.5).length, 2, 'only the walls within reach are cast against');
}

/* ---- edges joined into lines ---- */
{
  const lines = joinEdges(new Set(['0,0', '1,0', '2,0', '5,0']), new Set(['0,0', '0,1']));
  assert.deepEqual(lines, [
    [{ x: 0, y: 0 }, { x: 3, y: 0 }], [{ x: 5, y: 0 }, { x: 6, y: 0 }],
    [{ x: 0, y: 0 }, { x: 0, y: 2 }]
  ]);
}

/* ---- a deck: two rooms and a door ---- */
// Room A x 0..4, room B x 6..10, rows 0..4, a corridor square at (5, 2)
// with a bulkhead in it.
const cells = [];
for (let x = 0; x <= 10; x++) for (let y = 0; y <= 4; y++) if (x !== 5 || y === 2) cells.push({ x, y });
const deck = (doorState, extra = {}) => readMap({
  cols: 14, rows: 8, floor: paintCells({}, cells),
  doors: { '5,2': { kind: 'bulkhead', state: doorState } }, ...extra
});

{
  const shut = sightSegments(deck('closed'));
  assert.ok(shut.some(([a, b]) => a.x === 5.5 && b.x === 5.5), 'a shut door is a line across its square');
  const open = sightSegments(deck('open'));
  assert.ok(!open.some(([a, b]) => a.x === 5.5 && b.x === 5.5), 'an open one is not');
  const same = deck('closed');
  assert.equal(sightSegments(same), sightSegments(same), 'remembered for the same layers');
  assert.notEqual(sightSegments(same), sightSegments({ ...same, doors: { '5,2': { kind: 'bulkhead', state: 'open' } } }),
    'and worked out again when a door moves');
  assert.deepEqual(doorLine(deck('closed'), 5, 2), [{ x: 5.5, y: 2 }, { x: 5.5, y: 3 }]);
}

/* ---- lamps ---- */
{
  const lamp = { '2,2': { type: 'lamp', radius: 8 } };
  const dark = deck('closed', { lighting: 'dark', markers: lamp });
  assert.equal(dark.markers['2,2'].radius, 8);
  assert.equal(dark.markers['2,2'].on, true, 'a lamp is on unless switched off');
  assert.equal(readMap({ markers: { '1,1': { type: 'lamp' } } }).markers['1,1'].radius, LAMP_RADIUS);
  const { lit, lamps } = lampLight(dark);
  assert.equal(lamps.length, 1);
  assert.ok(lit.has('4,4'), 'its own room is lit');
  assert.ok(!lit.has('7,2'), 'the next room, behind a shut door, is not');
  assert.equal(lightAt(dark, { x: 4, y: 0 }).id, 'clear', 'a lit square counts as clear for the dice');
  assert.equal(lightAt(dark, { x: 8, y: 2 }).id, 'dark');
  // Open the door and the light goes through it.
  const through = lampLight(deck('open', { lighting: 'dark', markers: lamp })).lit;
  assert.ok(through.has('7,2'), 'straight through the open doorway');
  assert.ok(!through.has('7,0'), 'but not round the corner of it');
  // Switched off, or a painted square, and it is the paint that counts.
  assert.equal(lampLight(deck('closed', { lighting: 'dark', markers: { '2,2': { type: 'lamp', on: false } } })).lit.size, 0);
  assert.equal(lightAt(deck('closed', { lighting: 'dark', markers: lamp, light: { '3,3': 'smoke' } }), { x: 3, y: 3 }).id, 'smoke');
}

/* ---- the fog by sight ---- */
{
  const clear = deck('open', { sight: 'sight', fog: true });
  assert.equal(clear.sight, 'sight');
  assert.equal(readMap({}).sight, 'rooms', 'rooms unless chosen');
  const seen = seenFrom(clear, { x: 1, y: 2 });
  assert.ok(seen.has('4,0') && seen.has('5,2') && seen.has('9,2'), 'the room, the doorway and straight through');
  assert.ok(!seen.has('9,0'), 'not round the corner of the doorway');
  // A shut door is seen and not seen past.
  const shut = seenFrom(deck('closed', { sight: 'sight' }), { x: 1, y: 2 });
  assert.ok(shut.has('5,2') && !shut.has('7,2'));
  // In the dark, the next square and no further, unless a lamp lights it.
  const dark = seenFrom(deck('open', { sight: 'sight', lighting: 'dark' }), { x: 1, y: 2 });
  assert.ok(dark.has('2,2') && !dark.has('4,2'), `dark: ${SIGHT_SQUARES.dark} squares`);
  const lampLit = seenFrom(deck('open', { sight: 'sight', lighting: 'dark', markers: { '8,2': { type: 'lamp', radius: 2 } } }), { x: 1, y: 2 });
  assert.ok(lampLit.has('8,2') && lampLit.has('9,2'), 'a lamp across the deck is seen from the dark');
  assert.ok(!lampLit.has('4,2'), 'the dark between is still dark');
  // Revealing by sight adds what is seen, not the whole room.
  const corner = deck('closed', { sight: 'sight', fog: true, lighting: 'dim' });
  const ex = revealArea(corner, { x: 0, y: 0 });
  assert.ok(ex['3,3'] && !ex['7,2']);
  const byRoom = revealArea({ ...corner, sight: 'rooms' }, { x: 0, y: 0 });
  assert.ok(byRoom['4,4'] && byRoom['5,2']);
  // Opening the door by sight shows what can be seen through it.
  const start = readMap({ ...corner, lighting: 'clear', explored: revealArea({ ...corner, lighting: 'clear' }, { x: 2, y: 2 }), viewpoint: { x: 2, y: 2 } });
  const opened = playDoor(start, { x: 5, y: 2 });
  assert.ok(opened.explored['5,2'] && opened.explored['8,2'], 'the doorway and the room straight beyond');
  assert.ok(!opened.explored['7,0'] && !opened.explored['7,4'], 'not the corners beside the doorway');
}

console.log('lighting.js OK');
