/* THE DECK AS A GRAPH: what a deck is to move through, with the drawing
   taken away. The Alexandrian's "Xandering the Dungeon" and Melan's diagrams
   ask the same few questions of any map: where are the real choices, where
   can a party loop round, where is everything forced through one place, and
   what is far away. This answers them for a deck.

   A PLACE (a node) is a fog region: the floor flood-filled four ways and
   stopped at doors and thin walls, exactly as regionAt() stops, so a place
   here is what one fog click lifts: a compartment, or a run of corridor
   between doors.

   A WAY (an edge) joins two places:
     door    any door that can be walked through once it is open: bulkhead,
             hatch, airlock, narrow passage (a rockfall when shut is still a
             way, once dug), barred gate (raised by its lever)
     secret  a secret door nobody has found yet: a way to the GM, a wall to
             the table
     vent    the two ends of one crawlway (vent markers sharing a `pair`)
   A run of doors side by side (a double door, two bulkheads with no corridor
   between) is one way between what it touches, as the fog treats it.
   A VIEWPORT is no way at all: seen through, never walked through. It is
   kept as a view, because seeing ahead is part of choosing a route.

   MELAN'S RULES: two ways into the same place are one way, and a corridor
   with two ends is only a line between them. So ways between the same two
   places count once, and a run of corridor with nothing off it is folded
   into the line it is; two corridors between the same two rooms are then
   one route, not a loop. What is left are real loops: round through rooms
   or real junctions, a way through and a way round.

   Pure. See deckgraph.check.mjs. */

import { readMap, cellKey, wallBetween } from './battlemap.js';

const N4 = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const pk = (k) => { const i = k.indexOf(','); return [Number(k.slice(0, i)), Number(k.slice(i + 1))]; };

/* { places: [{ id, cells, size, centre: {x, y} }], placeOf: Map(key -> id),
     ways: [{ a, b, via, at }], views: [{ a, b, at }], exits: [{ place, at, to }] }
   `at` is the door square (or the two vent squares) a way goes through; an
   exit is a way off the deck: stairs or a lift to another deck. */
export function deckGraph(map) {
  const m = readMap(map);
  const floor = m.floor;
  const doors = m.doors || {};
  const placeOf = new Map();
  const places = [];
  for (const k of Object.keys(floor)) {
    if (!floor[k] || doors[k] || placeOf.has(k)) continue;
    const id = places.length;
    const cells = [k];
    placeOf.set(k, id);
    for (let i = 0; i < cells.length; i++) {
      const [x, y] = pk(cells[i]);
      for (const [dx, dy] of N4) {
        const nk = cellKey(x + dx, y + dy);
        if (!floor[nk] || doors[nk] || placeOf.has(nk) || wallBetween(m, x, y, dx, dy)) continue;
        placeOf.set(nk, id);
        cells.push(nk);
      }
    }
    let sx = 0, sy = 0;
    for (const c of cells) { const [x, y] = pk(c); sx += x; sy += y; }
    places.push({ id, cells, size: cells.length, centre: { x: sx / cells.length, y: sy / cells.length } });
  }

  // Doors: each run of doors joins every place it touches.
  const ways = [];
  const views = [];
  const doneDoor = new Set();
  for (const k of Object.keys(doors)) {
    if (!floor[k] || doneDoor.has(k)) continue;
    const run = [k];
    doneDoor.add(k);
    const touch = new Set();
    for (let i = 0; i < run.length; i++) {
      const [x, y] = pk(run[i]);
      for (const [dx, dy] of N4) {
        const nk = cellKey(x + dx, y + dy);
        if (!floor[nk] || wallBetween(m, x, y, dx, dy)) continue;
        if (doors[nk]) { if (!doneDoor.has(nk)) { doneDoor.add(nk); run.push(nk); } } else touch.add(placeOf.get(nk));
      }
    }
    const kinds = run.map((d) => doors[d]);
    const view = kinds.some((d) => d.kind === 'window');
    const secret = kinds.some((d) => d.kind === 'secret' && !d.found);
    // A breach point not yet blown is a way only by force: hidden, as a
    // secret door is, from a party that will not blow it.
    const forced = kinds.some((d) => d.kind === 'breach' && d.state !== 'open');
    const ts = [...touch].filter((t) => t != null).sort((a, b) => a - b);
    for (let i = 0; i < ts.length; i++) {
      for (let j = i + 1; j < ts.length; j++) {
        const e = { a: ts[i], b: ts[j], at: run.slice() };
        if (view) views.push(e);
        else ways.push({ ...e, via: secret ? 'secret' : forced ? 'breach' : 'door' });
      }
    }
  }

  // Crawlways and stairs, from the markers.
  const markers = m.markers || {};
  const vents = new Map();
  const pads = new Map();
  const exits = [];
  const entries = [];
  for (const [k, v] of Object.entries(markers)) {
    if (!v || placeOf.get(k) == null) continue;
    if (v.type === 'vent' && v.pair) {
      if (!vents.has(v.pair)) vents.set(v.pair, []);
      vents.get(v.pair).push(k);
    } else if (v.type === 'teleport' && v.pair) {
      if (!pads.has(v.pair)) pads.set(v.pair, []);
      pads.get(v.pair).push(k);
    } else if (v.type === 'stairs') {
      exits.push({ place: placeOf.get(k), at: k, to: v.to || null });
    } else if (v.type === 'exit') {
      exits.push({ place: placeOf.get(k), at: k, to: v.to || null, exit: true });
    } else if (v.type === 'entry') {
      entries.push({ place: placeOf.get(k), at: k, way: v.way || 'airlock' });
    } else if (v.type === 'drop' && v.end !== 'foot') {
      // A way off the deck that is never a way back on.
      exits.push({ place: placeOf.get(k), at: k, to: v.to || null, oneWay: true });
    }
  }
  for (const [list, via] of [[vents, 'vent'], [pads, 'teleport']]) {
    for (const ends of list.values()) {
      if (ends.length !== 2) continue;
      const a = placeOf.get(ends[0]), b = placeOf.get(ends[1]);
      if (a !== b) ways.push({ a: Math.min(a, b), b: Math.max(a, b), via, at: ends.slice() });
    }
  }
  return { places, placeOf, ways, views, exits, entries };
}

