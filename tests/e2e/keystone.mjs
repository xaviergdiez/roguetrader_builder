// The keystone: the map's window drawn through a warp for a projector at a slant. Its corners are dragged
// on the GM's screen, the frame follows in the window, and a click on the warped deck still paints the
// square it was aimed at (read off the warped screen it would land a square or two away).
import { launch } from './cdp.mjs';
import { tmpdir } from 'node:os';
const SP = process.argv[2] || tmpdir();
const b = await launch({ width: 1400, height: 1000, port: 9651 });
const { evaluate, sleep, mouse } = b;
let failed = false;
const check = (c, m) => { if (!c) { failed = true; console.log('  FAIL', m); } else console.log('  ok  ', m); };
const clickText = (sel, re) => evaluate(`(() => { const e=[...document.querySelectorAll(${JSON.stringify(sel)})].find(x=>new RegExp(${JSON.stringify(re)},'i').test(x.textContent)); if(!e) return false; e.click(); return true; })()`);
const box = (sel, i = 0) => evaluate(`(() => { const e=document.querySelectorAll(${JSON.stringify(sel)})[${i}]; if(!e) return null; const r=e.getBoundingClientRect(); return { x:r.left, y:r.top, w:r.width, h:r.height }; })()`);
const drag = async (from, to, steps = 12) => {
  await mouse('mouseMoved', from.x, from.y, { buttons: 0 });
  await mouse('mousePressed', from.x, from.y);
  for (let i = 1; i <= steps; i++) await mouse('mouseMoved', from.x + (to.x - from.x) * i / steps, from.y + (to.y - from.y) * i / steps);
  await mouse('mouseReleased', to.x, to.y);
  await sleep(150);
};
const corners = async () => {
  const t = await evaluate(`document.querySelector('.rt-ks-read')?.textContent || ''`);
  return [...t.matchAll(/(\d) \((-?\d+), (-?\d+)\)/g)].map((m) => [Number(m[2]), Number(m[3])]);
};
let pop = null;
try {
  await b.send('Page.navigate', { url: 'http://localhost:5201/' }); await sleep(1300);
  await evaluate(`localStorage.clear()`); await b.send('Page.navigate', { url: 'http://localhost:5201/' }); await sleep(1500);
  await evaluate(`document.querySelector('.rt-headbtn.gm').click()`); await sleep(500);
  await clickText('.rt-dtab', '^Battle map'); await sleep(400);
  check(!(await clickText('.rt-btn', '^Keystone$')), 'no Keystone button before the map has a window of its own');
  await clickText('.rt-btn', '^Open in its own window$'); await sleep(1500);
  pop = await b.attach((t) => t.url === 'about:blank');
  await sleep(800);
  const win = await pop.evaluate(`({ w: innerWidth, h: innerHeight, frame: !!document.querySelector('.rt-mapwin-frame'), t: getComputedStyle(document.querySelector('.rt-mapwin-frame')).transform })`);
  console.log(`    map window ${win.w}x${win.h}`);
  check(win.frame && win.t === 'none', 'the map window holds everything in one frame, drawn plain');

  // Paint deck in hand, the options away so nothing floats over the deck.
  await pop.evaluate(`document.querySelector('.rt-bm-stage') && document.querySelector('[aria-label="Paint deck"]').click()`); await sleep(200);
  await pop.evaluate(`[...document.querySelectorAll('button')].find(x => /^Hide the options/.test(x.getAttribute('aria-label')||''))?.click()`); await sleep(400);
  const zoom = await pop.evaluate(`(() => { const z=[...document.querySelectorAll('button')].find(x=>/^Zoom \\d+%/.test(x.getAttribute('aria-label')||'')); return z ? Number(z.getAttribute('aria-label').match(/\\d+/)[0]) / 100 : 1; })()`);
  const S = 40 * zoom;   // a fresh deck's 40 px a square

  /* Where square (x, y)'s middle is: flat (the frame's own pixels, measured with the warp lifted for an
     instant, independently of the app's own arithmetic) and on the screen (through the frame's computed
     transform, divided by w). And the canvas there, as a sum over a small patch. */
  const where = (x, y) => pop.evaluate(`(() => {
    const frame = document.querySelector('.rt-mapwin-frame'), stage = document.querySelector('.rt-bm-stage');
    const tf = frame.style.transform; frame.style.transform = 'none';
    const r = stage.getBoundingClientRect(); frame.style.transform = tf;
    const fx = r.left + stage.clientLeft + (${x} + 0.5) * ${S} - stage.scrollLeft;
    const fy = r.top + stage.clientTop + (${y} + 0.5) * ${S} - stage.scrollTop;
    const t = getComputedStyle(frame).transform;
    const p = new DOMMatrix(t === 'none' ? undefined : t).transformPoint(new DOMPoint(fx, fy, 0, 1));
    return { fx, fy, sx: p.x / p.w, sy: p.y / p.w };
  })()`);
  const patch = (x, y) => pop.evaluate(`(() => {
    const stage = document.querySelector('.rt-bm-stage'), c = stage.querySelector('canvas');
    const k = c.width / c.clientWidth;
    const cx = ((${x} + 0.5) * ${S} - stage.scrollLeft) * k, cy = ((${y} + 0.5) * ${S} - stage.scrollTop) * k;
    const d = c.getContext('2d').getImageData(Math.round(cx - 4), Math.round(cy - 4), 8, 8).data;
    let sum = 0; for (let i = 0; i < d.length; i += 4) sum += d[i] + d[i + 1] + d[i + 2];
    return sum;
  })()`);
  const paint = async (x, y) => {
    const p = await where(x, y);
    await pop.mouse('mouseMoved', p.sx, p.sy, { buttons: 0 });
    await pop.mouse('mousePressed', p.sx, p.sy); await pop.mouse('mouseReleased', p.sx, p.sy);
    await sleep(250);
    return p;
  };
  const painted = async (cells, what) => {
    for (const [x, y] of cells) {
      const before = await patch(x, y);
      const controls = [[x + 2, y], [x, y + 2]];
      const ctlBefore = await Promise.all(controls.map(([a, c]) => patch(a, c)));
      const p = await paint(x, y);
      const after = await patch(x, y);
      const ctlAfter = await Promise.all(controls.map(([a, c]) => patch(a, c)));
      const changed = Math.abs(after - before) > 600;
      const quiet = ctlAfter.every((v, i) => Math.abs(v - ctlBefore[i]) <= 600);
      check(changed && quiet, `${what}: a click at (${p.sx.toFixed(0)}, ${p.sy.toFixed(0)}) on the screen paints square ${x},${y} and not the squares beside it`);
    }
  };

  console.log('--- drawn plain: a click paints the square under it');
  await painted([[5, 6]], 'plain');

  console.log('--- the Keystone panel, on the GM\'s screen');
  check(await clickText('.rt-btn', '^Keystone$'), 'a Keystone button once the map has its window');
  await sleep(1800);   // Draggable, from the CDN
  check(await evaluate(`document.querySelectorAll('.rt-ks-handle').length`) === 4, 'four numbered corners');
  check(await pop.evaluate(`!!document.querySelector('.rt-ks-pattern')`), 'the frame is drawn on the table while the panel is open');
  check(!(await evaluate(`/Dragging needs GSAP/.test(document.querySelector('.rt-ks')?.textContent || '')`)), 'Draggable arrived');
  // Measured each time: the page may have scrolled since.
  const at = async (fx, fy) => {
    const pv = await box('.rt-ks-preview');
    return { x: pv.x + 1 + fx * (pv.w - 2), y: pv.y + 1 + fy * (pv.h - 2) };
  };
  const handle = async (i) => { const h = await box('.rt-ks-handle', i); return { x: h.x + h.w / 2, y: h.y + h.h / 2 }; };

  await drag(await handle(0), await at(0.14, 0.09));
  await drag(await handle(2), await at(0.9, 0.86));
  let c = await corners();
  console.log('    corners now', JSON.stringify(c));
  const near = (a, b, tol) => Math.abs(a - b) <= tol;
  check(near(c[0][0], 0.14 * win.w, win.w * 0.01) && near(c[0][1], 0.09 * win.h, win.h * 0.01), 'corner 1 dragged to where it was let go');
  check(near(c[2][0], 0.9 * win.w, win.w * 0.01) && near(c[2][1], 0.86 * win.h, win.h * 0.01), 'and corner 3');
  check(await evaluate(`document.querySelector('.rt-ks input[type=checkbox]').checked`), 'dragging a corner switched the warp on');
  const t1 = await pop.evaluate(`getComputedStyle(document.querySelector('.rt-mapwin-frame')).transform`);
  check(/^matrix3d\(/.test(t1), 'the map window is drawn through the warp');
  await evaluate(`document.querySelector('.rt-ks').scrollIntoView({ block: 'start' })`); await sleep(150);
  await b.shot(SP + '/keystone-panel.png');

  const before2 = c[1];
  await drag(await handle(1), await at(0.03, 0.97), 1);
  c = await corners();
  check(c[1][0] === before2[0] && c[1][1] === before2[1], 'corner 2 thrown across the frame is refused, and stays where it was');
  await drag(await handle(1), await at(0.03, 0.97), 16);
  c = await corners();
  const tr = [c[1][0] / win.w, c[1][1] / win.h];
  check(tr[0] > 0.3 && tr[1] < 0.7 && (c[1][0] !== before2[0] || c[1][1] !== before2[1]),
    `dragged across slowly, it follows until the frame would stop being one, and stops there (${tr.map((v) => v.toFixed(2)).join(', ')})`);
  await drag(await handle(1), await at(1, 0));
  c = await corners();
  check(near(c[1][0], win.w, 2) && near(c[1][1], 0, 2), `and back to the window's corner: ${JSON.stringify(c[1])}`);
  const h2 = await handle(1);
  const back = await at(c[1][0] / win.w, c[1][1] / win.h);
  check(near(h2.x, back.x, 3) && near(h2.y, back.y, 3), 'and its handle goes back to it');

  await evaluate(`document.querySelectorAll('.rt-ks-handle')[3].focus()`);
  await b.key('ArrowRight', { modifiers: 8 }); await b.key('ArrowUp');
  const c4 = (await corners())[3];
  check(c4[0] === c[3][0] + 10 && c4[1] === c[3][1] - 1, `the arrow keys move a picked corner, ten pixels with Shift: ${JSON.stringify(c[3])} to ${JSON.stringify(c4)}`);
  const stored = await evaluate(`JSON.parse(localStorage.getItem('rt:keystone') || 'null')`);
  check(stored && stored.on && Math.round(stored.corners[3][0] * win.w) === c4[0], 'kept on this computer');

  console.log('--- drawn through the warp: a click still paints the square it was aimed at');
  const sq = await where(14, 9);
  console.log(`    square 14,9: flat (${sq.fx.toFixed(0)}, ${sq.fy.toFixed(0)}), on the screen (${sq.sx.toFixed(0)}, ${sq.sy.toFixed(0)})`);
  check(Math.hypot(sq.sx - sq.fx, sq.sy - sq.fy) > S, 'the warp moves a square by more than a square on the screen (or this test proves nothing)');
  await painted([[3, 3], [10, 6], [14, 9], [16, 10]], 'warped');
  await pop.shot(SP + '/keystone-warped.png');

  console.log('--- the menu opens under the pointer');
  const m = await where(8, 5);
  await pop.mouse('mouseMoved', m.sx, m.sy, { buttons: 0 });
  await pop.mouse('mousePressed', m.sx, m.sy, { button: 'right', buttons: 2 });
  await pop.mouse('mouseReleased', m.sx, m.sy, { button: 'right', buttons: 0 });
  await sleep(300);
  // Placed in the frame's own pixels, where the pointer is once the warp is taken off (kept inside the
  // window: in one this short the menu is taller than the window, so it is held at the top).
  const mb = await pop.evaluate(`(() => { const e=document.querySelector('.rt-bm-menu'); if(!e) return null; return { left: parseFloat(e.style.left), top: parseFloat(e.style.top), oh: e.offsetHeight, ow: e.offsetWidth, iw: innerWidth, ih: innerHeight }; })()`);
  const wantTop = mb ? Math.max(4, Math.min(m.fy, mb.ih - mb.oh - 4)) : null;
  check(mb && Math.abs(mb.left - m.fx) < 2 && Math.abs(mb.top - wantTop) < 2,
    `it opens at the square that was clicked: ${mb ? `${mb.left.toFixed(0)}, ${mb.top.toFixed(0)}` : 'no menu'} in the frame, for ${m.fx.toFixed(0)}, ${wantTop === null ? '?' : wantTop.toFixed(0)}`);
  await pop.key('Escape'); await sleep(200);

  console.log('--- switched off: drawn plain again, and clicks plain');
  await evaluate(`document.querySelector('.rt-ks input[type=checkbox]').click()`); await sleep(300);
  check(await pop.evaluate(`getComputedStyle(document.querySelector('.rt-mapwin-frame')).transform`) === 'none', 'the frame is plain');
  await painted([[12, 3]], 'plain again');
  await clickText('.rt-ks .rt-btn', '^Close$'); await sleep(300);
  check(!(await pop.evaluate(`!!document.querySelector('.rt-ks-pattern')`)), 'closing the panel takes the frame off the table');

  const errs = [...b.errors, ...pop.errors].filter((e) => !/favicon|Failed to load resource/.test(e));
  check(errs.length === 0, 'no errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
} catch (e) {
  failed = true;
  console.log('  FAIL', e.message);
} finally {
  if (pop) await pop.close();
  await b.close();
}
process.exit(failed ? 1 : 0);
