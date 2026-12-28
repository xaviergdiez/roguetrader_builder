/* THE HOSTILE ROSTER: step 8 of the Xandering build order, after the
   Alexandrian's monster roster. A deck's hostiles are not fixed occupants of
   rooms but GROUPS that move between turns:

     asleep    does nothing until hurt, shot at, heard close by, or the
               party comes into its sight (Repentant Station's sleepers)
     guard     holds its room; goes for the party on sight or a noise
     patrol    walks a round of rooms at a Half Move a turn
     hunting   runs (AB x 6 metres) to what it heard, by the route the party
               cannot see where there is one, so a loop brings it in from
               behind; finding nothing there, it guards that room
     engaged   knows where the party is and goes for them, unseen: a Charge
               (AB x 3), or a Full Move (AB x 2) for a group that fights
               at range. Coming into sight, it stops there, on the table

   A group is a set of CONTACTS (battlemap.js), each with the group's id.
   While the party cannot see it, the roster moves it, and the table sees
   only what its contacts show (nothing, or an auspex ping). The moment it
   comes into sight it is MINIATURES ON THE TABLE: its contacts are seen,
   the GM is told how many models to put down and where, and from then on
   the models are moved by hand in the fight; the roster leaves the group
   be. When the party loses it again, the GM hands it back (backToHidden)
   and the roster tracks it unseen from where its contacts stand.

   Hostiles open doors as they come (the design directives): shut doors and
   secret doors (it is their ship) cost a step, a locked door is forced, at
   a cost and a noise. A jammer, a lowered gate, an unblown breach, a
   rockfall and a viewport stop them. Only a group that crawls uses the
   crawlways; teleport pads anyone.

   THE ABOMINABLE INTELLIGENCE, a deck may have one. Woken (by the GM, or a
   camera that sees the party), it works the doors for its hostiles: it
   opens every door on their way to the party, not only the ones the party
   shut, and the doors round the party's room, to deny them cover; it lets
   its hostiles through locked doors as if open; and every third turn it
   calls a lift, sending two servitors up the stairs or lift nearest the
   party that the party cannot see, three times at most. A jammer holds
   against it too: that is what jammers are for.

   Pure: see hostiles.check.mjs. */

import { readMap, cellKey, parseKey, wallBetween, seenFrom } from './battlemap.js';
import { noisePing, noiseById } from './awareness.js';
import { deckGraph, roomLike } from './deckgraph.js';

export const GROUP_STATES = [
  { id: 'asleep', name: 'Asleep', note: 'Wakes when hurt, shot at, heard close by, or the party comes into sight.' },
  { id: 'guard', name: 'Guarding', note: 'Holds its room. Goes for the party on sight or a noise.' },
  { id: 'patrol', name: 'Patrolling', note: 'Walks a round of rooms at a Half Move a turn.' },
  { id: 'hunting', name: 'Hunting', note: 'Runs to what it heard, the way the party cannot see.' },
  { id: 'engaged', name: 'Engaged', note: 'Has the party in sight and goes for them.' }
];
export const groupStateById = (id) => GROUP_STATES.find((s) => s.id === id) || GROUP_STATES[1];

// Rogue Trader's movement, in multiples of Agility Bonus metres.
export const PACE = {
  patrol: { name: 'Half Move', times: 1 },
  advance: { name: 'Full Move', times: 2 },
  charge: { name: 'Charge', times: 3 },
  run: { name: 'Run', times: 6 }
};
export const AI_CALL_EVERY = 3;
export const AI_CALLS_MAX = 3;
export const AI_SENDS = 2;
const SIGHT_PENALTY = 4;          // what a square in the party's sight costs a hunter, on top
const DETOUR_MAX = 2.5;           // how much longer the unseen way may be before they take the open one

const N4 = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const pk = (k) => { const i = k.indexOf(','); return [Number(k.slice(0, i)), Number(k.slice(i + 1))]; };

/* ------------------------------ the way there ------------------------------ */

