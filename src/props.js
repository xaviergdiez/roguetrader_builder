/* THE PROP LIBRARY: furniture and clutter laid on a deck, anywhere, turned
   and sized freely.

   A prop is not a square's cover: it is a thing with a centre (in squares,
   to the quarter square), a turn (to 15 degrees) and a size (half to three
   times its own). What it means for the dice comes from its kind: each kind
   names the cover it gives (one of COVER_TYPES in battlemap.js, or none),
   and the squares a prop stands on give that cover as if it had been laid
   there. Tall props stop sight and light the way stacked crates do.

   Two drawings of each: the vector one in propart.js, always there, in the
   colours of the ground it stands on; and a painted one, when the GM has had
   a sheet of them painted for that ground (PROP_SHEETS, two sheets of sixteen).

   Pure: see props.check.mjs. */

export const PROP_STEP = 0.25;         // squares a prop's centre snaps to
export const PROP_TURN = 15;           // degrees a prop turns by
export const PROP_SCALE_MIN = 0.5;
export const PROP_SCALE_MAX = 3;
export const MAX_PROPS = 2000;

const P = (id, name, group, w, h, cover, paint) => ({ id, name, group, w, h, cover, paint });

/* w by h squares at size 1, w along the prop's length. `paint` is what the
   painted sheet is asked for. */
export const PROP_TYPES = [
  // The chapel and the bridge.
  P('pew', 'Chapel pew', 'Chapel and bridge', 2, 0.6, 'low', 'a long dark wooden chapel pew with a carved back rail'),
  P('altar', 'Altar', 'Chapel and bridge', 2, 1, 'low', 'a stone altar draped in a red cloth, candles burning along its back edge'),
  P('pulpit', 'Pulpit', 'Chapel and bridge', 1, 1, 'low', 'a raised iron pulpit with a book lectern and a small stair'),
  P('statue', 'Saint’s statue', 'Chapel and bridge', 1, 1, 'pillar', 'a robed stone saint statue on a square plinth, seen from above'),
  P('brazier', 'Brazier', 'Chapel and bridge', 1, 1, null, 'a round iron fire brazier with glowing coals'),
  P('reliquary', 'Reliquary', 'Chapel and bridge', 1, 0.8, 'low', 'an ornate brass reliquary casket with a glass lid'),
  P('throne', 'Command throne', 'Chapel and bridge', 1.2, 1.2, 'low', 'a heavy armoured command throne with control panels on its arms'),
  P('hololith', 'Hololith table', 'Chapel and bridge', 2, 2, 'low', 'a round hololithic plotting table projecting a faint green star map'),
  // The machines.
  P('cogitator', 'Cogitator bank', 'Machines', 2, 1, 'machinery', 'a bank of cogitator cabinets with glowing green screens and brass valves'),
  P('auspex', 'Auspex station', 'Machines', 1, 1, 'machinery', 'an auspex sensor console with a round green scope screen'),
  P('vox', 'Vox-caster array', 'Machines', 1, 1, 'machinery', 'a vox-caster set with a horn speaker and dials'),
  P('alcove', 'Servitor alcove', 'Machines', 1, 1, 'machinery', 'a servitor maintenance alcove, a slumped servitor wired into it'),
  P('generator', 'Plasma generator', 'Machines', 2, 2, 'machinery', 'a plasma generator with a glowing blue core under a grille'),
  P('conduit', 'Conduit run', 'Machines', 3, 0.5, 'low', 'a run of thick parallel pipes and cables lying on the deck'),
  P('spool', 'Cable spool', 'Machines', 1, 1, 'low', 'a large wooden cable spool wound with heavy black cable'),
  P('shrine', 'Machine shrine', 'Machines', 1, 1, 'machinery', 'a small machine shrine: a brass cog altar with incense and candles'),
  // Stores and quarters.
  P('ammo', 'Ammunition crate', 'Stores and quarters', 1, 0.7, 'low', 'an olive-drab ammunition crate with stencilled markings and rope handles'),
  P('container', 'Cargo container', 'Stores and quarters', 3, 1.5, 'crates', 'a ribbed steel cargo container, scuffed and rust-streaked'),
  P('drums', 'Fuel drums', 'Stores and quarters', 1, 1, 'crates', 'four oil drums standing together, hazard markings on their lids'),
  P('sandbags', 'Sandbag wall', 'Stores and quarters', 2, 0.6, 'low', 'a low curved wall of stacked sandbags'),
  P('rack', 'Weapon rack', 'Stores and quarters', 2, 0.5, 'low', 'a wall rack of lasguns standing upright in a row'),
  P('lockers', 'Locker row', 'Stores and quarters', 2, 0.6, 'crates', 'a row of tall dented steel lockers'),
  P('bunk', 'Bunk', 'Stores and quarters', 2, 1, 'crates', 'a steel-framed bunk with a grey blanket and a footlocker'),
  P('table', 'Mess table', 'Stores and quarters', 2, 1.6, 'low', 'a steel mess table with a bench along each side, tin cups on it'),
  P('medslab', 'Medicae slab', 'Stores and quarters', 2, 1, 'low', 'a medicae operating slab with an overhead surgical arm and tubes'),
  P('planter', 'Hydroponics tray', 'Stores and quarters', 2, 1, 'low', 'a hydroponics tray of pale green plants under a grow-lamp rail'),
  // What a fight leaves.
  P('rubble', 'Rubble', 'Debris', 1.5, 1.5, 'low', 'a heap of broken rockcrete and twisted rebar'),
  P('wreck', 'Wrecked servitor', 'Debris', 1, 1, null, 'a wrecked servitor lying broken on the floor, sparking cables'),
  P('skulls', 'Skull pile', 'Debris', 1, 1, null, 'a small heap of old yellowed skulls'),
  P('candles', 'Votive candles', 'Debris', 1, 1, null, 'a cluster of melted votive candles, lit, with wax pooled round them'),
  P('carpet', 'Carpet runner', 'Debris', 1, 3, null, 'a long worn crimson carpet runner with a gold border'),
  P('grate', 'Floor grate', 'Debris', 1, 1, null, 'a square iron floor grate over a dark drain')
];
export const propTypeById = (id) => PROP_TYPES.find((t) => t.id === id) || null;
export const PROP_GROUPS = [...new Set(PROP_TYPES.map((t) => t.group))];

