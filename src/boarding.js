/* A BOARDING ACTION, FOUGHT ON THE MAP.

   Rogue Trader settles a boarding action as opposed Command tests, round by
   round, the first side to three cumulative Degrees of Success taking the
   ship (voidcombat.js boardingRound). That is the ship's crews in their
   thousands. The party is the point of the spear, and what it does on the
   deck is what tips the tests:

     the method      picks the way in: assault boats cut a boarding breach,
                     a docked ship comes through the airlock, a teleportarium
                     puts them deep inside, a hit-and-run raid breaches, takes
                     one thing and gets out by an exit point.
     the objectives  the deck's objective markers (the bridge, the
                     enginarium, the armoury): each one the party takes is a
                     Degree of Success for its side in the next round.
     each round      the GM rolls the two Command tests, enters their Degrees
                     of Success, and the deck's own count is added.

   The party can be the attackers (boarding an enemy) or the defenders (the
   enemy boarding their ship): then the method is the enemy's way in, and the
   boarders arrive there as hidden contacts, and the objectives the party
   holds are its own decks kept. Pure: see boarding.check.mjs. */
import { readMap, cellKey, parseKey } from './battlemap.js';
import { boardingRound, BOARDING_TARGET } from './voidcombat.js';
import { placeEntries, entriesOn } from './deckentries.js';
import { deckGraph, roomLike } from './deckgraph.js';

export const BOARDING_METHODS = [
  { id: 'assault', name: 'Assault boats', way: 'breach',
    note: 'Boats ram the hull and cut in: a boarding breach, loud, far from the watched end.' },
  { id: 'dock', name: 'Docked, through the airlock', way: 'airlock',
    note: 'Grappled alongside, through the main airlock: easy and watched.' },
  { id: 'teleport', name: 'Teleportarium', way: 'teleport',
    note: 'A flash and a stink of ozone, deep inside: no door between them and the heart of the ship.' },
  { id: 'hitrun', name: 'Hit and run', way: 'breach',
    note: 'A raid: breach, take one objective, and get out by an exit point before the ship wakes.' }
];
export const boardingMethodById = (id) => BOARDING_METHODS.find((b) => b.id === id) || null;
export { BOARDING_TARGET };

// The objectives fought over: the deck's objective markers, and whether the
// party holds each.
export function boardingObjectives(map) {
  const m = readMap(map);
  const held = new Set((m.boarding && m.boarding.taken) || []);
  return Object.entries(m.markers)
    .filter(([k, v]) => v.type === 'objective' && m.floor[k])
    .map(([k, v]) => ({ k, label: v.label || 'Objective', held: held.has(k) }))
    .sort((a, b) => a.k.localeCompare(b.k));
}

/* Start one: where the boarders come in, and (attacking) the party's start
   there. A way in the deck lacks is laid (deckentries.js). Returns
   { patch, at, laid } or null for an unknown method or an empty deck. */
export function startBoarding(map, { method, side = 'attack', seed = '' } = {}) {
  const m = readMap(map);
  const b = boardingMethodById(method);
  if (!b || !Object.keys(m.floor).length) return null;
  const patch = {};
  let at = null, laid = false;
  let work = m;
  if (b.way === 'teleport') {
    // Deep inside: the room farthest from every way in, else from the start.
    const g = deckGraph(m);
    const ins = entriesOn(m).map((e) => g.placeOf.get(e.k)).filter((p) => p != null);
    const from = ins.length ? ins : m.start ? [g.placeOf.get(cellKey(m.start.x, m.start.y))].filter((p) => p != null) : [];
    const adj = g.places.map(() => new Set());
    for (const w of g.ways) { adj[w.a].add(w.b); adj[w.b].add(w.a); }
    const dist = g.places.map(() => Infinity);
    const q = [];
    for (const p of from) { dist[p] = 0; q.push(p); }
    for (let i = 0; i < q.length; i++) for (const nb of adj[q[i]]) if (dist[nb] === Infinity) { dist[nb] = dist[q[i]] + 1; q.push(nb); }
    const rooms = g.places.filter(roomLike);
    const pool = rooms.length ? rooms : g.places;
    pool.sort((p1, p2) => ((Number.isFinite(dist[p2.id]) ? dist[p2.id] : -1) - (Number.isFinite(dist[p1.id]) ? dist[p1.id] : -1)) || (p2.size - p1.size));
    const room = pool[0];
    const k = room.cells.find((c) => !m.markers[c] && !m.doors[c]) || room.cells[0];
    patch.markers = { ...m.markers, [k]: { type: 'teleport', label: 'Teleport arrival', pair: null } };
    at = k;
    laid = true;
  } else {
    const have = entriesOn(m).find((e) => e.way === b.way);
    if (have) at = have.k;
    else {
      const w = placeEntries(m, { seed, ways: [b.way] });
      if (w.placed.length) {
        Object.assign(patch, { floor: w.floor, doors: w.doors, markers: w.markers, triggers: [...m.triggers, ...w.triggers].slice(0, 40) });
        work = readMap({ ...m, ...patch });
        at = w.placed[0].at;
        laid = true;
      }
    }
  }
  if (!at) return null;
  const [x, y] = at.split(',').map(Number);
  if (side === 'attack') patch.start = { x, y };
  else {
    // The boarders arrive there, hidden until seen.
    const contacts = { ...work.contacts };
    const near = [at];
    const seen = new Set(near);
    for (let i = 0; i < near.length && Object.keys(contacts).length - Object.keys(work.contacts).length < 3 && i < 60; i++) {
      const c = near[i];
      if (work.floor[c] && !work.doors[c] && !contacts[c]) contacts[c] = { name: 'Boarder', state: 'hidden' };
      const p = parseKey(c);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nk = cellKey(p.x + dx, p.y + dy);
        if (!seen.has(nk) && work.floor[nk]) { seen.add(nk); near.push(nk); }
      }
    }
    patch.contacts = contacts;
  }
  patch.boarding = { method, side: side === 'defend' ? 'defend' : 'attack', tally: { attacker: 0, defender: 0 }, round: 0, taken: [], counted: [], log: [], winner: null };
  return { patch, at, laid };
}

