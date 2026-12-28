// Self-check for far, hard and recognisable places. Run: node src/deckplaces.check.mjs
import assert from 'node:assert/strict';
import { readMap, cellKey } from './battlemap.js';
import { generateDeck } from './mapgen.js';
import { describeRooms } from './dressing.js';
import { propSquares, propTypeById } from './props.js';
import {
  rankPlaces, describePlace, placeObjective, placeLandmarks, describeLandmarks, roomKindsFromTriggers,
  LANDMARK_POOL, CORRIDOR_LANDMARKS, LANDMARK_FOR_ROOM
} from './deckplaces.js';

/* A hand-drawn deck, a corridor along y = 3 with rooms off it:
     A  the start, west end           B  near, off the corridor
     D  behind a secret door          C  far, at the corridor's end
     E  behind a barred gate, past the corridor's east end            */
const floor = {};
const rect = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) floor[cellKey(x, y)] = 1; };
rect(1, 1, 5, 5);            // A
rect(6, 3, 24, 3);           // corridor (and the door squares on it)
rect(8, 5, 11, 8); floor['9,4'] = 1;     // B
rect(14, 5, 17, 8); floor['15,4'] = 1;   // D
rect(20, 5, 24, 9); floor['22,4'] = 1;   // C
rect(26, 1, 29, 5); floor['25,3'] = 1;   // E
const doors = {
  '6,3': { kind: 'bulkhead', state: 'closed' },
  '9,4': { kind: 'hatch', state: 'closed' },
  '15,4': { kind: 'secret', state: 'closed' },
  '22,4': { kind: 'bulkhead', state: 'closed' },
  '25,3': { kind: 'gate', state: 'closed' }
};
const deck = readMap({ cols: 32, rows: 12, floor, doors, start: { x: 2, y: 2 }, theme: 'space_hulk' });
const inRoom = (k, x0, y0, x1, y1) => { const [x, y] = k.split(',').map(Number); return x >= x0 && x <= x1 && y >= y0 && y <= y1; };
const A = [1, 1, 5, 5], B = [8, 5, 11, 8], C = [20, 5, 24, 9], D = [14, 5, 17, 8], E = [26, 1, 29, 5];

// Ranked: the hidden two first, the start's own place left out.
{
  const r = rankPlaces(deck);
  const of = (box) => r.places.find((p) => p.cells.some((k) => inRoom(k, ...box)));
  assert.equal(of(A), undefined, 'the start is not ranked');
  assert.equal(of(D).hidden, true);
  assert.equal(of(D).reasons[0], 'only through a secret door');
  assert.equal(of(E).hidden, true);
  assert.equal(of(E).reasons[0], 'behind the barred gate');
  assert.ok(of(C).squares > of(B).squares);
  assert.ok(of(C).deadEnd && of(B).deadEnd);
  assert.ok(of(D).score > of(C).score && of(C).score > of(B).score);
  assert.match(describePlace(of(C)), /^\d+ squares in, a dead end$/);
  assert.match(describePlace(of(E)), /^off the plain walk, behind the barred gate/);
}

// The objective: hidden first, then the other hidden, then the far room,
// never the near one.
{
  let m = deck;
  const got = [];
  for (let i = 0; i < 4; i++) {
    const o = placeObjective(m, { label: `Goal ${i + 1}` });
    if (!o) { got.push(null); break; }
    got.push(o);
    m = readMap({ ...m, markers: o.markers });
  }
  const at = got.map((o) => o && o.at);
  assert.ok(inRoom(at[0], ...D) || inRoom(at[0], ...E), `first in D or E, got ${at[0]}`);
  assert.ok(inRoom(at[1], ...D) || inRoom(at[1], ...E));
  assert.notEqual(inRoom(at[0], ...D), inRoom(at[1], ...D), 'one in each');
  assert.ok(inRoom(at[2], ...C), 'then the far room');
  assert.equal(got[3], null, 'the near room is never worth it');
  assert.match(got[0].why, /only through a secret door|behind the barred gate/);
  assert.equal(m.markers[at[0]].type, 'objective');
  assert.equal(m.markers[at[0]].label, 'Goal 1');
  // Off doors and the squares beside them.
  for (const k of at.slice(0, 3)) {
    const [x, y] = k.split(',').map(Number);
    assert.ok(!doors[k] && ![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => doors[cellKey(x + dx, y + dy)]));
  }
}

// Found, the secret door is a door: D is no longer hidden. A way in is
// never the objective's room. A crawlway and a drop foot make a place hard.
{
  const found = readMap({ ...deck, doors: { ...doors, '15,4': { kind: 'secret', state: 'closed', found: true } } });
  const r = rankPlaces(found);
  const d = r.places.find((p) => p.cells.some((k) => inRoom(k, ...D)));
  assert.equal(d.hidden, false);
  const withEntry = readMap({ ...deck, doors: { ...doors, '15,4': { kind: 'bulkhead', state: 'closed' }, '25,3': { kind: 'bulkhead', state: 'closed' } },
    markers: { '23,9': { type: 'entry', way: 'breach', label: 'Boarding breach' } } });
  const o = placeObjective(withEntry);
  assert.ok(!inRoom(o.at, ...C), 'not in the room with a way in');
  const odd = readMap({ ...deck, markers: {
    '10,8': { type: 'vent', label: 'Crawlway', pair: 'd1' }, '21,9': { type: 'vent', label: 'Crawlway', pair: 'd1' },
    '11,5': { type: 'drop', end: 'foot', label: 'Drop shaft' } } });
  const r2 = rankPlaces(odd);
  const b = r2.places.find((p) => p.cells.some((k) => inRoom(k, ...B)));
  assert.ok(b.reasons.includes('a crawlway comes out here'));
  assert.ok(b.reasons.includes('the drop shaft from above lands here'));
}
assert.equal(placeObjective(readMap({ cols: 8, rows: 8 })), null);

