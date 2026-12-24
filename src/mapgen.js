/* Generating a deck.

   WHY BSP AND NOT A CAVE. The fog of war in this app is not a radius — it is
   rooms. regionAt() flood-fills the floor and stops only at doors, so one
   click reveals one compartment and shutting a bulkhead takes the room beyond
   it off the board. A generator that produces one undivided blob of floor
   therefore produces a deck where the first fog click reveals everything.

   Binary space partitioning is the generator whose output IS that structure:
   it cuts the grid into non-overlapping boxes, drops a room in each, and the
   places where the connecting corridors meet the rooms are exactly where a
   door belongs. It also happens to be what a voidship is — compartments
   behind bulkheads — so the bias of the algorithm is the thing being
   modelled rather than something to fight.

   THE RANDOM WALK IS STILL HERE, demoted to the job it is good at: carving
   the corridor between two rooms. Biased toward its target so it always
   arrives, but free to take the other axis on the way, which is what gives a
   corridor its kink instead of a drawn L.

   CELLULAR AUTOMATA IS DELIBERATELY ABSENT. Caves belong to the natural
   grounds, and they need their own answer to the fog problem before they are
   worth adding — an undivided cavern wants chokepoints found and turned into
   doors, or a radius fog, and neither is this module's business yet.

   Pure, and seeded. See mapgen.check.mjs. */

import { cellKey, parseKey, readMap, keepClean, wallBetween, MIN_GRID, MAX_GRID } from './battlemap.js';
import { generateCaverns } from './caverns.js';
import { deckGraph, deckStructure, roomLike } from './deckgraph.js';

/* ------------------------------- the seed -------------------------------

   SEEDED, NEVER Math.random. A deck is saved, published to the projector
   window and edited afterwards. A deck that cannot be produced again from
   what is written on it is a deck that cannot be recovered when an edit goes
   wrong, and "generate until it looks right again" is not recovery. */

// FNV-1a over the text form, so a seed may be typed. Any string, any number,
// and nothing — which still has to give a usable generator rather than NaN.
export function hashSeed(v) {
  const s = String(v == null ? '' : v);
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

// mulberry32: small, fast, and good enough for laying out rooms. The point
// is reproducibility, not cryptography.
export function makeRng(seed) {
  let a = hashSeed(seed);
  return function rng() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* A fresh seed for the UI. Short and typeable, because it is meant to be
   written on a scrap of paper beside the map and typed back in. */
export function newSeed() {
  return Math.random().toString(36).slice(2, 8).toUpperCase();
}

const randInt = (rng, lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));
const pick = (rng, list) => list[Math.floor(rng() * list.length)];

/* ------------------------------- the styles ------------------------------

   Not decoration: each one is a different shape of fight. Compartments the
   size of a gun deck play nothing like a warren of cells, and the door kind
   decides whether getting through is an action or a job. */
export const DECK_STYLES = [
  {
    id: 'decks', name: 'Voidship decks',
    note: 'Regular compartments behind blast bulkheads. The standard boarding action.',
    minLeaf: 7, margin: [1, 2], depth: 4, doorKinds: ['bulkhead', 'bulkhead', 'hatch'],
    straightness: 0.82
  },
  {
    id: 'warren', name: 'Hive warren',
    note: 'Many small cells and crawlways. Hatches, not bulkheads — it is all shortcuts.',
    /* THE MARGIN IS NEVER ZERO. At [0,1] the rooms either side of a cut
       touched, merged into one blob of floor, and a warren of cells became a
       warren-shaped open plan: one fog click took a third of the deck. The
       margin is the wall, and a compartment without one is not a
       compartment. */
    minLeaf: 5, margin: [1, 1], depth: 5, doorKinds: ['hatch', 'hatch', 'bulkhead'],
    straightness: 0.55
  },
  {
    id: 'hulk', name: 'Space hulk',
    note: 'Few large chambers joined by long wandering runs. Open ground and dead ends.',
    minLeaf: 11, margin: [1, 3], depth: 3, doorKinds: ['bulkhead', 'hatch'],
    straightness: 0.6
  },
  /* Natural caves (caverns.js), cut into caverns at their narrow necks, each
     neck a narrow passage the fog stops at. The partition numbers are the
     hulk's, for building rooms around a cave already painted. */
  {
    id: 'caverns', name: 'Caverns',
    note: 'Natural caves, cut into caverns at their narrow necks. Each neck is a narrow passage the fog stops at.',
    minLeaf: 11, margin: [1, 3], depth: 3, doorKinds: ['passage'],
    straightness: 0.5
  }
];

export const styleById = (id) =>
  DECK_STYLES.find((s) => s.id === id) || DECK_STYLES[0];

const clampGrid = (v, fallback) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(MAX_GRID, Math.max(MIN_GRID, n)) : fallback;
};