/* What a door is to a hostile: the extra a step through it costs, or
   Infinity when it cannot pass. The intelligence opens locks for its own. */
export function doorCost(d, { ai = false } = {}) {
  if (!d) return 0;
  if (d.jammer || d.kind === 'window') return Infinity;
  if ((d.kind === 'breach' || d.kind === 'gate' || d.kind === 'passage') && d.state !== 'open') return Infinity;
  if (d.state === 'open') return 0;
  if (d.state === 'jammed') return ai ? 1 : 4;
  return 1;
}

// A small binary heap of [cost, key].
function heap() {
  const a = [];
  return {
    get size() { return a.length; },
    push(c, k) {
      a.push([c, k]);
      let i = a.length - 1;
      while (i > 0) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; }
    },
    pop() {
      const top = a[0], last = a.pop();
      if (a.length) {
        a[0] = last;
        let i = 0;
        for (;;) {
          const l = i * 2 + 1, r = l + 1;
          let s = i;
          if (l < a.length && a[l][0] < a[s][0]) s = l;
          if (r < a.length && a[r][0] < a[s][0]) s = r;
          if (s === i) break;
          [a[s], a[i]] = [a[i], a[s]]; i = s;
        }
      }
      return top;
    }
  };
}

/* The route a group takes from `from` to `to`, square by square: [{ k, c }]
   with each step's cost (1, more through a door, a crawl's worth through a
   crawlway), `from` left out. `avoid`, the squares the party sees, costs
   extra so hunters go round. `through` is squares other hostiles stand on:
   passable, at a cost. Null when there is no way. */
export function routeFor(map, from, to, { crawls = false, ai = false, avoid = null, through = null } = {}) {
  const m = readMap(map);
  if (!from || !to || !m.floor[from] || !m.floor[to]) return null;
  const jumps = new Map();
  const pairs = new Map();
  for (const [k, v] of Object.entries(m.markers)) {
    if (!v.pair || !m.floor[k]) continue;
    if (v.type === 'teleport' || (v.type === 'vent' && crawls)) {
      const id = `${v.type}:${v.pair}`;
      if (!pairs.has(id)) pairs.set(id, []);
      pairs.get(id).push(k);
    }
  }
  for (const [id, ends] of pairs) {
    if (ends.length !== 2) continue;
    const c = id.startsWith('vent') ? 3 : 1;
    jumps.set(ends[0], { k: ends[1], c }); jumps.set(ends[1], { k: ends[0], c });
  }
  const dist = new Map([[from, 0]]);
  const prev = new Map();
  const q = heap();
  q.push(0, from);
  while (q.size) {
    const [d, u] = q.pop();
    if (d > dist.get(u)) continue;
    if (u === to) break;
    const [x, y] = pk(u);
    const steps = [];
    for (const [dx, dy] of N4) {
      const k = cellKey(x + dx, y + dy);
      if (!m.floor[k] || wallBetween(m, x, y, dx, dy)) continue;
      const dc = doorCost(m.doors[k], { ai });
      if (dc === Infinity) continue;
      steps.push([k, 1 + dc]);
    }
    const j = jumps.get(u);
    if (j) steps.push([j.k, j.c]);
    for (const [k, base] of steps) {
      const c = base + (avoid && avoid.has(k) ? SIGHT_PENALTY : 0) + (through && through.has(k) && k !== to ? 2 : 0);
      const nd = d + c;
      if (nd < (dist.get(k) ?? Infinity)) { dist.set(k, nd); prev.set(k, [u, base]); q.push(nd, k); }
    }
  }
  if (!dist.has(to)) return null;
  const out = [];
  for (let k = to; k !== from; k = prev.get(k)[0]) out.push({ k, c: prev.get(k)[1] });
  return out.reverse();
}
const costOf = (r) => r.reduce((n, s) => n + s.c, 0);

/* ------------------------------ who is where ------------------------------ */

export function membersOf(m, id) {
  return Object.keys(m.contacts).filter((k) => m.contacts[k].group === id).sort();
}

