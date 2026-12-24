// What a character looks like NOW, for the portrait: the parts of the sheet
// that show on a face and a body, read into a small record of fixed ids.
//
// The origin path says who someone was when they set out (lib/prompt.js). What
// happened since is on the sheet: the arm the Explorator lost and had
// replaced, the power armour the Arch-Militant finally acquired, the wounds
// from last session, the warp-taint creeping in, the years of voyaging that
// advances stand for. A portrait made at creation and never touched again
// stops being the character; this is what lets it keep up.
//
// A LOOK is plain data, so it can be stored with the portrait it was made
// from and compared with the sheet later: lookChanges is what the plate shows
// as "changed since this portrait", and what the endpoint tells the image
// model to change when it edits the old portrait rather than painting anew.
//
// Shared by the portrait plate (src) and the portrait endpoint (api), which
// rebuilds the look from the sheet itself rather than taking phrases from the
// client: only the fixed phrases below ever reach the image model. readLook is
// the same rule for a stored look that comes back in a request.
//
// Pure. See portraitlook.check.mjs.

/* ---- augmetics ----
   Matched in the gear list by name, because that is where the sheet keeps them
   (src/augmetics.js files every one as a gear line, its grade in front:
   "Good Bionic Arm"). {g} is where the grade's word goes. */
export const AUGMETIC_LOOKS = [
  { id: 'bionic-arm', name: 'Bionic arm', re: /\b(?:bionic|augmetic|cybernetic) arms?\b/i,
    phrase: 'one arm replaced by a {g}bionic limb of plasteel and exposed cabling',
    pair: 'both arms replaced by {g}bionic limbs of plasteel and exposed cabling' },
  { id: 'bionic-leg', name: 'Bionic leg', re: /\b(?:bionic|augmetic|cybernetic) legs?\b/i,
    phrase: 'a {g}bionic leg, pistons and cabling where flesh was',
    pair: 'both legs {g}bionic, pistons and cabling where flesh was' },
  { id: 'bionic-senses', name: 'Bionic senses', re: /\bbionic senses\b|\b(?:bionic|augmetic) (?:eyes?|optics?|ears?)\b|\boptical augmetics?\b/i,
    phrase: 'a {g}augmetic eye, a glowing lens ringed in brass, and a vox-pickup in place of one ear' },
  { id: 'bionic-respiratory', name: 'Bionic lungs', re: /\bbionic respiratory\b|\baugmetic lungs?\b/i,
    phrase: 'a {g}rebreather grille set into the throat and jaw, hoses running under the collar' },
  { id: 'miu', name: 'Mind impulse unit', re: /\bmind impulse unit\b|\bMIU\b/,
    phrase: 'a {g}mind-impulse port, a data-spike socket at the temple and the base of the skull' },
  { id: 'cortex-implant', name: 'Cortex implant', re: /\bcortex implant\b|\blogis implant\b/i,
    phrase: 'a {g}cortex implant, a brass plate bolted along one side of the skull' },
  { id: 'sub-dermal', name: 'Sub-dermal armour', re: /\bsub-?dermal armou?r\b/i,
    phrase: 'faint ridges of {g}sub-dermal armour plating under the skin' },
  { id: 'mechadendrite', name: 'Mechadendrite', re: /\bmechadendrites?\b(?! use)|\bservo-?arms?\b/i,
    phrase: 'a {g}segmented mechadendrite arching over one shoulder',
    pair: 'two {g}segmented mechadendrites arching over the shoulders' },
  { id: 'volitor', name: 'Volitor implants', re: /\bvolitor\b/i,
    phrase: '{g}volitor implants: brass struts and drive vents along the spine and shoulders' },
  { id: 'resurrection', name: 'Resurrection package', re: /\bresurrection package\b/i,
    phrase: 'a {g}cybernetic housing over the heart, glowing faintly through the clothes' }
];

