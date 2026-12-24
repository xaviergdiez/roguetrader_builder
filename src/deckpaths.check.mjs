// Self-check for unusual paths and the drop shaft. Run: node src/deckpaths.check.mjs
import assert from 'node:assert/strict';
import { generateDeck } from './mapgen.js';
import { placePaths, describePaths, PATH_LEVELS, pathCounts } from './deckpaths.js';
import { deckGraph, deckStructure } from './deckgraph.js';
import { readMap, cellKey, arrivalOn, dropOut, arriveFrom } from './battlemap.js';

const N4 = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const xy = (k) => k.split(',').map(Number);

// What the party walks without finding, digging or forcing anything.
const blocks = (d) => Boolean(d) && ((d.kind === 'secret' && !d.found) || (d.kind === 'passage' && d.state !== 'open') || d.kind === 'gate' || d.kind === 'window');
function walk(floor, doors, from) {
  const out = new Set([from]); const q = [from];
  while (q.length) {
    const [x, y] = xy(q.pop());
    for (const [dx, dy] of N4) {
      const k = cellKey(x + dx, y + dy);
      if (out.has(k) || !floor[k] || blocks(doors[k])) continue;
      out.add(k); q.push(k);
    }
  }
  return out;
}

assert.deepEqual(PATH_LEVELS.map((l) => l.id), ['none', 'few', 'many']);
assert.equal(pathCounts('decks', 'none'), null);
assert.ok(pathCounts('warren', 'few').vent > pathCounts('decks', 'few').vent, 'warrens are riddled with crawlways');
assert.ok(pathCounts('hulk', 'few').rockfall > 0 && pathCounts('decks', 'few').rockfall === 0, 'rockfalls are a wreck\u2019s');