// The member that leads: the one nearest where the group is going.
function leaderOf(members, goal) {
  if (!goal) return members[0];
  const [gx, gy] = pk(goal);
  return members.slice().sort((a, b) => {
    const [ax, ay] = pk(a), [bx, by] = pk(b);
    return Math.hypot(ax - gx, ay - gy) - Math.hypot(bx - gx, by - gy) || a.localeCompare(b);
  })[0];
}

/* --------------------------- making the groups --------------------------- */

const SLEEPERS = /stasis|sleep|dorman|hibernat|nest|brood/i;

/* The contacts on the deck that belong to no group, gathered into groups:
   those in one place and within three squares of each other are one group,
   named for what most of them are. A group named for something that sleeps
   (stasis, a nest, a brood) starts asleep; the rest guard. Returns
   { contacts, roster, made }. */
export function gatherGroups(map) {
  const m = readMap(map);
  const roster = m.roster || readRosterDefaults();
  const g = deckGraph(m);
  const loose = Object.keys(m.contacts).filter((k) => !m.contacts[k].group || !roster.groups.some((x) => x.id === m.contacts[k].group)).sort();
  const contacts = { ...m.contacts };
  const groups = roster.groups.slice();
  const taken = new Set();
  let made = 0;
  let next = Math.max(0, ...groups.map((x) => x.n)) + 1;
  for (const k of loose) {
    if (taken.has(k)) continue;
    const place = g.placeOf.get(k);
    const cluster = [k];
    taken.add(k);
    for (let i = 0; i < cluster.length; i++) {
      const [x, y] = pk(cluster[i]);
      for (const o of loose) {
        if (taken.has(o) || g.placeOf.get(o) !== place) continue;
        const [ox, oy] = pk(o);
        if (Math.max(Math.abs(ox - x), Math.abs(oy - y)) <= 3) { taken.add(o); cluster.push(o); }
      }
    }
    if (groups.length >= 30) break;
    const counts = new Map();
    for (const c of cluster) counts.set(m.contacts[c].name, (counts.get(m.contacts[c].name) || 0) + 1);
    const name = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0];
    const id = `g${next}`;
    groups.push({ id, n: next, name, state: SLEEPERS.test(name) ? 'asleep' : 'guard', goal: null, why: '', patrol: [], leg: 0, close: true, crawls: false, ab: 3 });
    for (const c of cluster) contacts[c] = { ...contacts[c], group: id };
    next++; made++;
  }
  return { contacts, roster: { ...roster, groups }, made };
}

export function readRosterDefaults() {
  return { turn: 0, groups: [], ai: { on: false, awake: false, name: 'The abominable intelligence', called: 0, last: 0 }, log: [] };
}

/* A round for a group to patrol: two rooms out across the deck and back to
   its own, so its round crosses the deck's loops. Returns the next roster. */
export function patrolFor(map, id) {
  const m = readMap(map);
  if (!m.roster) return null;
  const grp = m.roster.groups.find((x) => x.id === id);
  const members = grp ? membersOf(m, id) : [];
  if (!members.length) return null;
  const g = deckGraph(m);
  const home = members[0];
  const spot = (place) => {
    const [cx, cy] = [place.centre.x, place.centre.y];
    return place.cells.filter((k) => !m.doors[k] && !m.contacts[k] && !m.markers[k])
      .sort((a, b) => { const [ax, ay] = pk(a), [bx, by] = pk(b); return Math.hypot(ax - cx, ay - cy) - Math.hypot(bx - cx, by - cy); })[0] || null;
  };
  const r0 = routeLengths(m, home, grp.crawls);
  const rooms = g.places.filter((p) => roomLike(p) && p.size >= 4 && p.id !== g.placeOf.get(home))
    .map((p) => ({ p, k: spot(p) })).filter((x) => x.k && r0.has(x.k));
  if (!rooms.length) return null;
  rooms.sort((a, b) => r0.get(a.k) - r0.get(b.k));
  const a = rooms[Math.floor(rooms.length * 0.6)] || rooms[rooms.length - 1];
  const ra = routeLengths(m, a.k, grp.crawls);
  const b = rooms.filter((x) => x !== a && ra.has(x.k))
    .sort((x, y) => (r0.get(y.k) + ra.get(y.k)) - (r0.get(x.k) + ra.get(x.k)))[0];
  const patrol = [a.k, ...(b ? [b.k] : []), home];
  return { ...m.roster, groups: m.roster.groups.map((x) => (x.id === id ? { ...x, state: 'patrol', patrol, leg: 0, goal: patrol[0], why: 'walking its round' } : x)) };
}

