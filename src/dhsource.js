/* Dark Heresy, Second Edition, as data: what its rulebook, its three Enemies
   books, Forgotten Gods and the Game Master's Kit can add to this app.

   Parsed from the books and kept the way every other book here is kept:
   numbers, names, page references, and short notes in this app's own words.
   Never the books' text. The page is the PRINTED page; in the PDFs the core
   book and the Enemies books open one page later (pdfPage).

   Nothing imports this yet. It is the source a feature reads from, as
   imsource.js and wgsource.js are, so the choices about what to show stay in
   the feature. What it already does is convert, because Dark Heresy 2 and
   Rogue Trader are the same d100 game with three seams:

     home worlds   DH2 rolls 3d10 and keeps two for a "+" or a "-", which is
                   worth 2.5 on average. Rogue Trader's flat steps are 3 and
                   5, so a "+" is +3 and a "-" is -3.
     Wounds        DH2 is a flat number + 1d5; here it is twice the Toughness
                   Bonus + 1d5 + something. The something is the DH2 number
                   less 7, which gives the app's own figure for four of the
                   five worlds the two games share (see dhsource.check.mjs).
     prices        DH2 prices an advance by how many of its two aptitudes the
                   character has. Two, one and none cost exactly what Primary,
                   Secondary and Tertiary cost in xp.js, level for level.

   DH2's Influence has no counterpart (Rogue Trader has the group's Profit
   Factor), so a world that moves it keeps the fact in `influence` and moves
   nothing else.

   Pure: see dhsource.check.mjs. */

export const DH_BOOKS = {
  core: { name: 'Dark Heresy Second Edition: Core Rulebook', pdfOffset: 1 },
  within: { name: 'Dark Heresy Second Edition: Enemies Within', pdfOffset: 1 },
  without: { name: 'Dark Heresy Second Edition: Enemies Without', pdfOffset: 1 },
  beyond: { name: 'Dark Heresy Second Edition: Enemies Beyond', pdfOffset: 1 },
  gods: { name: 'Dark Heresy Second Edition: Forgotten Gods', pdfOffset: 1 },
  gmkit: { name: 'Dark Heresy Second Edition: Game Master’s Kit', pdfOffset: 0 }
};
export const pdfPage = (book, page) => page + ((DH_BOOKS[book] || {}).pdfOffset || 0);
export const cite = (e) => `${(DH_BOOKS[e.book] || {}).name || e.book}, p. ${e.page}`;

/* ------------------------------ aptitudes and prices ------------------------------ */

// Core pp. 79-81. An advance has one or two aptitudes; what counts is how many the character has.
export const APTITUDES = ['General', 'Weapon Skill', 'Ballistic Skill', 'Strength', 'Toughness', 'Agility', 'Intelligence',
  'Perception', 'Willpower', 'Fellowship', 'Offence', 'Finesse', 'Defence', 'Psyker', 'Tech', 'Knowledge', 'Leadership',
  'Fieldcraft', 'Social'];

export const CHAR_APTITUDES = {
  ws: ['Weapon Skill', 'Offence'], bs: ['Ballistic Skill', 'Finesse'], s: ['Strength', 'Offence'],
  t: ['Toughness', 'Defence'], ag: ['Agility', 'Finesse'], int: ['Intelligence', 'Knowledge'],
  per: ['Perception', 'Fieldcraft'], wp: ['Willpower', 'Psyker'], fel: ['Fellowship', 'Social']
};

// DH2's name, its aptitudes, and what Rogue Trader calls it. DH2 folds several
// of this game's skills into one, so a grant of Stealth is a grant of all three.
const S = (a, b, rt) => ({ aptitudes: [a, b], rt });
export const SKILL_MAP = {
  Acrobatics: S('Agility', 'General', ['Acrobatics']),
  Athletics: S('Strength', 'General', ['Climb', 'Swim']),
  Awareness: S('Perception', 'Fieldcraft', ['Awareness', 'Search']),
  Charm: S('Fellowship', 'Social', ['Charm']),
  Command: S('Fellowship', 'Leadership', ['Command']),
  Commerce: S('Intelligence', 'Knowledge', ['Commerce', 'Barter', 'Evaluate']),
  'Common Lore': S('Intelligence', 'Knowledge', ['Common Lore']),
  Deceive: S('Fellowship', 'Social', ['Deceive', 'Disguise']),
  Dodge: S('Agility', 'Defence', ['Dodge']),
  'Forbidden Lore': S('Intelligence', 'Knowledge', ['Forbidden Lore']),
  Inquiry: S('Fellowship', 'Social', ['Inquiry']),
  Interrogation: S('Willpower', 'Social', ['Interrogation']),
  Intimidate: S('Strength', 'Social', ['Intimidate']),
  Linguistics: S('Intelligence', 'General', ['Speak Language', 'Literacy']),
  Logic: S('Intelligence', 'Knowledge', ['Logic']),
  Medicae: S('Intelligence', 'Fieldcraft', ['Medicae']),
  Navigate: S('Intelligence', 'Fieldcraft', ['Navigation']),
  Operate: S('Agility', 'Fieldcraft', ['Pilot', 'Drive']),
  // Rogue Trader parries on Weapon Skill and has no skill for it.
  Parry: S('Weapon Skill', 'Defence', []),
  Psyniscience: S('Perception', 'Psyker', ['Psyniscience']),
  'Scholastic Lore': S('Intelligence', 'Knowledge', ['Scholastic Lore']),
  Scrutiny: S('Perception', 'General', ['Scrutiny']),
  Security: S('Intelligence', 'Tech', ['Security']),
  'Sleight of Hand': S('Agility', 'Knowledge', ['Sleight of Hand']),
  Stealth: S('Agility', 'Fieldcraft', ['Concealment', 'Silent Move', 'Shadowing']),
  Survival: S('Perception', 'Fieldcraft', ['Survival', 'Tracking', 'Wrangling']),
  'Tech-Use': S('Intelligence', 'Tech', ['Tech-Use']),
  Trade: S('Intelligence', 'General', ['Trade'])
};

// Indexed by how many aptitudes match: none, one, two.
export const TIER_BY_MATCHES = ['tertiary', 'secondary', 'primary'];
export const DH_CHAR_COST = [[500, 750, 1000, 1500, 2500], [250, 500, 750, 1000, 1500], [100, 250, 500, 750, 1250]];
export const DH_SKILL_COST = [[300, 600, 900, 1200], [200, 400, 600, 800], [100, 200, 300, 400]];
export const DH_TALENT_COST = [[600, 900, 1200], [300, 450, 600], [200, 300, 400]];

// Every character has General. "Weapon Skill or Ballistic Skill" matches on either.
export function matches(held, wanted) {
  const have = new Set(['General', ...(held || [])]);
  return Math.min(2, (wanted || []).filter((w) => w.split(' or ').some((x) => have.has(x))).length);
}
// The xp.js tier for a characteristic, so advanceCost() prices it with no new table.
export const charTier = (held, key) => (CHAR_APTITUDES[key] ? TIER_BY_MATCHES[matches(held, CHAR_APTITUDES[key])] : null);
export const talentCost = (held, talent) => DH_TALENT_COST[matches(held, talent.aptitudes)][talent.tier - 1];
export const skillCost = (held, skill, rank = 1) => {
  const row = SKILL_MAP[skill];
  return row && rank >= 1 && rank <= 4 ? DH_SKILL_COST[matches(held, row.aptitudes)][rank - 1] : null;
};

/* ------------------------------ home worlds ------------------------------ */

export const WORLD_STEP = 3;
// `have` is the id of the home world this app already has for the same place.
const W = (id, name, book, page, up, down, fate, blessing, wounds, aptitude, bonus, text, more = {}) => ({
  id, name, book, page, up, down, fate, blessing, wounds, aptitude, bonus, text, influence: 0, have: null, ...more
});
export const DH_HOME_WORLDS = [
  W('feral', 'Feral World', 'core', 32, ['s', 't'], [], 2, 3, 9, 'Toughness', 'The Old Ways',
    'Low-tech weapons lose Primitive in your hands, and no damage die of theirs counts as less than 3.', { influence: -1 }),
  W('forge', 'Forge World', 'core', 34, ['int', 't'], ['fel'], 3, 8, 8, 'Intelligence', 'Omnissiah’s Chosen',
    'Start with Technical Knock or Weapon-Tech.', { have: 'forge' }),
  W('highborn', 'Highborn', 'core', 36, ['fel'], ['t'], 4, 10, 9, 'Fellowship', 'Breeding Counts',
    'Anything that costs you Influence costs 1 less, never below 1.', { influence: 1, have: 'noble' }),
  W('hive', 'Hive World', 'core', 38, ['ag', 'per'], ['wp'], 2, 6, 8, 'Perception', 'Teeming Masses in Metal Mountains',
    'Crowds are open ground to you, and you are at +20 to find your way indoors.', { have: 'hive' }),
  W('shrine', 'Shrine World', 'core', 40, ['fel', 'wp'], ['per'], 3, 6, 7, 'Willpower', 'Faith in the Creed',
    'When you spend a Fate Point roll 1d10: on a 1 it is not lost.'),
  W('voidborn', 'Voidborn', 'core', 42, ['int', 'wp'], ['s'], 3, 5, 7, 'Intelligence', 'Child of the Dark',
    'Start with Strong Minded, and move in zero gravity at +30.', { have: 'void' }),
  W('agri', 'Agri-World', 'within', 24, ['fel', 's'], ['ag'], 2, 7, 8, 'Strength', 'Strength from the Land',
    'Brutal Charge (2).'),
  W('feudal', 'Feudal World', 'within', 26, ['per', 'ws'], ['int'], 3, 6, 9, 'Weapon Skill', 'At Home in Armour',
    'Armour never caps your Agility.'),
  W('frontier', 'Frontier World', 'within', 28, ['bs', 'per'], ['fel'], 3, 7, 7, 'Ballistic Skill', 'Rely on None but Yourself',
    'Tech-Use at +20 to modify a personal weapon and +10 to repair anything damaged.'),
  W('death', 'Death World', 'without', 26, ['ag', 'per'], ['fel'], 2, 5, 9, 'Fieldcraft', 'Survivor’s Paranoia',
    'Attackers get no +30 for catching you Surprised.', { have: 'death' }),
  W('garden', 'Garden World', 'without', 28, ['fel', 'ag'], ['t'], 2, 4, 7, 'Social', 'Serenity of the Green',
    'Shock and Mental Traumas last half as long, and Insanity costs 50 XP a point to buy off instead of 100.'),
  W('research', 'Research Station', 'without', 30, ['int', 'per'], ['fel'], 3, 8, 8, 'Knowledge', 'Pursuit of Data',
    'Each Scholastic Lore you take to +10 also teaches you a related Forbidden Lore.'),
  W('daemon', 'Daemon World', 'beyond', 26, ['wp', 'per'], ['fel'], 3, 4, 7, 'Willpower', 'Touched by the Warp',
    'Start with Psyniscience, which only a psyker may raise further, and 1d10+5 Corruption.', { corruption: { dice: 1, die: 10, flat: 5 } }),
  W('penal', 'Penal Colony', 'beyond', 28, ['t', 'per'], [], 3, 8, 10, 'Toughness', 'Finger on the Pulse',
    'Start with Common Lore (Underworld), Scrutiny and Peer (Criminal Cartels).', { influence: -1 }),
  W('quarantine', 'Quarantine World', 'beyond', 30, ['bs', 'int'], ['s'], 3, 9, 8, 'Fieldcraft', 'Secretive by Nature',
    'Whatever costs the party Subtlety costs 2 less, never below 1.')
];
export const worldById = (id) => DH_HOME_WORLDS.find((w) => w.id === id) || null;

