/* UNUSUAL PATHS: the ways round a deck that are not a door and a corridor.

   Xandering the dungeon (Justin Alexander) asks for more than loops: secret
   ways, crawlways, places seen before they are reached, ways that can be
   walked only one way. The battle map has every one of these as a hand tool.
   This puts a few of them on a deck, a share set by its style:

     secret door  on a door that closes a loop, so the loop is hidden;
     crawlway     a vent pair between two rooms near each other on the deck
                  and far apart on foot, one end to a room;
     viewport     armourglass through the wall between two places, one to
                  three squares deep (a thick wall gets a bay cut either side
                  of the pane): seen and shot through, never walked;
     rockfall     a shut narrow passage across a corridor on a loop, dug
                  through before it can be used;
     drop shaft   the top of a one-way drop to the deck below (battlemap.js
                  'drop' markers), for the GM to point at a deck.

   THE RULE: nothing that could be reached before needs one of these after.
   A secret door, a rockfall, a crawlway and a drop are always a second way,
   never the only one, so a party that never finds or digs anything still
   reaches every room it could have reached. Each is checked against that
   before it is kept.

   Pure and seeded, on its own stream (`<seed>:paths`), so None leaves a
   deck exactly as it was and the same seed lays the same paths. Works on any
   deck: generated, painted or sketched. */
import { cellKey, readMap, wallBetween } from './battlemap.js';
import { makeRng } from './mapgen.js';
import { deckGraph, deckStructure, roomLike, hopsFrom } from './deckgraph.js';

export const PATH_LEVELS = [
  { id: 'none', name: 'None', note: 'Doors and corridors only.' },
  { id: 'few', name: 'A few', note: 'A secret door, crawlways, viewports or rockfalls, by the deck\u2019s style.' },
  { id: 'many', name: 'Many', note: 'About twice as many, and a drop shaft to the deck below.' }
];

/* How many of each, by style and level. Voidships are watched decks:
   viewports. Warrens are riddled with crawlways. Hulks are wrecks: rockfalls
   and collapsed floors. Caves keep their necks and grow a sinkhole. */
export const PATHS_FOR = {
  decks:   { few: { secret: 1, vent: 1, viewport: 2, rockfall: 0, drop: 0 },
             many: { secret: 2, vent: 2, viewport: 3, rockfall: 1, drop: 1 } },
  warren:  { few: { secret: 1, vent: 2, viewport: 1, rockfall: 0, drop: 0 },
             many: { secret: 2, vent: 4, viewport: 2, rockfall: 1, drop: 1 } },
  hulk:    { few: { secret: 1, vent: 1, viewport: 0, rockfall: 2, drop: 1 },
             many: { secret: 2, vent: 2, viewport: 1, rockfall: 4, drop: 1 } },
  caverns: { few: { secret: 0, vent: 0, viewport: 0, rockfall: 1, drop: 1 },
             many: { secret: 0, vent: 1, viewport: 0, rockfall: 2, drop: 1 } }
};
export const pathCounts = (style, level) => {
  const s = PATHS_FOR[style] || PATHS_FOR.decks;
  return s[level] || null;
};

const N4 = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const ORDINARY = new Set(['bulkhead', 'hatch', 'airlock']);

/* What the party can walk without finding, digging or forcing anything:
   shut ordinary doors open, a secret door unfound is a wall, a rockfall
   (a shut passage) is rubble, a gate is down, a viewport is glass. Crawlways
   and drops are left out on purpose: they are the second ways. */
const blocks = (d) => Boolean(d) && (
  (d.kind === 'secret' && !d.found) || (d.kind === 'passage' && d.state !== 'open')
  || (d.kind === 'breach' && d.state !== 'open') || d.kind === 'gate' || d.kind === 'window');

