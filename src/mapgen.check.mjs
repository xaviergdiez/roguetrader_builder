// Self-check for the deck generator. Run: node src/mapgen.check.mjs
import assert from 'node:assert/strict';
import { DOOR_KINDS } from './battlemap.js';
import {
  generateDeck, DECK_STYLES, styleById, makeRng, hashSeed, newSeed,
  loopTarget, LOOP_LEVELS, routeLink, xanderDeck
} from './mapgen.js';
import { deckStructure } from './deckgraph.js';
import { cellKey, parseKey, readMap, regionAt, MIN_GRID, MAX_GRID } from './battlemap.js';

const SEEDS = ['ALPHA', 'BRAVO', '12345', 'x', 'KORONUS'];

/* ------------------------------- the seed ------------------------------- */

{
  // Reproducibility is the whole contract. A deck is saved, published to the
  // projector and edited afterwards; one that cannot be made again from what
  // is written on it cannot be recovered when an edit goes wrong.
  const a = makeRng('ALPHA'), b = makeRng('ALPHA'), c = makeRng('BRAVO');
  const draw = (f) => Array.from({ length: 12 }, () => f());
  assert.deepEqual(draw(a), draw(b), 'the same seed draws the same numbers');
  assert.notDeepEqual(draw(makeRng('ALPHA')), draw(c), 'a different seed does not');

  // In [0,1) and never NaN, however it is seeded — these come off a text box.
  for (const s of ['', null, undefined, 0, -1, 'ß', 'a'.repeat(500)]) {
    const r = makeRng(s);
    for (let i = 0; i < 200; i++) {
      const v = r();
      assert.ok(Number.isFinite(v) && v >= 0 && v < 1, `seed ${JSON.stringify(s)} drew ${v}`);
    }
  }
  assert.equal(hashSeed('ALPHA'), hashSeed('ALPHA'));
  assert.notEqual(hashSeed('ALPHA'), hashSeed('ALPHB'));
  assert.ok(Number.isInteger(hashSeed(null)));
  assert.match(newSeed(), /^[A-Z0-9]+$/, 'a fresh seed is typeable');
}

/* --------------------------- the deck is a deck --------------------------- */

// Every check below runs on decks with loops too: a corridor added for a
// loop must keep every promise the chain keeps.
const decks = [];
for (const style of DECK_STYLES) {
  for (const seed of SEEDS) {
    for (const loops of ['none', 'some', 'many']) {
      decks.push(generateDeck({ cols: 40, rows: 28, style: style.id, seed, loops }));
    }
  }
}

{
  for (const d of decks) {
    const keys = Object.keys(d.floor);
    assert.ok(keys.length > 0, `${d.style}/${d.seed} built nothing`);
    for (const k of keys) {
      const p = parseKey(k);
      assert.ok(p, 'every key parses');
      assert.ok(p.x >= 0 && p.y >= 0 && p.x < d.cols && p.y < d.rows,
        `${d.style}/${d.seed} put a cell at ${k}, off a ${d.cols}x${d.rows} grid`);
    }
    // A deck that is almost the whole rectangle has no walls to speak of and
    // nothing to partition; one that is almost nothing is not a deck.
    const fill = keys.length / (d.cols * d.rows);
    assert.ok(fill > 0.15 && fill < 0.92, `${d.style}/${d.seed} fills ${fill.toFixed(2)}`);
  }
}

/* ------------------------- same seed, same deck ------------------------- */

{
  for (const style of DECK_STYLES) {
    const a = generateDeck({ cols: 40, rows: 28, style: style.id, seed: 'REPEAT' });
    const b = generateDeck({ cols: 40, rows: 28, style: style.id, seed: 'REPEAT' });
    assert.deepEqual(a.floor, b.floor, `${style.id} is not reproducible`);
    assert.deepEqual(a.doors, b.doors, `${style.id} doors are not reproducible`);

    const other = generateDeck({ cols: 40, rows: 28, style: style.id, seed: 'DIFFERENT' });
    assert.notDeepEqual(a.floor, other.floor, `${style.id} ignores its seed`);
  }

  // No seed at all still produces a deck, and says which one it used, so a
  // deck generated on a whim can still be written down afterwards.
  const spon = generateDeck({ cols: 30, rows: 20 });
  assert.ok(spon.seed, 'a generated deck always reports its seed');
  const again = generateDeck({ cols: 30, rows: 20, seed: spon.seed });
  assert.deepEqual(again.floor, spon.floor, 'and that seed reproduces it');
}

