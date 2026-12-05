/* TRIGGER ZONES: squares on the deck that do something when the party gets
   there. A tripwire, a sensor field, a pressure plate, the room where the
   ambush waits.

   The fight is played with miniatures, so nothing here knows where a model
   is standing. What the map does know is what the GM tells it as the party
   moves: the square they have got to (the viewpoint, set by revealing where
   they are or by opening a door from it), and what is in view on the table's
   screen. A trigger listens for one of those:

     entered   the party is placed on one of its squares
     seen      one of its squares comes into view on the table

   and the GM can spring any trigger by hand.

   What it does, any of:

     reveal    the fog lifts off its room
     contacts  what lies in wait in its room is brought out: seen
     doors     its room's doors slam shut, seal (shut and jammed), or open
     light     its room goes to that light: the lumens die, or come on
     hazard    its own squares catch fire, fill with gas...
     noise     a noise from it, which pings anything hidden within earshot
     cue       a sound from the ambience board
     handout   a handout up on the table's screen
     note      words for the GM alone: what happened, and what to roll

   This module is the record only, and imports nothing from the map: the map's
   own reader keeps triggers with it. Springing one is triggerfire.js.

   Pure: see triggers.check.mjs. */

export const TRIGGER_WHEN = [
  { id: 'entered', name: 'When the party steps in' },
  { id: 'seen', name: 'When the party first sees it' }
];
export const TRIGGER_DOORS = [
  { id: '', name: 'Leave the doors' },
  { id: 'closed', name: 'Slam its room’s doors shut' },
  { id: 'jammed', name: 'Seal them: shut and jammed' },
  { id: 'open', name: 'Open them' }
];
/* READY-MADE TRIGGERS: a preset fills in what a trap does and what to roll.
   Its squares and its name stay the GM's to change. Where a preset leaves a
   hazard behind, the hazard desk on the bridge (hazardrules.js) takes it from
   there, round by round. The notes say what Rogue Trader would have rolled;
   the numbers marked House are the table's. */
export const TRIGGER_PRESETS = [
  { id: 'frag_mine', name: 'Frag mine',
    patch: { when: 'entered', once: true, noise: 'explosion', hazard: '', doors: '', light: '', reveal: false, contacts: false,
      note: 'Click. Awareness (-10) spots it a step early. Agility Test to dive clear, or 2d10 X damage, Pen 0, Blast (3).' } },
  { id: 'alarm', name: 'Alarm tripwire',
    patch: { when: 'entered', once: true, noise: 'explosion', hazard: '', doors: '', light: '', reveal: false, contacts: true,
      note: 'Klaxons. Everything on the deck knows where the party is; what waited in this room comes out.' } },
  { id: 'gas_trap', name: 'Gas trap',
    patch: { when: 'entered', once: true, noise: 'door', hazard: 'toxic', doors: 'closed', light: 'smoke', reveal: false, contacts: false,
      note: 'Bulkheads slam and the vents hiss. Toughness Tests each round on the hazard desk until they get out.' } },
  { id: 'ambush', name: 'Ambush',
    patch: { when: 'seen', once: true, noise: '', hazard: '', doors: '', light: '', reveal: true, contacts: true,
      note: 'They stand up from cover. Awareness against their Concealment, or the party is Surprised.' } },
  { id: 'lumen_failure', name: 'Lumens fail',
    patch: { when: 'entered', once: true, noise: '', hazard: '', doors: '', light: 'dark', reveal: false, contacts: false,
      note: 'The lights die. Total darkness: -30 to anything that needs sight until someone brings a lamp.' } },
  { id: 'hull_breach', name: 'Hull breach',
    patch: { when: 'entered', once: true, noise: 'explosion', hazard: 'void', doors: 'jammed', light: 'dim', reveal: false, contacts: false,
      note: 'The hull gives. Doors seal. Strength Test or be dragged 1d5 m toward the hole; the hazard desk takes it from there.' } },
  { id: 'plasma_vent', name: 'Plasma vent',
    patch: { when: 'entered', once: false, noise: 'shot', hazard: 'fire', doors: '', light: '', reveal: false, contacts: false,
      note: 'A coolant line ruptures, every time something crosses it. Agility Test or catch fire.' } },
  { id: 'warp_breach', name: 'Warp breach',
    patch: { when: 'seen', once: true, noise: 'whisper', hazard: 'warp', doors: '', light: 'dim', reveal: false, contacts: false,
      note: 'The veil tears. Fear (1) on first sight; any psyker roll here adds +10 to Psychic Phenomena.' } },
  { id: 'deck_collapse', name: 'Deck collapse',
    patch: { when: 'entered', once: true, noise: 'explosion', hazard: '', doors: '', light: 'smoke', reveal: false, contacts: false,
      note: 'The plates give way. Agility (-10) or fall to the deck below: 1d10+3 Impact, and Prone.' } }
];
export const triggerPresetById = (id) => TRIGGER_PRESETS.find((p) => p.id === id) || null;

