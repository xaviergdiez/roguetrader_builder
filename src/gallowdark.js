/* GALLOWDARK LAYOUTS: Squad Games' Gallowdark Map Pack, as decks.

   Kill Team's Gallowdark is the inside of a space hulk built from a few
   pieces on a board of 7 x 6 floor tiles: long walls (two tiles) and short
   walls (one), some with a hatchway, pillars where they meet, and, since
   Killzone: Tomb World, breach points. Squad Games' pack lays thirteen
   boards with them: 1 to 8 on plain Gallowdark, 9 to 13 Gallowdark+, which
   adds teleport pads and light terrain (barrels).

   On the battle map a tile is 4 x 4 squares (a square is 25 mm, a tile
   about 100 mm), so a board is 28 x 24. Every square is deck. The pieces:

     wall        thin walls along the tile edge (battlemap.js walls)
     hatchway    a two-square hatch, shut, centred on its tile edge, in the
                 wall (a door against a partition stands in it)
     breach      a two-square breach point the same way: a wall until blown
     objective   an objective marker
     teleport    a pair of teleport pads
     barrels     light terrain: low cover, shot over
     drop zones  named areas: A (blue) where the party comes aboard, B
                 (orange) where the opposition starts; the start flag in A

   Read off the pack's pages, a tile edge at a time: `h<i>,<j>` is the edge
   along the top of tile row j from column i to i+1, `v<i>,<j>` the edge down
   the left of column i from row j to j+1; a hatchway's + or - is the side of
   the wall its mark is drawn on. Points are in tiles from the board's top
   left.

   LICENCE. Squad Games' maps are CC BY 4.0: free to share and adapt, with
   the credit below shown in every use, apps included, and never removed or
   altered. Every deck made here carries it (map.credit, drawn on the deck).

   Pure: see gallowdark.check.mjs. */
import { cellKey } from './battlemap.js';

export const GALLOWDARK_CREDIT = 'Designed by Squad-Games \u2013 www.squad-games.net';
export const GALLOWDARK_SOURCE = 'https://www.squad-games.net/downloads';
export const TILE = 4;
export const BOARD = { cols: 7, rows: 6 };

