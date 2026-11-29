/* How the battle map LOOKS, apart from what it is.

   battlemap.js says where the walls, doors and rooms are; BattleMap.jsx draws
   them. This module holds the pure decisions in between that the drawing
   needs and a test can check: what a wall is made of on a given ground, which
   sides of a square are partitions rather than hull, which room a square
   belongs to (so each room can lay its floor its own way round), and the soft
   noise that breaks up a tiled floor.

   WHY ANY OF IT. A floor here is one 1024px tile repeated. At a projector's
   ~34px a square that tile comes round every 30 squares, and on a big deck
   the eye finds the repeat before it finds the room. Walls were one steel
   grey on every ground, jungle and ice shelf included, and flat: no height,
   no shadow, so a deck read as a floor plan rather than a place. Everything
   here is about those two things, and none of it changes a rule.

   Pure. See maplook.check.mjs. */

import { cellKey, WALL_EAST, WALL_SOUTH } from './battlemap.js';

/* ------------------------------ wall looks ------------------------------
   Three colours per ground: the wall's body, the edge that catches the light
   (the map is lit from the top left, like nearly every printed battle map, so
   the eye reads height without being told), and the edge in shadow.

   The built-in grounds are chosen by eye against their own floors. A ship's
   deck keeps steel; the outdoor and organic grounds get what their walls
   would be made of. A ground the GM generated or uploaded has no entry, so
   its wall is read off its own floor colour: a darker, denser version of the
   ground, which is what a rock face or a hedge looks like next to the earth
   it stands in. */
export const STEEL = { wall: '#3e444f', light: '#66707e', dark: '#12151a' };

export const WALL_LOOKS = {
  space_hulk: STEEL,
  rogue_trader: { wall: '#3b362e', light: '#7a6a4c', dark: '#14110c' },
  genestealer_hive: { wall: '#36213d', light: '#624070', dark: '#14091a' },
  blackstone_fortress: { wall: '#18212c', light: '#34465a', dark: '#05080c' },
  tau_station: { wall: '#9aa4aa', light: '#d3dadd', dark: '#4a5359' },
  jungle: { wall: '#2a2b1b', light: '#55573a', dark: '#0f100a' },
  desert: { wall: '#664e33', light: '#9b7c55', dark: '#2b2014' },
  ice: { wall: '#5a7282', light: '#a9c0cd', dark: '#223039' },
  hive_city: { wall: '#43403a', light: '#6d685e', dark: '#1a1916' },
  command_deck: { wall: '#3a3d44', light: '#6a6f7a', dark: '#121418' },
  forge_sanctum: { wall: '#3d322c', light: '#73594a', dark: '#160f0c' },
  cogitator_vault: { wall: '#2f3a36', light: '#566a62', dark: '#0f1412' },
  enginarium: { wall: '#3a3631', light: '#6b6255', dark: '#14120f' },
  cargo_lanes: { wall: '#3f4146', light: '#6d717a', dark: '#141518' },
  hangar_bay: { wall: '#3c4045', light: '#6c737b', dark: '#131518' },
  lower_decks: { wall: '#38352f', light: '#625c50', dark: '#13120f' },
  medicae: { wall: '#6f767a', light: '#a9b1b5', dark: '#2c3134' },
};

const clampByte = (n) => Math.max(0, Math.min(255, Math.round(n)));
const toHex = (r, g, b) => '#' + [r, g, b].map((v) => clampByte(v).toString(16).padStart(2, '0')).join('');