// The same world in the shape HOME_WORLDS uses (a woundDie function is the caller's to add).
export function worldToRt(w) {
  const mods = {};
  for (const k of w.up) mods[k] = WORLD_STEP;
  for (const k of w.down) mods[k] = -WORLD_STEP;
  const flat = w.wounds - 7;
  return {
    id: w.id, name: w.name, mods, woundFlat: flat,
    woundText: `2 × Toughness Bonus + 1d5${flat > 0 ? `+${flat}` : ''}`,
    // [highest roll, Fate Points], read in order: below the blessing, then the rest.
    fateTable: [[w.blessing - 1, w.fate], [10, w.fate + 1]],
    traits: [`${w.bonus}: ${w.text}`]
  };
}

/* ------------------------------ backgrounds ------------------------------ */

// An array inside a list is a choice of one. Skills are DH2's names (SKILL_MAP gives this app's).
const B = (id, name, book, page, skills, talents, gear, bonus, text, aptitude, more = {}) =>
  ({ id, name, book, page, skills, talents, gear, bonus, text, aptitude, traits: [], ...more });
export const BACKGROUNDS = [
  B('administratum', 'Adeptus Administratum', 'core', 46,
    [['Commerce', 'Medicae'], 'Common Lore (Adeptus Administratum)', 'Linguistics (High Gothic)', 'Logic', 'Scholastic Lore (choose)'],
    [['Weapon Training (Las)', 'Weapon Training (Solid Projectile)']],
    [['Laspistol', 'Stub Automatic'], 'Imperial Robes', 'Autoquill', 'Chrono', 'Dataslate', 'Medikit'],
    'Master of Paperwork', 'Everything you try to acquire counts as one step easier to find.', ['Knowledge', 'Social']),
  B('arbites', 'Adeptus Arbites', 'core', 48,
    ['Awareness', 'Common Lore (Adeptus Arbites)', 'Common Lore (Underworld)', ['Inquiry', 'Interrogation'], 'Intimidate', 'Scrutiny'],
    [['Weapon Training (Shock)', 'Weapon Training (Solid Projectile)']],
    [['Shotgun', 'Shock Maul'], ['Enforcer Light Carapace', 'Carapace Chestplate'], '3 doses of Stimm', 'Manacles', '12 lho sticks'],
    'The Face of the Law', 'Re-roll any Intimidate or Interrogation Test, and you may use your Willpower Bonus as its Degrees of Success.', ['Offence', 'Defence']),
  B('telepathica', 'Adeptus Astra Telepathica', 'core', 50,
    ['Awareness', 'Common Lore (Adeptus Astra Telepathica)', ['Deceive', 'Interrogation'], 'Forbidden Lore (Warp)', ['Psyniscience', 'Scrutiny']],
    ['Weapon Training (Las)', 'Weapon Training (Low-Tech)'],
    ['Laspistol', ['Staff', 'Whip'], ['Flak Cloak', 'Flak Vest'], ['Micro-bead', 'Psy-focus']],
    'The Constant Threat', 'When you or an ally within 10 metres rolls Psychic Phenomena, move the result up or down by your Willpower Bonus. A psyker of this background is Sanctioned.', ['Defence', 'Psyker']),
  B('mechanicus', 'Adeptus Mechanicus', 'core', 52,
    [['Awareness', 'Operate (choose)'], 'Common Lore (Adeptus Mechanicus)', 'Logic', 'Security', 'Tech-Use'],
    ['Mechadendrite Use (Utility)', 'Weapon Training (Solid Projectile)'],
    [['Autogun', 'Hand Cannon'], ['Servo-skull (utility)', 'Optical Mechadendrite'], 'Imperial Robes', '2 vials of Sacred Unguents'],
    'Replace the Weak Flesh', 'Cybernetics count as two steps easier to find.', ['Knowledge', 'Tech'], { traits: ['Mechanicus Implants'] }),
  B('ministorum', 'Adeptus Ministorum', 'core', 54,
    ['Charm', 'Command', 'Common Lore (Adeptus Ministorum)', ['Inquiry', 'Scrutiny'], 'Linguistics (High Gothic)'],
    [['Weapon Training (Flame)', 'Weapon Training (Low-Tech, Solid Projectile)']],
    [['Hand Flamer', 'Warhammer and Stub Revolver'], ['Imperial Robes', 'Flak Vest'], 'Backpack', 'Glow-globe', 'Servo-skull (laud hailer)'],
    'Faith is All', 'A Fate Point spent for +10 on a test gives +20.', ['Leadership', 'Social']),
  B('guard', 'Imperial Guard', 'core', 56,
    ['Athletics', 'Command', 'Common Lore (Imperial Guard)', ['Medicae', 'Operate (Surface)'], 'Navigate (Surface)'],
    ['Weapon Training (Las)', 'Weapon Training (Low-Tech)'],
    [['Lasgun', 'Laspistol and Sword'], 'Combat Vest', 'Guard Flak Armour', 'Grapnel and Line', '12 lho sticks', 'Magnoculars'],
    'Hammer of the Emperor', 'Against a target an ally has attacked since your last turn, re-roll damage dice that show 1 or 2.', ['Fieldcraft', 'Leadership']),
  B('outcast', 'Outcast', 'core', 58,
    [['Acrobatics', 'Sleight of Hand'], 'Common Lore (Underworld)', 'Deceive', 'Dodge', 'Stealth'],
    ['Weapon Training (Chain)', ['Weapon Training (Las)', 'Weapon Training (Solid Projectile)']],
    [['Autopistol', 'Laspistol'], 'Chainsword', ['Armoured Bodyglove', 'Flak Vest'], 'Injector', ['2 doses of Obscura', '2 doses of Slaught']],
    'Never Quit', 'Your Toughness Bonus counts as 2 higher for Fatigue.', ['Fieldcraft', 'Social']),
  B('sororitas', 'Adepta Sororitas', 'within', 30,
    ['Athletics', ['Charm', 'Intimidate'], 'Common Lore (Adepta Sororitas)', 'Linguistics (High Gothic)', ['Medicae', 'Parry']],
    [['Weapon Training (Flame)', 'Weapon Training (Las)'], 'Weapon Training (Chain)'],
    [['Hand Flamer', 'Laspistol'], 'Chainblade', 'Armoured Bodyglove', 'Chrono', 'Dataslate', 'Stablight', 'Micro-bead'],
    'Incorruptible Devotion', 'Corruption you would gain becomes that much Insanity less 1.', ['Offence', 'Social']),
  B('mutant', 'Mutant', 'within', 32,
    [['Acrobatics', 'Athletics'], 'Awareness', ['Deceive', 'Intimidate'], 'Forbidden Lore (Mutants)', 'Survival'],
    ['Weapon Training (Low-Tech)', 'Weapon Training (Solid Projectile)'],
    [['Shotgun', 'Stub Revolver and Great Weapon'], 'Grapnel and Line', 'Heavy Leathers', 'Combat Vest', '2 doses of Stimm'],
    'Twisted Flesh', 'You may choose to fail any test against malignancy or mutation, and take a mutation in place of a malignancy.', ['Fieldcraft', 'Offence'],
    { traits: [['Amphibious', 'Dark-sight', 'Natural Weapons', 'Sonar Sense', 'Sturdy', 'Toxic (1)', 'Unnatural Agility (1)', 'Unnatural Strength (1)', 'Unnatural Toughness (1)']],
      corruption: { flat: 10 }, starts: 'One mutation, rolled at 5d10 on the book’s table (core p. 292).' }),
  B('heretek', 'Heretek', 'without', 32,
    [['Deceive', 'Inquiry'], 'Forbidden Lore (choose)', ['Medicae', 'Security'], 'Tech-Use', 'Trade (choose)'],
    ['Weapon Training (Solid Projectile)'],
    ['Stub Revolver with expander or man-stopper rounds', 'Web Grenade', 'Combi-tool', 'Flak Cloak', 'Filtration Plugs', '1 dose of De-tox', 'Dataslate', 'Stablight'],
    'Master of Hidden Lores', 'Tech-Use on a device strange to you is at +20 if you hold a Forbidden Lore that bears on it.', ['Finesse', 'Tech'], { traits: ['Mechanicus Implants'] }),
  B('navy', 'Imperial Navy', 'without', 34,
    ['Athletics', ['Command', 'Intimidate'], 'Common Lore (Imperial Navy)', 'Navigate (Stellar)', ['Operate (Aeronautica)', 'Operate (Voidship)']],
    [['Weapon Training (Chain)', 'Weapon Training (Shock)'], 'Weapon Training (Solid Projectile)'],
    [['Combat Shotgun', 'Hand Cannon'], ['Chainsword', 'Shock Whip'], 'Flak Coat', 'Re-breather', 'Micro-bead'],
    'Close Quarters Discipline', 'One more Degree of Success on a Ballistic Skill hit at Point-Blank, at Short range, or in melee.', ['Offence', 'Tech']),
  B('rtfleet', 'Rogue Trader Fleet', 'without', 36,
    [['Charm', 'Scrutiny'], 'Commerce', 'Common Lore (Rogue Traders)', 'Linguistics (choose an alien tongue)', ['Operate (Surface)', 'Operate (Aeronautica)']],
    [['Weapon Training (Las)', 'Weapon Training (Solid Projectile)'], 'Weapon Training (Shock)'],
    [['Compact Laspistol', 'Compact Autopistol'], 'Shock Maul', ['Mesh Cloak', 'Carapace Chestplate'], 'Auspex', 'Chrono'],
    'Inured to the Xenos', '+10 on Fear Tests aliens cause and +20 on Interaction Skill Tests with them.', ['Finesse', 'Social']),
  B('exorcised', 'Exorcised', 'beyond', 32,
    ['Awareness', ['Deceive', 'Inquiry'], 'Dodge', 'Forbidden Lore (Daemonology)', ['Intimidate', 'Scrutiny']],
    ['Hatred (Daemons)', 'Weapon Training (Solid Projectile)', 'Weapon Training (Chain)'],
    [['Autopistol', 'Stub Revolver'], 'Shotgun', 'Chainblade', 'Imperial Robes', ['3 doses of Obscura', '3 doses of Tranq'], ['Disguise Kit', 'Excruciator Kit'], 'Re-breather', ['Stablight', 'Glow-globe']],
    'Touched by a Daemon', 'Your Insanity Bonus counts as 2 higher for shrugging off Fear, and the daemon that had you can never have you again.', ['Defence', 'Knowledge'],
    { starts: 'One Malignancy, chosen from the book’s table (core p. 290).' })
];
export const backgroundById = (id) => BACKGROUNDS.find((b) => b.id === id) || null;

