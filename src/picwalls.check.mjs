// Self-check for picwalls.js. Run: node src/picwalls.check.mjs
import assert from 'node:assert/strict';
import { readPictureWalls, otsu, lumaOf } from './picwalls.js';
import { WALL_EAST, WALL_SOUTH } from './battlemap.js';

const S = 20;                                     // pixels to the square
// A picture `cols` by `rows` squares, drawn by `paint(px, py)` -> brightness.
const picture = (cols, rows, paint) => {
  const W = cols * S, H = rows * S, luma = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) luma[y * W + x] = paint(x, y);
  return { luma, W, H, cols, rows };
};
// Floor with grain in it, so it is not flat.
const grain = (x, y) => 140 + ((x * 7 + y * 13) % 23) - 11;

/* ---- the split ---- */
assert.ok(Math.abs(otsu([10, 12, 11, 200, 205, 198]) - 100) < 95, 'between the two groups');
assert.equal(otsu([]), 128);
assert.equal(lumaOf(new Uint8ClampedArray([255, 255, 255, 255, 0, 0, 0, 255]), 2, 1)[0] > 254, true);

/* ---- two rooms, a thick wall between them with a doorway ---- */
// 9 x 5 squares: void border, rooms at x 1..3 and 5..7, a one-square-thick wall at
// x = 4 with a gap at y = 2.
const thick = picture(9, 5, (px, py) => {
  const x = Math.floor(px / S), y = Math.floor(py / S);
  if (x === 0 || x === 8 || y === 0 || y === 4) return 8;
  if (x === 4 && y !== 2) return 15;
  return grain(px, py);
});
const a = readPictureWalls({ ...thick, x0: 10, y0: 20 });
assert.ok(a.floor['11,21'] && a.floor['17,23'], 'both rooms are floor, at the picture’s place on the grid');
assert.ok(!a.floor['10,20'] && !a.floor['14,21'], 'the void and the wall are not');
assert.ok(a.floor['14,22'], 'the doorway is floor');
assert.deepEqual(a.doors['14,22'], { kind: 'bulkhead', state: 'closed' }, 'and has a door in it');
assert.equal(Object.keys(a.doors).length, 1);

/* ---- one room split by a thin dark line, with a gap ---- */
// 8 x 5 squares, all floor; a dark line along x = 4 (between columns 3 and 4),
// broken at row 2.
const thin = picture(8, 5, (px, py) => {
  const y = Math.floor(py / S);
  if (Math.abs(px - 4 * S) <= 2 && y !== 2) return 10;
  return grain(px, py);
});
const b = readPictureWalls(thin);
assert.equal(Object.keys(b.floor).length, 40, 'a thin line does not eat its squares');
assert.ok(b.walls['3,0'] & WALL_EAST && b.walls['3,4'] & WALL_EAST, 'the line is a thin wall');
assert.ok(!(b.walls['3,2'] & WALL_EAST), 'broken at the gap');
assert.deepEqual(b.doors['3,2'], { kind: 'bulkhead', state: 'closed', edge: 'e' }, 'a door on the gap’s edge');
assert.ok(!Object.values(b.walls).some((v) => v & WALL_SOUTH), 'nothing across');
assert.equal(readPictureWalls({ ...thin, doorsInGaps: false }).notes.doors, 0, 'doors only when asked');

/* ---- a corridor is not a doorway ---- */
const corridor = picture(7, 7, (px, py) => {
  const x = Math.floor(px / S), y = Math.floor(py / S);
  if (y === 0 || y === 6) return grain(px, py);       // a room along the top and the bottom
  return x === 3 ? grain(px, py) : 8;                 // joined by a corridor five long
});
assert.equal(Object.keys(readPictureWalls(corridor).doors).length, 0);

console.log('picwalls OK');
