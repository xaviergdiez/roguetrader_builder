// Self-check for the hostile roster. Run: node src/hostiles.check.mjs
import assert from 'node:assert/strict';
import { readMap, cellKey, seenFrom } from './battlemap.js';
import {
  gatherGroups, hearNoise, rosterSees, rosterTurn, patrolFor, setGroupState, hurtGroup, releaseGroup, setGroup,
  setIntelligence, routeFor, doorCost, describeRoster, membersOf, backToHidden, placeModels, AI_CALL_EVERY, AI_CALLS_MAX
} from './hostiles.js';

/* The party in room A watches the west corridor through its open west door.
   The north corridor comes round to A's shut north door, out of their sight.
       y=1   H . . . . . . .          (H: the hostiles, at the corridor's corner)
       y=2   H               N        (N: the north door, 8,2)
       y=3   .         A A A A A
       y=4   . . . . W A A P A A      (W: the open west door, 5,4; P: the party)
       y=5             A A A A A
       y=6             A A A A A                                                  */
const floor = {};
const set = (x, y) => { floor[cellKey(x, y)] = 1; };
for (let x = 1; x <= 4; x++) set(x, 4);
set(5, 4);
for (let x = 6; x <= 10; x++) for (let y = 3; y <= 6; y++) set(x, y);
for (let y = 1; y <= 3; y++) set(1, y);
for (let x = 2; x <= 8; x++) set(x, 1);
set(8, 2);
// A room off to the east, for patrols and the intelligence's lift.
for (let x = 12; x <= 15; x++) for (let y = 3; y <= 6; y++) set(x, y);
set(11, 5);
const doors = {
  '5,4': { kind: 'bulkhead', state: 'open' },
  '8,2': { kind: 'bulkhead', state: 'closed' },
  '11,5': { kind: 'bulkhead', state: 'closed' }
};
const party = { x: 8, y: 4 };
const base = readMap({ cols: 18, rows: 9, floor, doors, viewpoint: party, start: party, fog: true,
  contacts: {
    '1,1': { name: 'Beastman', state: 'hidden' }, '1,2': { name: 'Beastman', state: 'hidden' },
    '14,5': { name: 'Genestealer brood', state: 'hidden' }
  } });
const seen = seenFrom(base, party);
assert.ok(seen.has('2,4') && seen.has('1,4'), 'the party sees down the west corridor');
assert.ok(!seen.has('3,1') && !seen.has('1,2'), 'and not the north corridor');

// Gathered: the two Beastmen are one group, the brood another, asleep.
const g = gatherGroups(base);
assert.equal(g.made, 2);
let m = readMap({ ...base, contacts: g.contacts, roster: g.roster });
const beast = m.roster.groups.find((x) => x.name === 'Beastman');
const brood = m.roster.groups.find((x) => x.name === 'Genestealer brood');
assert.deepEqual(membersOf(m, beast.id), ['1,1', '1,2']);
assert.equal(beast.state, 'guard');
assert.equal(brood.state, 'asleep');
assert.equal(gatherGroups(m).made, 0, 'nothing loose left');
assert.match(describeRoster(m.roster), /^Turn 0 · 2 groups: 1 asleep, 1 guarding$/);

// What stops them, what slows them.
assert.equal(doorCost({ kind: 'bulkhead', state: 'open' }), 0);
assert.equal(doorCost({ kind: 'bulkhead', state: 'closed' }), 1);
assert.equal(doorCost({ kind: 'secret', state: 'closed' }), 1, 'their ship: they know its secret doors');
assert.equal(doorCost({ kind: 'bulkhead', state: 'jammed' }), 4, 'a locked door is forced');
assert.equal(doorCost({ kind: 'bulkhead', state: 'jammed' }, { ai: true }), 1, 'the intelligence lets them through');
for (const d of [{ kind: 'bulkhead', state: 'closed', jammer: true }, { kind: 'gate', state: 'closed' }, { kind: 'breach', state: 'closed' },
  { kind: 'passage', state: 'closed' }, { kind: 'window', state: 'open' }]) assert.equal(doorCost(d), Infinity, JSON.stringify(d));

// A whisper far off is not heard; a gunshot is, and sends them hunting.
assert.equal(hearNoise(m, { x: 4, y: 4 }, 'whisper').roster, undefined);
const shot = hearNoise(m, party, 'shot');
m = readMap({ ...m, ...shot });
assert.equal(m.roster.groups.find((x) => x.id === beast.id).state, 'hunting');
assert.equal(m.roster.groups.find((x) => x.id === beast.id).goal, '8,4');
assert.match(m.roster.groups.find((x) => x.id === beast.id).why, /^heard gunshot at 8,4$/);
assert.equal(m.roster.groups.find((x) => x.id === brood.id).state, 'hunting', 'a gunshot wakes the sleepers');

