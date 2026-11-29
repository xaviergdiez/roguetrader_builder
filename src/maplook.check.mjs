import assert from 'node:assert/strict';
import { MAP_THEMES, WALL_EAST, WALL_SOUTH } from './battlemap.js';
import {
  STEEL, WALL_LOOKS, wallLook, wallLookFromFloor, parseHex, thinSides, floorRooms,
  roomTileTransform, noiseTile, grimeStrength, hash32,
} from './maplook.js';

// Every built-in ground has a wall of its own, and every wall colour is a colour.
for (const t of MAP_THEMES) {
  const look = wallLook(t);
  assert.ok(WALL_LOOKS[t.id], `${t.id} has a wall look`);
  for (const k of ['wall', 'light', 'dark']) assert.ok(parseHex(look[k]), `${t.id}.${k} is a hex colour`);
}
// The jungle is not steel any more; a ship's hulk still is.
assert.notDeepEqual(wallLook({ id: 'jungle' }), STEEL);
assert.deepEqual(wallLook({ id: 'space_hulk' }), STEEL);

// A generated ground's wall is read off its floor: darker than the floor, and lit lighter than it is dark.
const fen = wallLookFromFloor('#556b2f');
const lum = (h) => { const c = parseHex(h); return c.r + c.g + c.b; };
assert.ok(lum(fen.wall) < lum('#556b2f'), 'wall darker than its floor');
assert.ok(lum(fen.light) > lum(fen.wall) && lum(fen.wall) > lum(fen.dark), 'light > wall > dark');
assert.deepEqual(wallLook({ id: 'custom-x', fallback: '#556b2f' }), fen);
assert.deepEqual(wallLookFromFloor('not a colour'), STEEL);
// A near-black floor still gets a wall that is not black.
assert.ok(lum(wallLookFromFloor('#050505').wall) > 60);

// Thin walls: stored once by the square west or north of the edge, seen from both sides.
const walls = { '2,2': WALL_EAST | WALL_SOUTH };
assert.equal(thinSides(walls, 2, 2), 2 | 4, 'east and south of the owner');
assert.equal(thinSides(walls, 3, 2), 8, 'west of the square east of it');
assert.equal(thinSides(walls, 2, 3), 1, 'north of the square south of it');
assert.equal(thinSides(walls, 5, 5), 0);
assert.equal(thinSides(null, 1, 1), 0);

// Rooms: a partition splits a room, a door is its own room, labels are the room's first square.
const floor = {};
for (let x = 0; x < 6; x++) for (let y = 0; y < 3; y++) floor[`${x},${y}`] = true;
const rooms = floorRooms(floor, {}, { '2,0': WALL_EAST, '2,1': WALL_EAST, '2,2': WALL_EAST });
assert.equal(rooms.get('0,2'), '0,0');
assert.equal(rooms.get('5,2'), '3,0');
assert.equal(new Set(Object.keys(floor).map((k) => rooms.get(k))).size, 2, 'two rooms either side of the partition');
assert.equal(rooms.at(4, 1), '3,0', 'looked up by x and y too');
assert.equal(rooms.at(9, 9), null, 'off the deck is no room');
const withDoor = floorRooms({ '0,0': true, '1,0': true, '2,0': true }, { '1,0': { kind: 'bulkhead', state: 'closed' } });
assert.equal(withDoor.get('1,0'), '1,0', 'a door is a room of its own');
assert.notEqual(withDoor.get('0,0'), withDoor.get('2,0'), 'a door splits the rooms it joins');
assert.equal(floorRooms({}).size, 0);

// Tile transforms: stable for a room, one of the eight orientations, offset inside the tile.
const a = roomTileTransform('3,4', 'space_hulk', 1024);
assert.deepEqual(a, roomTileTransform('3,4', 'space_hulk', 1024), 'same room, same lie');
const [m11, m12, m21, m22, ox, oy] = a;
assert.equal(Math.abs(m11 * m22 - m12 * m21), 1, 'a turn or a mirror, never a stretch');
assert.ok(ox >= 0 && ox < 1024 && oy >= 0 && oy < 1024);
const lies = new Set();
for (let i = 0; i < 400; i++) lies.add(roomTileTransform(`${i},0`, 'jungle', 1024).slice(0, 4).join());
assert.equal(lies.size, 8, 'all eight orientations turn up');

// Grime noise tiles: the last column runs smoothly back into the first.
const size = 64, n = noiseTile(size, 4, 7);
assert.equal(n.length, size * size);
let maxStep = 0, wrapStep = 0;
for (let y = 0; y < size; y++) {
  for (let x = 1; x < size; x++) maxStep = Math.max(maxStep, Math.abs(n[y * size + x] - n[y * size + x - 1]));
  wrapStep = Math.max(wrapStep, Math.abs(n[y * size] - n[y * size + size - 1]));
}
assert.ok(wrapStep <= maxStep * 1.5, `the wrap is no bigger a step than the field takes (${wrapStep} vs ${maxStep})`);
for (const v of n) assert.ok(v >= 0 && v <= 1);
assert.deepEqual(noiseTile(16, 4, 7), noiseTile(16, 4, 7), 'seeded');

// Clean grounds get less grime than dirty ones.
assert.ok(grimeStrength({ wash: 0.14 }) < grimeStrength({ wash: 0.25 }));
assert.equal(typeof hash32('x'), 'number');

console.log('maplook: ok');