/* ------------------------------ connectivity -----------------------------

   A sealed room is the failure that ruins a session rather than merely
   looking wrong: the party cannot reach it and the GM finds out mid-fight. */

const flood = (floor, start) => {
  const seen = new Set([cellKey(start.x, start.y)]);
  const queue = [start];
  while (queue.length) {
    const c = queue.shift();
    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
      const k = cellKey(c.x + dx, c.y + dy);
      if (seen.has(k) || !floor[k]) continue;
      seen.add(k);
      queue.push({ x: c.x + dx, y: c.y + dy });
    }
  }
  return seen;
};

{
  for (const d of decks) {
    const keys = Object.keys(d.floor);
    const first = parseKey(keys[0]);
    const reached = flood(d.floor, first);
    assert.equal(reached.size, keys.length,
      `${d.style}/${d.seed}: ${keys.length - reached.size} squares are cut off`);

    // And every room specifically, since that is what the party is coming for.
    for (const r of d.rooms) {
      const mid = { x: Math.floor((r.x0 + r.x1) / 2), y: Math.floor((r.y0 + r.y1) / 2) };
      assert.ok(reached.has(cellKey(mid.x, mid.y)),
        `${d.style}/${d.seed}: a room at ${mid.x},${mid.y} cannot be reached`);
    }
  }
}

/* ---------------------- THE REASON THIS IS BSP ----------------------

   The fog is not a radius, it is rooms: regionAt() flood-fills and stops only
   at doors. So the generator has to produce compartments, and this is the
   assertion that says it did. A cave generator passes every test above and
   fails this one — its first fog click reveals the entire deck. */

{
  for (const d of decks) {
    if (d.rooms.length < 2) continue;
    const map = readMap({ cols: d.cols, rows: d.rows, floor: d.floor, doors: d.doors });
    const total = Object.keys(map.floor).length;

    let worst = 0;
    for (const r of d.rooms) {
      const mid = { x: Math.floor((r.x0 + r.x1) / 2), y: Math.floor((r.y0 + r.y1) / 2) };
      if (!map.floor[cellKey(mid.x, mid.y)]) continue;
      const region = regionAt(map, mid);
      assert.ok(region.length > 0, 'a room cell is in some region');
      worst = Math.max(worst, region.length / total);
    }
    /* Half the deck, not three quarters. The first threshold here was 0.75
       and it passed a style whose rooms had merged into blobs — a warren
       revealing 36% a click looked fine against a limit that loose. The
       number has to bite to be defending anything. */
    assert.ok(worst < 0.5,
      `${d.style}/${d.seed}: one click reveals ${(worst * 100) | 0}% of the deck`);
  }
}

/* -------------------------------- the doors ------------------------------- */

{
  for (const d of decks) {
    if (d.rooms.length < 2) continue;
    const count = Object.keys(d.doors).length;
    assert.ok(count > 0, `${d.style}/${d.seed} generated no doors at all`);

    for (const [k, door] of Object.entries(d.doors)) {
      const p = parseKey(k);
      assert.ok(p && p.x >= 0 && p.y >= 0 && p.x < d.cols && p.y < d.rows, 'door on the grid');
      // A door off the deck is a door onto nothing. readMap keeps doors and
      // floor apart, so nothing else would notice.
      assert.ok(d.floor[k], `${d.style}/${d.seed}: a door at ${k} is not on the floor`);
      assert.ok(DOOR_KINDS.some((dk) => dk.id === door.kind), 'a known door kind');
      // A cave's neck has nothing to shut (shut, it is a rockfall), so it starts open.
      assert.equal(door.state, door.kind === 'passage' ? 'open' : 'closed', 'a deck nobody has walked starts shut');
      assert.ok(styleById(d.style).doorKinds.includes(door.kind),
        `${d.style} used a door kind it does not have`);
    }
  }

  // The style actually changes the deck rather than only its name.
  const warren = generateDeck({ cols: 48, rows: 32, style: 'warren', seed: 'CMP' });
  const hulk = generateDeck({ cols: 48, rows: 32, style: 'hulk', seed: 'CMP' });
  assert.ok(warren.rooms.length > hulk.rooms.length,
    'a warren is more rooms than a hulk');
}

/* ------------------------------- rubbish in ------------------------------- */

