// Self-check for linked decks from the ship plan. Run: node src/shiplinks.check.mjs
import assert from 'node:assert/strict';
import { readMap, arriveFrom, parseKey } from './battlemap.js';
import { shipPlan, partsOfNpc } from './shipplan.js';
import { allHulls } from './ship.js';
import { entriesOn } from './deckentries.js';
import { shipLinks, linkShip, describeShipLinks, LINK_PREFIX } from './shiplinks.js';

const hulls = allHulls();
const lunar = hulls.find((h) => /lunar/i.test(h.id));
const sword = hulls.find((h) => /sword/i.test(h.id));
assert.ok(lunar && sword, 'the catalogue has a Lunar and a Sword');
const planOf = (hull) => shipPlan({ hull, parts: partsOfNpc({ hullId: hull.id }) });

const connected = (keys, links) => {
  const adj = new Map(keys.map((k) => [k, []]));
  for (const l of links) { adj.get(l.a).push(l.b); adj.get(l.b).push(l.a); }
  const seen = new Set([keys[0]]);
  const q = [keys[0]];
  while (q.length) for (const v of adj.get(q.pop())) if (!seen.has(v)) { seen.add(v); q.push(v); }
  return seen.size === keys.length;
};

for (const hull of [lunar, sword]) {
  const plan = planOf(hull);
  const sl = shipLinks(plan);
  const keys = sl.rooms.map((r) => r.key);
  const room = (k) => sl.rooms.find((r) => r.key === k);
  assert.equal(sl.rooms.length, plan.rooms.length);
  assert.ok(connected(keys, sl.links), `${hull.name}: every compartment is reached`);
  assert.equal(sl.midship, 'spine');
  // Every link joins two compartments that touch, the right way round.
  for (const l of sl.links.filter((x) => x.kind !== 'express')) {
    const a = room(l.a), b = room(l.b);
    if (l.axis === 'v') assert.ok(Math.abs(a.y + a.h - b.y) <= 1.5, `${l.id} a above b`);
    else assert.ok(Math.abs(a.x + a.w - b.x) <= 1.5, `${l.id} a aft of b`);
  }
  // NO SINGLE STAIR IS A CHOKEPOINT: take away any one two-way link and the
  // ship still holds together.
  const twoWay = sl.links.filter((l) => !l.oneWay);
  for (const l of twoWay) assert.ok(connected(keys, twoWay.filter((x) => x !== l)), `${hull.name}: without ${l.id} (${l.kind} ${room(l.a).label} to ${room(l.b).label})`);
  assert.ok(sl.links.some((l) => l.kind === 'shaft'), 'a maintenance shaft somewhere');
  // The bridge's express lift skips to the holds; the drop chute only goes down.
  const ex = sl.links.find((l) => l.kind === 'express');
  assert.equal(room(ex.a).category, 'bridge');
  assert.equal(room(ex.b).zone, 'ventral');
  const ch = sl.links.find((l) => l.kind === 'chute');
  assert.equal(ch.oneWay, true);
  assert.equal(room(ch.a).zone, 'lower');
  assert.equal(room(ch.b).zone, 'ventral');
  // The tower is reached by lift.
  assert.ok(sl.links.some((l) => l.kind === 'lift' && (room(l.a).zone === 'tower' || room(l.b).zone === 'tower')));
  assert.match(describeShipLinks(sl), /^\d+ compartments, \d+ links: .*maintenance shaft.*express lift from the bridge and a one-way drop chute$/);
}
assert.equal(describeShipLinks(shipLinks({ rooms: [] })), 'Nothing on the plan touches anything else.');

