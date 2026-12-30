// Self-check for a compartment's state on its deck. Run: node src/shipstate.check.mjs
import assert from 'node:assert/strict';
import { applyShipState, shipStateOf, describeLaid, STATE_LOOKS, FIRE_MIN, FIRE_MAX } from './shipstate.js';
import { compartmentDeck, syncCompartment } from './compartmentdeck.js';
import { linkShip } from './shiplinks.js';
import { shipPlan, partsOfBlueprint } from './shipplan.js';
import { hullById } from './ship.js';
import { readMap, packMap, readShipState, cellKey, parseKey, readCover, EMPTY_MAP } from './battlemap.js';
import { propSquares } from './props.js';
import { spriteRole } from './spritesheet.js';

const room = (over = {}) => ({ key: 'life', id: 'life-vitae', label: 'Life Sustainer', category: 'lifeSustainer', space: 3, w: 80, h: 50, ...over });
const cells = (map, layer, v) => Object.entries(map[layer]).filter(([, x]) => (layer === 'cover' ? readCover(x).id === v : x === v)).map(([k]) => k);
const SHIP = 'Wrath';
const clean = compartmentDeck(room({ status: 'working' }), { shipName: SHIP }).map;
const floorN = Object.keys(clean.floor).length;

/* ---- the state a room is in ---- */
assert.deepEqual(shipStateOf({ status: 'damaged', burning: true }), { status: 'damaged', burning: true });
assert.deepEqual(shipStateOf({ status: 'melted', burning: 'yes' }), { status: null, burning: false }, 'only what the plan knows');
assert.deepEqual(shipStateOf(null), { status: null, burning: false });

/* ---- a working compartment is left alone ---- */
{
  const r = applyShipState(clean, room({ status: 'working' }), { seed: 's' });
  assert.equal(r.changed, false, 'nothing to lay, nothing done');
  assert.equal(r.map.shipState, null, 'and nothing written down');
  assert.equal(compartmentDeck(room({ status: 'working' }), { shipName: SHIP }).map.shipState, null, 'a new deck of a working compartment carries no record');
}

/* ---- the bug: marked burning, the deck is burning when it opens ---- */
const fireRoom = room({ status: 'damaged', burning: true });
const burnt = applyShipState(clean, fireRoom, { seed: 'Wrath|life' });
{
  const m = burnt.map;
  assert.equal(burnt.changed, true);
  const fire = cells(m, 'hazards', 'fire');
  assert.ok(fire.length >= FIRE_MIN && fire.length <= FIRE_MAX, `a blaze: ${fire.length} squares`);
  assert.equal(fire.length, Math.max(FIRE_MIN, Math.min(FIRE_MAX, Math.round(floorN * 0.05))), 'its size from the deck');
  assert.equal(burnt.laid.fire, fire.length);
  // One blaze (or two on a big deck), grown square by square: every fire square
  // touches another one, never a rash of single flames.
  const set = new Set(fire);
  const lonely = fire.filter((k) => { const a = parseKey(k); return ![[0, 1], [1, 0], [0, -1], [-1, 0]].some(([dx, dy]) => set.has(cellKey(a.x + dx, a.y + dy))); });
  assert.equal(lonely.length, 0, 'the fire is joined up: ' + lonely.join(' '));
  for (const k of fire) assert.ok(m.floor[k] && !m.doors[k], 'fire on the deck, never in a doorway');
  assert.ok(fire.every((k) => !m.obscuring[k]), 'the flames left clear to see');
  assert.ok(cells(m, 'obscuring', 'smoke_thin').length > 0, 'thin smoke round them');
  assert.ok(cells(m, 'obscuring', 'smoke_thin').every((k) => m.floor[k]), 'smoke only over the deck');
  assert.equal(spriteRole('obscure', 'smoke'), 'smoke', 'drawn as smoke, not as the ground\u2019s plants');
  assert.equal(spriteRole('obscure', 'smoke_thin'), 'smoke');
  // And damaged: wreckage, as cover, laid on free squares.
  const wreck = cells(m, 'cover', 'debris');
  assert.ok(wreck.length > 0 && wreck.length === burnt.laid.debris, `wreckage: ${wreck.length}`);
  for (const k of wreck) {
    assert.ok(m.floor[k] && !m.doors[k] && !m.markers[k] && !m.hazards[k], 'wreckage on bare deck');
    const a = parseKey(k);
    assert.ok(![[0, 1], [1, 0], [0, -1], [-1, 0]].some(([dx, dy]) => m.doors[cellKey(a.x + dx, a.y + dy)]), 'never choking a doorway');
  }
  // What was there before is still there: the kind's own props and terminal.
  for (const [k, v] of Object.entries(clean.cover)) assert.deepEqual(m.cover[k], v, 'the dressing is untouched');
  assert.deepEqual(m.markers, clean.markers, 'and the markers');
  assert.equal(m.lighting, 'clear', 'damaged is not dark');
  // Written down: what was laid, square by square.
  assert.equal(m.shipState.status, 'damaged');
  assert.equal(m.shipState.burning, true);
  assert.ok(fire.every((k) => m.shipState.placed[k].hazard === 'fire'));
  assert.ok(wreck.every((k) => m.shipState.placed[k].cover === 'debris'));
  // Seeded: the same state lays the same way.
  assert.deepEqual(applyShipState(clean, fireRoom, { seed: 'Wrath|life' }).map.hazards, m.hazards, 'the same blaze again');
  assert.notDeepEqual(applyShipState(clean, fireRoom, { seed: 'other' }).map.hazards, m.hazards, 'another compartment burns elsewhere');
  assert.match(describeLaid(burnt.laid), /^Fire in \d+ squares with smoke round it and wreckage in \d+$/);
}

