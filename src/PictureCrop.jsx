import React, { useEffect, useRef, useState } from 'react';
import { centreCrop, cropRect, dragBy, zoomTo, scaleBounds } from './texturecrop.js';

/* Cutting an uploaded picture to the part that matters, in the shape it will
   be shown at: drag it under the window, zoom with the slider. The geometry
   is texturecrop.js's, so the picture always covers the window. Answers a
   JPEG no bigger than 1600 px along its long side. */
const SHAPES = [
  { id: 'as-is', name: 'As it is' },
  { id: '1:1', name: 'Square' },
  { id: '4:3', name: '4:3' },
  { id: '3:4', name: '3:4' },
  { id: '16:9', name: '16:9' }
];
const WIDE = 360;
const LONGEST = 1600;

export default function PictureCrop({ file, onDone, onCancel }) {
  const [img, setImg] = useState(null);
  const [shape, setShape] = useState('as-is');
  const [st, setSt] = useState(null);
  const drag = useRef(null);
  const url = useRef(null);

  useEffect(() => {
    const u = URL.createObjectURL(file);
    url.current = u;
    const im = new Image();
    im.onload = () => setImg(im);
    im.src = u;
    return () => URL.revokeObjectURL(u);
  }, [file]);

  const ratio = !img ? 1 : shape === 'as-is' ? img.naturalWidth / img.naturalHeight
    : (([a, b]) => a / b)(shape.split(':').map(Number));
  // The window: 360 across, or less for a tall shape so it fits the panel.
  const boxW = Math.round(ratio >= 1 ? WIDE : WIDE * ratio);
  const boxH = Math.round(boxW / ratio);
  useEffect(() => {
    if (img) setSt(centreCrop(img.naturalWidth, img.naturalHeight, boxW, boxH));
  }, [img, boxW, boxH]);

  if (!img || !st) return <p className="rt-vox-hint">Opening the picture…</p>;
  const { min, max } = scaleBounds(img.naturalWidth, img.naturalHeight, boxW, boxH);

  const done = () => {
    const r = cropRect(st);
    const k = Math.min(1, LONGEST / Math.max(r.sw, r.sh));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(r.sw * k)); c.height = Math.max(1, Math.round(r.sh * k));
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, r.sx, r.sy, r.sw, r.sh, 0, 0, c.width, c.height);
    c.toBlob((b) => { if (b) onDone(b); }, 'image/jpeg', 0.9);
  };

  return (
    <div className="rt-crop">
      <div className="rt-crop-win" style={{ width: boxW, height: boxH }}
        onPointerDown={(e) => { drag.current = { x: e.clientX, y: e.clientY }; e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => {
          if (!drag.current) return;
          const dx = e.clientX - drag.current.x, dy = e.clientY - drag.current.y;
          drag.current = { x: e.clientX, y: e.clientY };
          setSt((s) => dragBy(s, dx, dy));
        }}
        onPointerUp={() => { drag.current = null; }}>
        <img src={url.current} alt="" draggable={false}
          style={{ left: st.x, top: st.y, width: img.naturalWidth * st.scale, height: img.naturalHeight * st.scale }} />
      </div>
      <div className="rt-btnrow">
        <label className="rt-shipsel"><span className="rt-shipsel-k">Shape</span>
          <select className="rt-sel" value={shape} aria-label="Shape of the picture" onChange={(e) => setShape(e.target.value)}>
            {SHAPES.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
        <label className="rt-shipsel"><span className="rt-shipsel-k">Zoom</span>
          <input type="range" min={min} max={max} step={(max - min) / 100 || 0.01} value={st.scale} aria-label="Zoom"
            onChange={(e) => setSt((s) => zoomTo(s, Number(e.target.value)))} />
        </label>
      </div>
      <div className="rt-btnrow">
        <button type="button" className="rt-btn" onClick={done}>Use this</button>
        <button type="button" className="rt-btn ghost" onClick={onCancel}>Cancel</button>
        <span className="rt-vox-hint">Drag the picture to choose the part that shows.</span>
      </div>
    </div>
  );
}
