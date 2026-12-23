/* The Acolyte: an Inquisitor's agent, playable beside the Rogue Trader careers.

   Where a career has a fixed table, an Acolyte is a Background and a Role, and
   the two between them give the character Aptitudes. What an advance costs is
   how many of its two Aptitudes the character holds. The book is Dark Heresy 2
   (dhsource.js has it, with pages); the names, the ranks and the XP are this
   game's, so an Acolyte starts on the same 500 XP and climbs the same ladder
   as everyone else at the table.

   Three things are rulings of this table, not of either book:
     ranks     Dark Heresy has none. A Skill is open at Rank I, its +10 at II and
               its +20 at III; a Talent of Tier 1, 2, 3 at Rank I, II, IV.
     skills    One Dark Heresy skill can be several here (Stealth is Concealment,
               Silent Move and Shadowing). A background teaches them all; bought
               later, each is bought for itself.
     psykers   Psy Rating and Techniques are Rogue Trader's own, at the prices
               and ranks the Astropath's table prints.

   Pure: see acolyte.check.mjs. */

import {
  BACKGROUNDS, ROLES, SKILL_MAP, CHAR_APTITUDES, DH_TALENTS,
  matches, skillCost, talentCost, worldById, DH_HOME_WORLDS, cite
} from './dhsource.js';
import { allAdvances } from './advances.js';
import { DISCIPLINES } from './psychic.js';

export const ACOLYTE = 'Acolyte';
export const isAcolyte = (career) => !!career && (career.name || career) === ACOLYTE;

/* -------------------------------- choices -------------------------------- */

// An option may carry choices of its own. These are the groups in play: each
// of the item's, and under the option picked, that option's.
export function activeChoices(item, choices = {}) {
  const out = [];
  for (const group of (item && item.choices) || []) {
    out.push(group);
    const on = group.options.find((o) => o.label === choices[group.id]);
    if (on && on.choices) out.push(...activeChoices(on, choices));
  }
  return out;
}

// The options picked, in order, and the groups still waiting on a pick.
export const chosenOptions = (item, choices = {}) => activeChoices(item, choices)
  .map((g) => g.options.find((o) => o.label === choices[g.id])).filter(Boolean);
export const openChoices = (item, choices = {}) => activeChoices(item, choices)
  .filter((g) => !g.options.some((o) => o.label === choices[g.id]));

/* ------------------------------ names, theirs to ours ------------------------------ */

const TRADES = ['Archaeologist', 'Armourer', 'Astrographer', 'Chymist', 'Cook', 'Cryptographer', 'Explorator', 'Linguist',
  'Loremancer', 'Morticator', 'Performancer', 'Prospector', 'Scrimshawer', 'Sculptor', 'Shipwright', 'Soothsayer',
  'Technomat', 'Voidfarer'];
export const SPECIALITIES = {
  'Common Lore': ['Adepta Sororitas', 'Adeptus Arbites', 'Adeptus Astartes', 'Adeptus Astra Telepathica', 'Administratum',
    'Chartist Captains', 'Collegia Titanicus', 'Ecclesiarchy', 'Imperial Creed', 'Imperial Guard', 'Imperial Navy', 'Imperium',
    'Koronus Expanse', 'Machine Cult', 'Planetary Defence Forces', 'Rogue Traders', 'Schola Progenium', 'Tech', 'Underworld', 'War'],
  'Forbidden Lore': ['Archeotech', 'Chaos Space Marines', 'Criminal Cartels', 'Daemonology', 'Heresy', 'Horus Heresy',
    'Inquisition', 'Mutants', 'Pirates', 'Psykers', 'Warp', 'Xenos'],
  'Scholastic Lore': ['Astromancy', 'Beasts', 'Bureaucracy', 'Chymistry', 'Cryptology', 'Heraldry', 'Imperial Warrants',
    'Judgement', 'Legend', 'Numerology', 'Occult', 'Philosophy', 'Tactica Imperialis'],
  'Speak Language': ['High Gothic', 'Low Gothic', 'Techna-Lingua', 'Eldar', 'Ork', 'Tau', 'Necrontyr'],
  'Secret Tongue': ['Military', 'Mercenary', 'Underworld'],
  Navigation: ['Surface', 'Stellar', 'Warp'],
  Pilot: ['Personal', 'Flyers', 'Space Craft'],
  Drive: ['Ground Vehicle', 'Skimmer'],
  Trade: TRADES
};
const XENOS_TONGUES = ['Eldar', 'Ork', 'Tau', 'Necrontyr'];

