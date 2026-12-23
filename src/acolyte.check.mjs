// Self-check for the playable Acolyte.
// Run: node src/acolyte.check.mjs
import assert from 'node:assert/strict';
import {
  ACOLYTE, isAcolyte, ACOLYTE_CHOICES, activeChoices, chosenOptions, openChoices, skillGrants, talentGrants, gearText,
  acolyteAptitudes, acolyteCharTier, knownSkills, acolyteAdvances, canRefund, ourPrereq, SPECIALITIES, DISCIPLINE_CHOICE
} from './acolyte.js';
import { BACKGROUNDS, ROLES, DH_TALENTS } from './dhsource.js';
import { DH_TALENT_TEXT } from './dhtalents.js';
import { parseGear, gearInfo } from './gear.js';
import { CAREER_ADVANCES, advanceStatus, alternateRanksFor } from './advances.js';
import { explainEntry } from './glossary.js';
import { advanceCost, spendableXp, STARTING_XP } from './xp.js';
import { ELITE_ADVANCES } from './elite.js';
import { loreFor } from './lore.js';
import { phraseFor } from '../lib/prompt.js';

const CAREER = { name: ACOLYTE, choices: ACOLYTE_CHOICES };
const [backgrounds, roles] = ACOLYTE_CHOICES.map((c) => c.options);
assert.ok(isAcolyte(CAREER) && isAcolyte(ACOLYTE) && !isAcolyte(null) && !isAcolyte({ name: 'Navigator' }));

/* ---- the choices ---- */
assert.equal(backgrounds.length, BACKGROUNDS.length);
assert.equal(roles.length, ROLES.length);
// Pick the first option of everything, for every pairing: the walk ends, no
// two groups share an id, and every id survives the sheet importer's reading.
const pickFirst = (choices) => {
  for (let i = 0; i < 40; i++) {
    const open = openChoices(CAREER, choices);
    if (!open.length) return choices;
    choices[open[0].id] = open[0].options[0].label;
  }
  throw new Error('never settles');
};
for (const b of backgrounds) {
  for (const r of roles) {
    const choices = pickFirst({ aco_background: b.label, aco_role: r.label });
    const ids = activeChoices(CAREER, choices).map((g) => g.id);
    assert.equal(new Set(ids).size, ids.length, b.label + ' ' + r.label);
    assert.ok(ids.every((id) => /^[a-z0-9_]+$/.test(id)));
    const skills = chosenOptions(CAREER, choices).flatMap((o) => o.skills || []);
    assert.ok(skills.length >= 4 && skills.every((s) => !/choose|undefined|null/.test(s)), b.label);
  }
}
for (const g of activeChoices({ choices: [...backgrounds, ...roles].flatMap((o) => o.choices) })) {
  assert.ok(g.options.length > 1, g.id + ' is a real choice');
  assert.equal(new Set(g.options.map((o) => o.label)).size, g.options.length, g.id + ' has no two options alike');
}
// A choice under an option not picked is not in play, whatever is stored for it.
assert.deepEqual(chosenOptions(CAREER, { aco_arbites_s4: 'Inquiry' }), []);
// Careers from before have flat choices and read as they did.
const flat = { choices: [{ id: 'x', label: 'X', options: [{ label: 'a' }, { label: 'b' }] }] };
assert.deepEqual(chosenOptions(flat, { x: 'b' }), [{ label: 'b' }]);
assert.deepEqual(activeChoices(undefined, {}), []);

/* ---- names ---- */
assert.deepEqual(skillGrants('Stealth'), [['Concealment', 'Silent Move', 'Shadowing']]);
assert.deepEqual(skillGrants('Common Lore (Adeptus Mechanicus)'), [['Common Lore (Machine Cult)']]);
assert.deepEqual(skillGrants('Linguistics (High Gothic)'), [['Literacy', 'Speak Language (High Gothic)']]);
assert.deepEqual(skillGrants('Parry'), [], 'Rogue Trader has no such skill');
assert.equal(skillGrants('Trade (choose)').length, SPECIALITIES.Trade.length);
assert.deepEqual(talentGrants('Weapon Training (Low-Tech, Solid Projectile)'),
  [['Melee Weapon Training (Primitive)', 'Pistol and Basic Weapon Training (Solid Projectile)']]);