/* ------------------------------ roles ------------------------------ */

// `auto`: spend a Fate Point to pass one of these tests with this Bonus in Degrees of Success.
const R = (id, name, book, page, aptitudes, talents, bonus, text, auto = null) => ({ id, name, book, page, aptitudes, talents, bonus, text, auto });
export const ROLES = [
  R('assassin', 'Assassin', 'core', 62, ['Agility', ['Ballistic Skill', 'Weapon Skill'], 'Fieldcraft', 'Finesse', 'Perception'],
    ['Jaded', 'Leap Up'], 'Sure Kill', 'On a hit, spend a Fate Point to add the attack’s Degrees of Success to its first hit’s damage.'),
  R('chirurgeon', 'Chirurgeon', 'core', 64, ['Fieldcraft', 'Intelligence', 'Knowledge', 'Strength', 'Toughness'],
    ['Resistance (choose)', 'Takedown'], 'Dedicated Healer', 'On a failed First Aid test, spend a Fate Point to have passed it.', { tests: ['Medicae (First Aid)'], by: 'int' }),
  R('desperado', 'Desperado', 'core', 66, ['Agility', 'Ballistic Skill', 'Defence', 'Fellowship', 'Finesse'],
    ['Catfall', 'Quick Draw'], 'Move and Shoot', 'Once a round, after a Move, make one Standard Attack with a pistol in hand as a Free Action.'),
  R('hierophant', 'Hierophant', 'core', 68, ['Fellowship', 'Offence', 'Social', 'Toughness', 'Willpower'],
    ['Double Team', 'Hatred (choose)'], 'Sway the Masses', 'Spend a Fate Point to pass a Charm, Command or Intimidate Test.', { tests: ['Charm', 'Command', 'Intimidate'], by: 'wp' }),
  R('mystic', 'Mystic', 'core', 70, ['Defence', 'Intelligence', 'Knowledge', 'Perception', 'Willpower'],
    ['Resistance (Psychic Powers)', 'Warp Sense'], 'Stare into the Warp', 'Start with the Psyker elite advance. Willpower 35 is advised.'),
  R('sage', 'Sage', 'core', 72, ['Intelligence', 'Knowledge', 'Perception', 'Tech', 'Willpower'],
    ['Ambidextrous', 'Clues from the Crowds'], 'Quest for Knowledge', 'Spend a Fate Point to pass a Logic or any Lore Test.', { tests: ['Logic', 'Common Lore', 'Forbidden Lore', 'Scholastic Lore'], by: 'int' }),
  R('seeker', 'Seeker', 'core', 74, ['Fellowship', 'Intelligence', 'Perception', 'Social', 'Tech'],
    ['Keen Intuition', 'Disarm'], 'Nothing Escapes My Sight', 'Spend a Fate Point to pass an Awareness or Inquiry Test.', { tests: ['Awareness', 'Inquiry'], by: 'per' }),
  R('warrior', 'Warrior', 'core', 76, ['Ballistic Skill', 'Defence', 'Offence', 'Strength', 'Weapon Skill'],
    ['Iron Jaw', 'Rapid Reload'], 'Expert at Violence', 'After an attack succeeds, spend a Fate Point to use your Weapon Skill or Ballistic Skill Bonus as its Degrees of Success.'),
  R('fanatic', 'Fanatic', 'within', 34, ['Leadership', 'Offence', 'Toughness', 'Weapon Skill', 'Willpower'],
    ['Deny the Witch', 'Jaded'], 'Death to All Who Oppose Me!', 'Spend a Fate Point to have Hatred against the foe in front of you for the encounter. Leaving that fight costs 1 Insanity.'),
  R('penitent', 'Penitent', 'within', 36, ['Agility', 'Fieldcraft', 'Intelligence', 'Offence', 'Toughness'],
    ['Die Hard', 'Flagellant'], 'Cleansing Pain', 'Taking damage past Armour and Toughness gives +10 to your first test before the end of your next turn.'),
  R('ace', 'Ace', 'without', 38, ['Agility', 'Finesse', 'Perception', 'Tech', 'Willpower'],
    ['Hard Target', 'Hotshot Pilot'], 'Right Stuff', 'Spend a Fate Point to pass a Pilot or Drive Test, or a Survival Test with a mount.', { tests: ['Pilot', 'Drive', 'Survival (mount)'], by: 'ag' }),
  R('crusader', 'Crusader', 'beyond', 34, ['Knowledge', 'Offence', 'Strength', 'Toughness', 'Willpower'],
    ['Bodyguard', 'Deny the Witch'], 'Smite the Unholy', 'Spend a Fate Point to pass a Fear Test. Your melee hits on anything with Fear (X) do X more damage at X more Penetration.', { tests: ['Fear'], by: 'wp' })
];
export const roleById = (id) => ROLES.find((r) => r.id === id) || null;

// Every aptitude a DH2 character has. `picks` settles the either/ors. The same
// aptitude twice becomes a characteristic one of the player's choice (core p. 79),
// which is theirs to pick, so it is only counted here, as `spare`.
export function aptitudesOf({ world, background, role, picks = {} } = {}) {
  const w = worldById(world); const b = backgroundById(background); const r = roleById(role);
  const all = [];
  if (w) all.push(w.aptitude);
  if (b) all.push(b.aptitude.includes(picks.background) ? picks.background : b.aptitude[0]);
  for (const a of (r ? r.aptitudes : [])) all.push(Array.isArray(a) ? (a.includes(picks.role) ? picks.role : a[0]) : a);
  const list = [...new Set(['General', ...all])];
  return { list, spare: all.length + 1 - list.length };
}

/* ------------------------------ elite advances ------------------------------ */

const E = (name, tier, prereq, aptitudes, page, effect, book = 'core') => ({ name, tier, prereq, aptitudes, page, effect, book });
export const ELITES = [
  {
    id: 'inquisitor', name: 'Inquisitor', book: 'core', page: 88, cost: 1000, requires: 'Influence 75, and an Inquisitor’s decree',
    gives: 'Peer (Inquisition), one Forbidden Lore, the Leadership aptitude.',
    talents: [
      E('Shared Destiny', 1, 'WP 40', ['Fellowship', 'Leadership'], 89, 'Spend two Fate Points to hand one to someone within 10 metres; they may do the same for you.'),
      E('Complete Control', 2, 'Per 45', ['Intelligence', 'Social'], 88, 'Spend a Fate Point to move the party’s Subtlety either way by 1d10 + Willpower Bonus.'),
      E('Inspired Intuition', 2, 'Int 50', ['Perception', 'Social'], 88, 'Spend a Fate Point to ask the GM one question about the situation, answered as helpfully as possible.'),
      E('Jack of all Trades', 2, 'Int 45', ['Knowledge'], 89, 'Every skill you lacked, bar the ones with specialities, becomes trained.'),
      E('Shield of Contempt', 2, 'WP 50', ['Defence', 'Toughness'], 89, 'Spend a Fate Point to take no Corruption from something that would give it.'),
      E('Strength through Conviction', 2, 'WP 50', ['Defence', 'Willpower'], 89, 'Spend a Fate Point to take no Insanity from something that would give it.'),
      E('Fated', 3, 'Inspired Intuition, Shield of Contempt, Strength through Conviction', ['Knowledge', 'Willpower'], 88, 'One more Fate Point, for good.'),
      E('Master of all Trades', 3, 'Int 55, Jack of all Trades', ['Knowledge'], 89, 'Every skill you merely know goes up to +10.'),
      E('Will of the Inquisitor', 3, 'Fated, Int 50, Per 50, WP 55', ['Knowledge', 'Willpower'], 89, 'Before a test, spend a Fate Point to have rolled 01.')
    ]
  },
  {
    id: 'psyker', name: 'Psyker', book: 'core', page: 90, cost: 300, requires: 'WP 40, and not an Untouchable',
    gives: 'Psy Rating 1 and the Psyker aptitude. Unsanctioned, it also brings 1d10+3 Corruption.', talents: []
  },
  {
    id: 'untouchable', name: 'Untouchable', book: 'core', page: 91, cost: 300, requires: 'Not a psyker. One to a group is advised.',
    gives: 'Resistance (Psychic Powers). Fellowship counts as half, and as 1 with psykers. No psychic power can help you, Psychic Phenomena pass you by, and Perils are resisted at +30.',
    talents: [
      E('Soulless Aura', 1, 'WP 30', ['Finesse', 'Willpower'], 92, 'Enemies within Willpower Bonus metres are at −10 to Charm and Deceive.'),
      E('Bane of the Daemon', 2, 'WP 40', ['Defence', 'Willpower'], 92, 'Within Willpower Bonus metres, Warp Instability tests are at −5 for each point of your Willpower Bonus.'),
      E('Psychic Null', 2, 'WP 40', ['Defence', 'Willpower'], 92, 'Deny the Witch, and +20 to evade or resist psychic powers. Each time you buy it again adds +5.'),
      E('Warp Disruption', 2, 'WP 45', ['Perception', 'Willpower'], 92, 'Psykers within Willpower Bonus metres lose 1 Psy Rating; at 0 they have no powers.'),
      E('Null Field', 3, 'Psychic Null, WP 50', ['Willpower'], 92, 'Psychic Null covers everyone within Willpower Bonus metres.'),
      E('Warp Anathema', 3, 'Warp Disruption, WP 55', ['Intelligence', 'Willpower'], 92, 'Warp Disruption takes 2 Psy Rating, and 1 more each time you buy this again.'),
      E('Warp Bane', 3, 'Warp Disruption, WP 55', ['Willpower'], 92, 'Warp Disruption reaches twice as far.'),
      E('Daemonic Anathema', 3, 'Warp Anathema, WP 55', ['Willpower'], 92, 'Within Willpower Bonus metres, the Daemonic trait does nothing.'),
      E('Daemonic Disruption', 3, 'Bane of the Daemon, WP 50', ['Willpower'], 60, 'Anything with Warp Instability that hits you must test for it at once.', 'beyond')
    ]
  },
  {
    id: 'sister', name: 'Sister of Battle', book: 'within', page: 38, cost: 750, requires: 'Influence 50, WP 40, Adepta Sororitas background',
    gives: 'Peer (Adepta Sororitas), Weapon Training (Bolt), Scholastic Lore (Tactica Imperialis), the Willpower aptitude, Sororitas power armour, and a Godwyn-De’az bolt pistol or a flamer.',
    talents: [
      E('Ceaseless Crusader', 1, 'WP 45', ['Leadership', 'Willpower'], 38, 'Spend a Fate Point to ignore Fatigue for the encounter; allies within 30 metres lose one level.', 'within'),
      E('Furious Zeal', 1, 'Insanity 10, Hatred (any)', ['Weapon Skill', 'Offence'], 39, 'Add your Insanity Bonus to melee damage against what you Hate.', 'within'),
      E('Shielding Faith', 1, 'Deny the Witch', ['Willpower', 'Defence'], 39, 'When you deny a power, spend a Fate Point to succeed by your Willpower Bonus; the psyker tests against Fear (1).', 'within'),
      E('Cleanse with Fire', 2, 'BS 40', ['Willpower', 'Offence'], 38, 'With Flame weapons, re-roll damage dice lower than your Willpower Bonus.', 'within'),
      E('Divine Vengeance', 2, 'Cleanse with Fire, BS 45', ['Ballistic Skill', 'Offence'], 38, 'Your first Righteous Fury in each fight gives a Fate Point back.', 'within'),
      E('Blessed Martyrdom', 2, 'Ceaseless Crusader, Shielding Faith', ['Leadership', 'Willpower'], 38, 'Allies who see you burn Fate to live get a Fate Point back; allies who see you die get them all.', 'within'),
      E('Emperor’s Guidance', 2, 'Insanity 25, Furious Zeal', ['Willpower', 'Offence'], 39, 'Spend a Fate Point to add your Insanity Bonus to Penetration until the end of your next turn.', 'within'),
      E('Spirit of the Martyr', 2, 'Insanity 20, Furious Zeal', ['Willpower', 'Defence'], 39, 'Spend a Fate Point to add your Insanity Bonus to Armour everywhere until the end of your next turn.', 'within'),
      E('Zealot’s Passion', 3, 'Fel 35, Spirit of the Martyr', ['Fellowship', 'Offence'], 39, 'Spend a Fate Point and name a foe: you and allies within ten times your Willpower Bonus in metres Hate it for the encounter.', 'within')
    ]
  },
  {
    id: 'astropath', name: 'Astropath', book: 'beyond', page: 36, cost: 300, requires: 'The Psyker elite advance and the Astra Telepathica background',
    gives: 'Soul Bound, at the cost of your sight, and Unnatural Senses out to your Willpower in metres.',
    talents: [
      E('Second Sight', 2, 'Per 35', ['Perception', 'Willpower'], 36, 'Unnatural Senses reach twice your Willpower.', 'beyond'),
      E('Warp Awareness', 2, 'Warp Sense', ['Perception', 'Psyker'], 37, 'Use Psyniscience for Awareness.', 'beyond'),
      E('Soul Ward', 3, 'Strong Minded, WP 50', ['Defence', 'Willpower'], 36, 'Re-roll Willpower against Phenomena, Perils, mutation and possession.', 'beyond'),
      E('Bound to the Highest Power', 3, 'Warp Lock', ['Willpower', 'Defence'], 36, 'Spend a Fate Point to cancel a Phenomena or Perils result. No powers until your next turn.', 'beyond'),
      E('Supreme Telepath', 3, 'Fel 40, WP 50', ['Fellowship'], 36, 'Spend a Fate Point to add half your Willpower Bonus to your Psy Rating for one telepathic power.', 'beyond')
    ]
  }
];
export const eliteById = (id) => ELITES.find((e) => e.id === id) || null;