// The party takes an objective (on), or loses it again (off).
export function holdObjective(map, k, on) {
  const m = readMap(map);
  if (!m.boarding || m.boarding.winner) return null;
  const taken = new Set(m.boarding.taken), counted = new Set(m.boarding.counted);
  if (on) taken.add(k); else { taken.delete(k); counted.delete(k); }
  return { boarding: { ...m.boarding, taken: [...taken], counted: [...counted] } };
}

/* A round: the two Command tests' Degrees of Success, with the objectives the
   party has taken since the last round added to its side. Returns
   { patch, a, d, held, winner } or null with no action running. */
export function resolveBoardingRound(map, { attackerDoS = 0, defenderDoS = 0 } = {}) {
  const m = readMap(map);
  const b = m.boarding;
  if (!b || b.winner) return null;
  const fresh = b.taken.filter((k) => !b.counted.includes(k) && m.markers[k] && m.markers[k].type === 'objective');
  const held = fresh.length;
  let a = Math.max(0, Math.floor(Number(attackerDoS) || 0));
  let d = Math.max(0, Math.floor(Number(defenderDoS) || 0));
  if (b.side === 'attack') a += held; else d += held;
  const r = boardingRound(b.tally, { attackerDoS: a, defenderDoS: d });
  const round = b.round + 1;
  const note = r.winner === 'attacker' ? 'The ship is taken.' : r.winner === 'defender' ? 'The boarders are thrown back.' : '';
  return {
    patch: { boarding: { ...b, tally: { attacker: r.attacker, defender: r.defender }, round,
      counted: [...new Set([...b.counted, ...fresh])],
      log: [...b.log, { round, a, d, held, note }].slice(-30), winner: r.winner } },
    a, d, held, winner: r.winner, tally: { attacker: r.attacker, defender: r.defender }
  };
}

// The boarders pull out (an exit point, or the GM): the action ends there.
export function withdrawBoarding(map) {
  const m = readMap(map);
  if (!m.boarding || m.boarding.winner) return null;
  return { boarding: { ...m.boarding, winner: 'withdrawn' } };
}

// Where it stands, in words: "Party 2 · Defenders 1, first to 3".
export function boardingStanding(b) {
  if (!b) return '';
  const party = b.side === 'attack' ? b.tally.attacker : b.tally.defender;
  const them = b.side === 'attack' ? b.tally.defender : b.tally.attacker;
  const theirName = b.side === 'attack' ? 'Defenders' : 'Boarders';
  if (b.winner === 'withdrawn') return `Withdrawn after ${b.round} round${b.round === 1 ? '' : 's'}: Party ${party} \u00b7 ${theirName} ${them}`;
  if (b.winner) {
    const partyWon = (b.winner === 'attacker') === (b.side === 'attack');
    return `${partyWon ? 'Won' : 'Lost'} in ${b.round} round${b.round === 1 ? '' : 's'}: Party ${party} \u00b7 ${theirName} ${them}`;
  }
  return `Round ${b.round + 1}: Party ${party} \u00b7 ${theirName} ${them}, first to ${BOARDING_TARGET}`;
}