/* How many times to cut. The style's own depth suits a deck of ordinary size
   and is what a 30 x 20 grid has always got; a bigger grid needs more cuts
   or it comes out as sixteen enormous rooms however large it is. Enough that
   a leaf stays about the size the style likes: this only ever adds cuts, so
   an ordinary deck is generated exactly as it was. */
const depthFor = (st, w, h) => {
  const target = st.minLeaf * 2.2;
  const levels = Math.ceil(Math.log2(Math.max(1, (w / target) * (h / target))));
  return Math.max(st.depth, levels);
};

/* ------------------------------ partitioning -----------------------------

   Rectangles are inclusive of both corners, because every other piece of
   grid arithmetic in this app is and mixing the two conventions is how off-
   by-one walls appear. */

function partition(rect, rng, style, depth, out) {
  const w = rect.x1 - rect.x0 + 1;
  const h = rect.y1 - rect.y0 + 1;
  const min = style.minLeaf;

  // Too small to halve, or deep enough: this is a leaf.
  if (depth <= 0 || (w < min * 2 && h < min * 2)) {
    out.push(rect);
    return out;
  }

  // Cut the long way, so compartments stay roughly square rather than
  // degenerating into corridors that are accidentally rooms.
  const canV = w >= min * 2;
  const canH = h >= min * 2;
  const vertical = canV && canH
    ? (w > h * 1.25 ? true : h > w * 1.25 ? false : rng() < 0.5)
    : canV;

  if (vertical) {
    const at = randInt(rng, rect.x0 + min - 1, rect.x1 - min);
    partition({ ...rect, x1: at }, rng, style, depth - 1, out);
    partition({ ...rect, x0: at + 1 }, rng, style, depth - 1, out);
  } else {
    const at = randInt(rng, rect.y0 + min - 1, rect.y1 - min);
    partition({ ...rect, y1: at }, rng, style, depth - 1, out);
    partition({ ...rect, y0: at + 1 }, rng, style, depth - 1, out);
  }
  return out;
}

// A room inside its box, inset by a margin. The margin is what leaves the
// void between compartments that the walls are derived from — with no margin
// the rooms meet and the deck is one rectangle again.
function roomIn(rect, rng, style) {
  const [lo, hi] = style.margin;
  const inset = () => randInt(rng, lo, hi);
  let x0 = rect.x0 + inset(), x1 = rect.x1 - inset();
  let y0 = rect.y0 + inset(), y1 = rect.y1 - inset();
  // A margin that ate the room gives it back: a 1x1 compartment is a
  // cupboard, not a room, and it still has to be connectable.
  if (x1 - x0 < 1) { x0 = rect.x0; x1 = Math.min(rect.x1, rect.x0 + 1); }
  if (y1 - y0 < 1) { y0 = rect.y0; y1 = Math.min(rect.y1, rect.y0 + 1); }
  return { x0, y0, x1, y1 };
}

const centreOf = (r) => ({
  x: Math.floor((r.x0 + r.x1) / 2),
  y: Math.floor((r.y0 + r.y1) / 2)
});

/* The random walk, doing the one job it is good at. Biased toward the target
   so it always arrives — an unbiased drunkard's walk between two points on a
   200-square deck is a very long wait — but free to take the other axis,
   which is the difference between a corridor and a drawn L. */
function carveWalk(floor, from, to, rng, straightness, steer = null) {
  let x = from.x, y = from.y;
  let guard = 0;
  const limit = 4 * (MAX_GRID * 2);
  const path = [];
  while ((x !== to.x || y !== to.y) && guard++ < limit) {
    floor[cellKey(x, y)] = true;
    path.push({ x, y });
    const dx = Math.sign(to.x - x);
    const dy = Math.sign(to.y - y);
    // With one axis already satisfied there is no choice to make, which is
    // also what guarantees this terminates: every step closes the distance.
    let moveX = dx === 0 ? false : dy === 0 ? true : rng() < straightness;
    // Growing a deck, a corridor must not run along the wall of what is
    // already there: that opens the old room into it for its whole length.
    // Both candidate steps close the distance, so taking the other one when
    // the first is hugging something costs nothing and still arrives.
    if (steer && dx !== 0 && dy !== 0) {
      const cx = moveX ? x + dx : x, cy = moveX ? y : y + dy;
      const ox = moveX ? x : x + dx, oy = moveX ? y + dy : y;
      if (steer(cx, cy) && !steer(ox, oy)) moveX = !moveX;
    }
    if (moveX) x += dx; else y += dy;
  }
  floor[cellKey(to.x, to.y)] = true;
  path.push({ x: to.x, y: to.y });
  return path;
}

