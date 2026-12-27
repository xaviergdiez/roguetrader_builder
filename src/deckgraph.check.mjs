// Self-check for the deck as a graph. Run: node src/deckgraph.check.mjs
import assert from 'node:assert/strict';
import { deckGraph, deckStructure, describeStructure, roomLike, hopsFrom } from './deckgraph.js';
import { readMap, cellKey, playDoor, doorPassable, placeVent, ventPartner, crawlThrough, exitOut } from './battlemap.js';

/* Decks drawn square by square: rooms are boxes, corridors runs a square wide,
   a door on the square where a corridor meets a room. */
function deck(spec) {
  const floor = {}, doors = {};
  const room = (x0, y0, x1, y1) => { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) floor[cellKey(x, y)] = true; };
  const run = (pts) => { for (const [x, y] of pts) floor[cellKey(x, y)] = true; };
  const door = (x, y, kind = 'bulkhead', extra = {}) => { floor[cellKey(x, y)] = true; doors[cellKey(x, y)] = { kind, state: 'closed', ...extra }; };
  spec({ room, run, door });
  return { floor, doors };
}
const line = (x0, y0, x1, y1) => {
  const out = [];
  for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) out.push([x, y]);
  return out;
};

// Two rooms and a corridor: a chain.
const chain = deck(({ room, run, door }) => {
  room(1, 1, 4, 4); room(10, 1, 13, 4);
  door(5, 2); run(line(6, 2, 8, 2)); door(9, 2);
});
{
  const g = deckGraph(readMap({ cols: 16, rows: 8, ...chain }));
  assert.equal(g.places.length, 3, 'two rooms and a corridor');
  assert.equal(g.ways.length, 2);
  const s = deckStructure({ cols: 16, rows: 8, ...chain });
  assert.equal(s.loops, 0);
  assert.equal(s.deadEnds, 2);
  assert.equal(s.chokepoints, 1, 'the corridor');
  assert.equal(s.farthest.hops, 2);
  assert.equal(s.cutOff, 0);
  const rooms = g.places.filter(roomLike).length;
  assert.equal(rooms, 2, 'a room is a room, a corridor is not');
}

// Four rooms round a ring: one real loop, nothing a chokepoint.
const ringSpec = (closing) => deck(({ room, run, door }) => {
  room(1, 1, 4, 4); room(12, 1, 15, 4); room(1, 10, 4, 13); room(12, 10, 15, 13);
  door(5, 2); run(line(6, 2, 10, 2)); door(11, 2);          // top
  door(2, 5); run(line(2, 6, 2, 8)); door(2, 9);            // left
  door(13, 5); run(line(13, 6, 13, 8)); door(13, 9);        // right
  closing({ room, run, door });                              // bottom
});
const ring = ringSpec(({ run, door }) => { door(5, 11); run(line(6, 11, 10, 11)); door(11, 11); });
{
  const s = deckStructure({ cols: 18, rows: 16, ...ring });
  assert.equal(s.places, 8);
  assert.equal(s.loops, 1);
  assert.equal(s.hiddenLoops, 0);
  assert.equal(s.deadEnds, 0);
  assert.equal(s.chokepoints, 0);
  assert.equal(s.farthest.hops, 4, 'the far side of the ring');
}

// Melan: a second corridor between the same two rooms is no loop.
{
  const twice = deck(({ room, run, door }) => {
    room(1, 1, 4, 6); room(10, 1, 13, 6);
    door(5, 2); run(line(6, 2, 8, 2)); door(9, 2);
    door(5, 5); run(line(6, 5, 8, 5)); door(9, 5);
  });
  const s = deckStructure({ cols: 16, rows: 8, ...twice });
  assert.equal(s.loops, 0, 'two corridors between the same rooms are one route');
  // A double door between them is one way too.
  const dbl = deck(({ room, door }) => { room(1, 1, 4, 4); room(7, 1, 10, 4); door(5, 2); door(6, 2); });
  const g = deckGraph({ cols: 12, rows: 6, ...dbl });
  assert.equal(g.ways.length, 1);
  assert.equal(g.places.length, 2);
}

// A secret door closing the ring: a loop, but a hidden one; found, an open one.
{
  const hid = ringSpec(({ run, door }) => { door(5, 11, 'secret', { found: false }); run(line(6, 11, 10, 11)); door(11, 11); });
  const s = deckStructure({ cols: 18, rows: 16, ...hid });
  assert.equal(s.loops, 1);
  assert.equal(s.hiddenLoops, 1);
  assert.equal(deckGraph({ cols: 18, rows: 16, ...hid }).ways.filter((w) => w.via === 'secret').length, 1);
  hid.doors['5,11'].found = true;
  assert.equal(deckStructure({ cols: 18, rows: 16, ...hid }).hiddenLoops, 0, 'found, it is an ordinary door');
}

// A viewport closing it: seen through, never walked through. No loop.
{
  const view = ringSpec(({ run, door }) => { door(5, 11, 'window'); run(line(6, 11, 10, 11)); door(11, 11); });
  const g = deckGraph({ cols: 18, rows: 16, ...view });
  assert.equal(g.views.length, 1);
  assert.equal(deckStructure({ cols: 18, rows: 16, ...view }).loops, 0);
}