/* A ROOM, as against a run of corridor: a place with some square that has
   three neighbours of its own. A corridor walked a square wide never does. */
export function roomLike(place) {
  const set = new Set(place.cells);
  return place.cells.some((k) => {
    const [x, y] = pk(k);
    let n = 0;
    for (const [dx, dy] of N4) if (set.has(cellKey(x + dx, y + dy))) n++;
    return n >= 3;
  });
}

// Neighbours over the ways given, each pair once (Melan's rule).
function adjacency(n, ways) {
  const adj = Array.from({ length: n }, () => new Set());
  for (const w of ways) { if (w.a !== w.b) { adj[w.a].add(w.b); adj[w.b].add(w.a); } }
  return adj;
}

function components(adj) {
  const comp = new Array(adj.length).fill(-1);
  let c = 0;
  for (let i = 0; i < adj.length; i++) {
    if (comp[i] >= 0) continue;
    const q = [i];
    comp[i] = c;
    while (q.length) { const u = q.pop(); for (const v of adj[u]) if (comp[v] < 0) { comp[v] = c; q.push(v); } }
    c++;
  }
  return { comp, count: c };
}

/* Independent loops: edges - nodes + components, once every corridor with
   just two ends has been folded into the line between them (so parallel
   corridors become one way) and ways between the same places count once. */
function loopCount(adj, isRoom) {
  const a = adj.map((s) => new Set(s));
  const alive = new Array(a.length).fill(true);
  const queue = [];
  for (let i = 0; i < a.length; i++) if (!isRoom[i] && a[i].size === 2) queue.push(i);
  while (queue.length) {
    const c = queue.pop();
    if (!alive[c] || a[c].size !== 2) continue;
    const [u, v] = [...a[c]];
    alive[c] = false;
    a[u].delete(c); a[v].delete(c);
    a[u].add(v); a[v].add(u);
    for (const w of [u, v]) if (!isRoom[w] && alive[w] && a[w].size === 2) queue.push(w);
  }
  let e = 0, nodes = 0;
  for (let i = 0; i < a.length; i++) if (alive[i]) { nodes++; e += a[i].size; }
  const comp = new Array(a.length).fill(-1);
  let c = 0;
  for (let i = 0; i < a.length; i++) {
    if (!alive[i] || comp[i] >= 0) continue;
    const q = [i]; comp[i] = c;
    while (q.length) { const u = q.pop(); for (const v of a[u]) if (comp[v] < 0) { comp[v] = c; q.push(v); } }
    c++;
  }
  return e / 2 - nodes + c;
}

/* Hops from one place to every other over the ways: Infinity where there is
   no way. */
