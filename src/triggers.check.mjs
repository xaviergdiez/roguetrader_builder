// Self-check for triggers.js and triggerfire.js. Run: node src/triggers.check.mjs
import assert from 'node:assert/strict';
import {
  TRIGGER_WHEN, readTrigger, readTriggers, newTrigger, triggerAt, paintTrigger, updateTrigger, rearmAll, anyArmed,
  MAX_TRIGGERS, MAX_TRIGGER_CELLS
} from './triggers.js';
import { fireTrigger, springTriggers, springNow } from './triggerfire.js';
import { readMap, cellKey, playDoor, publishMap, rotateMap, expandMap, packMap, visibleExplored } from './battlemap.js';

/* ---- the record ---- */
assert.equal(TRIGGER_WHEN.length, 2);
{
  const t = newTrigger(3);
  assert.match(t.id, /^t[a-z0-9]+$/);
  assert.equal(t.name, 'Trigger 3');
  assert.equal(t.when, 'entered');
  assert.equal(t.armed, true);
  assert.equal(t.once, true, 'a trap goes off once unless it is told otherwise');
}
assert.equal(readTrigger({ id: 'bad' }), null);
{
  const t = readTrigger({ id: 'tabc1', cells: ['1,1', '1,1', 'x', '2,1'], when: 'nope', doors: 'explode', light: 'Dark!', cue: '../x', handout: 'hzz99', note: 'n'.repeat(900) });
  assert.deepEqual(t.cells, ['1,1', '2,1']);
  assert.equal(t.when, 'entered');
  assert.equal(t.doors, '');
  assert.equal(t.light, '');
  assert.equal(t.cue, '');
  assert.equal(t.handout, 'hzz99');
  assert.equal(t.note.length, 600);
}
assert.equal(readTriggers(Array.from({ length: 60 }, (_, i) => ({ id: 'tx' + String(i).padStart(4, '0') }))).length, MAX_TRIGGERS);
assert.equal(readTrigger({ id: 'tabc1', cells: Array.from({ length: 900 }, (_, i) => `${i % 30},${Math.floor(i / 30)}`) }).cells.length, MAX_TRIGGER_CELLS);
{
  let list = [readTrigger({ id: 'taaa1', cells: ['1,1'] }), readTrigger({ id: 'tbbb2', cells: ['5,5'] })];
  list = paintTrigger(list, 'tbbb2', ['1,1', '6,5']);
  assert.deepEqual(list[0].cells, [], 'a square belongs to one trigger at a time');
  assert.deepEqual(list[1].cells, ['5,5', '1,1', '6,5']);
  assert.equal(triggerAt(list, '6,5').id, 'tbbb2');
  list = paintTrigger(list, 'tbbb2', ['5,5'], false);
  assert.deepEqual(list[1].cells, ['1,1', '6,5']);
  list = updateTrigger(list, 'tbbb2', { armed: false, id: 'hijack' });
  assert.equal(list[1].id, 'tbbb2');
  assert.equal(anyArmed([list[1]]), false);
  assert.equal(rearmAll(list).every((t) => t.armed), true);
}

/* ---- a deck: a corridor west, a door, and the ambush room east ---- */
const floor = {};
for (let x = 0; x <= 4; x++) floor[cellKey(x, 2)] = true;          // corridor
for (let x = 6; x <= 10; x++) for (let y = 0; y <= 4; y++) floor[cellKey(x, y)] = true;
floor['5,2'] = true;                                              // the doorway
const base = {
  cols: 12, rows: 6, floor, fog: true, start: { x: 0, y: 2 }, viewpoint: { x: 0, y: 2 },
  explored: { '0,2': true, '1,2': true, '2,2': true, '3,2': true, '4,2': true, '5,2': true },
  doors: { '5,2': { kind: 'bulkhead', state: 'closed' } },
  contacts: { '9,1': { name: 'Cultist', state: 'hidden' }, '9,3': { name: 'Cultist', state: 'hidden' }, '1,2': { name: 'Rat', state: 'hidden' } }
};

