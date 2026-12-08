/* QUESTS: a reason to walk the deck the generator just drew.

   A generated deck is a set of rooms joined by corridors. A quest picks the
   room the party arrives in, walks the deck from there, and puts something
   worth reaching where it is hardest to reach:

     warden    Slay the warden. It waits in the deepest room.
     relics    Recover the relics, spread as far from each other as the deck
               allows, so the party cannot take them all from one corridor.
     rescue    Free the captive, held in a far room under guard, and bring
               them back the way you came.
     escape    The way in has collapsed behind them. Find the other way out,
               at the far end of the deck.

   What a quest leaves on the deck is made of things the map already has:
   Objective and Deployment markers, contacts (the GM's own notes of what is
   out there, never tokens), trigger zones, and the starting room. It adds one
   record of its own, `quest`, which the GM keeps: the briefing to read out,
   the GM's note, and the goals to tick off.

   Nothing here knows the game's numbers beyond the notes: the warden is a
   contact named for the GM to fill from an encounter.

   Pure: see missions.check.mjs. */

export const QUEST_TYPES = [
  { id: '', name: 'No quest' },
  { id: 'warden', name: 'Slay the warden' },
  { id: 'relics', name: 'Recover the relics' },
  { id: 'rescue', name: 'Rescue the captive' },
  { id: 'escape', name: 'Find the other way out' }
];
export const questTypeById = (id) => QUEST_TYPES.find((q) => q.id === id) || null;
// A quest on the map is one of the four, or one the GM wrote.
const knownType = (id) => Boolean(id) && (id === 'custom' || Boolean(questTypeById(id)));

/* CUSTOM QUESTS: the GM's own, written once and kept in the browser to lay
   on any generated map. Their words (title, what to read out, their note,
   the goals) and where the objective goes:

     deepest   the room farthest from the start
     far       a far room, short of the deepest
     spread    `count` of them, as far from each other as the map allows
     none      nowhere: the briefing only, and the party starts in a room

   with the objective's marker and label, an optional guard (a contact in
   the last objective's room) and an optional trap note on that room. */
export const CUSTOM_PLACES = [
  { id: 'deepest', name: 'In the deepest room' },
  { id: 'far', name: 'In a far room' },
  { id: 'spread', name: 'Several, spread out' },
  { id: 'none', name: 'Nowhere: text only' }
];
export const MAX_CUSTOM_QUESTS = 30;
export const CUSTOM_MARKERS = ['objective', 'deploy', 'cogitator', 'shrine', 'hazard'];

let cseq = 0;
export const newCustomQuestId = () => 'cq' + Date.now().toString(36) + (cseq++).toString(36);

export function readCustomQuest(v) {
  if (!v || typeof v !== 'object') return null;
  const str = (x, n) => String(x == null ? '' : x).slice(0, n);
  const title = str(v.title, 60).trim();
  if (!title) return null;
  const goals = (Array.isArray(v.goals) ? v.goals : String(v.goals || '').split('\n'))
    .map((g) => String(typeof g === 'object' && g ? g.label : g).trim()).filter(Boolean).slice(0, 8).map((g) => g.slice(0, 80));
  const count = Math.round(Number(v.count));
  return {
    id: typeof v.id === 'string' && /^cq[a-z0-9]{2,30}$/.test(v.id) ? v.id : newCustomQuestId(),
    title,
    brief: str(v.brief, 400),
    gm: str(v.gm, 600),
    goals,
    place: CUSTOM_PLACES.some((p) => p.id === v.place) ? v.place : 'deepest',
    count: Number.isFinite(count) ? Math.max(RELICS_MIN, Math.min(RELICS_MAX, count)) : RELICS_DEFAULT,
    marker: CUSTOM_MARKERS.includes(v.marker) ? v.marker : CUSTOM_MARKERS[0],
    label: str(v.label, 30).trim(),
    guard: str(v.guard, 60).trim(),
    trap: str(v.trap, 600).trim(),
    when: v.when === 'entered' ? 'entered' : 'seen'
  };
}

