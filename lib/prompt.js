// Builds the portrait prompt from a character's origin path.
//
// The whole point is that two Explorators with different origins do not get the
// same picture, so every one of the 48 origin options — human and xenos alike —
// carries a visual phrase.
// A name alone ("Scapegrace") means nothing to an image model; "a branded mark
// of past disgrace half-hidden by the collar" does.
//
// Keyed by the option id, with the display name as a fallback key so a sheet
// imported by name still resolves. Unknown values degrade to the bare name
// rather than dropping out — a slightly flat prompt beats a wrong one.
//
// Gender is now passed as an optional field. When present it is used as an
// adjective ("male", "female") rather than a pronoun, which gives image models
// a clear signal without triggering the multi-figure problem that "they" causes.
//
// Pure, and outside /api so Vercel does not count it against the function cap.
// See prompt.check.mjs.

import { portraitLook, readLook, lookPhrases, lookChanges } from "./portraitlook.js";

const SETTING = {
  death: "a predatory jungle-choked ruin under a bruised alien sky, venomous flora crowding fallen stone",
  void: "the cramped, cable-strewn interior of a void ship, hard starlight through scarred armourglass",
  forge: "a gargantuan archeotech megastructure resembling a holy cathedral of forgotten logic, cogitator banks and sacred machinery rising into the dark",
  hive: "a vertiginous hive-city canyon, rusted ductwork and smog-lit walkways stacked endlessly overhead",
  imperial: "a soot-stained Imperial cathedral plaza, aquila statuary and hanging banners above pilgrim crowds",
  noble: "a decaying baroque palace hall, gilt mouldings and dust-heavy velvet under a shattered skylight",
  fortress: "a rockcrete curtain wall under a smoke-dark sky, gun emplacements stacked in tiers and searchlights sweeping the killing ground",
  // Xenos careers use their species as the "home world" step (see NAMES).
  aeldari: "the crystalline, singing wraithbone architecture of an Aeldari craftworld, bladed spires against a star-flecked void",
  ork: "a ramshackle Ork encampment of scavenged scrap-metal and mismatched armour plating, belching promethium exhaust under a smog-red sky",
  kroot: "a humid alien wilderness thick with fungal growth, a Kroot warspear's camp of bone and hide-strung totems half-hidden in the canopy",
  drukhari: "the towering black spires and webway conduits of Commorragh, lit by cruel shards of violet and crimson light",
  tau: "a clean, geometric T'au sept enclave of pale composite structures, drone traffic humming overhead",
};

const CAREER = {
  explorator:
    "heavily augmented and clad in oil-stained crimson and black Mechanicus robes, the cowl pulled low over a predominantly mechanical head, multiple glowing green optical lenses, vox-grilles and data-ports piercing the cowl in place of human eyes, a multi-jointed servo-arm extending from the back",
  roguetrader:
    "wearing a magnificent long coat of void-silk and gold brocade, rings of office on gauntleted fingers, a Warrant of Trade sealed in a scroll case at the hip",
  archmilitant:
    "a scarred veteran in layered flak and trophy-hung carapace plate, bandoliers crossed over the chest",
  astropath:
    "soul-bound and hollow-cheeked, the eyes burned to blind sockets, warp-frost riming heavy sanctioned robes",
  missionary:
    "in weather-beaten ecclesiastical vestments, a heavy rosarius and a chained tome at the belt",
  navigator:
    "of a great Navigator House, the warp-eye hidden behind a warded blindfold, high stiff collar above mutant-pale skin",
  seneschal:
    "in immaculate dark formal dress, a cogitator monocle at one eye and ledgers chained at the waist",
  voidmaster:
    "in a worn flight jacket and rebreather rig, an augmetic targeting lens over one eye",
  bladedancer:
    "a lithe duellist in close-cut flexweave and light carapace plate, a long mono-blade in "
    + "each hand, caught mid-step as though the fight were a dance",
  eldarcorsair:
    "an Aeldari Corsair in dark synthfibre and bone-pale armour plates, twin blades and a shuriken pistol at the hip, an air of ancient and alien grace",
  orkfreebooter:
    "a hulking green-skinned Ork Freebooter in scavenged plate and pirate finery, gold teeth bared in a grin, a crude choppa slung across the back",
  krootmercenary:
    "a lean, avian-featured Kroot Mercenary in tribal harness and bone ornaments, a feathered head-crest raised, a long-barrelled kroot rifle held ready",
  drukharibeliever:
    "a lithe Drukhari Kabalite Warrior in segmented black-and-bone armour, cruel splinter weapons at the ready, an aura of predatory, immortal cruelty",
  acolyte:
    "an Acolyte of the Holy Ordos in a worn long coat over concealed armour, a sidearm close to hand and a sealed dataslate at the belt, watchful and unremarkable by design",
  taufirewarrior:
    "a disciplined T'au Fire Warrior in pale composite battle-dress, a pulse rifle held ready, a small drone hovering at the shoulder",
};