export const GALLOWDARK_LAYOUTS = [
  { n: 1, plus: false, a: 'top', b: 'bottom',
    walls: 'h2,1 h3,1 h0,2 h4,2 h5,2 h1,3 h3,3 h6,3 h0,4 h4,4 h5,4 h2,5 h3,5 v4,1 v1,2 v4,2 v6,2 v1,3 v4,3 v6,3 v4,4',
    hatches: 'h0,2- h0,4+ h1,3+ h5,2- h5,4+ v4,1+ v4,3- v4,4+ v6,2+',
    breach: 'h3,3',
    objectives: [[5.0, 2.5], [0.5, 3.0], [2.5, 3.5]], teleports: [], barrels: [] },
  { n: 2, plus: false, a: 'top', b: 'bottom',
    walls: 'h3,1 h0,2 h1,2 h2,2 h5,2 h6,2 h4,3 h2,4 h3,4 h5,4 h6,4 h1,5 h2,5 h4,5 v3,1 v2,2 v5,2 v2,3 v4,3 v5,3 v2,4 v5,4',
    hatches: 'h0,2+ h2,4- h5,4- h6,2- h6,4+ v2,2- v3,1- v4,3- v5,2- v5,3+',
    breach: 'h4,3 v2,4',
    objectives: [[6.5, 2.5], [3.5, 3.0], [1.0, 3.5]], teleports: [], barrels: [] },
  { n: 3, plus: false, a: 'top', b: 'bottom',
    walls: 'h2,1 h3,1 h0,2 h1,2 h2,2 h5,3 h6,3 h3,4 h4,4 h5,4 h6,4 h0,5 h1,5 h2,5 v5,1 v3,2 v5,2 v3,3 v5,3 v3,4',
    hatches: 'h0,2- h0,5+ h2,2- h2,5+ h3,4+ h6,3+ h6,4+ v3,3+ v5,2+ v5,3-',
    breach: '',
    objectives: [[6.0, 2.0], [4.0, 3.0], [1.0, 4.0]], teleports: [], barrels: [] },
  { n: 4, plus: false, a: 'top', b: 'bottom',
    walls: 'h2,1 h3,1 h1,2 h2,2 h3,2 h4,2 h6,2 h0,3 h2,4 h3,4 h4,4 h6,4 h0,5 h1,5 h3,5 h4,5 v6,1 v1,2 v3,2 v5,2 v3,3 v5,3 v2,4 v6,4',
    hatches: 'h0,5+ h2,2- h3,4- h4,2- h6,2- h6,4+ v1,2+ v2,4-',
    breach: 'h0,3 h2,4',
    objectives: [[5.5, 2.5], [4.0, 3.0], [1.5, 3.5]], teleports: [], barrels: [] },
  { n: 5, plus: false, a: 'top', b: 'bottom',
    walls: 'h1,1 h2,1 h3,1 h5,1 h6,1 h0,3 h3,3 h4,3 h5,3 h0,4 h1,4 h4,4 h2,5 h3,5 h6,5 v1,1 v3,1 v1,2 v3,2 v6,2 v4,3 v6,3 v2,4 v4,4',
    hatches: 'h0,4+ h1,1- h3,5- v3,1- v4,3+',
    breach: 'h0,3 h3,3 h5,3 v2,4',
    objectives: [[5.0, 2.0], [2.0, 3.0], [5.0, 4.0]], teleports: [], barrels: [] },
  { n: 6, plus: false, a: 'right', b: 'left',
    walls: 'h1,2 h2,2 h3,2 h4,2 h3,4 h4,4 v1,0 v5,0 v1,1 v5,1 v4,2 v6,2 v2,3 v4,3 v6,3 v2,4 v3,4 v5,4 v3,5 v5,5',
    hatches: 'h1,2+ h3,2+ h3,4- h4,2- h4,4+ v1,0- v3,5- v4,2+ v5,0+ v5,5+',
    breach: '',
    objectives: [[3.0, 1.0], [3.5, 3.0], [4.0, 5.0]], teleports: [], barrels: [] },
  { n: 7, plus: false, a: 'right', b: 'left',
    walls: 'h2,1 h3,1 h2,2 h3,2 h4,2 h2,3 h3,5 h4,5 h5,5 v4,0 v2,1 v6,1 v2,2 v5,2 v6,2 v1,3 v3,3 v5,3 v1,4 v5,4 v3,5',
    hatches: 'h2,2+ h3,1+ h3,5- h4,2- v2,1- v3,3- v3,5- v4,0+ v5,3-',
    breach: '',
    objectives: [[3.0, 0.5], [3.5, 3.0], [4.0, 5.5]], teleports: [], barrels: [] },
  { n: 8, plus: false, a: 'right', b: 'left',
    walls: 'h2,1 h3,1 h2,2 h3,2 h4,2 h2,4 h3,4 h4,4 h1,5 h2,5 h4,5 h5,5 v2,0 v4,0 v2,1 v5,1 v3,2 v5,2 v3,3 v5,3 v2,4 v4,4 v3,5 v6,5',
    hatches: 'h3,1+ h4,2+ h5,5- v3,3+ v3,5- v4,0+ v6,5+',
    breach: 'h2,4 v2,0 v4,4 v5,3',
    objectives: [[3.0, 0.5], [3.5, 3.0], [4.5, 5.5]], teleports: [], barrels: [] },
  { n: 9, plus: true, a: 'top', b: 'bottom',
    walls: 'h2,1 h3,1 h0,2 h4,2 h5,2 h1,3 h3,3 h6,3 h0,4 h4,4 h5,4 h2,5 h3,5 v4,1 v1,2 v4,2 v6,2 v1,3 v4,3 v6,3 v4,4',
    hatches: 'h0,2- h0,4+ h5,2- h5,4+ v4,1+ v4,3- v4,4+ v6,2+',
    breach: 'h1,3 h3,3 h6,3',
    objectives: [[5.0, 2.5], [0.5, 3.0], [2.5, 3.5]], teleports: [], barrels: [[6.0, 1.25, 4], [3.0, 2.0, 6], [3.25, 4.25, 4], [6.25, 4.75, 4]] },
  { n: 10, plus: true, a: 'top', b: 'bottom',
    walls: 'h2,1 h3,1 h0,2 h1,2 h2,2 h5,3 h6,3 h3,4 h4,4 h5,4 h6,4 h0,5 h1,5 h2,5 v5,1 v3,2 v5,2 v3,3 v5,3 v3,4',
    hatches: 'h2,2- h2,5+ h6,3+ h6,4+ v3,3+ v5,2+',
    breach: 'h0,2 h0,5 h3,4 v5,3',
    objectives: [[6.0, 2.0], [4.0, 3.0], [1.0, 4.0]], teleports: [[1.5, 2.5], [5.5, 3.5]], barrels: [[4.0, 2.0, 7], [6.5, 2.0, 4], [1.75, 3.0, 4], [1.75, 4.25, 7]] },
  { n: 11, plus: true, a: 'right', b: 'left',
    walls: 'h2,1 h3,1 h2,2 h3,2 h4,2 h2,3 h3,5 h4,5 h5,5 v4,0 v2,1 v3,1 v6,1 v2,2 v5,2 v6,2 v1,3 v3,3 v5,3 v1,4 v5,4 v3,5',
    hatches: 'h2,2+ h3,1+ h3,5- h4,2- v2,1- v3,3- v5,3-',
    breach: 'h2,3 v3,5 v4,0 v5,4',
    objectives: [[3.0, 0.5], [3.5, 3.0], [4.0, 5.5]], teleports: [[3.0, 1.5], [4.5, 4.5]], barrels: [[5.25, 1.0, 7], [2.0, 4.25, 7]] },
  { n: 12, plus: true, a: 'right', b: 'left',
    walls: 'h1,1 h2,1 h3,1 h1,3 h2,3 h4,3 h5,3 h3,5 h4,5 h5,5 v2,0 v4,0 v1,1 v4,1 v1,2 v3,2 v4,2 v6,2 v3,3 v4,3 v6,3 v3,4 v6,4 v3,5',
    hatches: 'h2,3+ h3,5+ v1,1- v3,5- v4,0+ v6,4+',
    breach: 'h3,1 v2,0 v3,2 v4,2',
    objectives: [[3.0, 0.5], [3.5, 3.0], [4.0, 5.5]], teleports: [[2.0, 2.0], [4.5, 3.5]], barrels: [[5.5, 0.75, 4], [5.0, 2.0, 7], [1.25, 4.75, 7], [4.0, 6.0, 4]] },
  { n: 13, plus: true, a: 'right', b: 'left',
    walls: 'h2,1 h3,1 h1,2 h4,2 h1,4 h2,4 h3,4 h4,4 h5,4 v2,0 v5,0 v2,1 v4,1 v6,1 v1,2 v5,2 v6,2 v1,3 v5,3 v3,4 v6,4 v3,5 v6,5',
    hatches: 'v1,3+ v2,0+ v3,4- v5,0- v6,5-',
    breach: 'h1,2 h3,4 v4,1 v5,3',
    objectives: [[3.0, 0.5], [3.5, 3.0], [4.0, 5.5]], teleports: [[2.5, 1.5], [5.5, 4.5]], barrels: [[4.25, 2.5, 4], [2.5, 2.75, 7], [1.25, 5.5, 4], [5.0, 5.75, 7]] },
];

