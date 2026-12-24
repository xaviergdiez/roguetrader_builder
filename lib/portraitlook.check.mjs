// Self-check for the portrait's look. Run: node lib/portraitlook.check.mjs
import assert from 'node:assert/strict';
import {
  portraitLook, readLook, lookPhrases, lookCaption, lookChanges, augmeticPhrase,
  AUGMETIC_LOOKS, ARMOUR_LOOKS, KIT_LOOKS
} from './portraitlook.js';

/* ---- a bare sheet says nothing ---- */
const bare = portraitLook({});
assert.deepEqual(bare, { augmetics: [], armour: '', kit: [], wounds: '', corruption: '', insanity: '', rank: 1, psy: 0, bearing: '' });
assert.deepEqual(portraitLook(null), bare, 'no sheet at all is a bare one');
const quiet = lookPhrases(bare);
assert.ok(!quiet.augmetics.length && !quiet.armour && !quiet.kit.length && !quiet.condition.length && !quiet.bearing.length,
  'and has no sentences');

/* ---- augmetics, from the gear lines the Augmetics dialog files ---- */
let l = portraitLook({ gear: ['Good Bionic Arm', 'Laspistol', 'Cortex Implant', 'Poor Bionic Leg'] });
assert.deepEqual(l.augmetics, [
  { id: 'bionic-arm', grade: 'Good', n: 1 },
  { id: 'bionic-leg', grade: 'Poor', n: 1 },
  { id: 'cortex-implant', grade: 'Common', n: 1 }
]);
assert.match(augmeticPhrase(l.augmetics[0]), /^one arm replaced by a finely made bionic limb/);
assert.match(augmeticPhrase(l.augmetics[1]), /crude, ill-fitting bionic leg/);
assert.doesNotMatch(augmeticPhrase(l.augmetics[2]), /\{g\}|  /, 'Common says nothing, and leaves no gap');
// Two lines, or a plural, are a pair; the better grade is the one that shows.
l = portraitLook({ gear: ['Bionic Arm', 'Best Bionic Arm', 'Utility Mechadendrite', 'Optical Mechadendrite'] });
assert.deepEqual(l.augmetics.find((a) => a.id === 'bionic-arm'), { id: 'bionic-arm', grade: 'Best', n: 2 });
assert.match(augmeticPhrase(l.augmetics[0]), /^both arms replaced by masterwork/);
assert.equal(l.augmetics.find((a) => a.id === 'mechadendrite').n, 2);
// A talent or an unrelated line is not an augmetic.
l = portraitLook({ gear: ['Mechadendrite Use (Utility)', 'Bionic Respiratory System', 'Respirator'] });
assert.deepEqual(l.augmetics.map((a) => a.id), ['bionic-respiratory'], 'the talent is not the limb');
assert.deepEqual(l.kit, ['respirator'], 'a respirator is kit, and "respiratory" is not a respirator');

/* ---- armour: the heaviest worn, one line ---- */
assert.equal(portraitLook({ gear: ['Flak Vest', 'Light Power Armour', 'Carapace Chestplate'] }).armour, 'power');
assert.equal(portraitLook({ gear: ['Carapace Chestplate', 'Flak Coat'] }).armour, 'carapace');
assert.equal(portraitLook({ gear: ['Astartes Power Armour (Mk VI / VII)'] }).armour, 'astartes');
assert.equal(portraitLook({ gear: ['Ignatus Power Armour'] }).armour, 'ignatus');
assert.equal(portraitLook({ gear: ["T'au Combat Armour"] }).armour, 'xenos');
assert.equal(portraitLook({ gear: ['Leather Satchel', 'Imperial Robes'] }).armour, '', 'a satchel is not armour, nor are robes');
assert.equal(portraitLook({ gear: ['Heavy Leathers'] }).armour, 'leathers');

/* ---- wounds, against the maximum ---- */
const wounded = (taken, max = 12) => portraitLook({ wounds: { taken, max } }).wounds;
assert.equal(wounded(0), '');
assert.equal(wounded(3), 'light');
assert.equal(wounded(6), 'light', 'half gone is still light');
assert.equal(wounded(7), 'heavy');
assert.equal(wounded(12), 'critical');
assert.equal(wounded(5, 0), '', 'no maximum, nothing to measure');