// Membership below matches STEPS in the app, checked against SHEET_CATALOG by
// scripts/audit-parse.mjs. Two were filed under the wrong step at first —
// Tainted is a Lure of the Void, not a Birthright, and Press-Ganged is a Trial,
// not a Lure — and each silently produced no art direction.
const BIRTHRIGHT = {
  scavenger: "wiry and underfed, salvaged trinkets wired to the gear",
  scapegrace: "a branded mark of past disgrace half-hidden by the collar",
  stubjack: "knuckles broken and re-set, gang ink showing under the cuffs",
  creed: "devotional scripture stitched into every seam",
  savant: "ink-stained fingers and a bundle of annotated parchment",
  vaunted: "carrying the polished bearing and fine cut of high birth",
  trooper: "a soldier's webbing and a cut-down flak vest, kit worn smooth at every edge and a thousand-yard steadiness",
};

const LURE = {
  tainted: "a subtle, unsettling mutation at the hairline",
  criminal: "a concealed blade and a wary, sidelong watchfulness",
  renegade: "a defaced Imperial insignia, filed down but still legible",
  duty: "an oath-scroll wax-sealed to the breastplate",
  zealot: "a fervent, fever-bright intensity",
  destiny: "a faint and uncanny air of inevitability",
};

const TRIALS = {
  press: "an iron press-gang cuff still locked on one wrist",
  calamity: "old burn-scars and ingrained ash across one side of the face",
  shiplorn: "the salvaged nameplate of a lost ship worn as a talisman",
  darkvoyage: "a thousand-yard stare and warp-bleached hair",
  vendetta: "a rival's honour-token nailed to the belt",
  handofwar: "a campaign's worth of battle plate, cracked and field-welded",
};

const MOTIVATION = {
  endurance: "a grim, unbreakable set to the jaw",
  fortune: "avarice barely veiled, wealth displayed on every finger",
  vengeance: "a cold and fixed hatred in the gaze",
  renown: "a practised heroic bearing held for an unseen audience",
  pride: "imperious disdain, the chin raised",
  prestige: "every surface ornamented to advertise standing",
};

// Display name -> id, so a sheet that carries "Void Born" resolves like "void".
const byName = (table, names) => {
  const out = {};
  for (const [id, text] of Object.entries(table)) out[id] = text;
  for (const [name, id] of Object.entries(names)) {
    if (table[id]) out[name.toLowerCase()] = table[id];
  }
  return out;
};

const NAMES = {
  "Death World": "death", "Void Born": "void", "Forge World": "forge",
  "Hive World": "hive", "Imperial World": "imperial", "Noble Born": "noble",
  "Fortress World": "fortress",
  Scavenger: "scavenger", Scapegrace: "scapegrace", Stubjack: "stubjack",
  Trooper: "trooper",
  "Child of the Creed": "creed", Savant: "savant", Vaunted: "vaunted",
  Tainted: "tainted",
  Criminal: "criminal", Renegade: "renegade", "Duty Bound": "duty",
  Zealot: "zealot", "Chosen by Destiny": "destiny", "Press-Ganged": "press",
  Calamity: "calamity", "Ship-Lorn": "shiplorn", "Dark Voyage": "darkvoyage",
  "High Vendetta": "vendetta", "The Hand of War": "handofwar",
  Endurance: "endurance", Fortune: "fortune", Vengeance: "vengeance",
  Renown: "renown", Pride: "pride", Prestige: "prestige",
  "Rogue Trader": "roguetrader", "Arch-Militant": "archmilitant",
  "Astropath Transcendent": "astropath", Explorator: "explorator",
  Missionary: "missionary", Navigator: "navigator", Seneschal: "seneschal",
  "Void-Master": "voidmaster",
  "Bladedancer": "bladedancer",
  Acolyte: "acolyte",
  // Xenos "home worlds" (the app's step id is the species itself) and careers.
  Aeldari: "aeldari", Ork: "ork", Kroot: "kroot", Drukhari: "drukhari", "T'au": "tau",
  "Eldar Corsair": "eldarcorsair", "Ork Freebooter": "orkfreebooter",
  "Kroot Mercenary": "krootmercenary",
  "Drukhari Kabalite Warrior": "drukharibeliever",
  "T'au Fire Warrior": "taufirewarrior",
};