// A trigger made over to a preset: its squares kept, armed again.
export function applyTriggerPreset(t, presetId) {
  const p = triggerPresetById(presetId);
  if (!p || !t) return t;
  return readTrigger({ ...t, ...p.patch, name: p.name, id: t.id, cells: t.cells, armed: true });
}

/* EVENT CARDS: a trigger that asks the party something. Beside what it does
   when it goes off, it carries a SCENE (read out to the table) and two or
   three CHOICES. The GM takes the party's answer by pressing it; the choice's
   outcome is told and its own effects (doors, contacts, light, a hazard, a
   noise, the fog) land on the trigger's room, the same way the trigger's own
   do. A choice with no effect is the GM's to narrate.

   The presets are this builder's own: small scenes of a derelict, written to
   be dropped anywhere on a deck. */
export const MAX_CHOICES = 3;
export const CHOICE_EFFECTS = ['reveal', 'contacts', 'doors', 'light', 'hazard', 'noise'];

export const EVENT_PRESETS = [
  { id: 'dying_servitor', name: 'Dying servitor',
    scene: 'A servitor lies pinned under a fallen beam, its vox-grille clicking the same three binary phrases over and over. One of its eyes still tracks you.',
    choices: [
      { label: 'Grant it the Emperor’s Peace', outcome: 'It stills. Whatever it knew goes with it. Nothing else on the deck notices.' },
      { label: 'Plug into its memory core', outcome: 'Tech-Use (+0). Success: a fragment of the deck plan and where the nearest hostiles are. Failure: its scream carries.', noise: 'shot', reveal: true },
      { label: 'Leave it', outcome: 'It keeps clicking behind them. Later, when it matters, it is still clicking.' }
    ] },
  { id: 'sealed_reliquary', name: 'Sealed reliquary',
    scene: 'A reliquary of black iron, sealed with wax and a litany in High Gothic. Something inside shifts when you come near.',
    choices: [
      { label: 'Force it open', outcome: 'Strength (-10). Inside: a relic worth 1d5 Profit Factor, and whatever was keeping it company.', noise: 'door', contacts: true },
      { label: 'Read the litany and open it properly', outcome: 'Common Lore (Imperial Creed) (-10). Success: it opens quietly and the relic is theirs. Failure: as if forced.' },
      { label: 'Leave it sealed', outcome: 'Some things are sealed for a reason. The Explorator in the party may disagree.' }
    ] },
  { id: 'stranded_crew', name: 'Stranded crew',
    scene: 'A handful of ratings barricaded in a storeroom, half-starved, lasguns shaking. Their leader asks if you are real.',
    choices: [
      { label: 'Take them along', outcome: 'They follow. Each round of combat, one of them may soak a hit meant for a character. They slow the party to half speed.' },
      { label: 'Give them supplies and a way out', outcome: 'They tell you what they saw: the GM names one danger on the deck and where it is.', reveal: true },
      { label: 'Leave them', outcome: 'The barricade goes back up. Later, the party may hear them die.' }
    ] },
  { id: 'flickering_cogitator', name: 'Flickering cogitator',
    scene: 'A cogitator station hums back to life as you pass. A single rune pulses on the screen: OVERRIDE?',
    choices: [
      { label: 'Restore the lumens', outcome: 'The lights come up in this section. Anything hiding here is hiding a lot less well.', light: 'clear', contacts: true },
      { label: 'Override the doors', outcome: 'Every door in this room opens at once. So does every door something else was waiting behind.', doors: 'open', noise: 'door' },
      { label: 'Purge it', outcome: 'Tech-Use (-10) or it locks the room down instead.', doors: 'jammed' }
    ] },
  { id: 'whispering_vent', name: 'Whispering vent',
    scene: 'From a vent overhead, a voice that sounds like one of yours is calling your names.',
    choices: [
      { label: 'Investigate', outcome: 'Fear (1). Something in the vents has learned their voices. Willpower (+0) or the investigator gains 1 Insanity.', hazard: 'warp' },
      { label: 'Weld it shut', outcome: 'A Full Action and a Tech-Use Test. The whispering stops. For now.' },
      { label: 'Move on, quickly', outcome: 'The voice follows them for a while. It does not get tired.', noise: 'whisper' }
    ] }
];
export const eventPresetById = (id) => EVENT_PRESETS.find((p) => p.id === id) || null;

// A trigger made over to an event card: its squares kept, armed again. It
// goes off when the party steps in, and does nothing on its own but ask.
export function applyEventPreset(t, presetId) {
  const p = eventPresetById(presetId);
  if (!p || !t) return t;
  return readTrigger({
    ...t, name: p.name, id: t.id, cells: t.cells, armed: true, once: true, when: 'entered',
    reveal: false, contacts: false, doors: '', light: '', hazard: '', noise: '',
    note: 'Read the scene out and let the party choose.', scene: p.scene, choices: p.choices
  });
}

