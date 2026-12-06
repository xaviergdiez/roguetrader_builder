// Self-check for dressing.js and the gate, lever and hazard rules it leans on.
// Run: node src/dressing.check.mjs
import assert from 'node:assert/strict';
import { placeTraps, trapTrigger, describeRooms, placeGate, ROOM_KINDS, TRAPS_MAX } from './dressing.js';
import { generateDeck } from './mapgen.js';
import { placeQuest } from './missions.js';
import { readTriggers } from './triggers.js';
import { springTriggers, chooseEvent } from './triggerfire.js';
import {
  readMap, cellKey, pullLever, leverGate, nearestGate, doorSeals, doorBlinds, doorPassable,
  reachBetween, openReach, playDoor, combineHazards, shotTotal, HAZARD_TYPES
} from './battlemap.js';
import { ruleFor } from './hazardrules.js';
import { noiseById } from './awareness.js';

const gen = generateDeck({ cols: 40, rows: 30, style: 'compartments', seed: 'audit-1' });
const q = placeQuest(gen, { type: 'warden', seed: 'audit-1' });

/* ---- traps ---- */
{
  assert.equal(trapTrigger('nope', ['1,1']), null);
  const t = trapTrigger('gas_trap', ['1,1']);
  assert.equal(t.choices.length, 3);
  assert.equal(t.hazard, '', 'a trap does nothing on its own but ask');
  assert.equal(t.choices[0].hazard, 'toxic', 'missing it is the preset’s own effect');
  assert.equal(t.choices[0].doors, 'closed');
  assert.deepEqual(placeTraps(gen, { count: 0 }), []);
  const taken = q.triggers.flatMap((x) => x.cells);
  const traps = placeTraps(gen, { count: 4, seed: 's', start: q.start, taken });
  assert.equal(traps.length, 4);
  assert.equal(readTriggers(traps).length, 4, 'every trap is one the map keeps');
  const startRoomCell = `${q.start.x},${q.start.y}`;
  const all = traps.flatMap((x) => x.cells);
  assert.ok(!all.includes(startRoomCell), 'no trap where the party arrives');
  assert.ok(all.every((k) => gen.floor[k] && !taken.includes(k)), 'traps on floor nobody else’s trigger uses');
  assert.equal(new Set(all).size, all.length, 'traps do not overlap');
  assert.ok(traps.every((x) => /^Trap: /.test(x.name)));
  assert.ok(placeTraps(gen, { count: 99, seed: 's' }).length <= TRAPS_MAX);
  assert.deepEqual(placeTraps(gen, { count: 3, seed: 's' }).map((x) => x.cells), placeTraps(gen, { count: 3, seed: 's' }).map((x) => x.cells),
    'a seed lays the same traps');

  // Walked into: it asks; missed, it goes off.
  const trap = trapTrigger('frag_mine', [cellKey(3, 2)]);
  const floor = {};
  for (let x = 1; x <= 6; x++) floor[cellKey(x, 2)] = true;
  const m = readMap({ cols: 8, rows: 4, floor, triggers: [trap], fog: true, explored: {}, viewpoint: { x: 1, y: 2 },
    contacts: { [cellKey(6, 2)]: { name: 'Sentry', state: 'hidden' } } });
  const s = springTriggers(m, { ...m, viewpoint: { x: 3, y: 2 } });
  assert.equal(s.fired.length, 1);
  assert.equal(s.fired[0].choices.length, 3);
  const missed = chooseEvent(s.map, s.fired[0], 0);
  assert.equal(missed.map.contacts[cellKey(6, 2)].state, 'ping', 'the blast is heard');
  assert.equal(chooseEvent(s.map, s.fired[0], 1).map.contacts[cellKey(6, 2)].state, 'hidden', 'disarmed, nothing');
}

/* ---- rooms ---- */
{
  const rooms = describeRooms(gen, { seed: 's' });
  assert.ok(rooms.length >= 4);
  assert.equal(readTriggers(rooms).length, rooms.length);
  assert.ok(rooms.every((r) => r.when === 'seen' && r.note.length > 20 && /^Room: /.test(r.name)));
  assert.ok(rooms.every((r) => !r.reveal && !r.contacts && !r.noise && !r.hazard), 'a description does nothing but tell');
  const names = rooms.slice(0, ROOM_KINDS.length).map((r) => r.name);
  assert.equal(new Set(names).size, names.length, 'no kind twice until they run out');
  assert.equal(describeRooms(gen, { seed: 's', max: 2 }).length, 2);
}