/* What a species looks like, said outright. The setting says where and the
   career phrase says what, but an image model told only "T'au Fire Warrior"
   paints a human in pale armour. A T'au is blue-skinned and has no nose, so
   the body is spelled out, and "not a human" is said because the model
   otherwise drifts back to the human face the rest of the prompt describes.

   "No nose" alone did not hold: an image model handed the word draws the
   thing, negated or not, and a portrait kept coming back with a human nose on
   a blue face. So the face is also said by what IS there (skin running
   unbroken from the brow to the mouth, a bare flat plane, smooth as a
   dolphin's), once in the sentence about the figure and again, as FACE, near
   the end of the prompt, where the model weighs it most.
   Keyed by the species' own step id; the career's id also marks one, so a
   character with only the career (a sheet imported by career name) is
   still drawn right. */
const SPECIES = {
  tau: "an alien T'au, not a human: blue skin (a cool slate blue) and a flat, smooth face like a carved mask, the skin running unbroken from the brow to a small, thin-lipped mouth, with no nose and no nostrils at all",
};
// The face again, near the end of the prompt (see above).
const FACE = {
  tau: "The T'au's face is flat from every angle, even in profile: smooth as a dolphin's, a bare blue plane between the eyes and the mouth with nothing raised on it, and no human nose.",
};
const SPECIES_OF = { tau: "tau", taufirewarrior: "tau" };

const speciesKey = (homeWorld, career) => {
  for (const v of [homeWorld, career]) {
    const raw = String(v || "").trim();
    if (!raw) continue;
    const key = String(NAMES[raw] || raw).toLowerCase();
    if (SPECIES_OF[key]) return SPECIES_OF[key];
  }
  return "";
};

// The sentence about the body, or "" for a character with nothing special to say.
export function speciesFor(homeWorld, career) {
  return SPECIES[speciesKey(homeWorld, career)] || "";
}

// The face once more, for the end of the prompt, or "".
export function faceFor(homeWorld, career) {
  return FACE[speciesKey(homeWorld, career)] || "";
}

const TABLES = {
  homeWorld: byName(SETTING, NAMES),
  home: byName(SETTING, NAMES),        // the app's step id for the same thing
  career: byName(CAREER, NAMES),
  birthright: byName(BIRTHRIGHT, NAMES),
  lure: byName(LURE, NAMES),
  trials: byName(TRIALS, NAMES),
  motivation: byName(MOTIVATION, NAMES),
};

// Every option name is unique across the six steps, so a value can be resolved
// without knowing its step. Consulted only after the named step misses: it is
// what keeps a mis-filed option from silently losing its phrase, which is how
// Tainted and Press-Ganged went missing.
const ANY = Object.assign({}, ...Object.values(TABLES));

// A phrase for one origin choice, or "" when nothing describes it.
export function phraseFor(step, value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  const table = TABLES[step];
  if (!table) return "";               // an unknown step is a caller error
  const key = raw.toLowerCase();
  return table[raw] || table[key] || ANY[raw] || ANY[key] || "";
}

// Deliberately unanchored: 40k weapon names compound, so \bgun\b would miss
// Hellgun, Lasgun, Boltgun and Autopistol. "power", "chain" and "las" are left
// out as prefixes — they match Power Pack and Chain Coif, and the weapons that
// carry them (Power Axe, Chainsword, Lasgun) are caught by their noun anyway.
const WEAPON_WORDS = /(axe|sword|blade|knife|gun|pistol|rifle|bolt|stub|flamer|melta|plasma|staff|maul|hammer|spear|whip|lance|cannon|launcher|revolver)/i;

// The two most characterful weapons, longest name first: "good-craftsmanship
// Power Axe" says more than "knife".
export function weaponsFrom(gear) {
  return (Array.isArray(gear) ? gear : [])
    .map((g) => String(g || "").trim())
    .filter((g) => g && WEAPON_WORDS.test(g))
    .sort((a, b) => b.length - a.length)
    .slice(0, 2);
}

/* What the campaign has made of them, from the sheet (lib/portraitlook.js):
   augmetics, armour, wounds, taint, years. Only the fixed phrases there reach
   the prompt; the sheet's own words never do. A request with no sheet still
   has its gear, and so its augmetics and armour. */
export function lookOf(identity = {}) {
  const sheet = identity.sheet && typeof identity.sheet === "object" ? identity.sheet : {};
  return portraitLook({ ...sheet, gear: identity.gear });
}

