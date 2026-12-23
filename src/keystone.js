/* THE KEYSTONE: the map's own window drawn through a warp, so that a
   projector meeting the table at a slant still lays the deck down square.

   A projector tilted down at a table throws a trapezium, wide at the far
   edge and narrow at the near one, and every square of the deck comes out a
   different size. The fix is to draw the window pre-distorted the other way.
   The GM drags the four corners of the projected frame until they land on
   the corners of the mat; the window is then drawn through the one
   perspective map (a homography) that takes its own rectangle to those four
   points, and on the table the deck is a rectangle again.

   The corners are kept as fractions of the window, so a window resized or
   taken full screen keeps the same frame, and on this computer only: they
   describe where this projector sits over this table, not anything about a
   deck.

   Only the map's own window is warped, never the dashboard. The browser draws
   and hit-tests through the warp, so buttons, menus and the canvas still
   receive clicks where they appear. What it cannot fix is arithmetic that
   reads a pointer's place off the screen: the map works out which square is
   under the pointer from where the stage sits, and read off the warped screen
   that lands a square or two from where it was aimed. So the map takes every
   pointer back through the inverse first (flat points, below).

   Pure apart from the store at the bottom, which keeps the one keystone this
   window has, and bindFrame, which applies it to an element. See
   keystone.check.mjs. */

export const KEYSTONE_KEY = 'rt:keystone';

// The window's own corners, clockwise from the top left, as fractions.
export const FRAME = Object.freeze([[0, 0], [1, 0], [1, 1], [0, 1]].map((c) => Object.freeze(c)));

/* Smaller than this share of the window is a frame dragged into a corner by
   accident, not one that fits a table: the deck would be unreadable. */
export const MIN_AREA = 0.1;

/* How far from square a corner may be: between 20 and 160 degrees (a
   rectangle's are 90, and a real keystone stays near that). Merely convex is
   not enough. A corner dragged nearly into line with its neighbours is still
   convex, but the warp through it is so steep that the browser's own
   rounding of the transform moves a point by tens of pixels, and the
   frame on the table is a triangle anyway. */
export const MIN_TURN_SIN = Math.sin((20 * Math.PI) / 180);

const finite = (v) => typeof v === 'number' && Number.isFinite(v);
const clamp01 = (v) => Math.min(1, Math.max(0, v));

/* Four corners a frame can have: inside the window (a projector cannot throw
   light past its own picture), turning the same way round as the window
   does (anything else is a frame folded over or turned inside out), no
   corner too sharp or too flat (MIN_TURN_SIN), and big enough to hold a
   deck. */
export function quadOk(corners) {
  if (!Array.isArray(corners) || corners.length !== 4) return false;
  for (const c of corners) {
    if (!Array.isArray(c) || c.length !== 2 || !finite(c[0]) || !finite(c[1])) return false;
    if (c[0] < 0 || c[0] > 1 || c[1] < 0 || c[1] > 1) return false;
  }
  // Every turn the same way round as the window's: top left, top right,
  // bottom right, bottom left turn clockwise on a screen, where y runs down.
  for (let i = 0; i < 4; i++) {
    const [a, b, c] = [corners[i], corners[(i + 1) % 4], corners[(i + 2) % 4]];
    const [ux, uy, vx, vy] = [b[0] - a[0], b[1] - a[1], c[0] - b[0], c[1] - b[1]];
    const lengths = Math.hypot(ux, uy) * Math.hypot(vx, vy);
    if (!(lengths > 1e-9)) return false;
    // The sine of the turn at b: positive is the window's way round.
    if ((ux * vy - uy * vx) / lengths < MIN_TURN_SIN) return false;
  }
  let area = 0;
  for (let i = 0; i < 4; i++) {
    const [a, b] = [corners[i], corners[(i + 1) % 4]];
    area += a[0] * b[1] - b[0] * a[1];
  }
  return area / 2 >= MIN_AREA;
}

/* A keystone as stored, or the window's own frame. `on` is whether the warp
   is applied; the corners are kept while it is off, so it can be put back. */