const LORE = { 'Adeptus Administratum': 'Administratum', 'Adeptus Mechanicus': 'Machine Cult', 'Adeptus Ministorum': 'Ecclesiarchy' };
const OPERATE = { Surface: 'Drive (Ground Vehicle)', Aeronautica: 'Pilot (Flyers)', Voidship: 'Pilot (Space Craft)' };

const split = (s) => { const m = String(s).match(/^(.*?)\s*\((.*)\)$/); return m ? [m[1], m[2]] : [String(s), null]; };

// A skill as the book grants it, as the ways it can be taken here. One way is a
// plain grant; several are a choice; none is a skill this game does not have.
export function skillGrants(dhSkill) {
  const [base, spec] = split(dhSkill);
  if (base === 'Operate') return (spec === 'choose' ? Object.values(OPERATE) : [OPERATE[spec]]).map((s) => [s]);
  if (base === 'Linguistics') {
    return (/^choose/.test(spec) ? XENOS_TONGUES : [spec]).map((l) => ['Literacy', `Speak Language (${l})`]);
  }
  const rt = (SKILL_MAP[base] || { rt: [] }).rt;
  if (!rt.length) return [];
  if (spec === 'choose') return SPECIALITIES[base].map((s) => [`${rt[0]} (${s})`]);
  return [rt.map((n) => (spec ? `${n} (${LORE[spec] || spec})` : n))];
}

const RANGED = ['Las', 'Solid Projectile', 'Flame', 'Bolt', 'Melta', 'Plasma'];
export function weaponTraining(group) {
  if (RANGED.includes(group)) return `Pistol and Basic Weapon Training (${group})`;
  if (group === 'Low-Tech') return 'Melee Weapon Training (Primitive)';
  if (group === 'Heavy') return 'Heavy Weapon Training (the groups you know)';
  if (group === 'Launcher') return 'Heavy Weapon Training (Launcher)';
  return `Melee Weapon Training (${group})`;
}
const WEAPON_GROUPS = [...RANGED, 'Low-Tech', 'Chain', 'Shock', 'Power', 'Heavy', 'Launcher'];

const FOES = ['Chaos Space Marines', 'Criminal Cartels', 'Daemons', 'Dark Eldar', 'Eldar', 'Heretical Cults', 'Mutants', 'Necrons',
  'Orks', 'Psykers', 'Tau Empire', 'Tyranids'];
const RESIST = ['Cold', 'Fear', 'Heat', 'Poisons', 'Psychic Powers', 'Radiation', 'Vacuum'];
const FRIENDS = ['Academic', 'Adepta Sororitas', 'Adeptus Arbites', 'Adeptus Mechanicus', 'Administratum', 'Astropaths',
  'Chartist Captains', 'Criminal Cartels', 'Ecclesiarchy', 'Imperial Guard', 'Imperial Navy', 'Inquisition', 'Military',
  'Navigators', 'Nobility', 'Rogue Traders'];
const TALENT_SPECS = { Hatred: FOES, Resistance: RESIST, Peer: FRIENDS, 'Mechadendrite Use': ['Utility', 'Weapon'],
  'Exotic Weapon Training': ['Graviton', 'Needle', 'Web'] };

// Same reading as skillGrants, for a talent.
export function talentGrants(dhTalent) {
  const [base, spec] = split(dhTalent);
  if (base === 'Weapon Training') return [spec.split(/,\s*/).map(weaponTraining)];
  if (spec === 'choose') return TALENT_SPECS[base].map((s) => [`${base} (${s})`]);
  return [[dhTalent]];
}

/* --------------------------- the career's own choices --------------------------- */