/* ------------------------------ talents ------------------------------ */

// Everything open to any character: name, tier, prerequisite, aptitudes, where. The effect is the book's.
const T = (name, tier, prereq, aptitudes, book, page) => ({ name, tier, prereq, aptitudes, book, page });
export const DH_TALENTS = [
  T('Adamantium Faith', 3, 'Jaded, Resistance (Fear), WP 45', ['Willpower', 'Defence'], 'core', 123),
  T('Aegis of Contempt', 3, 'Shared Destiny, Shield of Contempt, Hatred (any)', ['Defence', 'Leadership'], 'within', 57),
  T('Ambassador Imperialis', 2, 'Fel 35, Int 35', ['Perception', 'Social'], 'without', 62),
  T('Ambidextrous', 1, 'Ag 30', ['Weapon Skill', 'Ballistic Skill'], 'core', 123),
  T('Archivator', 2, 'Int 40', ['Knowledge', 'Perception'], 'without', 62),
  T('Armour-Monger', 2, 'Int 35, Tech-Use, Trade (Armourer)', ['Intelligence', 'Tech'], 'core', 123),
  T('Assassin Strike', 3, 'Acrobatics, Ag 40', ['Weapon Skill', 'Fieldcraft'], 'core', 123),
  T('Bastion of Iron Will', 3, 'Psy rating, Strong Minded, WP 40', ['Willpower', 'Psyker'], 'core', 123),
  T('Battle Rage', 2, 'Frenzy', ['Strength', 'Defence'], 'core', 123),
  T('Blademaster', 3, 'WS 30, Weapon Training (any melee)', ['Weapon Skill', 'Finesse'], 'core', 123),
  T('Blind Fighting', 1, 'Per 30', ['Perception', 'Fieldcraft'], 'core', 123),
  T('Bodyguard', 1, 'Ag 35', ['Agility', 'Defence'], 'beyond', 60),
  T('Bulging Biceps', 2, 'S 45', ['Strength', 'Offence'], 'core', 123),
  T('Bulwark of Faith', 2, 'WP 45, Iron Faith', ['Defence', 'Willpower'], 'beyond', 60),
  T('Catfall', 1, 'Ag 30', ['Agility', 'Fieldcraft'], 'core', 124),
  T('Clues from the Crowds', 1, 'Fel 30', ['General', 'Social'], 'core', 124),
  T('Combat Master', 2, 'WS 30', ['Weapon Skill', 'Defence'], 'core', 124),
  T('Constant Vigilance', 2, 'Awareness +10, Int 35 or Per 35', ['Perception', 'Defence'], 'core', 124),
  T('Contact Network', 2, 'Cover-Up, Int 35', ['Fellowship', 'Leadership'], 'core', 124),
  T('Coordinated Interrogation', 2, 'Clues from the Crowds, S 40 or WP 40', ['Intelligence', 'Social'], 'core', 124),
  T('Counter Attack', 2, 'WS 40', ['Weapon Skill', 'Defence'], 'core', 125),
  T('Cover-Up', 2, 'Int 35', ['Intelligence', 'Knowledge'], 'core', 125),
  T('Crushing Blow', 3, 'WS 40', ['Weapon Skill', 'Offence'], 'core', 125),
  T('Daemonhunter', 2, 'Forbidden Lore (Daemonology), WP 40', ['Offence', 'Willpower'], 'beyond', 60),
  T('Daemonic Disruption', 3, 'Bane of the Daemon, WP 50, Untouchable elite advance', ['Willpower'], 'beyond', 60),
  T('Daemonologist', 2, 'Psy rating 3, WP 45, Forbidden Lore (Daemonology)', ['Psyker', 'Willpower'], 'beyond', 60),
  T('Dark Soul', 3, 'Hardened Soul, 20 Corruption points', ['Toughness', 'Willpower'], 'beyond', 60),
  T('Deathdealer', 3, 'BS 45 or WS 45', ['Perception', 'Finesse'], 'core', 125),
  T('Delicate Interrogation', 3, 'Coordinated Interrogation, Fel 50', ['Intelligence', 'Finesse'], 'core', 125),
  T('Deny the Witch', 2, 'WP 35', ['Willpower', 'Defence'], 'core', 125),
  T('Devastating Assault', 2, 'WS 35', ['Weapon Skill', 'Offence'], 'core', 125),
  T('Die Hard', 1, 'WP 40', ['Willpower', 'Defence'], 'core', 125),
  T('Disarm', 1, 'Ag 30', ['Weapon Skill', 'Defence'], 'core', 125),
  T('Divine Protection', 3, 'BS 45, WP 35', ['Finesse'], 'within', 57),
  T('Double Tap', 2, 'Two-Weapon Wielder', ['Finesse', 'Offence'], 'core', 125),
  T('Double Team', 1, null, ['General', 'Offence'], 'core', 126),
  T('Enemy', 1, null, ['General', 'Social'], 'core', 126),
  T('Exotic Weapon Training', 2, null, ['Intelligence', 'Finesse'], 'core', 127),
  T('Eye of Vengeance', 3, 'BS 50', ['Ballistic Skill', 'Offence'], 'core', 127),
  T('Face in a Crowd', 2, 'Clues from the Crowds, Fel 35', ['Fellowship', 'Social'], 'core', 127),
  T('Favoured by the Warp', 3, 'WP 35', ['Willpower', 'Psyker'], 'core', 127),
  T('Ferric Summons', 1, 'Ferric Lure Implants, Mechanicus Implants', ['Willpower', 'Tech'], 'core', 127),
  T('Field Vivisection', 2, 'BS 40 or WS 40, Forbidden Lore (Xenos), Medicae +10', ['Ballistic Skill or Weapon Skill', 'Knowledge'], 'without', 62),
  T('Flagellant', 1, 'WP 30', ['Offence', 'Toughness'], 'within', 57),
  T('Flash of Insight', 3, 'Contact Network, Coordinated Interrogation, Int 40', ['Perception', 'Knowledge'], 'core', 127),
  T('Frenzy', 1, null, ['Strength', 'Offence'], 'core', 127),
  T('Grenadier', 1, 'BS 35', ['Ballistic Skill', 'Finesse'], 'without', 62),
  T('Halo of Command', 3, 'Fel 40, WP 40', ['Fellowship', 'Leadership'], 'core', 127),
  T('Hammer Blow', 3, 'Crushing Blow', ['Strength', 'Offence'], 'core', 128),
  T('Hard Target', 2, 'Ag 40', ['Agility', 'Defence'], 'core', 128),
  T('Hardened Soul', 2, 'WP 35, 10 Corruption points', ['Defence', 'Willpower'], 'beyond', 60),
  T('Hardy', 2, 'T 40', ['Toughness', 'Defence'], 'core', 128),
  T('Hatred', 2, null, ['Weapon Skill', 'Social'], 'core', 128),
  T('Hip Shooting', 2, 'Ag 40, BS 40', ['Ballistic Skill', 'Finesse'], 'core', 128),
  T('Hotshot Pilot', 2, 'Survival +10 or Operate (any) +10, Ag 35', ['Agility', 'Tech'], 'without', 62),
  T('Hull Down', 3, 'Survival +10 or Operate (any) +10', ['Agility', 'Fieldcraft'], 'without', 62),
  T('Independent Targeting', 2, 'BS 40', ['Ballistic Skill', 'Finesse'], 'core', 128),
  T('Indomitable Conviction', 3, 'Shared Destiny, Strength through Conviction, Resistance (Fear), Jaded', ['Leadership', 'Willpower'], 'within', 57),
  T('Inescapable Attack', 2, 'BS 40 or WS 40, Per 35', ['Ballistic Skill or Weapon Skill', 'Finesse'], 'core', 128),
  T('Infused Knowledge', 3, 'Int 40, Lore (any one)', ['Intelligence', 'Knowledge'], 'core', 128),
  T('Inspiring Aura', 2, 'Halo of Command', ['Leadership', 'Willpower'], 'beyond', 61),
  T('Instrument of His Will', 3, 'WP 50', ['Offence', 'Willpower'], 'beyond', 61),
  T('Into the Jaws of Hell', 3, 'Adamantium Faith, Halo of Command, Will of the Inquisitor', ['Leadership', 'Willpower'], 'within', 57),
  T('Iron Faith', 3, 'Iron Resolve', ['Defence', 'Willpower'], 'beyond', 61),
  T('Iron Jaw', 1, 'T 40', ['Toughness', 'Defence'], 'core', 128),
  T('Iron Resolve', 2, 'Resistance (Fear), Jaded', ['Defence', 'Willpower'], 'beyond', 61),
  T('Jaded', 1, 'WP 40', ['Willpower', 'Defence'], 'core', 128),
  T('Keen Intuition', 1, 'Int 35', ['Perception', 'Social'], 'core', 129),
  T('Killing Strike', 2, 'WS 50', ['Weapon Skill', 'Offence'], 'core', 129),
  T('Leap Up', 1, 'Ag 30', ['Agility', 'General'], 'core', 129),
  T('Leaping Dodge', 1, 'Ag 35, Dodge +10', ['Agility', 'Defence'], 'without', 63),
  T('Lexographer', 2, 'Linguistics (Any) +20', ['Intelligence', 'Knowledge'], 'without', 63),
  T('Lightning Attack', 3, 'Swift Attack', ['Weapon Skill', 'Finesse'], 'core', 129),
  T('Luminen Blast', 3, 'Luminen Shock, Luminen Capacitors, Mechanicus Implants', ['Ballistic Skill', 'Tech'], 'core', 129),
  T('Luminen Shock', 2, 'Luminen Capacitors, Mechanicus Implants', ['Weapon Skill', 'Tech'], 'core', 129),
  T('Maglev Transcendence', 2, 'Maglev Coils, Mechanicus Implants', ['Intelligence', 'Tech'], 'core', 129),
  T('Marksman', 2, 'BS 35', ['Ballistic Skill', 'Finesse'], 'core', 130),
  T('Mastery', 3, 'the chosen skill at +30', ['Intelligence', 'Knowledge'], 'core', 130),
  T('Mechadendrite Use', 2, 'Mechanicus Implants', ['Intelligence', 'Tech'], 'core', 130),
  T('Mighty Shot', 3, 'BS 40', ['Ballistic Skill', 'Offence'], 'core', 130),
  T('Mounted Warrior', 1, 'Operate (any) +10 or Survival +10, BS 30 or WS 30', ['Weapon Skill or Ballistic Skill', 'Offence'], 'within', 58),
  T('Never Die', 3, 'WP 50, T 50', ['Toughness', 'Defence'], 'core', 130),
  T('Nowhere to Hide', 1, 'Per 30', ['Perception', 'Offence'], 'core', 130),
  T('One-on-One', 2, 'WS 40', ['Finesse', 'Weapon Skill'], 'beyond', 61),
  T('Peer', 1, 'Fel 30', ['Fellowship', 'Social'], 'core', 130),
  T('Penitent Psyker', 2, 'Psy rating, Strong Minded, WP 40', ['Psyker', 'Defence'], 'within', 58),
  T('Precision Killer', 2, 'BS 40 or WS 40', ['Ballistic Skill or Weapon Skill', 'Finesse'], 'core', 130),
  T('Preternatural Speed', 3, 'WS 40, Ag 50', ['Agility', 'Offence'], 'core', 130),
  T('Prosanguine', 2, 'Autosanguine Implants, Mechanicus Implants', ['Toughness', 'Tech'], 'core', 131),
  T('Purity of Hatred', 2, 'Hatred (Any)', ['Offence', 'Willpower'], 'within', 58),
  T('Push the Limit', 3, 'Survival +10 or Operate (any) +10, Tech-Use', ['Perception', 'Tech'], 'without', 63),
  T('Quick Draw', 1, null, ['Agility', 'Finesse'], 'core', 131),
  T('Rapid Reload', 1, null, ['Agility', 'Fieldcraft'], 'core', 131),
  T('Resistance', 1, null, ['Toughness', 'Defence'], 'core', 131),
  T('Rites of Banishment', 2, 'Common Lore (Imperial Creed) +10 or Forbidden Lore (Daemonology)', ['Offence', 'Willpower'], 'beyond', 61),
  T('Sanctic Purity', 3, 'Daemonologist, Favoured by the Warp, WP 50', ['Psyker', 'Willpower'], 'beyond', 61),
  T('Shield Wall', 3, 'Ambidextrous, WS 40', ['Defence', 'Weapon Skill'], 'beyond', 61),
  T('Skilled Rider', 1, 'Operate (any) +10', ['Agility', 'Fieldcraft'], 'without', 63),
  T('Sound Constitution', 1, null, ['Toughness', 'General'], 'core', 131),
  T('Sprint', 3, null, ['Agility', 'Fieldcraft'], 'core', 131),
  T('Step Aside', 3, 'Ag 40, Dodge or Parry', ['Agility', 'Defence'], 'core', 131),
  T('Strong Minded', 2, 'Resistance (Psychic Powers), WP 30', ['Willpower', 'Defence'], 'core', 131),
  T('Superior Chirurgeon', 3, 'Medicae +10', ['Intelligence', 'Fieldcraft'], 'core', 131),
  T('Swift Attack', 2, 'WS 30', ['Weapon Skill', 'Finesse'], 'core', 131),
  T('Tainted Psyker', 2, 'Psy rating, Psyniscience +10, 10 Corruption points', ['Knowledge', 'Psyker'], 'within', 58),
  T('Takedown', 1, null, ['Weapon Skill', 'Offence'], 'core', 132),
  T('Target Selection', 3, 'BS 50', ['Ballistic Skill', 'Finesse'], 'core', 132),
  T('Technical Knock', 1, 'Int 30', ['Intelligence', 'Tech'], 'core', 132),
  T('Thunder Charge', 3, 'S 50', ['Strength', 'Offence'], 'core', 132),
  T('True Grit', 3, 'T 40', ['Toughness', 'Defence'], 'core', 132),
  T('Two-Weapon Master', 3, 'Ag 45, Ambidextrous, BS 40 or WS 40, Two-Weapon Wielder (Melee, Ranged)', ['Finesse', 'Offence'], 'core', 132),
  T('Two-Weapon Wielder', 2, null, ['Weapon Skill or Ballistic Skill', 'Finesse'], 'core', 132),
  T('Unarmed Specialist', 2, 'Ag 35, Ambidextrous, WS 35', ['Strength', 'Offence'], 'core', 132),
  T('Warp Conduit', 2, 'Psy rating, Strong Minded, WP 50', ['Willpower', 'Psyker'], 'core', 132),
  T('Warp Lock', 3, 'Psy rating, Strong Minded, WP 50', ['Willpower', 'Psyker'], 'core', 133),
  T('Warp Sense', 1, 'Per 30, Psy rating, Psyniscience', ['Perception', 'Psyker'], 'core', 133),
  T('Weapon Intuition', 3, 'Exotic Weapon Training (Any)', ['Intelligence', 'Finesse'], 'without', 63),
  T('Weapon Training', 1, null, ['General', 'Finesse'], 'core', 133),
  T('Weapon-Tech', 1, 'Int 40, Tech-Use +10', ['Intelligence', 'Tech'], 'core', 133),
  T('Whirlwind of Death', 2, 'WS 40', ['Weapon Skill', 'Finesse'], 'core', 133),
  T('Witch Finder', 2, 'Forbidden Lore (Psykers) +10, WP 45', ['Knowledge', 'Perception'], 'within', 58),
  T('Xenosavant', 2, 'Forbidden Lore (Xenos) +20', ['Intelligence', 'Knowledge'], 'without', 63)
];

