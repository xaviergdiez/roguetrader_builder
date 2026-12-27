// Self-check for numbered entry points. Run: node src/arrivals.check.mjs
import assert from 'node:assert/strict';
import { readMap, cellKey } from './battlemap.js';
import { arrivalPoints, pointForRoll, rollArrival, layArrivals, ARRIVALS_MAX } from './arrivals.js';
import { generateDeck } from './mapgen.js';

const floor = {};
for (let x = 0; x < 20; x++) for (let y = 0; y < 3; y++) floor[cellKey(x, y)] = true;
const base = readMap({
  cols: 20, rows: 3, floor,
  doors: { '10,1': { kind: 'bulkhead', state: 'closed' } },
  markers: { '1,1': { type: 'arrival', n: 1 }, '18,1': { type: 'arrival', n: 3 }, '9,1': { type: 'arrival', n: 9 } }
});
// Numbers kept 1 to 6; nonsense made 1.
assert.deepEqual(arrivalPoints(base).map((p) => p.n), [1, 1, 3]);
// The roll picks its number, or the nearest lower, wrapping to the highest.
const two = readMap({ ...base, markers: { '1,1': { type: 'arrival', n: 2 }, '18,1': { type: 'arrival', n: 5 } } });
assert.equal(pointForRoll(two, 5).k, '18,1');
assert.equal(pointForRoll(two, 6).k, '18,1', 'a 6 with no point 6 is the 5');
assert.equal(pointForRoll(two, 3).k, '1,1', 'a 3 is the 2');
assert.equal(pointForRoll(two, 1).k, '18,1', 'a 1 with no point 1 wraps to the highest');
assert.equal(pointForRoll(readMap({ cols: 5, rows: 5 }), 3), null);
// Hostiles come in as hidden contacts on free squares by the point.
const r = rollArrival(two, 5, { name: 'Genestealer', count: 3 });
assert.equal(r.point.n, 5);
assert.equal(r.placed.length, 3);
for (const k of r.placed) {
  assert.deepEqual(r.patch.contacts[k], { name: 'Genestealer', state: 'hidden' });
  assert.ok(!two.doors[k]);
}
assert.ok(r.placed.includes('18,1'), 'the first on the point itself');
// Rolled again, they come in beside the ones already there.
const r2 = rollArrival(readMap({ ...two, ...r.patch }), 5, { count: 2 });
assert.ok(r2.placed.every((k) => !r.placed.includes(k)));
assert.equal(rollArrival(readMap({ cols: 5, rows: 5 }), 2), null);

// Laid on a generated deck: up to six, numbered 1 to n, on free squares,
// none on the start, reproducible.
for (const style of ['decks', 'warren', 'hulk']) {
  const d = generateDeck({ cols: 40, rows: 28, style, seed: 'AR1', loops: 'some' });
  const map = readMap({ cols: 40, rows: 28, floor: d.floor, doors: d.doors, start: { x: 0, y: 0 } });
  const a = layArrivals(map, { seed: 'AR1' });
  assert.ok(a.placed.length >= 2 && a.placed.length <= ARRIVALS_MAX, `${style}: ${a.placed.length} points`);
  const pts = arrivalPoints({ ...map, markers: a.markers });
  assert.deepEqual(pts.map((p) => p.n).sort((x, y) => x - y), pts.map((_, i) => i + 1));
  for (const p of pts) assert.ok(map.floor[p.k] && !map.doors[p.k]);
  assert.deepEqual(layArrivals(map, { seed: 'AR1' }).placed, a.placed);
  // Laid again, it fills up to six and numbers on.
  const again = layArrivals({ ...map, markers: a.markers }, { seed: 'AR2' });
  const all = arrivalPoints({ ...map, markers: again.markers });
  assert.ok(all.length <= ARRIVALS_MAX);
  assert.equal(new Set(all.map((p) => p.n)).size, all.length, 'no number twice');
}

console.log('arrivals.check: ok');