/* ------------------------------- the doors -------------------------------

   This is the part that makes the deck playable rather than merely drawn.
   Every place a corridor meets a room gets exactly one door, so regionAt()
   stops there and the room is its own region.

   Found by walking the ring just outside each room: a cell out there that is
   floor, with floor directly inside it, is an opening. Consecutive openings
   along one side are ONE doorway, not three, so the middle of each run is
   where the door goes. */
function placeDoors(floor, rooms, rng, style) {
  const doors = {};
  const isFloor = (x, y) => Boolean(floor[cellKey(x, y)]);

  for (const r of rooms) {
    const sides = [
      // along the top, standing one above it
      { fixed: r.y0 - 1, from: r.x0, to: r.x1, horizontal: true, inward: 1 },
      { fixed: r.y1 + 1, from: r.x0, to: r.x1, horizontal: true, inward: -1 },
      { fixed: r.x0 - 1, from: r.y0, to: r.y1, horizontal: false, inward: 1 },
      { fixed: r.x1 + 1, from: r.y0, to: r.y1, horizontal: false, inward: -1 }
    ];
    for (const s of sides) {
      let run = [];
      const flush = () => {
        if (!run.length) return;
        const mid = run[Math.floor(run.length / 2)];
        doors[cellKey(mid.x, mid.y)] = {
          kind: pick(rng, style.doorKinds),
          // Closed, because a generated deck is one nobody has walked yet.
          state: 'closed'
        };
        run = [];
      };
      for (let i = s.from; i <= s.to; i++) {
        const x = s.horizontal ? i : s.fixed;
        const y = s.horizontal ? s.fixed : i;
        const ix = s.horizontal ? x : x + s.inward;
        const iy = s.horizontal ? y + s.inward : y;
        if (isFloor(x, y) && isFloor(ix, iy)) run.push({ x, y });
        else flush();
      }
      flush();
    }
  }
  return doors;
}

/* --------------------------------- the deck -------------------------------

   Returns the layers to merge into a map, never a whole map: the caller owns
   the theme, the calibration and everything else on the deck it is replacing,
   and a generator that returned those too would quietly reset them. */
export function generateDeck({ cols, rows, style, seed, loops = 'none' } = {}) {
  const st = styleById(style);
  const w = clampGrid(cols, 30);
  const h = clampGrid(rows, 20);
  const s = seed == null || seed === '' ? newSeed() : seed;
  if (st.id === 'caverns') {
    const cave = generateCaverns({ cols: w, rows: h, seed: s });
    // Caverns are left as they grow: no corridors cut through rock here.
    // Xander this deck still joins them, on the GM's say.
    return { floor: cave.floor, doors: cave.doors, rooms: cave.rooms, seed: s, style: st.id, cols: w, rows: h, loops: 0 };
  }
  const rng = makeRng(s);

  // One square of margin all round, so the outermost rooms have a wall
  // rather than running off the edge of the grid.
  const leaves = partition({ x0: 1, y0: 1, x1: w - 2, y1: h - 2 }, rng, st, depthFor(st, w, h), []);
  const rooms = leaves.map((r) => roomIn(r, rng, st));

  const floor = {};
  for (const r of rooms) {
    for (let x = r.x0; x <= r.x1; x++) {
      for (let y = r.y0; y <= r.y1; y++) {
        if (x >= 0 && y >= 0 && x < w && y < h) floor[cellKey(x, y)] = true;
      }
    }
  }

  /* Connected in a chain through the leaf order. BSP emits leaves in
     depth-first order, so neighbours in that list are neighbours on the
     deck, and a chain over them is a spanning tree — every room reachable,
     no room sealed. Checked, because "generated a room nobody can enter" is
     the failure that ruins a session rather than looking wrong. */
  for (let i = 1; i < rooms.length; i++) {
    carveWalk(floor, centreOf(rooms[i - 1]), centreOf(rooms[i]), rng, st.straightness);
  }

  const doors = placeDoors(floor, rooms, rng, st);

  /* LOOPS, on a stream of their own (see addLoops): everything above is drawn
     exactly as it always was, so a seed with no loops is the deck it always
     made, and the same seed with loops is that deck with corridors added. */
  const want = loopTarget(st.id, loops, rooms.length);
  const links = want
    ? addLoops({ floor, doors, rooms, want, rng: makeRng(`${s}:loops`), style: st, cols: w, rows: h })
    : [];
  return { floor, doors, rooms, seed: s, style: st.id, cols: w, rows: h, loops: links.length };
}