// A pressure plate at the corridor's end: stepping on it seals the door ahead and kills the lights.
{
  const plate = readTrigger({ id: 'tplate1', cells: ['4,2'], when: 'entered', doors: 'jammed', light: 'dark', note: 'Click. Awareness (+0).', cue: 'cue-slam' });
  const m = readMap({ ...base, triggers: [plate] });
  // Placing the party anywhere else does nothing.
  assert.deepEqual(springTriggers(m, readMap({ ...m, viewpoint: { x: 3, y: 2 } })).fired, []);
  const s = springTriggers(m, readMap({ ...m, viewpoint: { x: 4, y: 2 } }));
  assert.deepEqual(s.fired, [{ id: 'tplate1', name: '', note: 'Click. Awareness (+0).', cue: 'cue-slam', handout: '' }]);
  assert.equal(s.map.doors['5,2'].state, 'jammed', 'the door ahead is sealed');
  assert.equal(s.map.light['2,2'], 'dark', 'its room goes dark');
  assert.equal(s.map.triggers[0].armed, false, 'and it is spent');
  // Spent, it does not go off again.
  const again = springTriggers(readMap({ ...s.map, viewpoint: { x: 3, y: 2 } }), readMap({ ...s.map, viewpoint: { x: 4, y: 2 } }));
  assert.deepEqual(again.fired, []);
  // Standing still on it is not stepping in again.
  const rearmed = readMap({ ...s.map, triggers: rearmAll(s.map.triggers) });
  assert.deepEqual(springTriggers(rearmed, readMap({ ...rearmed, explored: { ...rearmed.explored } })).fired, []);
}

// The ambush: the moment the room comes into view, the cultists are there.
{
  const ambush = readTrigger({ id: 'tambush', cells: ['8,2'], when: 'seen', contacts: true, reveal: true, noise: 'shot', handout: 'habcd1' });
  const m = readMap({ ...base, triggers: [ambush] });
  // Opening the door brings the room into view.
  const opened = readMap({ ...m, ...playDoor(m, { x: 5, y: 2 }) });
  assert.ok(visibleExplored(opened)['8,2'], 'the room is in view once the door opens');
  const s = springTriggers(m, opened);
  assert.equal(s.fired.length, 1);
  assert.equal(s.fired[0].handout, 'habcd1');
  assert.equal(s.map.contacts['9,1'].state, 'seen', 'what lay in wait is there');
  assert.equal(s.map.contacts['9,3'].state, 'seen');
  assert.equal(s.map.contacts['1,2'].state, 'ping', 'and the shot is heard down the corridor');
  assert.ok(s.map.explored['10,4'], 'the whole room is lit');
  // Switching the fog on is not the party seeing everything at once.
  const dark = readMap({ ...m, fog: false });
  assert.deepEqual(springTriggers(dark, readMap({ ...dark, fog: true, explored: { '8,2': true } })).fired, []);
  // A repeating trigger stays armed.
  const loud = readMap({ ...m, triggers: [{ ...ambush, once: false }] });
  assert.equal(springTriggers(loud, readMap({ ...loud, ...playDoor(loud, { x: 5, y: 2 }) })).map.triggers[0].armed, true);
}

// Set off by hand, and a fire on its own squares.
{
  const t = readTrigger({ id: 'tfire1', cells: ['7,1', '7,2'], hazard: 'fire', armed: false });
  const s = springNow(readMap({ ...base, triggers: [t] }), t);
  assert.equal(s.map.hazards['7,1'], 'fire');
  assert.equal(s.map.hazards['7,2'], 'fire');
  assert.equal(s.fired[0].id, 'tfire1');
}

/* ---- kept with the deck ---- */
{
  const t = readTrigger({ id: 'tkeep1', cells: ['8,2', '9,2'], armed: false });
  const m = readMap({ ...base, triggers: [t] });
  assert.deepEqual(readMap(packMap(m)).triggers, m.triggers, 'through storage');
  assert.equal(readMap(publishMap({ map: m })).triggers[0].armed, true, 'set again when the deck is put on the table');
  const turned = rotateMap(readMap({ ...m, cols: 20, rows: 20 }), 1);
  assert.equal(turned.triggers[0].cells.length, 2);
  assert.ok(turned.triggers[0].cells.every((k) => turned.floor[k]), 'still on the same squares of deck');
  assert.deepEqual(expandMap(m, 8, 6).triggers[0].cells, [], 'cropped with the deck');
}

