/* A COMPARTMENT'S STATE, ON ITS DECK.

   The ship plan (shipplan.js) says a component is damaged, offline or
   destroyed, and whether it is burning. A deck mapped for that compartment
   (compartmentdeck.js) should show it when it opens: the fire already
   burning, smoke over it, wreckage where the hit landed, the lights down in a
   compartment with no power. This lays that on a deck, and takes it up again.

   WHAT EACH STATE LAYS
     burning     a blaze of Fire squares grown from a seed square (two on a
                 big deck), with thin smoke round it
     damaged     wreckage scattered over the floor in small heaps
     offline     the lights down (Fog, Mist or Shadow) where they were clear
     destroyed   twice the wreckage, live current from ruptured conduits
                 (beside the machinery where there is some), the lights down

   TAKEN UP AGAIN. Every square it lays something on is written down on the
   map (map.shipState, read by battlemap.js readShipState) with what it laid.
   When the plan changes — the fire put out, the component repaired — what was
   laid is taken up, but only where the square still holds exactly that: a
   fire the GM has since spread, wreckage they placed by hand, smoke a grenade
   left, are none of the plan's business and stay.

   ONLY WHEN THE PLAN CHANGES. A deck whose record matches the plan is left
   alone, so a fire the party put out in play is not lit again the next time
   the deck is opened from the plan. Seeded by the compartment and the state,
   so the same state lays the same way on the same deck. */

import { readMap, cellKey, parseKey, readCover, SHIP_STATE_STATUSES } from './battlemap.js';
import { makeRng } from './mapgen.js';
import { propSquares } from './props.js';

// How much of the free floor each state covers, and how much of the deck burns.
export const STATE_LOOKS = {
  working: { debris: 0, arcs: 0, dim: false },
  damaged: { debris: 0.07, arcs: 0, dim: false },
  offline: { debris: 0, arcs: 0, dim: true },
  destroyed: { debris: 0.14, arcs: 0.012, dim: true }
};
export const FIRE_SHARE = 0.05;
export const FIRE_MIN = 3;
export const FIRE_MAX = 28;

// The state the plan gives a room: { status, burning }.
export function shipStateOf(room) {
  const r = room || {};
  return {
    status: SHIP_STATE_STATUSES.includes(r.status) ? r.status : null,
    burning: r.burning === true
  };
}

// Nothing to lay: a working component, or one the plan has no status for, not on fire.
const quiet = (s) => !s.burning && (!s.status || s.status === 'working');

const N4 = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const N8 = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];

/* The map with what an earlier state laid taken up, where it still stands as
   laid. Returns { map, taken } — `taken` counts the squares cleared. */
function takeUp(m, rec) {
  const cover = { ...m.cover }, hazards = { ...m.hazards }, obscuring = { ...m.obscuring };
  let taken = 0;
  for (const [k, p] of Object.entries(rec.placed || {})) {
    let hit = false;
    if (p.cover) { const c = readCover(cover[k]); if (c && c.id === p.cover) { delete cover[k]; hit = true; } }
    if (p.hazard && hazards[k] === p.hazard) { delete hazards[k]; hit = true; }
    if (p.obscuring && obscuring[k] === p.obscuring) { delete obscuring[k]; hit = true; }
    if (hit) taken++;
  }
  const lighting = rec.lighting && m.lighting === rec.lighting.set ? rec.lighting.was : m.lighting;
  return { map: { ...m, cover, hazards, obscuring, lighting }, taken };
}

/* The squares things may be laid on: deck, not a door or beside one (a
   doorway choked with wreckage reads as a wall), nothing standing there
   already, no marker, not the start, not under a prop. In key order, so the
   seeded picks are the same on every machine. */
function freeSquares(m) {
  const under = new Set();
  for (const p of m.props || []) for (const k of propSquares(p)) under.add(k);
  const startKey = m.start ? cellKey(m.start.x, m.start.y) : null;
  const out = [];
  for (const k of Object.keys(m.floor).sort()) {
    if (m.doors[k] || m.cover[k] || m.hazards[k] || m.markers[k] || under.has(k) || k === startKey) continue;
    const at = parseKey(k);
    if (N4.some(([dx, dy]) => m.doors[cellKey(at.x + dx, at.y + dy)])) continue;
    out.push(k);
  }
  return out;
}

/* Lays a state on a deck, taking up what an earlier one laid.
   `room` is a room off the ship plan ({ status, burning }); `seed` names the
   compartment, so two compartments burn differently.
   Returns { map, changed, laid: { fire, smoke, debris, arcs, dim }, taken }. */
