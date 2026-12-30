/* LINKED DECKS FROM THE SHIP PLAN: step 7 of the Xandering build order.

   The ship plan (shipplan.js) cuts a voidship side-on into compartments, and
   compartmentdeck.js makes a battle-map deck of any one of them. This joins
   them into a ship a party can move through, as the Alexandrian's level
   connections join a dungeon's levels:

     neighbours    compartments that touch on the plan are joined where they
                   touch: stairs (or a lift, up the tower and the spire)
                   between one above the other, a bulkhead passage fore or
                   aft between two side by side
     no chokepoint a link the ship falls apart without gets a second one, a
                   maintenance shaft, so no single stair is the only way
     skipping      an express lift from the bridge to the holds, past
                   everything between
     one way       a drop chute from the gun decks to what lies under the
                   keel: down, never back up
     mid-ship      the main spine, the corridor everything opens off, takes
                   the ship's ways in, so a boarding party that lands
                   mid-ship has to choose: fore to the bridge or aft to the
                   drive

   On each deck a link is a marker naming the deck it leads to (stairs, or a
   drop chute's top and foot), with a `pair` shared by its two ends, so the
   party comes out at the end of the link they took. Laid where the two
   compartments meet on the plan, in the deck's own proportions: stairs up
   to the deck above are along its top edge, a passage fore at its fore end.

   Pure: see shiplinks.check.mjs. */

import { readMap, readSavedMap, cellKey, parseKey } from './battlemap.js';
import { compartmentDeck, deckNameFor, syncCompartment } from './compartmentdeck.js';
import { placeEntries, entriesOn } from './deckentries.js';
import { propSquares } from './props.js';

export const MIN_TOUCH = 12;     // plan units two compartments must share to be joined
const EDGE = 1.5;                // how near two edges are to be the same edge
export const LINK_PREFIX = 'sl';  // the `pair` of every marker this module lays

const isTower = (r) => r && (r.zone === 'tower' || r.zone === 'spire');
const overlap = (a0, a1, b0, b1) => Math.min(a1, b1) - Math.max(a0, b0);

/* The links between a plan's compartments: { rooms, links, midship }.
   A link is { id, a, b, axis, kind, at, oneWay?, skip? }: `a` is the one
   above (axis 'v') or aft (axis 'h'), `b` below or fore; kind is 'stairs',
   'lift', 'passage', 'shaft' (a second way), 'express' or 'chute' (one way,
   a to b); `at` is the point on the plan where it is, { x, y }. */
