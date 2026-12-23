// Self-check for the Dark Heresy 2 data and its conversions. Run: node src/dhsource.check.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as DH from './dhsource.js';
import { CHAR_ADVANCE_COST, ADVANCE_LEVELS, advanceCost } from './xp.js';

const CHARS = Object.keys(DH.CHAR_APTITUDES);
const unique = (list, what) => assert.equal(new Set(list).size, list.length, `${what} are unique`);

/* ---- what was parsed is all there ---- */
assert.equal(DH.DH_HOME_WORLDS.length, 15, 'six core worlds and nine from the Enemies books');
assert.equal(DH.BACKGROUNDS.length, 13, 'seven core backgrounds and six more');
assert.equal(DH.ROLES.length, 12, 'eight core roles and four more');
assert.equal(DH.ELITES.length, 5);
assert.equal(DH.DH_TALENTS.length, 122);
assert.equal(DH.DH_POWERS.length, 76);
for (const [list, what] of [[DH.DH_HOME_WORLDS, 'worlds'], [DH.BACKGROUNDS, 'backgrounds'], [DH.ROLES, 'roles'], [DH.ELITES, 'elites']]) unique(list.map((x) => x.id), what);
unique(DH.DH_TALENTS.map((t) => t.name), 'talents');
unique(DH.DH_POWERS.map((p) => p.name), 'powers');

// every entry says where it is from
for (const e of [...DH.DH_HOME_WORLDS, ...DH.BACKGROUNDS, ...DH.ROLES, ...DH.ELITES, ...DH.ELITES.flatMap((x) => x.talents),
  ...DH.DH_TALENTS, ...DH.DH_POWERS, ...DH.DH_ADVERSARIES, ...DH.ORDO_ARMOURY]) {
  assert.ok(DH.DH_BOOKS[e.book], `${e.name} names its book`);
  assert.ok(Number.isInteger(e.page) && e.page > 0, `${e.name} has a page`);
}
assert.equal(DH.pdfPage('core', 32), 33, 'the core PDF opens a page late');
assert.equal(DH.pdfPage('gmkit', 23), 23, 'the Game Master’s Kit does not');

/* ---- names resolve ---- */
const apt = new Set(DH.APTITUDES);
const flat = (list) => list.flat();
for (const w of DH.DH_HOME_WORLDS) {
  assert.ok(apt.has(w.aptitude), `${w.name} gives a real aptitude`);
  for (const k of [...w.up, ...w.down]) assert.ok(CHARS.includes(k), `${w.name} moves a real characteristic`);
}
for (const b of DH.BACKGROUNDS) {
  assert.equal(b.aptitude.length, 2, `${b.name} offers two aptitudes`);
  for (const a of b.aptitude) assert.ok(apt.has(a), `${b.name}: ${a}`);
  for (const s of flat(b.skills)) assert.ok(DH.SKILL_MAP[s.replace(/ \(.*\)$/, '')], `${b.name}: ${s} maps to this app’s skills`);
}
for (const r of DH.ROLES) {
  assert.equal(r.aptitudes.length, 5, `${r.name} has five aptitudes`);
  for (const a of flat(r.aptitudes)) assert.ok(apt.has(a), `${r.name}: ${a}`);
  assert.equal(r.talents.length, 2, `${r.name} offers two talents`);
  if (r.auto) assert.ok(CHARS.includes(r.auto.by));
}
const known = new Set([...DH.DH_TALENTS, ...DH.ELITES.flatMap((e) => e.talents)].map((t) => t.name));
for (const t of [...DH.DH_TALENTS, ...DH.ELITES.flatMap((e) => e.talents)]) {
  assert.ok([1, 2, 3].includes(t.tier), t.name);
  assert.ok(t.aptitudes.length >= 1 && t.aptitudes.length <= 2, t.name);
  for (const a of t.aptitudes.flatMap((x) => x.split(' or '))) assert.ok(apt.has(a), `${t.name}: ${a}`);
}
for (const r of DH.ROLES) for (const t of r.talents) assert.ok(known.has(t.replace(/ \(.*\)$/, '')), `${r.name}: ${t} is in the talent list`);

/* ---- prices: DH2's table and this app's are the same table ---- */
['tertiary', 'secondary', 'primary'].forEach((tier, m) => {
  assert.equal(DH.TIER_BY_MATCHES[m], tier);
  assert.deepEqual(ADVANCE_LEVELS.map((l) => CHAR_ADVANCE_COST[tier][l]), DH.DH_CHAR_COST[m].slice(0, 4), `${m} matching aptitudes cost what ${tier} costs`);
});
{
  const { list, spare } = DH.aptitudesOf({ world: 'hive', background: 'arbites', role: 'seeker' });
  assert.deepEqual([...list].sort(), ['Fellowship', 'General', 'Intelligence', 'Offence', 'Perception', 'Social', 'Tech']);
  assert.equal(spare, 1, 'Perception came twice, so one characteristic aptitude is still to choose');
  assert.equal(DH.charTier(list, 'fel'), 'primary');
  assert.equal(DH.charTier(list, 'per'), 'secondary');
  assert.equal(DH.charTier(list, 'ag'), 'tertiary');
  assert.equal(advanceCost(DH.charTier(list, 'fel'), 'simple'), 100);
  assert.equal(DH.skillCost(list, 'Inquiry', 1), 100);
  assert.equal(DH.skillCost(list, 'Scrutiny', 1), 100, 'General counts for everybody');
  assert.equal(DH.skillCost(list, 'Dodge', 4), 1200);
  assert.equal(DH.talentCost(list, DH.DH_TALENTS.find((t) => t.name === 'Keen Intuition')), 200);
}
assert.equal(DH.matches(['Ballistic Skill'], ['Weapon Skill or Ballistic Skill', 'Finesse']), 1);
assert.ok(DH.aptitudesOf({ world: 'hive', background: 'arbites', role: 'seeker', picks: { background: 'Defence' } }).list.includes('Defence'));

