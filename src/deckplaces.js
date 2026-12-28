/* FAR, HARD AND RECOGNISABLE PLACES: step 6 of the Xandering build order.

   Two things a deck needs once it has loops and unusual paths:

     the objective   in a place that is far from the way in and hard to get
                     into: behind a barred gate, through a crawlway, where a
                     secret door or the drop shaft from the deck above comes
                     out, at the end of a dead end. Near and easy places stay
                     near and easy: nothing is put there.
     landmarks       one per room (and per long corridor), drawn from the
                     room's own ground and what the room was, no two alike,
                     so a projected deck can be found your way round by eye:
                     the saint's statue, the wrecked servitor, the cogitator
                     bank. Now and then one is repeated on purpose, far from
                     the first, so the players wonder if they have turned
                     round (Xandering's falsely unique landmark).

   Both read the region graph (deckgraph.js) and walk the deck square by
   square from the start; landmarks are props (props.js) with a `landmark`
   flag, so they can be laid again without touching the GM's own props.

   Pure: see deckplaces.check.mjs. */

import { readMap, cellKey, wallBetween } from './battlemap.js';
import { deckGraph, roomLike } from './deckgraph.js';
import { propTypeById, propSquares, propCover } from './props.js';

const N4 = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const N8 = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
const pk = (k) => { const i = k.indexOf(','); return [Number(k.slice(0, i)), Number(k.slice(i + 1))]; };