// The word for each grade, where {g} goes. Common is the standard article and
// says nothing, exactly as its label does.
const GRADE_WORD = { Poor: 'crude, ill-fitting ', Common: '', Good: 'finely made ', Best: 'masterwork, near-seamless ' };
const GRADES = Object.keys(GRADE_WORD);

/* ---- armour ----
   The heaviest worn wins: one line about what covers the body, not a list.
   First match in this order, so "Light Power Armour" is power armour and not
   anything lighter its name happens to contain. */
export const ARMOUR_LOOKS = [
  { id: 'astartes', name: 'Astartes power armour', re: /\bastartes\b|\bspace marine (?:power )?armou?r\b/i,
    phrase: 'an enormous suit of Astartes power armour, slab-plated ceramite chipped by battle and hung with purity seals' },
  { id: 'ignatus', name: 'Ignatus power armour', re: /\bignatus\b/i,
    phrase: 'Ignatus power armour of the Adeptus Mechanicus: heavy brass-chased ceramite, exhaust stacks and cog-sigils, servos at every joint' },
  { id: 'sororitas', name: 'Sororitas power armour', re: /\bsororitas\b/i,
    phrase: 'Sororitas power armour: black ceramite trimmed in gold, fleur-de-lys and purity seals, votive candles on the power pack' },
  { id: 'battlesuit', name: "T'au battlesuit", re: /\bbattlesuit\b|\briptide\b/i,
    phrase: "a T'au battlesuit, its armoured cockpit open around the pilot" },
  { id: 'power', name: 'Power armour', re: /\bpower armou?r\b/i,
    phrase: 'a suit of light power armour: articulated ceramite plates over a pressurised bodyglove, servo-bundles at the joints' },
  { id: 'carapace', name: 'Carapace armour', re: /\bcarapace\b/i,
    phrase: 'rigid carapace armour plates over the chest and shoulders' },
  { id: 'xenos', name: 'Xenos armour', re: /\baeldari mesh\b|\bxeno-?mesh\b|\baspect armou?r\b|\bkabalite armou?r\b|\bt'?au (?:combat|recon)\b/i,
    phrase: 'sleek, close-fitting armour of plainly alien make' },
  { id: 'flak', name: 'Flak armour', re: /\bflak\b/i,
    phrase: 'layered flak armour, scuffed and patched' },
  { id: 'voidsuit', name: 'Void-suit', re: /\bvoid-?suit\b/i,
    phrase: 'an ornate void-suit, its helm hung at the hip' },
  { id: 'mesh', name: 'Mesh armour', re: /\bmesh (?:vest|cloak)\b/i,
    phrase: 'a fine mesh armour weave showing at the collar and cuffs' },
  { id: 'leathers', name: 'Heavy leathers', re: /\bheavy leathers?\b|\bleather armou?r\b|\b(?:grox|squig)-hide\b/i,
    phrase: 'heavy armoured leathers' },
  { id: 'bodyglove', name: 'Armoured bodyglove', re: /\bbodyglove\b|\bsynskin\b/i,
    phrase: 'a sleek armoured bodyglove' }
];

/* ---- kit that shows ----
   A few things worn or carried that change a picture. Weapons are not here:
   lib/prompt.js already gives the figure their two most telling ones. */
export const KIT_LOOKS = [
  { id: 'psychic-hood', name: 'Psychic hood', re: /\bpsychic hood\b/i,
    phrase: 'a psychic hood of crystalline circuitry rising behind the head' },
  { id: 'servo-skull', name: 'Servo-skull', re: /\bservo-?skull\b/i,
    phrase: 'a servo-skull hovering at the shoulder' },
  { id: 'rosarius', name: 'Rosarius', re: /\brosarius\b/i,
    phrase: 'a rosarius on a chain at the throat' },
  { id: 'refractor', name: 'Refractor field', re: /\brefractor field\b/i,
    phrase: 'the faint shimmer of a refractor field around the figure' },
  { id: 'conversion', name: 'Conversion field', re: /\bconversion field\b/i,
    phrase: 'the crackling halo of a conversion field' },
  { id: 'cameleoline', name: 'Cameleoline cloak', re: /\bcameleoline\b/i,
    phrase: 'a cameleoline cloak whose edges blur into the background' },
  { id: 'respirator', name: 'Respirator', re: /\brespirator\b|\brebreather\b/i,
    phrase: 'a respirator mask hanging at the neck' }
];
export const MAX_KIT = 3;

