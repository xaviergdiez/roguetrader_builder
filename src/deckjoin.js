/* TWO DECKS AS ONE. A saved deck laid beside the one on the map (to its east)
   or below it (to its south), with a gap of empty squares between if asked,
   so two sections of a ship or two boards become one deck to fight across.

   Everything on the second deck comes across, moved by the same offset:
   the deck and its thin walls, doors, cover, props, hazards, smoke, light,
   ground, markers, contacts, triggers and named areas. What points at a
   square moves with it (a lever's gate, a panel's doors, a valve's squares),
   and what is named by an id that the first deck already uses gets a new one
   (a crawlway's or a teleport pair's `pair`, a trigger, an area), so nothing
   on one deck ends up linked to something on the other.

   The second deck keeps its own look: where its squares had no ground of
   their own they are given its theme, and where they had no light of their
   own, its lighting. The first deck's start, viewpoint, quest, sketch and
   backdrop are the joined deck's; the second's fog is kept as explored.
   Pure: see deckjoin.check.mjs. */
import { readMap, cellKey, parseKey, MAX_GRID } from './battlemap.js';

export const JOIN_SIDES = [
  { id: 'right', name: 'Beside it (east)' },
  { id: 'below', name: 'Below it (south)' }
];

export function joinDecks(first, second, { side = 'right', gap = 0 } = {}) {
  const A = readMap(first), B = readMap(second);
  const g = Math.max(0, Math.min(20, Math.floor(Number(gap) || 0)));
  const dx = side === 'below' ? 0 : A.cols + g;
  const dy = side === 'below' ? A.rows + g : 0;
  const cols = side === 'below' ? Math.max(A.cols, B.cols) : A.cols + g + B.cols;
  const rows = side === 'below' ? A.rows + g + B.rows : Math.max(A.rows, B.rows);
  if (cols > MAX_GRID || rows > MAX_GRID) return null;

  const sk = (k) => { const p = parseKey(k); return p ? cellKey(p.x + dx, p.y + dy) : null; };
  const shift = (layer, copy = (v) => v) => {
    const out = {};
    for (const [k, v] of Object.entries(layer || {})) { const n = sk(k); if (n) out[n] = copy(v); }
    return out;
  };
  const merge = (a, b) => ({ ...a, ...b });

  // Ids the first deck uses, and a fresh one for a clash.
  const fresh = (used, id, stem) => {
    if (!used.has(id)) { used.add(id); return id; }
    let n = 2;
    while (used.has(`${stem}${n}`)) n++;
    const out = `${stem}${n}`;
    used.add(out);
    return out;
  };
  const pairsA = new Set(Object.values(A.markers).map((v) => v && v.pair).filter(Boolean));
  const renamePair = new Map();
  const markersB = shift(B.markers, (v) => {
    const c = { ...v };
    if (c.pair) {
      if (!renamePair.has(c.pair)) renamePair.set(c.pair, fresh(pairsA, c.pair, c.type === 'teleport' ? 't' : 'd'));
      c.pair = renamePair.get(c.pair);
    }
    if (c.gate) c.gate = sk(c.gate);
    if (Array.isArray(c.doors)) c.doors = c.doors.map(sk).filter(Boolean);
    if (Array.isArray(c.cells)) c.cells = c.cells.map(sk).filter(Boolean);
    return c;
  });

  const trigIds = new Set(A.triggers.map((t) => t.id));
  const triggers = [...A.triggers, ...B.triggers.map((t) => ({
    ...t, id: fresh(trigIds, t.id, `${t.id.slice(0, 30)}j`), cells: t.cells.map(sk).filter(Boolean)
  }))].slice(0, 40);
  const areaIds = new Set(A.areas.map((a) => a.id));
  const areas = [...A.areas, ...B.areas.map((a) => ({
    ...a, id: fresh(areaIds, a.id, `${a.id.slice(0, 30)}j`), cells: a.cells.map(sk).filter(Boolean)
  }))].slice(0, 40);

  // The second deck's own look, carried onto its squares.
  const groundB = shift(B.ground);
  const lightB = shift(B.light);
  for (const k of Object.keys(B.floor)) {
    const n = sk(k);
    if (B.theme !== A.theme && !groundB[n]) groundB[n] = B.theme;
    if (B.lighting !== A.lighting && !lightB[n]) lightB[n] = B.lighting;
  }

  return {
    ...A,
    cols, rows,
    floor: merge(A.floor, shift(B.floor)),
    walls: merge(A.walls, shift(B.walls)),
    doors: merge(A.doors, shift(B.doors, (d) => ({ ...d }))),
    cover: merge(A.cover, shift(B.cover)),
    hazards: merge(A.hazards, shift(B.hazards)),
    obscuring: merge(A.obscuring, shift(B.obscuring)),
    ground: merge(A.ground, groundB),
    light: merge(A.light, lightB),
    explored: merge(A.explored, shift(B.explored)),
    mapped: merge(A.mapped, shift(B.mapped)),
    markers: merge(A.markers, markersB),
    contacts: merge(A.contacts, shift(B.contacts, (c) => ({ ...c }))),
    props: [...A.props, ...B.props.map((p) => ({ ...p, id: `${p.id}j`, x: p.x + dx, y: p.y + dy }))],
    triggers,
    areas,
    start: A.start || (B.start ? { x: B.start.x + dx, y: B.start.y + dy } : null)
  };
}