// Each entry of a book list is a grant or an either/or; sort them into what is
// simply given and what the player still picks.
function sortGrants(entries, read, field, id, label) {
  const given = []; const groups = [];
  (entries || []).forEach((entry, i) => {
    const ways = (Array.isArray(entry) ? entry : [entry]).flatMap(read);
    if (ways.length === 1) given.push(...ways[0]);
    else if (ways.length > 1) {
      // eighteen Trades are "Trade: one of", not "Skill: one of"
      const bases = new Set(ways.map((w) => split(w[w.length - 1])[0]));
      groups.push({ id: `${id}_${field[0]}${i + 1}`, label: bases.size === 1 && !/Training/.test([...bases][0]) ? `${[...bases][0]}: one of` : label, options: ways.map((w) => ({ label: w.join(', '), [field]: w })) });
    }
  });
  return { given: [...new Set(given)], groups };
}

// "Warhammer and Stub Revolver" against "Hand Flamer" is a choice of two sets.
// The gear list holds single items, so the second of a set says what it is with.
export function gearText(items) {
  const tidy = (s) => s
    .replace(/^(\d+) (?:doses?|vials) of (.*)$/, (_, n, what) => `${what} (${n} ${/Unguent/.test(what) ? 'vials' : n === '1' ? 'dose' : 'doses'})`)
    .replace(/^(\d+) lho sticks$/, 'Lho Sticks ($1)')
    .replace(/^Stub Revolver with .*$/, 'Stub Revolver (expander / man-stopper rounds)');
  return items.flatMap((item) => {
    if (!Array.isArray(item)) return [tidy(item)];
    const sets = item.map((alt) => alt.split(' and '));
    return [sets.map((s) => tidy(s[0])).join(' or '),
      ...sets.flatMap((s) => s.slice(1).map((x) => `${tidy(x)} (with the ${s[0]})`))];
  }).join('; ') + '.';
}

const backgroundOption = (b) => {
  const id = `aco_${b.id}`;
  const skills = sortGrants(b.skills, skillGrants, 'skills', id, 'Skill: one of');
  const talents = sortGrants(b.talents, talentGrants, 'talents', id, 'Training: one of');
  const traits = sortGrants(b.traits, (t) => [[t]], 'traits', id, 'Trait: one of');
  return {
    label: b.name, id: b.id,
    skills: skills.given, talents: talents.given,
    traits: [...traits.given, `${b.bonus}: ${b.text}`],
    notes: [
      ...(b.corruption ? [`${b.name}: starts with ${b.corruption.flat} Corruption. Set it on the dossier.`] : []),
      ...(b.starts ? [`${b.name}: ${b.starts}`] : [])
    ],
    gear: gearText(b.gear),
    source: cite(b),
    choices: [
      { id: `${id}_apt`, label: 'Aptitude: one of', options: b.aptitude.map((a) => ({ label: a })) },
      ...skills.groups, ...talents.groups, ...traits.groups
    ]
  };
};

export const DISCIPLINE_CHOICE = 'aco_discipline';
const roleOption = (r) => {
  const either = r.aptitudes.find(Array.isArray);
  const talents = sortGrants([r.talents], talentGrants, 'talents', `aco_${r.id}`, 'Talent: one of');
  const mystic = r.id === 'mystic';
  return {
    label: r.name, id: r.id,
    aptitudes: r.aptitudes,
    talents: mystic ? ['Psy Rating 1'] : [],
    traits: [mystic
      ? `${r.bonus}: You are a psyker, with Psy Rating 1 and one Psychic Discipline. Willpower 35 or better is advised.`
      : `${r.bonus}: ${r.text}`],
    notes: mystic ? ['Mystic: set your Psy Rating to 1 on the Powers tab.'] : [],
    source: cite(r),
    choices: [
      ...(either ? [{ id: `aco_${r.id}_apt`, label: 'Aptitude: one of', options: either.map((a) => ({ label: a })) }] : []),
      ...talents.groups,
      ...(mystic ? [{
        id: DISCIPLINE_CHOICE, label: 'Psychic Discipline',
        options: DISCIPLINES.map((d) => ({
          label: d.name, talents: [`Psychic Discipline (${d.name})`], notes: [`${d.basic}: ${d.basicEffect}`]
        }))
      }] : [])
    ]
  };
};

