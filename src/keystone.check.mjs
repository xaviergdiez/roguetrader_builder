// Self-check for the keystone. Run: node src/keystone.check.mjs
import assert from 'node:assert/strict';
import {
  FRAME, MIN_AREA, quadOk, readKeystone, isFrame, moveCorner, nudgeCorner,
  solveHomography, applyH, invertH, toMatrix3d, keystoneMatrix, layoutOffset,
  keystoneStorage, keystoneState, subscribeKeystone, setKeystone, setPattern, setFrameSize,
  bindFrame, KEYSTONE_KEY
} from './keystone.js';

const near = (a, b, eps = 1e-6, what = '') => assert.ok(Math.abs(a - b) < eps, `${what} ${a} is not ${b}`);
// A projector tilted down at a table: the far edge wide, the near edge narrow.
const TILT = [[0.08, 0.05], [0.93, 0.1], [0.99, 0.97], [0.02, 0.95]];

/* ---- which frames a table can have ---- */
{
  assert.ok(quadOk(FRAME.map((c) => [...c])), 'the window itself');
  assert.ok(quadOk(TILT));
  assert.ok(!quadOk([[0, 0], [1, 0], [0, 1], [1, 1]]), 'a frame folded over (a bow tie)');
  assert.ok(!quadOk([[0, 0], [1, 0], [0.3, 0.3], [0, 1]]), 'a corner pushed in past the middle');
  assert.ok(!quadOk([[0, 0], [0, 1], [1, 1], [1, 0]]), 'the window turned inside out');
  assert.ok(!quadOk([[-0.1, 0], [1, 0], [1, 1], [0, 1]]), 'past the edge of the picture');
  assert.ok(!quadOk([[0, 0], [0.2, 0], [0.2, 0.2], [0, 0.2]]), `smaller than ${MIN_AREA} of the window`);
  assert.ok(!quadOk([[0.08, 0.05], [0.515, 0.48], [0.946, 0.914], [0.0125, 0.998]]),
    'a corner dragged nearly into line with its neighbours: convex, but a triangle');
  assert.ok(!quadOk([[0, 0], [1, 0], [0.12, 0.25], [0, 1]]), 'a corner pulled to a needle point');
  assert.ok(quadOk([[0.2, 0], [0.8, 0], [1, 1], [0, 1]]), 'a strong keystone, still fine');
  assert.ok(!quadOk([[0, 0], [1, 0], [1, NaN], [0, 1]]));
  assert.ok(!quadOk([[0, 0], [1, 0], [1, 1]]));
}

/* ---- read, and never trusted ---- */
{
  assert.deepEqual(readKeystone(null), { on: false, corners: FRAME.map((c) => [...c]) });
  assert.deepEqual(readKeystone({ on: 1, corners: TILT }), { on: true, corners: TILT });
  assert.deepEqual(readKeystone({ on: true, corners: [[0, 0], [1, 0], [0, 1], [1, 1]] }).corners, FRAME.map((c) => [...c]),
    'a stored frame that cannot be is the window again');
  assert.ok(isFrame(readKeystone(null)));
  assert.ok(!isFrame(readKeystone({ corners: TILT })));
  const k = readKeystone({ corners: TILT });
  k.corners[0][0] = 0.5;
  assert.equal(TILT[0][0], 0.08, 'read into a copy, not shared');
}