{
  // cols/rows arrive from number inputs and the style from a select, so every
  // one of these is a question of when rather than whether.
  const junk = [
    { cols: NaN, rows: NaN }, { cols: 0, rows: 0 }, { cols: -5, rows: -5 },
    { cols: 1e9, rows: 1e9 }, { cols: '40', rows: '28' },
    { style: 'no-such-style' }, { style: null }, {}, undefined
  ];
  for (const args of junk) {
    const d = generateDeck(args);
    assert.ok(d.cols >= MIN_GRID && d.cols <= MAX_GRID, `cols ${d.cols} from ${JSON.stringify(args)}`);
    assert.ok(d.rows >= MIN_GRID && d.rows <= MAX_GRID, `rows ${d.rows}`);
    assert.ok(Object.keys(d.floor).length > 0, `nothing built from ${JSON.stringify(args)}`);
    // Whatever went in, what comes out has to survive the map reader, or the
    // generator produces decks the app then silently drops.
    const m = readMap({ cols: d.cols, rows: d.rows, floor: d.floor, doors: d.doors });
    assert.equal(Object.keys(m.floor).length, Object.keys(d.floor).length,
      'readMap kept every square');
    assert.equal(Object.keys(m.doors).length, Object.keys(d.doors).length,
      'readMap kept every door');
  }
}

/* --------------------------- the smallest grids --------------------------- */

{
  // MIN_GRID is 5 and minLeaf is 7, so the partition cannot cut at all. It
  // still has to produce a usable room rather than divide by zero.
  for (const style of DECK_STYLES) {
    const d = generateDeck({ cols: MIN_GRID, rows: MIN_GRID, style: style.id, seed: 'TINY' });
    assert.ok(Object.keys(d.floor).length > 0, `${style.id} built nothing on a 5x5`);
    for (const k of Object.keys(d.floor)) {
      const p = parseKey(k);
      assert.ok(p.x < MIN_GRID && p.y < MIN_GRID, 'and kept it on the grid');
    }
  }
}

/* ---------------------------- loops on purpose ---------------------------- */

{
  // No loops is the deck the seed always made: the loops draw on a stream of
  // their own, so a saved seed still makes its deck.
  for (const style of DECK_STYLES) {
    for (const seed of SEEDS) {
      const plain = generateDeck({ cols: 40, rows: 28, style: style.id, seed });
      const none = generateDeck({ cols: 40, rows: 28, style: style.id, seed, loops: 'none' });
      assert.deepEqual(none.floor, plain.floor);
      assert.deepEqual(none.doors, plain.doors);
      assert.equal(plain.loops, 0);
      // With loops, the same deck with corridors added: nothing moved, no door changed.
      for (const loops of ['some', 'many']) {
        const looped = generateDeck({ cols: 40, rows: 28, style: style.id, seed, loops });
        for (const k of Object.keys(plain.floor)) assert.ok(looped.floor[k], `${style.id}/${seed}/${loops}: ${k} was lost`);
        for (const [k, d] of Object.entries(plain.doors)) assert.deepEqual(looped.doors[k], d, `${style.id}/${seed}/${loops}: door ${k} changed`);
        assert.deepEqual(looped, generateDeck({ cols: 40, rows: 28, style: style.id, seed, loops }), 'and reproducibly');
      }
    }
  }

  // The levels, and how many each asks for.
  assert.deepEqual(LOOP_LEVELS.map((l) => l.id), ['none', 'some', 'many']);
  assert.equal(loopTarget('decks', 'none', 9), 0);
  assert.equal(loopTarget('decks', 'some', 9), 2);
  assert.equal(loopTarget('decks', 'many', 9), 4);
  assert.ok(loopTarget('decks', 'some', 27) > loopTarget('decks', 'some', 9), 'a bigger deck asks for more');
  assert.equal(loopTarget('caverns', 'some', 9), 0, 'caves loop by nature');
  assert.equal(loopTarget('decks', 3), 3);

  // What it is for: a deck with a way round. On the ordinary decks, every
  // seed tried gets at least one real loop, and Many never fewer than Some.
  for (const style of ['decks', 'warren']) {
    for (let i = 0; i < 30; i++) {
      const seed = `L${i}`;
      const some = deckStructure(generateDeck({ cols: 30, rows: 20, style, seed, loops: 'some' }));
      const many = deckStructure(generateDeck({ cols: 30, rows: 20, style, seed, loops: 'many' }));
      assert.ok(some.loops >= 1, `${style}/${seed}: no loop with Some`);
      assert.ok(many.loops >= some.loops, `${style}/${seed}: Many has fewer loops than Some`);
      assert.equal(some.cutOff, 0);
    }
  }
  // And the dead end kept for the vault: a deck of five rooms or more keeps one.
  for (let i = 0; i < 30; i++) {
    const before = deckStructure(generateDeck({ cols: 40, rows: 28, style: 'decks', seed: `D${i}` }));
    const after = deckStructure(generateDeck({ cols: 40, rows: 28, style: 'decks', seed: `D${i}`, loops: 'some' }));
    if (before.deadEnds >= 1 && before.places >= 9) assert.ok(after.deadEnds >= 1, `D${i}: the last dead end was joined up`);
  }
}