/* ---- home worlds ---- */
// A "+" is 3d10 keeping two: worth 2.475 on average, and 3 is the nearest step this app has.
{
  let sum = 0;
  for (let a = 1; a <= 10; a++) for (let b = 1; b <= 10; b++) for (let c = 1; c <= 10; c++) sum += a + b + c - Math.min(a, b, c);
  assert.equal(Math.round((sum / 1000 - 11) * 1000) / 1000, 2.475);
}
assert.deepEqual(DH.worldToRt(DH.worldById('shrine')), {
  id: 'shrine', name: 'Shrine World', mods: { fel: 3, wp: 3, per: -3 }, woundFlat: 0, woundText: '2 × Toughness Bonus + 1d5',
  fateTable: [[5, 3], [10, 4]], traits: ['Faith in the Creed: When you spend a Fate Point roll 1d10: on a 1 it is not lost.']
});
// The Wounds rule against the app's own worlds: right for death, void, forge and hive, and two high for the nobles.
{
  const jsx = readFileSync(new URL('./RogueTraderBuilder.jsx', import.meta.url), 'utf8');
  const homes = jsx.slice(jsx.indexOf('const HOME_WORLDS'), jsx.indexOf('const BIRTHRIGHTS'));
  const mine = (id) => { const at = homes.indexOf(`id: '${id}'`); assert.ok(at > 0, `the app still has ${id}`); return homes.slice(at).match(/woundText: '([^']+)'/)[1]; };
  const shared = DH.DH_HOME_WORLDS.filter((w) => w.have);
  assert.equal(shared.length, 5);
  assert.deepEqual(shared.filter((w) => DH.worldToRt(w).woundText !== mine(w.have)).map((w) => w.id), ['highborn']);
}
for (const w of DH.DH_HOME_WORLDS) { const t = DH.worldToRt(w).fateTable; assert.ok(t[0][0] >= 1 && t[0][0] < 10 && t[1][1] === t[0][1] + 1, w.name); }

/* ---- Subtlety ---- */
assert.equal(DH.subtletyToTrack(50), 5); assert.equal(DH.subtletyToTrack(100), 10); assert.equal(DH.subtletyToTrack(0), 1);
assert.equal(DH.subtletyModifier({ subtlety: 70, roll: 40, favours: 'subtle' }), 20);
assert.equal(DH.subtletyModifier({ subtlety: 70, roll: 40, favours: 'overt' }), -20);
assert.equal(DH.subtletyModifier({ subtlety: 20, roll: 40, favours: 'overt' }), 20);
assert.equal(DH.subtletyOnArrival(80, 11), 69); assert.equal(DH.subtletyOnArrival(55, 11), 50); assert.equal(DH.subtletyOnArrival(45, 11), 50);

/* ---- Inquests ---- */
assert.deepEqual(DH.inquestStatus({ scope: 'majoris', points: 350 }), { marks: [300, 600, 900], reached: 1, next: 250, complete: false });
assert.equal(DH.inquestStatus({ scope: 'minoris', points: 600 }).complete, true);
assert.equal(DH.cluePoints({ weight: 'major', degrees: 3, lead: true }), 155);
assert.equal(DH.cluePoints({ weight: 'minor', degrees: -2 }), 30);
assert.equal(DH.inquestReward({ scope: 'majoris', points: 1500 }), 7, '5, and 1 for each full 300 over');
assert.equal(DH.inquestReward({ scope: 'extremis', points: 9000 }), 10, 'three extra at most');
assert.equal(DH.inquestReward({ scope: 'majoris', points: 900, achieved: false }), 2);
assert.equal(DH.inquestReward({ scope: 'majoris', points: 550 }), -2);
assert.equal(DH.COMPLICATIONS.length, 10);

/* ---- Explications and exorcism ---- */
assert.deepEqual(DH.explicationStep({ total: 3, success: true, degrees: 4 }), { total: 7, breakthrough: true });
assert.deepEqual(DH.explicationStep({ total: 3, success: false, degrees: 6, intBonus: 4 }), { total: 1, breakthrough: false });
assert.equal(DH.exorcismNeeds({ daemonWpBonus: 5, corruption: 42 }), 10, 'more than 5 + 4');
assert.equal(DH.exorcismModifier({ ids: ['sacred', 'name'], loreDegrees: 2 }), 20);

console.log('dhsource: ok');