/* ---------------------------- loops on purpose ----------------------------

   THE CHAIN ABOVE IS A TREE. Every room is reachable and none twice: one way
   between any two rooms, so on most seeds the deck is a corridor of
   compartments with a party pushed down it, and every bulkhead is the only
   way past. Justin Alexander's "Xandering the Dungeon" calls the fix the
   basic building block of a deck worth exploring: join two branches, and the
   party can go round instead of through.

   So after the chain, rooms that are close on the deck but far apart by the
   way round are joined by a corridor of their own. "Far" is four or more
   places apart (room, corridor, room, corridor, room), never two rooms
   already side by side: a second corridor between neighbours is two doors
   into the same place, which Melan's diagrams call a false loop and the
   players feel as no choice at all. And the last dead end is kept, because a
   dead end is where the vault and the last stand belong.

   THE CORRIDOR leaves and enters its rooms straight on and touches nothing
   else on the way (routeLink), so it opens at exactly two squares, each a
   door, and the fog still lifts one room at a time. */

export const LOOP_LEVELS = [
  { id: 'none', name: 'None', note: 'One way between any two rooms: the deck as a chain.' },
  { id: 'some', name: 'Some', note: 'A few ways round, so a fight can be flanked and a room avoided.' },
  { id: 'many', name: 'Many', note: 'Ways round everywhere: a deck to get lost in, and hunted through.' }
];
// Loops for a deck of about nine rooms; a bigger deck gets more, up to three times.
const LOOPS_FOR = { decks: 2, warren: 3, hulk: 1, caverns: 0 };

export function loopTarget(style, level, rooms = 9) {
  if (typeof level === 'number') return Math.max(0, Math.floor(level));
  if (level !== 'some' && level !== 'many') return 0;
  const base = LOOPS_FOR[styleById(style).id] ?? 2;
  const scale = Math.min(3, Math.max(1, rooms / 9));
  return Math.round(base * scale * (level === 'many' ? 2 : 1));
}

const N4 = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const keyXY = (k) => { const i = k.indexOf(','); return [Number(k.slice(0, i)), Number(k.slice(i + 1))]; };

/* A corridor from one place to another: the squares to make floor, the first
   and last of them the mouths, where the doors go. Null if there is none to
   be had within reach.

   Each mouth is a square beside exactly one square of its own place and no
   other floor, and the corridor runs straight out of it; every square
   between touches no floor at all. So it opens onto its two places at one
   square each and runs along nobody's wall. Found by Dijkstra over square
   and heading, paying for each turn, so it keeps straight rather than
   staircasing. `wall(x, y, dx, dy)` says a thin wall stands on that edge. */