export function hopsFrom(adj, from) {
  const d = new Array(adj.length).fill(Infinity);
  if (from == null || from < 0 || from >= adj.length) return d;
  d[from] = 0;
  const q = [from];
  for (let i = 0; i < q.length; i++) {
    const u = q[i];
    for (const v of adj[u]) if (d[v] === Infinity) { d[v] = d[u] + 1; q.push(v); }
  }
  return d;
}

// Places whose loss cuts the deck in two (Tarjan), iteratively so a big deck
// cannot overflow the stack.
function cutPlaces(adj) {
  const n = adj.length;
  const disc = new Array(n).fill(-1), low = new Array(n).fill(0), parent = new Array(n).fill(-1);
  const cut = new Set();
  let t = 0;
  for (let root = 0; root < n; root++) {
    if (disc[root] >= 0) continue;
    let rootKids = 0;
    const stack = [[root, [...adj[root]], 0]];
    disc[root] = low[root] = t++;
    while (stack.length) {
      const top = stack[stack.length - 1];
      const [u, nbrs] = top;
      if (top[2] < nbrs.length) {
        const v = nbrs[top[2]++];
        if (disc[v] < 0) {
          parent[v] = u;
          if (u === root) rootKids++;
          disc[v] = low[v] = t++;
          stack.push([v, [...adj[v]], 0]);
        } else if (v !== parent[u]) low[u] = Math.min(low[u], disc[v]);
      } else {
        stack.pop();
        const p = parent[u];
        if (p >= 0) {
          low[p] = Math.min(low[p], low[u]);
          if (p !== root && low[u] >= disc[p]) cut.add(p);
        }
      }
    }
    if (rootKids > 1) cut.add(root);
  }
  return cut;
}

/* What a GM wants to know of a deck before running it, in numbers:
     places       fog regions
     loops        real loops, by any way (secret doors and crawlways included)
     hiddenLoops  of those, the ones that need a secret door or a crawlway
     deadEnds     places with one way in and out
     chokepoints  places the deck falls apart without
     farthest     { place, hops }: the place most doors away from `from`
                  (the start, else the far end of the deck's longest route)
     cutOff       places no way reaches from there */
export function deckStructure(map, { from } = {}) {
  const m = readMap(map);
  const g = deckGraph(m);
  const n = g.places.length;
  const empty = { places: 0, loops: 0, hiddenLoops: 0, deadEnds: 0, chokepoints: 0, farthest: null, cutOff: 0, graph: g };
  if (!n) return empty;
  const all = adjacency(n, g.ways);
  const open = adjacency(n, g.ways.filter((w) => w.via === 'door' || w.via === 'teleport'));
  const isRoom = g.places.map(roomLike);
  const loops = loopCount(all, isRoom);
  const startAt = from || m.start;
  let origin = startAt ? g.placeOf.get(cellKey(startAt.x, startAt.y)) : null;
  if (origin == null) {
    // No start: measure from one end of the longest route.
    const d0 = hopsFrom(all, 0);
    origin = d0.reduce((best, d, i) => (d !== Infinity && d > d0[best] ? i : best), 0);
  }
  const d = hopsFrom(all, origin);
  let far = origin;
  for (let i = 0; i < n; i++) if (d[i] !== Infinity && d[i] > d[far]) far = i;
  return {
    places: n,
    loops,
    hiddenLoops: loops - loopCount(open, isRoom),
    deadEnds: all.filter((s) => s.size === 1).length,
    chokepoints: cutPlaces(all).size,
    farthest: { place: far, hops: d[far], from: origin },
    cutOff: d.filter((v) => v === Infinity).length,
    entries: g.entries.length,
    graph: g
  };
}

/* The readout, in the GM's words: "9 places · 2 loops (1 hidden) · ...". */
export function describeStructure(s) {
  if (!s || !s.places) return 'Nothing drawn yet.';
  const n = (v, one, many) => `${v} ${v === 1 ? one : many}`;
  const parts = [
    n(s.places, 'place', 'places'),
    s.loops ? `${n(s.loops, 'loop', 'loops')}${s.hiddenLoops ? ` (${s.hiddenLoops} hidden)` : ''}` : 'no loops',
    n(s.deadEnds, 'dead end', 'dead ends'),
    n(s.chokepoints, 'chokepoint', 'chokepoints')
  ];
  if (s.farthest && s.farthest.hops > 0) parts.push(`farthest ${n(s.farthest.hops, 'door', 'doors')} away`);
  if (s.entries) parts.push(n(s.entries, 'way in', 'ways in'));
  if (s.cutOff) parts.push(`${n(s.cutOff, 'place', 'places')} cut off`);
  return parts.join(' · ');
}