// A crawlway closing it: a hidden loop, through the vents.
{
  const open = ringSpec(() => {});
  const vented = readMap({ cols: 18, rows: 16, ...open, markers: { '3,12': { type: 'vent', pair: 'v1' }, '14,12': { type: 'vent', pair: 'v1' } } });
  const s = deckStructure(vented);
  assert.equal(s.loops, 1);
  assert.equal(s.hiddenLoops, 1);
  assert.equal(deckGraph(vented).ways.filter((w) => w.via === 'vent').length, 1);
}

// A thin wall across a room makes two places of it.
{
  const one = deck(({ room }) => room(1, 1, 6, 4));
  const walls = {};
  for (let y = 1; y <= 4; y++) walls[cellKey(3, y)] = 1;      // east side of x = 3
  assert.equal(deckGraph(readMap({ cols: 8, rows: 6, ...one })).places.length, 1);
  assert.equal(deckGraph(readMap({ cols: 8, rows: 6, ...one, walls })).places.length, 2);
}

// The start counts: farthest is measured from it.
{
  const s = deckStructure(readMap({ cols: 16, rows: 8, ...chain, start: { x: 2, y: 2 } }));
  assert.equal(s.farthest.hops, 2);
  const g = s.graph;
  assert.equal(s.farthest.from, g.placeOf.get('2,2'));
}

// Hops, and places cut off.
{
  const apart = deck(({ room }) => { room(1, 1, 3, 3); room(8, 1, 10, 3); });
  const s = deckStructure({ cols: 12, rows: 5, ...apart });
  assert.equal(s.cutOff, 1);
  const adj = [new Set([1]), new Set([0, 2]), new Set([1]), new Set()];
  assert.deepEqual(hopsFrom(adj, 0), [0, 1, 2, Infinity]);
}

// The readout.
assert.equal(describeStructure(deckStructure({ cols: 18, rows: 16, ...ring })), '8 places · 1 loop · 0 dead ends · 0 chokepoints · farthest 4 doors away');
assert.equal(describeStructure(deckStructure({ cols: 16, rows: 8, ...chain })), '3 places · no loops · 2 dead ends · 1 chokepoint · farthest 2 doors away');
assert.equal(describeStructure(deckStructure({})), 'Nothing drawn yet.');

/* ------------------- breach points and teleport pads ------------------- */
{
  // Two rooms with a two-square breach point between them.
  const two = deck(({ room, door }) => {
    room(1, 1, 4, 4); room(7, 1, 10, 4);
    door(5, 2, 'breach'); door(6, 2, 'breach');
  });
  const m = readMap({ cols: 12, rows: 6, ...two });
  assert.equal(doorPassable(m.doors['5,2']), false, 'sealed, a wall');
  assert.deepEqual(deckGraph(m).ways.map((w) => w.via), ['breach'], 'sealed: a way only by force');
  assert.equal(deckStructure(m).places, 2);
  const blown = playDoor(m, { x: 5, y: 2 });
  assert.equal(blown.doors['5,2'].state, 'open');
  assert.equal(blown.doors['6,2'].state, 'open', 'blown whole');
  const after = readMap({ ...m, ...blown });
  assert.ok(doorPassable(after.doors['6,2']));
  assert.deepEqual(deckGraph(after).ways.map((w) => w.via), ['door']);
  assert.deepEqual(playDoor(after, { x: 5, y: 2 }), {}, 'blown, it never shuts');
  assert.deepEqual(playDoor(after, { x: 6, y: 2 }, 'closed'), {}, 'not even asked by name');
  assert.equal(playDoor(m, { x: 5, y: 2 }, 'jammed').doors['5,2'].state, 'open', 'a sealed one only ever blows');

  // Pads pair with pads, never with vents; one leads to the other at once.
  let t = readMap({ cols: 12, rows: 6, ...two });
  t = readMap({ ...t, ...placeVent(t, { x: 2, y: 2 }, 'Pad', 'teleport') });
  t = readMap({ ...t, ...placeVent(t, { x: 3, y: 3 }, 'Vent', 'vent') });
  t = readMap({ ...t, ...placeVent(t, { x: 9, y: 3 }, 'Pad', 'teleport') });
  assert.equal(t.markers['2,2'].pair, t.markers['9,3'].pair);
  assert.equal(t.markers['3,3'].pair, null, 'a vent waits for a vent');
  assert.deepEqual(ventPartner(t, { x: 2, y: 2 }), { x: 9, y: 3 });
  assert.deepEqual(crawlThrough(t, { x: 2, y: 2 }).viewpoint, { x: 9, y: 3 });
  // The two rooms are joined twice now: by force (the breach) and by the pads.
  const g = deckGraph(t);
  assert.deepEqual(g.ways.map((w) => w.via).sort(), ['breach', 'teleport']);
}

/* ------------------------------ exit points ------------------------------ */
{
  const e = readMap({ cols: 16, rows: 8, ...chain, markers: { '2,2': { type: 'exit', to: 'ship-deck' }, '11,2': { type: 'exit', to: '../bad' } } });
  assert.deepEqual(exitOut(e, { x: 2, y: 2 }), { to: 'ship-deck' });
  assert.deepEqual(exitOut(e, { x: 11, y: 2 }), { to: null }, 'a bad deck id is off the deck');
  assert.equal(exitOut(e, { x: 3, y: 3 }), null);
  const ex = deckGraph(e).exits.filter((x) => x.exit);
  assert.equal(ex.length, 2);
}

console.log('deckgraph.check: ok');
