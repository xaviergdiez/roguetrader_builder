// Self-check for morale.js. Run: node src/morale.check.mjs
import assert from 'node:assert/strict';
import { moraleDue, moraleTest, markMorale, moraleLine, moraleGmLine, DEFAULT_NERVE } from './morale.js';
import { applyGroundEvent, authorizeGroundEvent } from './groundcombat.js';

const npc = (id, max, damage, extra = {}) => ({ id, name: id, max, damage, conditions: [], ...extra });

// Nobody hurt, nobody due.
assert.deepEqual(moraleDue([npc('a', 10, 0), npc('b', 10, 4)]), []);
assert.deepEqual(moraleDue([]), []);
// Half its Wounds gone: bloodied.
assert.deepEqual(moraleDue([npc('a', 10, 5), npc('b', 10, 0)]), [{ npcId: 'a', name: 'a', reason: 'bloodied' }]);
// Half the side down: everyone still standing tests, for losses (the harder one).
{
  const due = moraleDue([npc('a', 10, 10), npc('b', 10, 6), npc('c', 10, 0)]);
  assert.deepEqual(due.map((d) => [d.npcId, d.reason]), [['b', 'bloodied']], 'one down of three is not half: only the bloodied tests');
  const due2 = moraleDue([npc('a', 10, 10), npc('b', 10, 6), npc('c', 10, 0), npc('d', 8, 8)]);
  assert.deepEqual(due2.map((d) => [d.npcId, d.reason]), [['b', 'losses'], ['c', 'losses']]);
}
// Taken already: not asked again; bloodied still owed after losses.
{
  const due = moraleDue([npc('a', 10, 10), npc('b', 10, 6, { morale: ['losses'] })]);
  assert.deepEqual(due.map((d) => d.reason), ['bloodied']);
  assert.deepEqual(moraleDue([npc('a', 10, 10), npc('b', 10, 6, { morale: ['losses', 'bloodied'] })]), []);
}
// Fanatics, the Fearless, the fleeing and the fallen never come up.
assert.deepEqual(moraleDue([npc('a', 10, 6, { combatRole: 'fanatic' }), npc('b', 10, 6, { fearless: true }),
  npc('c', 10, 6, { conditions: [{ id: 'fleeing', rounds: null }] }), npc('d', 10, 10)]).map((d) => d.npcId), []);

/* ---- the test ---- */
{
  const t = moraleTest({ npc: npc('a', 10, 5, { willpower: 40 }), reason: 'bloodied', roll: 40 });
  assert.equal(t.target, 40); assert.equal(t.holds, true); assert.equal(t.broke, false);
  const l = moraleTest({ npc: npc('a', 10, 5, { willpower: 40 }), reason: 'losses', roll: 35 });
  assert.equal(l.target, 30); assert.equal(l.broke, true, 'losses test at -10');
  const c = moraleTest({ npc: npc('a', 10, 5, { combatRole: 'coward' }), reason: 'losses', roll: 15 });
  assert.equal(c.target, DEFAULT_NERVE - 20, 'a coward without Willpower tests at 30, -10, -10');
  assert.equal(moraleTest({ npc: npc('a', 1, 1, { fearless: true }), reason: 'bloodied', roll: 99 }).skipped, true);
  assert.equal(moraleTest({ npc: npc('a', 1, 1), reason: 'nope', roll: 1 }), null);
  assert.match(moraleLine({ name: 'Gaoler' }, l), /breaks and runs/);
  assert.match(moraleGmLine(l), /Fleeing/);
  assert.doesNotMatch(moraleLine({ name: 'Gaoler' }, l), /\d/, 'the table is not told the numbers');
}

/* ---- marking it ---- */
{
  const n = markMorale(npc('a', 10, 5), { reason: 'bloodied', broke: true });
  assert.deepEqual(n.morale, ['bloodied']);
  assert.equal(n.conditions.filter((c) => c.id === 'fleeing').length, 1);
  const again = markMorale(n, { reason: 'losses', broke: true });
  assert.deepEqual(again.morale, ['bloodied', 'losses']);
  assert.equal(again.conditions.filter((c) => c.id === 'fleeing').length, 1, 'Fleeing once, however often it breaks');
  assert.equal(markMorale(npc('a', 1, 0), { reason: 'x' }).morale, undefined);
}

/* ---- as a ground event ---- */
{
  const combat = { ground: { npcs: [npc('g1', 10, 6)] }, playerVitals: {} };
  const r = applyGroundEvent(combat, { id: 'npc_morale', npcId: 'g1', reason: 'bloodied', broke: true });
  assert.equal(r.unknown, false);
  assert.deepEqual(r.patch.ground.npcs[0].morale, ['bloodied']);
  assert.ok(r.patch.ground.npcs[0].conditions.some((c) => c.id === 'fleeing'));
  assert.equal(applyGroundEvent(combat, { id: 'npc_morale', npcId: 'zz', reason: 'bloodied' }).unknown, true);
  assert.equal(applyGroundEvent(combat, { id: 'npc_morale', npcId: 'g1', reason: 'whim' }).unknown, true);
  assert.equal(authorizeGroundEvent({ id: 'npc_morale' }, { isMember: true }).ok, false, 'the GM rolls a hostile’s nerve');
  assert.equal(authorizeGroundEvent({ id: 'npc_morale' }, { isGm: true }).ok, true);
  // Once taken, it is no longer due.
  assert.deepEqual(moraleDue(r.patch.ground.npcs), []);
}

console.log('morale.check: ok');