/* ---- what the campaign has done to them ---- */

// Damage taken against the maximum: a scratch is not a portrait, half gone is.
export const WOUND_LOOKS = {
  light: { name: 'Lightly wounded', phrase: 'fresh cuts and bruises, a field dressing on one arm' },
  heavy: { name: 'Badly wounded', phrase: 'badly wounded: blood-soaked bandages, a split lip and a swollen eye, standing through the pain' },
  critical: { name: 'Critically wounded', phrase: 'grievously wounded and barely standing: torn and bloody, wounds hastily stapled shut, pallid with blood loss' }
};

// The Corruption track's own bands (src/sanity.js corruptionTrack), from the
// first point: a little taint is still taint.
export const CORRUPTION_LOOKS = {
  tainted: { name: 'Tainted', at: 1, phrase: 'the faintest wrongness about the eyes, which catch a light that is not there' },
  soiled: { name: 'Soiled', at: 31, phrase: 'an unhealthy pallor, veins darkened at the temples, a sickly gleam in the eyes' },
  debased: { name: 'Debased', at: 61, phrase: 'warp-taint plainly showing: skin mottled and wrong, an unholy light in the eyes' },
  profane: { name: 'Profane', at: 91, phrase: 'flesh twisted by mutation, a daemonic cast to the features' },
  damned: { name: 'Damned', at: 100, phrase: 'lost to Chaos: flesh warped past the human, an aura of daemonic malice' }
};

// The Insanity track's bands (src/sanity.js insanityTrack).
export const INSANITY_LOOKS = {
  unsettled: { name: 'Unsettled', at: 10, phrase: 'a haunted look about the eyes' },
  disturbed: { name: 'Disturbed', at: 40, phrase: 'sleepless, shadowed eyes and a nervous tic at the jaw' },
  unhinged: { name: 'Unhinged', at: 60, phrase: 'wild, staring eyes and an unkempt, fraying appearance' },
  deranged: { name: 'Deranged', at: 80, phrase: 'the fixed, manic stare of the deeply mad, self-inflicted marks on the skin' },
  lost: { name: 'Terminally insane', at: 100, phrase: 'utterly lost behind the eyes, muttering, the face slack and twitching' }
};

// Career rank (src/xp.js rankForXp) as years in the void. Rank 1 says
// nothing: a starting Explorer is whatever the origin path made them.
const RANK_PHRASE = (rank) => (rank >= 7
  ? 'a living legend of the Expanse, every scar and honour telling a story, grey in the hair'
  : rank >= 5 ? 'a weathered veteran of many voyages, old scars and grey at the temples'
    : rank >= 2 ? 'seasoned by several voyages, the face harder and more knowing than it was' : '');
const rankBand = (rank) => (rank >= 7 ? 4 : rank >= 5 ? 3 : rank >= 2 ? 2 : 1);

// Psy Rating as warp-light.
const PSY_PHRASE = (pr) => (pr >= 7
  ? 'warp energy blazing in the eyes, frost and arcs of power gathering in the air around the figure'
  : pr >= 4 ? 'a crackling corona of warp-light about the hands and eyes'
    : pr >= 1 ? 'faint witch-light flickering at the fingertips' : '');
const psyBand = (pr) => (pr >= 7 ? 3 : pr >= 4 ? 2 : pr >= 1 ? 1 : 0);