/* ---- presets ---- */
{
  const { TRIGGER_PRESETS, applyTriggerPreset } = await import('./triggers.js');
  const { HAZARD_TYPES, LIGHTING_PRESETS } = await import('./battlemap.js');
  const { NOISE } = await import('./awareness.js');
  const base = { ...newTrigger(1), cells: ['1,1', '2,1'], armed: false };
  for (const p of TRIGGER_PRESETS) {
    const t = applyTriggerPreset(base, p.id);
    assert.equal(t.id, base.id); assert.deepEqual(t.cells, base.cells, 'squares kept');
    assert.equal(t.name, p.name); assert.equal(t.armed, true);
    // Everything a preset names is something the deck knows.
    if (p.patch.hazard) assert.ok(HAZARD_TYPES.some((h) => h.id === p.patch.hazard), p.id + ' hazard');
    if (p.patch.light) assert.ok(LIGHTING_PRESETS.some((l) => l.id === p.patch.light), p.id + ' light');
    if (p.patch.noise) assert.ok(NOISE.some((n) => n.id === p.patch.noise), p.id + ' noise');
    assert.equal(t.hazard, p.patch.hazard); assert.equal(t.light, p.patch.light); assert.equal(t.noise, p.patch.noise);
    assert.ok(t.note.length > 10);
  }
  assert.equal(applyTriggerPreset(base, 'nope'), base);
}

console.log('triggers OK');

/* ---- event cards ---- */
{
  const { EVENT_PRESETS, applyEventPreset, readChoice, choiceActs, MAX_CHOICES } = await import('./triggers.js');
  const { chooseEvent } = await import('./triggerfire.js');
  assert.ok(EVENT_PRESETS.length >= 5);
  for (const p of EVENT_PRESETS) {
    assert.ok(p.scene && p.choices.length >= 2 && p.choices.length <= MAX_CHOICES, `${p.id} asks something`);
    for (const c of p.choices) assert.ok(readChoice(c).outcome, `${p.id}: ${c.label} leads somewhere`);
  }
  assert.equal(readChoice(null), null);
  assert.equal(readChoice({ label: '' }).label, 'Choice', 'a label being retyped keeps its choice');
  assert.equal(readChoice({ label: 'x', doors: 'explode', light: 'Bad!' }).doors, '');
  assert.equal(choiceActs(readChoice({ label: 'x' })), false);
  assert.equal(choiceActs(readChoice({ label: 'x', doors: 'open' })), true);
  const t0 = newTrigger(1);
  const t = applyEventPreset({ ...t0, cells: ['2,2'] }, 'flickering_cogitator');
  assert.equal(t.choices.length, 3);
  assert.deepEqual(t.cells, ['2,2']);
  assert.equal(t.when, 'entered');
  assert.ok(readTrigger({ ...t, choices: Array(9).fill({ label: 'c' }) }).choices.length === MAX_CHOICES);
  assert.equal(readTrigger({ ...t, scene: 's'.repeat(900) }).scene.length, 500);

  // A room with a door, a hidden contact; the event goes off when the party steps in.
  const floor = {};
  for (let x = 1; x <= 6; x++) for (let y = 1; y <= 3; y++) floor[cellKey(x, y)] = true;
  floor[cellKey(7, 2)] = true; floor[cellKey(8, 2)] = true;
  const ev = applyEventPreset({ ...newTrigger(1), cells: [cellKey(2, 2)] }, 'sealed_reliquary');
  const map = readMap({ cols: 12, rows: 6, floor, doors: { [cellKey(7, 2)]: { kind: 'door', state: 'open' } },
    contacts: { [cellKey(5, 2)]: { name: 'Thing', state: 'hidden' } }, triggers: [ev], fog: true, explored: {}, viewpoint: { x: 8, y: 2 } });
  const s = springTriggers(map, { ...map, viewpoint: { x: 2, y: 2 } });
  assert.equal(s.fired.length, 1);
  const f = s.fired[0];
  assert.ok(f.scene && f.choices.length === 3 && f.cells.length, 'an event card is told with its scene and choices');
  assert.equal(s.map.contacts[cellKey(5, 2)].state, 'hidden', 'going off, an event does nothing but ask');
  // Forcing it open brings out what waits there.
  const forced = chooseEvent(s.map, f, 0);
  assert.equal(forced.map.contacts[cellKey(5, 2)].state, 'seen');
  assert.equal(forced.told.chosen, true);
  assert.match(forced.told.name, /Force it open/);
  // Leaving it changes nothing.
  const left = chooseEvent(s.map, f, 2);
  assert.equal(left.map.contacts[cellKey(5, 2)].state, 'hidden');
  assert.equal(chooseEvent(s.map, f, 9).told, null);
  // A plain trigger is told as before, with no choices.
  const plain = springNow(map, readTrigger({ ...newTrigger(2), cells: [cellKey(2, 2)] }));
  assert.equal(plain.fired[0].choices, undefined);
}