export function applyShipState(map, room, { seed = '' } = {}) {
  const m0 = readMap(map);
  const want = shipStateOf(room);
  const had = m0.shipState;
  const none = { fire: 0, smoke: 0, debris: 0, arcs: 0, dim: false };
  if (had ? (had.status === want.status && had.burning === want.burning) : quiet(want)) {
    return { map: m0, changed: false, laid: none, taken: 0 };
  }

  const { map: m, taken } = had ? takeUp(m0, had) : { map: m0, taken: 0 };
  const look = STATE_LOOKS[want.status] || STATE_LOOKS.working;
  const rng = makeRng(`${seed}|state|${want.status || '-'}|${want.burning ? 'fire' : '-'}`);
  const cover = { ...m.cover }, hazards = { ...m.hazards }, obscuring = { ...m.obscuring };
  const placed = {};
  const put = (k, what) => { placed[k] = { ...(placed[k] || {}), ...what }; };
  const free = new Set(freeSquares(m));
  const take = (k) => free.delete(k);
  const pick = () => {
    if (!free.size) return null;
    const list = [...free];
    return list[Math.floor(rng() * list.length)];
  };
  const floorN = Object.keys(m.floor).length;
  const laid = { ...none };

  // THE FIRE: grown square by square from a seed, so it is one blaze and not
  // a rash of single flames; a second blaze on a deck big enough for two.
  if (want.burning) {
    const total = Math.max(FIRE_MIN, Math.min(FIRE_MAX, Math.round(floorN * FIRE_SHARE)));
    const blazes = floorN > 500 ? 2 : 1;
    const fire = [];
    for (let b = 0; b < blazes; b++) {
      const start = pick();
      if (!start) break;
      const goal = Math.round(total / blazes);
      const front = [start];
      take(start); fire.push(start);
      let got = 1;
      while (front.length && got < goal) {
        const i = Math.floor(rng() * front.length);
        const at = parseKey(front[i]);
        const next = N4.map(([dx, dy]) => cellKey(at.x + dx, at.y + dy)).filter((k) => free.has(k));
        if (!next.length) { front.splice(i, 1); continue; }
        const k = next[Math.floor(rng() * next.length)];
        take(k); fire.push(k); front.push(k); got++;
      }
    }
    for (const k of fire) { hazards[k] = 'fire'; put(k, { hazard: 'fire' }); }
    /* Smoke on the deck round the blaze, never over a wall, and not over the
       flames themselves: drawn over them it buries the one thing the table
       has to see from across the room. */
    const burning = new Set(fire);
    for (const k of fire) {
      const at = parseKey(k);
      for (const [dx, dy] of N8) {
        const n = cellKey(at.x + dx, at.y + dy);
        if (!m.floor[n] || burning.has(n) || obscuring[n] || m.doors[n]) continue;
        obscuring[n] = 'smoke_thin'; put(n, { obscuring: 'smoke_thin' }); laid.smoke++;
      }
    }
    laid.fire = fire.length;
  }

  // THE WRECKAGE: in small heaps, a square and often one beside it.
  if (look.debris > 0) {
    const goal = Math.round(free.size * look.debris);
    let got = 0;
    while (got < goal && free.size) {
      const k = pick();
      take(k); cover[k] = 'debris'; put(k, { cover: 'debris' }); got++;
      const at = parseKey(k);
      for (const [dx, dy] of N4) {
        if (got >= goal || rng() > 0.35) continue;
        const n = cellKey(at.x + dx, at.y + dy);
        if (!free.has(n)) continue;
        take(n); cover[n] = 'debris'; put(n, { cover: 'debris' }); got++;
      }
    }
    laid.debris = got;
  }

  // LIVE CURRENT from what broke: beside the machinery where there is any.
  if (look.arcs > 0) {
    const goal = Math.max(1, Math.min(8, Math.round(floorN * look.arcs)));
    const machine = new Set(Object.entries(cover)
      .filter(([, raw]) => { const c = readCover(raw); return c && ['machinery', 'conduit', 'tank'].includes(c.id); })
      .map(([k]) => k));
    const nearMachine = [...free].filter((k) => {
      const at = parseKey(k);
      return N4.some(([dx, dy]) => machine.has(cellKey(at.x + dx, at.y + dy)));
    });
    let got = 0;
    while (got < goal && free.size) {
      const pool = nearMachine.filter((k) => free.has(k));
      const k = pool.length ? pool[Math.floor(rng() * pool.length)] : pick();
      take(k); hazards[k] = 'electrical'; put(k, { hazard: 'electrical' }); got++;
    }
    laid.arcs = got;
  }

  // THE LIGHTS: down where they were clear. A deck already in smoke or the
  // dark is darker than this, and is left so.
  let lighting = m.lighting;
  let lit = null;
  if (look.dim && m.lighting === 'clear') { lighting = 'dim'; lit = { was: 'clear', set: 'dim' }; laid.dim = true; }

  const shipState = { status: want.status, burning: want.burning, placed, lighting: lit };
  return { map: readMap({ ...m, cover, hazards, obscuring, lighting, shipState }), changed: true, laid, taken };
}

/* "Fire in 9 squares with smoke round it, wreckage in 14 and the lights down", for the
   log. Empty when nothing was laid. */
export function describeLaid(laid, taken = 0) {
  const bits = [];
  if (laid.fire) bits.push(`fire in ${laid.fire} square${laid.fire === 1 ? '' : 's'}${laid.smoke ? ' with smoke round it' : ''}`);
  if (laid.debris) bits.push(`wreckage in ${laid.debris}`);
  if (laid.arcs) bits.push(`live current in ${laid.arcs}`);
  if (laid.dim) bits.push('the lights down');
  const said = bits.length ? bits.join(', ').replace(/, ([^,]*)$/, ' and $1') : '';
  const cleared = taken ? `${taken} square${taken === 1 ? '' : 's'} cleared of what the plan laid before` : '';
  const out = [said, cleared].filter(Boolean).join('; ');
  return out ? out.charAt(0).toUpperCase() + out.slice(1) : '';
}
