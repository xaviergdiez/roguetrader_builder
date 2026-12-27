/* WHERE THE ENEMY COMES IN. Up to six numbered entry points on a deck: a
   vent, a hole in the hull, a lift shaft, the far end of a dead-end corridor.
   On the rounds the GM chooses, a d6 says which one hostiles come out of,
   and they arrive there as hidden contacts: blips on the auspex, nothing on
   the table, until the party sees them. A deck that keeps refilling, as
   Xandering asks of a living dungeon and a space hulk always does.

   Laid by hand (the Marker tool, 'Enemy entry point') or by layArrivals,
   which puts them where a boarding party does not want them: the ends of
   crawlways, the ways in, dead ends, spread across the deck away from the
   start. Pure: see arrivals.check.mjs. */
import { readMap, cellKey, parseKey } from './battlemap.js';
import { makeRng } from './mapgen.js';
import { deckGraph, roomLike } from './deckgraph.js';

export const ARRIVALS_MAX = 6;
const N4 = [[0, -1], [1, 0], [0, 1], [-1, 0]];

// The deck's entry points, by number.
export function arrivalPoints(map) {
  const m = readMap(map);
  return Object.entries(m.markers)
    .filter(([k, v]) => v.type === 'arrival' && m.floor[k])
    .map(([k, v]) => { const p = parseKey(k); return { k, x: p.x, y: p.y, n: v.n }; })
    .sort((a, b) => a.n - b.n || a.k.localeCompare(b.k));
}

/* The point a roll of the die picks: the one with that number, else the
   nearest lower number, wrapping round to the highest. Null with none. */
export function pointForRoll(map, roll) {
  const pts = arrivalPoints(map);
  if (!pts.length) return null;
  const r = Math.max(1, Math.min(6, Math.round(Number(roll) || 1)));
  for (let n = r; n >= 1; n--) { const p = pts.find((q) => q.n === n); if (p) return p; }
  return pts[pts.length - 1];
}

/* Bring hostiles in at the point the roll picks: `count` hidden contacts on
   the free squares nearest it (not a door, not a contact already there).
   Returns { patch, point, placed } or null with no entry points. */
export function rollArrival(map, roll, { name = 'Hostile', count = 1 } = {}) {
  const m = readMap(map);
  const point = pointForRoll(m, roll);
  if (!point) return null;
  const contacts = { ...m.contacts };
  const placed = [];
  const seen = new Set([point.k]);
  const q = [point.k];
  for (let i = 0; i < q.length && placed.length < count && i < 400; i++) {
    const k = q[i];
    if (m.floor[k] && !m.doors[k] && !contacts[k]) {
      contacts[k] = { name: String(name).slice(0, 60) || 'Hostile', state: 'hidden' };
      placed.push(k);
    }
    const p = parseKey(k);
    for (const [dx, dy] of N4) {
      const nk = cellKey(p.x + dx, p.y + dy);
      if (!seen.has(nk) && m.floor[nk]) { seen.add(nk); q.push(nk); }
    }
  }
  return { patch: { contacts }, point, placed };
}

/* Lay up to `count` numbered entry points where the enemy would come from:
   the ends of crawlways, the ways in, then dead-end places, each as far from
   the start and from the points already laid as can be. Points already on
   the deck are kept and numbered on from. */
export function layArrivals(map, { seed = '', count = ARRIVALS_MAX } = {}) {
  const m = readMap(map);
  const markers = { ...m.markers };
  const have = arrivalPoints(m);
  const want = Math.max(0, Math.min(ARRIVALS_MAX, count) - have.length);
  if (!want) return { markers, placed: [] };
  const rng = makeRng(`${seed}:arrivals`);
  const g = deckGraph(m);
  const adj = g.places.map(() => new Set());
  for (const w of g.ways) { adj[w.a].add(w.b); adj[w.b].add(w.a); }

  // A free square in or by a place: off doors and other markers.
  const free = (k0) => {
    const q = [k0], seenK = new Set(q);
    for (let i = 0; i < q.length && i < 60; i++) {
      const k = q[i];
      if (m.floor[k] && !m.doors[k] && !markers[k] && !(m.start && cellKey(m.start.x, m.start.y) === k)) return k;
      const p = parseKey(k);
      for (const [dx, dy] of N4) { const nk = cellKey(p.x + dx, p.y + dy); if (!seenK.has(nk) && m.floor[nk]) { seenK.add(nk); q.push(nk); } }
    }
    return null;
  };
  const cands = [];
  for (const [k, v] of Object.entries(m.markers)) {
    if (v.type === 'vent' || (v.type === 'entry' && v.way !== 'airlock') || (v.type === 'drop' && v.end === 'foot')) cands.push({ k, w: 2 });
  }
  // Dead ends first, then any room: weighted, so a crawlway end or a dead end
  // wins over a room the same distance off.
  g.places.forEach((p, i) => {
    const mid = p.cells[Math.floor(p.cells.length / 2)];
    if (adj[i].size === 1) cands.push({ k: mid, w: roomLike(p) ? 1.5 : 1.2 });
    else if (roomLike(p)) cands.push({ k: mid, w: 1 });
  });
  if (!cands.length) g.places.forEach((p) => cands.push({ k: p.cells[Math.floor(p.cells.length / 2)], w: 1 }));
  const startP = m.start ? { x: m.start.x, y: m.start.y } : null;
  const picked = have.map((h) => ({ x: h.x, y: h.y }));
  const placed = [];
  let n = have.length ? Math.max(...have.map((h) => h.n)) : 0;
  const pool = cands.map((c) => ({ ...c, jitter: rng() }));
  while (placed.length < want && pool.length) {
    let best = -1, bestS = -Infinity;
    pool.forEach((c, i) => {
      const p = parseKey(c.k);
      const from = [...picked, ...(startP ? [startP] : [])];
      const d = from.length ? Math.min(...from.map((f) => Math.abs(f.x - p.x) + Math.abs(f.y - p.y))) : 10;
      const sc = d * c.w + c.jitter;
      if (sc > bestS) { bestS = sc; best = i; }
    });
    const c = pool.splice(best, 1)[0];
    const k = free(c.k);
    if (!k) continue;
    n++;
    if (n > ARRIVALS_MAX) break;
    markers[k] = { type: 'arrival', label: `Entry point ${n}`, n };
    picked.push(parseKey(k));
    placed.push(k);
  }
  return { markers, placed };
}