/* ------------------------------ psychic powers ------------------------------ */

const P = (discipline, book, page, name, xp, prereq) => ({ discipline, book, page, name, xp, prereq });
export const DH_POWERS = [
  P('Biomancy', 'core', 200, 'Enfeeble', 100, 'T 35'), P('Biomancy', 'core', 200, 'Endurance', 300, 'T 30'),
  P('Biomancy', 'core', 200, 'Haemorrhage', 400, 'Psy rating 4'), P('Biomancy', 'core', 200, 'Invigourate', 100, 'T 30'),
  P('Biomancy', 'core', 200, 'Iron Arm', 400, 'S 35, T 35'), P('Biomancy', 'core', 201, 'Life Leech', 400, 'T 40'),
  P('Biomancy', 'core', 202, 'Shape Flesh', 200, 'Per 35, T 30'), P('Biomancy', 'core', 202, 'Warp Speed', 500, 'Psy rating 5'),
  P('Biomancy', 'core', 202, 'Smite', 200, 'WP 40'),
  P('Divination', 'core', 203, 'Foreboding', 200, 'Psyniscience'), P('Divination', 'core', 203, 'Forewarning', 400, 'Per 50'),
  P('Divination', 'core', 203, 'Misfortune', 300, 'WP 45'), P('Divination', 'core', 203, 'Perfect Timing', 300, 'Per 55'),
  P('Divination', 'core', 203, 'Precognition', 400, 'Per 45, WP 45'), P('Divination', 'core', 204, 'Prescience', 200, 'Psyniscience'),
  P('Divination', 'core', 204, 'Scrier’s Gaze', 200, 'Psyniscience +10'), P('Divination', 'core', 204, 'Warp Perception', 100, 'WP 35'),
  P('Divination', 'core', 205, 'Winding Fate', 500, 'Per 50'),
  P('Pyromancy', 'core', 206, 'Cauterise', 300, 'WP 45'),
  P('Pyromancy', 'core', 206, 'Flame Breath', 300, 'Psy rating 3'),
  P('Pyromancy', 'core', 206, 'Fiery Form', 400, 'Psy rating 4'),
  P('Pyromancy', 'core', 206, 'Fire Shield', 300, 'Ag 40'),
  P('Pyromancy', 'core', 207, 'Inferno', 500, 'Psy rating 5'),
  P('Pyromancy', 'core', 208, 'Manipulate Flame', 100, 'WP 35'),
  P('Pyromancy', 'core', 208, 'Sunburst', 400, 'Psy rating 4'),
  P('Pyromancy', 'core', 208, 'Molten Beam', 400, 'Psy rating 4'),
  P('Pyromancy', 'core', 208, 'Spontaneous Combustion', 200, 'WP 40'),
  P('Telekinesis', 'core', 209, 'Assail', 200, 'WP 40'),
  P('Telekinesis', 'core', 209, 'Crush', 300, 'WP 45'),
  P('Telekinesis', 'core', 209, 'Gate of Infinity', 400, 'Psy rating 5'),
  P('Telekinesis', 'core', 209, 'Objuration Mechanicum', 300, 'Int 40'),
  P('Telekinesis', 'core', 210, 'Shockwave', 300, 'WP 50'),
  P('Telekinesis', 'core', 211, 'Telekine Dome', 300, 'Psy rating 4'),
  P('Telekinesis', 'core', 211, 'Vortex of Doom', 400, 'Psy rating 5'),
  P('Telekinesis', 'core', 211, 'Telekine Shield', 200, 'Int 40'),
  P('Telekinesis', 'core', 211, 'Telekinetic Control', 100, 'WP 35'),
  P('Telepathy', 'core', 212, 'Dominate', 200, 'WP 40'),
  P('Telepathy', 'core', 212, 'Erasure', 100, 'Fel 40'),
  P('Telepathy', 'core', 212, 'Hallucination', 200, 'Fel 40'),
  P('Telepathy', 'core', 212, 'Invisibility', 400, 'Ag 30, Psy rating 4'),
  P('Telepathy', 'core', 212, 'Mental Fortitude', 300, 'Adamantium Faith'),
  P('Telepathy', 'core', 213, 'Psychic Shriek', 300, 'Psy rating 3'),
  P('Telepathy', 'core', 214, 'Puppet Master', 400, 'Fel 55'),
  P('Telepathy', 'core', 214, 'Telepathic Link', 100, 'WP 35'),
  P('Telepathy', 'core', 214, 'Terrify', 400, 'Fel 45'),
  P('Minor', 'within', 59, 'Aura of Fear', 200, 'Fel 35, Insanity 5'), P('Minor', 'within', 59, 'Deja Vu', 200, 'WP 35'),
  P('Minor', 'within', 59, 'Foretelling', 100, 'Per 35'), P('Minor', 'within', 60, 'Ignite', 100, 'WP 30'),
  P('Minor', 'within', 60, 'Ill Omen', 200, 'Psyniscience'), P('Minor', 'within', 60, 'Impel', 100, 'WP 30'),
  P('Minor', 'within', 60, 'Luck', 100, 'Per 30'), P('Minor', 'within', 61, 'Suggestion', 200, 'Deceive'),
  P('Minor', 'within', 61, 'Weapon Jinx', 200, 'Int 35'), P('Minor', 'within', 61, 'Summon Vermin', 100, 'Fel 30'),
  P('Minor', 'within', 61, 'Word of Beasts', 100, 'Fel 35'),
  P('Astropath', 'beyond', 37, 'Astral Telepathy', 200, 'Telepathic Link, WP 40'), P('Astropath', 'beyond', 37, 'Telepathic Bond', 200, 'Telepathic Link, Fel 35'),
  P('Astropath', 'beyond', 37, 'Mind Scan', 300, 'Fel 40, Telepathic Bond, WP 50'), P('Astropath', 'beyond', 37, 'Thought Shield', 300, 'Strong Minded'),
  P('Sanctic', 'beyond', 54, 'Banishment', 300, 'Psy rating 3'),
  P('Sanctic', 'beyond', 54, 'Cleansing Flame', 300, 'Psy rating 4'),
  P('Sanctic', 'beyond', 55, 'Exorcism', 200, 'WP 40'),
  P('Sanctic', 'beyond', 55, 'Hammerhand', 300, 'Psy rating 3'),
  P('Sanctic', 'beyond', 56, 'Holocaust', 500, 'Psy rating 5'),
  P('Sanctic', 'beyond', 56, 'Sanctuary', 400, 'WP 45'),
  P('Sanctic', 'beyond', 56, 'Psychic Communion', 100, 'Per 35'),
  P('Sanctic', 'beyond', 56, 'Word of the Emperor', 200, 'Fel 30'),
  P('Sanctic', 'beyond', 56, 'Purge Soul', 200, 'WP 35'),
  P('Malefic', 'beyond', 57, 'Cursed Earth', 100, 'WP 40'),
  P('Malefic', 'beyond', 57, 'Dark Flame', 100, '10 Corruption points'),
  P('Malefic', 'beyond', 57, 'Infernal Gaze', 200, '15 Corruption points, WP 45'),
  P('Malefic', 'beyond', 57, 'Incursion', 100, 'WP 45'),
  P('Malefic', 'beyond', 57, 'Possession', 200, '20 Corruption points'),
  P('Malefic', 'beyond', 58, 'Sacrifice', 100, 'WP 45'),
  P('Malefic', 'beyond', 58, 'Summoning', 50, 'WP 35')
];