export function shipLinks(plan, { minTouch = MIN_TOUCH } = {}) {
  const rooms = ((plan && plan.rooms) || []).filter((r) => r && r.key && r.w > 0 && r.h > 0);
  const links = [];
  const add = (l) => links.push({ id: `${LINK_PREFIX}${links.length + 1}`, ...l });
  const byKey = new Map(rooms.map((r) => [r.key, r]));
  const touching = (a, b) => {
    // a above b
    if (Math.abs(a.y + a.h - b.y) <= EDGE) {
      const o = overlap(a.x, a.x + a.w, b.x, b.x + b.w);
      if (o >= minTouch) return { a: a.key, b: b.key, axis: 'v', span: o, at: { x: Math.max(a.x, b.x) + o / 2, y: b.y } };
    }
    // a aft of b (the prow is to the right)
    if (Math.abs(a.x + a.w - b.x) <= EDGE) {
      const o = overlap(a.y, a.y + a.h, b.y, b.y + b.h);
      if (o >= minTouch) return { a: a.key, b: b.key, axis: 'h', span: o, at: { x: b.x, y: Math.max(a.y, b.y) + o / 2 } };
    }
    return null;
  };
  for (let i = 0; i < rooms.length; i++) {
    for (let j = 0; j < rooms.length; j++) {
      if (i === j) continue;
      const t = touching(rooms[i], rooms[j]);
      if (!t) continue;
      const kind = t.axis === 'h' ? 'passage' : (isTower(rooms[i]) || isTower(rooms[j])) ? 'lift' : 'stairs';
      add({ ...t, kind });
    }
  }

  // Whatever touches nothing is joined to its nearest compartment anyway.
  const comp = () => {
    const adj = new Map(rooms.map((r) => [r.key, []]));
    for (const l of links) { adj.get(l.a).push(l.b); adj.get(l.b).push(l.a); }
    const of = new Map();
    let c = 0;
    for (const r of rooms) {
      if (of.has(r.key)) continue;
      const q = [r.key]; of.set(r.key, c);
      while (q.length) { const u = q.pop(); for (const v of adj.get(u)) if (!of.has(v)) { of.set(v, c); q.push(v); } }
      c++;
    }
    return { of, count: c };
  };
  for (let guard = 0; guard < rooms.length; guard++) {
    const { of, count } = comp();
    if (count <= 1) break;
    let best = null;
    for (const a of rooms) {
      for (const b of rooms) {
        if (of.get(a.key) !== 0 || of.get(b.key) === 0) continue;
        const gx = Math.max(0, b.x - (a.x + a.w), a.x - (b.x + b.w));
        const gy = Math.max(0, b.y - (a.y + a.h), a.y - (b.y + b.h));
        const d = gx + gy;
        if (!best || d < best.d) best = { a, b, d, gx, gy };
      }
    }
    if (!best) break;
    const { a, b } = best;
    if (best.gy >= best.gx) {
      const [up, down] = a.y < b.y ? [a, b] : [b, a];
      add({ a: up.key, b: down.key, axis: 'v', kind: 'stairs', at: { x: (Math.max(up.x, down.x) + Math.min(up.x + up.w, down.x + down.w)) / 2, y: down.y } });
    } else {
      const [aft, fore] = a.x < b.x ? [a, b] : [b, a];
      add({ a: aft.key, b: fore.key, axis: 'h', kind: 'passage', at: { x: fore.x, y: (Math.max(aft.y, fore.y) + Math.min(aft.y + aft.h, fore.y + fore.h)) / 2 } });
    }
  }

  /* NO SINGLE STAIR THE SHIP'S CHOKEPOINT: every link whose loss would cut
     the ship in two gets a maintenance shaft beside it, further along the
     same edge. (The compartment it serves can still be the only way on;
     the stair cannot.) */
  const bridges = bridgeLinks(rooms.map((r) => r.key), links);
  for (const l of links.slice()) {
    if (!bridges.has(l.id)) continue;
    const r = byKey.get(l.a), s = byKey.get(l.b);
    const at = l.axis === 'v'
      ? { x: l.at.x + Math.min(l.span || 20, Math.min(r.w, s.w)) * 0.3, y: l.at.y }
      : { x: l.at.x, y: l.at.y + Math.min(l.span || 20, Math.min(r.h, s.h)) * 0.3 };
    add({ a: l.a, b: l.b, axis: l.axis, kind: 'shaft', at, span: l.span });
  }

  // SKIPPING DECKS: the bridge's express lift down to the holds.
  const bridge = rooms.find((r) => r.category === 'bridge') || rooms.find((r) => r.zone === 'tower');
  const holds = rooms.filter((r) => r.zone === 'ventral').sort((x, y) => (/hold/i.test(y.label) - /hold/i.test(x.label)) || (y.w * y.h - x.w * x.h))[0];
  if (bridge && holds && !links.some((l) => (l.a === bridge.key && l.b === holds.key) || (l.b === bridge.key && l.a === holds.key))) {
    add({ a: bridge.key, b: holds.key, axis: 'v', kind: 'express', skip: true, at: null });
  }

  // ONE WAY: a drop chute from a gun deck to what lies under it.
  let chute = null;
  for (const l of links) {
    const up = byKey.get(l.a), down = byKey.get(l.b);
    if (l.axis !== 'v' || l.kind === 'shaft' || !up || !down || up.zone !== 'lower' || down.zone !== 'ventral') continue;
    if (!chute || (l.span || 0) > (chute.span || 0)) chute = l;
  }
  if (chute) {
    const up = byKey.get(chute.a);
    add({ a: chute.a, b: chute.b, axis: 'v', kind: 'chute', oneWay: true, span: chute.span,
      at: { x: chute.at.x - Math.min(chute.span || 20, up.w) * 0.3, y: chute.at.y } });
  }

  // MID-SHIP: the spine, else the biggest compartment.
  const spine = rooms.find((r) => r.kind === 'spine') || rooms.slice().sort((x, y) => y.w * y.h - x.w * x.h)[0];
  return { rooms, links, midship: spine ? spine.key : null };
}