// The saved list: readable entries, one per id, newest kept last.
export function readCustomQuests(list) {
  const out = [];
  const seen = new Set();
  for (const raw of Array.isArray(list) ? list : []) {
    const q = readCustomQuest(raw);
    if (!q || seen.has(q.id)) continue;
    seen.add(q.id); out.push(q);
  }
  return out.slice(-MAX_CUSTOM_QUESTS);
}

// One saved over the one with its id, or added.
export function saveCustomQuest(list, q) {
  const r = readCustomQuest(q);
  if (!r) return readCustomQuests(list);
  const cur = readCustomQuests(list);
  return cur.some((x) => x.id === r.id) ? cur.map((x) => (x.id === r.id ? r : x)) : readCustomQuests([...cur, r]);
}
export const dropCustomQuest = (list, id) => readCustomQuests(list).filter((x) => x.id !== id);

// A blank to start writing from.
export const blankCustomQuest = () => readCustomQuest({
  title: 'My quest', brief: '', gm: '', goals: [], place: 'deepest', label: 'The objective'
});

export const RELICS_MIN = 2;
export const RELICS_MAX = 5;
export const RELICS_DEFAULT = 3;

const key = (x, y) => `${x},${y}`;
const parse = (k) => { const [x, y] = k.split(',').map(Number); return { x, y }; };

// mulberry32, seeded from a string, so the same seed places the same quest.
function rngFrom(seed) {
  let h = 2166136261;
  for (const ch of String(seed || 'quest')) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  let a = h >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The floor squares of a room, its bounds inclusive.
function roomCells(floor, r) {
  const out = [];
  for (let y = r.y0; y <= r.y1; y++) for (let x = r.x0; x <= r.x1; x++) if (floor[key(x, y)]) out.push(key(x, y));
  return out;
}

// A square of the room to stand things on: the floor square nearest its middle.
function middleOf(cells, r) {
  const cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2;
  let best = null, bestD = Infinity;
  for (const k of cells) {
    const p = parse(k);
    const d = (p.x - cx) ** 2 + (p.y - cy) ** 2;
    if (d < bestD) { best = k; bestD = d; }
  }
  return best;
}

// Steps from one square to every square reachable over the floor. Doors are
// floor here: a shut door is in the way of a walk, not of a plan.
function walk(floor, from) {
  const dist = { [from]: 0 };
  const q = [from];
  for (let i = 0; i < q.length; i++) {
    const p = parse(q[i]);
    const d = dist[q[i]];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const k = key(p.x + dx, p.y + dy);
      if (floor[k] && dist[k] == null) { dist[k] = d + 1; q.push(k); }
    }
  }
  return dist;
}

/* The deck's rooms as places: each with its squares and a middle square, and
   only those the arrival room can walk to. */
export function questRooms(gen) {
  const floor = (gen && gen.floor) || {};
  const out = [];
  for (const r of (gen && gen.rooms) || []) {
    const cells = roomCells(floor, r);
    if (!cells.length) continue;
    out.push({ ...r, cells, mid: middleOf(cells, r) });
  }
  return out;
}

/* Where the party comes in and where the deck is deepest. Walked twice, the
   way a tree's longest path is found: from any room to the room farthest from
   it, which is one end; from there to the farthest again, the other. */
function ends(rooms, floor, rng) {
  const first = rooms[Math.floor(rng() * rooms.length)];
  const d0 = walk(floor, first.mid);
  const reach = rooms.filter((r) => d0[r.mid] != null);
  const start = reach.reduce((a, b) => ((d0[b.mid] > d0[a.mid]) ? b : a), first);
  const dist = walk(floor, start.mid);
  const live = reach.filter((r) => dist[r.mid] != null);
  const deep = live.reduce((a, b) => ((dist[b.mid] > dist[a.mid]) ? b : a), start);
  return { start, deep, dist, live };
}