/* ------------------------------ adversaries ------------------------------ */

// An index: who, what class, where. The profiles are the book's.
const N = (name, cls, book, page) => ({ name, cls, book, page });
export const DH_ADVERSARIES = [
  N('Glassteed', 'Troop', 'core', 190),
  N('Malatant', 'Elite', 'core', 381),
  N('Adeptus Arbites Arbitrator', 'Elite', 'core', 384),
  N('Desoleum Bounty Hunter', 'Elite', 'core', 385),
  N('Sanctionary', 'Troop', 'core', 385),
  N('Desoleum Bondless Dealer', 'Troop', 'core', 386),
  N('Crime Lord', 'Master', 'core', 386),
  N('Heavy', 'Troop', 'core', 387),
  N('Thug', 'Troop', 'core', 387),
  N('Skulker', 'Elite', 'core', 388),
  N('Pilgrim', 'Troop', 'core', 388),
  N('Insurrati Oiler', 'Troop', 'core', 388),
  N('Devout', 'Troop', 'core', 389),
  N('Burdener of the True Oath', 'Troop', 'core', 389),
  N('Preacher', 'Elite', 'core', 390),
  N('Temple Revelationist', 'Elite', 'core', 390),
  N('Astropath', 'Elite', 'core', 391),
  N('Citizen', 'Troop', 'core', 392),
  N('Gilded Performancer', 'Troop', 'core', 392),
  N('Merchant', 'Troop', 'core', 393),
  N('Manufactorum Worker', 'Troop', 'core', 393),
  N('Rating', 'Troop', 'core', 394),
  N('Dreg', 'Troop', 'core', 394),
  N('Involute Cadre Trooper', 'Troop', 'core', 395),
  N('Involute Cadre Officer', 'Elite', 'core', 395),
  N('Tech-Priest', 'Elite', 'core', 396),
  N('Servitor Drone', 'Troop', 'core', 396),
  N('Combat Servitor', 'Troop', 'core', 396),
  N('Apex Noble', 'Elite', 'core', 397),
  N('Repair Servitor', 'Troop', 'core', 397),
  N('Apex Prince', 'Master', 'core', 398),
  N('Dissolute Noble', 'Elite', 'core', 398),
  N('Consortium Merchant Magnate', 'Elite', 'core', 399),
  N('Rogue Trader', 'Master', 'core', 399),
  N('Corpse Crawler', 'Troop', 'core', 400),
  N('Grox', 'Troop', 'core', 401),
  N('Skargaul', 'Elite', 'core', 401),
  N('Smelt-Rat Swarm', 'Troop', 'core', 402),
  N('Smelt-Rat King', 'Elite', 'core', 402),
  N('Preceptor', 'Master', 'core', 405),
  N('Pox Magister', 'Master', 'core', 405),
  N('Contagion Demagogue', 'Elite', 'core', 406),
  N('Strain Initiate', 'Troop', 'core', 406),
  N('Pestilentant', 'Troop', 'core', 407),
  N('Strain Infector', 'Troop', 'core', 407),
  N('Fleshbent', 'Troop', 'core', 408),
  N('Necrophage', 'Elite', 'core', 408),
  N('Warp-Caller', 'Troop', 'core', 409),
  N('Toxer', 'Elite', 'core', 409),
  N('Warp-Priest', 'Elite', 'core', 409),
  N('Spawn of Chaos', 'Elite', 'core', 410),
  N('Eldar Guardian', 'Troop', 'core', 412),
  N('Dusk Viper Corsair', 'Elite', 'core', 412),
  N('Eldar Ranger', 'Elite', 'core', 413),
  N('Eldar Pathfinder', 'Elite', 'core', 413),
  N('Dire Avenger', 'Elite', 'core', 414),
  N('Eldar Warlock', 'Master', 'core', 414),
  N('Plaguebearer', 'Elite', 'core', 415),
  N('Nurgling', 'Troop', 'core', 416),
  N('Putricifex, Herald of Nurgle', 'Master', 'core', 416),
  N('Chaos Fury', 'Elite', 'core', 417),
  N('The Daemonhost Suvfaeras', 'Master', 'core', 437),
  N('Sommnius Halbrel', 'Master', 'core', 437),
  N('Eldric Skinner Havofast', 'Elite', 'core', 438),
  N('Zax Holthane', 'Elite', 'core', 438),
  N('Babyfaces Ganger', 'Troop', 'core', 439),
  N('Hired Lasgun', 'Troop', 'core', 439),
  N('Scribe', 'Troop', 'core', 439),
  N('Cult Mechanicus Adept', 'Troop', 'core', 439),
  N('Furimancer', 'Master', 'within', 81),
  N('Aurellian Janissary', 'Elite', 'within', 82),
  N('Vornae Mount', 'Troop', 'within', 82),
  N('Tooth Taker', 'Elite', 'within', 83),
  N('Skreiga Clan Cultist', 'Troop', 'within', 83),
  N('Compliancer', 'Troop', 'within', 86),
  N('Vigilance Servitor', 'Elite', 'within', 87),
  N('Bloodborne Auguras', 'Master', 'within', 88),
  N('Tendrallid Thrall', 'Troop', 'within', 88),
  N('Deep Guard Enforcer', 'Elite', 'within', 92),
  N('Spiral Pit Mutant', 'Troop', 'within', 93),
  N('Veiled Mutant Noble', 'Elite', 'within', 94),
  N('Frater Consanguinitas', 'Troop', 'within', 95),
  N('Master Consanguinitas', 'Master', 'within', 95),
  N('Aquillan Miner', 'Troop', 'within', 100),
  N('Shuttle Smuggler', 'Troop', 'within', 101),
  N('Luminous Psyker', 'Elite', 'within', 102),
  N('Karkinaxi', 'Elite', 'within', 104),
  N('Servant/Starsworn', 'Troop', 'within', 105),
  N('Ardentii Proselytiser', 'Master', 'within', 106),
  N('Avennite Slaver', 'Troop', 'within', 106),
  N('Ebon Sentinels', 'Elite', 'within', 111),
  N('Lexilocutor', 'Troop', 'within', 111),
  N('Subdual Servitor', 'Troop', 'within', 112),
  N('Magos Biologis of the Forged', 'Elite', 'within', 113),
  N('Provosian Adjucator', 'Elite', 'within', 117),
  N('Hexacation Specialist', 'Troop', 'within', 119),
  N('Purveyor of Discord', 'Master', 'within', 120),
  N('Brotherhood Maledite', 'Troop', 'within', 120),
  N('Bastion Deputy', 'Troop', 'within', 123),
  N('Sons Cultist', 'Elite', 'within', 125),
  N('Rothal', 'Troop', 'without', 77),
  N('Forraliss Curator', 'Troop', 'without', 78),
  N('Magos Kiralon Burla', 'Master', 'without', 81),
  N('Kanjir Ix, Infected Leader', 'Master', 'without', 83),
  N('Ork Boy', 'Troop', 'without', 86),
  N('Ork Nob', 'Elite', 'without', 87),
  N('Freeboota', 'Elite', 'without', 87),
  N('Gregornian Warrior', 'Troop', 'without', 88),
  N('Gula', 'Troop', 'without', 89),
  N('Ivory Order Tunneleman', 'Troop', 'without', 93),
  N('Misshapen Ork Boy', 'Troop', 'without', 95),
  N('Misshapen Ork Brute', 'Elite', 'without', 95),
  N('Vouxian Stalker', 'Elite', 'without', 96),
  N('Vouxian Shade', 'Master', 'without', 96),
  N('Render', 'Elite', 'without', 98),
  N('Enveloper', 'Elite', 'without', 99),
  N('Razorclaw Beetle', 'Troop', 'without', 100),
  N('Kroot Mercenary', 'Troop', 'without', 102),
  N('Kroot Shaper', 'Elite', 'without', 102),
  N('Windrider', 'Troop', 'without', 107),
  N('Striking Scorpion', 'Elite', 'without', 107),
  N('Spiritseer', 'Master', 'without', 109),
  N('Wraithguard/Wraithblade', 'Elite', 'without', 109),
  N('Archon', 'Master', 'without', 113),
  N('Succubus', 'Master', 'without', 114),
  N('Haemonculus', 'Master', 'without', 115),
  N('Wrack', 'Elite', 'without', 115),
  N('Grotesque', 'Elite', 'without', 116),
  N('Incubus', 'Elite', 'without', 116),
  N('Mandrake', 'Elite', 'without', 117),
  N('Kabalite Warrior', 'Troop', 'without', 117),
  N('Wych', 'Elite', 'without', 118),
  N('Reaver', 'Troop', 'without', 119),
  N('Scourge', 'Troop', 'without', 119),
  N('Sslyth', 'Elite', 'without', 120),
  N('Harlequin Troupe Leader', 'Elite', 'without', 123),
  N('Harlequin Player', 'Elite', 'without', 123),
  N('Death Jester', 'Elite', 'without', 124),
  N('Shadowseer', 'Master', 'without', 125),
  N('Solitaire', 'Master', 'without', 126),
  N('Var Kavas Bonepicker', 'Troop', 'beyond', 80),
  N('Warpwhisp', 'Troop', 'beyond', 81),
  N('Sss’Elgiagin, Daemon Herald', 'Master', 'beyond', 81),
  N('Nexene Ganger', 'Elite', 'beyond', 86),
  N('Nexene Inmate', 'Troop', 'beyond', 86),
  N('Nexene Turnkey', 'Elite', 'beyond', 87),
  N('Saint Akalrus/Ch’phor’tca', 'Master', 'beyond', 92),
  N('Recollector Cultist', 'Troop', 'beyond', 93),
  N('Greil Samak', 'Master', 'beyond', 96),
  N('The Lord of Wrath', 'Master', 'beyond', 102),
  N('Bloodletter', 'Elite', 'beyond', 106),
  N('Herald of Khorne', 'Master', 'beyond', 106),
  N('Flesh Hound', 'Troop', 'beyond', 107),
  N('Juggernaut', 'Elite', 'beyond', 108),
  N('Bloodthirster', 'Master', 'beyond', 109),
  N('Herald of Tzeentch', 'Master', 'beyond', 113),
  N('Horror of Tzeentch', 'Elite', 'beyond', 113),
  N('Flamer of Tzeentch', 'Elite', 'beyond', 114),
  N('Screamer of Tzeentch', 'Troop', 'beyond', 114),
  N('Lord of Change', 'Master', 'beyond', 115),
  N('Beast of Nurgle', 'Elite', 'beyond', 118),
  N('Plague Drone', 'Elite', 'beyond', 118),
  N('Herald of Nurgle', 'Master', 'beyond', 119),
  N('Great Unclean One', 'Master', 'beyond', 119),
  N('Daemonette', 'Elite', 'beyond', 122),
  N('Herald of Slaanesh', 'Master', 'beyond', 123),
  N('Seeker of Slaanesh', 'Elite', 'beyond', 123),
  N('Fiend of Slaanesh', 'Elite', 'beyond', 124),
  N('Keeper of Secrets', 'Master', 'beyond', 125),
  N('Daemon Prince', 'Master', 'beyond', 128),
  N('Oath-Captain Kaytian Nils', 'Elite', 'gods', 43),
  N('Sanctionary Ghenner Kleyne', 'Troop', 'gods', 43),
  N('Krumb, Dreg Informant', 'Elite', 'gods', 44),
  N('Vornas Crimson, Gang Leader', 'Elite', 'gods', 44),
  N('Red Walk Lieutenant', 'Elite', 'gods', 45),
  N('Red Walk Ganger', 'Troop', 'gods', 45),
  N('Red Walk Heavy', 'Troop', 'gods', 45),
  N('D’Layne Travers', 'Elite', 'gods', 46),
  N('Hashian Trels', 'Elite', 'gods', 47),
  N('Kreaytex', 'Elite', 'gods', 48),
  N('Frohrn the Slayer', 'Master', 'gods', 48),
  N('Champion of Gwydrae', 'Elite', 'gods', 49),
  N('Shaman of the Gwydrae', 'Elite', 'gods', 49),
  N('Gwydrae Nomad', 'Troop', 'gods', 50),
  N('Balthios D’Harn', 'Elite', 'gods', 51),
  N('Golsken Hresk', 'Master', 'gods', 52),
  N('Jarrik Tyrnel', 'Elite', 'gods', 53),
  N('Trade Sable Smuggler', 'Troop', 'gods', 53),
  N('Inheritor Proselyte', 'Troop', 'gods', 54),
  N('Tech-Priest Iyathson', 'Elite', 'gods', 55),
  N('Lord-Captain Aristide Anzaforr', 'Master', 'gods', 103),
  N('Commander Jyrgan Hessiial', 'Elite', 'gods', 104),
  N('Anzaforr Armsman', 'Troop', 'gods', 104),
  N('Eldar Ranger Morrinoe', 'Elite', 'gods', 105),
  N('Jarrad Cincayde', 'Elite', 'gods', 106),
  N('Preacher Nessiah Lazarun', 'Elite', 'gods', 106),
  N('Confessor Graves', 'Elite', 'gods', 107),
  N('Inheritor Disciple', 'Elite', 'gods', 107),
  N('Praesul Parathas Hayne', 'Elite', 'gods', 107),
  N('Lord Jeronius Pyre', 'Master', 'gods', 138),
  N('Mournful Guard Warden', 'Elite', 'gods', 139),
  N('Mournful Guard', 'Troop', 'gods', 139),
  N('Ossurian Custodian', 'Troop', 'gods', 140),
  N('Arch-rector Carolus Renthear', 'Master', 'gods', 140),
  N('Daemon Prince Suvfaeras', 'Master', 'gods', 141),
  N('Ferrue Fayne, The Pestifex', 'Master', 'gmkit', 23),
  N('Animated Corpses', 'Troop', 'gmkit', 23),
  N('Oath-Captain Kaytian Nils', 'Elite', 'gmkit', 24),
  N('Vornas Crimson, Gang Leader', 'Elite', 'gmkit', 24),
  N('Red Walk Gangers', 'Troop', 'gmkit', 25),
  N('Aynthrexes, Herald of Nurgle', 'Master', 'gmkit', 25)
];