// Links whose removal splits the graph (Tarjan's bridges), by id. Two links
// between the same pair are not bridges.
function bridgeLinks(keys, links) {
  const adj = new Map(keys.map((k) => [k, []]));
  for (const l of links) { adj.get(l.a).push([l.b, l.id]); adj.get(l.b).push([l.a, l.id]); }
  const disc = new Map(), low = new Map(), out = new Set();
  let t = 0;
  for (const root of keys) {
    if (disc.has(root)) continue;
    const stack = [[root, null, 0]];
    disc.set(root, t); low.set(root, t); t++;
    while (stack.length) {
      const top = stack[stack.length - 1];
      const [u, viaId] = top;
      const nbrs = adj.get(u);
      if (top[2] < nbrs.length) {
        const [v, id] = nbrs[top[2]++];
        if (id === viaId) continue;
        if (!disc.has(v)) { disc.set(v, t); low.set(v, t); t++; stack.push([v, id, 0]); }
        else low.set(u, Math.min(low.get(u), disc.get(v)));
      } else {
        stack.pop();
        if (stack.length) {
          const p = stack[stack.length - 1][0];
          low.set(p, Math.min(low.get(p), low.get(u)));
          if (low.get(u) > disc.get(p)) out.add(viaId);
        }
      }
    }
  }
  return out;
}

/* ----------------------------- on each deck ----------------------------- */

// What each end of a link says, and which way it goes.
function endOf(link, here, other, roomOf) {
  const near = roomOf(other).label;
  const isA = link.a === here;
  const v = link.axis === 'v';
  const dir = v ? (isA ? 'down' : 'up') : (isA ? 'fore' : 'aft');
  const way = v ? (isA ? 'down' : 'up') : (isA ? 'fore' : 'aft');
  const what = { stairs: 'Stairs', lift: 'Lift', passage: 'Passage', shaft: 'Maintenance shaft', express: 'Express lift', chute: 'Drop chute' }[link.kind];
  return { dir, label: `${what} ${way} to ${near}`.slice(0, 60) };
}

/* A square for a link's end: on the floor, off doors and the squares round
   them, off whatever is there, and a few squares from the deck's other
   links; the nearest such to the spot asked for. */
function squareFor(m, want, blocked, others) {
  let best = null, bd = Infinity;
  for (const k of Object.keys(m.floor)) {
    if (blocked.has(k)) continue;
    const { x, y } = parseKey(k);
    if (others.some((o) => Math.abs(o.x - x) + Math.abs(o.y - y) < 4)) continue;
    const d = (x + 0.5 - want.x) ** 2 + (y + 0.5 - want.y) ** 2;
    if (d < bd) { bd = d; best = k; }
  }
  return best;
}

/* The links laid on one compartment's deck: every marker this module laid
   before is taken up first, then each link's end is laid. `deckIdOf` names
   the deck of a compartment by its key; `roomOf` finds a compartment.
   Returns { map, laid: [{ at, link, to }] }. */