export function routeLink(floor, from, to, { cols, rows, margin = 1, turnCost = 3, maxCost = null, wall = null } = {}) {
  const isFloor = (x, y) => Boolean(floor[x + ',' + y]);
  const inside = (x, y) => x >= margin && y >= margin && x < cols - margin && y < rows - margin;
  let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
  for (const k of [...from, ...to]) {
    const [x, y] = keyXY(k);
    bx0 = Math.min(bx0, x); by0 = Math.min(by0, y); bx1 = Math.max(bx1, x); by1 = Math.max(by1, y);
  }
  const PAD = 6;
  const near = (x, y) => x >= bx0 - PAD && x <= bx1 + PAD && y >= by0 - PAD && y <= by1 + PAD;
  const floorNbrs = (x, y) => {
    let n = 0;
    for (const [dx, dy] of N4) if (isFloor(x + dx, y + dy)) n++;
    return n;
  };
  const free = (x, y) => inside(x, y) && near(x, y) && !isFloor(x, y) && floorNbrs(x, y) === 0;
  // The mouths of a place: [x, y, d], d the heading out of the place.
  const mouths = (set) => {
    const out = [];
    for (const k of set) {
      const [x, y] = keyXY(k);
      N4.forEach(([dx, dy], d) => {
        const mx = x + dx, my = y + dy;
        if (!inside(mx, my) || isFloor(mx, my) || floorNbrs(mx, my) !== 1) return;
        if (wall && wall(x, y, dx, dy)) return;
        out.push([mx, my, d]);
      });
    }
    return out;
  };
  const starts = mouths(from);
  const ends = new Map();
  for (const [x, y, d] of mouths(to)) ends.set(`${x},${y},${(d + 2) % 4}`, true);
  if (!starts.length || !ends.size) return null;
  const gap = Math.max(0, Math.min(...[...to].map((k) => { const [x, y] = keyXY(k); return Math.abs(x - (bx0 + bx1) / 2) + Math.abs(y - (by0 + by1) / 2); })));
  const limit = maxCost == null ? (bx1 - bx0) + (by1 - by0) + gap + 12 + 2 * turnCost : maxCost;

  // A small binary heap of [cost, x, y, heading].
  const heap = [];
  const push = (e) => { heap.push(e); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= e[0]) break; heap[i] = heap[p]; i = p; } heap[i] = e; };
  const pop = () => {
    const top = heap[0], last = heap.pop();
    if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= last[0]) break; heap[i] = heap[c]; i = c; } heap[i] = last; }
    return top;
  };
  const best = new Map();
  const came = new Map();
  for (const [x, y, d] of starts) {
    const sk = `${x},${y},${d}`;
    best.set(sk, 0);
    came.set(sk, null);
    push([0, x, y, d]);
  }
  while (heap.length) {
    const [c, x, y, h] = pop();
    const sk = `${x},${y},${h}`;
    if (c > (best.get(sk) ?? Infinity) || c > limit) continue;
    for (let nh = 0; nh < 4; nh++) {
      if (nh === (h + 2) % 4) continue;
      const nx = x + N4[nh][0], ny = y + N4[nh][1];
      const nc = c + 1 + (nh === h ? 0 : turnCost);
      const nk = `${nx},${ny},${nh}`;
      // Arriving straight on at a mouth of the far place: done.
      if (ends.has(nk) && (best.get(sk) === 0 ? nh === h : true)) {
        const path = [{ x: nx, y: ny }];
        let at = sk;
        while (at) { const [px, py] = at.split(',').map(Number); path.push({ x: px, y: py }); at = came.get(at); }
        return path.reverse();
      }
      if (!free(nx, ny) || nc >= (best.get(nk) ?? Infinity)) continue;
      best.set(nk, nc);
      came.set(nk, sk);
      push([nc, nx, ny, nh]);
    }
  }
  return null;
}

// Void squares between two boxes, across and down.
const gapBetween = (a, b) =>
  Math.max(0, Math.max(a.x0 - b.x1, b.x0 - a.x1) - 1) + Math.max(0, Math.max(a.y0 - b.y1, b.y0 - a.y1) - 1);

/* Rooms passed on the way from one place to another, fewest first: 0-1 BFS,
   a room in between costing one and a corridor nothing. Joining two places
   with a room between them is a real loop: one way through the room, one
   round it. With only corridor between them it is two doors into the same
   place, which is no choice at all. */
function roomsBetween(adj, isRoom, from) {
  const d = new Array(adj.length).fill(Infinity);
  d[from] = 0;
  const dq = [from];
  while (dq.length) {
    const u = dq.shift();
    for (const v of adj[u]) {
      const w = d[u] + (v !== from && isRoom[v] ? 1 : 0);
      if (w < d[v]) { d[v] = w; if (w === d[u]) dq.unshift(v); else dq.push(v); }
    }
  }
  return d;
}

/* THE JOINER, for a new deck and an old one alike. Picks pairs of places near
   on the deck with a room between them by the way round, routes a corridor
   between them (routeLink) and puts a door at each mouth. Mutates `floor`,
   `doors` and `ground`; returns what it added. */