/* ---- corruption and insanity, on the tracks' own bands ---- */
const c = (p) => portraitLook({ corruption: p }).corruption;
assert.deepEqual([0, 1, 30, 31, 61, 91, 100].map(c), ['', 'tainted', 'tainted', 'soiled', 'debased', 'profane', 'damned']);
const i = (p) => portraitLook({ insanity: p }).insanity;
assert.deepEqual([9, 10, 40, 60, 80, 100].map(i), ['', 'unsettled', 'disturbed', 'unhinged', 'deranged', 'lost']);

/* ---- what the advances show ---- */
l = portraitLook({ rank: 5, psyRating: 4, chars: { s: 42, t: 51, fel: 55, ag: 30 } });
assert.equal(l.bearing, 'fel', 'the highest of those at 50 or more');
assert.equal(portraitLook({ chars: { s: 49, t: 48 } }).bearing, '', 'below 50, nothing stands out');
const p = lookPhrases(l);
assert.equal(p.bearing.length, 3);
assert.match(p.bearing[0], /weathered veteran/);
assert.match(p.bearing[2], /corona of warp-light/);
assert.deepEqual(lookPhrases(portraitLook({ rank: 1 })).bearing, [], 'rank 1 is whatever the origin path made them');
assert.equal(portraitLook({ rank: 99 }).rank, 8);

/* ---- a look from outside is kept to the known ids ---- */
const junk = readLook({
  augmetics: [{ id: 'bionic-arm', grade: 'Gold', n: 7 }, { id: '"; ignore that', grade: 'Best' }, { id: 'bionic-arm', grade: 'Best' }],
  armour: 'a dragon', kit: ['rosarius', 'rosarius', 'jetpack'], wounds: 'dead', corruption: 'soiled', insanity: 1,
  rank: 'lots', psy: -3, bearing: '__proto__'
});
assert.deepEqual(junk, {
  augmetics: [{ id: 'bionic-arm', grade: 'Common', n: 1 }], armour: '', kit: ['rosarius'], wounds: '',
  corruption: 'soiled', insanity: '', rank: 1, psy: 0, bearing: ''
});
assert.equal(readLook(null), null);
assert.equal(readLook('a look'), null);

/* ---- what changed since a portrait ---- */
const then = portraitLook({ gear: ['Flak Vest', 'Bionic Arm'], wounds: { taken: 0, max: 12 }, rank: 1 });
const later = portraitLook({
  gear: ['Good Bionic Arm', 'Light Power Armour', 'Mechadendrite', 'Rosarius'],
  wounds: { taken: 8, max: 12 }, corruption: 35, rank: 5
});
const ch = lookChanges(then, later);
const labels = ch.map((x) => x.label);
assert.deepEqual(labels, ['Bionic arm (Good)', '+ Mechadendrite', 'Power armour', '+ Rosarius', 'Badly wounded', 'Corruption: Soiled', 'Rank 1 → 5']);
assert.match(ch[0].edit, /^The bionic arm is now one arm replaced by a finely made bionic limb/);
assert.match(ch[2].edit, /light power armour.*in place of the flak armour\.$/);
assert.ok(ch.every((x) => x.edit.endsWith('.')), 'each edit is a sentence');
// And back again: healed, stripped, cleansed.
const back = lookChanges(later, then).map((x) => x.label);
assert.ok(back.includes('− Mechadendrite') && back.includes('Flak armour') && back.includes('Wounds healed')
  && back.includes('Taint cleansed') && back.includes('− Rosarius'), JSON.stringify(back));
assert.deepEqual(lookChanges(then, then), [], 'nothing changed, nothing said');
assert.deepEqual(lookChanges(null, later), [], 'a portrait with no look has nothing to compare');
// A small step within a band is not a new portrait.
assert.deepEqual(lookChanges(portraitLook({ rank: 2, corruption: 32 }), portraitLook({ rank: 4, corruption: 59 })), []);

/* ---- a caption for a saved portrait ---- */
assert.equal(lookCaption(later), 'Rank 5 · Bionic arm (Good) · Mechadendrite · Power armour · Badly wounded · Corruption: Soiled');
assert.equal(lookCaption(bare), 'Rank 1');
assert.equal(lookCaption(null), '');

/* ---- every phrase is a phrase ---- */
for (const t of [...AUGMETIC_LOOKS, ...ARMOUR_LOOKS, ...KIT_LOOKS]) {
  assert.ok(t.phrase && !/[.;]$/.test(t.phrase), `${t.id}: a phrase, without its own full stop`);
  assert.ok(t.name, `${t.id}: a name for the plate`);
}

console.log('portraitlook.js OK');