// Squares walked from a square, doors opened as a hostile opens them.
function routeLengths(m, from, crawls) {
  const out = new Map([[from, 0]]);
  const q = [from];
  for (let i = 0; i < q.length; i++) {
    const [x, y] = pk(q[i]);
    for (const [dx, dy] of N4) {
      const k = cellKey(x + dx, y + dy);
      if (out.has(k) || !m.floor[k] || wallBetween(m, x, y, dx, dy) || doorCost(m.doors[k]) === Infinity) continue;
      out.set(k, out.get(q[i]) + 1);
      q.push(k);
    }
  }
  void crawls;
  return out;
}

/* -------------------------- what wakes them -------------------------- */

/* A NOISE: what noisePing does to the contacts, and every group within
   earshot (asleep or not, engaged ones aside) sent hunting to where it was.
   Returns { contacts, roster? }: spread it into a patch. */
export function hearNoise(map, from, kindId) {
  const m = readMap(map);
  const contacts = noisePing(m, from, kindId);
  const noise = noiseById(kindId);
  if (!m.roster || !from || !noise) return { contacts };
  const reach = noise.radiusM / (m.metresPerSquare || 1);
  const at = cellKey(from.x, from.y);
  let any = false;
  const groups = m.roster.groups.map((g) => {
    if (g.state === 'engaged') return g;
    const near = membersOf(m, g.id).some((k) => { const [x, y] = pk(k); return Math.hypot(x - from.x, y - from.y) <= reach; });
    if (!near) return g;
    any = true;
    return { ...g, state: 'hunting', goal: at, why: `heard ${noise.name.toLowerCase()} at ${at}` };
  });
  return any ? { contacts, roster: { ...m.roster, groups } } : { contacts };
}

/* SIGHT: the party moved, and some group can now see them (any of its
   squares is one the party sees). Asked of every change while playing, as
   the triggers are. Returns { map, fired: [...] } for the triggers card. */
export function rosterSees(prevMap, nextMap) {
  const next = readMap(nextMap);
  const prev = readMap(prevMap);
  const vp = next.viewpoint, was = prev.viewpoint;
  if (!next.roster || !vp || (was && was.x === vp.x && was.y === vp.y)) return { map: next, fired: [] };
  const seen = seenFrom(next, vp);
  const party = cellKey(vp.x, vp.y);
  const fired = [];
  let contacts = next.contacts;
  const groups = next.roster.groups.map((g) => {
    if (g.onTable) return g;
    const ks = membersOf(next, g.id);
    if (!ks.some((k) => seen.has(k))) return g.state === 'engaged' ? { ...g, goal: party } : g;
    contacts = seenAll(contacts, ks);
    fired.push({ id: `rs${g.id}${Date.now().toString(36)}`, name: `#${g.n} ${g.name}`, chosen: true,
      note: `${g.state === 'asleep' ? 'Wakes, and comes' : 'Comes'} into sight: ${placeModels(ks)}. From here you move them on the table.` });
    return { ...g, state: 'engaged', goal: party, why: 'in sight: miniatures on the table', onTable: true };
  });
  if (!fired.length) return { map: next, fired };
  return { map: readMap({ ...next, contacts, roster: { ...next.roster, groups } }), fired };
}