/* ------------------------------ the Ordos' armoury ------------------------------ */

// Written as gear.js writes `stats`.
const G = (ordo, name, kind, avail, stats, book, page) => ({ ordo, name, kind, avail, stats, book, page });
export const ORDO_ARMOURY = [
  G('hereticus', 'Godwyn-De’az Bolt Pistol', 'Pistol', 'Extremely Rare', '40m · S/2/– · 1d10+5 X · Pen 4 · Clip 10 · Reliable, Tearing', 'within', 43),
  G('hereticus', 'Godwyn-De’az Bolter', 'Basic', 'Very Rare', '90m · S/2/– · 1d10+5 X · Pen 4 · Clip 30 · Reliable, Tearing', 'within', 43),
  G('hereticus', 'Gorgon Chemical Flamer', 'Basic', 'Very Rare', '20m · S/–/– · 1d10+4 E · Pen 2 · Clip 6 · Corrosive, Felling (1), Flame, Spray, Toxic (2)', 'within', 43),
  G('hereticus', 'Psyk-Out Grenade', 'Thrown', 'Extremely Rare', 'SB×3 · 1d10 X · Pen 0 · Blast (3), Smoke (3)', 'within', 44),
  G('hereticus', 'Electro-Flail', 'Melee', 'Rare', '1d10+2 R · Pen 0 · Flexible, Shocking', 'within', 46),
  G('hereticus', 'Power Stake', 'Melee', 'Very Rare', '1d10+7 E · Pen 5 · Power Field, Sanctified, Unbalanced', 'within', 46),
  G('hereticus', 'Praesidium Protectiva', 'Melee', 'Very Rare', '1d10 I · Pen 0 · Defensive · AP 4 body and shield arm · force field 35', 'within', 46),
  G('hereticus', 'Rosarius', 'Force Field', 'Extremely Rare', 'Protection 50', 'within', 48),
  G('hereticus', 'Sanctified Ammunition', 'Ammunition', 'Rare', 'Weapon gains Sanctified', 'within', 47),
  G('hereticus', 'Hexagrammatic Wards', 'Armour Upgrade', 'Extremely Rare', '+20 to resist psychic attack; AP doubled against psychic hits', 'within', 49),
  G('malleus', 'Psycannon', 'Heavy', 'Near Unique', '120m · –/2/5 · 2d10+5 X · Pen 5 · Clip 40 · Daemonbane, Reliable, Tearing', 'beyond', 41),
  G('malleus', 'Incinerator', 'Basic', 'Extremely Rare', '30m · S/–/– · 1d10+6 E · Pen 6 · Clip 10 · Daemonbane, Flame, Spray', 'beyond', 41),
  G('malleus', 'Argent Globe', 'Thrown', 'Extremely Rare', 'SB×3 · 2d10 X · Pen 2 · Blast (3), Crippling (3) against daemons, Sanctified', 'beyond', 41),
  G('malleus', 'Ordo Malleus Power Glaive', 'Melee', 'Extremely Rare', '3m · 1d10+8 E · Pen 5 · Balanced, Power Field, Proven (4), Sanctified', 'beyond', 42),
  G('malleus', 'Force Hammer', 'Melee', 'Extremely Rare', '2d10 R · Pen 0 · Force, Unbalanced', 'beyond', 42),
  G('malleus', 'Psybolts', 'Ammunition', 'Extremely Rare', 'Weapon gains Daemonbane and Sanctified, ignores psychic protection, +1 damage per Psy Rating', 'beyond', 44),
  G('malleus', 'Pentagramatic Wards', 'Armour Upgrade', 'Extremely Rare', 'Daemons in melee with the wearer test Willpower at −20 or suffer for it', 'beyond', 45),
  G('malleus', 'Icon of the Just', 'Force Field', 'Extremely Rare', 'Protection 55', 'beyond', 46),
  G('malleus', 'Banishing Rod', 'Wargear', 'Very Rare', 'Psykers within 5 metres cannot push, and their Psychic Phenomena results are lower', 'beyond', 47),
  G('malleus', 'Psyocculum', 'Wargear', 'Rare', 'Worn, it lights up psykers and daemons in white', 'beyond', 47),
  G('xenos', 'Adaptive Logis-Engine', 'Tool', 'Extremely Rare', 'Opens alien devices to Security on a Hard (−20) test', 'without', 44),
  G('xenos', 'Digi-Weapon', 'Pistol', 'Near Unique', '3m · S/–/– · 1d10+2 E · Pen 0 · Clip 1 · Reliable', 'without', 44),
  G('xenos', 'Firesprite Needler', 'Pistol', 'Extremely Rare', '30m · –/4/8 · 1d10+2 R · Pen 2 · Clip 16 · Inaccurate, Toxic (2)', 'without', 44),
  G('xenos', 'Ghostblade', 'Melee', 'Extremely Rare', '1d10+5 E · Pen 6 · Felling (4), Overheats, Razor Sharp', 'without', 44),
  G('xenos', 'Quillgun', 'Basic', 'Very Rare', '120m · S/–/– · Clip 3 · venenum quill 1d10+1 I, Pen 3, Toxic (4)', 'without', 44),
  G('xenos', 'Stasis Cage', 'Tool', 'Extremely Rare', 'Holds anything up to Size 7 for five hours', 'without', 44)
];