/* Where a party with no quest comes in, and the deck's far end: the same
   walk a quest makes, for traps and a gate to be laid against. */
export function arrival(gen, seed = '') {
  const rooms = questRooms(gen);
  if (rooms.length < 2) return null;
  const { start, deep } = ends(rooms, (gen && gen.floor) || {}, rngFrom(`${seed}:arrival`));
  return { start: parse(start.mid), deep: parse(deep.mid) };
}

// Rooms picked to be far from the start and from each other: each one the
// room whose nearest already-picked room is farthest away.
function spread(live, start, floor, n) {
  const picked = [start];
  const walks = new Map([[start.mid, walk(floor, start.mid)]]);
  const out = [];
  while (out.length < n) {
    let best = null, bestD = -1;
    for (const r of live) {
      if (picked.includes(r)) continue;
      const d = Math.min(...picked.map((p) => walks.get(p.mid)[r.mid] ?? Infinity));
      if (d > bestD) { best = r; bestD = d; }
    }
    if (!best) break;
    picked.push(best); out.push(best);
    walks.set(best.mid, walk(floor, best.mid));
  }
  return out;
}

let tseq = 0;
const tid = (rng) => 't' + 'q' + (tseq++).toString(36) + Math.floor(rng() * 1e9).toString(36);

const trigger = (rng, name, cells, patch) => ({
  id: tid(rng), name, cells: cells.slice(0, 400), when: 'entered', armed: true, once: true,
  reveal: false, contacts: false, doors: '', light: '', hazard: '', noise: '', cue: '', handout: '', note: '',
  ...patch
});

/* Lays a quest on a generated deck. `gen` is generateDeck's output (floor,
   rooms). Returns what to write onto the map, or null when the deck has too
   few rooms to hide anything in:

     start     the square the party arrives on (the map's starting room)
     markers   { 'x,y': { type, label } }
     contacts  { 'x,y': { name, state } }
     triggers  trigger zones, as triggers.js reads them
     quest     the GM's record: title, brief (for the players), gm, goals */
