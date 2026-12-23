// Self-check for the career advance tables. Run: node src/advances.check.mjs
import assert from 'node:assert/strict';
import {
  CAREER_ADVANCES, CAREERS_WITH_TABLES, advancesFor, baseCareer,
  parsePrereq, unmetCharPrereqs, unmetText, MAX_TABLED_RANK
} from './advances.js';

// eight core careers, five xenos paths, and the Bladedancer archetype
assert.deepEqual(CAREERS_WITH_TABLES.slice().sort(),
  ['Arch-Militant', 'Astropath Transcendent', 'Bladedancer', 'Drukhari Kabalite Warrior',
   'Eldar Corsair', 'Explorator', 'Kroot Mercenary', 'Missionary', 'Navigator',
   'Ork Freebooter', 'Rogue Trader', 'Seneschal', "T'au Fire Warrior", 'Void-Master']);

// Core careers cover ranks 1-4; xenos careers may extend to rank 8.
// Every career must start at rank 1 and cover at least ranks 1-4.
const VALID_TYPES = ['Skill', 'Talent', 'Technique', 'Power', 'Trait'];
for (const [career, ranks] of Object.entries(CAREER_ADVANCES)) {
  const rankNums = Object.keys(ranks).map(Number).sort((a, b) => a - b);
  assert.equal(rankNums[0], 1, career + ': must start at rank 1');
  assert.ok(rankNums.length >= 4, career + ': must have at least 4 ranks');
  // ranks must be consecutive
  for (let i = 1; i < rankNums.length; i++) {
    assert.equal(rankNums[i], rankNums[i - 1] + 1, career + ': ranks must be consecutive');
  }
  for (const [rank, list] of Object.entries(ranks)) {
    assert.ok(list.length, career + ' rank ' + rank + ' is empty');
    for (const a of list) {
      const where = `${career} r${rank} ${a.name}`;
      assert.ok(a.name && typeof a.name === 'string', where + ': name');
      assert.ok(VALID_TYPES.includes(a.type), where + ': type ' + a.type);
      assert.ok(Number.isInteger(a.cost) && a.cost > 0, where + ': cost');
      assert.ok(a.prereq === null || typeof a.prereq === 'string', where + ': prereq');
    }
  }
}

// a career outside the table returns null, distinguishable from a rank with no entries
assert.ok(Array.isArray(advancesFor('Eldar Corsair', 1)), 'Eldar Corsair has a table');
assert.ok(Array.isArray(advancesFor('Ork Freebooter', 1)), 'Ork Freebooter has a table');
assert.ok(Array.isArray(advancesFor('Kroot Mercenary', 1)), 'Kroot Mercenary has a table');
assert.ok(Array.isArray(advancesFor('Drukhari Kabalite Warrior', 1)), 'Drukhari Kabalite Warrior has a table');
assert.ok(Array.isArray(advancesFor("T'au Fire Warrior", 1)), "T'au Fire Warrior has a table");
assert.equal(advancesFor('Ork Weirdboy', 1), null);
assert.ok(Array.isArray(advancesFor('Explorator', 1)));
assert.ok(Array.isArray(advancesFor('Seneschal', 1)));
assert.ok(Array.isArray(advancesFor('Void-Master', 4)));
assert.deepEqual(advancesFor('Explorator', 9), [], 'a rank beyond the table is empty, not null');

// sheets carry alternate ranks and parentheticals, so match the base name
assert.equal(baseCareer('Explorator'), 'Explorator');
assert.equal(baseCareer('Explorator (Alternate Rank: Acolyte of Abraxas)'), 'Explorator');
assert.equal(baseCareer('rogue trader'), 'Rogue Trader');
assert.equal(baseCareer('  Arch-Militant  '), 'Arch-Militant');
assert.equal(baseCareer('Eldar Corsair (Into the Storm Supplement)'), 'Eldar Corsair');
assert.equal(baseCareer('Ork Freebooter'), 'Ork Freebooter');
assert.equal(baseCareer(''), null);
assert.equal(baseCareer(null), null);

