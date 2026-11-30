/* FINDING THE WALLS IN A PICTURE: a battle map from another program laid
   under the grid (the picture floor) read into the deck's own floor, thin
   walls and doors, so the fog, sight, lamps and cover work over it.

   Done here in the browser, from the picture's own pixels, and so free and
   instant; nothing is sent anywhere. Most battle maps draw the same way: open
   floor in mid tones with texture in it, and walls as dark bands or as the
   black of nothing beyond them. So:

   - each square is looked at across its middle: its brightness, and how much
     its brightness varies. A square much darker than the deck's floor and
     flat is not floor (a wall drawn thick enough to fill it, or the void);
   - between two floor squares, a band along their shared edge much darker
     than both is a thin wall;
   - optionally, a one-square gap in a straight wall line is a doorway, and
     gets a door standing on that edge.

   The split between dark and light is found from the picture itself (Otsu's
   method over the squares' brightness), so a dim map and a bright one are
   read alike. The GM checks the result and corrects it with the usual tools;
   undo puts the deck back.

   Pure: the caller hands in the picture as brightness per pixel. See
   picwalls.check.mjs. */

import { cellKey, WALL_EAST, WALL_SOUTH } from './battlemap.js';

// Brightness, 0..255, of RGBA bytes.
export function lumaOf(rgba, w, h) {
  const out = new Float32Array(w * h);
  for (let i = 0, j = 0; i < out.length; i++, j += 4) out[i] = 0.299 * rgba[j] + 0.587 * rgba[j + 1] + 0.114 * rgba[j + 2];
  return out;
}

// The brightness that best splits a set of values into dark and light.
export function otsu(values) {
  const hist = new Array(256).fill(0);
  for (const v of values) hist[Math.max(0, Math.min(255, Math.round(v)))]++;
  const total = values.length;
  if (!total) return 128;
  let sum = 0;
  for (let i = 0; i < 256; i++) sum += i * hist[i];
  let sumB = 0, wB = 0, best = 0, at = 128;
  for (let t = 0; t < 256; t++) {
    wB += hist[t];
    if (!wB) continue;
    const wF = total - wB;
    if (!wF) break;
    sumB += t * hist[t];
    const mB = sumB / wB, mF = (sum - sumB) / wF;
    const between = wB * wF * (mB - mF) * (mB - mF);
    if (between > best) { best = between; at = t; }
  }
  return at;
}

function stats(luma, W, x0, y0, x1, y1) {
  let s = 0, s2 = 0, n = 0;
  for (let y = Math.max(0, Math.floor(y0)); y < Math.ceil(y1); y++) {
    for (let x = Math.max(0, Math.floor(x0)); x < Math.ceil(x1); x++) {
      const v = luma[y * W + x];
      if (v === undefined) continue;
      s += v; s2 += v * v; n++;
    }
  }
  if (!n) return { mean: 0, sd: 0 };
  const mean = s / n;
  return { mean, sd: Math.sqrt(Math.max(0, s2 / n - mean * mean)) };
}

/* luma: brightness per pixel of the picture region, W by H pixels, covering
   `cols` by `rows` squares exactly from the top left (at `x0`, `y0` on the
   deck's grid). Returns { floor, walls, doors, notes }. */
