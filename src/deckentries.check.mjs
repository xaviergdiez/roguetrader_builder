// Self-check for ways in. Run: node src/deckentries.check.mjs
import assert from 'node:assert/strict';
import { generateDeck } from './mapgen.js';
import { placeEntries, outerEdge, entriesOn, entryInUse, ENTRY_WAYS, entryWayById, FACES } from './deckentries.js';
import { placePaths } from './deckpaths.js';
import { deckGraph, deckStructure, describeStructure } from './deckgraph.js';
import { readMap, cellKey, ventSources } from './battlemap.js';
import { readTrigger } from './triggers.js';

const xy = (k) => k.split(',').map(Number);
const N4 = [[0, -1], [1, 0], [0, 1], [-1, 0]];
function walk(floor, from) {
  const d = new Map([[from, 0]]); const q = [from];
  for (let i = 0; i < q.length; i++) {
    const [x, y] = xy(q[i]);
    for (const [dx, dy] of N4) { const k = cellKey(x + dx, y + dy); if (floor[k] && !d.has(k)) { d.set(k, d.get(q[i]) + 1); q.push(k); } }
  }
  return d;
}
// Nothing but void from this square to the edge of the grid, that way.
const voidBeyond = (m, k, [dx, dy]) => {
  let [x, y] = xy(k);
  for (x += dx, y += dy; x >= 0 && y >= 0 && x < m.cols && y < m.rows; x += dx, y += dy) if (m.floor[cellKey(x, y)]) return false;
  return true;
};

assert.deepEqual(ENTRY_WAYS.map((w) => w.id), ['airlock', 'breach', 'hatch']);
assert.equal(entryWayById('nonsense').id, 'airlock');

/* --------------------------- the outer edge --------------------------- */
{
  // Three rooms in a row: the middle one's east and west sides face rooms,
  // not the hull; its north and south sides are hull.
  const floor = {};
  const room = (x0, y0, x1, y1) => { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) floor[cellKey(x, y)] = true; };
  room(1, 2, 3, 4); room(6, 2, 8, 4); room(11, 2, 13, 4);
  const m = { cols: 15, rows: 7, floor };
  const edge = outerEdge(m);
  const mid = edge.filter((e) => e.x >= 6 && e.x <= 8);
  assert.ok(mid.length > 0);
  assert.ok(mid.every((e) => e.face === 'n' || e.face === 's'), 'the walls between rooms are not the hull');
  assert.ok(edge.some((e) => e.x === 1 && e.face === 'w'));
  for (const e of edge) {
    assert.ok(voidBeyond(m, e.k, FACES[e.face]));
    assert.equal(e.wall, cellKey(e.x + FACES[e.face][0], e.y + FACES[e.face][1]));
  }
  // A room against the grid's edge has no hull on that side: no room for a door.
  const flush = outerEdge({ cols: 4, rows: 4, floor: { '0,1': true, '0,2': true, '1,1': true, '1,2': true } });
  assert.ok(!flush.some((e) => e.face === 'w'));
}