function reach(m, floor, doors, from) {
  const out = new Set();
  if (!from || !floor[from] || blocks(doors[from])) return out;
  out.add(from);
  const q = [from];
  while (q.length) {
    const [x, y] = parseXY(q.pop());
    for (const [dx, dy] of N4) {
      const k = cellKey(x + dx, y + dy);
      if (out.has(k) || !floor[k] || blocks(doors[k]) || wallBetween(m, x, y, dx, dy)) continue;
      out.add(k);
      q.push(k);
    }
  }
  return out;
}
const parseXY = (k) => { const i = k.indexOf(','); return [Number(k.slice(0, i)), Number(k.slice(i + 1))]; };

// Nothing reachable before is out of reach now (bar squares that became doors).
function keepsReach(m, floor, doors, from, before) {
  const now = reach(m, floor, doors, from);
  for (const k of before) if (!doors[k] && !now.has(k)) return false;
  return true;
}

function adjOf(g) {
  const adj = g.places.map(() => new Set());
  for (const w of g.ways) { adj[w.a].add(w.b); adj[w.b].add(w.a); }
  return adj;
}

function bbox(cells) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const k of cells) {
    const [x, y] = parseXY(k);
    if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y;
  }
  return { x0, y0, x1, y1 };
}
const boxGap = (a, b) => Math.max(0, a.x0 - b.x1 - 1, b.x0 - a.x1 - 1) + Math.max(0, a.y0 - b.y1 - 1, b.y0 - a.y1 - 1);

/* A square to put a marker on in a place: off doors and the squares beside
   them, off anything already there, nearest the point given. */
function spotIn(place, floor, doors, taken, toward) {
  let best = null, bd = Infinity;
  for (const k of place.cells) {
    if (taken.has(k) || doors[k]) continue;
    const [x, y] = parseXY(k);
    if (N4.some(([dx, dy]) => doors[cellKey(x + dx, y + dy)])) continue;
    const d = Math.abs(x - toward.x) + Math.abs(y - toward.y);
    if (d < bd) { bd = d; best = k; }
  }
  return best;
}