export const ACOLYTE_CHOICES = [
  { id: 'aco_background', label: 'Background', options: BACKGROUNDS.map(backgroundOption) },
  { id: 'aco_role', label: 'Role', options: ROLES.map(roleOption) }
];

const pickOf = (group, choices) => group.options.find((o) => o.label === (choices || {})[group.id]) || null;
export const acolyteBackground = (choices) => pickOf(ACOLYTE_CHOICES[0], choices);
export const acolyteRole = (choices) => pickOf(ACOLYTE_CHOICES[1], choices);

/* ------------------------------- aptitudes ------------------------------- */

const CHARACTERISTIC = Object.values(CHAR_APTITUDES).map((a) => a[0]);
export const aptitudePickId = (n) => `aco_spare_${n}`;

/* What the character holds, and what they are still owed. Home World gives one
   Aptitude, Background one and Role five. The same one twice is one, and a free
   characteristic Aptitude in its place (core p. 79); so is a home Dark Heresy
   does not describe. `picks` is one entry for each of those, with what it may
   still be. */
export function acolyteAptitudes({ home = '', choices = {} } = {}) {
  const world = worldById((DH_HOME_WORLDS.find((w) => w.have === home) || {}).id);
  const b = acolyteBackground(choices); const r = acolyteRole(choices);
  const one = (opt, list) => (list.includes(choices[`aco_${opt.id}_apt`]) ? choices[`aco_${opt.id}_apt`] : null);
  const sources = [
    ...(world ? [world.aptitude] : []),
    ...(b ? [one(b, b.choices[0].options.map((o) => o.label))] : []),
    ...(r ? r.aptitudes.map((a) => (Array.isArray(a) ? one(r, a) : a)) : []),
    ...(r && r.id === 'mystic' ? ['Psyker'] : [])
  ].filter(Boolean);
  const list = ['General']; const owed = [];
  for (const a of sources) { if (list.includes(a)) owed.push(`${a} came twice`); else list.push(a); }
  if (!world) owed.push('Your home world has none of its own');
  const picks = b && r ? owed.map((why, i) => {
    const id = aptitudePickId(i + 1);
    const options = CHARACTERISTIC.filter((a) => !list.includes(a));
    const value = options.includes(choices[id]) ? choices[id] : '';
    if (value) list.push(value);
    return { id, why, options, value };
  }) : [];
  return { list, picks, ready: !!(b && r) };
}

export { charTier as acolyteCharTier } from './dhsource.js';

/* -------------------------------- what is known -------------------------------- */

const STEP = { '': 0, '+10': 1, '+20': 2 };
const CHAR_END = /\s*\((WS|BS|S|T|Ag|Int|Per|WP|Fel)\)\s*$/;

// "Resistance (Cold, Heat)" is two talents.
const eachOf = (entry) => {
  const [base, spec] = split(String(entry).trim());
  return spec ? spec.split(/,\s*/).map((s) => `${base} (${s})`) : [base];
};

// "Common Lore (Machine Cult, Tech) (Int)" is two skills at the first step.
export function knownSkills(entries) {
  const out = {};
  for (const entry of entries || []) {
    const m = String(entry).replace(CHAR_END, '').trim().match(/^(.*?)\s*(\+10|\+20)?$/);
    for (const name of eachOf(m[1])) {
      out[name] = Math.max(out[name] ?? 0, STEP[m[2] || '']);
    }
  }
  return out;
}

/* --------------------------------- the advances --------------------------------- */

export const SKILL_RANKS = [1, 2, 3];
export const TALENT_RANKS = { 1: 1, 2: 2, 3: 4 };

// Each of this game's skills, with the Dark Heresy one that prices it.
const SKILLS = Object.entries(SKILL_MAP).flatMap(([dh, row]) => row.rt.map((name) => ({ name, dh })))
  .concat({ name: 'Secret Tongue', dh: 'Linguistics' })
  .flatMap(({ name, dh }) => (SPECIALITIES[name] || [null]).map((s) => ({ name: s ? `${name} (${s})` : name, dh })));