export function readKeystone(src) {
  const s = src && typeof src === 'object' ? src : {};
  const corners = Array.isArray(s.corners) && quadOk(s.corners)
    ? s.corners.map(([x, y]) => [x, y])
    : FRAME.map(([x, y]) => [x, y]);
  return { on: Boolean(s.on), corners };
}

export const isFrame = (k) => Boolean(k) && k.corners.every(([x, y], i) =>
  Math.abs(x - FRAME[i][0]) < 1e-6 && Math.abs(y - FRAME[i][1]) < 1e-6);

/* One corner moved to a place in the window, or null when that would make a
   frame no table can have. Moving a corner is asking for the warp, so it is
   switched on. */
export function moveCorner(k, i, [fx, fy]) {
  const base = readKeystone(k);
  if (!(i >= 0 && i < 4) || !finite(fx) || !finite(fy)) return null;
  const to = [clamp01(fx), clamp01(fy)];
  // Held against the edge it is already on: nothing moved, nothing changes.
  if (to[0] === base.corners[i][0] && to[1] === base.corners[i][1]) return base;
  const corners = base.corners.map((c, j) => (j === i ? to : c));
  return quadOk(corners) ? { on: true, corners } : null;
}

// A corner nudged by a step, or the keystone as it was when the step is refused.
export function nudgeCorner(k, i, dfx, dfy) {
  const base = readKeystone(k);
  const c = base.corners[i];
  if (!c) return base;
  return moveCorner(base, i, [c[0] + dfx, c[1] + dfy]) || base;
}

/* ------------------------------- the warp ------------------------------- */

/* The homography taking four source points to four destinations, as nine
   numbers [a b c d e f g h 1] for
       x' = (a x + b y + c) / (g x + h y + 1)
       y' = (d x + e y + f) / (g x + h y + 1),
   or null when the points do not fix one (three in a line). */
export function solveHomography(src, dst) {
  const A = [];
  const b = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = src[i];
    const [u, v] = dst[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
  }
  for (let c = 0; c < 8; c++) {
    let p = c;
    for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    if (Math.abs(A[p][c]) < 1e-12) return null;
    [A[c], A[p]] = [A[p], A[c]];
    [b[c], b[p]] = [b[p], b[c]];
    for (let r = 0; r < 8; r++) {
      if (r === c) continue;
      const f = A[r][c] / A[c][c];
      if (f === 0) continue;
      for (let k = c; k < 8; k++) A[r][k] -= f * A[c][k];
      b[r] -= f * b[c];
    }
  }
  return [...b.map((v, i) => v / A[i][i]), 1];
}

export function applyH(H, x, y) {
  const w = H[6] * x + H[7] * y + H[8];
  return [(H[0] * x + H[1] * y + H[2]) / w, (H[3] * x + H[4] * y + H[5]) / w];
}

// The inverse warp, scaled so its last number is 1 like the forward one.
export function invertH(H) {
  const [a, b, c, d, e, f, g, h, i] = H;
  const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g;
  const det = a * A + b * B + c * C;
  if (Math.abs(det) < 1e-12) return null;
  const inv = [
    A, -(b * i - c * h), b * f - c * e,
    B, a * i - c * g, -(a * f - c * d),
    C, -(a * h - b * g), a * e - b * d
  ].map((v) => v / det);
  const s = inv[8];
  return Math.abs(s) < 1e-12 ? null : inv.map((v) => v / s);
}

/* The warp as CSS, for an element whose transform-origin is its top left.
   matrix3d is column-major; the homography's third row becomes the
   perspective column, which is what makes the browser divide by w. */
export const toMatrix3d = (H) =>
  `matrix3d(${H[0]},${H[3]},0,${H[6]},${H[1]},${H[4]},0,${H[7]},0,0,1,0,${H[2]},${H[5]},0,${H[8]})`;

/* The warp for a window w by h pixels: the forward map and its inverse, and
   the CSS, or null when there is nothing to warp (off, or the frame is the
   window's own). Asked for on every pointer move, so the last answer is
   kept. */