function joinPlaces({ floor, doors, ground = null, walls = null, cols, rows, margin, want, // margin: a number, or several to try in turn
  rng, doorFor, keepDeadEnd = true, secret = false, maxGap = 14 }) {
  const map = { floor, doors, cols, rows, ...(walls ? { walls } : {}) };
  const g = deckGraph(map);
  const n = g.places.length;
  const adj = g.places.map(() => new Set());
  for (const w of g.ways) { adj[w.a].add(w.b); adj[w.b].add(w.a); }
  const isRoom = g.places.map(roomLike);
  const box = g.places.map((p) => {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const k of p.cells) { const [x, y] = keyXY(k); x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    return { x0, y0, x1, y1 };
  });
  const sets = g.places.map((p) => new Set(p.cells));
  const pairs = [];
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (!isRoom[i] && !isRoom[j]) continue;                // at least one end is a room
      const gap = gapBetween(box[i], box[j]);
      if (gap < 1 || gap > maxGap) continue;
      pairs.push({ i, j, gap, roll: rng() });
    }
  }
  const roomCount = isRoom.filter(Boolean).length;
  const deadEnds = () => isRoom.reduce((c, r, i) => c + (r && adj[i].size === 1 ? 1 : 0), 0);
  const wall = walls ? (x, y, dx, dy) => wallBetween(map, x, y, dx, dy) : null;
  const added = [];
  let tries = 0;
  while (added.length < want && tries++ < want * 8 + 8) {
    let pick = null;
    const between = new Map();
    for (const p of pairs) {
      if (p.used) continue;
      if (!between.has(p.i)) between.set(p.i, roomsBetween(adj, isRoom, p.i));
      // the rooms strictly between: not the far end itself
      const rb = between.get(p.i)[p.j] - (isRoom[p.j] ? 1 : 0);
      if (rb < 1) continue;
      const ends = (isRoom[p.i] && adj[p.i].size === 1 ? 1 : 0) + (isRoom[p.j] && adj[p.j].size === 1 ? 1 : 0);
      // keep the last dead end, on a deck big enough to spare the rest
      if (keepDeadEnd && ends && roomCount >= 5 && deadEnds() - ends < 1) continue;
      const score = (rb === Infinity ? 3 : Math.min(rb, 4)) / (p.gap + 3)
        + ends * 0.35 + (isRoom[p.i] && isRoom[p.j] ? 0.3 : 0) + p.roll * 0.25;
      if (!pick || score > pick.score) pick = { score, p };
    }
    if (!pick) break;
    const { i, j } = pick.p;
    pick.p.used = true;
    // A margin of several tries: a square off the edge of the grid where one
    // fits, the edge itself only when nothing else does.
    let path = null;
    for (const mg of [].concat(margin)) {
      path = routeLink(floor, sets[i], sets[j], { cols, rows, margin: mg, wall });
      if (path) break;
    }
    if (!path) continue;
    // The ground of the place the corridor leaves from.
    let gid = null;
    if (ground) {
      const f = path[0];
      for (const [dx, dy] of N4) { const k = cellKey(f.x + dx, f.y + dy); if (floor[k]) { gid = ground[k] || null; break; } }
    }
    for (const c of path) { const k = cellKey(c.x, c.y); floor[k] = true; if (gid) ground[k] = gid; }
    const hide = secret && !added.some((a) => a.secret);
    const mouths = [path[0], path[path.length - 1]];
    mouths.forEach((c, e) => {
      // A hidden way is hidden at its far end: found from the place it leads into.
      doors[cellKey(c.x, c.y)] = hide && e === 1 ? { kind: 'secret', state: 'closed', found: false } : doorFor(rng);
    });
    const c = adj.length;
    adj.push(new Set([i, j]));
    isRoom.push(false);
    adj[i].add(c);
    adj[j].add(c);
    added.push({ from: i, to: j, squares: path.length, secret: hide, at: mouths.map((q) => cellKey(q.x, q.y)) });
  }
  return added;
}

function addLoops({ floor, doors, want, rng, style, cols, rows }) {
  return joinPlaces({
    floor, doors, cols, rows, margin: 1, want, rng, maxGap: style.minLeaf + 4,
    doorFor: (r) => { const kind = pick_(r, style.doorKinds); return { kind, state: kind === 'passage' ? 'open' : 'closed' }; }
  });
}
const pick_ = (rng, list) => list[Math.floor(rng() * list.length)];

/* ----------------------------- xander this deck ----------------------------

   The same joins for a deck that is already on the map, however it was made:
   generated, drawn from a sketch, painted by hand. After Alexander's
   reworking of the Keep on the Shadowfell, a few small changes rather than a
   new deck: join places that are near on the deck and far apart by the way
   round, dead ends first (two dead ends joined are a loop where there were
   two cul-de-sacs), and if asked, put one of the new ways behind a secret
   door, so the loop is there for the party that looks.

   Everything on the deck stays where it is. New corridor squares take the
   ground of the place their first door opens from, and the doors are the
   deck's own commonest kind. Returns the layers to merge, and what was
   added; nothing added when nothing could be joined. */