export function layShipLinks(map, here, links, { deckIdOf, roomOf }) {
  const m = readMap(map);
  const markers = Object.fromEntries(Object.entries(m.markers)
    .filter(([, v]) => !(typeof v.pair === 'string' && v.pair.startsWith(LINK_PREFIX) && (v.type === 'stairs' || v.type === 'drop'))));
  const blocked = new Set([...Object.keys(markers), ...Object.keys(m.contacts), ...Object.keys(m.cover),
    ...m.props.flatMap((p) => propSquares(p))]);
  if (m.start) blocked.add(cellKey(m.start.x, m.start.y));
  for (const k of Object.keys(m.doors)) {
    const { x, y } = parseKey(k);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) blocked.add(cellKey(x + dx, y + dy));
  }
  const room = roomOf(here);
  const placedAt = [];
  const laid = [];
  for (const link of links) {
    if (link.a !== here && link.b !== here) continue;
    const other = link.a === here ? link.b : link.a;
    const to = deckIdOf(other);
    if (!to) continue;
    // Where the two meet, in this deck's squares; the express lift stands mid-deck.
    const want = link.at && room
      ? { x: Math.max(0, Math.min(1, (link.at.x - room.x) / room.w)) * m.cols, y: Math.max(0, Math.min(1, (link.at.y - room.y) / room.h)) * m.rows }
      : { x: m.cols / 2, y: m.rows / 2 };
    const k = squareFor(m, want, blocked, placedAt);
    if (!k) continue;
    const end = endOf(link, here, other, roomOf);
    if (link.kind === 'chute') {
      markers[k] = link.a === here
        ? { type: 'drop', end: 'top', to, label: end.label, pair: link.id }
        : { type: 'drop', end: 'foot', from: to, label: `Drop chute from ${roomOf(other).label}`.slice(0, 60), pair: link.id };
    } else {
      markers[k] = { type: 'stairs', dir: end.dir, to, label: end.label, pair: link.id };
    }
    blocked.add(k);
    placedAt.push(parseKey(k));
    laid.push({ at: k, link: link.id, to });
  }
  return { map: readMap({ ...m, markers }), laid };
}

/* THE WHOLE SHIP, MAPPED AND LINKED. `have` maps a compartment's key to the
   deck the library already holds for it, { id, name, map }; a compartment
   without one gets a deck made (compartmentdeck.js). Every deck gets its
   links; the mid-ship deck gets the ship's ways in if it has none.
   Returns { decks: [{ key, id, name, map, made }], plan: shipLinks(...),
   links: n, midship: { key, id, label } }. */
export function linkShip(plan, { shipName = 'The ship', have = {} } = {}) {
  const sl = shipLinks(plan);
  const decks = sl.rooms.map((room) => {
    const old = have[room.key];
    // A deck the library has is brought into the state the plan gives it now.
    if (old && old.map) return { key: room.key, id: old.id, name: old.name, map: syncCompartment(old.map, room, { shipName }).map, made: false };
    const made = compartmentDeck(room, { shipName });
    const saved = readSavedMap({ name: made.name || deckNameFor(shipName, room), map: made.map });
    return { key: room.key, id: saved.id, name: saved.name, map: saved.map, made: true };
  });
  const idOf = new Map(decks.map((d) => [d.key, d.id]));
  const roomOf = (key) => sl.rooms.find((r) => r.key === key);
  const out = decks.map((d) => {
    let map = layShipLinks(d.map, d.key, sl.links, { deckIdOf: (k) => idOf.get(k), roomOf }).map;
    if (d.key === sl.midship && !entriesOn(map).length) {
      const w = placeEntries(map, { seed: `${shipName}|${d.key}|ways` });
      if (w.placed.length) map = readMap({ ...map, floor: w.floor, doors: w.doors, markers: w.markers, triggers: [...map.triggers, ...w.triggers].slice(0, 40), start: w.start || map.start });
    }
    return { ...d, map };
  });
  const mid = sl.midship ? roomOf(sl.midship) : null;
  return { decks: out, plan: sl, links: sl.links.length, midship: mid ? { key: mid.key, id: idOf.get(mid.key), label: mid.label } : null };
}

/* "20 compartments, 34 links: 3 maintenance shafts, an express lift and a
   drop chute". */
export function describeShipLinks(sl) {
  if (!sl || !sl.links.length) return 'Nothing on the plan touches anything else.';
  const n = (k) => sl.links.filter((l) => l.kind === k).length;
  const extra = [
    n('shaft') ? `${n('shaft')} maintenance shaft${n('shaft') === 1 ? '' : 's'}` : '',
    n('express') ? 'an express lift from the bridge' : '',
    n('chute') ? 'a one-way drop chute' : ''
  ].filter(Boolean);
  return `${sl.rooms.length} compartments, ${sl.links.length} links`
    + (extra.length ? `: ${extra.join(', ').replace(/, ([^,]*)$/, ' and $1')}` : '');
}