export function placeQuest(gen, { type, seed = '', relics = RELICS_DEFAULT, custom = null } = {}) {
  if (!knownType(type)) return null;
  const own = type === 'custom' ? readCustomQuest(custom) : null;
  if (type === 'custom' && !own) return null;
  const floor = (gen && gen.floor) || {};
  const rooms = questRooms(gen);
  if (rooms.length < 3) return null;
  const rng = rngFrom(`${seed}:${type}${own ? ':' + own.title : ''}`);
  const { start, deep, dist, live } = ends(rooms, floor, rng);
  if (start === deep || live.length < 3) return null;

  const markers = {};
  const contacts = {};
  const triggers = [];
  const at = (k) => parse(k);
  // A square in a room that nothing else stands on yet.
  const free = (room, skip = []) => {
    const taken = new Set([...Object.keys(markers), ...Object.keys(contacts), ...skip]);
    if (!taken.has(room.mid)) return room.mid;
    return room.cells.find((k) => !taken.has(k)) || room.mid;
  };
  // A room about halfway along, for what lies in the party's way.
  const middle = () => {
    const half = dist[deep.mid] / 2;
    return live.filter((r) => r !== start && r !== deep)
      .reduce((a, b) => (Math.abs(dist[b.mid] - half) < Math.abs(dist[a.mid] - half) ? b : a), live.find((r) => r !== start && r !== deep));
  };

  let quest;
  if (type === 'warden') {
    const k = free(deep);
    contacts[k] = { name: 'The warden', state: 'hidden' };
    markers[free(deep)] = { type: 'objective', label: 'The warden’s lair' };
    triggers.push(trigger(rng, 'The warden', deep.cells, {
      when: 'seen', reveal: true, contacts: true,
      note: 'The warden rises. Fear (2) on first sight unless the party has faced its like before. It fights to the end and never takes a morale test.'
    }));
    const mid = middle();
    if (mid) {
      contacts[free(mid)] = { name: 'Warden’s thrall', state: 'hidden' };
      triggers.push(trigger(rng, 'Thralls', mid.cells, {
        when: 'seen', contacts: true, noise: 'shot',
        note: 'Its thralls hold this room. Whatever the party does here, the warden hears it.'
      }));
    }
    quest = {
      title: 'Slay the warden',
      brief: 'Something rules this deck from its deepest chamber. Find it, end it, and the deck is yours.',
      gm: 'The warden is a contact in the deepest room: give it a profile from an encounter (a Leader or an Elite). Its thralls hold the room halfway there.',
      goals: ['Reach the warden’s lair', 'Slay the warden']
    };
  } else if (type === 'relics') {
    const n = Math.max(RELICS_MIN, Math.min(RELICS_MAX, Math.round(Number(relics)) || RELICS_DEFAULT));
    const where = spread(live, start, floor, n);
    where.forEach((r, i) => { markers[free(r)] = { type: 'objective', label: `Relic ${i + 1} of ${where.length}` }; });
    const last = where[where.length - 1];
    if (last) {
      contacts[free(last)] = { name: 'Reliquary guardian', state: 'hidden' };
      triggers.push(trigger(rng, 'Reliquary guardian', last.cells, {
        when: 'entered', contacts: true, doors: 'closed',
        note: 'The doors slam as the relic is touched; its guardian wakes. Awareness (-10) to see it before it moves.'
      }));
    }
    quest = {
      title: 'Recover the relics',
      brief: `${where.length} relics lie scattered across this deck. Bring every one of them back to where you came in.`,
      gm: 'Each relic is an Objective marker. The farthest one has a guardian and slams its room shut when the party steps in.',
      goals: [...where.map((_, i) => `Relic ${i + 1}`), 'Back to the start with all of them']
    };
  } else if (type === 'rescue') {
    // Far, but not the farthest: the deepest room is for whatever holds them.
    const far = live.filter((r) => r !== start).sort((a, b) => dist[b.mid] - dist[a.mid]);
    const cell = far[Math.min(1, far.length - 1)] || deep;
    markers[free(cell)] = { type: 'objective', label: 'The captive' };
    contacts[free(cell)] = { name: 'Gaoler', state: 'hidden' };
    contacts[free(cell)] = { name: 'Gaoler', state: 'hidden' };
    triggers.push(trigger(rng, 'The cells', cell.cells, {
      when: 'entered', contacts: true, noise: 'door',
      note: 'The gaolers turn. The captive is chained: a Strength (-10) or Tech-Use Test, a Full Action, frees them. Freed, they move at half speed and cannot fight.'
    }));
    triggers.push(trigger(rng, 'Alarm raised', start.cells, {
      when: 'entered', once: false, noise: 'explosion',
      note: 'If the captive is with them, the alarm sounds as they reach the way out: everything on the deck comes running for one last round.'
    }));
    quest = {
      title: 'Rescue the captive',
      brief: 'Someone the dynasty needs is held on this deck. Find them, free them, and get them out alive.',
      gm: 'The captive is an Objective marker under two gaolers. The room they arrived in is armed again: it sounds the alarm when they come back. Spring it by hand if the captive is not with them.',
      goals: ['Find the captive', 'Free them', 'Bring them back to the start alive']
    };
  } else if (own) {
    // The GM's own quest: their words, and the objective where they said.
    const farRoom = () => {
      const far = live.filter((r) => r !== start).sort((a, b) => dist[b.mid] - dist[a.mid]);
      return far[Math.min(1, far.length - 1)] || deep;
    };
    const where = own.place === 'spread' ? spread(live, start, floor, own.count)
      : own.place === 'far' ? [farRoom()]
        : own.place === 'deepest' ? [deep] : [];
    const label = own.label || own.title;
    where.forEach((r, i) => {
      markers[free(r)] = { type: own.marker, label: where.length > 1 ? `${label} ${i + 1} of ${where.length}`.slice(0, 40) : label.slice(0, 40) };
    });
    const last = where[where.length - 1];
    if (last && own.guard) contacts[free(last)] = { name: own.guard, state: 'hidden' };
    if (last && own.trap) {
      triggers.push(trigger(rng, label.slice(0, 40), last.cells, {
        when: own.when, reveal: own.when === 'seen', contacts: Boolean(own.guard), note: own.trap
      }));
    }
    quest = {
      title: own.title,
      brief: own.brief,
      gm: own.gm,
      goals: own.goals.length ? own.goals
        : where.length > 1 ? [...where.map((_, i) => `${label} ${i + 1}`), 'Back to the start']
          : where.length ? [`Reach ${label}`] : ['Done']
    };
  } else {
    markers[free(start)] = { type: 'breach', label: 'The way in (collapsed)' };
    markers[free(deep)] = { type: 'deploy', label: 'The way out' };
    triggers.push(trigger(rng, 'Collapse', start.cells, {
      when: 'entered', noise: 'explosion', light: 'smoke',
      note: 'The way in comes down behind them. Agility Test or 1d10 Impact from falling debris. There is no going back.'
    }));
    triggers.push(trigger(rng, 'The way out', deep.cells, {
      when: 'seen', reveal: true, noise: 'door',
      note: 'A sealed hatch. A Tech-Use (-10) or Strength (-20) Test opens it; every failed attempt is a round of noise that pings everything within earshot.'
    }));
    const mid = middle();
    if (mid) {
      contacts[free(mid)] = { name: 'Something hunting', state: 'hidden' };
      triggers.push(trigger(rng, 'Hunted', mid.cells, {
        when: 'seen', contacts: true,
        note: 'It has been following the noise of the collapse. Awareness against its Stealth, or it strikes first.'
      }));
    }
    quest = {
      title: 'Find the other way out',
      brief: 'The way you came in is gone. Somewhere at the far end of this deck there is another. Find it before something finds you.',
      gm: 'The way out is a Deployment marker in the deepest room. The collapse goes off on arrival; whatever hunts them waits halfway.',
      goals: ['Survive the collapse', 'Find the way out', 'Open it']
    };
  }

  return {
    start: at(start.mid),
    markers, contacts, triggers,
    quest: readQuest({ type, ...quest, goals: quest.goals.map((label) => ({ label, done: false })) })
  };
}