export function xanderDeck(map, { seed, links = 2, secret = false } = {}) {
  const src = readMap(map);
  const s = seed == null || seed === '' ? newSeed() : seed;
  const floor = { ...src.floor };
  const doors = { ...src.doors };
  const ground = { ...src.ground };
  const before = deckStructure(src);
  // The deck's own door, for the new ones: its commonest ordinary kind.
  const counts = {};
  for (const d of Object.values(src.doors)) if (['bulkhead', 'hatch', 'passage'].includes(d.kind)) counts[d.kind] = (counts[d.kind] || 0) + 1;
  const kind = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0] || 'bulkhead';
  const added = joinPlaces({
    floor, doors, ground, walls: src.walls, cols: src.cols, rows: src.rows, margin: [1, 0],
    want: Math.max(1, Math.min(6, links)), rng: makeRng(`${s}:xander`), secret, keepDeadEnd: false,
    doorFor: () => ({ kind, state: kind === 'passage' ? 'open' : 'closed' })
  });
  const after = deckStructure({ ...src, floor, doors, ground });
  return { floor, doors, ground, seed: s, added, before, after };
}

/* ----------------------------- building around ----------------------------

   GROWING A DECK IS NOT REPEATING IT. Expand used to tile the current grid
   across the new one, flipped at the seams, and on a deck that did not fill
   its grid that meant two copies of the same rooms with a void between them:
   a deck with a mirror image of itself bolted on. It could not know what was
   already built, so everything it added ignored it.

   This starts from what IS built. The painted deck stays exactly where it is,
   untouched, and the generator fills the rest of the grid — the new space
   and any empty ground inside the old — with rooms cut by the same binary
   partition the plain generator uses, each kept clear of the old walls. Every
   new room is then joined, nearest first, to the nearest thing already
   connected, beginning with the old deck's own outline, so the new deck grows
   off the old one the way a ship is added to rather than starting beside it.

   WHAT IS PAINTED IS CARRIED ON. A new room takes the ground of whatever it
   was joined to, so a deck laid on an ice shelf grows more ice shelf and a
   fen grows more fen, and a door goes wherever a new corridor meets an old
   room, which is what the fog of war needs to treat it as a room of its own.

   Pure and seeded, like generateDeck, and it returns a whole map because it
   has to: it changes the grid, the deck, the doors and the ground together. */

// How many squares of void a new room keeps from the old deck. Two, so the
// walls between them are walls rather than one fat wall.
const BUILD_GAP = 2;