// Every contact of a group seen at once: the models go down together.
function seenAll(contacts, keys) {
  const out = { ...contacts };
  for (const k of keys) if (out[k]) out[k] = { ...out[k], state: 'seen' };
  return out;
}
// "put 3 miniatures at 12,4, 12,5 and 13,4"
export function placeModels(keys) {
  const at = keys.slice().sort();
  const list = at.length > 1 ? `${at.slice(0, -1).join(', ')} and ${at[at.length - 1]}` : at[0];
  return `put ${at.length === 1 ? 'a miniature' : `${at.length} miniatures`} at ${list}`;
}

/* OUT OF SIGHT AGAIN: the GM hands a group on the table back to the roster.
   Its contacts (where the GM left them, so move them to where the models
   were last seen first) go hidden, and it hunts where the party is. */
export function backToHidden(map, id) {
  const m = readMap(map);
  if (!m.roster) return null;
  const ks = membersOf(m, id);
  const contacts = { ...m.contacts };
  for (const k of ks) contacts[k] = { ...contacts[k], state: 'hidden' };
  const party = m.viewpoint ? cellKey(m.viewpoint.x, m.viewpoint.y) : null;
  return { contacts, roster: { ...m.roster, groups: m.roster.groups.map((g) => (g.id !== id ? g : {
    ...g, onTable: false, state: party ? 'hunting' : 'guard', goal: party, why: party ? 'out of sight, after the party' : 'out of sight'
  })) } };
}

/* The GM's hand on a group: a new state (hunting heads for the party, or
   where it was told), hurt (it wakes, and comes), or let go (its contacts
   stay, in no group). Each returns the next { roster, contacts? }. */
export function setGroupState(map, id, state) {
  const m = readMap(map);
  if (!m.roster) return null;
  const party = m.viewpoint ? cellKey(m.viewpoint.x, m.viewpoint.y) : null;
  return { roster: { ...m.roster, groups: m.roster.groups.map((g) => (g.id !== id ? g : {
    ...g, state,
    goal: state === 'hunting' || state === 'engaged' ? (party || g.goal) : state === 'patrol' ? (g.patrol[g.leg] || null) : null,
    why: state === 'hunting' ? 'sent by the GM' : state === 'engaged' ? 'goes for the party' : ''
  })) } };
}
export function hurtGroup(map, id) {
  const m = readMap(map);
  if (!m.roster || !m.viewpoint) return setGroupState(map, id, 'hunting');
  const party = cellKey(m.viewpoint.x, m.viewpoint.y);
  const seen = seenFrom(m, m.viewpoint);
  const inSight = membersOf(m, id).some((k) => seen.has(k));
  return { roster: { ...m.roster, groups: m.roster.groups.map((g) => (g.id !== id ? g : {
    ...g, state: inSight ? 'engaged' : 'hunting', goal: party, why: inSight ? 'hurt, and the party in sight' : 'hurt, and comes to find out by whom'
  })) } };
}
export function releaseGroup(map, id) {
  const m = readMap(map);
  if (!m.roster) return null;
  const contacts = Object.fromEntries(Object.entries(m.contacts).map(([k, c]) => {
    if (c.group !== id) return [k, c];
    const { group, ...rest } = c;
    return [k, rest];
  }));
  return { contacts, roster: { ...m.roster, groups: m.roster.groups.filter((g) => g.id !== id) } };
}
export function setGroup(map, id, patch) {
  const m = readMap(map);
  if (!m.roster) return null;
  return { roster: { ...m.roster, groups: m.roster.groups.map((g) => (g.id === id ? { ...g, ...patch } : g)) } };
}
export function setIntelligence(map, patch) {
  const m = readMap(map);
  const r = m.roster || readRosterDefaults();
  return { roster: { ...r, ai: { ...r.ai, ...patch, awake: (patch.on ?? r.ai.on) ? (patch.awake ?? r.ai.awake) : false } } };
}

/* ------------------------------- a turn ------------------------------- */