export function readPictureWalls({ luma, W, H, cols, rows, x0 = 0, y0 = 0, doorsInGaps = true }) {
  const sx = W / cols, sy = H / rows;
  const sq = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      // The middle of the square, where furniture and wall edges matter least.
      sq.push(stats(luma, W, (x + 0.2) * sx, (y + 0.2) * sy, (x + 0.8) * sx, (y + 0.8) * sy));
    }
  }
  const at = (x, y) => sq[y * cols + x];
  const split = otsu(sq.map((s) => s.mean));
  // The floor's own brightness: the median of the squares on the light side.
  const light = sq.map((s) => s.mean).filter((v) => v > split).sort((a, b) => a - b);
  const floorLevel = light.length ? light[Math.floor(light.length / 2)] : split;
  const isFloor = (s) => s.mean > split || (s.mean > floorLevel * 0.6 && s.sd > 18);
  let grid = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) grid.push(isFloor(at(x, y)));
  /* Tidied once: a dark square with floor on all four sides is a dark
     patch of floor (a shadow, a stain, a dark plate), and a lone light square
     with no floor beside it is a lamp or a symbol in a wall. */
  const g = (x, y) => x >= 0 && y >= 0 && x < cols && y < rows && grid[y * cols + x];
  grid = grid.map((v, i) => {
    const x = i % cols, y = Math.floor(i / cols);
    const n = (g(x - 1, y) ? 1 : 0) + (g(x + 1, y) ? 1 : 0) + (g(x, y - 1) ? 1 : 0) + (g(x, y + 1) ? 1 : 0);
    return v ? n > 0 : n === 4;
  });
  const floor = {};
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if (grid[y * cols + x]) floor[cellKey(x0 + x, y0 + y)] = true;

  // Thin walls: a dark band along the shared edge of two floor squares.
  const walls = {};
  const band = Math.max(1, Math.min(sx, sy) * 0.12);
  const edgeDark = (e, a, b) => e < Math.min(a, b) * 0.55 && e < split;
  const wallE = new Set(), wallS = new Set();
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (!floor[cellKey(x0 + x, y0 + y)]) continue;
      if (x + 1 < cols && floor[cellKey(x0 + x + 1, y0 + y)]) {
        const ex = (x + 1) * sx;
        const e = stats(luma, W, ex - band, (y + 0.15) * sy, ex + band, (y + 0.85) * sy).mean;
        if (edgeDark(e, at(x, y).mean, at(x + 1, y).mean)) wallE.add(`${x},${y}`);
      }
      if (y + 1 < rows && floor[cellKey(x0 + x, y0 + y + 1)]) {
        const ey = (y + 1) * sy;
        const e = stats(luma, W, (x + 0.15) * sx, ey - band, (x + 0.85) * sx, ey + band).mean;
        if (edgeDark(e, at(x, y).mean, at(x, y + 1).mean)) wallS.add(`${x},${y}`);
      }
    }
  }

  /* Doorways: a one-square gap in a straight wall line, with wall (or no
     floor) on both sides of it along the line. The door stands on that edge
     of the square before it. */
  const doors = {};
  if (doorsInGaps) {
    const solidE = (x, y) => y < 0 || y >= rows || wallE.has(`${x},${y}`)
      || !floor[cellKey(x0 + x, y0 + y)] || !floor[cellKey(x0 + x + 1, y0 + y)];
    const solidS = (x, y) => x < 0 || x >= cols || wallS.has(`${x},${y}`)
      || !floor[cellKey(x0 + x, y0 + y)] || !floor[cellKey(x0 + x, y0 + y + 1)];
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const k = cellKey(x0 + x, y0 + y);
        if (!floor[k]) continue;
        if (x + 1 < cols && floor[cellKey(x0 + x + 1, y0 + y)] && !wallE.has(`${x},${y}`)
          && wallE.has(`${x},${y - 1}`) && wallE.has(`${x},${y + 1}`) && solidE(x, y - 1) && solidE(x, y + 1)) {
          doors[k] = { kind: 'bulkhead', state: 'closed', edge: 'e' };
        }
        if (y + 1 < rows && floor[cellKey(x0 + x, y0 + y + 1)] && !wallS.has(`${x},${y}`)
          && wallS.has(`${x - 1},${y}`) && wallS.has(`${x + 1},${y}`) && solidS(x - 1, y) && solidS(x + 1, y)) {
          if (!doors[k]) doors[k] = { kind: 'bulkhead', state: 'closed', edge: 's' };
        }
      }
    }
  }
  /* And a doorway through a wall drawn a square thick: a floor square with
     no floor either side of it along one axis and floor both ways along the
     other, where the squares it joins are not pinched the same way (which
     would make it a corridor, not a doorway). A door across that square. */
  if (doorsInGaps) {
    const f = (x, y) => x >= 0 && y >= 0 && x < cols && y < rows && Boolean(floor[cellKey(x0 + x, y0 + y)]);
    const pinchedX = (x, y) => f(x, y) && !f(x - 1, y) && !f(x + 1, y);
    const pinchedY = (x, y) => f(x, y) && !f(x, y - 1) && !f(x, y + 1);
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const k = cellKey(x0 + x, y0 + y);
        if (doors[k]) continue;
        if (pinchedX(x, y) && f(x, y - 1) && f(x, y + 1) && !pinchedX(x, y - 1) && !pinchedX(x, y + 1)) doors[k] = { kind: 'bulkhead', state: 'closed' };
        else if (pinchedY(x, y) && f(x - 1, y) && f(x + 1, y) && !pinchedY(x - 1, y) && !pinchedY(x + 1, y)) doors[k] = { kind: 'bulkhead', state: 'closed' };
      }
    }
  }
  for (const k of wallE) { const [x, y] = k.split(',').map(Number); const ck = cellKey(x0 + x, y0 + y); walls[ck] = (walls[ck] || 0) | WALL_EAST; }
  for (const k of wallS) { const [x, y] = k.split(',').map(Number); const ck = cellKey(x0 + x, y0 + y); walls[ck] = (walls[ck] || 0) | WALL_SOUTH; }

  return {
    floor, walls, doors,
    notes: { squares: Object.keys(floor).length, of: cols * rows, walls: wallE.size + wallS.size, doors: Object.keys(doors).length, split: Math.round(split) }
  };
}