const STYLES = ['decks', 'warren', 'hulk', 'caverns'];
let total = 0;
const seen = { secret: 0, vent: 0, viewport: 0, rockfall: 0, drop: 0 };
for (const style of STYLES) for (const [cols, rows] of [[30, 20], [60, 40]]) for (let s = 1; s <= 8; s++) {
  const seed = `P${s}`;
  const d = generateDeck({ cols, rows, style, seed, loops: 'some' });
  const start = (() => { const k = Object.keys(d.floor).find((c) => !d.doors[c]); const [x, y] = xy(k); return { x, y }; })();
  const map = { cols, rows, floor: d.floor, doors: d.doors, start };

  // None leaves the deck exactly as it was.
  const none = placePaths(map, { style, level: 'none', seed });
  assert.deepEqual(none.floor, d.floor);
  assert.deepEqual(none.doors, d.doors);
  assert.deepEqual(none.placed, []);

  for (const level of ['few', 'many']) {
    const taken = [cellKey(start.x, start.y)];
    const p = placePaths(map, { style, level, seed, taken });
    total++;
    // Reproducible.
    assert.deepEqual(placePaths(map, { style, level, seed, taken }), p, `${style} ${seed} ${level} reproducible`);
    // The old deck is all still there: nothing taken away, doors changed only
    // to the unusual kinds.
    for (const k of Object.keys(d.floor)) assert.ok(p.floor[k], `${style} ${seed}: floor kept at ${k}`);
    for (const [k, door] of Object.entries(d.doors)) {
      const now = p.doors[k];
      assert.ok(now, `${style} ${seed}: door kept at ${k}`);
      if (now.kind !== door.kind || now.state !== door.state) assert.ok(['secret', 'passage'].includes(now.kind), `${k} became ${now.kind}`);
    }
    // THE RULE: everything the party could walk to before, they still can.
    const was = walk(d.floor, d.doors, cellKey(start.x, start.y));
    const now = walk(p.floor, p.doors, cellKey(start.x, start.y));
    for (const k of was) if (!p.doors[k]) assert.ok(now.has(k), `${style} ${seed} ${level}: ${k} cut off`);
    // Nothing on the start.
    for (const x of p.placed) assert.ok(!x.at.includes(taken[0]), `${x.kind} on the start`);

    const g0 = deckGraph(map);
    const before = deckStructure(map);
    for (const x of p.placed) {
      seen[x.kind]++;
      if (x.kind === 'secret') {
        const [k] = x.at;
        assert.ok(['bulkhead', 'hatch', 'airlock'].includes(d.doors[k].kind), 'a secret door was an ordinary door');
        assert.deepEqual(p.doors[k], { kind: 'secret', state: 'closed', found: false });
      }
      if (x.kind === 'rockfall') for (const k of x.at) assert.deepEqual(p.doors[k], { kind: 'passage', state: 'closed' });
      if (x.kind === 'viewport') {
        // One pane, and up to two squares of bay cut into the wall beside it.
        assert.equal(x.at.length, 1);
        assert.ok(x.nook.length <= 2);
        const [k] = x.at;
        assert.ok(!d.floor[k], 'a viewport is cut through wall');
        assert.deepEqual(p.doors[k], { kind: 'window', state: 'open' });
        for (const b of x.nook) assert.ok(!d.floor[b] && p.floor[b] && !p.doors[b], 'a bay is new floor');
      }
      if (x.kind === 'vent') {
        const [a, b] = x.at;
        assert.equal(p.markers[a].pair, p.markers[b].pair);
        assert.notEqual(g0.placeOf.get(a), g0.placeOf.get(b), 'a crawlway joins two places');
        for (const k of x.at) { assert.ok(p.floor[k] && !p.doors[k]); assert.equal(p.markers[k].type, 'vent'); }
      }
      if (x.kind === 'drop') {
        const [k] = x.at;
        assert.deepEqual(p.markers[k], { type: 'drop', end: 'top', to: null, label: 'Drop shaft' });
        assert.ok(p.floor[k] && !p.doors[k]);
      }
    }
    // One crawlway end to a room, among the ones laid here.
    const ventPlaces = p.placed.filter((x) => x.kind === 'vent').flatMap((x) => x.at).map((k) => g0.placeOf.get(k));
    assert.equal(new Set(ventPlaces).size, ventPlaces.length, `${style} ${seed}: two crawlway ends in one room`);
    // Every pair id once, every marker on its own square.
    const pairs = Object.values(p.markers).filter((v) => v.type === 'vent').map((v) => v.pair);
    for (const id of new Set(pairs)) assert.equal(pairs.filter((x) => x === id).length, 2, `vent pair ${id}`);
    // A secret door hides a loop the deck did not hide before.
    const after = deckStructure({ ...map, floor: p.floor, doors: p.doors, markers: p.markers });
    if (p.placed.some((x) => x.kind === 'secret')) assert.ok(after.hiddenLoops > before.hiddenLoops, `${style} ${seed}: secret hides a loop`);
    assert.equal(after.cutOff, before.cutOff);
    // The map reads it back as laid: drops are not turned into something else.
    const rm = readMap({ ...map, floor: p.floor, doors: p.doors, markers: p.markers });
    for (const [k, v] of Object.entries(p.markers)) assert.equal(rm.markers[k].type, v.type);
    // Viewports are views, not ways.
    const g1 = deckGraph(rm);
    assert.equal(g1.views.length >= p.placed.filter((x) => x.kind === 'viewport').length, true);
  }
}
for (const k of Object.keys(seen)) assert.ok(seen[k] > 0, `some ${k} placed over ${total} decks`);

// Many is never fewer than few.
{
  let few = 0, many = 0;
  for (let s = 1; s <= 10; s++) {
    const d = generateDeck({ cols: 40, rows: 28, style: 'decks', seed: `M${s}`, loops: 'some' });
    const map = { cols: 40, rows: 28, floor: d.floor, doors: d.doors };
    few += placePaths(map, { style: 'decks', level: 'few', seed: `M${s}` }).placed.length;
    many += placePaths(map, { style: 'decks', level: 'many', seed: `M${s}` }).placed.length;
  }
  assert.ok(many > few, `many ${many} > few ${few}`);
}

// A taken square is left alone (a quest marker, the gate's lever).
{
  const d = generateDeck({ cols: 30, rows: 20, style: 'warren', seed: 'T1', loops: 'some' });
  const map = { cols: 30, rows: 20, floor: d.floor, doors: d.doors };
  const free = placePaths(map, { style: 'warren', level: 'many', seed: 'T1' });
  const used = free.placed.flatMap((x) => x.at);
  const held = placePaths(map, { style: 'warren', level: 'many', seed: 'T1', taken: used });
  for (const x of held.placed) for (const k of x.at) assert.ok(!used.includes(k), `${x.kind} on a taken square`);
  // Existing markers count as taken.
  const marked = placePaths({ ...map, markers: { [used[0]]: { type: 'objective', label: 'X' } } }, { style: 'warren', level: 'many', seed: 'T1' });
  assert.equal(marked.markers[used[0]].type, 'objective');
}