/* ---- survives a save ---- */
{
  const round = readMap(JSON.parse(JSON.stringify(packMap(burnt.map))));
  assert.deepEqual(round.shipState, burnt.map.shipState, 'the record rides in the saved deck');
  assert.deepEqual(round.hazards, burnt.map.hazards);
  assert.equal(readShipState({ status: 'damaged', placed: { 'x,y': { cover: 'debris' }, '1,1': { cover: 'nonsense', hazard: 'fire' }, '2,2': { obscuring: '__proto__' } } }).placed['1,1'].hazard, 'fire');
  const junk = readShipState({ status: 'eh', burning: 1, placed: { 'nope': { cover: 'debris' }, '2,2': { obscuring: '__proto__' }, '3,3': 'x' }, lighting: { was: 'clear', set: 'blinding' } });
  assert.deepEqual(junk, { status: null, burning: false, placed: {}, lighting: null }, 'a crafted record is read down to nothing');
  assert.equal(readShipState(null), null);
  assert.equal(readMap({}).shipState, null, 'a deck the plan never touched');
}

/* ---- opened again, unchanged: left alone (a fire put out in play stays out) ---- */
{
  const put = { ...burnt.map, hazards: {} };
  const again = applyShipState(put, fireRoom, { seed: 'Wrath|life' });
  assert.equal(again.changed, false, 'the plan has not changed, so the deck is not touched');
  assert.deepEqual(again.map.hazards, {}, 'the fire the party put out is not lit again');
}

/* ---- the fire put out on the plan: the plan's fire comes off, the rest stays ---- */
{
  const m = burnt.map;
  const fire = cells(m, 'hazards', 'fire');
  // In play the GM spread the fire one square and dropped crates on one of the plan's wreckage squares.
  const spreadTo = Object.keys(m.floor).find((k) => !m.hazards[k] && !m.cover[k] && !m.doors[k]);
  const wreck = cells(m, 'cover', 'debris');
  const played = { ...m, hazards: { ...m.hazards, [spreadTo]: 'fire' }, cover: { ...m.cover, [wreck[0]]: 'crates' } };
  const out = applyShipState(played, room({ status: 'damaged', burning: false }), { seed: 'Wrath|life' });
  assert.equal(out.changed, true);
  assert.deepEqual(cells(out.map, 'hazards', 'fire'), [spreadTo], 'the plan\u2019s fire is out; the fire the GM spread is theirs');
  assert.equal(cells(out.map, 'obscuring', 'smoke_thin').length, 0, 'its smoke clears');
  assert.equal(readCover(out.map.cover[wreck[0]]).id, 'crates', 'what the GM put down stays');
  assert.ok(cells(out.map, 'cover', 'debris').length > 0, 'still damaged: still wreckage');
  assert.equal(out.map.shipState.burning, false);
  assert.ok(out.taken > 0);
}