/* ---------------------- generated decks, every style ---------------------- */
let n = 0;
for (const style of ['decks', 'warren', 'hulk', 'caverns']) for (const [cols, rows] of [[30, 20], [60, 40]]) for (let s = 1; s <= 8; s++) {
  const seed = `E${s}`;
  const d = generateDeck({ cols, rows, style, seed, loops: 'some' });
  const startK = Object.keys(d.floor).find((k) => !d.doors[k]);
  const [sx, sy] = xy(startK);
  // A goal to keep off: an objective in some room.
  const g0 = deckGraph({ cols, rows, floor: d.floor, doors: d.doors });
  const goalRoom = g0.places.filter((p) => p.size >= 9).slice(-1)[0];
  const goal = goalRoom ? goalRoom.cells[Math.floor(goalRoom.cells.length / 2)] : null;
  const map = { cols, rows, floor: d.floor, doors: d.doors, start: { x: sx, y: sy }, markers: goal ? { [goal]: { type: 'objective', label: 'Goal' } } : {} };
  const e = placeEntries(map, { seed });
  n++;
  assert.deepEqual(placeEntries(map, { seed }).placed, e.placed, 'reproducible');
  const ways = e.placed.map((p) => p.way);
  // A small hulk has two or three rooms: with the goal in one and the airlock
  // in another, there may be nowhere left for the rest.
  const small = style === 'hulk' && cols === 30;
  assert.ok(ways.includes('airlock') && (small || ways.includes('breach')), `${style} ${cols}x${rows} ${seed}: an airlock and a breach (${ways})`);
  assert.equal(new Set(ways).size, ways.length, 'each way once');
  // Three, wherever three places other than the goal's reach the outer edge.
  // (A way in is never laid beside a door: the squares by a doorway are its.)
  const edgePlaces = new Set(outerEdge(map)
    .filter((x) => !N4.some(([dx, dy]) => d.doors[cellKey(x.x + dx, x.y + dy)]))
    .map((x) => g0.placeOf.get(x.k)));
  if (goal) edgePlaces.delete(g0.placeOf.get(goal));
  if (edgePlaces.size >= 3) assert.equal(ways.length, 3, `${style} ${cols}x${rows} ${seed}: three ways in`);
  else assert.ok(ways.length >= 1);
  // Nothing of the deck lost.
  for (const k of Object.keys(d.floor)) assert.ok(e.floor[k]);
  for (const [k, door] of Object.entries(d.doors)) assert.deepEqual(e.doors[k], door);
  assert.equal(e.markers[goal] && e.markers[goal].type, goal ? 'objective' : undefined);
  const places = new Set();
  for (const p of e.placed) {
    const mk = e.markers[p.at];
    assert.equal(mk.type, 'entry');
    assert.equal(mk.way, p.way);
    assert.ok(e.floor[p.at] && !e.doors[p.at]);
    const f = FACES[p.face];
    const wall = cellKey(xy(p.at)[0] + f[0], xy(p.at)[1] + f[1]);
    assert.ok(!d.floor[wall], 'the hull side was hull');
    assert.ok(voidBeyond(e, wall, f), 'void beyond the way in');
    if (p.way === 'breach') assert.equal(p.door, null);
    else {
      assert.equal(p.door, wall);
      assert.deepEqual(e.doors[wall], { kind: p.way === 'airlock' ? 'airlock' : 'hatch', state: 'closed' });
    }
    const place = g0.placeOf.get(p.at);
    assert.ok(!places.has(place), 'one way in to a place');
    places.add(place);
    if (goal) assert.notEqual(place, g0.placeOf.get(goal), 'nobody boards into the goal');
  }
  // The airlock is the way in nearest the start, and the start goes to it.
  const fromStart = walk(e.floor, startK);
  const air = e.placed.find((p) => p.way === 'airlock');
  for (const p of e.placed) assert.ok(fromStart.get(air.at) <= fromStart.get(p.at), `${style} ${seed}: the airlock is the near one`);
  assert.deepEqual(e.start, { x: xy(air.at)[0], y: xy(air.at)[1] });
  // Its alarm, and the breach's noise, are real triggers on their rooms.
  assert.equal(e.triggers.length, ways.filter((w) => w !== 'hatch').length);
  for (const t of e.triggers) {
    const r = readTrigger(t);
    assert.ok(r, `trigger ${t.id} reads`);
    assert.equal(r.when, 'entered');
    assert.equal(r.noise, 'explosion');
  }
  const alarm = e.triggers.find((t) => t.name === 'Airlock alarm');
  assert.ok(alarm.cells.includes(air.at) && alarm.contacts);
  // Shut, the airlock keeps the air in; open on the hull, it vents the deck.
  const rm = readMap({ ...e, cols, rows });
  assert.ok(!ventSources(rm).some((v) => cellKey(v.x, v.y) === air.door));
  const opened = readMap({ ...rm, doors: { ...rm.doors, [air.door]: { kind: 'airlock', state: 'open' } } });
  assert.ok(ventSources(opened).some((v) => cellKey(v.x, v.y) === air.door), 'an open hull airlock vents');
  // The map keeps them; the readout counts them.
  assert.equal(deckGraph(rm).entries.length, ways.length);
  assert.ok(describeStructure(deckStructure(rm)).includes(`${ways.length} way${ways.length === 1 ? '' : 's'} in`));
  // The chooser: airlock first; the start is on it.
  const listed = entriesOn(rm);
  assert.equal(listed[0].way, 'airlock');
  assert.equal(entryInUse({ ...rm, start: e.start }).way, 'airlock');
  assert.equal(entryInUse({ ...rm, start: { x: sx, y: sy } }) && entryInUse({ ...rm, start: { x: sx, y: sy } }).k === air.at, startK === air.at);
  // Unusual paths laid after keep off the ways in and their doors.
  const keep = e.placed.flatMap((p) => [p.at, p.door].filter(Boolean));
  const p2 = placePaths({ ...e, cols, rows }, { style, level: 'many', seed, taken: keep });
  for (const k of keep) {
    assert.deepEqual(p2.doors[k], e.doors[k], `paths left ${k} alone`);
    assert.deepEqual(p2.markers[k], e.markers[k]);
  }
}

// Asked for one way, it lays that one.
{
  const d = generateDeck({ cols: 40, rows: 28, style: 'decks', seed: 'H1', loops: 'some' });
  const e = placeEntries({ cols: 40, rows: 28, floor: d.floor, doors: d.doors }, { seed: 'H1', ways: ['hatch'] });
  assert.deepEqual(e.placed.map((p) => p.way), ['hatch']);
  assert.equal(e.triggers.length, 0, 'the hatch is quiet');
  assert.deepEqual(e.start, { x: xy(e.placed[0].at)[0], y: xy(e.placed[0].at)[1] }, 'with no airlock, the first one laid');
}
// A taken square is left alone.
{
  const d = generateDeck({ cols: 30, rows: 20, style: 'warren', seed: 'T2', loops: 'some' });
  const map = { cols: 30, rows: 20, floor: d.floor, doors: d.doors };
  const free = placeEntries(map, { seed: 'T2' });
  const used = free.placed.flatMap((p) => [p.at, p.door].filter(Boolean));
  const held = placeEntries(map, { seed: 'T2', taken: used });
  for (const p of held.placed) assert.ok(!used.includes(p.at) && !used.includes(p.door));
}
// Read back: a way and a face kept, nonsense made sane.
{
  const m = readMap({ cols: 4, rows: 4, floor: { '1,1': true }, markers: { '1,1': { type: 'entry', way: 'hatch', face: 'n' } } });
  assert.deepEqual([m.markers['1,1'].way, m.markers['1,1'].face], ['hatch', 'n']);
  const bad = readMap({ cols: 4, rows: 4, floor: { '1,1': true }, markers: { '1,1': { type: 'entry', way: 'teleport', face: 'up' } } });
  assert.deepEqual([bad.markers['1,1'].way, bad.markers['1,1'].face], ['airlock', null]);
}
// An empty deck: nothing.
assert.deepEqual(placeEntries({ cols: 10, rows: 10 }).placed, []);

console.log(`deckentries.check: ok (${n} decks)`);
