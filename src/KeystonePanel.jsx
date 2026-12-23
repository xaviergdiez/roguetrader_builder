import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { keystoneState, subscribeKeystone, setKeystone, setPattern, moveCorner, nudgeCorner } from './keystone.js';
import { loadDraggable } from './gsapcdn.js';

/* THE KEYSTONE'S CORNERS, set from the GM's own screen (keystone.js).

   A small picture of the map's window with the frame's four corners on it.
   Each corner is dragged (GSAP's Draggable, in this window: never in the
   map's) and the frame on the table follows as it moves, so the GM watches
   the table, not this. While the panel is open the map's window draws the
   frame itself on the table, numbered as here, so there is no guessing which
   corner is which from across the room.

   Without the internet there is no Draggable, and the corners still move:
   pick one, then the arrow keys, one pixel of the map's window a press, ten
   with Shift. */

const PREVIEW_W = 440;
const CORNER_NAMES = ['top left', 'top right', 'bottom right', 'bottom left'];
const STEPS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

export default function KeystonePanel({ onClose }) {
  const { keystone: k, size, pattern } = useSyncExternalStore(subscribeKeystone, keystoneState);
  const pw = PREVIEW_W;
  const ph = Math.round(pw * (size ? size.h / size.w : 9 / 16));
  const dims = useRef({ pw, ph });
  dims.current = { pw, ph };
  const handles = useRef([]);
  const drags = useRef([]);
  const [sel, setSel] = useState(0);
  // null while Draggable is being fetched, then whether it came.
  const [canDrag, setCanDrag] = useState(null);

  // The frame drawn on the table for as long as the corners are being set.
  useEffect(() => {
    setPattern(true);
    return () => setPattern(false);
  }, []);

  useEffect(() => {
    let dead = false;
    loadDraggable().then((Draggable) => {
      if (dead) return;
      if (!Draggable) { setCanDrag(false); return; }
      drags.current = handles.current.map((el, i) => Draggable.create(el, {
        type: 'left,top',
        bounds: { minX: 0, maxX: dims.current.pw, minY: 0, maxY: dims.current.ph },
        onPress() { setSel(i); el.focus(); },
        onDrag() {
          const { pw: w, ph: h } = dims.current;
          const next = moveCorner(keystoneState().keystone, i, [this.x / w, this.y / h]);
          // A place the frame cannot go (folded over, too small) is shown,
          // and the frame on the table stays where it last could be.
          el.classList.toggle('refused', !next);
          if (next) setKeystone(next, { save: false });
        },
        onRelease() {
          el.classList.remove('refused');
          const cur = keystoneState().keystone;
          setKeystone(cur);   // kept, now the hand is off it
          // Let go on a refused place, the handle goes back to its corner.
          const { pw: w, ph: h } = dims.current;
          el.style.left = cur.corners[i][0] * w + 'px';
          el.style.top = cur.corners[i][1] * h + 'px';
          this.update();
        }
      })[0]);
      setCanDrag(true);
    });
    return () => {
      dead = true;
      drags.current.forEach((d) => d.kill());
      drags.current = [];
    };
  }, []);

  // The window's shape can change while this is open (full screen, a resize).
  useEffect(() => {
    drags.current.forEach((d) => d.applyBounds({ minX: 0, maxX: pw, minY: 0, maxY: ph }));
  }, [pw, ph]);

  const onKey = (i) => (e) => {
    const step = STEPS[e.key];
    if (!step) return;
    e.preventDefault();
    const n = e.shiftKey ? 10 : 1;
    const w = size ? size.w : 1600;
    const h = size ? size.h : 900;
    setKeystone(nudgeCorner(keystoneState().keystone, i, (step[0] * n) / w, (step[1] * n) / h));
  };

  const px = (c) => (size ? `${Math.round(c[0] * size.w)}, ${Math.round(c[1] * size.h)}` : '');

  return (
    <div className={'rt-ks' + (k.on ? '' : ' off')} aria-label="Keystone">
      <div className="rt-sechead">
        <h4>Keystone</h4>
        <button type="button" className="rt-btn ghost" onClick={onClose}>Close</button>
      </div>
      <div className="rt-bm-bar">
        <label className="rt-bm-num">
          <input type="checkbox" checked={k.on} onChange={(e) => setKeystone({ ...k, on: e.target.checked })} />
          <span>Straighten the frame</span>
        </label>
        <label className="rt-bm-num">
          <input type="checkbox" checked={pattern} onChange={(e) => setPattern(e.target.checked)} />
          <span>Show the frame on the table</span>
        </label>
        <button type="button" className="rt-btn ghost" onClick={() => setKeystone({ on: false })}
          title="The frame back to the whole window, and the warp off">Reset</button>
      </div>
      <div className="rt-ks-preview" style={{ width: pw, height: ph }}>
        <svg className="rt-ks-quad" width={pw} height={ph} aria-hidden="true">
          <polygon points={k.corners.map(([x, y]) => `${x * pw},${y * ph}`).join(' ')} />
        </svg>
        {k.corners.map(([x, y], i) => (
          <button key={i} type="button"
            ref={(el) => { handles.current[i] = el; }}
            className={'rt-ks-handle' + (sel === i ? ' on' : '')}
            style={{ left: x * pw, top: y * ph }}
            aria-label={`Corner ${i + 1}, ${CORNER_NAMES[i]}${size ? ` (${px(k.corners[i])})` : ''}: arrow keys move it, Shift for ten pixels`}
            onFocus={() => setSel(i)} onKeyDown={onKey(i)}>
            {i + 1}
          </button>
        ))}
      </div>
      <p className="rt-bm-hint rt-ks-read" role="status">
        {size
          ? 'Corners in the map window: ' + k.corners.map((c, i) => `${i + 1} (${px(c)})`).join(' · ')
          : 'Open the map in its own window to see the frame on the table.'}
      </p>
      {canDrag === false && (
        <p className="rt-warn">
          Dragging needs GSAP from the internet, which has not loaded here: pick a corner and move it
          with the arrow keys.
        </p>
      )}
      <p className="rt-bm-hint">
        Drag each numbered corner until the same number on the table sits on the corner of the mat,
        or wherever the map should end. A picked corner moves a pixel with the arrow keys, ten with
        Shift. Do this first, then set <strong>px / square</strong> with Calibrate (Grid, scale and
        light): straightening the frame changes how big a square comes out. Set it up with the map
        window as it will be played, full screen if that is how you play. Kept on this computer, not
        with the deck.
      </p>
    </div>
  );
}

/* The frame itself, drawn on the table while the corners are being set: an
   edge, a grid of tenths and the middle cross, numbered at the corners as in
   the panel. Inside the map window's frame, so it is warped with everything
   else; a frame that comes out square on the table is a deck that will. */
export function KeystonePattern() {
  const { pattern } = useSyncExternalStore(subscribeKeystone, keystoneState);
  if (!pattern) return null;
  const tenths = [10, 20, 30, 40, 60, 70, 80, 90];
  return (
    <div className="rt-ks-pattern" aria-hidden="true">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none">
        {tenths.map((v) => <line key={'v' + v} x1={v} y1={0} x2={v} y2={100} />)}
        {tenths.map((v) => <line key={'h' + v} x1={0} y1={v} x2={100} y2={v} />)}
        <line className="mid" x1={50} y1={0} x2={50} y2={100} />
        <line className="mid" x1={0} y1={50} x2={100} y2={50} />
      </svg>
      {[1, 2, 3, 4].map((n) => <b key={n} className={'rt-ks-c rt-ks-c' + n}>{n}</b>)}
    </div>
  );
}