/* ---- repaired: everything the plan laid is taken up ---- */
{
  const fixed = applyShipState(burnt.map, room({ status: 'working', burning: false }), { seed: 'Wrath|life' });
  assert.equal(fixed.changed, true);
  assert.deepEqual(fixed.map.hazards, clean.hazards, 'no fire');
  assert.deepEqual(fixed.map.obscuring, clean.obscuring, 'no smoke');
  assert.deepEqual(fixed.map.cover, clean.cover, 'no wreckage: the deck as it was mapped');
  assert.deepEqual(fixed.map.shipState, { status: 'working', burning: false, placed: {}, lighting: null }, 'and the record says so');
  assert.match(describeLaid(fixed.laid, fixed.taken), /^\d+ squares cleared/);
  // Working and recorded as working: left alone after that.
  assert.equal(applyShipState(fixed.map, room({ status: 'working' }), { seed: 'x' }).changed, false);
}

/* ---- offline and destroyed ---- */
{
  const off = applyShipState(clean, room({ status: 'offline' }), { seed: 'w' });
  assert.equal(off.map.lighting, 'dim', 'no power, the lights down');
  assert.equal(cells(off.map, 'cover', 'debris').length, 0, 'offline is not wrecked');
  assert.equal(describeLaid(off.laid), 'The lights down');
  const back = applyShipState(off.map, room({ status: 'working' }), { seed: 'w' });
  assert.equal(back.map.lighting, 'clear', 'power back, the lights back');
  // A deck the GM had already set dark is left dark, and not "restored" to clear.
  const smoky = applyShipState({ ...clean, lighting: 'smoke' }, room({ status: 'offline' }), { seed: 'w' });
  assert.equal(smoky.map.lighting, 'smoke');
  assert.equal(smoky.map.shipState.lighting, null);
  assert.equal(applyShipState(smoky.map, room({ status: 'working' }), { seed: 'w' }).map.lighting, 'smoke');
  // The GM changed the light after the plan did: theirs stands.
  const gmLit = applyShipState({ ...off.map, lighting: 'dark' }, room({ status: 'working' }), { seed: 'w' });
  assert.equal(gmLit.map.lighting, 'dark');

  const dead = applyShipState(clean, room({ status: 'destroyed' }), { seed: 'w' });
  const dmg = applyShipState(clean, room({ status: 'damaged' }), { seed: 'w' });
  assert.ok(cells(dead.map, 'cover', 'debris').length > cells(dmg.map, 'cover', 'debris').length * 1.5, 'destroyed is more wrecked than damaged');
  assert.ok(cells(dead.map, 'hazards', 'electrical').length >= 1, 'live current from what broke');
  assert.equal(dead.map.lighting, 'dim');
  assert.equal(cells(dead.map, 'hazards', 'fire').length, 0, 'destroyed is not burning unless the plan says so');
  assert.ok(STATE_LOOKS.destroyed.debris > STATE_LOOKS.damaged.debris);
}