/* ---- the gate and its lever ---- */
{
  const g = placeGate(gen, { seed: 's', start: q.start });
  assert.ok(g, 'a gate is laid on the way to the deepest room');
  const gk = cellKey(g.gate.x, g.gate.y);
  assert.ok(gen.doors[gk], 'on a door the layout already has');
  assert.equal(g.markers[cellKey(g.lever.x, g.lever.y)].gate, gk);
  const m = readMap({ cols: 40, rows: 30, floor: gen.floor, doors: { ...gen.doors, ...g.doors }, markers: g.markers, start: q.start });
  assert.equal(m.doors[gk].kind, 'gate');
  assert.equal(m.markers[cellKey(g.lever.x, g.lever.y)].type, 'lever');
  // The lever can be reached from the start with the gate down.
  const reach = new Set();
  const qq = [`${q.start.x},${q.start.y}`];
  reach.add(qq[0]);
  for (let i = 0; i < qq.length; i++) {
    const [x, y] = qq[i].split(',').map(Number);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = cellKey(x + dx, y + dy);
      if (gen.floor[n] && n !== gk && !reach.has(n)) { reach.add(n); qq.push(n); }
    }
  }
  assert.ok(reach.has(cellKey(g.lever.x, g.lever.y)), 'the lever is on the party’s side of the gate');
  // And the gate shuts something off: some room cannot be reached with it down.
  const { questRooms } = await import('./missions.js');
  assert.ok(questRooms(gen).some((r) => !reach.has(r.mid)), 'barred, the gate cuts a room off');
  for (const seed of ['a', 'b', 'c', 'd', 'e']) {
    const gg = generateDeck({ cols: 40, rows: 30, style: 'compartments', seed });
    const st = placeQuest(gg, { type: 'warden', seed });
    const g2 = st && placeGate(gg, { seed, start: st.start });
    if (!g2) continue;
    const gk2 = cellKey(g2.gate.x, g2.gate.y);
    const seen = new Set([`${st.start.x},${st.start.y}`]); const qu = [...seen];
    for (let i = 0; i < qu.length; i++) {
      const [x, y] = qu[i].split(',').map(Number);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const n = cellKey(x + dx, y + dy);
        if (gg.floor[n] && n !== gk2 && !seen.has(n)) { seen.add(n); qu.push(n); }
      }
    }
    assert.ok(seen.has(cellKey(g2.lever.x, g2.lever.y)), `${seed}: lever this side`);
    assert.ok(questRooms(gg).some((r) => !seen.has(r.mid)), `${seed}: the gate cuts something off`);
  }
  assert.equal(placeGate({ floor: {}, rooms: [] }, { start: { x: 0, y: 0 } }), null);
}
{
  // Bars: seen and shot through, blasts through, nobody walks through.
  const gate = { kind: 'gate', state: 'closed' };
  assert.equal(doorBlinds(gate), false);
  assert.equal(doorSeals(gate), false);
  assert.equal(doorPassable(gate), false);
  assert.equal(doorPassable({ ...gate, state: 'open' }), true);
  assert.equal(doorBlinds({ kind: 'bulkhead', state: 'closed' }), true);
  const floor = {};
  for (let x = 1; x <= 9; x++) floor[cellKey(x, 2)] = true;
  const base = { cols: 11, rows: 4, floor, doors: { [cellKey(5, 2)]: gate }, markers: { [cellKey(2, 2)]: { type: 'lever', label: 'L', gate: cellKey(5, 2) } } };
  const m = readMap(base);
  assert.equal(reachBetween({ map: m, from: { x: 1, y: 2 }, to: { x: 9, y: 2 } }).blocked, null, 'a shot goes through the bars');
  assert.ok(reachBetween({ map: readMap({ ...base, doors: { [cellKey(5, 2)]: { kind: 'bulkhead', state: 'closed' } } }), from: { x: 1, y: 2 }, to: { x: 9, y: 2 } }).blocked);
  assert.ok(openReach(m, { x: 1, y: 2 }).has(cellKey(9, 2)), 'the party sees past a gate');
  assert.deepEqual(leverGate(m, { x: 2, y: 2 }), { x: 5, y: 2 });
  assert.equal(leverGate(m, { x: 3, y: 2 }), null);
  const pulled = pullLever(m, { x: 2, y: 2 });
  assert.equal(pulled.doors[cellKey(5, 2)].state, 'open');
  assert.equal(pulled.raised, true);
  const back = pullLever(readMap({ ...base, doors: pulled.doors }), { x: 2, y: 2 });
  assert.equal(back.doors[cellKey(5, 2)].state, 'closed');
  assert.equal(back.raised, false);
  assert.equal(pullLever(readMap({ ...base, doors: { [cellKey(5, 2)]: { kind: 'gate', state: 'jammed' } } }), { x: 2, y: 2 }).stuck, true);
  assert.equal(nearestGate(m, { x: 8, y: 2 }), cellKey(5, 2));
  assert.equal(readMap({ ...base, markers: { '2,2': { type: 'lever', gate: 'nonsense' } } }).markers['2,2'].gate, null);
  // Opening a door into a room with a gate in its wall shows the room beyond the bars.
  const floor2 = {};
  for (let x = 1; x <= 12; x++) floor2[cellKey(x, 2)] = true;
  const fm = readMap({ cols: 14, rows: 4, floor: floor2, fog: true, explored: { [cellKey(1, 2)]: true }, viewpoint: { x: 1, y: 2 },
    doors: { [cellKey(2, 2)]: { kind: 'bulkhead', state: 'closed' }, [cellKey(7, 2)]: { kind: 'gate', state: 'closed' } } });
  const p = playDoor(fm, { x: 2, y: 2 }, 'open');
  assert.ok(p.explored[cellKey(10, 2)], 'the room beyond the bars comes into view');
}