export const gallowdarkName = (n) => {
  const l = GALLOWDARK_LAYOUTS.find((x) => x.n === n);
  return l ? `Gallowdark${l.plus ? '+' : ''} #${n}` : '';
};

const edgeOf = (s) => {
  const m = /^([hv])(\d+),(\d+)([+-])?$/.exec(s);
  return m ? { o: m[1], i: Number(m[2]), j: Number(m[3]), side: m[4] === '-' ? -1 : 1 } : null;
};
const list = (s) => (s ? s.split(/\s+/).map(edgeOf).filter(Boolean) : []);

/* The two squares of a tile edge's middle, on one side of it: where a
   hatchway or a breach point stands. */
function doorSquares(e, cols, rows) {
  const out = [];
  for (const k of [1, 2]) {
    if (e.o === 'h') {
      const y = e.side > 0 ? e.j * TILE : e.j * TILE - 1;
      out.push([e.i * TILE + k, Math.max(0, Math.min(rows - 1, y))]);
    } else {
      const x = e.side > 0 ? e.i * TILE : e.i * TILE - 1;
      out.push([Math.max(0, Math.min(cols - 1, x)), e.j * TILE + k]);
    }
  }
  return out;
}

// The square nearest a point given in tiles, clamped onto the board.
const square = (u, v, cols, rows) => [
  Math.max(0, Math.min(cols - 1, Math.round(u * TILE - 0.5))),
  Math.max(0, Math.min(rows - 1, Math.round(v * TILE - 0.5)))
];

function zoneCells(side, cols, rows) {
  const out = [];
  for (let x = 0; x < cols; x++) for (let y = 0; y < rows; y++) {
    if ((side === 'top' && y < TILE) || (side === 'bottom' && y >= rows - TILE)
      || (side === 'left' && x < TILE) || (side === 'right' && x >= cols - TILE)) out.push(cellKey(x, y));
  }
  return out;
}