// known contents, spot-checked against the tables as given
assert.equal(advancesFor('Explorator', 1).find((a) => a.name === 'Tech-Use').cost, 100);
assert.equal(advancesFor('Explorator', 1).find((a) => a.name === 'Security').cost, 200);
assert.equal(advancesFor('Astropath Transcendent', 2).find((a) => a.name === 'Psy Rating 3').cost, 300);
assert.equal(advancesFor('Arch-Militant', 3).find((a) => a.name === 'Swift Attack').prereq, 'WS 35');
assert.equal(advancesFor('Seneschal', 1).find((a) => a.name === 'Seeker of Lore').cost, 200);
assert.equal(advancesFor('Missionary', 1).find((a) => a.name === 'Pure Faith').cost, 500);
assert.equal(advancesFor('Void-Master', 3).find((a) => a.name === 'Ace Pilot').prereq, 'Ag 40, Pilot');
// the Navigator table introduces a fourth advance type
assert.equal(advancesFor('Navigator', 1).find((a) => a.name === 'Lidless Stare (Novice)').type, 'Power');
assert.equal(MAX_TABLED_RANK, 8);

// prerequisite parsing
assert.deepEqual(parsePrereq('Int 30'), { chars: [{ key: 'int', min: 30 }], others: [], anyOf: false });
assert.deepEqual(parsePrereq('BS 50').chars, [{ key: 'bs', min: 50 }]);
assert.deepEqual(parsePrereq(null), { chars: [], others: [], anyOf: false });

// "A or B" is an alternative, not two requirements
const either = parsePrereq('BS 30 or WS 30');
assert.equal(either.anyOf, true);
assert.deepEqual(either.chars, [{ key: 'bs', min: 30 }, { key: 'ws', min: 30 }]);

// mixed requirements split into checkable and named halves
const mixed = parsePrereq('WP 30, Command');
assert.deepEqual(mixed.chars, [{ key: 'wp', min: 30 }]);
assert.deepEqual(mixed.others, ['Command']);
assert.deepEqual(parsePrereq('Mechanicus Implants').others, ['Mechanicus Implants']);
assert.deepEqual(parsePrereq('Int 30, Fel 30').chars,
  [{ key: 'int', min: 30 }, { key: 'fel', min: 30 }]);

// unmet characteristic requirements
const totals = { ws: 31, bs: 28, s: 30, t: 35, ag: 29, int: 42, per: 33, wp: 30, fel: 24 };
assert.deepEqual(unmetCharPrereqs('Int 30', totals), [], 'Int 42 meets Int 30');
assert.deepEqual(unmetCharPrereqs('Int 50', totals), [{ key: 'int', min: 50 }]);
assert.deepEqual(unmetCharPrereqs('Fel 30', totals), [{ key: 'fel', min: 30 }], 'Fel 24 fails');
// with "or", meeting either is enough
assert.deepEqual(unmetCharPrereqs('BS 30 or WS 30', totals), [],
  'WS 31 satisfies the alternative even though BS 28 does not');
// and when both halves fail, both are reported
assert.equal(unmetCharPrereqs('BS 60 or WS 60', totals).length, 2);
// "or" joins only its neighbours: the rest of the line still has to be met
assert.deepEqual(unmetCharPrereqs('Ag 55, WS 50 or BS 50', { ag: 55, ws: 30, bs: 30 }),
  [{ key: 'ws', min: 50 }, { key: 'bs', min: 50 }], 'Agility alone does not buy True Kin Nightmare');
assert.deepEqual(unmetCharPrereqs('Ag 55, WS 50 or BS 50', { ag: 40, ws: 50, bs: 30 }), [{ key: 'ag', min: 55 }]);
assert.deepEqual(unmetCharPrereqs('Ag 55, WS 50 or BS 50', { ag: 55, ws: 30, bs: 50 }), []);
assert.deepEqual(unmetCharPrereqs('S 50, T 50, BS 50 or WS 50', { s: 50, t: 50, bs: 20, ws: 20 }).length, 2);
assert.deepEqual(unmetCharPrereqs('WS 35 or BS 35, Ag 35', { ws: 20, bs: 20, ag: 35 }).length, 2, 'whichever end of the line the "or" is');
assert.equal(unmetText('Ag 55, WS 50 or BS 50', { ag: 40, ws: 30, bs: 30 }), 'AG 55, WS 50 or BS 50');
assert.equal(unmetText('Ag 55, WS 50 or BS 50', { ag: 55, ws: 50, bs: 30 }), '');
// a named alternative is for a human to confirm, so it never blocks
assert.deepEqual(unmetCharPrereqs('Fel 60 or Peer', totals), []);
// named-only prerequisites are never a characteristic failure
assert.deepEqual(unmetCharPrereqs('Mechanicus Implants', totals), []);
assert.deepEqual(unmetCharPrereqs('Int 30', null), []);