// The Sororitas may take Medicae or Parry. With no Parry here, it is Medicae.
assert.ok(backgrounds.find((b) => b.id === 'sororitas').skills.includes('Medicae'));
assert.equal(ourPrereq('Ag 40, Dodge or Parry'), 'Ag 40, Dodge');
assert.equal(ourPrereq(null), null);

/* ---- gear ---- */
assert.equal(gearText([['Hand Flamer', 'Warhammer and Stub Revolver'], '3 doses of Stimm']),
  'Hand Flamer or Warhammer; Stub Revolver (with the Warhammer); Stimm (3 doses).');
for (const b of backgrounds) {
  for (const label of parseGear(b.gear).flat()) assert.ok(gearInfo(label).entry, `${b.label}: ${label} is in the catalogue`);
}

/* ---- aptitudes ---- */
const guardWarrior = { aco_background: 'Imperial Guard', aco_guard_apt: 'Leadership', aco_role: 'Warrior' };
const hive = acolyteAptitudes({ home: 'hive', choices: guardWarrior });
assert.deepEqual(hive.list, ['General', 'Perception', 'Leadership', 'Ballistic Skill', 'Defence', 'Offence', 'Strength', 'Weapon Skill']);
assert.deepEqual(hive.picks, []);
assert.equal(hive.ready, true);
// An Imperial World has none in Dark Heresy, so one is free.
const imperial = acolyteAptitudes({ home: 'imperial', choices: guardWarrior });
assert.equal(imperial.picks.length, 1);
assert.ok(!imperial.picks[0].options.includes('Strength') && imperial.picks[0].options.includes('Agility'));
assert.ok(acolyteAptitudes({ home: 'imperial', choices: { ...guardWarrior, aco_spare_1: 'Agility' } }).list.includes('Agility'));
// A pick that is already held is no pick.
assert.equal(acolyteAptitudes({ home: 'imperial', choices: { ...guardWarrior, aco_spare_1: 'Strength' } }).picks[0].value, '');
// The same Aptitude twice is one and a free one (core p. 79).
const twice = acolyteAptitudes({ home: 'hive', choices: { aco_background: 'Adeptus Arbites', aco_arbites_apt: 'Offence', aco_role: 'Warrior' } });
assert.equal(twice.list.filter((a) => a === 'Offence').length, 1);
assert.equal(twice.picks.length, 1);
assert.match(twice.picks[0].why, /Offence came twice/);
// Two free ones cannot be the same.
const two = acolyteAptitudes({ home: 'imperial', choices: { aco_background: 'Adeptus Arbites', aco_arbites_apt: 'Offence', aco_role: 'Warrior', aco_spare_1: 'Agility', aco_spare_2: 'Agility' } });
assert.deepEqual(two.picks.map((p) => p.value), ['Agility', '']);
// The Mystic is a psyker, once.
const mystic = { aco_background: 'Adeptus Astra Telepathica', aco_telepathica_apt: 'Psyker', aco_role: 'Mystic' };
assert.equal(acolyteAptitudes({ home: 'hive', choices: mystic }).list.filter((a) => a === 'Psyker').length, 1);
assert.equal(acolyteAptitudes({ home: 'hive', choices: {} }).ready, false);
// Every finished Acolyte holds the same number: General, one, one and five, and the Mystic's own.
for (const home of ['hive', 'imperial', 'ork', '']) {
  for (const b of backgrounds) {
    for (const r of roles) {
      const choices = pickFirst({ aco_background: b.label, aco_role: r.label });
      for (let i = 0; i < 9; i++) {
        const p = acolyteAptitudes({ home, choices }).picks.find((x) => !x.value);
        if (p) choices[p.id] = p.options[0];
      }
      assert.equal(acolyteAptitudes({ home, choices }).list.length, r.id === 'mystic' ? 9 : 8, `${home} ${b.label} ${r.label}`);
    }
  }
}

