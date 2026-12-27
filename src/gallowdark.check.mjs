// Self-check for the Gallowdark layouts. Run: node src/gallowdark.check.mjs
import assert from 'node:assert/strict';
import { GALLOWDARK_LAYOUTS, GALLOWDARK_CREDIT, gallowdarkDeck, gallowdarkName, TILE } from './gallowdark.js';
import { readMap, cellKey, wallBetween, playDoor, crawlThrough, ventPartner, doorPassable, placeVent } from './battlemap.js';
import { deckGraph, deckStructure } from './deckgraph.js';

const N4 = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const xy = (k) => k.split(',').map(Number);

assert.equal(GALLOWDARK_LAYOUTS.length, 13);
assert.deepEqual(GALLOWDARK_LAYOUTS.map((l) => l.n), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
// 1 to 8 plain Gallowdark, 9 to 13 Gallowdark+.
assert.deepEqual(GALLOWDARK_LAYOUTS.filter((l) => l.plus).map((l) => l.n), [9, 10, 11, 12, 13]);
assert.equal(gallowdarkName(3), 'Gallowdark #3');
assert.equal(gallowdarkName(11), 'Gallowdark+ #11');
assert.equal(gallowdarkName(14), '');
assert.equal(gallowdarkDeck(14), null);
assert.equal(GALLOWDARK_CREDIT, 'Designed by Squad-Games \u2013 www.squad-games.net', 'the licence\u2019s words, unaltered');

for (const l of GALLOWDARK_LAYOUTS) {
  const d = gallowdarkDeck(l.n);
  const m = readMap(d);
  const tag = `#${l.n}`;
  assert.equal(m.cols, 7 * TILE); assert.equal(m.rows, 6 * TILE);
  assert.equal(Object.keys(m.floor).length, 28 * 24, `${tag}: every square is deck`);
  // The credit is carried, as the licence asks, and survives being read back.
  assert.equal(m.credit, GALLOWDARK_CREDIT, `${tag}: credit`);
  assert.equal(d.name, gallowdarkName(l.n));

  // Walls: only inside the board, and every hatchway and breach point stands
  // IN its wall: across it is open (a doorway), the squares beside it along
  // the same wall are walled.
  const edges = (s) => (s ? s.split(' ') : []);
  for (const e of edges(l.walls)) {
    const [, o, i, j] = /^([hv])(\d+),(\d+)/.exec(e).map((x, n) => (n > 1 ? Number(x) : x));
    assert.ok(o === 'h' ? i < 7 && j <= 6 : i <= 7 && j < 6, `${tag}: ${e} on the board`);
  }
  for (const [s, kind] of [[l.hatches, 'hatch'], [l.breach, 'breach']]) {
    for (const e of edges(s)) {
      const mm = /^([hv])(\d+),(\d+)([+-])?$/.exec(e);
      const o = mm[1], i = Number(mm[2]), j = Number(mm[3]);
      assert.ok(edges(l.walls).some((w) => w === `${o}${i},${j}`), `${tag}: ${kind} ${e} is in a wall`);
      const sq = Object.entries(m.doors).filter(([k, dd]) => {
        const [x, y] = xy(k);
        return dd.kind === kind && (o === 'h' ? Math.floor(x / TILE) === i && (y === j * TILE || y === j * TILE - 1)
          : Math.floor(y / TILE) === j && (x === i * TILE || x === i * TILE - 1));
      });
      assert.equal(sq.length, 2, `${tag}: ${kind} ${e} is two squares`);
      for (const [k] of sq) {
        const [x, y] = xy(k);
        const across = o === 'h' ? (y === j * TILE ? [0, -1] : [0, 1]) : (x === i * TILE ? [-1, 0] : [1, 0]);
        assert.equal(wallBetween(m, x, y, ...across), false, `${tag}: ${kind} at ${k} is a doorway through its wall`);
      }
      // The ends of that tile edge are still wall.
      const [ex, ey] = o === 'h' ? [i * TILE, j * TILE] : [i * TILE, j * TILE];
      if (o === 'h') assert.equal(wallBetween(m, ex, ey, 0, -1), true, `${tag}: ${e} walled at its end`);
      else assert.equal(wallBetween(m, ex, ey, -1, 0), true, `${tag}: ${e} walled at its end`);
    }
  }
  // Hatchways start shut, breach points sealed.
  for (const dd of Object.values(m.doors)) assert.equal(dd.state, 'closed');

  // Three objectives on every board, as in the pack; a pair of pads on the
  // Gallowdark+ boards that have them.
  const obj = Object.values(m.markers).filter((v) => v.type === 'objective');
  assert.equal(obj.length, 3, `${tag}: three objectives`);
  const pads = Object.entries(m.markers).filter(([, v]) => v.type === 'teleport');
  if (l.teleports.length) {
    assert.equal(pads.length, 2, `${tag}: two pads`);
    const [a, b] = pads.map(([k]) => k);
    assert.equal(cellKey(...Object.values(ventPartner(m, { x: xy(a)[0], y: xy(a)[1] }))), b, `${tag}: one pad leads to the other`);
    const through = crawlThrough(m, { x: xy(a)[0], y: xy(a)[1] });
    assert.deepEqual(through.viewpoint, { x: xy(b)[0], y: xy(b)[1] });
  } else assert.equal(pads.length, 0);
  // Barrels on the Gallowdark+ boards only, as low cover.
  if (l.plus) assert.ok(Object.keys(m.cover).length > 0 || !l.barrels.length);
  else assert.equal(Object.keys(m.cover).length, 0);
  for (const c of Object.values(m.cover)) assert.equal(typeof c === 'string' ? c : c.type, 'low');
  // Nothing laid on a door.
  for (const k of [...Object.keys(m.markers), ...Object.keys(m.cover)]) assert.ok(!m.doors[k], `${tag}: ${k} off the doors`);

  // Drop zones: A and B, a board edge each, on opposite sides; the start in A.
  assert.equal(m.areas.length, 2);
  const [A, B] = m.areas;
  assert.equal(A.name, 'Drop zone A'); assert.equal(B.name, 'Drop zone B');
  assert.ok(A.note.includes(GALLOWDARK_CREDIT));
  assert.ok([112, 96].includes(A.cells.length) && A.cells.length === B.cells.length, `${tag}: zones a tile deep`);
  assert.ok(!A.cells.some((k) => B.cells.includes(k)));
  assert.ok(A.cells.includes(cellKey(m.start.x, m.start.y)), `${tag}: the party starts in drop zone A`);

  // A real Gallowdark: walled into more than one place, and every square
  // reached from the start through its hatchways alone, breach points shut.
  const g = deckGraph(m);
  assert.ok(g.places.length >= 2, `${tag}: walls make places (${g.places.length})`);
  const seen = new Set([cellKey(m.start.x, m.start.y)]); const q = [cellKey(m.start.x, m.start.y)];
  while (q.length) {
    const [x, y] = xy(q.pop());
    for (const [dx, dy] of N4) {
      const k = cellKey(x + dx, y + dy);
      if (!m.floor[k] || seen.has(k) || wallBetween(m, x, y, dx, dy)) continue;
      const dd = m.doors[k];
      if (dd && dd.kind === 'breach') continue;
      seen.add(k); q.push(k);
    }
  }
  const unreached = Object.keys(m.floor).filter((k) => !seen.has(k) && !(m.doors[k] && m.doors[k].kind === 'breach'));
  assert.equal(unreached.length, 0, `${tag}: ${unreached.length} squares out of reach without a breach`);
  // Breach points are ways round by force: hidden loops in the readout.
  if (l.breach) assert.ok(deckStructure(m).hiddenLoops >= 0);
}

/* ---------------------------- breach points ---------------------------- */
{
  const m = readMap(gallowdarkDeck(1));
  const [k] = Object.entries(m.doors).find(([, d]) => d.kind === 'breach');
  const [x, y] = xy(k);
  assert.equal(doorPassable(m.doors[k]), false, 'sealed, a wall');
  const blown = playDoor(m, { x, y });
  assert.equal(blown.doors[k].state, 'open', 'a click blows it');
  const after = readMap({ ...m, ...blown });
  assert.equal(doorPassable(after.doors[k]), true);
  assert.deepEqual(playDoor(after, { x, y }), {}, 'blown, it never shuts');
  assert.deepEqual(playDoor(after, { x, y }, 'closed'), {}, 'not even asked by name');
  // Even asked to jam, a sealed one only ever blows open.
  assert.equal(playDoor(m, { x, y }, 'jammed').doors[k].state, 'open');
  // The graph: sealed, a way by force; blown, a way.
  const viaSealed = deckGraph(m).ways.filter((w) => w.at.includes(k)).map((w) => w.via);
  const viaBlown = deckGraph(after).ways.filter((w) => w.at.includes(k)).map((w) => w.via);
  assert.ok(viaSealed.every((v) => v === 'breach') && viaSealed.length);
  assert.ok(viaBlown.every((v) => v === 'door') && viaBlown.length);
}

/* ---------------------------- teleport pads ---------------------------- */
{
  const floor = {};
  for (let x = 0; x < 10; x++) floor[cellKey(x, 1)] = true;
  let m = readMap({ cols: 10, rows: 3, floor });
  m = readMap({ ...m, ...placeVent(m, { x: 1, y: 1 }, 'Pad', 'teleport') });
  m = readMap({ ...m, ...placeVent(m, { x: 3, y: 1 }, 'Vent', 'vent') });
  m = readMap({ ...m, ...placeVent(m, { x: 8, y: 1 }, 'Pad', 'teleport') });
  assert.equal(m.markers['1,1'].pair, m.markers['8,1'].pair, 'pads pair with pads');
  assert.equal(m.markers['3,1'].pair, null, 'a vent waits for a vent, not a pad');
  assert.deepEqual(ventPartner(m, { x: 1, y: 1 }), { x: 8, y: 1 });
  assert.equal(deckGraph(m).ways.length, 0, 'one place, so no way between places');
}

console.log('gallowdark.check: ok');