/* --- flattening and purchase eligibility ------------------------------- */

const { allAdvances, advanceStatus } = await import('./advances.js');

const expl = allAdvances('Explorator');
assert.ok(Array.isArray(allAdvances('Eldar Corsair')), 'Eldar Corsair has a table');
assert.ok(Array.isArray(allAdvances('Ork Freebooter')), 'Ork Freebooter has a table');
// every entry carries the rank it came from, and ranks run 1..8 in order
assert.deepEqual([...new Set(expl.map((a) => a.rank))], [1, 2, 3, 4, 5, 6, 7, 8]);
assert.equal(expl.find((a) => a.name === 'Tech-Use').rank, 1);
assert.equal(expl.find((a) => a.name === 'Tech-Use +10').rank, 2);
// alternate ranks resolve to the base career's list
assert.equal(allAdvances('Explorator (Alternate Rank: Acolyte of Abraxas)').length, expl.length);

const techUse = expl.find((a) => a.name === 'Tech-Use');            // r1, 100
const techUse10 = expl.find((a) => a.name === 'Tech-Use +10');      // r2, 200
const knock = expl.find((a) => a.name === 'Technical Knock');       // r1, 200, Int 30
const rich = { rank: 1, remaining: 500, totals: { int: 42 }, owned: [] };

// affordable, in rank, prerequisite met
let st = advanceStatus(techUse, rich);
assert.equal(st.blocked, false);
assert.equal(st.owned, false);

// a table above your rank is unreachable however much XP you hold
st = advanceStatus(techUse10, { ...rich, remaining: 99999 });
assert.equal(st.lockedByRank, true);
assert.equal(st.blocked, true, 'XP cannot buy past your rank');
// and reachable once the rank catches up
assert.equal(advanceStatus(techUse10, { ...rich, rank: 2 }).lockedByRank, false);

// cannot spend XP you do not have
st = advanceStatus(techUse, { ...rich, remaining: 50 });
assert.equal(st.unaffordable, true);
assert.equal(st.blocked, true);
// exactly enough is enough
assert.equal(advanceStatus(techUse, { ...rich, remaining: 100 }).unaffordable, false);

// an unmet characteristic requirement disqualifies
st = advanceStatus(knock, { ...rich, totals: { int: 25 } });
assert.deepEqual(st.unmetChars, [{ key: 'int', min: 30 }]);
assert.equal(st.blocked, true);
assert.equal(advanceStatus(knock, { ...rich, totals: { int: 30 } }).blocked, false,
  'meeting the minimum exactly is enough');

// named prerequisites are surfaced, not enforced
const logis = expl.find((a) => a.name === 'Logis Implant');   // Mechanicus Implants
st = advanceStatus(logis, rich);
assert.deepEqual(st.namedPrereqs, ['Mechanicus Implants']);
assert.equal(st.blocked, false, 'a named prerequisite must not block the purchase');

// an owned advance is never blocked, so it stays removable even when the
// character could no longer afford or qualify for it
st = advanceStatus(techUse10, { rank: 1, remaining: 0, totals: {}, owned: [{ name: 'Tech-Use +10' }] });
assert.equal(st.owned, true);
assert.equal(st.blocked, false, 'owned advances must remain refundable');

const total = Object.values(CAREER_ADVANCES)
  .reduce((n, ranks) => n + Object.values(ranks).reduce((m, l) => m + l.length, 0), 0);
console.log('advances: all checks passed (%d careers, %d advances)',
  CAREERS_WITH_TABLES.length, total);