{
  // The corridor itself: straight on at both mouths, touching nothing else.
  const floor = {};
  const box = (x0, y0, x1, y1) => { const set = new Set(); for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) { floor[cellKey(x, y)] = true; set.add(cellKey(x, y)); } return set; };
  const a = box(2, 2, 5, 5), b = box(10, 3, 13, 6);
  const path = routeLink(floor, a, b, { cols: 20, rows: 12 });
  assert.ok(path, 'two rooms with four squares between are joined');
  assert.equal(path.length, 4, 'by the shortest straight run');
  assert.ok(path.every((c) => c.y === path[0].y), 'straight');
  assert.ok(path[0].x === 6 && path[3].x === 9, 'from wall to wall');
  for (const c of path) assert.ok(!floor[cellKey(c.x, c.y)], 'over the void');
  // A room in the way is gone round, not through or along.
  const c = box(7, 1, 8, 8);
  const round = routeLink(floor, a, b, { cols: 20, rows: 14 });
  if (round) {
    for (const q of round) {
      assert.ok(!c.has(cellKey(q.x, q.y)), 'not through the room between');
      const touch = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => c.has(cellKey(q.x + dx, q.y + dy)));
      assert.ok(!touch, 'and not along its wall');
    }
  }
  // Nowhere to go: null, not a corridor through a wall.
  assert.equal(routeLink({ ...floor, ...Object.fromEntries([...box(6, 0, 9, 11)].map((k) => [k, true])) }, a, b, { cols: 20, rows: 12 }), null);
}

/* ---------------------------- xander this deck ---------------------------- */

{
  for (const seed of SEEDS) {
    const deck = generateDeck({ cols: 40, rows: 28, style: 'decks', seed });
    const map = readMap({ cols: deck.cols, rows: deck.rows, floor: deck.floor, doors: deck.doors, ground: { [Object.keys(deck.floor)[0]]: 'space_hulk' } });
    const x = xanderDeck(map, { seed: 'X', links: 2, secret: true });
    assert.ok(x.added.length >= 1, `${seed}: nothing could be joined`);
    assert.ok(x.after.loops >= x.before.loops + 1, `${seed}: no new loop`);
    // Nothing that was there moves.
    for (const k of Object.keys(map.floor)) assert.ok(x.floor[k]);
    for (const [k, d] of Object.entries(map.doors)) assert.deepEqual(x.doors[k], d);
    // One way, at most, behind a secret door, and only one door of it.
    const secrets = Object.entries(x.doors).filter(([, d]) => d.kind === 'secret');
    assert.equal(secrets.length, 1, `${seed}: one secret door`);
    assert.equal(secrets[0][1].found, false);
    assert.ok(x.after.hiddenLoops >= 1, `${seed}: the hidden loop is counted as hidden`);
    // The new doors are the deck's own kind.
    const added = x.added.flatMap((a) => a.at).map((k) => x.doors[k]).filter((d) => d.kind !== 'secret');
    for (const d of added) assert.ok(['bulkhead', 'hatch'].includes(d.kind));
    // Same seed, same changes.
    assert.deepEqual(xanderDeck(map, { seed: 'X', links: 2, secret: true }).floor, x.floor);
    // Still a deck of compartments: one click never lifts half of it.
    const after = readMap({ ...map, floor: x.floor, doors: x.doors });
    for (const r of deck.rooms) {
      const mid = { x: Math.floor((r.x0 + r.x1) / 2), y: Math.floor((r.y0 + r.y1) / 2) };
      assert.ok(regionAt(after, mid).length / Object.keys(after.floor).length < 0.5);
    }
  }
}

console.log('mapgen.js: all checks passed');