export function readChoice(v) {
  if (!v || typeof v !== 'object') return null;
  // A choice being retyped keeps its place: an emptied label reads 'Choice'.
  const label = String(v.label == null ? '' : v.label).slice(0, 60) || 'Choice';
  const word = (x) => (typeof x === 'string' && /^[a-z_]{1,24}$/.test(x) ? x : '');
  return {
    label,
    outcome: String(v.outcome == null ? '' : v.outcome).slice(0, 400),
    reveal: Boolean(v.reveal),
    contacts: Boolean(v.contacts),
    doors: TRIGGER_DOORS.some((d) => d.id === v.doors) ? v.doors : '',
    light: word(v.light),
    hazard: word(v.hazard),
    noise: word(v.noise)
  };
}

// Whether a choice changes the deck, or is the GM's to narrate.
export const choiceActs = (c) => Boolean(c && (c.reveal || c.contacts || c.doors || c.light || c.hazard || c.noise));

export const MAX_TRIGGERS = 40;
export const MAX_TRIGGER_CELLS = 400;

const ID = /^t[a-z0-9]{3,40}$/;
const WORD = /^[a-z_]{1,24}$/;
const REF = /^[a-z0-9][a-z0-9-]{0,47}$/i;
const KEY = /^-?\d{1,4},-?\d{1,4}$/;

let seq = 0;
export const newTriggerId = () => 't' + Date.now().toString(36) + (seq++).toString(36) + Math.random().toString(36).slice(2, 5);

export function readTrigger(v) {
  if (!v || typeof v !== 'object' || typeof v.id !== 'string' || !ID.test(v.id)) return null;
  const cells = [...new Set((Array.isArray(v.cells) ? v.cells : []).filter((k) => typeof k === 'string' && KEY.test(k)))]
    .slice(0, MAX_TRIGGER_CELLS);
  const word = (x) => (typeof x === 'string' && WORD.test(x) ? x : '');
  return {
    id: v.id,
    name: String(v.name == null ? '' : v.name).slice(0, 40),
    cells,
    when: TRIGGER_WHEN.some((w) => w.id === v.when) ? v.when : 'entered',
    armed: v.armed !== false,
    once: v.once !== false,
    note: String(v.note == null ? '' : v.note).slice(0, 600),
    reveal: Boolean(v.reveal),
    contacts: Boolean(v.contacts),
    doors: TRIGGER_DOORS.some((d) => d.id === v.doors) ? v.doors : '',
    light: word(v.light),
    hazard: word(v.hazard),
    noise: word(v.noise),
    cue: typeof v.cue === 'string' && REF.test(v.cue) ? v.cue : '',
    handout: typeof v.handout === 'string' && /^h[a-z0-9]{4,40}$/.test(v.handout) ? v.handout : '',
    scene: String(v.scene == null ? '' : v.scene).slice(0, 500),
    choices: (Array.isArray(v.choices) ? v.choices : []).map(readChoice).filter(Boolean).slice(0, MAX_CHOICES)
  };
}

export function readTriggers(list) {
  const seen = new Set();
  const out = [];
  for (const raw of Array.isArray(list) ? list : []) {
    const t = readTrigger(raw);
    if (!t || seen.has(t.id) || out.length >= MAX_TRIGGERS) continue;
    seen.add(t.id);
    out.push(t);
  }
  return out;
}

export const newTrigger = (n = 1) => readTrigger({ id: newTriggerId(), name: `Trigger ${n}` });

export const triggerById = (list, id) => (list || []).find((t) => t.id === id) || null;

// The trigger a square belongs to, the first that claims it.
export const triggerAt = (list, key) => (list || []).find((t) => t.cells.includes(key)) || null;

// Squares added to a trigger, or taken off it. A square belongs to one trigger
// at a time: painting it into one takes it out of any other.
export function paintTrigger(list, id, keys, on = true) {
  const add = new Set(keys);
  return readTriggers((list || []).map((t) => {
    if (t.id === id) {
      const cells = on ? [...new Set([...t.cells, ...keys])] : t.cells.filter((k) => !add.has(k));
      return { ...t, cells: cells.slice(0, MAX_TRIGGER_CELLS) };
    }
    return on ? { ...t, cells: t.cells.filter((k) => !add.has(k)) } : t;
  }));
}

export const updateTrigger = (list, id, patch) =>
  readTriggers((list || []).map((t) => (t.id === id ? { ...t, ...patch, id: t.id } : t)));

// Every trigger ready again: a deck put on the table afresh, or a GM resetting.
export const rearmAll = (list) => readTriggers((list || []).map((t) => ({ ...t, armed: true })));

// Whether anything on the deck is waiting to go off, asked before any work.
export const anyArmed = (list) => (list || []).some((t) => t.armed && t.cells.length);