/* ---- moving a corner ---- */
{
  const k = readKeystone(null);
  const moved = moveCorner(k, 0, [0.1, 0.05]);
  assert.deepEqual(moved, { on: true, corners: [[0.1, 0.05], [1, 0], [1, 1], [0, 1]] }, 'moving a corner switches the warp on');
  assert.deepEqual(moveCorner(k, 2, [1.4, 0.8]).corners[2], [1, 0.8], 'held inside the window');
  assert.equal(moveCorner(k, 2, [1.4, -3]), null, 'held inside, onto another corner: refused');
  assert.equal(moveCorner(k, 1, [0, 1]), null, 'dragged across the frame: refused');
  assert.equal(moveCorner(k, 4, [0.5, 0.5]), null);
  assert.equal(moveCorner(k, 0, [NaN, 0]), null);
  assert.deepEqual(nudgeCorner(k, 3, 0.01, -0.02).corners[3], [0.01, 0.98]);
  assert.deepEqual(nudgeCorner(k, 0, -0.5, 0), k, 'a step against the edge leaves it as it was, still off');
  assert.deepEqual(nudgeCorner(k, 1, -1, 1), k, 'a step that would fold the frame leaves it as it was');
  assert.deepEqual(moveCorner(k, 0, [0, 0]), k, 'a press with no movement changes nothing');
}

/* ---- the warp: each corner exactly where it was put, and back again ---- */
{
  const [w, h] = [1600, 900];
  const src = [[0, 0], [w, 0], [w, h], [0, h]];
  const dst = TILT.map(([x, y]) => [x * w, y * h]);
  const H = solveHomography(src, dst);
  src.forEach(([x, y], i) => {
    const [u, v] = applyH(H, x, y);
    near(u, dst[i][0], 1e-6, `corner ${i + 1} x`); near(v, dst[i][1], 1e-6, `corner ${i + 1} y`);
  });
  const inv = invertH(H);
  for (const [x, y] of [[0, 0], [800, 450], [123.5, 877], [1599, 3]]) {
    const [u, v] = applyH(H, x, y);
    const [bx, by] = applyH(inv, u, v);
    near(bx, x, 1e-6, 'round trip x'); near(by, y, 1e-6, 'round trip y');
  }
  assert.equal(solveHomography(src, [[0, 0], [1, 1], [2, 2], [3, 3]]), null, 'four points in a line fix no warp');

  // The CSS the browser is given: a point through matrix3d (column-major,
  // then divided by w) lands where the homography puts it.
  const css = toMatrix3d(H);
  const m = css.slice(9, -1).split(',').map(Number);
  assert.equal(m.length, 16);
  for (const [x, y] of [[0, 0], [w, h], [400, 700]]) {
    const X = m[0] * x + m[4] * y + m[12];
    const Y = m[1] * x + m[5] * y + m[13];
    const W = m[3] * x + m[7] * y + m[15];
    const [u, v] = applyH(H, x, y);
    near(X / W, u, 1e-6, 'css x'); near(Y / W, v, 1e-6, 'css y');
  }
}

/* ---- when there is nothing to warp ---- */
{
  assert.equal(keystoneMatrix(null, 800, 600), null);
  assert.equal(keystoneMatrix(readKeystone({ on: false, corners: TILT }), 800, 600), null, 'off');
  assert.equal(keystoneMatrix(readKeystone({ on: true }), 800, 600), null, 'the window\'s own frame');
  assert.equal(keystoneMatrix(readKeystone({ on: true, corners: TILT }), 0, 600), null, 'no window yet');
  const k = readKeystone({ on: true, corners: TILT });
  const a = keystoneMatrix(k, 800, 600);
  assert.ok(a && a.css.startsWith('matrix3d('));
  assert.equal(keystoneMatrix(k, 800, 600), a, 'asked again for the same: the same answer, not solved again');
  assert.notEqual(keystoneMatrix(k, 1024, 600), a, 'a resized window is solved again');
  const [x, y] = applyH(keystoneMatrix(k, 1000, 500).H, 1000, 500);
  near(x, 990, 1e-6); near(y, 485, 1e-6);
}