/* ---- hazards that meet ---- */
{
  for (const h of HAZARD_TYPES) assert.ok(ruleFor(h.id), `${h.id} has a rule on the hazard desk`);
  const hz = { '1,1': 'fire', '2,1': 'promethium', '3,1': 'promethium', '5,1': 'promethium', '1,3': 'electrical', '2,3': 'flooded', '3,3': 'flooded', '3,4': 'flooded' };
  const r = combineHazards(hz);
  assert.equal(r.hazards['3,1'], 'fire', 'the slick burns end to end');
  assert.equal(r.hazards['5,1'], 'promethium', 'a slick not touching stays a slick');
  assert.equal(r.hazards['3,4'], 'electrical', 'the current runs through all the water');
  assert.equal(r.events.length, 2);
  assert.deepEqual(combineHazards({ '1,1': 'promethium' }).events, []);
  // A slick that burns into the next slick lights it too.
  assert.equal(combineHazards({ '1,1': 'fire', '2,1': 'promethium', '3,1': 'promethium' }).hazards['3,1'], 'fire');
}

/* ---- the shot, all in ---- */
{
  const m = readMap({ cols: 5, rows: 3, floor: { '1,1': true, '3,1': true }, lighting: 'dark' });
  const t = shotTotal(m, { mod: 10, marked: 0, total: 10 }, { x: 3, y: 1 }, { total_darkness: -30 });
  assert.equal(t.total, -20);
  assert.equal(t.light, -30);
  assert.equal(shotTotal(m, { mod: null, total: null }, { x: 3, y: 1 }), null);
}
assert.equal(noiseById('forced').radiusM, 30);

console.log('dressing.check: ok');

/* ---- arriving: the starting room's description is read out ---- */
{
  const { startPlay } = await import('./battlemap.js');
  const floor = {};
  for (let x = 1; x <= 4; x++) for (let y = 1; y <= 3; y++) floor[cellKey(x, y)] = true;
  const room = { id: 'troom1', name: 'Room: Chapel', cells: Object.keys(floor), when: 'seen', armed: true, once: true, note: 'Candles.' };
  const ambush = { ...room, id: 'tamb01', name: 'Ambush', when: 'entered', contacts: true };
  const m = readMap({ cols: 6, rows: 5, floor, start: { x: 2, y: 2 }, triggers: [room, ambush] });
  const s = springTriggers(m, { ...m, ...startPlay(m) });
  assert.deepEqual(s.fired.map((f) => f.name), ['Room: Chapel'], 'arriving reads the room out, and steps on nothing');
  assert.equal(s.fired[0].quiet, true, 'a description tells rather than goes off');
  console.log('arrival: ok');
}