// These two are one talent bought for one kind of weapon, and the kind decides
// which characteristic it asks for and which Aptitude it counts.
const EITHER = [['Melee', 'WS', 'Weapon Skill'], ['Ranged', 'BS', 'Ballistic Skill']];
const TWO_WAYS = {
  Deathdealer: EITHER, 'Inescapable Attack': EITHER, 'Precision Killer': EITHER, 'Mounted Warrior': EITHER,
  'Field Vivisection': EITHER, 'Two-Weapon Wielder': [EITHER[0], ['Ballistic', 'BS', 'Ballistic Skill']],
  'Constant Vigilance': [['Intelligence', 'Int', 'Intelligence'], ['Perception', 'Per', 'Perception']]
};

// Not for sale here: Enemy is given, never bought, and the rest stand on an
// elite advance (the rosette, the Untouchable) that is not in the builder yet.
const NOT_SOLD = ['Enemy', 'Weapon Training', 'Aegis of Contempt', 'Indomitable Conviction', 'Into the Jaws of Hell',
  'Daemonic Disruption'];
const RENAMED = { 'Assassin Strike': 'Assassin\u2019s Strike' };

// A requirement line in this game's names.
export const ourPrereq = (text) => (text ? text
  .replace(/, Dodge or Parry/, ', Dodge')
  .replace(/Survival \+10 or Operate \(any\) \+10|Operate \(any\) \+10 or Survival \+10/, 'Survival +10 or Drive +10 or Pilot +10')
  .replace(/Operate \(any\) \+10/, 'Drive +10 or Pilot +10')
  .replace(/Linguistics \(Any\) \+20/i, 'Speak Language (any) +20')
  .replace(/Weapon Training \(any melee\)/i, 'Melee Weapon Training (any)')
  .replace(/Two-Weapon Wielder \(Melee, Ranged\)/, 'Two-Weapon Wielder (Melee), Two-Weapon Wielder (Ballistic)')
  .replace(/the chosen skill at \+30/, 'the chosen skill at +20') : null);

const talentRows = (t) => {
  const row = (name, over = {}) => ({
    name, type: 'Talent', tier: t.tier, rank: TALENT_RANKS[t.tier], prereq: ourPrereq(t.prereq), aptitudes: t.aptitudes, source: cite(t),
    ...over
  });
  if (TWO_WAYS[t.name]) {
    return TWO_WAYS[t.name].map(([label, key, apt]) => row(`${t.name} (${label})`, {
      prereq: ourPrereq((t.prereq || '').replace(/(WS|BS|Int|Per) (\d+) or (WS|BS|Int|Per) \2/, `${key} $2`)) || null,
      aptitudes: t.aptitudes.map((a) => (/ or /.test(a) ? apt : a))
    }));
  }
  if (TALENT_SPECS[t.name]) return TALENT_SPECS[t.name].map((s) => row(`${t.name} (${s})`));
  if (t.name === 'Mastery') return [row('Mastery (choose one)')];
  return [row(RENAMED[t.name] || t.name)];
};
const TRAINING = DH_TALENTS.find((t) => t.name === 'Weapon Training');
const TALENTS = [
  ...DH_TALENTS.filter((t) => !NOT_SOLD.includes(t.name) && t.name !== 'Sound Constitution').flatMap(talentRows),
  ...WEAPON_GROUPS.map((g) => ({ ...talentRows({ ...TRAINING, name: weaponTraining(g) })[0] }))
];
const SOUND = DH_TALENTS.find((t) => t.name === 'Sound Constitution');
const PSY_ROWS = allAdvances('Astropath Transcendent').filter((a) => /^Psy Rating \d$/.test(a.name));
const TECHNIQUE_ROWS = allAdvances('Astropath Transcendent').filter((a) => a.type === 'Technique');
export const TECHNIQUE_COST = 300;   // for a Technique no printed table prices
const DISCIPLINE_COST = 500;         // a second one, at Psy Rating 3