let lastWarp = { k: null, w: 0, h: 0, out: null };
export function keystoneMatrix(k, w, h) {
  if (!k || !k.on || !(w > 0) || !(h > 0) || isFrame(k) || !quadOk(k.corners)) return null;
  if (lastWarp.k === k && lastWarp.w === w && lastWarp.h === h) return lastWarp.out;
  const H = solveHomography([[0, 0], [w, 0], [w, h], [0, h]], k.corners.map(([x, y]) => [x * w, y * h]));
  const inv = H && invertH(H);
  const out = H && inv ? { H, inv, css: toMatrix3d(H) } : null;
  lastWarp = { k, w, h, out };
  return out;
}

/* Where an element sits inside `root`, as laid out: the warp ignored, the
   way offsetLeft ignores every transform. Its border box's top left in the
   root's padding box, less whatever has been scrolled on the way up. */
export function layoutOffset(el, root) {
  let x = 0;
  let y = 0;
  for (let n = el; n && n !== root;) {
    x += n.offsetLeft || 0;
    y += n.offsetTop || 0;
    const p = n.offsetParent;
    if (!p) break;
    if (p !== root) { x += p.clientLeft || 0; y += p.clientTop || 0; }
    n = p;
  }
  for (let a = el.parentElement; a; a = a.parentElement) {
    x -= a.scrollLeft || 0;
    y -= a.scrollTop || 0;
    if (a === root) break;
  }
  return { x, y };
}

/* -------------------------------- the store --------------------------------
   One keystone for this window, read by three things that must never
   disagree: the frame in the map's window, the map's own pointer arithmetic,
   and the calibration panel. Kept out of React state so that dragging a
   corner redraws the frame and the panel, not the whole app, at every move. */

let storage = () => (typeof window !== 'undefined' && window.localStorage) || null;

const loadKeystone = () => {
  try {
    const s = storage();
    const raw = s && s.getItem(KEYSTONE_KEY);
    return readKeystone(raw ? JSON.parse(raw) : null);
  } catch { return readKeystone(null); }
};

/* keystone : what is applied.
   size     : the map window's size in pixels while it is open, else null,
              so the panel can draw its frame the window's shape.
   pattern  : the frame drawn on the table while the GM lines it up. Not
              stored: a session should never open with it showing. */
let state = { keystone: loadKeystone(), size: null, pattern: false };
const subscribers = new Set();
const emit = (next) => { state = next; for (const fn of [...subscribers]) fn(); };

export const keystoneState = () => state;
export function subscribeKeystone(fn) {
  subscribers.add(fn);
  return () => { subscribers.delete(fn); };
}

/* A new keystone. `save: false` while a corner is being dragged, so the
   frame follows the hand without writing to storage at every move; the
   release saves it. */
export function setKeystone(k, { save = true } = {}) {
  const next = readKeystone(k);
  emit({ ...state, keystone: next });
  if (save) {
    try { const s = storage(); if (s) s.setItem(KEYSTONE_KEY, JSON.stringify(next)); } catch { /* private mode */ }
  }
  return next;
}

export function setPattern(on) {
  if (state.pattern !== Boolean(on)) emit({ ...state, pattern: Boolean(on) });
}

export function setFrameSize(w, h) {
  const size = w > 0 && h > 0 ? { w, h } : null;
  const same = size && state.size ? size.w === state.size.w && size.h === state.size.h : size === state.size;
  if (!same) emit({ ...state, size });
}

// For the checks: another storage, and the keystone read from it again.
export function keystoneStorage(get) {
  storage = get;
  state = { ...state, keystone: loadKeystone() };
}

/* Keeps `el` (the map window's frame) drawn through the keystone: on every
   change, and when the window is resized or goes full screen. Returns the
   function that lets go and leaves it unwarped. */
export function bindFrame(el, w) {
  if (!el || !w) return () => {};
  const apply = () => {
    const m = keystoneMatrix(state.keystone, w.innerWidth, w.innerHeight);
    el.style.transform = m ? m.css : '';
  };
  const onResize = () => { setFrameSize(w.innerWidth, w.innerHeight); apply(); };
  const off = subscribeKeystone(apply);
  w.addEventListener('resize', onResize);
  onResize();
  return () => {
    off();
    w.removeEventListener('resize', onResize);
    el.style.transform = '';
    setFrameSize(0, 0);
  };
}