/* ---- never under a prop, never on the start ---- */
{
  // Altars down every free stretch of deck, so the blaze and the wreckage have to work round them.
  const spots = Object.keys(clean.floor).filter((k, i) => i % 9 === 0 && !clean.doors[k] && !clean.cover[k]).slice(0, 30);
  const withProp = readMap({ ...clean, props: spots.map((k, i) => { const a = parseKey(k); return { id: 'p' + i, type: 'altar', x: a.x + 1, y: a.y + 0.5, rot: 0, scale: 1 }; }) });
  assert.ok(withProp.props.length >= 10, 'the altars are on the deck: ' + withProp.props.length);
  const under = new Set(withProp.props.flatMap((p) => propSquares(p)));
  const r = applyShipState(withProp, room({ status: 'destroyed', burning: true }), { seed: 'p' });
  for (const k of Object.keys(r.map.shipState.placed)) {
    if (r.map.shipState.placed[k].obscuring && !r.map.shipState.placed[k].hazard) continue;   // smoke drifts over anything
    assert.ok(!under.has(k), `nothing laid under a prop (${k})`);
  }
  const start = Object.keys(clean.floor)[0];
  const r2 = applyShipState(readMap({ ...clean, start: parseKey(start) }), room({ status: 'destroyed', burning: true }), { seed: 'p' });
  assert.ok(!r2.map.cover[start] && !r2.map.hazards[start], 'the start square is kept clear');
  assert.ok(r.changed);
}

/* ---- wired: a new compartment deck, an existing deck, the whole ship ---- */
{
  const made = compartmentDeck(fireRoom, { shipName: SHIP });
  assert.ok(cells(made.map, 'hazards', 'fire').length >= FIRE_MIN, 'a compartment mapped while burning is burning');
  assert.ok(made.laid.fire > 0 && made.laid.debris > 0);
  assert.deepEqual(made.map.floor, clean.floor, 'the same deck, in its state');
  // "Open its deck": the deck made before the fire is brought up to date.
  const synced = syncCompartment(clean, fireRoom, { shipName: SHIP });
  assert.deepEqual(synced.map.hazards, made.map.hazards, 'the same fire whichever way the deck came');
  assert.equal(syncCompartment(synced.map, fireRoom, { shipName: SHIP }).changed, false);

  const bp = {
    hullId: 'hull-lunar',
    essential: { plasmaDrive: 'drive-jovian4', warpEngine: 'warp-strelov2', gellerField: 'geller-basic', voidShield: 'shield-single',
      bridge: 'bridge-combat', lifeSustainer: 'life-vitae', crewQuarters: 'quarters-voidsmen', augurArray: 'augur-m100' },
    weapons: [], supplemental: []
  };
  const parts = partsOfBlueprint(bp);
  const life = parts.find((p) => p.category === 'lifeSustainer');
  const plan = shipPlan({ hull: hullById('hull-lunar'), parts, vitals: { componentStatus: { [life.id]: 'damaged' }, fires: [{ location: life.id }] } });
  const lifeRoom = plan.rooms.find((r) => r.category === 'lifeSustainer');
  assert.equal(lifeRoom.status, 'damaged'); assert.equal(lifeRoom.burning, true);
  // The whole ship linked: the new decks come in their state, and so do the ones the library had.
  const fresh = linkShip(plan, { shipName: SHIP });
  const lifeDeck = fresh.decks.find((d) => d.key === lifeRoom.key);
  assert.ok(cells(lifeDeck.map, 'hazards', 'fire').length >= FIRE_MIN, 'linked fresh: burning');
  const had = { [lifeRoom.key]: { id: 'd1', name: 'old', map: compartmentDeck({ ...lifeRoom, status: 'working', burning: false }, { shipName: SHIP }).map } };
  const relinked = linkShip(plan, { shipName: SHIP, have: had }).decks.find((d) => d.key === lifeRoom.key);
  assert.ok(cells(relinked.map, 'hazards', 'fire').length >= FIRE_MIN, 'linked again: the deck it had is burning now');
  const quiet = fresh.decks.filter((d) => d.key !== lifeRoom.key && plan.rooms.find((r) => r.key === d.key).status !== 'damaged');
  assert.ok(quiet.every((d) => !cells(d.map, 'hazards', 'fire').length), 'and no other compartment burns');
}

assert.equal(EMPTY_MAP.shipState, null);
console.log('shipstate.js OK');
