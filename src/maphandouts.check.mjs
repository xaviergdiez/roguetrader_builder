// Self-check for handouts on the map. Run: node src/maphandouts.check.mjs
import assert from 'node:assert/strict';
import { readMapHandout, readMapHandouts, newMapHandout, handoutsOnDeck, squareName, MAX_MAP_HANDOUTS } from './maphandouts.js';
import { thingsOn, publishMap, readMap, EMPTY_MAP } from './battlemap.js';
import { readMission, redactEndeavour } from './endeavours.js';

/* ---- read, and never trusted ---- */
{
  assert.equal(readMapHandout({ id: 'nope' }), null);
  const h = readMapHandout({
    id: 'mhabc123', kind: 'nonsense', title: 'x'.repeat(200), text: 'The logs.  ',
    image: 'hpic-1', video: '../etc/passwd', audio: 'snd-2', audioName: 'vox.mp3',
    deck: 'deck one!', at: '12,7'
  });
  assert.equal(h.kind, 'dataslate', 'an unknown kind is a data-slate');
  assert.equal(h.title.length, 80);
  assert.equal(h.text, 'The logs.');
  assert.deepEqual([h.image, h.video, h.audio], ['hpic-1', null, 'snd-2'], 'only file ids this browser could hold');
  assert.equal(h.deck, '', 'only a deck id');
  assert.equal(h.at, '12,7');
  assert.equal(readMapHandout({ id: 'mhabc123', at: '-1,4' }).at, '');
  const many = readMapHandouts([...Array.from({ length: 50 }, () => newMapHandout()), { id: 'bad' }]);
  assert.equal(many.length, MAX_MAP_HANDOUTS);
  const one = newMapHandout('vox');
  assert.equal(readMapHandouts([one, one]).length, 1, 'one id once');
  assert.equal(one.kind, 'vox');
  assert.equal(squareName('11,6'), '12, 7', 'counted from one, as the grid is read');
}

/* ---- found by deck and square, across every mission ---- */
{
  const a = { ...newMapHandout(), title: 'Logs', deck: 'd1', at: '3,4' };
  const b = { ...newMapHandout(), title: 'Crate', deck: 'd1', at: '5,5' };
  const c = { ...newMapHandout(), title: 'Elsewhere', deck: 'd2', at: '3,4' };
  const d = { ...newMapHandout(), title: 'Second on the same thing', deck: 'd1', at: '3,4' };
  const untied = { ...newMapHandout(), title: 'Not tied' };
  const ends = [
    { missions: [{ mapHandouts: [a, untied] }, { mapHandouts: [b] }] },
    { missions: [{ mapHandouts: [c, d] }] },
    null, { missions: 'none' }
  ];
  const on = handoutsOnDeck(ends, 'd1');
  assert.deepEqual(Object.keys(on).sort(), ['3,4', '5,5']);
  assert.equal(on['3,4'].title, 'Logs', 'two on one thing: the first written');
  assert.deepEqual(handoutsOnDeck(ends, ''), {});
  assert.deepEqual(Object.keys(handoutsOnDeck(ends, 'd2')), ['3,4']);
}

/* ---- the things on a deck to tie one to ---- */
{
  const map = readMap({
    ...EMPTY_MAP, cols: 20, rows: 12,
    floor: { '2,2': true, '5,1': true, '7,3': true, '9,9': true },
    markers: { '5,1': { type: 'cogitator', state: 'locked' }, '9,9': { type: 'shrine', label: 'Saint Drusus' } },
    cover: { '2,2': 'crates', '7,3': { id: 'low', turn: 90 } }
  });
  assert.deepEqual(thingsOn(map), [
    { at: '5,1', name: 'Cogitator terminal' },
    { at: '2,2', name: 'Cargo crates' },
    { at: '7,3', name: 'Low barrier or railing' },
    { at: '9,9', name: 'Saint Drusus' }
  ], 'markers and cover, named, top to bottom');
  assert.deepEqual(thingsOn(null), []);
}

/* ---- the table's copy of a deck knows which deck it was ---- */
{
  const saved = { id: 'deck-7', name: 'Hold', map: { ...EMPTY_MAP, floor: { '1,1': true } } };
  assert.equal(publishMap(saved).deck, 'deck-7');
  assert.equal(readMap(publishMap(saved)).deck, 'deck-7', 'and keeps it');
  assert.equal(readMap({ ...EMPTY_MAP, deck: '<script>' }).deck, null);
}

/* ---- the GM's, never the table's ---- */
{
  const h = { ...newMapHandout(), title: 'The secret logs', deck: 'd1', at: '1,1' };
  const m = readMission({ name: 'Board the hulk', objectives: [{ text: 'Find the logs' }], mapHandouts: [h] });
  assert.equal(m.mapHandouts.length, 1, 'a mission keeps its handouts on the map');
  assert.equal(readMission({ name: 'Plain' }).mapHandouts, undefined, 'and a plain mission is unchanged');
  const told = redactEndeavour({ missions: [m] });
  assert.equal(told.missions[0].mapHandouts, undefined, 'the table\'s copy carries none of them');
  assert.ok(!JSON.stringify(told).includes('secret logs'));
}

console.log('maphandouts: ok');