// THE LOOP: hunting, they come round by the north door, out of sight.
{
  const only = readMap({ ...m, roster: { ...m.roster, groups: m.roster.groups.filter((x) => x.id === beast.id) } });
  const t = rosterTurn(only);
  const after = readMap({ ...only, ...t.patch });
  assert.equal(after.doors['8,2'].state, 'open', 'they opened the north door');
  assert.match(t.report.join(' '), /round the way the party cannot see/);
  assert.match(t.report.join(' '), /opening 1 door/);
  const at = membersOf(after, beast.id);
  assert.deepEqual(at, ['8,1', '8,2'], 'they stop in the north doorway, the first square the party sees');
  // In sight, they are miniatures on the table: the GM is told where.
  const grp = after.roster.groups.find((x) => x.id === beast.id);
  assert.equal(grp.onTable, true);
  assert.equal(grp.state, 'engaged');
  assert.ok(at.every((k) => after.contacts[k].state === 'seen'), 'the models go down together');
  assert.match(t.report.join(' '), /#1 Beastman: comes into sight: put 2 miniatures at 8,1 and 8,2\./);
  assert.equal(after.roster.turn, 1);
  // From then on the roster leaves them be: the GM moves the models.
  const next = rosterTurn(after);
  assert.deepEqual(membersOf(readMap({ ...after, ...next.patch }), beast.id), at);
  assert.equal(next.report[next.report.length - 1], 'On the table, yours to move: #1 Beastman.');
  assert.match(describeRoster(after.roster), /1 on the table$/);
  // With nobody watching, the short way: down the west corridor, the north door left shut.
  const blind = rosterTurn(readMap({ ...only, viewpoint: null }));
  assert.equal(blind.patch.doors['8,2'].state, 'closed');
  assert.doesNotMatch(blind.report.join(' '), /round the way/);
  // A jammer on the north door holds them: the west corridor it is.
  const jam = readMap({ ...only, doors: { ...doors, '8,2': { kind: 'bulkhead', state: 'closed', jammer: true } } });
  const viaWest = rosterTurn(jam);
  assert.equal(viaWest.patch.doors['8,2'].state, 'closed');
  const west = readMap({ ...jam, ...viaWest.patch });
  assert.ok(membersOf(west, beast.id).some((k) => seen.has(k) && (k.startsWith('1,') || k.endsWith(',4'))), 'into sight down the west corridor');
  assert.equal(west.roster.groups[0].onTable, true);
  // A locked door is forced (a noise), unless the intelligence opens it.
  const locked = readMap({ ...only, doors: { ...doors, '5,4': { kind: 'bulkhead', state: 'jammed' }, '8,2': { kind: 'bulkhead', state: 'jammed' } } });
  assert.match(rosterTurn(locked).report.join(' '), /forcing 1 locked door \(a noise\)/);
  const helped = readMap({ ...locked, ...setIntelligence(locked, { on: true, awake: true }) });
  const tr = rosterTurn(helped);
  assert.doesNotMatch(tr.report.join(' '), /forcing/);
  assert.match(tr.report[0], /^The abominable intelligence opens \d+ doors? toward the party\.$/);
}

// SIGHT: a guard the party walks into view of goes on the table, and the
// roster leaves it be until the GM hands it back.
{
  const quiet = readMap({ ...base, contacts: g.contacts, roster: g.roster, viewpoint: { x: 2, y: 4 } });
  const moved = rosterSees(quiet, { ...quiet, viewpoint: { x: 1, y: 4 } });
  // From 1,4 the party looks up the x = 1 corridor at the Beastmen.
  assert.ok(seenFrom(quiet, { x: 1, y: 4 }).has('1,1'));
  assert.equal(moved.fired.length, 1);
  const grp = moved.map.roster.groups.find((x) => x.id === beast.id);
  assert.deepEqual([grp.state, grp.onTable], ['engaged', true]);
  assert.equal(moved.fired[0].note, 'Comes into sight: put 2 miniatures at 1,1 and 1,2. From here you move them on the table.');
  assert.ok(membersOf(moved.map, beast.id).every((k) => moved.map.contacts[k].state === 'seen'));
  // Seen again, nothing new is said.
  assert.equal(rosterSees(moved.map, { ...moved.map, viewpoint: { x: 1, y: 3 } }).fired.length, 0);
  // The roster does not move what is on the table.
  const t = rosterTurn(moved.map);
  assert.deepEqual(membersOf(readMap({ ...moved.map, ...t.patch }), beast.id), ['1,1', '1,2']);
  // Lost from sight, handed back: hidden again, and after the party.
  const lost = readMap({ ...moved.map, viewpoint: { x: 8, y: 4 } });
  const back = readMap({ ...lost, ...backToHidden(lost, beast.id) });
  const bg = back.roster.groups.find((x) => x.id === beast.id);
  assert.deepEqual([bg.onTable, bg.state, bg.goal], [false, 'hunting', '8,4']);
  assert.ok(membersOf(back, beast.id).every((k) => back.contacts[k].state === 'hidden'));
  const t2 = rosterTurn(back);
  assert.notDeepEqual(membersOf(readMap({ ...back, ...t2.patch }), beast.id), ['1,1', '1,2'], 'tracked again');
  // How a group fights only changes its pace unseen.
  assert.equal(setGroup(moved.map, beast.id, { close: false }).roster.groups.find((x) => x.id === beast.id).close, false);
  assert.equal(placeModels(['3,4']), 'put a miniature at 3,4');
}

// PATROL: a round of rooms, walked at a Half Move.
{
  const two = readMap({ ...base, cols: 18, contacts: { ...g.contacts }, roster: g.roster });
  const p = patrolFor(two, beast.id);
  const grp = p.groups.find((x) => x.id === beast.id);
  assert.equal(grp.state, 'patrol');
  assert.ok(grp.patrol.length >= 2 && grp.patrol[grp.patrol.length - 1] === '1,1', 'and back home');
  const t = rosterTurn(readMap({ ...two, roster: p, viewpoint: null }));
  assert.match(t.report.join(' '), /half move, 3 squares/);
}

// THE GM's HAND: hurt wakes and sends them; let go, the contacts stay, ungrouped.
{
  const h = hurtGroup(m, brood.id);
  assert.equal(h.roster.groups.find((x) => x.id === brood.id).state, 'hunting');
  assert.match(h.roster.groups.find((x) => x.id === brood.id).why, /hurt/);
  const s = setGroupState(m, brood.id, 'asleep');
  assert.equal(s.roster.groups.find((x) => x.id === brood.id).goal, null);
  const r = releaseGroup(m, brood.id);
  assert.equal(r.roster.groups.length, 1);
  assert.equal(r.contacts['14,5'].group, undefined);
  assert.equal(r.contacts['14,5'].name, 'Genestealer brood');
  // A group whose contacts are all gone leaves the roster.
  const empty = readMap({ ...m, contacts: { '1,1': m.contacts['1,1'], '1,2': m.contacts['1,2'] } });
  assert.match(rosterTurn(empty).report.join(' '), /Genestealer brood: none left/);
}

// THE INTELLIGENCE: the doors round the party's room, and a lift every third turn.
{
  const lift = { '15,3': { type: 'stairs', dir: 'up', to: null, label: 'Lift up to the bridge' } };
  let a = readMap({ ...base, contacts: {}, markers: lift, roster: { turn: 0, groups: [], ai: { on: true, awake: true }, log: [] } });
  const t1 = rosterTurn(a);
  a = readMap({ ...a, ...t1.patch });
  assert.equal(a.doors['8,2'].state, 'open', 'no shutting themselves in');
  assert.equal(a.doors['11,5'].state, 'open');
  let calls = 0;
  for (let i = 0; i < AI_CALL_EVERY * (AI_CALLS_MAX + 2); i++) {
    const t = rosterTurn(a);
    if (t.report.some((x) => /calls Lift up to the bridge/.test(x))) calls++;
    a = readMap({ ...a, ...t.patch });
  }
  assert.equal(calls, AI_CALLS_MAX, 'three lifts at most');
  const sent = a.roster.groups.filter((x) => x.name === 'Servitor');
  assert.equal(sent.length, AI_CALLS_MAX);
  // Asleep, it does nothing; off, it cannot be awake.
  assert.equal(setIntelligence(base, { on: false, awake: true }).roster.ai.awake, false);
  const dorm = readMap({ ...base, contacts: {}, markers: lift, roster: { turn: 5, groups: [], ai: { on: true, awake: false }, log: [] } });
  assert.equal(rosterTurn(dorm).patch.doors['8,2'].state, 'closed');
}

// Crawlways are for those that crawl.
{
  const vents = { '4,4': { type: 'vent', label: 'Crawlway', pair: 'd1' }, '13,3': { type: 'vent', label: 'Crawlway', pair: 'd1' } };
  const v = readMap({ ...base, markers: vents, doors: { ...doors, '11,5': { kind: 'bulkhead', state: 'closed', jammer: true } } });
  assert.equal(routeFor(v, '2,4', '14,4'), null, 'shut off by the jammer');
  const r = routeFor(v, '2,4', '14,4', { crawls: true });
  assert.ok(r && r.some((s) => s.k === '13,3' && s.c === 3), 'through the crawlway');
}
assert.equal(rosterTurn(readMap({ cols: 5, rows: 5 })), null);

console.log('hostiles.check: ok');