// THE WHOLE LUNAR, MAPPED AND LINKED.
const plan = planOf(lunar);
const all = linkShip(plan, { shipName: 'Imperious' });
const sl = all.plan;
const byKey = new Map(all.decks.map((d) => [d.key, d]));
const byId = new Map(all.decks.map((d) => [d.id, d]));
assert.equal(all.decks.length, plan.rooms.length);
assert.ok(all.decks.every((d) => d.made && d.name.startsWith('Imperious: ')));
assert.equal(new Set(all.decks.map((d) => d.id)).size, all.decks.length, 'one id each');
{
  // Each link has its two ends, one on each deck, pointing at each other.
  for (const l of sl.links) {
    const ends = all.decks.flatMap((d) => Object.entries(d.map.markers).filter(([, v]) => v.pair === l.id).map(([k, v]) => ({ d, k, v })));
    assert.equal(ends.length, 2, `${l.id} has two ends`);
    const atA = ends.find((e) => e.d.key === l.a), atB = ends.find((e) => e.d.key === l.b);
    assert.ok(atA && atB, `${l.id} one end on each deck`);
    if (l.kind === 'chute') {
      assert.deepEqual([atA.v.type, atA.v.end, atA.v.to], ['drop', 'top', atB.d.id]);
      assert.deepEqual([atB.v.type, atB.v.end, atB.v.from], ['drop', 'foot', atA.d.id]);
      // Down the chute, they land at its foot.
      const landed = arriveFrom(atB.d.map, atA.d.id, { via: 'drop', pair: l.id });
      assert.deepEqual(landed.viewpoint, parseKey(atB.k));
    } else {
      assert.equal(atA.v.to, atB.d.id);
      assert.equal(atB.v.to, atA.d.id);
      assert.deepEqual([atA.v.dir, atB.v.dir], l.axis === 'v' ? ['down', 'up'] : ['fore', 'aft']);
      // Taking this end, they come out at the other one, even where two
      // links join the same two decks.
      const landed = arriveFrom(atB.d.map, atA.d.id, { pair: l.id });
      assert.deepEqual(landed.viewpoint, parseKey(atB.k), `${l.id} arrival`);
    }
    // Never on a door or beside one.
    for (const e of [atA, atB]) {
      const { x, y } = parseKey(e.k);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) assert.ok(!e.d.map.doors[`${x + dx},${y + dy}`], `${l.id} clear of doors`);
      assert.ok(e.d.map.floor[e.k]);
    }
  }
  // Where the compartments meet: on the plasma drive, the stairs up to the
  // void shields are in the top part of the deck, the passages fore at its
  // fore (east) end; on the spine, aft links lie aft of fore ones.
  const drive = byKey.get(plan.rooms.find((r) => r.category === 'plasmaDrive').key);
  const mk = Object.entries(drive.map.markers).filter(([, v]) => v.pair);
  for (const [k, v] of mk) {
    const { x, y } = parseKey(k);
    if (v.dir === 'up') assert.ok(y < drive.map.rows / 2, `stairs up near the top (${k})`);
    if (v.dir === 'fore') assert.ok(x > drive.map.cols / 2, `passage fore at the fore end (${k})`);
  }
  const spine = byKey.get('spine');
  const xOf = (name) => {
    const hit = Object.entries(spine.map.markers).find(([, v]) => v.pair && v.label.endsWith(name));
    return hit ? parseKey(hit[0]).x : null;
  };
  assert.ok(xOf('Life Sustainer') < xOf('Medicae bay'), 'aft before fore along the spine');
  // Mid-ship: the spine has the ship's ways in.
  assert.equal(all.midship.key, 'spine');
  assert.equal(entriesOn(spine.map).length, 3);
  // Read back, the pair and the passage's way are kept.
  const again = readMap(spine.map);
  assert.ok(Object.values(again.markers).some((v) => v.dir === 'fore' && v.pair && v.pair.startsWith(LINK_PREFIX)));
}

// Linked again over the decks it made: nothing doubled, a GM's own stairs kept,
// no deck made twice.
{
  const have = {};
  for (const d of all.decks) have[d.key] = { id: d.id, name: d.name, map: d.map };
  const bridge = all.decks.find((d) => /Bridge/.test(d.name));
  const free = Object.keys(bridge.map.floor).find((k) => !bridge.map.markers[k] && !bridge.map.doors[k]);
  have[bridge.key] = { ...have[bridge.key], map: { ...bridge.map, markers: { ...bridge.map.markers, [free]: { type: 'stairs', dir: 'down', to: null, label: 'My own stairs' } } } };
  const twice = linkShip(plan, { shipName: 'Imperious', have });
  assert.ok(twice.decks.every((d) => !d.made));
  assert.deepEqual(twice.decks.map((d) => d.id), all.decks.map((d) => d.id));
  const count = (decks) => decks.reduce((n, d) => n + Object.values(d.map.markers).filter((v) => v.pair).length, 0);
  assert.equal(count(twice.decks), count(all.decks));
  assert.equal(twice.decks.find((d) => d.key === bridge.key).map.markers[free].label, 'My own stairs');
  assert.equal(entriesOn(twice.decks.find((d) => d.key === 'spine').map).length, 3, 'ways in not laid twice');
}
assert.ok(byId.size === all.decks.length);

console.log('shiplinks.check: ok');