// LANDMARKS on a generated deck with its room descriptions.
const gen = generateDeck({ cols: 40, rows: 28, style: 'decks', seed: 'LMK', loops: 'some' });
const startK = Object.keys(gen.floor).find((k) => !gen.doors[k]);
const [gx, gy] = startK.split(',').map(Number);
const described = describeRooms(gen, { seed: 'LMK' });
const genDeck = readMap({ cols: 40, rows: 28, floor: gen.floor, doors: gen.doors, start: { x: gx, y: gy }, triggers: described, theme: 'space_hulk',
  props: [{ type: 'pew', x: 0.5, y: 0.5, rot: 0, scale: 1, id: 'mine' }] });
{
  const rooms = roomKindsFromTriggers(described);
  assert.ok(Object.keys(rooms).length >= 3);
  const l = placeLandmarks(genDeck, { seed: 'LMK', rooms, repeat: false });
  assert.ok(l.placed.length >= 4, `landmarks laid: ${l.placed.length}`);
  const types = l.placed.map((x) => x.type);
  assert.equal(new Set(types).size, types.length, 'no two alike');
  assert.match(describeLandmarks(l), /^\d+ landmarks, no two alike$/);
  // The GM's own prop stays; every landmark is flagged, on free floor, clear of doors.
  assert.ok(l.props.some((p) => p.id === 'mine' && !p.landmark));
  const marks = l.props.filter((p) => p.landmark);
  assert.equal(marks.length, l.placed.length);
  for (const p of marks) {
    for (const s of propSquares(p)) {
      assert.ok(genDeck.floor[s], `${p.type} stands on floor`);
      const [x, y] = s.split(',').map(Number);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) assert.ok(!genDeck.doors[cellKey(x + dx, y + dy)], `${p.type} clear of doors`);
      assert.notEqual(s, startK);
    }
  }
  // A room that says what it was gets the landmark that says so.
  const roomOf = new Map(Object.entries(rooms));
  let matched = 0;
  for (const x of l.placed) {
    const kind = [...roomOf.entries()].find(([k]) => {
      const p = marks.find((pp) => cellKey(Math.floor(pp.x), Math.floor(pp.y)) === x.at);
      return p && described.some((t) => t.cells.includes(k) && propSquares(p).some((s) => t.cells.includes(s)));
    });
    if (kind && (LANDMARK_FOR_ROOM[kind[1]] || []).includes(x.type)) matched++;
  }
  assert.ok(matched >= 2, `rooms whose landmark matches their description: ${matched}`);
  // Kept through the map, flag and all; laid again, taken up first.
  const m2 = readMap({ ...genDeck, props: l.props });
  assert.equal(m2.props.filter((p) => p.landmark).length, marks.length);
  const again = placeLandmarks(m2, { seed: 'LMK', rooms, repeat: false });
  assert.equal(again.props.filter((p) => p.landmark).length, marks.length, 'not laid twice');
  assert.equal(again.props.filter((p) => !p.landmark).length, 1);
}

// Once on purpose: one kind twice, in two places far apart.
{
  const l = placeLandmarks(genDeck, { seed: 'LMK', repeat: true });
  assert.ok(l.repeated, 'a repeat');
  assert.equal(l.placed.filter((x) => x.type === l.repeated.type).length, 2);
  const [a, b] = l.placed.filter((x) => x.type === l.repeated.type);
  assert.notEqual(a.place, b.place);
  assert.match(describeLandmarks(l), /twice on purpose \(\d+,\d+ and \d+,\d+\)/);
  // By the deck's own chance, some seeds repeat and most do not.
  let n = 0;
  for (let i = 0; i < 30; i++) if (placeLandmarks(genDeck, { seed: `S${i}` }).repeated) n++;
  assert.ok(n >= 3 && n <= 20, `repeats over 30 seeds: ${n}`);
}

// The ground decides what fits: a jungle has no cogitators, a T'au station no shrines.
{
  const jungle = placeLandmarks({ ...genDeck, theme: 'jungle' }, { seed: 'LMK', repeat: false });
  assert.ok(jungle.placed.length >= 3);
  assert.ok(jungle.placed.every((x) => ['statue', 'skulls', 'candles', 'brazier', 'rubble', 'wreck', 'drums', 'shrine', 'container', 'grate'].includes(x.type)),
    jungle.placed.map((x) => x.type).join());
  const tau = placeLandmarks({ ...genDeck, theme: 'tau_station' }, { seed: 'LMK', repeat: false });
  assert.ok(tau.placed.every((x) => !['statue', 'altar', 'pulpit', 'skulls', 'candles', 'shrine', 'reliquary', 'brazier'].includes(x.type)));
}
// Every kind named is a real prop; a corridor's never stops anyone.
for (const id of [...LANDMARK_POOL, ...CORRIDOR_LANDMARKS, ...Object.values(LANDMARK_FOR_ROOM).flat()]) assert.ok(propTypeById(id), id);
for (const id of CORRIDOR_LANDMARKS) assert.equal(propTypeById(id).cover, null, id);
assert.match(describeLandmarks({ placed: [], repeated: null }), /No room/);

console.log('deckplaces.check: ok');