/* The painted sheets: sixteen props each, in this order, cut by position. */
export const PROP_SHEETS = [PROP_TYPES.slice(0, 16).map((t) => t.id), PROP_TYPES.slice(16, 32).map((t) => t.id)];

const snap = (v, step) => Math.round(v / step) * step;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/* A prop as stored, checked: a known kind, a centre on the grid snapped to
   the quarter square, a turn snapped to 15 degrees in 0..345, a size from
   half to three snapped to the quarter, and an id. */
export function readProp(v, cols = 500, rows = 500) {
  if (!v || typeof v !== 'object') return null;
  const t = propTypeById(v.type);
  const x = Number(v.x), y = Number(v.y);
  if (!t || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  const rot = ((Math.round((Number(v.rot) || 0) / PROP_TURN) * PROP_TURN) % 360 + 360) % 360;
  const scale = clamp(snap(Number(v.scale) || 1, 0.25), PROP_SCALE_MIN, PROP_SCALE_MAX);
  const id = typeof v.id === 'string' && /^[A-Za-z0-9_-]{1,24}$/.test(v.id) ? v.id : null;
  return {
    id: id || `p${Math.round(x * 4)}_${Math.round(y * 4)}_${t.id}`,
    type: t.id,
    x: clamp(snap(x, PROP_STEP), 0, cols),
    y: clamp(snap(y, PROP_STEP), 0, rows),
    rot, scale,
    // Laid by deckplaces.js as a room's landmark: laid again, it is taken up.
    ...(v.landmark === true ? { landmark: true } : {})
  };
}

/* Read once per list: the same list read again comes back as the same array,
   so everything remembered against it (the cover, the sight lines) holds. */
const READ = new WeakMap();
const CLEAN = new WeakSet();
const NONE = Object.freeze([]);
export function readProps(list, cols, rows) {
  if (!Array.isArray(list) || !list.length) return NONE;
  if (CLEAN.has(list)) return list;
  const hit = READ.get(list);
  if (hit && hit.cols === cols && hit.rows === rows) return hit.out;
  const out = readPropsOnce(list, cols, rows);
  CLEAN.add(out);
  READ.set(list, { cols, rows, out });
  return out;
}

function readPropsOnce(list, cols, rows) {
  const seen = new Set();
  const out = [];
  for (const v of list.slice(0, MAX_PROPS)) {
    const p = readProp(v, cols, rows);
    if (!p) continue;
    // Two props with one id would be moved and deleted together.
    let id = p.id, n = 1;
    while (seen.has(id)) id = `${p.id}-${n++}`;
    seen.add(id);
    out.push(id === p.id ? p : { ...p, id });
  }
  return out;
}

let made = 0;
export const newPropId = () => `p${Date.now().toString(36)}${(made++).toString(36)}`.slice(0, 24);

/* The corners of a prop's footprint, in squares. */
export function propCorners(p) {
  const t = propTypeById(p.type);
  if (!t) return [];
  const hw = (t.w * p.scale) / 2, hh = (t.h * p.scale) / 2;
  const a = (p.rot * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  return [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([lx, ly]) => ({ x: p.x + lx * c - ly * s, y: p.y + lx * s + ly * c }));
}

/* Is a point inside the prop? */
export function propHits(p, pt) {
  const t = propTypeById(p.type);
  if (!t) return false;
  const a = (-p.rot * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  const dx = pt.x - p.x, dy = pt.y - p.y;
  const lx = dx * c - dy * s, ly = dx * s + dy * c;
  return Math.abs(lx) <= (t.w * p.scale) / 2 && Math.abs(ly) <= (t.h * p.scale) / 2;
}

/* The squares a prop stands on: those whose centre it covers, and at least
   the square its own centre is in, so a small prop still stands somewhere. */
export function propSquares(p) {
  const corners = propCorners(p);
  if (!corners.length) return [];
  const xs = corners.map((q) => q.x), ys = corners.map((q) => q.y);
  const out = [];
  for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) {
    for (let x = Math.floor(Math.min(...xs)); x <= Math.ceil(Math.max(...xs)); x++) {
      if (propHits(p, { x: x + 0.5, y: y + 0.5 })) out.push(`${x},${y}`);
    }
  }
  const own = `${Math.floor(p.x)},${Math.floor(p.y)}`;
  if (!out.includes(own) && p.x >= 0 && p.y >= 0) out.push(own);
  return out;
}

// Which cover is the better: the one with more Armour Points.
const RANK = { low: 4, tank: 6, crates: 8, machinery: 12, pillar: 16 };

/* The cover the props give, square by square: { 'x,y': coverId }. Where two
   props share a square the sturdier counts. Remembered by the list. */
const COVER_CACHE = new WeakMap();
export function propCover(props) {
  if (!Array.isArray(props) || !props.length) return EMPTY;
  const hit = COVER_CACHE.get(props);
  if (hit) return hit;
  const out = {};
  for (const p of props) {
    const t = propTypeById(p.type);
    if (!t || !t.cover) continue;
    for (const k of propSquares(p)) {
      if (!out[k] || (RANK[t.cover] || 0) > (RANK[out[k]] || 0)) out[k] = t.cover;
    }
  }
  COVER_CACHE.set(props, out);
  return out;
}
const EMPTY = Object.freeze({});

/* The topmost prop under a point (the last laid is drawn on top), or null. */
export function propAt(props, pt) {
  for (let i = (props || []).length - 1; i >= 0; i--) if (propHits(props[i], pt)) return props[i];
  return null;
}

/* TURNING AND COPYING THE DECK. `at` maps a square to where it goes (as
   rotateMap's does, in whole squares); a prop's centre goes where the point
   goes, and it turns with the deck. */
export function turnProps(props, t, pointAt) {
  return (props || []).map((p) => {
    const q = pointAt(p.x, p.y);
    return { ...p, x: q.x, y: q.y, rot: (((p.rot + 90 * t) % 360) + 360) % 360 };
  });
}

// A prop mirrored east to west (flipX) or north to south (flipY) about a
// line at `about`, as a deck copy flipped at its seam is.
export function mirrorProp(p, { flipX = false, flipY = false, aboutX = 0, aboutY = 0 }) {
  let { x, y, rot } = p;
  if (flipX) { x = 2 * aboutX - x; rot = (360 - rot) % 360; }
  if (flipY) { y = 2 * aboutY - y; rot = (360 - rot) % 360; }
  return { ...p, x, y, rot };
}