/* The quest kept on the map. */
export function readQuest(v) {
  if (!v || typeof v !== 'object' || !knownType(v.type)) return null;
  const str = (x, n) => String(x == null ? '' : x).slice(0, n);
  const goals = (Array.isArray(v.goals) ? v.goals : [])
    .map((g) => (typeof g === 'string' ? { label: g, done: false } : g))
    .filter((g) => g && typeof g === 'object' && String(g.label || '').trim())
    .slice(0, 8)
    .map((g) => ({ label: str(g.label, 80), done: Boolean(g.done) }));
  return {
    type: v.type,
    title: str(v.title, 60) || (questTypeById(v.type) || { name: 'Quest' }).name,
    brief: str(v.brief, 400),
    gm: str(v.gm, 600),
    goals
  };
}

// A goal ticked off, or back on.
export function tickGoal(quest, i, done) {
  const q = readQuest(quest);
  if (!q || !q.goals[i]) return q;
  const goals = q.goals.slice();
  goals[i] = { ...goals[i], done: done == null ? !goals[i].done : Boolean(done) };
  return { ...q, goals };
}

// The quest as a deck goes on the table: nothing done yet.
export const freshQuest = (quest) => {
  const q = readQuest(quest);
  return q ? { ...q, goals: q.goals.map((g) => ({ ...g, done: false })) } : null;
};

export const questDone = (quest) => {
  const q = readQuest(quest);
  return Boolean(q && q.goals.length && q.goals.every((g) => g.done));
};