/* ---- the same 500 as everyone ---- */
assert.equal(spendableXp(STARTING_XP.total), 500);
assert.equal(acolyteCharTier(hive.list, 'ws'), 'primary');
assert.equal(acolyteCharTier(hive.list, 'bs'), 'secondary');
assert.equal(acolyteCharTier(hive.list, 'int'), 'tertiary');
assert.equal(advanceCost(acolyteCharTier(hive.list, 'ws'), 'simple'), 100);

/* ---- what is known ---- */
assert.deepEqual(knownSkills(['Common Lore (Machine Cult, Tech) (Int)', 'Awareness (Per)', 'Awareness +10', 'Drive (Skimmer) +20']),
  { 'Common Lore (Machine Cult)': 0, 'Common Lore (Tech)': 0, Awareness: 1, 'Drive (Skimmer)': 2 });

/* ---- the advances ---- */
const rows = acolyteAdvances({ aptitudes: hive.list, skills: ['Awareness', 'Command +20'], talents: ['Resistance (Fear, Cold)', 'Sound Constitution (2)'] });
const get = (n, from = rows) => from.find((a) => a.name === n);
assert.equal(new Set(rows.map((a) => a.name)).size, rows.length, 'no name twice, or buying one would buy both');
assert.ok(rows.every((a) => a.cost > 0 && a.rank >= 1 && ['Skill', 'Talent'].includes(a.type)));
assert.ok(!get('Awareness') && !get('Awareness +20'));
assert.deepEqual([get('Awareness +10').cost, get('Awareness +10').rank], [400, 2], 'one match, second step');
assert.ok(!rows.some((a) => /^Command/.test(a.name)), 'at +20 there is no more to learn');
assert.equal(get('Intimidate').cost, 200);
assert.equal(get('Logic').cost, 300);
assert.ok(!get('Resistance (Fear)') && !get('Resistance (Cold)') && get('Resistance (Heat)'));
assert.equal(get('Swift Attack').rank, 2);
assert.equal(get('Crushing Blow').rank, 4);
assert.equal(get('Crushing Blow').cost, 400, 'both, and third tier');
// A talent of two kinds asks for its own characteristic and no other.
assert.equal(get('Precision Killer (Melee)').prereq, 'WS 40');
assert.equal(get('Precision Killer (Ranged)').prereq, 'BS 40');
assert.equal(get('Two-Weapon Wielder (Melee)').prereq, null);
assert.equal(get('Inescapable Attack (Ranged)').prereq, 'BS 40, Per 35');
assert.equal(get('Constant Vigilance (Perception)').prereq, 'Awareness +10, Per 35');
// Names the book has and this game does not are gone from every requirement.
assert.ok(rows.every((a) => !/Operate|Linguistics|Parry|\+30/.test(a.prereq || '')), 'requirements are in our names');
assert.ok(!get('Enemy') && !rows.some((a) => /^Weapon Training/.test(a.name)));
// Characteristics are asked for as they are of anyone, both halves of the line.
const st = advanceStatus(get('Unarmed Specialist'), { rank: 8, remaining: 9999, totals: { ag: 35, ws: 20 }, owned: [] });
assert.equal(st.unmetText, 'WS 35');
assert.deepEqual(st.namedPrereqs, ['Ambidextrous']);
assert.deepEqual(advanceStatus(get('Mounted Warrior (Melee)'), {}).namedPrereqs, ['Survival +10 or Drive +10 or Pilot +10']);