/* ------------------------------ Subtlety ------------------------------

   0 to 100, which the GM keeps secret (core pp. 270-276). It starts at 50. The
   app's own track (patrons.js) is Imperium Maledictum's 10 to 1 and has the
   bands but not what moves them; the tens digit joins the two. */

export const SUBTLETY = { start: 50, min: 0, max: 100, bonus: 20, page: 270 };
export const clampSubtlety = (n) => Math.max(SUBTLETY.min, Math.min(SUBTLETY.max, Math.round(Number(n) || 0)));
export const subtletyToTrack = (n) => Math.max(1, Math.min(10, Math.ceil(clampSubtlety(n) / 10)));

export const SUBTLETY_SHIFTS = [
  { id: 'cover', dir: 1, name: 'A false name or a disguise that holds', roll: '1d5', big: '1d10' },
  { id: 'unseen', dir: 1, name: 'The job done and nobody saw', roll: '1d5', big: '1d10' },
  { id: 'authority', dir: -1, name: 'The Inquisition’s authority used to open a door', roll: '1d5', big: '1d10' },
  { id: 'threat', dir: -1, name: 'Somebody threatened', roll: '1d5', big: '1d10' },
  { id: 'fight', dir: -1, name: 'A fight, whoever won', roll: '1d5', big: '1d10' },
  { id: 'master', dir: -1, name: 'Your Inquisitor’s Influence borrowed for a test', flat: 2 }
];

// A Subtlety roll tilts a test 20 one way or the other: a quiet party is
// better at quiet work and worse at being obeyed, and a loud one the reverse.
export function subtletyModifier({ subtlety, roll, favours }) {
  const quiet = roll <= clampSubtlety(subtlety);
  return (favours === 'subtle') === quiet ? SUBTLETY.bonus : -SUBTLETY.bonus;
}
// Reaching a new system, word has yet to catch up: 2d10 back towards 50, never past it.
export function subtletyOnArrival(subtlety, twoD10) {
  const s = clampSubtlety(subtlety);
  if (s > SUBTLETY.start) return Math.max(SUBTLETY.start, s - twoD10);
  if (s < SUBTLETY.start) return Math.min(SUBTLETY.start, s + twoD10);
  return s;
}

/* ------------------------------ Inquests ------------------------------

   An investigation the party chooses, scored (Enemies Within pp. 62-71). Points
   come from clues, enough of them bring a Revelation, and a Revelation brings a
   Confrontation. */

export const INQUEST_SCOPES = [
  { id: 'minoris', name: 'Minoris', points: 600, confrontations: [1, 3], influence: 3 },
  { id: 'majoris', name: 'Majoris', points: 900, confrontations: [2, 5], influence: 5 },
  { id: 'extremis', name: 'Extremis', points: 1200, confrontations: [4, null], influence: 7 }
];
export const CLUE_VALUES = { minor: 50, major: 100, vital: 200 };
export const INQUEST = { revelationEvery: 300, perDegree: 10, leadBonus: 25, spareClues: 1.5, page: 62 };
export const inquestScope = (id) => INQUEST_SCOPES.find((s) => s.id === id) || null;

// A clue found: what it is worth, 10 for each degree either way, 25 more if the lead investigator's past bears on it.
export const cluePoints = ({ weight, degrees = 0, lead = false }) =>
  (CLUE_VALUES[weight] || 0) + degrees * INQUEST.perDegree + (lead ? INQUEST.leadBonus : 0);

export function inquestStatus({ scope, points = 0, revelations = null } = {}) {
  const s = inquestScope(scope);
  if (!s) return null;
  const marks = revelations || Array.from({ length: Math.ceil(s.points / INQUEST.revelationEvery) }, (_, i) => Math.min(s.points, (i + 1) * INQUEST.revelationEvery));
  const reached = marks.filter((m) => points >= m).length;
  return { marks, reached, next: marks[reached] === undefined ? null : marks[reached] - points, complete: points >= s.points };
}
export function inquestReward({ scope, points = 0, achieved = true } = {}) {
  const s = inquestScope(scope);
  if (!s) return null;
  if (points < s.points) return -Math.ceil((s.points - points) / 300);
  return achieved ? s.influence + Math.min(3, Math.floor((points - s.points) / 300)) : Math.floor(s.influence / 2);
}

// d10 (Enemies Within p. 68).
export const COMPLICATIONS = [
  { name: 'Jurisdictional Dispute', text: 'Somebody else is already investigating this. One Influence test: each success costs 1 Subtlety, each failure 10 points.' },
  { name: 'Civil Unrest', text: 'A riot, a raid or a burning buries the trail. Lose 1d10 × 10 points.' },
  { name: 'Bad Intel', text: 'One clue was never true. Lose its value and 1d10 more.' },
  { name: 'Unexpected Enemies', text: 'Someone nobody was watching attacks. Lose 1d10 Subtlety.' },
  { name: 'Betrayal', text: 'A helper was the enemy’s. Lose 50 points, and tire one level sooner for two encounters.' },
  { name: 'Undercover Operatives', text: 'The suspects are somebody’s agents. Have 100 points to spare before the Confrontation or each earns 1 less Influence.' },
  { name: 'Mistaken Identities', text: 'You are taken for someone else. Test Subtlety: lose 10 points a success, or take −5 a failure on Influence tests until this is over.' },
  { name: 'Local Colour', text: 'You have offended a custom you did not know about. Lose 1d5 Subtlety and 1d5 × 10 points.' },
  { name: 'Catspaws', text: 'The target answers to someone. 200 more points and one more Confrontation.' },
  { name: 'Calamity', text: 'Roll twice and use both.' }
];
export const COMPLICATIONS_PAGE = 68;

/* ------------------------------ Explications ------------------------------

   Research done between adventures (Enemies Without pp. 64-69): a test each
   interval, Degrees of Success added up. Four degrees on one test is a
   Breakthrough, which is worth something at once. */

export const EXPLICATION_COMPLEXITY = [
  { id: 'drudging', name: 'Drudging', interval: 'one day', mod: 0, degrees: 14 },
  { id: 'taxing', name: 'Taxing', interval: 'one week', mod: -10, degrees: 12 },
  { id: 'convoluted', name: 'Convoluted', interval: 'one month', mod: -20, degrees: 10 },
  { id: 'involved', name: 'Involved', interval: 'four months', mod: -30, degrees: 8 },
  { id: 'formidable', name: 'Formidable', interval: 'eight months', mod: -40, degrees: 7 },
  { id: 'labyrinthine', name: 'Labyrinthine', interval: 'one year', mod: -50, degrees: 6 }
];
export const EXPLICATION_GOALS = [
  { id: 'eradication', name: 'Eradication', step: '+5 to hit it in the next fight with it', done: 'Called Shots on it gain Vengeful (9) or Felling (2), and Toxic is 2 worse for it.' },
  { id: 'aegis', name: 'Aegis', step: '+5 to Dodge and Parry it in the next fight with it', done: '1 more Armour everywhere against it, and +5 to evade it.' },
  { id: 'detection', name: 'Detection', step: '+5 on Perception against it for the next session', done: '+20 to detect it, and +1 Initiative against it.' },
  { id: 'communication', name: 'Communication', step: '+10 to speak with it for the next session', done: '+10 on Interaction Skill Tests with its kind, and Peer with them costs 100 XP less.' },
  { id: 'comprehension', name: 'Comprehension', step: '+10 to investigate it for the next session', done: '+5 on Lore about it, and that Lore costs 100 XP less.' }
];
export const BREAKTHROUGH_DEGREES = 4;
// One test's result. Failing by more than the lead researcher's Intelligence Bonus undoes work.
export function explicationStep({ total = 0, success, degrees = 0, intBonus = 0 }) {
  if (success) return { total: total + degrees, breakthrough: degrees >= BREAKTHROUGH_DEGREES };
  return { total: Math.max(0, total - Math.max(0, degrees - intBonus)), breakthrough: false };
}

/* ------------------------------ exorcism ------------------------------

   What possession.js stops short of (Enemies Beyond p. 71). An opposed
   Willpower test every 1d5 hours at Very Hard, adding up degrees until they
   pass the daemon's Willpower Bonus and the victim's Corruption Bonus together. */

export const EXORCISM = {
  book: 'beyond', page: 71, base: -30, hours: '1d5',
  modifiers: [
    { id: 'self', name: 'The possessed is their own exorcist', mod: -10 },
    { id: 'bare', name: 'No holy books, symbols or incense', mod: -10 },
    { id: 'mighty', name: 'The daemon’s Influence is the greater', mod: -10 },
    { id: 'thin', name: 'The veil is thin here, or the ship is in the warp', mod: -10 },
    { id: 'sacred', name: 'On sacred ground', mod: 10 },
    { id: 'kin', name: 'The exorcist serves the daemon’s own god', mod: 10 },
    { id: 'name', name: 'Its True Name is known', mod: 30 }
  ],
  perLoreDegree: 5,
  cost: 'Each failure is one Fatigue a degree. An exorcist who passes out gains 1d10 Corruption and the rite fails.',
  after: 'The victim passes a Challenging (+0) Toughness Test or dies. Living costs 3d10 Insanity and 1d10 each of Toughness and Fellowship, for good, and leaves them hardened against the warp.'
};
export const exorcismNeeds = ({ daemonWpBonus = 0, corruption = 0 }) => daemonWpBonus + Math.floor(corruption / 10) + 1;
export const exorcismModifier = ({ ids = [], loreDegrees = 0 } = {}) =>
  EXORCISM.base + EXORCISM.modifiers.filter((m) => ids.includes(m.id)).reduce((n, m) => n + m.mod, 0) + Math.max(0, loreDegrees) * EXORCISM.perLoreDegree;
