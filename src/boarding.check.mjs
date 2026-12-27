// Self-check for the boarding action on the map. Run: node src/boarding.check.mjs
import assert from 'node:assert/strict';
import { readMap, readBoarding, cellKey } from './battlemap.js';
import { generateDeck } from './mapgen.js';
import { placeEntries, entriesOn } from './deckentries.js';
import { BOARDING_METHODS, startBoarding, boardingObjectives, holdObjective, resolveBoardingRound, withdrawBoarding, boardingStanding, BOARDING_TARGET } from './boarding.js';

assert.deepEqual(BOARDING_METHODS.map((b) => b.id), ['assault', 'dock', 'teleport', 'hitrun']);
assert.equal(BOARDING_TARGET, 3);
assert.equal(readBoarding({ method: 'nonsense' }), null);
assert.equal(readBoarding(null), null);
const rb = readBoarding({ method: 'dock', side: 'x', tally: { attacker: -2, defender: 'q' }, taken: ['1,1', 'bad'], winner: 'nobody' });
assert.deepEqual([rb.side, rb.tally.attacker, rb.tally.defender, rb.taken, rb.winner], ['attack', 0, 0, ['1,1'], null]);

const d = generateDeck({ cols: 40, rows: 28, style: 'decks', seed: 'BRD', loops: 'some' });
const startK = Object.keys(d.floor).find((k) => !d.doors[k]);
const [sx, sy] = startK.split(',').map(Number);
const ways = placeEntries({ cols: 40, rows: 28, floor: d.floor, doors: d.doors, start: { x: sx, y: sy } }, { seed: 'BRD' });
// Two objectives: the bridge and the enginarium.
const objs = Object.keys(d.floor).filter((k) => !d.doors[k] && !ways.markers[k]);
const bridge = objs[Math.floor(objs.length * 0.6)], engine = objs[Math.floor(objs.length * 0.9)];
const deck = readMap({ cols: 40, rows: 28, floor: ways.floor, doors: ways.doors, triggers: ways.triggers, start: ways.start,
  markers: { ...ways.markers, [bridge]: { type: 'objective', label: 'Bridge' }, [engine]: { type: 'objective', label: 'Enginarium' } } });

// Assault boats: the party starts at the boarding breach.
{
  const s = startBoarding(deck, { method: 'assault' });
  const breach = entriesOn(deck).find((e) => e.way === 'breach');
  assert.equal(s.at, breach.k);
  assert.equal(s.laid, false, 'the deck had one');
  assert.deepEqual(s.patch.start, { x: breach.x, y: breach.y });
  let m = readMap({ ...deck, ...s.patch });
  assert.equal(m.boarding.method, 'assault');
  assert.match(boardingStanding(m.boarding), /^Round 1: Party 0 · Defenders 0, first to 3$/);
  // The objectives, none held.
  assert.deepEqual(boardingObjectives(m).map((o) => [o.label, o.held]).sort(), [['Bridge', false], ['Enginarium', false]]);

  // Round 1: the tests tie, but the party took the bridge: +1 DoS to the party.
  m = readMap({ ...m, ...holdObjective(m, bridge, true) });
  let r = resolveBoardingRound(m, { attackerDoS: 1, defenderDoS: 1 });
  assert.equal(r.held, 1); assert.equal(r.a, 2); assert.equal(r.d, 1);
  m = readMap({ ...m, ...r.patch });
  assert.deepEqual(m.boarding.tally, { attacker: 1, defender: 0 });
  // Round 2: the bridge was counted; holding it is not counted again.
  r = resolveBoardingRound(m, { attackerDoS: 0, defenderDoS: 0 });
  assert.equal(r.held, 0);
  m = readMap({ ...m, ...r.patch });
  // Round 3: the enginarium as well, and a good test: the ship is taken.
  m = readMap({ ...m, ...holdObjective(m, engine, true) });
  r = resolveBoardingRound(m, { attackerDoS: 2, defenderDoS: 0 });
  assert.equal(r.winner, 'attacker');
  m = readMap({ ...m, ...r.patch });
  assert.match(boardingStanding(m.boarding), /^Won in 3 rounds: Party 4 · Defenders 0$/);
  assert.equal(m.boarding.log.length, 3);
  // Over: nothing more is resolved or taken.
  assert.equal(resolveBoardingRound(m, { attackerDoS: 1 }), null);
  assert.equal(holdObjective(m, bridge, false), null);
  // Lost and retaken, an objective counts again.
  let l = readMap({ ...deck, ...s.patch });
  l = readMap({ ...l, ...holdObjective(l, bridge, true) });
  l = readMap({ ...l, ...resolveBoardingRound(l, {}).patch });
  l = readMap({ ...l, ...holdObjective(l, bridge, false) });
  l = readMap({ ...l, ...holdObjective(l, bridge, true) });
  assert.equal(resolveBoardingRound(l, {}).held, 1);
}

// Docking: the airlock. Teleportarium: deep inside, away from the ways in.
{
  const dock = startBoarding(deck, { method: 'dock' });
  assert.equal(dock.at, entriesOn(deck).find((e) => e.way === 'airlock').k);
  const tp = startBoarding(deck, { method: 'teleport' });
  const m = readMap({ ...deck, ...tp.patch });
  assert.equal(m.markers[tp.at].type, 'teleport');
  assert.equal(m.markers[tp.at].label, 'Teleport arrival');
  assert.ok(!entriesOn(deck).some((e) => e.k === tp.at));
}

// A deck with no ways in gets the one the method needs.
{
  const bare = readMap({ cols: 40, rows: 28, floor: d.floor, doors: d.doors, start: { x: sx, y: sy } });
  const s = startBoarding(bare, { method: 'hitrun', seed: 'BRD' });
  assert.equal(s.laid, true);
  const m = readMap({ ...bare, ...s.patch });
  assert.equal(m.markers[s.at].type, 'entry');
  assert.equal(m.markers[s.at].way, 'breach');
}

// Defending: the boarders come in hidden at the way in; the party keeps its start.
{
  const s = startBoarding(deck, { method: 'assault', side: 'defend' });
  const m = readMap({ ...deck, ...s.patch });
  assert.deepEqual(m.start, deck.start);
  const boarders = Object.values(m.contacts).filter((c) => c.name === 'Boarder');
  assert.equal(boarders.length, 3);
  assert.ok(boarders.every((c) => c.state === 'hidden'));
  assert.match(boardingStanding(m.boarding), /Party 0 · Boarders 0/);
  // Holding its own objectives counts for the defenders.
  const h = readMap({ ...m, ...holdObjective(m, bridge, true) });
  const r = resolveBoardingRound(h, { attackerDoS: 1, defenderDoS: 0 });
  assert.equal(r.d, 1); assert.equal(r.a, 1);
}

// Withdrawn: the action ends there.
{
  const m = readMap({ ...deck, ...startBoarding(deck, { method: 'hitrun' }).patch });
  const w = readMap({ ...m, ...withdrawBoarding(m) });
  assert.equal(w.boarding.winner, 'withdrawn');
  assert.match(boardingStanding(w.boarding), /^Withdrawn after 0 rounds/);
  assert.equal(withdrawBoarding(w), null);
}
assert.equal(startBoarding(readMap({ cols: 5, rows: 5 }), { method: 'dock' }), null);
assert.equal(startBoarding(deck, { method: 'nonsense' }), null);

console.log('boarding.check: ok');
