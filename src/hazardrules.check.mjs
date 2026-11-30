// Self-check for hazardrules.js. Run: node src/hazardrules.check.mjs
import assert from 'node:assert/strict';
import { HAZARD_RULES, hazardPatches, statOf, hazardPrompt, hazardDice, roundPrompts, promptText } from './hazardrules.js';
import { HAZARD_TYPES } from './battlemap.js';

// Every hazard on the map has a rule.
for (const h of HAZARD_TYPES) assert.ok(HAZARD_RULES[h.id], `a rule for ${h.id}`);

const floor = {};
for (let x = 0; x < 10; x++) for (let y = 0; y < 6; y++) floor[`${x},${y}`] = true;
const map = { cols: 10, rows: 6, floor, hazards: { '1,1': 'fire', '2,1': 'fire', '2,2': 'fire', '6,1': 'fire', '7,4': 'toxic' } };

/* ---- patches ---- */
const ps = hazardPatches(map);
assert.equal(ps.length, 3, 'two fires apart are two patches');
assert.deepEqual(ps.map((p) => [p.type, p.size]), [['fire', 3], ['fire', 1], ['toxic', 1]]);
assert.equal(ps[0].id, 'fire:1,1');
// Painting more of a patch keeps its id.
assert.equal(hazardPatches({ ...map, hazards: { ...map.hazards, '3,2': 'fire' } })[0].id, 'fire:1,1');

/* ---- stats ---- */
assert.equal(statOf({ card: { characteristics: { t: 41 } } }, 't'), 41);
assert.equal(statOf({ toughnessBonus: 4 }, 't'), 45);
assert.equal(statOf({ agilityBonus: 3 }, 'ag'), 35);
assert.equal(statOf({ willpower: 30 }, 'wp'), 30);
assert.equal(statOf({}, 't'), null);

/* ---- prompts ---- */
{
  // Toxic: Difficult T. 45 - 10 = 35; 50 fails; 1d5 = 4 less TB 4 = 0.
  const p = hazardPrompt({ name: 'Ganger', toughnessBonus: 4 }, 'toxic', { d100: 50, damage: [4] });
  assert.equal(p.target, 35); assert.equal(p.passed, false);
  assert.equal(p.damage, 0, 'Toughness Bonus soaks it');
  assert.deepEqual(p.condition, { id: 'fatigued', rounds: null });
  // A weak one takes it.
  assert.equal(hazardPrompt({ toughnessBonus: 2 }, 'toxic', { d100: 90, damage: [5] }).damage, 3);
  // 01-05 always passes, 96-00 always fails.
  assert.equal(hazardPrompt({ toughnessBonus: 1 }, 'radiation', { d100: 3, damage: [9] }).passed, true);
  assert.equal(hazardPrompt({ toughnessBonus: 9 }, 'radiation', { d100: 97, damage: [9] }).passed, false);
  // Armour stops a live conduit, not radiation.
  assert.equal(hazardPrompt({ toughnessBonus: 3, armour: 4, agilityBonus: 1 }, 'electrical', { d100: 80, damage: [10] }).damage, 3);
  assert.equal(hazardPrompt({ toughnessBonus: 3, armour: 4 }, 'radiation', { d100: 80, damage: [10] }).damage, 7);
  // Stunned for one round.
  assert.deepEqual(hazardPrompt({ agilityBonus: 3 }, 'electrical', { d100: 80, damage: [1] }).condition, { id: 'stunned', rounds: 1 });
  // Nothing on file: the GM decides.
  const u = hazardPrompt({ name: 'X' }, 'fire', { d100: 40 });
  assert.equal(u.target, null); assert.equal(u.passed, null);
  assert.equal(hazardPrompt({}, 'nonsense', {}), null);
  // Fire's failure is catching fire, no Wounds of its own.
  const f = hazardPrompt({ card: { characteristics: { ag: 30 } } }, 'fire', { d100: 60 });
  assert.equal(f.passed, false); assert.equal(f.damage, 0); assert.equal(f.condition.id, 'on_fire');
  assert.match(promptText({ ...f, name: 'Kell' }), /Kell in the Fire: Agility failed \(rolled 60 against 30\): on fire\./);
}

/* ---- dice and the round ---- */
{
  let i = 0;
  const seq = [0.495, 0.0, 0.999];
  const rng = () => seq[i++ % seq.length];
  const d = hazardDice('radiation', rng);
  assert.equal(d.d100, 50); assert.deepEqual(d.damage, [1]);
  assert.deepEqual(hazardDice('fire', rng).damage, []);
  const caught = { 'fire:1,1': ['pc:c1', 'npc:n1', 'pc:gone'], 'toxic:9,9': ['pc:c1'] };
  const people = { 'pc:c1': { name: 'Kell', card: { characteristics: { ag: 40 } } }, 'npc:n1': { name: 'Ganger', agilityBonus: 3 } };
  const pr = roundPrompts(map, caught, people, () => 0.5);
  assert.deepEqual(pr.map((x) => x.name), ['Kell', 'Ganger'], 'only those who exist, in patches that exist');
  assert.equal(pr[0].key, 'fire:1,1|pc:c1');
}

console.log('hazardrules ok');

/* ---- every condition a hazard sets is one the ground fight knows ---- */
{
  const { conditionById } = await import('./groundcombat.js');
  for (const [id, r] of Object.entries(HAZARD_RULES)) {
    const c = r.fail && r.fail.condition;
    if (!c) continue;
    assert.ok(conditionById(typeof c === 'string' ? c : c.id), `${id}: ${JSON.stringify(c)}`);
  }
  console.log('hazardrules conditions ok');
}