function lookSentences(look) {
  const p = lookPhrases(look);
  return [
    p.augmetics && p.augmetics.length ? ` Augmetics: ${p.augmetics.join("; ")}.` : "",
    p.armour ? ` Wearing ${p.armour}.` : "",
    p.kit && p.kit.length ? ` Also: ${p.kit.join("; ")}.` : "",
    p.condition && p.condition.length ? ` Condition: ${p.condition.join("; ")}.` : "",
    p.bearing && p.bearing.length ? ` Bearing: ${p.bearing.join("; ")}.` : "",
  ].join("");
}

// The parts both prompts share: who, what, and what they carry.
function figure(identity) {
  const { name, gender, homeWorld, birthright, lure, trials, motivation, career, gear } = identity;
  // Career phrase reads as an apposition after the name; a career the table
  // does not know still gets named so the model has the archetype.
  const careerPhrase = phraseFor("career", career)
    || (career ? `a ${career} of the Imperium` : "an Imperial voidfarer");
  const details = [
    phraseFor("birthright", birthright),
    phraseFor("lure", lure),
    phraseFor("trials", trials),
    phraseFor("motivation", motivation),
  ].filter(Boolean);
  const weapons = weaponsFrom(gear);
  const arms = weapons.length === 0 ? ""
    : weapons.length === 1
      ? ` Wielding a ${weapons[0]}.`
      : ` Wielding a massive ${weapons[0]}, with a ${weapons[1]} slung across the back.`;
  const genderDesc = gender === 'Male' ? 'male ' : gender === 'Female' ? 'female ' : '';
  const subject = String(name || "").trim() || "a nameless Imperial explorer";
  return {
    who: `${genderDesc}${subject}, ${careerPhrase}`,
    details, arms,
    species: speciesFor(homeWorld, career),
    face: faceFor(homeWorld, career),
  };
}

export function buildPrompt(identity = {}) {
  const { homeWorld, concept } = identity;
  const setting = phraseFor("homeWorld", homeWorld)
    || "a vast, grime-caked Imperial interior of black iron and worn brass";
  const f = figure(identity);

  return [
    "A cinematic, highly detailed photorealistic render in the grimdark aesthetic ",
    `of Warhammer 40,000, set in ${setting}.`,
    ` A single central figure: ${f.who}.`,
    f.species ? ` The figure is ${f.species}.` : "",
    f.details.length ? ` Distinguishing details: ${f.details.join("; ")}.` : "",
    lookSentences(lookOf(identity)),
    f.arms,
    concept ? ` ${String(concept).trim().slice(0, 300)}` : "",
    " The primary lighting is harsh, cold green and amber illumination from",
    " scattered cogitator screens and sacred unguent candles, struggling against",
    " deep, oppressive shadows. Grime, ancient dust, sacred etchings and",
    " corrosion blanket every surface; the air is thick with smoke and heavy dust.",
    " Portrait orientation, head and shoulders filling the upper half, cinematic",
    " depth of field focused tightly on the figure, heavy grain and visible",
    " texture.",
    f.face ? ` ${f.face}` : "",
    " No text, no watermark, no border, no additional figures.",
  ].join("");
}

/* THE SAME PORTRAIT, LATER. Sent with the character's current portrait as
   the picture to edit, so the face the table knows stays the face: the model
   is told to keep the person and the picture and change only what the sheet
   says has changed since it was made. `since` is the look that portrait was
   made from (stored with it); without one, nothing is known to have changed
   and the picture is simply brought up to the sheet as it stands. */
export function buildEvolvePrompt(identity = {}, since = null) {
  const now = lookOf(identity);
  const changes = lookChanges(readLook(since), now);
  const f = figure(identity);
  return [
    `Edit the attached portrait. It shows ${f.who}.`,
    " Keep this exact person and this exact picture: the same face and features,",
    " skin, hair, eyes, build and species, the same pose and framing, the same",
    " background, palette, lighting and grimdark photorealistic style. It is the",
    " same character later in the same story, so change only what is described",
    " here and leave everything else as it is.",
    f.species ? ` The figure is ${f.species}.` : "",
    changes.length
      ? ` What has changed since this portrait: ${changes.map((c) => c.edit).join(" ")}`
      : " Bring it up to date with the figure as described below.",
    ` The figure now:${lookSentences(now) || " as in the picture."}`,
    f.arms,
    f.face ? ` ${f.face}` : "",
    " No text, no watermark, no border, no additional figures.",
  ].join("");
}
