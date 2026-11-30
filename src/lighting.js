/* Light and sight as geometry: what a point can see past the walls.

   Everything here is in squares, with (0, 0) the top left corner of the deck
   and a square's centre at (x + 0.5, y + 0.5). It knows nothing of decks:
   battlemap.js turns walls, doors and cover into segments and hands them in.

   visibilityPolygon is the shape a lamp lights and a viewer sees: rays cast
   from the point at every segment end (and a hair either side of it, so a ray
   can slip past a corner), each stopped at the nearest segment, the hits
   joined in angle order. Out to a radius, which is closed off as a polygon
   of its own so a lamp never lights past its reach.

   Pure: see lighting.check.mjs. */

const EPS = 1e-4;

// Where the ray from o along (dx, dy) first meets segment a-b, as the
// distance along the ray, or Infinity.
function rayHit(ox, oy, dx, dy, a, b) {
  const sx = b.x - a.x, sy = b.y - a.y;
  const den = dx * sy - dy * sx;
  if (Math.abs(den) < 1e-12) return Infinity;
  const t = ((a.x - ox) * sy - (a.y - oy) * sx) / den;
  const u = ((a.x - ox) * dy - (a.y - oy) * dx) / den;
  if (t < 0 || u < -1e-9 || u > 1 + 1e-9) return Infinity;
  return t;
}

// The segments that can matter to a point with this reach: those whose box
// meets the reach's box.
export function segmentsNear(segments, o, radius) {
  const x0 = o.x - radius, x1 = o.x + radius, y0 = o.y - radius, y1 = o.y + radius;
  return segments.filter(([a, b]) =>
    Math.max(a.x, b.x) >= x0 && Math.min(a.x, b.x) <= x1 && Math.max(a.y, b.y) >= y0 && Math.min(a.y, b.y) <= y1);
}

/* The polygon seen from `o` out to `radius`, as points in angle order.
   `sides` is how many sides the reach's own circle is drawn with. */
export function visibilityPolygon(segments, o, radius, { sides = 48 } = {}) {
  const near = segmentsNear(segments, o, radius);
  const angles = [];
  for (let i = 0; i < sides; i++) angles.push((i / sides) * Math.PI * 2 - Math.PI);
  for (const [a, b] of near) {
    for (const p of [a, b]) {
      if (Math.hypot(p.x - o.x, p.y - o.y) > radius + 1e-9) continue;
      const t = Math.atan2(p.y - o.y, p.x - o.x);
      angles.push(t - EPS, t, t + EPS);
    }
  }
  angles.sort((p, q) => p - q);
  const pts = [];
  let last = null;
  for (const t of angles) {
    if (last !== null && t - last < 1e-7) continue;
    last = t;
    const dx = Math.cos(t), dy = Math.sin(t);
    let best = radius;
    for (const [a, b] of near) {
      const d = rayHit(o.x, o.y, dx, dy, a, b);
      if (d < best) best = d;
    }
    pts.push({ x: o.x + dx * best, y: o.y + dy * best });
  }
  return pts;
}

// Is p inside the polygon? Even-odd, by a ray to the right.
export function insidePolygon(poly, p) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/* Unit grid edges joined into the longest lines they make. `h` holds the
   left ends ("x,y") of horizontal unit edges, `v` the top ends of vertical
   ones. A hull wall forty squares long comes out as one line, which is what
   a VTT wants and what keeps the ray casting above cheap. */
export function joinEdges(h, v) {
  const lines = [];
  const run = (set, horizontal) => {
    const byLine = new Map();
    for (const k of set) {
      const [x, y] = k.split(',').map(Number);
      const line = horizontal ? y : x, at = horizontal ? x : y;
      if (!byLine.has(line)) byLine.set(line, []);
      byLine.get(line).push(at);
    }
    for (const [line, ats] of [...byLine.entries()].sort((a, b) => a[0] - b[0])) {
      ats.sort((a, b) => a - b);
      let from = ats[0], to = ats[0] + 1;
      const push = () => lines.push(horizontal
        ? [{ x: from, y: line }, { x: to, y: line }]
        : [{ x: line, y: from }, { x: line, y: to }]);
      for (let i = 1; i < ats.length; i++) {
        if (ats[i] === to) { to++; continue; }
        if (ats[i] < to) continue;
        push(); from = ats[i]; to = ats[i] + 1;
      }
      push();
    }
  };
  run(h, true);
  run(v, false);
  return lines;
}