// A hand-drawn chain of rooms bent into a U: no loop to hide, so no secret
// door and no rockfall; but its two ends are four squares apart on the deck
// and six places apart on foot, which is what a crawlway is for.
{
  const floor = {}, doors = {};
  const room = (x0, y0, x1, y1) => { for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) floor[cellKey(x, y)] = true; };
  room(1, 1, 4, 4); room(10, 1, 13, 4); room(10, 9, 13, 12); room(1, 9, 4, 12);
  for (let x = 5; x <= 9; x++) { floor[cellKey(x, 2)] = true; floor[cellKey(x, 10)] = true; }
  for (let y = 5; y <= 8; y++) floor[cellKey(11, y)] = true;
  for (const k of ['5,2', '9,2', '11,5', '11,8', '9,10', '5,10']) doors[k] = { kind: 'bulkhead', state: 'closed' };
  const p = placePaths({ cols: 16, rows: 14, floor, doors, start: { x: 2, y: 2 } }, { style: 'hulk', level: 'many', seed: 'C' });
  assert.ok(!p.placed.some((x) => x.kind === 'secret' || x.kind === 'rockfall'), 'nothing hidden on a chain');
  const vent = p.placed.find((x) => x.kind === 'vent');
  assert.ok(vent, 'a crawlway between the ends of the U');
  const ends = vent.at.map((k) => xy(k)[0] <= 4);
  assert.deepEqual(ends, [true, true], 'both ends in the two end rooms');
}

// The readout.
assert.equal(describePaths([]), '');
assert.equal(describePaths([{ kind: 'secret' }]), '1 secret door');
assert.equal(describePaths([{ kind: 'vent' }, { kind: 'vent' }, { kind: 'drop' }]), '2 crawlways and a drop shaft');
assert.equal(describePaths([{ kind: 'secret' }, { kind: 'viewport' }, { kind: 'rockfall' }]), '1 secret door, 1 viewport and 1 rockfall');

/* ------------------------------ drop shafts ------------------------------ */
{
  const floor = {};
  for (let x = 0; x < 8; x++) for (let y = 0; y < 4; y++) floor[cellKey(x, y)] = true;
  const upper = readMap({ cols: 8, rows: 4, floor, markers: { '6,1': { type: 'drop', to: 'lower' }, '1,1': { type: 'stairs', to: 'lower' } } });
  assert.equal(upper.markers['6,1'].end, 'top', 'a drop is its top unless told');
  assert.equal(upper.markers['6,1'].to, 'lower');
  assert.equal(dropOut(upper, { x: 6, y: 1 }), 'lower');
  assert.equal(dropOut(upper, { x: 1, y: 1 }), null, 'stairs are not a drop');
  const g = deckGraph(upper);
  assert.deepEqual(g.exits.map((e) => !!e.oneWay).sort(), [false, true]);

  const lower = readMap({
    cols: 8, rows: 4, floor, start: { x: 0, y: 0 },
    markers: { '5,2': { type: 'drop', end: 'foot', from: 'upper', to: 'nonsense' }, '2,2': { type: 'stairs', to: 'upper' } }
  });
  assert.equal(lower.markers['5,2'].from, 'upper');
  assert.equal(lower.markers['5,2'].to, undefined, 'a foot leads nowhere');
  assert.equal(dropOut(lower, { x: 5, y: 2 }), null, 'nobody climbs back up');
  assert.equal(deckGraph(lower).exits.length, 1, 'a foot is not a way off the deck');
  // Down the shaft: at its foot. Down the stairs: at the stairs back.
  assert.deepEqual(arrivalOn(lower, 'upper', { via: 'drop' }), { x: 5, y: 2 });
  assert.deepEqual(arrivalOn(lower, 'upper'), { x: 2, y: 2 });
  assert.deepEqual(arriveFrom(lower, 'upper', { via: 'drop' }).viewpoint, { x: 5, y: 2 });
  // A foot for no deck in particular takes anyone; with none, the start.
  const anyFoot = readMap({ ...lower, markers: { '4,3': { type: 'drop', end: 'foot' } } });
  assert.deepEqual(arrivalOn(anyFoot, 'upper', { via: 'drop' }), { x: 4, y: 3 });
  const noFoot = readMap({ ...lower, markers: { '2,2': { type: 'stairs', to: 'upper' } } });
  assert.deepEqual(arrivalOn(noFoot, 'upper', { via: 'drop' }), { x: 0, y: 0 }, 'no foot: the starting room, not the stairs');
}

console.log('deckpaths.check: ok');
