// Self-check for the saved-work file the error screen offers. Run: node src/recovery.check.mjs
import assert from 'node:assert/strict';
import { savedWork, savedWorkName, errorLine, SAVED_PREFIX } from './recovery.js';

const fake = (entries, { throwOn = [] } = {}) => {
  const ks = Object.keys(entries);
  return {
    get length() { return ks.length; },
    key: (i) => ks[i] ?? null,
    getItem: (k) => { if (throwOn.includes(k)) throw new Error('blocked'); return entries[k] ?? null; }
  };
};

// only this app's keys, and their values as stored
const work = savedWork(fake({ 'rt:current': '{"a":1}', 'rt:chars': '[]', 'theme': 'dark', 'other:x': '1' }), Date.UTC(2026, 10, 3));
assert.deepEqual(work.keys, { 'rt:current': '{"a":1}', 'rt:chars': '[]' });
assert.equal(work.app, 'roguetrader-builder');
assert.equal(work.savedAt, '2026-11-03T00:00:00.000Z');
assert.equal(SAVED_PREFIX, 'rt:');

// one key that cannot be read does not cost the others
assert.deepEqual(savedWork(fake({ 'rt:a': '1', 'rt:b': '2' }, { throwOn: ['rt:a'] })).keys, { 'rt:b': '2' });
// storage that throws altogether gives an empty file, not an error inside the error screen
assert.deepEqual(savedWork({ get length() { throw new Error('denied'); } }).keys, {});
assert.deepEqual(savedWork(fake({})).keys, {});

assert.equal(savedWorkName(Date.UTC(2026, 10, 3, 15)), 'roguetrader-saved-work-2026-11-03.json');

assert.equal(errorLine(new TypeError('x.map is not a function')), 'x.map is not a function');
assert.equal(errorLine('plain'), 'plain');
assert.equal(errorLine(null), 'unknown error');
assert.equal(errorLine(new Error('a\n  b')).includes('\n'), false);
assert.equal(errorLine(new Error('z'.repeat(500))).length, 200);

// A page older than the app: the error each browser gives when a screen's code is gone.
import('./recovery.js').then(async ({ isCodeFetchError, entryScript, newerAppThan }) => {
  assert.ok(isCodeFetchError(new TypeError('Importing a module script failed.')), 'Safari');
  assert.ok(isCodeFetchError(new TypeError('Failed to fetch dynamically imported module: https://x/assets/BattleMap-Cqtv9aCn.js')), 'Chrome');
  assert.ok(isCodeFetchError(new TypeError('error loading dynamically imported module: https://x/assets/a.js')), 'Firefox');
  assert.ok(isCodeFetchError(new Error('Unable to preload CSS for /assets/a.css')), 'a stylesheet');
  assert.ok(!isCodeFetchError(new TypeError("Cannot read properties of undefined (reading 'map')")), 'a bug is not a stale page');
  assert.ok(!isCodeFetchError(null));

  // The entry the page was built with, out of its HTML or its script addresses.
  assert.equal(entryScript('<script type="module" crossorigin src="/assets/index-DyADHC0V.js"></script>'), 'assets/index-DyADHC0V.js');
  assert.equal(entryScript('https://rogue.mythwired.com/assets/index-C6Qy2Y1C.js /assets/vendor-x.js'), 'assets/index-C6Qy2Y1C.js');
  assert.equal(entryScript('<script type="module" src="/src/main.jsx"></script>'), null, 'the dev server has none');

  const page = (name) => async () => `<html><script type="module" src="/assets/${name}"></script></html>`;
  assert.equal(await newerAppThan('assets/index-C6Qy2Y1C.js', page('index-DyADHC0V.js')), true, 'published again since: reload');
  assert.equal(await newerAppThan('assets/index-DyADHC0V.js', page('index-DyADHC0V.js')), false, 'the same app: not that');
  assert.equal(await newerAppThan('assets/index-C6Qy2Y1C.js', async () => { throw new Error('offline'); }), null, 'offline: cannot tell');
  assert.equal(await newerAppThan('assets/index-C6Qy2Y1C.js', async () => '<html>maintenance</html>'), null, 'a page with no app: cannot tell');
  assert.equal(await newerAppThan(null, page('index-DyADHC0V.js')), null, 'the dev server: cannot tell');
  console.log('recovery: all checks passed');
}).catch((e) => { console.error(e); process.exit(1); });