/* A layout as a deck: what to write onto the map (the caller keeps the
   ground, the grid's calibration and the rest). Null for a number the pack
   does not have. */
export function gallowdarkDeck(n) {
  const l = GALLOWDARK_LAYOUTS.find((x) => x.n === n);
  if (!l) return null;
  const cols = BOARD.cols * TILE, rows = BOARD.rows * TILE;
  const floor = {};
  for (let x = 0; x < cols; x++) for (let y = 0; y < rows; y++) floor[cellKey(x, y)] = true;

  // Walls along tile edges inside the board (the board's own edge is the
  // edge of the deck, and needs none).
  const walls = {};
  const wall = (x, y, bit) => { const k = cellKey(x, y); walls[k] = (walls[k] || 0) | bit; };
  for (const e of list(l.walls)) {
    if (e.o === 'h') {
      if (e.j <= 0 || e.j >= BOARD.rows) continue;
      for (let x = e.i * TILE; x < (e.i + 1) * TILE; x++) wall(x, e.j * TILE - 1, 2);
    } else {
      if (e.i <= 0 || e.i >= BOARD.cols) continue;
      for (let y = e.j * TILE; y < (e.j + 1) * TILE; y++) wall(e.i * TILE - 1, y, 1);
    }
  }

  const doors = {};
  for (const e of list(l.hatches)) {
    for (const [x, y] of doorSquares(e, cols, rows)) doors[cellKey(x, y)] = { kind: 'hatch', state: 'closed' };
  }
  for (const e of list(l.breach)) {
    for (const [x, y] of doorSquares(e, cols, rows)) doors[cellKey(x, y)] = { kind: 'breach', state: 'closed' };
  }

  // A square for a marker: the nearest one off the doors and off anything
  // already laid, looking outward a ring at a time.
  const taken = new Set(Object.keys(doors));
  const free = (x0, y0) => {
    for (let r = 0; r < 4; r++) {
      for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const x = x0 + dx, y = y0 + dy;
        if (x < 0 || y < 0 || x >= cols || y >= rows) continue;
        const k = cellKey(x, y);
        if (!taken.has(k)) { taken.add(k); return k; }
      }
    }
    return null;
  };
  const markers = {};
  l.objectives.forEach(([u, v], i) => {
    const k = free(...square(u, v, cols, rows));
    if (k) markers[k] = { type: 'objective', label: `Objective ${i + 1}` };
  });
  if (l.teleports.length === 2) {
    for (const [u, v] of l.teleports) {
      const k = free(...square(u, v, cols, rows));
      if (k) markers[k] = { type: 'teleport', label: 'Teleport pad', pair: 't1' };
    }
  }
  // Barrels: a cluster of four is two squares of low cover, of six or more
  // a block of four.
  const cover = {};
  for (const [u, v, count] of l.barrels) {
    const [x, y] = square(u, v, cols, rows);
    const cells = count >= 6 ? [[0, 0], [1, 0], [0, 1], [1, 1]] : [[0, 0], [1, 0]];
    for (const [dx, dy] of cells) {
      const cx = Math.min(cols - 1, x + dx), cy = Math.min(rows - 1, y + dy);
      const k = cellKey(cx, cy);
      if (taken.has(k)) continue;
      taken.add(k);
      cover[k] = 'low';
    }
  }

  const aCells = zoneCells(l.a, cols, rows), bCells = zoneCells(l.b, cols, rows);
  const credit = GALLOWDARK_CREDIT;
  const areas = [
    { id: `agd${n}a`, name: 'Drop zone A', colour: 'blue', show: true, cells: aCells,
      note: `Player A\u2019s drop zone on the board: where the party comes aboard. ${credit}.` },
    { id: `agd${n}b`, name: 'Drop zone B', colour: 'orange', show: true, cells: bCells,
      note: `Player B\u2019s drop zone: where the opposition starts. ${credit}.` }
  ];
  // The start: the middle of drop zone A, off anything laid there.
  const mid = (cells) => {
    const xs = cells.map((k) => Number(k.split(',')[0])), ys = cells.map((k) => Number(k.split(',')[1]));
    return [Math.round((Math.min(...xs) + Math.max(...xs)) / 2), Math.round((Math.min(...ys) + Math.max(...ys)) / 2)];
  };
  const sk = free(...mid(aCells));
  const [sx, sy] = sk.split(',').map(Number);
  return {
    cols, rows, floor, walls, doors, markers, cover, areas,
    start: { x: sx, y: sy },
    credit,
    name: gallowdarkName(n)
  };
}