// Sound Constitution counts up, to twice the Toughness Bonus.
const sound = (talents, t) => acolyteAdvances({ talents, totals: { t } }).filter((a) => /^Sound/.test(a.name)).map((a) => a.name);
assert.deepEqual(sound([], 35), ['Sound Constitution']);
assert.deepEqual(sound(['Sound Constitution'], 35), ['Sound Constitution (2)']);
assert.deepEqual(sound(Array.from({ length: 6 }, (_, i) => (i ? `Sound Constitution (${i + 1})` : 'Sound Constitution')), 35), []);

/* ---- psykers ---- */
assert.ok(!rows.some((a) => a.psychic || /Psy rating/i.test(a.prereq || '')), 'nothing for a psyker unless you are one');
const seer = chosenOptions(CAREER, { ...mystic, [DISCIPLINE_CHOICE]: 'Telepathy' }).flatMap((o) => o.talents || []);
assert.ok(seer.includes('Psy Rating 1') && seer.includes('Psychic Discipline (Telepathy)'));
const psy = acolyteAdvances({ talents: seer, powers: ['Mind Link'] });
assert.ok(get('Psy Rating 2', psy) && !get('Psy Rating 3', psy) && !get('Psy Rating 1', psy));
// At the Astropath's own prices.
const table = Object.values(CAREER_ADVANCES['Astropath Transcendent']).flat();
for (const n of ['Psy Rating 2', 'Compel', 'Psychic Scream']) assert.equal(get(n, psy).cost, table.find((a) => a.name === n).cost, n);
assert.ok(!get('Mind Link', psy) && !get('Scrying', psy), 'neither what you have nor another discipline');
assert.ok(!get('Psychic Discipline (Divination)', psy));
assert.ok(get('Psychic Discipline (Divination)', acolyteAdvances({ talents: [...seer, 'Psy Rating 2', 'Psy Rating 3'] })));

/* ---- handing back ---- */
const own = (...names) => names.map((name) => ({ name }));
assert.equal(canRefund('Dodge', own('Dodge', 'Dodge +10')), false);
assert.equal(canRefund('Dodge +10', own('Dodge', 'Dodge +10')), true);
assert.equal(canRefund('Dodge', own('Dodge', 'Dodge +20')), false);
assert.equal(canRefund('Sound Constitution', own('Sound Constitution', 'Sound Constitution (2)')), false);
assert.equal(canRefund('Sound Constitution (2)', own('Sound Constitution', 'Sound Constitution (2)')), true);
assert.equal(canRefund('Psy Rating 2', own('Psy Rating 2', 'Psy Rating 3')), false);
assert.equal(canRefund('Psychic Discipline (Telepathy)', own('Compel')), false);
assert.equal(canRefund('Jaded', own('Jaded')), true);

/* ---- a line on the sheet for each ---- */
const ours = new Set(Object.values(CAREER_ADVANCES).flatMap((r) => Object.values(r).flat()).map((a) => a.name.replace(/ \(.*/, '')));
for (const a of [...rows, ...psy].filter((x) => x.type === 'Talent')) {
  const base = a.name.replace(/ \(.*/, '').replace(/ \d$/, '');
  assert.ok(explainEntry(a.name).body || ours.has(base) || ours.has(base + ' 1'), a.name + ' has a line, or is Rogue Trader’s own');
}
const printed = new Set(DH_TALENTS.map((t) => t.name).concat('Assassin\u2019s Strike'));
for (const n of Object.keys(DH_TALENT_TEXT)) assert.ok(printed.has(n), n + ' is a talent in the books');

/* ---- the road to the rosette ---- */
assert.ok(alternateRanksFor(ACOLYTE).some((r) => r.name === 'Legate Investigator'));
assert.ok(ELITE_ADVANCES.filter((e) => e.inquisition && e.careers.length).every((e) => e.careers.includes(ACOLYTE)));
assert.match(loreFor('career', ACOLYTE), /Inquisitor/);
assert.match(phraseFor('career', ACOLYTE), /Acolyte/);

console.log('acolyte: ok');
