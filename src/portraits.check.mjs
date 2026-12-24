// Self-check for the portrait history's pure half. Run: node src/portraits.check.mjs
import assert from 'node:assert/strict';
import {
  portraitKey, portraitPrefix, atOfKey, dataUrlParts, portraitFileName, overflow, describeEntry, KEEP_PORTRAITS
} from './portraits.js';

/* ---- ids sort in the order the portraits were made ---- */
const k1 = portraitKey('abc', 999);
const k2 = portraitKey('abc', 1_766_500_000_000);
assert.ok(k1.startsWith(portraitPrefix('abc')) && k2.startsWith(portraitPrefix('abc')));
assert.ok(k1 < k2, 'an earlier portrait sorts first, whatever its number of digits');
assert.equal(atOfKey(k2), 1_766_500_000_000);
assert.ok(!portraitKey('abcd', 1).startsWith(portraitPrefix('abc')), 'one line is not a prefix of another');

/* ---- the picture as the endpoint takes it ---- */
assert.deepEqual(dataUrlParts('data:image/jpeg;base64,QUJD'), { mime: 'image/jpeg', image: 'QUJD' });
assert.deepEqual(dataUrlParts('data:image/png;base64,QUJD+/=='), { mime: 'image/png', image: 'QUJD+/==' });
assert.equal(dataUrlParts('https://example.test/a.jpg'), null, 'a link is not a picture to send');
assert.equal(dataUrlParts('data:image/gif;base64,QUJD'), null);
assert.equal(dataUrlParts(null), null);

/* ---- a file name a person can find again ---- */
const at = new Date(2026, 11, 24, 9, 5).getTime();
assert.equal(portraitFileName('Ilsa Vane', at, 'evolved'), 'ilsa-vane-2026-12-24-0905-evolved.jpg');
assert.equal(portraitFileName('  Ëlsa d\'Orrin!! ', at, 'generated', 'image/png'), 'elsa-d-orrin-2026-12-24-0905-generated.png');
assert.equal(portraitFileName('', at, 'nonsense'), 'portrait-2026-12-24-0905.jpg');

/* ---- the history keeps its size, and never lets go of the sheet's ---- */
const keys = Array.from({ length: KEEP_PORTRAITS + 3 }, (_, i) => portraitKey('L', 1000 + i));
assert.deepEqual(overflow(keys), keys.slice(0, 3), 'the oldest three go');
assert.deepEqual(overflow(keys, KEEP_PORTRAITS, keys[0]), keys.slice(1, 4), 'the one on the sheet stays, the next oldest goes');
assert.deepEqual(overflow(keys.slice(0, 5)), [], 'under the limit, nothing goes');

/* ---- what the history shows ---- */
const e = describeEntry({ id: portraitKey('L', at), meta: { how: 'evolved', look: { rank: 5, armour: 'carapace', augmetics: [] } } });
assert.deepEqual(e, { at, how: 'Evolved', caption: 'Rank 5 · Carapace armour' });
assert.deepEqual(describeEntry({ id: portraitKey('L', at) }), { at, how: '', caption: '' }, 'an entry with no meta still shows');

console.log('portraits.js OK');
