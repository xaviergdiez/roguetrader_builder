/* WAYS IN: where a party comes aboard.

   Xandering the dungeon says a dungeon with one entrance has one way to be
   played. A ship has more than one way in, and a boarding action can come
   through the hull anywhere. This lays up to three on a deck's outer edge,
   each with its own trade:

     airlock   the main airlock, a door in the hull by the room nearest the
               start. The easy way, and the watched one: an alarm on its
               room goes off as the party steps through. Left open, it vents
               the deck (battlemap.js ventSources).
     breach    a boarding breach, where a torpedo or an assault boat cuts in,
               in a room far from the airlock. No door, a hole and a loud
               arrival, and a long way from the watched end of the deck.
     hatch     a maintenance hatch into a corridor far from both. Quiet, and
               cramped: one at a time.

   The GM picks which one the party uses (the map's start flag follows it).
   An entry is a marker (`type: 'entry'`, `way`, `face`: the side the hull is
   on); the airlock and the hatch also cut their door through the hull.

   THE OUTER EDGE: a side of a square with nothing but rock or void between it
   and the edge of the grid. The walls between rooms are not the hull, however
   thick, because there is more deck beyond them; nor, where there is a
   choice, is a narrow cleft between two rooms: a way in is laid where the
   void beyond runs at least five squares wide.

   Pure and seeded (`<seed>:entries`), so the same seed lays the same ways in.
   Works on any deck: generated, painted or sketched. */
import { cellKey, readMap } from './battlemap.js';
import { makeRng } from './mapgen.js';
import { deckGraph, roomLike } from './deckgraph.js';

export const ENTRY_WAYS = [
  { id: 'airlock', name: 'Main airlock', short: 'airlock',
    note: 'The easy way in, and the watched one: the alarm goes as they step through. Cycle it shut behind you: open on the hull, it vents the deck.' },
  { id: 'breach', name: 'Boarding breach', short: 'breach',
    note: 'A torpedo or an assault boat cuts in: loud, and far from the watched end of the deck. The hole is there for anyone after them, too.' },
  { id: 'hatch', name: 'Maintenance hatch', short: 'hatch',
    note: 'Quiet, and cramped: one at a time, crouched, and nobody brings anything big through it.' }
];
export const entryWayById = (id) => ENTRY_WAYS.find((w) => w.id === id) || ENTRY_WAYS[0];
export const FACES = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] };

const N4 = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const parseXY = (k) => { const i = k.indexOf(','); return [Number(k.slice(0, i)), Number(k.slice(i + 1))]; };

// Squares of the deck's outer edge, each with the hull side it faces.
export function outerEdge(map) {
  const m = readMap(map);
  const out = [];
  for (const k of Object.keys(m.floor)) {
    if (m.doors[k]) continue;
    const [x, y] = parseXY(k);
    for (const [face, [dx, dy]] of Object.entries(FACES)) {
      const wx = x + dx, wy = y + dy;
      if (wx < 0 || wy < 0 || wx >= m.cols || wy >= m.rows) continue;
      // How wide the void runs out to the edge: 0 is a slot one square wide,
      // 2 is open space five wide. A narrow cleft between two rooms reaches
      // the edge too, but it reads as a gap in the deck, not as its hull.
      let open = -1;
      for (let band = 0; band <= 2; band++) {
        let clear = true;
        for (let cx = wx, cy = wy; clear && cx >= 0 && cy >= 0 && cx < m.cols && cy < m.rows; cx += dx, cy += dy) {
          for (let o = -band; o <= band; o++) {
            if (m.floor[cellKey(cx + (dx ? 0 : o), cy + (dy ? 0 : o))]) { clear = false; break; }
          }
        }
        if (!clear) break;
        open = band;
      }
      if (open < 0) continue;
      // The wall either side of the way through is solid.
      const side = (sx, sy) => Boolean(m.floor[cellKey(wx + sx, wy + sy)]);
      if (dx ? (side(0, 1) || side(0, -1)) : (side(1, 0) || side(-1, 0))) continue;
      out.push({ k, x, y, face, wall: cellKey(wx, wy), open });
    }
  }
  return out;
}