export function growDeck(map, { cols, rows, style, seed } = {}) {
  const src = readMap(map);
  // Growing only. A grid that would shrink is the caller's old crop, and
  // building around something that is being cut off makes no sense.
  const w = Math.max(src.cols, clampGrid(cols, src.cols));
  const h = Math.max(src.rows, clampGrid(rows, src.rows));
  const st = styleById(style);
  const s = seed == null || seed === '' ? newSeed() : seed;
  const rng = makeRng(s);

  const old = src.floor;
  const oldCount = Object.keys(old).length;
  if (!oldCount) {
    // Nothing to build around, so this is just a deck.
    const g = generateDeck({ cols: w, rows: h, style: st.id, seed: s });
    return {
      map: {
        ...src, cols: w, rows: h,
        floor: keepClean(src.floor, g.floor),
        doors: keepClean(src.doors, { ...src.doors, ...g.doors })
      },
      seed: s, style: st.id, rooms: g.rooms.length, joined: 0, added: Object.keys(g.floor).length
    };
  }

  const isOld = (x, y) => Boolean(old[x + ',' + y]);
  // Anything of the old deck within `r` squares (Chebyshev) of this square.
  const nearOld = (x, y, r) => {
    for (let dx = -r; dx <= r; dx++) {
      for (let dy = -r; dy <= r; dy++) if (isOld(x + dx, y + dy)) return true;
    }
    return false;
  };
  const rectNearOld = (r, gap) => {
    for (let x = r.x0 - gap; x <= r.x1 + gap; x++) {
      for (let y = r.y0 - gap; y <= r.y1 + gap; y++) if (isOld(x, y)) return true;
    }
    return false;
  };

  // The rooms: the plain BSP over the whole new grid, minus any that would
  // sit on or against the old deck. A room that is too close is shrunk a few
  // times before it is given up on, so the new deck reaches right up to the
  // old one rather than leaving a ring of nothing round it.
  const leaves = partition({ x0: 1, y0: 1, x1: w - 2, y1: h - 2 }, rng, st, depthFor(st, w, h), []);
  const rooms = [];
  for (const leaf of leaves) {
    let r = roomIn(leaf, rng, st);
    for (let shrink = 0; shrink <= 3 && rectNearOld(r, BUILD_GAP); shrink++) {
      r = { x0: r.x0 + 1, y0: r.y0 + 1, x1: r.x1 - 1, y1: r.y1 - 1 };
      if (r.x1 - r.x0 < 1 || r.y1 - r.y0 < 1) { r = null; break; }
    }
    if (r && !rectNearOld(r, BUILD_GAP)) rooms.push(r);
  }

  // The old deck's outline: the squares of floor with void beside them. These
  // are what a new corridor can attach to. Thinned on a very big deck, since
  // the nearest of four thousand is as good as the nearest of forty thousand.
  let outline = [];
  for (const k of Object.keys(old)) {
    const p = parseKey(k);
    if (!p) continue;
    if (!isOld(p.x + 1, p.y) || !isOld(p.x - 1, p.y) || !isOld(p.x, p.y + 1) || !isOld(p.x, p.y - 1)) {
      outline.push({ x: p.x, y: p.y });
    }
  }
  if (outline.length > 4000) {
    const stride = Math.ceil(outline.length / 4000);
    outline = outline.filter((_, i) => i % stride === 0);
  }

  const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
  const floor = { ...old };
  const ground = { ...src.ground };
  const junctions = [];      // where a corridor meets the old deck
  const roomGround = new Array(rooms.length);
  const centres = rooms.map(centreOf);

  // Nearest-first joining. Each unjoined room remembers the closest thing it
  // could be joined to; when a room is joined it offers itself (its middle and
  // the middle of each side) to the rest. Cheap enough for a thousand rooms.
  const best = centres.map((c) => {
    let b = null;
    for (const t of outline) {
      const d = dist(c, t);
      if (!b || d < b.d) b = { d, t, old: true };
    }
    return b;
  });
  const joinedFlag = new Array(rooms.length).fill(false);
  let joined = 0;
  const steer = (x, y) => nearOld(x, y, 1);

  for (let n = 0; n < rooms.length; n++) {
    let pick = -1;
    for (let i = 0; i < rooms.length; i++) {
      if (joinedFlag[i] || !best[i]) continue;
      if (pick < 0 || best[i].d < best[pick].d) pick = i;
    }
    if (pick < 0) break;
    const b = best[pick];
    const from = centres[pick];
    // A corridor that has to leave a room goes from its middle; the walk is
    // steered off the old walls everywhere except right at its target.
    const near = (x, y) => (Math.abs(x - b.t.x) + Math.abs(y - b.t.y) > 2) && steer(x, y);
    const path = carveWalk(floor, from, b.t, rng, st.straightness, near);

    // The room fills in, and takes the ground of what it was joined to.
    const r = rooms[pick];
    const gid = b.old ? src.ground[b.t.x + ',' + b.t.y] : roomGround[b.room];
    roomGround[pick] = gid;
    for (let x = r.x0; x <= r.x1; x++) {
      for (let y = r.y0; y <= r.y1; y++) {
        if (x < 0 || y < 0 || x >= w || y >= h) continue;
        floor[x + ',' + y] = true;
        if (gid) ground[x + ',' + y] = gid;
      }
    }
    if (gid) for (const c of path) if (!isOld(c.x, c.y)) ground[c.x + ',' + c.y] = gid;
    if (b.old) {
      // The last square before the corridor walks onto old floor is the
      // doorway into it.
      const i = path.findIndex((c) => isOld(c.x, c.y));
      if (i > 0) junctions.push(path[i - 1]);
    }

    joinedFlag[pick] = true;
    joined++;
    // Offer this room, as it now stands, to every room still waiting.
    const offers = [centres[pick],
      { x: r.x0, y: centres[pick].y }, { x: r.x1, y: centres[pick].y },
      { x: centres[pick].x, y: r.y0 }, { x: centres[pick].x, y: r.y1 }];
    for (let i = 0; i < rooms.length; i++) {
      if (joinedFlag[i]) continue;
      for (const t of offers) {
        const d = dist(centres[i], t);
        if (!best[i] || d < best[i].d) best[i] = { d, t, old: false, room: pick };
      }
    }
  }

  const doors = { ...src.doors, ...placeDoors(floor, rooms.filter((_, i) => joinedFlag[i]), rng, st) };
  for (const j of junctions) {
    const k = j.x + ',' + j.y;
    if (doors[k]) continue;
    // One door per doorway: not if one is already beside it.
    const beside = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => doors[(j.x + dx) + ',' + (j.y + dy)]);
    if (!beside) doors[k] = { kind: pick(rng, st.doorKinds), state: 'closed' };
  }

  return {
    map: {
      ...src, cols: w, rows: h,
      floor: keepClean(src.floor, floor),
      doors: keepClean(src.doors, doors),
      ground: keepClean(src.ground, ground)
    },
    seed: s, style: st.id,
    rooms: joined, joined,
    added: Object.keys(floor).length - oldCount
  };
}