function shuffle(arr, rng) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function placePaths(map, { style = 'decks', level = 'few', seed = '', taken = [] } = {}) {
  const m = readMap(map);
  const floor = { ...m.floor };
  const doors = { ...m.doors };
  const markers = { ...m.markers };
  const ground = { ...m.ground };
  const placed = [];
  const want = pathCounts(style, level);
  const s = String(seed);
  if (!want || !Object.keys(floor).length) return { floor, doors, markers, ground, placed, seed: s };
  const rng = makeRng(`${s}:paths`);

  const busy = new Set(taken.map((t) => (typeof t === 'string' ? t : cellKey(t.x, t.y))));
  for (const k of Object.keys(markers)) busy.add(k);
  // Where the party comes in: the start, else the middle of the biggest place.
  let g = deckGraph({ ...m, floor, doors, markers });
  const startKey = m.start && floor[cellKey(m.start.x, m.start.y)] ? cellKey(m.start.x, m.start.y)
    : (() => { const big = g.places.reduce((a, b) => (b.size > (a ? a.size : 0) ? b : a), null); return big ? big.cells[0] : null; })();
  if (startKey) busy.add(startKey);
  const before = reach(m, floor, doors, startKey);
  const hopsNow = () => {
    const st = startKey != null ? g.placeOf.get(startKey) : null;
    return st != null ? hopsFrom(adjOf(g), st) : g.places.map(() => 0);
  };
  const regraph = () => { g = deckGraph({ ...m, floor, doors, markers }); };

  /* SECRET DOORS: an ordinary single door that, hidden, hides a real loop
     (the deck's hidden-loop count goes up) and cuts nothing off. Far from
     the start first: the hidden way is the one off the beaten track. */
  if (want.secret) {
    let hidden = deckStructure({ ...m, floor, doors, markers }).hiddenLoops;
    const hops = hopsNow();
    const cands = [];
    for (const [k, d] of Object.entries(doors)) {
      if (!floor[k] || !ORDINARY.has(d.kind) || busy.has(k)) continue;
      const [x, y] = parseXY(k);
      if (N4.some(([dx, dy]) => doors[cellKey(x + dx, y + dy)])) continue;     // not a double door
      const sides = new Set();
      for (const [dx, dy] of N4) { const p = g.placeOf.get(cellKey(x + dx, y + dy)); if (p != null) sides.add(p); }
      if (sides.size !== 2) continue;
      const ps = [...sides];
      if (!ps.some((p) => roomLike(g.places[p]))) continue;
      const far = Math.max(...ps.map((p) => (Number.isFinite(hops[p]) ? hops[p] : 0)));
      cands.push({ k, score: far + rng() * 2 });
    }
    cands.sort((a, b) => b.score - a.score);
    let n = 0;
    for (const c of cands.slice(0, 40)) {
      if (n >= want.secret) break;
      const old = doors[c.k];
      doors[c.k] = { kind: 'secret', state: 'closed', found: false };
      const after = deckStructure({ ...m, floor, doors, markers }).hiddenLoops;
      if (after > hidden && keepsReach(m, floor, doors, startKey, before)) {
        hidden = after; n++; busy.add(c.k);
        placed.push({ kind: 'secret', at: [c.k] });
      } else doors[c.k] = old;
    }
    if (n) regraph();
  }

  /* ROCKFALLS: rubble that has to be dug through, where there is a way
     round. In order: an open cave neck, shut by a fall (all of it, if the
     neck is wide); the middle of a corridor where it runs straight, one per
     corridor; a single doorway caved in. Each kept only if it cuts nothing
     off. */
  if (want.rockfall) {
    let n = 0;
    const tryFall = (cells, kept) => {
      const old = cells.map((k) => doors[k]);
      for (const k of cells) doors[k] = { kind: 'passage', state: 'closed' };
      if (keepsReach(m, floor, doors, startKey, before)) {
        n++;
        for (const k of cells) busy.add(k);
        placed.push({ kind: 'rockfall', at: cells.slice(), ...kept });
        return true;
      }
      cells.forEach((k, i) => { if (old[i]) doors[k] = old[i]; else delete doors[k]; });
      return false;
    };
    // Door runs: a run of door squares side by side is one doorway.
    const runOf = (k) => {
      const run = [k], seen = new Set(run);
      for (let i = 0; i < run.length; i++) {
        const [x, y] = parseXY(run[i]);
        for (const [dx, dy] of N4) {
          const nk = cellKey(x + dx, y + dy);
          if (doors[nk] && !seen.has(nk)) { seen.add(nk); run.push(nk); }
        }
      }
      return run;
    };
    const necks = [];
    const seenNeck = new Set();
    for (const [k, d] of Object.entries(doors)) {
      if (d.kind !== 'passage' || d.state !== 'open' || seenNeck.has(k)) continue;
      const run = runOf(k);
      run.forEach((r) => seenNeck.add(r));
      if (run.every((r) => doors[r].kind === 'passage') && !run.some((r) => busy.has(r))) necks.push(run);
    }
    for (const run of shuffle(necks, rng)) { if (n >= want.rockfall) break; tryFall(run, { was: 'neck' }); }

    const corridors = shuffle(g.places.filter((p) => !roomLike(p) && p.size >= 3), rng);
    for (const p of corridors) {
      if (n >= want.rockfall) break;
      const straight = p.cells.filter((k) => {
        if (busy.has(k)) return false;
        const [x, y] = parseXY(k);
        const f = N4.map(([dx, dy]) => Boolean(floor[cellKey(x + dx, y + dy)]));
        const d = N4.map(([dx, dy]) => Boolean(doors[cellKey(x + dx, y + dy)]));
        if (d.some(Boolean)) return false;
        return (f[0] && f[2] && !f[1] && !f[3]) || (f[1] && f[3] && !f[0] && !f[2]);
      });
      if (!straight.length) continue;
      // The square nearest the corridor's middle.
      const cx = p.centre.x, cy = p.centre.y;
      straight.sort((a, b) => {
        const [ax, ay] = parseXY(a), [bx, by] = parseXY(b);
        return (Math.abs(ax - cx) + Math.abs(ay - cy)) - (Math.abs(bx - cx) + Math.abs(by - cy));
      });
      tryFall([straight[0]], { was: 'corridor' });
    }

    const doorways = shuffle(Object.entries(doors)
      .filter(([k, d]) => floor[k] && ORDINARY.has(d.kind) && !busy.has(k) && runOf(k).length === 1)
      .map(([k]) => k), rng);
    for (const k of doorways) { if (n >= want.rockfall) break; tryFall([k], { was: 'doorway' }); }
    if (n) regraph();
  }

  /* VIEWPORTS: a straight run of one to three wall squares between two
     places with no door between them, the wall solid on both sides of the
     run. Two rooms first, then a room and a corridor; places far apart on
     foot first, because that is when seeing one from the other matters. */
  if (want.viewport) {
    const hops = g.places.map((_, i) => hopsFrom(adjOf(g), i));
    const isRoom = g.places.map(roomLike);
    const adj = adjOf(g);
    const cands = [];
    const used = new Set();
    for (let x = 1; x < m.cols - 1; x++) for (let y = 1; y < m.rows - 1; y++) {
      if (floor[cellKey(x, y)]) continue;
      for (const [dx, dy] of [[1, 0], [0, 1]]) {
        const a = cellKey(x - dx, y - dy);
        if (!floor[a] || doors[a]) continue;
        for (let L = 1; L <= 3; L++) {
          const run = [];
          let ok = true;
          for (let i = 0; i < L; i++) {
            const cx = x + dx * i, cy = y + dy * i;
            if (cx >= m.cols - 1 || cy >= m.rows - 1) { ok = false; break; }
            const k = cellKey(cx, cy);
            if (floor[k] || floor[cellKey(cx - dy, cy - dx)] || floor[cellKey(cx + dy, cy + dx)]) { ok = false; break; }
            run.push(k);
          }
          if (!ok) break;
          const b = cellKey(x + dx * L, y + dy * L);
          if (!floor[b]) continue;
          if (doors[b]) break;
          const p = g.placeOf.get(a), q = g.placeOf.get(b);
          if (p == null || q == null || p === q || adj[p].has(q)) break;
          const h = hops[p][q];
          const rooms = (isRoom[p] ? 1 : 0) + (isRoom[q] ? 1 : 0);
          if (!rooms) break;
          cands.push({ run, a, b, p, q, score: rooms * 2 + Math.min(Number.isFinite(h) ? h : 8, 8) / 2 - L * 0.3 + rng() * 0.5 });
          break;
        }
      }
    }
    cands.sort((u, v) => v.score - u.score);
    const pairs = new Set();
    let n = 0;
    for (const c of cands) {
      if (n >= want.viewport) break;
      const pair = Math.min(c.p, c.q) + '-' + Math.max(c.p, c.q);
      if (pairs.has(pair) || c.run.some((k) => used.has(k) || busy.has(k))) continue;
      // Not right beside another viewport.
      if (c.run.some((k) => { const [x, y] = parseXY(k); return N4.some(([dx, dy]) => used.has(cellKey(x + dx, y + dy))); })) continue;
      pairs.add(pair);
      /* One pane, in the middle of the wall; the rest of the run is cut as
         a bay off the place on its side, so a thick bulkhead reads as an
         embrasure with armourglass in it, not a row of panes. */
      const mid = Math.floor(c.run.length / 2);
      const nook = [];
      c.run.forEach((k, i) => {
        floor[k] = true;
        const side = i < mid ? c.a : c.b;
        const gid = ground[i <= mid ? c.a : c.b] || ground[side] || null;
        if (i === mid) doors[k] = { kind: 'window', state: 'open' };
        else nook.push(k);
        if (gid) ground[k] = gid;
        used.add(k); busy.add(k);
      });
      n++;
      placed.push({ kind: 'viewport', at: [c.run[mid]], nook });
    }
    if (n) regraph();
  }

  /* CRAWLWAYS: a vent pair between two rooms close on the deck and far apart
     on foot (four places or more by the doors, or none at all). One end in
     each room, on the side nearest the other. */
  if (want.vent) {
    const pairIds = new Set(Object.values(markers).filter((v) => v && v.type === 'vent' && v.pair).map((v) => v.pair));
    let n = 0;
    for (let tries = 0; tries < want.vent; tries++) {
      const adj = adjOf(g);
      // One crawlway end to a room: two side by side read as clutter, and the
      // second line runs over the first.
      const vented = new Set(Object.entries(markers).filter(([, v]) => v && v.type === 'vent').map(([k]) => g.placeOf.get(k)));
      const rooms = g.places.filter((r) => roomLike(r) && !vented.has(r.id));
      const boxes = new Map(rooms.map((r) => [r.id, bbox(r.cells)]));
      const cands = [];
      for (let i = 0; i < rooms.length; i++) {
        const hops = hopsFrom(adj, rooms[i].id);
        for (let j = i + 1; j < rooms.length; j++) {
          const p = rooms[i], q = rooms[j];
          const gap = boxGap(boxes.get(p.id), boxes.get(q.id));
          const h = hops[q.id];
          if (gap > 12 || (Number.isFinite(h) && h < 4)) continue;
          cands.push({ p, q, score: Math.min(Number.isFinite(h) ? h : 10, 10) / (gap + 2) + rng() * 0.3 });
        }
      }
      cands.sort((u, v) => v.score - u.score);
      let done = false;
      for (const c of cands) {
        const a = spotIn(c.p, floor, doors, busy, c.q.centre);
        const b = spotIn(c.q, floor, doors, busy, c.p.centre);
        if (!a || !b) continue;
        let id = 1;
        while (pairIds.has('d' + id)) id++;
        const pair = 'd' + id;
        pairIds.add(pair);
        markers[a] = { type: 'vent', label: 'Vent / crawlway', pair };
        markers[b] = { type: 'vent', label: 'Vent / crawlway', pair };
        busy.add(a); busy.add(b);
        placed.push({ kind: 'vent', at: [a, b] });
        n++;
        done = true;
        break;
      }
      if (!done) break;
      regraph();
    }
  }

  /* A DROP SHAFT: the top of a one-way way down, in the room farthest from
     the start (a dead end first). It leads nowhere until the GM points it at
     a deck (right-click it). */
  if (want.drop) {
    const hops = hopsNow();
    const adj = adjOf(g);
    const rooms = g.places.filter((p) => roomLike(p) && !p.cells.includes(startKey));
    rooms.sort((a, b) => {
      const da = adj[a.id].size === 1 ? 1 : 0, db = adj[b.id].size === 1 ? 1 : 0;
      const ha = Number.isFinite(hops[a.id]) ? hops[a.id] : -1, hb = Number.isFinite(hops[b.id]) ? hops[b.id] : -1;
      return (db - da) || (hb - ha) || (rng() - 0.5);
    });
    let n = 0;
    for (const r of rooms) {
      if (n >= want.drop) break;
      const k = spotIn(r, floor, doors, busy, r.centre);
      if (!k) continue;
      markers[k] = { type: 'drop', end: 'top', to: null, label: 'Drop shaft' };
      busy.add(k);
      placed.push({ kind: 'drop', at: [k] });
      n++;
    }
  }
  return { floor, doors, markers, ground, placed, seed: s };
}

// "1 secret door, 2 crawlways and a drop shaft", for the panel.
const NAMES = {
  secret: ['secret door', 'secret doors'],
  vent: ['crawlway', 'crawlways'],
  viewport: ['viewport', 'viewports'],
  rockfall: ['rockfall', 'rockfalls'],
  drop: ['drop shaft', 'drop shafts']
};
export function describePaths(placed) {
  const n = {};
  for (const p of placed || []) n[p.kind] = (n[p.kind] || 0) + 1;
  const parts = Object.keys(NAMES).filter((k) => n[k]).map((k) => `${n[k] === 1 ? (k === 'drop' ? 'a' : '1') : n[k]} ${NAMES[k][n[k] === 1 ? 0 : 1]}`);
  if (!parts.length) return '';
  return parts.length === 1 ? parts[0] : parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1];
}