// Steps on foot from a square to every square, through doors (shut or not).
function walk(m, floor, from) {
  const dist = new Map([[from, 0]]);
  const q = [from];
  for (let i = 0; i < q.length; i++) {
    const [x, y] = parseXY(q[i]);
    const d = dist.get(q[i]);
    for (const [dx, dy] of N4) {
      const k = cellKey(x + dx, y + dy);
      if (!floor[k] || dist.has(k)) continue;
      dist.set(k, d + 1);
      q.push(k);
    }
  }
  return dist;
}

let seq = 0;
const triggerId = (rng, way) => `te${way}${(seq++).toString(36)}${Math.floor(rng() * 1e9).toString(36)}`;

/* `ways`: which to lay, in this order of choice. `taken`: squares to keep
   off (a quest's markers, contacts, traps). Returns what to write:

     floor, doors, markers   the map's, with the ways in on them
     triggers                new triggers to add (the airlock's alarm, the
                             breach's noise)
     start                   the square the party comes in by: the airlock's,
                             else the first one laid
     placed                  [{ way, at, door, face }] */
export function placeEntries(map, { seed = '', ways = ['airlock', 'breach', 'hatch'], taken = [] } = {}) {
  const m = readMap(map);
  const floor = { ...m.floor };
  const doors = { ...m.doors };
  const markers = { ...m.markers };
  const triggers = [];
  const placed = [];
  const s = String(seed);
  const rng = makeRng(`${s}:entries`);
  const keys = Object.keys(floor);
  if (!keys.length) return { floor, doors, markers, triggers, start: m.start, placed, seed: s };

  const busy = new Set(taken.map((t) => (typeof t === 'string' ? t : cellKey(t.x, t.y))));
  for (const [k, v] of Object.entries(markers)) busy.add(k);
  const g = deckGraph(m);
  // Rooms that hold the quest's goal are not a way in: nobody boards into it.
  const goalPlaces = new Set(Object.entries(markers)
    .filter(([, v]) => v && (v.type === 'objective' || v.type === 'deploy'))
    .map(([k]) => g.placeOf.get(k)));
  // Measured from the start, else from the middle of the biggest place.
  const startKey = m.start && floor[cellKey(m.start.x, m.start.y)] ? cellKey(m.start.x, m.start.y)
    : (g.places.reduce((a, b) => (b.size > (a ? a.size : 0) ? b : a), null) || { cells: [keys[0]] }).cells[0];
  const fromStart = walk(m, floor, startKey);
  const edge = outerEdge(m).filter((e) => fromStart.has(e.k) && !busy.has(e.k) && !busy.has(e.wall)
    && !N4.some(([dx, dy]) => doors[cellKey(e.x + dx, e.y + dy)]));
  const placeOf = (e) => g.placeOf.get(e.k);
  const isRoom = (e) => { const p = placeOf(e); return p != null && roomLike(g.places[p]); };
  const usedPlaces = new Set();
  const laid = [];
  const far = (e) => (laid.length ? Math.min(...laid.map((l) => l.dist.get(e.k) ?? 0)) : 0);

  const lay = (way, e, door) => {
    if (door) {
      floor[e.wall] = true;
      doors[e.wall] = { kind: door, state: 'closed' };
    }
    const w = entryWayById(way);
    markers[e.k] = { type: 'entry', way, face: e.face, label: w.name };
    busy.add(e.k); busy.add(e.wall);
    usedPlaces.add(placeOf(e));
    laid.push({ way, e, dist: walk(m, floor, e.k) });
    placed.push({ way, at: e.k, door: door ? e.wall : null, face: e.face });
  };

  for (const way of ways) {
    let pool = edge.filter((e) => !busy.has(e.k) && !busy.has(e.wall) && !usedPlaces.has(placeOf(e)) && !goalPlaces.has(placeOf(e)));
    // The true hull first; a cleft between rooms only when there is nothing else.
    const hull = pool.filter((e) => e.open === 2);
    if (hull.length) pool = hull;
    if (way === 'airlock') {
      // The room nearest the start: the end of the deck that is expected.
      const rooms = pool.filter(isRoom);
      if (rooms.length) pool = rooms;
      pool.sort((a, b) => (fromStart.get(a.k) - fromStart.get(b.k)) || (rng() - 0.5));
      if (pool.length) lay('airlock', pool[0], 'airlock');
    } else if (way === 'breach') {
      // A room far from the others laid, by the walk.
      const rooms = pool.filter(isRoom);
      if (rooms.length) pool = rooms;
      pool.sort((a, b) => (far(b) - far(a)) || (rng() - 0.5));
      if (pool.length) lay('breach', pool[Math.floor(rng() * Math.min(3, pool.length))], null);
    } else if (way === 'hatch') {
      // A corridor, far from both.
      const halls = pool.filter((e) => !isRoom(e));
      if (halls.length) pool = halls;
      pool.sort((a, b) => (far(b) - far(a)) || (rng() - 0.5));
      if (pool.length) lay('hatch', pool[Math.floor(rng() * Math.min(3, pool.length))], 'hatch');
    }
  }

  // The airlock's alarm, and the breach's noise, on their rooms.
  const roomCells = (k) => { const p = g.placeOf.get(k); return p == null ? [k] : g.places[p].cells.slice(0, 400); };
  for (const p of placed) {
    if (p.way === 'airlock') {
      triggers.push({
        id: triggerId(rng, 'a'), name: 'Airlock alarm', cells: roomCells(p.at), when: 'entered', armed: true, once: true,
        noise: 'explosion', contacts: true, reveal: false, doors: '', light: '', hazard: '', cue: '', handout: '',
        note: 'The airlock cycles and the deck logs it. Klaxons: everything within earshot knows where the party is, and what waited in this room comes out. A Tech-Use (-10) Test at the outer panel, before they come in, keeps it quiet.'
      });
    } else if (p.way === 'breach') {
      triggers.push({
        id: triggerId(rng, 'b'), name: 'Boarding breach', cells: roomCells(p.at), when: 'entered', armed: true, once: true,
        noise: 'explosion', contacts: false, reveal: false, doors: '', light: 'smoke', hazard: '', cue: '', handout: '',
        note: 'Melta-cutters and a shaped charge: the hull opens in a ring of slag. Everything within earshot hears it. The room fills with smoke for a round.'
      });
    }
  }
  const main = placed.find((p) => p.way === 'airlock') || placed[0];
  const start = main ? (() => { const [x, y] = parseXY(main.at); return { x, y }; })() : m.start;
  return { floor, doors, markers, triggers, start, placed, seed: s };
}

// The ways in on a deck, in the order to offer them: airlock, breach, hatch.
export function entriesOn(map) {
  const m = readMap(map);
  const order = (w) => ENTRY_WAYS.findIndex((x) => x.id === w);
  return Object.entries(m.markers)
    .filter(([k, v]) => v && v.type === 'entry' && m.floor[k])
    .map(([k, v]) => { const [x, y] = parseXY(k); return { k, x, y, way: v.way, label: v.label || entryWayById(v.way).name }; })
    .sort((a, b) => (order(a.way) - order(b.way)) || a.k.localeCompare(b.k));
}

// Which way in the party is using: the entry on the start square, or null.
export const entryInUse = (map) => {
  const m = readMap(map);
  if (!m.start) return null;
  return entriesOn(m).find((e) => e.x === m.start.x && e.y === m.start.y) || null;
};