/* ONE TURN OF THE ROSTER: who sees the party, what the intelligence does,
   then every group moves at its pace. Returns { patch: { contacts, doors,
   roster }, report: [lines] }, or null without a roster. One undoable step. */
export function rosterTurn(map) {
  const m = readMap(map);
  if (!m.roster) return null;
  const mps = m.metresPerSquare || 1;
  const vp = m.viewpoint;
  const party = vp && m.floor[cellKey(vp.x, vp.y)] ? cellKey(vp.x, vp.y) : null;
  const seen = party ? seenFrom(m, vp) : new Set();
  const contacts = { ...m.contacts };
  const doors = { ...m.doors };
  const report = [];
  const turn = m.roster.turn + 1;
  let groups = m.roster.groups.map((g) => ({ ...g }));
  const ai = { ...m.roster.ai };
  const live = () => readMap({ ...m, contacts, doors });
  const memberKeys = (id) => Object.keys(contacts).filter((k) => contacts[k].group === id).sort();

  // 1. Who sees the party. A group with nobody left is gone.
  groups = groups.filter((g) => {
    if (memberKeys(g.id).length) return true;
    report.push(`#${g.n} ${g.name}: none left.`);
    return false;
  });
  const onTable = (g, ks, how) => {
    for (const k of ks) if (contacts[k]) contacts[k] = { ...contacts[k], state: 'seen' };
    Object.assign(g, { state: 'engaged', goal: party, why: 'in sight: miniatures on the table', onTable: true });
    report.push(`#${g.n} ${g.name}: ${how}: ${placeModels(ks)}.`);
  };
  for (const g of groups) {
    if (!party || g.onTable) continue;
    const ks = memberKeys(g.id);
    if (ks.some((k) => seen.has(k))) onTable(g, ks, g.state === 'asleep' ? 'wakes, in sight' : 'in sight');
    else if (g.state === 'engaged') g.goal = party;
  }

  // 2. The intelligence works its doors and lifts.
  if (ai.on && ai.awake && party) {
    let opened = 0;
    const open = (k) => {
      const d = doors[k];
      if (!d || d.jammer || d.state === 'open' || d.kind === 'window' || d.kind === 'breach' || d.kind === 'gate' || d.kind === 'passage') return;
      doors[k] = { ...d, state: 'open' };
      opened++;
    };
    for (const g of groups) {
      if (g.state !== 'hunting' && g.state !== 'engaged') continue;
      const lead = leaderOf(memberKeys(g.id), party);
      const r = routeFor(live(), lead, party, { crawls: g.crawls, ai: true });
      if (r) for (const s of r) open(s.k);
    }
    // The doors round the party's own room: no shutting themselves in.
    const gr = deckGraph(live());
    const here = gr.placeOf.get(party);
    for (const w of gr.ways) if (w.a === here || w.b === here) for (const k of w.at) open(k);
    if (opened) report.push(`${ai.name} opens ${opened} door${opened === 1 ? '' : 's'} toward the party.`);
    // Every third turn, a lift.
    if (ai.called < AI_CALLS_MAX && turn - ai.last >= AI_CALL_EVERY) {
      const walked = routeLengths(live(), party, false);
      const lifts = Object.entries(m.markers).filter(([k, v]) => v.type === 'stairs' && m.floor[k] && !seen.has(k) && walked.has(k))
        .sort((a, b) => walked.get(a[0]) - walked.get(b[0]));
      if (lifts.length && groups.length < 30) {
        const [lk, lv] = lifts[0];
        const spots = [];
        const q = [lk]; const done = new Set([lk]);
        for (let i = 0; i < q.length && spots.length < AI_SENDS; i++) {
          if (!contacts[q[i]] && !doors[q[i]] && q[i] !== party) spots.push(q[i]);
          const [x, y] = pk(q[i]);
          for (const [dx, dy] of N4) {
            const k = cellKey(x + dx, y + dy);
            if (!done.has(k) && m.floor[k] && !doors[k] && !wallBetween(m, x, y, dx, dy)) { done.add(k); q.push(k); }
          }
        }
        if (spots.length) {
          const n = Math.max(0, ...groups.map((x) => x.n), ...m.roster.groups.map((x) => x.n)) + 1;
          const id = `g${n}`;
          for (const k of spots) contacts[k] = { name: 'Servitor', encounterId: null, hostileId: null, state: 'hidden', group: id };
          groups.push({ id, n, name: 'Servitor', state: 'hunting', goal: party, why: `sent up ${lv.label || 'the lift'} by ${ai.name.toLowerCase()}`, patrol: [], leg: 0, close: true, crawls: false, ab: 3 });
          ai.called++; ai.last = turn;
          report.push(`${ai.name} calls ${lv.label || 'a lift'}: #${n} ${spots.length} servitor${spots.length === 1 ? '' : 's'}, hunting the party.`);
        }
      }
    }
  }

  // 3. Every group out of sight moves at its pace, in number order. Those on
  //    the table are miniatures now, moved by hand.
  for (const g of groups.slice().sort((a, b) => a.n - b.n)) {
    const members = memberKeys(g.id);
    if (!members.length || g.onTable || g.state === 'asleep' || g.state === 'guard') continue;
    if (g.state === 'patrol') {
      if (!g.patrol.length) { g.state = 'guard'; continue; }
      g.goal = g.patrol[g.leg % g.patrol.length];
    }
    if (!g.goal || !m.floor[g.goal]) { g.state = 'guard'; g.goal = null; continue; }
    const pace = g.state === 'patrol' ? PACE.patrol : g.state === 'hunting' ? PACE.run : g.close ? PACE.charge : PACE.advance;
    const budget = Math.max(1, Math.floor((g.ab * pace.times) / mps));
    const lead = leaderOf(members, g.goal);
    const others = new Set(Object.keys(contacts).filter((k) => contacts[k].group !== g.id));
    const now = live();
    let r = routeFor(now, lead, g.goal, { crawls: g.crawls, ai: ai.on && ai.awake, through: others });
    let round = false;
    if (g.state === 'hunting' && party && r) {
      // Round the way the party cannot see, when that is not too far.
      const hid = routeFor(now, lead, g.goal, { crawls: g.crawls, ai: ai.on && ai.awake, through: others, avoid: seen });
      if (hid && costOf(hid) <= costOf(r) * DETOUR_MAX && hid.some((s, i) => !r[i] || r[i].k !== s.k)) { r = hid; round = true; }
    }
    if (!r) { report.push(`#${g.n} ${g.name}: has no way to ${g.goal}.`); continue; }
    // Walk it: stop short of the party and of other hostiles' squares, and
    // at the first square the party can see: there it comes into view.
    let spent = 0;
    const trail = [];
    let openedHere = 0, forcedHere = 0, appeared = false;
    for (const s of r) {
      if (s.k === party || others.has(s.k) && s === r[r.length - 1]) break;
      if (spent + s.c > budget) break;
      spent += s.c;
      trail.push(s.k);
      const d = doors[s.k];
      if (d && d.state !== 'open' && d.kind !== 'secret') {
        if (d.state === 'jammed' && !(ai.on && ai.awake)) forcedHere++; else openedHere++;
        doors[s.k] = { ...d, state: 'open' };
      }
      if (seen.has(s.k)) { appeared = true; break; }
    }
    // Where the group ends: the leader where the walk stopped, the rest on
    // the squares behind it, off doors and off anyone else.
    const end = trail.length ? trail[trail.length - 1] : lead;
    const order = [end, ...trail.slice(0, -1).reverse(), lead, ...members.filter((k) => k !== lead)];
    const want = members.length;
    const placed = [];
    const blocked = new Set([...others, ...(party ? [party] : [])]);
    for (const k of order) {
      if (placed.length >= want) break;
      if (placed.includes(k) || blocked.has(k) || (doors[k] && k !== end) || !m.floor[k]) continue;
      placed.push(k);
    }
    for (let i = 0; i < placed.length && placed.length < want; i++) {
      const [x, y] = pk(placed[i]);
      for (const [dx, dy] of N4) {
        const k = cellKey(x + dx, y + dy);
        if (placed.length < want && m.floor[k] && !blocked.has(k) && !doors[k] && !placed.includes(k) && !wallBetween(m, x, y, dx, dy)) placed.push(k);
      }
    }
    const moving = members.map((k) => contacts[k]);
    for (const k of members) delete contacts[k];
    placed.forEach((k, i) => { if (moving[i]) contacts[k] = moving[i]; });
    // Anyone without a square (a corridor too full) stays where it was.
    for (let i = placed.length; i < moving.length; i++) contacts[members[i]] = moving[i];
    const left = r.slice(trail.length);
    const togo = costOf(left);
    const reached = !left.length || (left.length === 1 && left[0].k === party);
    const bits = [];
    const besideParty = party && placed.some((k) => { const [x, y] = pk(k), [px, py] = pk(party); return Math.abs(x - px) + Math.abs(y - py) === 1; });
    if (trail.length) bits.push(`${pace.name.toLowerCase()}, ${trail.length} square${trail.length === 1 ? '' : 's'}`);
    else if (!besideParty) bits.push('cannot get closer this turn');
    if (round) bits.push('round the way the party cannot see');
    if (besideParty) bits.push('at the party, in melee');
    if (r.slice(0, trail.length).some((s) => s.c >= 3 && !doors[s.k])) bits.push('through a crawlway');
    if (openedHere) bits.push(`opening ${openedHere} door${openedHere === 1 ? '' : 's'}`);
    if (forcedHere) bits.push(`forcing ${forcedHere} locked door${forcedHere === 1 ? '' : 's'} (a noise)`);
    if (g.state === 'patrol') {
      if (reached) g.leg = (g.leg + 1) % g.patrol.length;
    } else if (g.state === 'hunting' && reached) {
      const sees = party && placed.some((k) => seen.has(k));
      if (!sees) { g.state = 'guard'; g.why = `found nothing at ${g.goal}`; bits.push('found nothing, and stays'); g.goal = null; }
      else if (!besideParty) bits.push('there');
    } else if (!reached && budget > 0 && !besideParty) {
      const turns = Math.ceil(togo / budget);
      bits.push(turns <= 1 ? 'there next turn' : `${turns} turns away`);
    }
    report.push(`#${g.n} ${g.name} (${groupStateById(g.state).name.toLowerCase()}): ${bits.join(', ')}.`);
    if (appeared || (party && placed.some((k) => seen.has(k)))) onTable(g, memberKeys(g.id), 'comes into sight');
  }
  // Those already on the table, named once a turn: theirs is the GM's hand.
  const held = groups.filter((g) => g.onTable && m.roster.groups.some((x) => x.id === g.id && x.onTable));
  if (held.length) report.push(`On the table, yours to move: ${held.map((g) => `#${g.n} ${g.name}`).join(', ')}.`);
  return {
    patch: { contacts, doors, roster: { ...m.roster, turn, groups, ai, log: report.slice(-20) } },
    report
  };
}

/* "Turn 3 · 4 groups: 1 hunting, 1 engaged". */
export function describeRoster(r) {
  if (!r || !r.groups.length) return 'No groups yet.';
  const by = new Map();
  for (const g of r.groups) by.set(g.state, (by.get(g.state) || 0) + 1);
  const parts = GROUP_STATES.filter((s) => by.has(s.id)).map((s) => `${by.get(s.id)} ${s.name.toLowerCase()}`);
  const table = r.groups.filter((g) => g.onTable).length;
  return `Turn ${r.turn} \u00b7 ${r.groups.length} group${r.groups.length === 1 ? '' : 's'}: ${parts.join(', ')}`
    + (table ? ` \u00b7 ${table} on the table` : '')
    + (r.ai.on ? ` \u00b7 ${r.ai.name} ${r.ai.awake ? 'awake' : 'dormant'}` : '');
}