export function parseHex(hex) {
  const m = typeof hex === 'string' && /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

/* A wall for a ground that has no entry above, read off its floor colour. */
export function wallLookFromFloor(fallback) {
  const c = parseHex(fallback);
  if (!c) return STEEL;
  const lum = (c.r + c.g + c.b) / 3;
  // A dark floor still needs a wall that reads against the void around it,
  // so the darkest grounds are lifted before they are shaded.
  const lift = lum < 40 ? 28 : 0;
  const base = { r: c.r * 0.62 + lift, g: c.g * 0.62 + lift, b: c.b * 0.62 + lift };
  return {
    wall: toHex(base.r, base.g, base.b),
    light: toHex(base.r * 1.55 + 18, base.g * 1.55 + 18, base.b * 1.55 + 18),
    dark: toHex(base.r * 0.35, base.g * 0.35, base.b * 0.35),
  };
}

export function wallLook(theme) {
  if (!theme) return STEEL;
  return WALL_LOOKS[theme.id] || wallLookFromFloor(theme.fallback);
}

/* ------------------------------ wall sides ------------------------------
   Which sides of a square are partitions (thin walls put up on a grid line
   between two squares of deck) rather than the edge of the deck. A
   partition is drawn thinner than a hull wall, so the shape of the ship
   reads from across the table before the rooms inside it do.

   Bits as in battlemap.js: N 1, E 2, S 4, W 8. Each thin wall is stored
   once, by the square west or north of it. */
export function thinSides(walls, x, y) {
  if (!walls) return 0;
  const at = (cx, cy) => walls[cellKey(cx, cy)] || 0;
  return ((at(x, y - 1) & WALL_SOUTH) ? 1 : 0)
    | ((at(x, y) & WALL_EAST) ? 2 : 0)
    | ((at(x, y) & WALL_SOUTH) ? 4 : 0)
    | ((at(x - 1, y) & WALL_EAST) ? 8 : 0);
}

/* ------------------------------ rooms ------------------------------
   Every square of deck, labelled with the room it is in: squares joined
   without crossing a partition, with a doorway as the boundary. A door
   square is a room of its own (its art covers it anyway).

   The label is the key of the room's first square in reading order, so it
   stays the same while a room keeps its top-left corner, however the rest of
   the deck changes. Used to give each room its own way round for the floor
   tile: a seamless tile turned or mirrored is still seamless, and the walls
   and doorways hide the joins between rooms. */
export function floorRooms(floor, doors = {}, walls = {}) {
  /* On flat arrays rather than string keys: it runs every time the floor
     changes, a deck can be 500 x 500, and the string version took most of a
     second there, which a GM painting a corridor would feel on every stroke. */
  const keys = Object.keys(floor || {}).filter((k) => floor[k]);
  if (!keys.length) return { size: 0, at: () => null, get: () => undefined };
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const xs = new Int32Array(keys.length), ys = new Int32Array(keys.length);
  keys.forEach((k, i) => {
    const c = k.indexOf(',');
    const x = +k.slice(0, c), y = +k.slice(c + 1);
    xs[i] = x; ys[i] = y;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  });
  const W = x1 - x0 + 1, H = y1 - y0 + 1;
  // 0 = not deck, 1 = deck, 2 = door.
  const kind = new Uint8Array(W * H);
  for (let i = 0; i < keys.length; i++) kind[(ys[i] - y0) * W + (xs[i] - x0)] = doors && doors[keys[i]] ? 2 : 1;
  // Thin walls as bits on the square that owns them (east 1, south 2).
  const wall = new Uint8Array(W * H);
  for (const k of Object.keys(walls || {})) {
    const c = k.indexOf(',');
    const x = +k.slice(0, c) - x0, y = +k.slice(c + 1) - y0;
    if (x >= 0 && y >= 0 && x < W && y < H) wall[y * W + x] = walls[k] & (WALL_EAST | WALL_SOUTH);
  }
  const label = new Int32Array(W * H).fill(-1);
  const stack = new Int32Array(W * H);
  // Reading order, so a room is labelled by its first square: top row first, then left to right.
  for (let i = 0; i < W * H; i++) {
    if (!kind[i] || label[i] !== -1) continue;
    label[i] = i;
    if (kind[i] === 2) continue;      // a door is a room of its own
    let top = 0;
    stack[top++] = i;
    while (top) {
      const j = stack[--top];
      const x = j % W, y = (j - x) / W;
      // north, east, south, west, each with the wall bit that would stop it
      if (y > 0) { const n = j - W; if (kind[n] === 1 && label[n] === -1 && !(wall[n] & WALL_SOUTH)) { label[n] = i; stack[top++] = n; } }
      if (x < W - 1) { const n = j + 1; if (kind[n] === 1 && label[n] === -1 && !(wall[j] & WALL_EAST)) { label[n] = i; stack[top++] = n; } }
      if (y < H - 1) { const n = j + W; if (kind[n] === 1 && label[n] === -1 && !(wall[j] & WALL_SOUTH)) { label[n] = i; stack[top++] = n; } }
      if (x > 0) { const n = j - 1; if (kind[n] === 1 && label[n] === -1 && !(wall[n] & WALL_EAST)) { label[n] = i; stack[top++] = n; } }
    }
  }
  const keyOf = (l) => `${x0 + (l % W)},${y0 + Math.floor(l / W)}`;
  const at = (x, y) => {
    const lx = x - x0, ly = y - y0;
    if (lx < 0 || ly < 0 || lx >= W || ly >= H) return null;
    const l = label[ly * W + lx];
    return l === -1 ? null : keyOf(l);
  };
  return {
    size: keys.length,
    at,
    get: (k) => { const c = k.indexOf(','); return at(+k.slice(0, c), +k.slice(c + 1)) || undefined; },
  };
}

/* FNV-1a, as mapgen.js seeds; any string to a 32-bit number. */
export function hash32(text) {
  let h = 0x811c9dc5;
  const s = String(text);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/* One of the eight ways a square tile can lie (four turns, mirrored or
   not), plus where the tile starts, for a room. `size` is the tile's side in
   map pixels. Returned as the six numbers of a 2D matrix: a, b, c, d, e, f. */
export function roomTileTransform(roomKey, groundId, size) {
  const h = hash32(`${groundId}|${roomKey}`);
  const turn = h & 3, flip = (h >> 2) & 1;
  const ox = ((h >>> 8) & 1023) / 1024 * size, oy = ((h >>> 18) & 1023) / 1024 * size;
  const cos = [1, 0, -1, 0][turn], sin = [0, 1, 0, -1][turn];
  const fx = flip ? -1 : 1;
  return [cos * fx, sin * fx, -sin, cos, ox, oy];
}

/* ------------------------------ grime ------------------------------
   Wrapping value noise: a size x size field that tiles seamlessly, smooth at
   the scale of `cells` lattice points across. Two of these at unrelated
   scales, laid as a faint darkening over the floor, give it the stains and
   wear of use and hide the floor tile's repeat, because the three periods
   only line up every few hundred squares. */
export function noiseTile(size, cells, seed = 1) {
  const n = Math.max(2, Math.floor(cells));
  let s = hash32('grime' + seed) || 1;
  const rand = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; };
  const lattice = Array.from({ length: n * n }, rand);
  const at = (i, j) => lattice[((j % n) + n) % n * n + ((i % n) + n) % n];
  const smooth = (t) => t * t * (3 - 2 * t);
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    const gy = (y / size) * n, j = Math.floor(gy), ty = smooth(gy - j);
    for (let x = 0; x < size; x++) {
      const gx = (x / size) * n, i = Math.floor(gx), tx = smooth(gx - i);
      const top = at(i, j) + (at(i + 1, j) - at(i, j)) * tx;
      const bot = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * tx;
      out[y * size + x] = top + (bot - top) * ty;
    }
  }
  return out;
}

/* How hard the grime is laid on a ground. A scrubbed bright deck (the T'au
   station, the medicae ward) is clean on purpose; the wash already says how
   bright a floor is, so the grime follows it. */
export function grimeStrength(theme) {
  const wash = theme && Number.isFinite(theme.wash) ? theme.wash : 0.25;
  // Kept faint: on a dark plate a heavy stain only muddies the floor, and the
  // point is to break the repeat, not to dim the deck.
  return Math.max(0.06, Math.min(0.14, wash * 0.5));
}