function rngFrom(seed) {
  let h = 2166136261;
  for (const ch of String(seed || 'places')) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  let a = h >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffle(arr, rng) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/* --------------------------- how far, how hard --------------------------- */

/* What the party walks without finding, digging, forcing or raising
   anything: the same rule as deckpaths.js. */
const blocks = (d) => Boolean(d) && (
  (d.kind === 'secret' && !d.found) || (d.kind === 'passage' && d.state !== 'open')
  || (d.kind === 'breach' && d.state !== 'open') || (d.kind === 'gate' && d.state !== 'open') || d.kind === 'window');

// What a way that is not walked straight through is, in the GM's words.
export const HARD_WAYS = {
  secret: 'a secret door',
  vent: 'a crawlway',
  breach: 'a breach point',
  teleport: 'a teleport pad',
  gate: 'the barred gate',
  rockfall: 'a rockfall'
};
// A place the plain walk never reaches, by the first hard way on the way there.
const HIDDEN_BY = {
  secret: 'only through a secret door', vent: 'only through a crawlway', breach: 'only through a breach point',
  teleport: 'only by a teleport pad', gate: 'behind the barred gate', rockfall: 'past a rockfall'
};
// A place the walk reaches, with a hard way into it as well.
const BESIDE = {
  secret: 'a secret door leads in', vent: 'a crawlway comes out here', breach: 'a breach point leads in',
  teleport: 'a teleport pad lands here', gate: 'a barred gate on one side', rockfall: 'a rockfall on one side'
};
function wayKind(m, w) {
  if (w.via !== 'door') return w.via;
  const ds = w.at.map((k) => m.doors[k]).filter(Boolean);
  if (ds.some((d) => d.kind === 'gate' && d.state !== 'open')) return 'gate';
  if (ds.some((d) => d.kind === 'passage' && d.state !== 'open')) return 'rockfall';
  return 'door';
}

// Squares walked from the start, round walls and past nothing hard.
function walkFrom(m, from) {
  const dist = new Map();
  if (!from || !m.floor[from] || blocks(m.doors[from])) return dist;
  dist.set(from, 0);
  const q = [from];
  for (let i = 0; i < q.length; i++) {
    const [x, y] = pk(q[i]);
    for (const [dx, dy] of N4) {
      const k = cellKey(x + dx, y + dy);
      if (dist.has(k) || !m.floor[k] || blocks(m.doors[k]) || wallBetween(m, x, y, dx, dy)) continue;
      dist.set(k, dist.get(q[i]) + 1);
      q.push(k);
    }
  }
  return dist;
}

/* Where the deck is measured from: the start flag, else one end of the
   deck's longest walk. */
function originOf(m, g) {
  if (m.start && m.floor[cellKey(m.start.x, m.start.y)]) return cellKey(m.start.x, m.start.y);
  const first = g.places.find(roomLike) || g.places[0];
  if (!first) return null;
  const d0 = walkFrom(m, first.cells[0]);
  let far = first.cells[0];
  for (const [k, v] of d0) if (v > d0.get(far)) far = k;
  return far;
}

/* Every place, ranked: how far it is walked from the start (squares, and
   the share of the deck's farthest), what makes it hard, and a score. A
   place the plain walk never reaches is HIDDEN: only through what is named
   in `behind`. Returns { from, places: [...] } with the places in the
   order they are worth putting something in, the start's own place
   excluded. */
export function rankPlaces(map, { from = null } = {}) {
  const m = readMap(map);
  const g = deckGraph(m);
  const origin = from ? cellKey(from.x, from.y) : originOf(m, g);
  if (!origin || g.placeOf.get(origin) == null) return { from: null, places: [], graph: g };
  const startPlace = g.placeOf.get(origin);
  const dist = walkFrom(m, origin);

  const n = g.places.length;
  const far = new Array(n).fill(Infinity);
  for (const [k, v] of dist) {
    const p = g.placeOf.get(k);
    if (p != null && v < far[p]) far[p] = v;
  }
  // Over every way, from what the plain walk reaches: the first hard way
  // crossed on the way to each place the walk does not.
  const kinds = g.ways.map((w) => wayKind(m, w));
  const adj = g.places.map(() => []);
  g.ways.forEach((w, i) => { adj[w.a].push([w.b, kinds[i]]); adj[w.b].push([w.a, kinds[i]]); });
  const via = new Array(n).fill(undefined);
  const q = [];
  for (let p = 0; p < n; p++) if (far[p] !== Infinity) { via[p] = null; q.push(p); }
  for (let i = 0; i < q.length; i++) {
    const u = q[i];
    for (const [v, kind] of adj[u]) {
      if (via[v] !== undefined) continue;
      via[v] = via[u] || (kind === 'door' ? null : kind);
      q.push(v);
    }
  }
  const neighbours = adj.map((list) => new Set(list.map(([v]) => v)));
  const feet = new Set(Object.entries(m.markers)
    .filter(([, v]) => v.type === 'drop' && v.end === 'foot').map(([k]) => g.placeOf.get(k)).filter((p) => p != null));
  const entryPlaces = new Set(g.entries.map((e) => e.place));
  const maxFar = Math.max(1, ...far.filter(Number.isFinite));

  const out = [];
  for (const place of g.places) {
    const p = place.id;
    if (p === startPlace || via[p] === undefined) continue;   // the start, or no way there at all
    const behind = [];
    if (far[p] === Infinity && via[p]) behind.push(via[p]);
    for (const [v, kind] of adj[p]) if (kind !== 'door' && !behind.includes(kind) && v !== p) behind.push(kind);
    const reasons = behind.map((kind, i) => (far[p] === Infinity && i === 0 ? HIDDEN_BY[kind] : BESIDE[kind])
      || `${HARD_WAYS[kind] || 'a hidden way'} leads in`);
    if (feet.has(p)) reasons.push('the drop shaft from above lands here');
    const deadEnd = neighbours[p].size === 1;
    if (deadEnd) reasons.push('a dead end');
    const share = far[p] === Infinity ? 1 : far[p] / maxFar;
    const score = share + (far[p] === Infinity ? 0.4 : 0) + (behind.length ? 0.25 : 0)
      + (feet.has(p) ? 0.25 : 0) + (deadEnd ? 0.15 : 0);
    out.push({
      place: p, cells: place.cells, size: place.size, centre: place.centre, room: roomLike(place),
      squares: far[p], share, hidden: far[p] === Infinity, behind, deadEnd, reasons, score,
      entry: entryPlaces.has(p)
    });
  }
  out.sort((a, b) => b.score - a.score || b.size - a.size || a.place - b.place);
  return { from: origin, places: out, graph: g };
}

/* What a place is, said once: "52 squares in, behind the barred gate". */
export function describePlace(r) {
  if (!r) return '';
  const where = r.hidden ? 'off the plain walk' : `${r.squares} square${r.squares === 1 ? '' : 's'} in`;
  return [where, ...r.reasons].join(', ');
}

/* --------------------------------- objective --------------------------------- */

// A square in a place to put something on: off doors and the squares beside
// them, off what is there, nearest the place's middle.
function spotIn(m, cells, taken, toward) {
  let best = null, bd = Infinity;
  for (const k of cells) {
    if (taken.has(k) || m.doors[k]) continue;
    const [x, y] = pk(k);
    if (N4.some(([dx, dy]) => m.doors[cellKey(x + dx, y + dy)])) continue;
    const d = Math.abs(x + 0.5 - toward.x - 0.5) + Math.abs(y + 0.5 - toward.y - 0.5);
    if (d < bd) { bd = d; best = k; }
  }
  return best;
}

export const NEAR = 0.4;      // the share of the deck's walk that is near and easy

/* An OBJECTIVE where it is far and hard to reach: the best-ranked room that
   holds no objective yet (one with another way in counts for less), kept away from the objectives
   already on the deck so a second and a third spread out. Returns
   { markers, at, why } or null when no room is left that is at least half
   as far and hard as the best. */
export function placeObjective(map, { label = 'Objective', from = null } = {}) {
  const m = readMap(map);
  const ranked = rankPlaces(m, { from });
  if (!ranked.from) return null;
  const g = ranked.graph;
  const have = Object.entries(m.markers).filter(([, v]) => v.type === 'objective').map(([k]) => k);
  const holding = new Set(have.map((k) => g.placeOf.get(k)).filter((p) => p != null));
  // Spread from what is there: walked squares to the nearest objective.
  const nearest = new Map();
  if (have.length) {
    for (const k of have) {
      for (const [c, v] of walkFrom(m, k)) {
        const p = g.placeOf.get(c);
        if (p != null && (!nearest.has(p) || v < nearest.get(p))) nearest.set(p, v);
      }
    }
  }
  const maxFar = Math.max(1, ...ranked.places.map((r) => (Number.isFinite(r.squares) ? r.squares : 0)));
  /* A room with another way in is still worth it (the far end of the deck
     is where the breach and the hatch go), at three quarters: the party
     might come in there instead. The near part of the deck, the first two
     fifths of the walk, never is, unless the walk cannot get there. */
  const rooms = ranked.places.filter((r) => r.room && r.size >= 4 && (r.hidden || r.share >= NEAR))
    .map((r) => (r.entry ? { ...r, score: r.score * 0.75 } : r));
  const pool = rooms.filter((r) => !holding.has(r.place));
  if (!pool.length) return null;
  /* Spread only among the far and hard: a second objective goes to the
     best of the places worth at least half the best, as far from the first
     as that allows, and never into the near and easy part of the deck. */
  const best = Math.max(...rooms.map((r) => r.score));
  const worth = pool.filter((r) => r.score >= best / 2);
  if (!worth.length) return null;
  const scored = worth.map((r) => {
    if (!have.length) return { r, s: r.score };
    const d = nearest.has(r.place) ? nearest.get(r.place) : maxFar;
    return { r, s: r.score * (0.4 + 0.6 * Math.min(1, d / (maxFar / 2))) };
  }).sort((a, b) => b.s - a.s || a.r.place - b.r.place);
  const taken = new Set([...Object.keys(m.markers), ...Object.keys(m.contacts), ranked.from,
    ...Object.keys(m.cover), ...Object.keys(propCover(m.props))]);
  for (const { r } of scored) {
    const k = spotIn(m, r.cells, taken, r.centre);
    if (!k) continue;
    return { markers: { ...m.markers, [k]: { type: 'objective', label: String(label || 'Objective').slice(0, 60) } }, at: k, why: describePlace(r), rank: r };
  }
  return null;
}

/* --------------------------------- landmarks --------------------------------- */

/* What a room was (dressing.js ROOM_KINDS) and the prop that says so. */
export const LANDMARK_FOR_ROOM = {
  'Crew quarters': ['bunk', 'lockers'],
  'Mess hall': ['table'],
  'Chapel': ['altar', 'statue', 'pulpit'],
  'Armoury': ['rack', 'ammo'],
  'Cogitator bay': ['cogitator'],
  'Cargo hold': ['container', 'drums'],
  'Medicae': ['medslab'],
  'Engine annex': ['generator'],
  'Storeroom': ['drums', 'lockers'],
  'Servitor alcoves': ['alcove'],
  'Brig': ['skulls'],
  'Observation gallery': ['auspex', 'hololith'],
  'Shrine to the Omnissiah': ['shrine'],
  'Ruined compartment': ['rubble', 'wreck']
};
/* What a ground's own rooms hold first (battlemap.js MAP_THEMES). */
export const LANDMARK_FOR_GROUND = {
  command_deck: ['throne', 'hololith', 'statue', 'auspex', 'vox'],
  forge_sanctum: ['shrine', 'generator', 'cogitator', 'alcove'],
  cogitator_vault: ['cogitator', 'auspex', 'vox', 'alcove'],
  enginarium: ['generator', 'drums', 'wreck'],
  cargo_lanes: ['container', 'drums', 'wreck'],
  hangar_bay: ['container', 'drums', 'wreck'],
  lower_decks: ['bunk', 'table', 'lockers', 'skulls', 'candles'],
  medicae: ['medslab', 'planter', 'alcove'],
  rogue_trader: ['statue', 'throne', 'hololith', 'altar', 'reliquary'],
  space_hulk: ['wreck', 'skulls', 'rubble', 'statue', 'cogitator'],
  genestealer_hive: ['skulls', 'candles', 'altar', 'wreck', 'rubble'],
  blackstone_fortress: ['statue', 'generator', 'shrine', 'reliquary'],
  tau_station: ['hololith', 'auspex', 'planter', 'generator'],
  hive_city: ['drums', 'wreck', 'candles', 'shrine', 'rubble']
};
// Everything a room may hold, ground allowing.
export const LANDMARK_POOL = ['statue', 'wreck', 'shrine', 'cogitator', 'hololith', 'altar', 'brazier', 'generator',
  'alcove', 'reliquary', 'skulls', 'candles', 'throne', 'vox', 'auspex', 'medslab', 'planter', 'rubble', 'container',
  'drums', 'pulpit', 'rack', 'bunk', 'table', 'lockers'];
// A corridor's: small, and nothing that stops a party walking past it.
export const CORRIDOR_LANDMARKS = ['wreck', 'skulls', 'candles', 'grate', 'brazier'];
const PLANETSIDE = new Set(['jungle', 'desert', 'ice']);
const PLANETSIDE_OK = new Set(['statue', 'skulls', 'candles', 'brazier', 'rubble', 'wreck', 'drums', 'shrine', 'container']);
const TAU_NOT = new Set(['statue', 'altar', 'pulpit', 'skulls', 'candles', 'shrine', 'reliquary', 'brazier']);
const fitsGround = (id, ground) => (PLANETSIDE.has(ground) ? PLANETSIDE_OK.has(id) : ground === 'tau_station' ? !TAU_NOT.has(id) : true);

export const LONG_CORRIDOR = 8;          // squares of corridor that earn a landmark
export const REPEAT_CHANCE = 0.35;       // a deck's chance of one landmark repeated on purpose
const REPEAT_MIN_ROOMS = 6;

/* The prop, laid in a place: the footprint the nearest to the middle that
   stands wholly on free squares of the place, a square clear of every door.
   Both turns are tried. */
function fitProp(type, place, free, rng) {
  const t = propTypeById(type);
  if (!t) return null;
  const cells = place.cells;
  const order = cells.slice().sort((a, b) => {
    const [ax, ay] = pk(a), [bx, by] = pk(b);
    return (Math.abs(ax + 0.5 - place.centre.x - 0.5) + Math.abs(ay + 0.5 - place.centre.y - 0.5))
      - (Math.abs(bx + 0.5 - place.centre.x - 0.5) + Math.abs(by + 0.5 - place.centre.y - 0.5));
  });
  const turns = rng() < 0.5 ? [0, 90] : [90, 0];
  for (const k of order) {
    const [ax, ay] = pk(k);
    for (const rot of turns) {
      const w = Math.ceil(rot ? t.h : t.w), h = Math.ceil(rot ? t.w : t.h);
      const p = { type, x: ax + w / 2, y: ay + h / 2, rot, scale: 1 };
      const sq = propSquares(p);
      if (sq.length && sq.every((s) => free.has(s))) return { p, squares: sq };
    }
  }
  return null;
}

/* LANDMARKS, one per room and per long corridor. `rooms` (optional) names
   what a room was, { 'x,y' of any of its squares: 'Chapel' }; generated
   decks pass their room descriptions so the landmark agrees with the text.
   Earlier landmarks are taken up first; the GM's own props stay. `repeat`:
   'maybe' (the deck's own chance), true, or false. Returns
   { props, placed: [{ at, type, name, place }], repeated: { type, name, at: [a, b] } | null }. */
export function placeLandmarks(map, { seed = '', rooms = null, repeat = 'maybe' } = {}) {
  const m = readMap(map);
  const rng = rngFrom(`${seed}:landmarks`);
  const kept = m.props.filter((p) => !p.landmark);
  const g = deckGraph(m);
  const theme = m.theme;

  // Free squares: the floor, off doors and the squares round them, off
  // markers, contacts, cover, the start and what the GM's props stand on.
  const blocked = new Set([...Object.keys(m.markers), ...Object.keys(m.contacts), ...Object.keys(m.cover),
    ...Object.keys(propCover(kept)), ...kept.flatMap((p) => propSquares(p))]);
  if (m.start) blocked.add(cellKey(m.start.x, m.start.y));
  for (const k of Object.keys(m.doors)) {
    const [x, y] = pk(k);
    blocked.add(k);
    for (const [dx, dy] of N8) blocked.add(cellKey(x + dx, y + dy));
  }
  const kindOf = new Map();
  if (rooms) for (const [k, name] of Object.entries(rooms)) { const p = g.placeOf.get(k); if (p != null) kindOf.set(p, name); }

  const used = new Map();                 // prop type -> places it stands in
  const placed = [];
  const newProps = [];
  const lay = (place, type, fit, matched = false) => {
    const prop = { ...fit.p, id: `lm${place.id}_${type}`.slice(0, 24), landmark: true };
    newProps.push(prop);
    for (const s of fit.squares) blocked.add(s);
    if (!used.has(type)) used.set(type, []);
    used.get(type).push(place.id);
    placed.push({ at: cellKey(Math.floor(prop.x), Math.floor(prop.y)), type, name: propTypeById(type).name, place: place.id, matched });
  };
  const freeIn = (place) => new Set(place.cells.filter((k) => !blocked.has(k) && !m.doors[k]));
  const groundOf = (place) => {
    const n = new Map();
    for (const k of place.cells) { const gk = m.ground[k] || theme; n.set(gk, (n.get(gk) || 0) + 1); }
    return [...n.entries()].sort((a, b) => b[1] - a[1])[0][0];
  };

  // Rooms first, the biggest first, so the big pieces get the big rooms.
  const roomPlaces = g.places.filter((p) => roomLike(p) && p.size >= 4).sort((a, b) => b.size - a.size || a.id - b.id);
  const shuffledPool = shuffle(LANDMARK_POOL.slice(), rng);
  for (const place of roomPlaces) {
    const ground = groundOf(place);
    const free = freeIn(place);
    if (free.size < 3) continue;
    const want = [
      ...(LANDMARK_FOR_ROOM[kindOf.get(place.id)] || []),
      ...shuffle((LANDMARK_FOR_GROUND[ground] || []).slice(), rng),
      ...shuffledPool
    ].filter((id, i, a) => a.indexOf(id) === i && fitsGround(id, ground));
    // Each kind once, until every kind that fits is used: then the kind used
    // least, as far as it will go from its others.
    let done = false;
    const told = LANDMARK_FOR_ROOM[kindOf.get(place.id)] || [];
    for (const type of want.filter((id) => !used.has(id))) {
      const fit = fitProp(type, place, free, rng);
      if (fit && fit.squares.length * 3 <= place.size) { lay(place, type, fit, told.includes(type)); done = true; break; }
    }
    if (!done) {
      const again = want.filter((id) => used.has(id)).sort((a, b) => used.get(a).length - used.get(b).length);
      for (const type of again) {
        const fit = fitProp(type, place, free, rng);
        if (fit && fit.squares.length * 3 <= place.size) { lay(place, type, fit); break; }
      }
    }
  }
  // Then the long corridors, while small kinds last.
  const corridors = g.places.filter((p) => !roomLike(p) && p.size >= LONG_CORRIDOR).sort((a, b) => b.size - a.size || a.id - b.id);
  const corridorKinds = shuffle(CORRIDOR_LANDMARKS.slice(), rng);
  for (const place of corridors) {
    const ground = groundOf(place);
    const free = freeIn(place);
    const type = corridorKinds.find((id) => !used.has(id) && fitsGround(id, ground));
    if (!type) break;
    const fit = fitProp(type, place, free, rng);
    if (fit) lay(place, type, fit);
  }

  // One repeated on purpose: a room's landmark copied into the room
  // farthest from it, in place of what stood there, never in place of one
  // that its room's description names.
  let repeated = null;
  const roomMarks = placed.filter((x) => roomPlaces.some((p) => p.id === x.place));
  const go = repeat === true || (repeat === 'maybe' && roomMarks.length >= REPEAT_MIN_ROOMS && rng() < REPEAT_CHANCE);
  if (go && roomMarks.length >= 2) {
    const solo = roomMarks.filter((x) => used.get(x.type).length === 1);
    const firsts = shuffle(solo.slice(), rng);
    for (const a of firsts) {
      const ta = propTypeById(a.type);
      // Farthest from it, walked round the deck.
      const fromA = walkFrom(m, g.places[a.place].cells[0]);
      const others = roomMarks.filter((b) => b !== a && b.type !== a.type && !b.matched)
        .map((b) => ({ b, d: Math.min(...g.places[b.place].cells.map((k) => fromA.get(k) ?? Infinity)) }))
        .filter((x) => Number.isFinite(x.d))
        .sort((x, y) => y.d - x.d);
      for (const { b } of others) {
        const place = g.places[b.place];
        const old = newProps.findIndex((p) => p.id.startsWith(`lm${b.place}_`));
        const was = newProps[old];
        for (const s of propSquares(was)) blocked.delete(s);
        const fit = fitProp(a.type, place, freeIn(place), rng);
        if (!fit || fit.squares.length * 3 > place.size) { for (const s of propSquares(was)) blocked.add(s); continue; }
        newProps[old] = { ...fit.p, id: `lm${b.place}_${a.type}`.slice(0, 24), landmark: true };
        const i = placed.indexOf(b);
        placed[i] = { at: cellKey(Math.floor(fit.p.x), Math.floor(fit.p.y)), type: a.type, name: ta.name, place: b.place, matched: false };
        repeated = { type: a.type, name: ta.name, at: [a.at, placed[i].at] };
        break;
      }
      if (repeated) break;
    }
  }
  return { props: [...kept, ...newProps], placed, repeated };
}

/* "9 landmarks, no two alike" or "..., the Saint's statue twice on purpose
   (12,4 and 31,17)". */
export function describeLandmarks(l) {
  if (!l || !l.placed.length) return 'No room here had space for a landmark.';
  const n = l.placed.length;
  return `${n} landmark${n === 1 ? '' : 's'}`
    + (l.repeated ? `, the ${l.repeated.name.toLowerCase()} twice on purpose (${l.repeated.at.join(' and ')}) so the party may think they have turned round`
      : ', no two alike');
}

/* What a deck's room descriptions say each room was: { 'x,y': 'Chapel' },
   from the triggers describeRooms() lays ("Room: Chapel"). */
export function roomKindsFromTriggers(triggers) {
  const out = {};
  for (const t of triggers || []) {
    const mt = /^Room: (.+)$/.exec((t && t.name) || '');
    if (mt && t.cells && t.cells.length) out[t.cells[Math.floor(t.cells.length / 2)]] = mt[1];
  }
  return out;
}