// The characteristic advances have pushed furthest, once it is high enough to
// show (50, the far side of a starting Explorer's best). One, not a list.
export const BEARING_LOOKS = {
  s: { name: 'Strength', phrase: 'powerfully built, heavy through the shoulders' },
  t: { name: 'Toughness', phrase: 'thick-set and hard as old iron' },
  ag: { name: 'Agility', phrase: 'lithe and poised, light on the feet' },
  ws: { name: 'Weapon Skill', phrase: 'the easy, ready stance of a practised duellist' },
  bs: { name: 'Ballistic Skill', phrase: "a marksman's steady, measuring eye" },
  int: { name: 'Intelligence', phrase: 'a sharp, calculating intelligence in the eyes' },
  per: { name: 'Perception', phrase: 'a hawk-like watchfulness that misses nothing' },
  wp: { name: 'Willpower', phrase: 'an iron, unbending will in the gaze' },
  fel: { name: 'Fellowship', phrase: 'a magnetic, commanding presence' }
};
export const BEARING_AT = 50;

/* ---- the look ---- */

// Own keys only: a table's prototype is not one of its entries, and
// "__proto__" coming back in a request must not read as one.
const has = (table, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(table, k);

const num = (v, lo, hi) => {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : lo;
};
const gradeOf = (label) => GRADES.find((g) => new RegExp('^\\s*(?:an?\\s+)?' + g + '\\b', 'i').test(label)) || 'Common';
// "Two Bionic Arms", "2 Mechadendrites": a line can be a pair.
const countOf = (label) => (/^\s*(?:two|2)\b|\bpair of\b|\barms\b|\blegs\b|\bmechadendrites\b/i.test(label) ? 2 : 1);

const bandOf = (table, points) => {
  let out = '';
  for (const [id, b] of Object.entries(table)) if (points >= b.at) out = id;
  return out;
};

/* The look of a sheet. Every field is optional; what is missing says nothing.
     gear        the gear list, as labels
     wounds      { taken, max }
     corruption, insanity   points
     rank        career rank, 1-8
     psyRating
     chars       characteristic totals, { ws, bs, s, t, ag, int, per, wp, fel } */
export function portraitLook(sheet = {}) {
  const s = sheet && typeof sheet === 'object' ? sheet : {};
  const gear = (Array.isArray(s.gear) ? s.gear : []).map((g) => String(g || '')).filter(Boolean).slice(0, 400);

  const augmetics = [];
  for (const a of AUGMETIC_LOOKS) {
    const lines = gear.filter((g) => a.re.test(g));
    if (!lines.length) continue;
    const n = Math.min(2, lines.reduce((k, l) => k + countOf(l), 0));
    // The best of several lines is the one that shows.
    const grade = lines.map(gradeOf).sort((x, y) => GRADES.indexOf(y) - GRADES.indexOf(x))[0];
    augmetics.push({ id: a.id, grade, n: a.pair ? n : 1 });
  }
  const armourLook = ARMOUR_LOOKS.find((a) => gear.some((g) => a.re.test(g)));
  const kit = KIT_LOOKS.filter((k) => gear.some((g) => k.re.test(g))).slice(0, MAX_KIT).map((k) => k.id);

  const w = s.wounds && typeof s.wounds === 'object' ? s.wounds : {};
  const max = num(w.max, 0, 999);
  const taken = num(w.taken, 0, 999);
  const wounds = !max || !taken ? '' : taken >= max ? 'critical' : taken * 2 > max ? 'heavy' : 'light';

  let bearing = '';
  const chars = s.chars && typeof s.chars === 'object' ? s.chars : {};
  let best = BEARING_AT - 1;
  for (const k of Object.keys(BEARING_LOOKS)) {
    const v = num(chars[k], 0, 200);
    if (v > best) { best = v; bearing = k; }
  }

  return {
    augmetics,
    armour: armourLook ? armourLook.id : '',
    kit,
    wounds,
    corruption: bandOf(CORRUPTION_LOOKS, num(s.corruption, 0, 999)),
    insanity: bandOf(INSANITY_LOOKS, num(s.insanity, 0, 999)),
    rank: num(s.rank, 1, 8),
    psy: num(s.psyRating, 0, 20),
    bearing
  };
}

// A look that came from somewhere else (a saved portrait, a request), with
// everything that is not one of the ids above dropped. null for no look.
export function readLook(v) {
  if (!v || typeof v !== 'object') return null;
  const ids = (list) => new Set(list.map((x) => x.id));
  const augIds = ids(AUGMETIC_LOOKS);
  const augmetics = [];
  for (const a of Array.isArray(v.augmetics) ? v.augmetics.slice(0, AUGMETIC_LOOKS.length) : []) {
    if (!a || !augIds.has(a.id) || augmetics.some((x) => x.id === a.id)) continue;
    augmetics.push({ id: a.id, grade: GRADES.includes(a.grade) ? a.grade : 'Common', n: a.n === 2 ? 2 : 1 });
  }
  const kitIds = ids(KIT_LOOKS);
  return {
    augmetics,
    armour: ids(ARMOUR_LOOKS).has(v.armour) ? v.armour : '',
    kit: [...new Set((Array.isArray(v.kit) ? v.kit : []).filter((k) => kitIds.has(k)))].slice(0, MAX_KIT),
    wounds: has(WOUND_LOOKS, v.wounds) ? v.wounds : '',
    corruption: has(CORRUPTION_LOOKS, v.corruption) ? v.corruption : '',
    insanity: has(INSANITY_LOOKS, v.insanity) ? v.insanity : '',
    rank: num(v.rank, 1, 8),
    psy: num(v.psy, 0, 20),
    bearing: has(BEARING_LOOKS, v.bearing) ? v.bearing : ''
  };
}

/* ---- the look in words ---- */

const byId = (list, id) => list.find((x) => x.id === id) || null;

export function augmeticPhrase(a) {
  const item = byId(AUGMETIC_LOOKS, a.id);
  if (!item) return '';
  const text = a.n === 2 && item.pair ? item.pair : item.phrase;
  return text.replace('{g}', GRADE_WORD[a.grade] || '');
}
const augmeticName = (a) => {
  const item = byId(AUGMETIC_LOOKS, a.id);
  const name = item ? item.name : a.id;
  const shown = a.n === 2 && item && item.pair ? 'Two ' + name.toLowerCase() + 's' : name;
  return a.grade && a.grade !== 'Common' ? `${shown} (${a.grade})` : shown;
};

/* The look as the sentences a prompt carries, one per part, or none at all
   for a part with nothing to say. Shared by a portrait painted from nothing
   and one edited from an earlier picture. */
export function lookPhrases(look) {
  const l = readLook(look);
  if (!l) return {};
  const armour = byId(ARMOUR_LOOKS, l.armour);
  return {
    augmetics: l.augmetics.map(augmeticPhrase).filter(Boolean),
    armour: armour ? armour.phrase : '',
    kit: l.kit.map((k) => byId(KIT_LOOKS, k).phrase),
    condition: [
      l.wounds ? WOUND_LOOKS[l.wounds].phrase : '',
      l.corruption ? CORRUPTION_LOOKS[l.corruption].phrase : '',
      l.insanity ? INSANITY_LOOKS[l.insanity].phrase : ''
    ].filter(Boolean),
    bearing: [
      RANK_PHRASE(l.rank),
      l.bearing ? BEARING_LOOKS[l.bearing].phrase : '',
      PSY_PHRASE(l.psy)
    ].filter(Boolean)
  };
}

// A short line for a saved portrait: what it shows that a bare sheet would not.
export function lookCaption(look) {
  const l = readLook(look);
  if (!l) return '';
  const armour = byId(ARMOUR_LOOKS, l.armour);
  return [
    `Rank ${l.rank}`,
    ...l.augmetics.map(augmeticName),
    armour ? armour.name : '',
    l.wounds ? WOUND_LOOKS[l.wounds].name : '',
    l.corruption ? 'Corruption: ' + CORRUPTION_LOOKS[l.corruption].name : '',
    l.insanity ? 'Insanity: ' + INSANITY_LOOKS[l.insanity].name : ''
  ].filter(Boolean).join(' · ');
}

/* What changed between the look a portrait was made from and the sheet now.
   Each change in two words: `label`, short, for the plate to show, and `edit`,
   an instruction for the image model editing the old portrait. Empty when the
   portrait is still the character. A portrait with no look (one uploaded or
   made before looks were kept) has nothing to compare, and gives []. */
export function lookChanges(before, after) {
  const a = readLook(before);
  const b = readLook(after);
  if (!a || !b) return [];
  const out = [];
  const add = (label, edit) => out.push({ label, edit });

  for (const x of b.augmetics) {
    const was = a.augmetics.find((y) => y.id === x.id);
    if (!was) add('+ ' + augmeticName(x), `Add ${augmeticPhrase(x)}.`);
    else if (was.grade !== x.grade || was.n !== x.n) add(augmeticName(x), `The ${byId(AUGMETIC_LOOKS, x.id).name.toLowerCase()} is now ${augmeticPhrase(x)}.`);
  }
  for (const x of a.augmetics) {
    if (!b.augmetics.some((y) => y.id === x.id)) {
      const name = byId(AUGMETIC_LOOKS, x.id).name.toLowerCase();
      add('− ' + augmeticName(x), `Remove the ${name}: the flesh is whole there again.`);
    }
  }

  if (a.armour !== b.armour) {
    const now = byId(ARMOUR_LOOKS, b.armour);
    const was = byId(ARMOUR_LOOKS, a.armour);
    if (now) add(now.name, `The figure now wears ${now.phrase}${was ? `, in place of the ${was.name.toLowerCase()}` : ''}.`);
    else add('No armour', `The figure no longer wears the ${was.name.toLowerCase()}.`);
  }

  for (const k of b.kit) if (!a.kit.includes(k)) add('+ ' + byId(KIT_LOOKS, k).name, `Add ${byId(KIT_LOOKS, k).phrase}.`);
  for (const k of a.kit) if (!b.kit.includes(k)) add('− ' + byId(KIT_LOOKS, k).name, `Remove the ${byId(KIT_LOOKS, k).name.toLowerCase()}.`);

  if (a.wounds !== b.wounds) {
    if (b.wounds) add(WOUND_LOOKS[b.wounds].name, `The figure now bears the marks of the fighting: ${WOUND_LOOKS[b.wounds].phrase}.`);
    else add('Wounds healed', 'The wounds have healed: no fresh blood or bandages, only new scars.');
  }
  if (a.corruption !== b.corruption) {
    if (b.corruption) add('Corruption: ' + CORRUPTION_LOOKS[b.corruption].name, `The warp has marked the figure: ${CORRUPTION_LOOKS[b.corruption].phrase}.`);
    else add('Taint cleansed', 'No sign of warp-taint remains.');
  }
  if (a.insanity !== b.insanity) {
    if (b.insanity) add('Insanity: ' + INSANITY_LOOKS[b.insanity].name, `The mind shows in the face: ${INSANITY_LOOKS[b.insanity].phrase}.`);
    else add('Mind steadied', 'The gaze is clear and steady again.');
  }
  if (rankBand(a.rank) !== rankBand(b.rank)) {
    const p = RANK_PHRASE(b.rank);
    add(`Rank ${a.rank} → ${b.rank}`, p ? `Time has passed: ${p}.` : 'The face is younger and less weathered.');
  }
  if (psyBand(a.psy) !== psyBand(b.psy)) {
    const p = PSY_PHRASE(b.psy);
    add(`Psy Rating ${b.psy}`, p ? `The psychic power has grown: ${p}.` : 'No warp-light about the figure.');
  }
  if (a.bearing !== b.bearing && b.bearing) {
    add(BEARING_LOOKS[b.bearing].name, `Now: ${BEARING_LOOKS[b.bearing].phrase}.`);
  }
  return out;
}
