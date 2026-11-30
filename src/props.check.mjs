// Self-check for props.js and how props count on the deck. Run: node src/props.check.mjs
import assert from 'node:assert/strict';
import {
  PROP_TYPES, PROP_SHEETS, propTypeById, readProp, readProps, propSquares, propHits, propCover, propAt,
  turnProps, mirrorProp, PROP_SCALE_MAX
} from './props.js';
import { readMap, paintCells, coverOn, lineBlocked, coverBetween, sightSegments, rotateMap, expandMap, COVER_TYPES } from './battlemap.js';

/* ---- the catalogue ---- */
assert.equal(PROP_TYPES.length, 32);
assert.equal(new Set(PROP_TYPES.map((t) => t.id)).size, 32, 'ids are unique');
const coverIds = COVER_TYPES.map((c) => c.id);
for (const t of PROP_TYPES) {
  assert.ok(t.cover === null || coverIds.includes(t.cover), `${t.id} gives a cover the rules know`);
  assert.ok(t.w > 0 && t.h > 0 && t.paint && t.name);
  assert.ok(!['tank'].includes(t.cover), 'no prop goes up like a tank: that lives on the cover layer');
}
assert.deepEqual(PROP_SHEETS.flat(), PROP_TYPES.map((t) => t.id), 'two sheets of sixteen, in order');
assert.equal(PROP_SHEETS[0].length, 16);

/* ---- reading one ---- */
assert.deepEqual(readProp({ type: 'pew', x: 3.37, y: 2.1, rot: 50, scale: 1.1, id: 'a' }),
  { id: 'a', type: 'pew', x: 3.25, y: 2, rot: 45, scale: 1 }, 'snapped: quarter squares, 15 degrees, quarter sizes');
assert.equal(readProp({ type: 'pew', x: 1, y: 1, rot: -15 }).rot, 345);
assert.equal(readProp({ type: 'pew', x: 1, y: 1, scale: 9 }).scale, PROP_SCALE_MAX);
assert.equal(readProp({ type: 'dragon', x: 1, y: 1 }), null);
assert.equal(readProp({ type: 'pew', x: 'a', y: 1 }), null);
const two = readProps([{ type: 'pew', x: 1, y: 1, id: 'z' }, { type: 'altar', x: 2, y: 2, id: 'z' }, null]);
assert.deepEqual(two.map((p) => p.id), ['z', 'z-1'], 'ids kept apart');
const list = [{ type: 'pew', x: 1, y: 1 }];
assert.equal(readProps(list, 20, 20), readProps(list, 20, 20), 'read once per list');
assert.equal(readProps(readProps(list, 20, 20), 20, 20), readProps(list, 20, 20));

/* ---- where it stands ---- */
// A pew two squares long, lying east to west, centred on a grid line.
const pew = readProp({ type: 'pew', x: 3, y: 2.5, rot: 0 });
assert.deepEqual(propSquares(pew).sort(), ['2,2', '3,2']);
// Turned upright on the line between two columns.
assert.deepEqual(propSquares({ ...pew, rot: 90 }), ['3,2'], 'a thin pew standing on a grid line covers no centre: it stands where its own centre is');
// A small prop still stands on the square its centre is in.
assert.deepEqual(propSquares(readProp({ type: 'skulls', x: 5.2, y: 5.2, scale: 0.5 })), ['5,5']);
assert.ok(propHits(pew, { x: 2.1, y: 2.5 }) && !propHits(pew, { x: 4.1, y: 2.5 }));
assert.equal(propAt([pew], { x: 3, y: 2.5 }), pew);
assert.equal(propAt([pew], { x: 9, y: 9 }), null);

/* ---- what it means for the dice ---- */
const room = []; for (let x = 0; x < 10; x++) for (let y = 0; y < 6; y++) room.push({ x, y });
const deck = (props) => readMap({ cols: 12, rows: 8, floor: paintCells({}, room), props });
// A container (crates: blocks sight) across the room between two shooters.
const box = { type: 'container', x: 5, y: 3, rot: 90, id: 'c' };
const m = deck([box]);
assert.equal(coverOn(m, '4,3').id, 'crates', 'the squares it stands on give its cover');
assert.equal(coverOn(m, '8,3'), null);
assert.equal(lineBlocked(m, { x: 1, y: 3 }, { x: 8, y: 3 }).reason, 'cover', 'and it stops a line of sight');
assert.ok(sightSegments(m).length > sightSegments(deck([])).length, 'and the light');
// A pew is low cover: it does not stop the line, it is crouched behind.
const low = deck([{ type: 'pew', x: 5, y: 3.5, rot: 90 }]);
assert.equal(lineBlocked(low, { x: 1, y: 3 }, { x: 8, y: 3 }), null);
assert.equal(coverBetween(low, { x: 1, y: 3 }, { x: 8, y: 3 }).id, 'low');
// Laid cover on the same square wins over a prop's.
assert.equal(coverOn(readMap({ ...m, cover: { '4,3': 'pillar' } }), '4,3').id, 'pillar');
// Where two props share a square the sturdier counts.
assert.equal(propCover(readProps([{ type: 'pew', x: 2, y: 2.5 }, { type: 'generator', x: 2, y: 2 }]))['1,2'], 'machinery');
// Decor gives nothing.
assert.deepEqual(propCover(readProps([{ type: 'carpet', x: 2, y: 2 }])), {});

/* ---- turning and copying the deck ---- */
const turned = turnProps([pew], 1, (x, y) => ({ x: 10 - y, y: x }));
assert.deepEqual([turned[0].x, turned[0].y, turned[0].rot], [7.5, 3, 90]);
const flipped = mirrorProp({ ...pew, rot: 30 }, { flipX: true, aboutX: 5 });
assert.deepEqual([flipped.x, flipped.rot], [7, 330]);
const r = rotateMap(readMap({ ...deck([pew]), cols: 14, rows: 14 }), 1);
assert.equal(r.props.length, 1);
assert.equal(r.props[0].rot, 90, 'a turned deck turns its props');
const big = expandMap(deck([pew]), 24, 8);
assert.equal(big.props.length, 2, 'a repeated deck repeats its props');
assert.equal(big.props[1].x, 12 + (12 - 3), 'mirrored in the mirrored copy');

console.log('props OK');