/* ---- where an element sits, as laid out (offsetLeft and friends) ---- */
{
  const root = { offsetLeft: 0, offsetTop: 0, offsetParent: null, clientLeft: 0, clientTop: 0, scrollLeft: 0, scrollTop: 0, parentElement: null };
  const map = { offsetLeft: 10, offsetTop: 10, offsetParent: root, clientLeft: 2, clientTop: 3, scrollLeft: 0, scrollTop: 0, parentElement: root };
  const mid = { offsetLeft: 0, offsetTop: 0, offsetParent: map, clientLeft: 0, clientTop: 0, scrollLeft: 0, scrollTop: 40, parentElement: map };
  const stage = { offsetLeft: 5, offsetTop: 60, offsetParent: map, clientLeft: 1, clientTop: 1, scrollLeft: 300, scrollTop: 200, parentElement: mid };
  // 10 + 2 (map's border) + 5; 10 + 3 + 60, less the 40 scrolled in `mid`.
  // The stage's own scroll moves what is inside it, not the stage.
  assert.deepEqual(layoutOffset(stage, root), { x: 17, y: 33 });
  assert.deepEqual(layoutOffset(map, root), { x: 10, y: 10 });
  root.scrollTop = 7;
  assert.deepEqual(layoutOffset(map, root), { x: 10, y: 3 }, 'the root scrolled too');
}

/* ---- the store ---- */
{
  const saved = new Map();
  const fake = { getItem: (k) => (saved.has(k) ? saved.get(k) : null), setItem: (k, v) => saved.set(k, v) };
  saved.set(KEYSTONE_KEY, JSON.stringify({ on: true, corners: TILT }));
  keystoneStorage(() => fake);
  assert.deepEqual(keystoneState().keystone, { on: true, corners: TILT }, 'read from storage');
  assert.equal(keystoneState().pattern, false, 'the frame on the table is never stored on');

  let told = 0;
  const off = subscribeKeystone(() => { told++; });
  setKeystone(moveCorner(keystoneState().keystone, 0, [0.1, 0.1]), { save: false });
  assert.equal(told, 1);
  assert.deepEqual(JSON.parse(saved.get(KEYSTONE_KEY)).corners[0], [0.08, 0.05], 'not saved while dragging');
  setKeystone(keystoneState().keystone);
  assert.deepEqual(JSON.parse(saved.get(KEYSTONE_KEY)).corners[0], [0.1, 0.1], 'saved when let go');
  setPattern(true); setPattern(true);
  assert.equal(told, 3, 'the same pattern twice is one change');
  setFrameSize(800, 600); setFrameSize(800, 600);
  assert.deepEqual(keystoneState().size, { w: 800, h: 600 });
  assert.equal(told, 4);
  setFrameSize(0, 0);
  assert.equal(keystoneState().size, null);
  off();
  setPattern(false);
  assert.equal(told, 5, 'nothing told after letting go');
  keystoneStorage(() => { throw new Error('no storage here'); });
  assert.deepEqual(keystoneState().keystone, readKeystone(null), 'storage refusing is the plain window');
  setKeystone({ on: true, corners: TILT });   // and saving into it does not throw
}

/* ---- the frame in the map's window ---- */
{
  keystoneStorage(() => null);
  const listeners = {};
  const win = {
    innerWidth: 1000, innerHeight: 500,
    addEventListener: (t, f) => { listeners[t] = f; },
    removeEventListener: (t) => { delete listeners[t]; }
  };
  const el = { style: { transform: '' } };
  setKeystone({ on: false, corners: TILT });
  const let_go = bindFrame(el, win);
  assert.equal(el.style.transform, '', 'off: drawn plain');
  assert.deepEqual(keystoneState().size, { w: 1000, h: 500 }, 'the window\'s size, for the panel');
  setKeystone({ on: true, corners: TILT });
  assert.equal(el.style.transform, keystoneMatrix(keystoneState().keystone, 1000, 500).css, 'on: warped at once');
  win.innerWidth = 1600; win.innerHeight = 900;
  listeners.resize();
  assert.equal(el.style.transform, keystoneMatrix(keystoneState().keystone, 1600, 900).css, 'resized: the same frame, solved for the new size');
  let_go();
  assert.equal(el.style.transform, '');
  assert.equal(listeners.resize, undefined);
  assert.equal(keystoneState().size, null, 'no window, no size');
  setKeystone({ on: false });
  assert.equal(el.style.transform, '', 'let go: no longer follows');
}

console.log('keystone: ok');