const soundName = (n) => (n < 2 ? 'Sound Constitution' : `Sound Constitution (${n})`);

/* Everything an Acolyte may buy next. For a skill that is only its next step.
   `skills` and `talents` are what the sheet already shows, from any source, so
   nothing already held is offered again. Rows are the shape a career table's
   are, for advanceStatus and the buying to read, with two more things: `match`,
   how many of the two Aptitudes are held, and `source`, the page. */
export function acolyteAdvances({ aptitudes = ['General'], skills = [], talents = [], powers = [], totals = null } = {}) {
  const known = knownSkills(skills);
  const held = new Set(talents.flatMap(eachOf));
  const psyRating = Math.max(0, ...talents.map((t) => Number((String(t).match(/^Psy Rating (\d)/) || [])[1]) || 0));
  const out = [];
  for (const s of SKILLS) {
    const step = s.name in known ? known[s.name] + 1 : 0;
    if (step > 2) continue;
    out.push({
      name: s.name + ['', ' +10', ' +20'][step], type: 'Skill', rank: SKILL_RANKS[step], prereq: null,
      cost: skillCost(aptitudes, s.dh, step + 1), match: matches(aptitudes, SKILL_MAP[s.dh].aptitudes), aptitudes: SKILL_MAP[s.dh].aptitudes
    });
  }
  for (const t of TALENTS) {
    if (held.has(t.name)) continue;
    if (!psyRating && /Psy rating/i.test(t.prereq || '')) continue;
    out.push({ ...t, cost: talentCost(aptitudes, t), match: matches(aptitudes, t.aptitudes) });
  }
  const sound = [...held].filter((t) => /^Sound Constitution/.test(t)).length;
  if (!totals || sound < 2 * Math.floor(totals.t / 10)) {
    out.push({ ...talentRows(SOUND)[0], name: soundName(sound + 1), cost: talentCost(aptitudes, SOUND), match: matches(aptitudes, SOUND.aptitudes) });
  }
  if (psyRating) {
    const psy = (row) => out.push({ prereq: null, match: 2, aptitudes: ['Psyker'], psychic: true, ...row });
    const next = PSY_ROWS.find((a) => a.name === `Psy Rating ${psyRating + 1}`);
    if (next) psy(next);
    const mine = DISCIPLINES.filter((d) => held.has(`Psychic Discipline (${d.name})`));
    for (const d of mine) {
      for (const name of d.techniques) {
        if (powers.includes(name)) continue;
        const printed = TECHNIQUE_ROWS.find((a) => a.name === name);
        psy({ name, type: 'Technique', cost: printed ? printed.cost : TECHNIQUE_COST, rank: printed ? printed.rank : 2, prereq: d.name });
      }
    }
    if (psyRating >= 3 && mine.length === 1) {
      for (const d of DISCIPLINES) {
        if (!mine.includes(d)) psy({ name: `Psychic Discipline (${d.name})`, type: 'Talent', cost: DISCIPLINE_COST, rank: 2 });
      }
    }
  }
  return out;
}

// What of `owned` can be handed back now: never a step another stands on.
export function canRefund(name, owned) {
  const names = (owned || []).map((o) => o.name);
  const skill = name.replace(/ \+10$/, '');
  if (!/ \+20$/.test(name)) {
    if (names.includes(`${skill} +20`)) return false;
    if (skill === name && names.includes(`${skill} +10`)) return false;
  }
  const last = (re) => Math.max(0, ...names.map((n) => (n.match(re) ? Number(n.match(re)[1] || 1) : 0)));
  const sound = name.match(/^Sound Constitution(?: \((\d+)\))?$/);
  if (sound) return Number(sound[1] || 1) === last(/^Sound Constitution(?: \((\d+)\))?$/);
  const psy = name.match(/^Psy Rating (\d)$/);
  if (psy) return Number(psy[1]) === last(/^Psy Rating (\d)$/);
  const disc = name.match(/^Psychic Discipline \((.*)\)$/);
  if (disc) return !((DISCIPLINES.find((d) => d.name === disc[1]) || { techniques: [] }).techniques.some((t) => names.includes(t)));
  return true;
}
