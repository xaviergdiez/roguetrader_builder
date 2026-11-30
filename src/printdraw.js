/* DRAWING THE PRINTED KIT onto a canvas, one sheet's printable area at a time,
   at `pps` pixels a square. printkit.js decided what goes where; this only
   draws it, in ink that photocopies: black outlines, pale fills, no colour a
   printer needs to get right. Every outline is the cutting line. */

import { templateBox } from './printkit.js';

const INK = '#111';
const FAINT = 'rgba(0,0,0,0.18)';
const FILL = 'rgba(0,0,0,0.06)';
const FONT = (px, weight = '') => `${weight} ${Math.round(px)}px Helvetica, Arial, sans-serif`.trim();
const LABEL = 0.6;

const BAND_NAME = { point_blank: 'Point blank', short: 'Short', standard: 'Standard', long: 'Long', extreme: 'Extreme', reach: 'Reach' };
const signed = (n) => (n == null ? '' : n > 0 ? `+${n}` : n === 0 ? '±0' : `${n}`);

export function clearSheet(ctx, w, h) {
  ctx.save();
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

// The squares inside a shape, faint, so it can be lined up on the map's grid.
function gridInside(ctx, x0, y0, w, h, pps) {
  ctx.save();
  ctx.strokeStyle = FAINT;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = Math.ceil(x0 / pps) * pps; x <= x0 + w; x += pps) { ctx.moveTo(x, y0); ctx.lineTo(x, y0 + h); }
  for (let y = Math.ceil(y0 / pps) * pps; y <= y0 + h; y += pps) { ctx.moveTo(x0, y); ctx.lineTo(x0 + w, y); }
  ctx.stroke();
  ctx.restore();
}

/* One template with its label above it, its label's top left at (x, y) in
   pixels. The shape is drawn whole; a caller printing one piece of a big
   template clips and shifts around this. */
export function drawTemplate(ctx, t, x, y, { pps, mps }) {
  const box = templateBox(t, mps);
  const top = y + LABEL * pps;
  const ox = x + box.ox * pps, oy = top + box.oy * pps;
  ctx.save();
  ctx.fillStyle = INK;
  ctx.font = FONT(pps * 0.26, 'bold');
  ctx.textBaseline = 'top';
  ctx.fillText(t.name, x, y + pps * 0.02);
  ctx.font = FONT(pps * 0.2);
  ctx.fillText(t.sub || '', x, y + pps * 0.3);

  const shape = () => {
    ctx.beginPath();
    if (t.kind === 'circle') {
      ctx.arc(ox, oy, (t.radiusM / mps) * pps, 0, Math.PI * 2);
    } else if (t.kind === 'cone') {
      const L = (t.rangeM / mps) * pps;
      const half = (Math.min(180, t.deg || 30) / 2) * Math.PI / 180;
      ctx.moveTo(ox, oy);
      ctx.arc(ox, oy, L, -half, half);
      ctx.closePath();
    } else if (t.kind === 'line') {
      ctx.rect(ox, oy - pps / 2, (t.lengthM / mps) * pps, pps);
    }
  };
  shape();
  ctx.fillStyle = FILL;
  ctx.fill();
  ctx.save();
  ctx.clip();
  gridInside(ctx, x - pps * 50, top - pps * 50, box.w * pps + pps * 100, box.h * pps + pps * 100, pps);
  // Rings a metre apart in a blast and a cone, to read a distance off it.
  ctx.strokeStyle = FAINT;
  ctx.setLineDash([pps * 0.08, pps * 0.08]);
  const reach = t.kind === 'circle' ? t.radiusM : t.kind === 'cone' ? t.rangeM : 0;
  for (let m = 1; m < reach; m++) {
    ctx.beginPath();
    ctx.arc(ox, oy, (m / mps) * pps, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
  shape();
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(2, pps * 0.025);
  ctx.setLineDash([]);
  ctx.stroke();
  // The point it is measured from: the impact, or the nozzle.
  ctx.beginPath();
  const k = pps * 0.12;
  ctx.moveTo(ox - k, oy); ctx.lineTo(ox + k, oy); ctx.moveTo(ox, oy - k); ctx.lineTo(ox, oy + k);
  ctx.lineWidth = Math.max(1.5, pps * 0.02);
  ctx.stroke();
  ctx.restore();
}

/* A sheet of templates: several small ones, or one piece of a big one. */
export function drawTemplateSheet(ctx, page, { pps, mps, w, h }) {
  clearSheet(ctx, w, h);
  for (const it of page.items) {
    if (!it.piece) { drawTemplate(ctx, it.t, it.x * pps, it.y * pps, { pps, mps }); continue; }
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip();
    drawTemplate(ctx, it.t, -it.x * pps, -it.y * pps, { pps, mps });
    ctx.restore();
    // Which piece this is, and marks on the edges it joins to its neighbours.
    const p = it.piece;
    ctx.save();
    ctx.fillStyle = INK;
    ctx.font = FONT(pps * 0.22, 'bold');
    ctx.textBaseline = 'bottom';
    ctx.textAlign = 'right';
    ctx.fillText(`${it.t.name}: piece ${p.i} of ${p.n} (row ${p.row + 1}, column ${p.col + 1})`, w - pps * 0.1, h - pps * 0.08);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.setLineDash([pps * 0.15, pps * 0.1]);
    ctx.beginPath();
    if (p.col < p.cols - 1) { ctx.moveTo(w - 1, 0); ctx.lineTo(w - 1, h); }
    if (p.row < p.rows - 1) { ctx.moveTo(0, h - 1); ctx.lineTo(w, h - 1); }
    ctx.stroke();
    ctx.restore();
  }
}

/* Two range rulers across the sheet, one square tall each, numbered in metres
   on this deck; the second carries on where the first stops, to join end to
   end for a longer one. */
export function drawRulers(ctx, { pps, mps, across, y0 = 0, x0 = 0, count = 2 }) {
  ctx.save();
  ctx.translate(x0, 0);
  for (let k = 0; k < count; k++) {
    const y = y0 + k * pps * 1.6;
    const start = k * across;
    ctx.fillStyle = INK;
    ctx.font = FONT(pps * 0.2, 'bold');
    ctx.textBaseline = 'bottom';
    ctx.fillText(k === 0 ? `Range ruler (1 square = ${mps} m)` : 'Range ruler, continued', 0, y - 2);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.strokeRect(0, y, across * pps, pps * 0.8);
    ctx.font = FONT(pps * 0.18);
    ctx.textBaseline = 'top';
    for (let i = 0; i <= across; i++) {
      const x = i * pps;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + pps * (i % 5 === 0 ? 0.45 : 0.25));
      ctx.stroke();
      if (i > 0 && (i % (mps >= 2 ? 1 : 2) === 0 || i === across)) {
        const metres = (start + i) * mps;
        ctx.textAlign = i === across ? 'right' : 'center';
        ctx.fillText(`${metres}m`, i === across ? x - 2 : x, y + pps * 0.48);
      }
    }
    ctx.textAlign = 'left';
  }
  ctx.restore();
  return y0 + count * pps * 1.6;
}

// The scatter compass, centred on (cx, cy).
export function drawScatter(ctx, spec, { pps, cx, cy, maxR }) {
  ctx.save();
  const rings = spec.rings.filter((r) => r.squares * pps <= maxR);
  const R = rings.length ? rings[rings.length - 1].squares * pps : maxR;
  ctx.strokeStyle = FAINT;
  ctx.lineWidth = 1.5;
  ctx.fillStyle = INK;
  ctx.font = FONT(pps * 0.18);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  for (const r of rings) {
    ctx.beginPath(); ctx.arc(cx, cy, r.squares * pps, 0, Math.PI * 2); ctx.stroke();
    ctx.fillText(`${r.metres}m`, cx + 3, cy - r.squares * pps + pps * 0.12);
  }
  // Ten wedges, numbered, 1 straight up the page: the way it was thrown.
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  for (const d of spec.dirs) {
    const a = ((d.deg - 18) - 90) * Math.PI / 180;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); ctx.stroke();
    const m = (d.deg - 90) * Math.PI / 180;
    ctx.font = FONT(pps * 0.42, 'bold');
    ctx.textAlign = 'center';
    ctx.fillText(String(d.n), cx + Math.cos(m) * (R + pps * 0.4), cy + Math.sin(m) * (R + pps * 0.4));
  }
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
  // The arrow: the direction of the throw.
  ctx.beginPath();
  ctx.moveTo(cx, cy + R * 0.25); ctx.lineTo(cx, cy - R * 0.55);
  ctx.moveTo(cx - pps * 0.2, cy - R * 0.55 + pps * 0.3); ctx.lineTo(cx, cy - R * 0.55); ctx.lineTo(cx + pps * 0.2, cy - R * 0.55 + pps * 0.3);
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
  return R;
}

// A sheet of status tokens: circles one square across, each with its name.
export function drawTokens(ctx, tokens, { pps }) {
  ctx.save();
  for (const t of tokens) {
    const r = (t.size * pps) / 2;
    const cx = t.x * pps + r, cy = t.y * pps + r;
    ctx.beginPath(); ctx.arc(cx, cy, r - 1, 0, Math.PI * 2);
    ctx.fillStyle = '#fff'; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.82, 0, Math.PI * 2);
    ctx.strokeStyle = FAINT; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = INK;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // Up to two lines, shrunk to fit inside the ring.
    const words = String(t.label).split(' ');
    const lines = words.length > 1 && t.label.length > 8
      ? [words.slice(0, Math.ceil(words.length / 2)).join(' '), words.slice(Math.ceil(words.length / 2)).join(' ')]
      : [t.label];
    let size = pps * 0.22;
    ctx.font = FONT(size, 'bold');
    while (size > pps * 0.1 && lines.some((l) => ctx.measureText(l).width > r * 1.55)) { size -= 1; ctx.font = FONT(size, 'bold'); }
    lines.forEach((l, i) => ctx.fillText(l, cx, cy + (i - (lines.length - 1) / 2) * size * 1.1));
  }
  ctx.restore();
}

/* The range card: a table, one weapon a row. Returns how far down it got so
   the caller can start another sheet. `rows` from printkit.rangeCard. */
export function drawRangeCard(ctx, rows, { w, h, pps, mps, title = 'Range card' }) {
  clearSheet(ctx, w, h);
  const line = pps * 0.32;
  let y = pps * 0.2;
  ctx.save();
  ctx.fillStyle = INK;
  ctx.textBaseline = 'top';
  ctx.font = FONT(pps * 0.32, 'bold');
  ctx.fillText(title, 0, y);
  y += line * 1.4;
  ctx.font = FONT(pps * 0.19);
  ctx.fillText(`Bands in metres, then squares on this deck (1 square = ${mps} m), then the modifier to hit.`, 0, y);
  y += line * 1.4;
  const left = [];
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const need = line * (r.bands.length ? 2.4 : 2.2);
    if (y + need > h) { left.push(...rows.slice(i)); break; }
    ctx.font = FONT(pps * 0.22, 'bold');
    ctx.fillText(`${r.name}${r.kind ? `  ·  ${r.kind}` : ''}${r.blastM ? `  ·  Blast (${r.blastM})` : ''}`, 0, y);
    y += line;
    ctx.font = FONT(pps * 0.19);
    const parts = r.bands.length
      ? r.bands.map((b) => `${BAND_NAME[b.band] || b.band} ${b.metres}m (${b.squares} sq)${b.mod != null ? ` ${signed(b.mod)}` : ''}`)
      : [r.text || ''];
    // Band by band, onto a new line when the next would run off the sheet.
    let x = pps * 0.2;
    const gap = pps * 0.3;
    for (const part of parts) {
      const pw = ctx.measureText(part).width;
      if (x > pps * 0.2 && x + pw > w) { x = pps * 0.2; y += line * 0.85; }
      ctx.fillText(part, x, y);
      x += pw + gap;
    }
    y += line * 1.3;
    ctx.strokeStyle = FAINT;
    ctx.beginPath(); ctx.moveTo(0, y - line * 0.2); ctx.lineTo(w, y - line * 0.2); ctx.stroke();
  }
  ctx.restore();
  return left;
}

/* The GM's key: marks over a small copy of the deck, drawn at `s` pixels a
   square from (x0, y0). The deck picture itself is painted by the caller. */
export function drawKeyMarks(ctx, m, { s, x0, y0, hazardTypes, coverTypes }) {
  const parse = (k) => { const [x, y] = k.split(',').map(Number); return { x, y }; };
  ctx.save();
  // Hazards: a tint and a letter.
  for (const [k, id] of Object.entries(m.hazards || {})) {
    const p = parse(k);
    const def = hazardTypes.find((hz) => hz.id === id);
    ctx.fillStyle = (def && def.colour ? def.colour : '#f60') + '66';
    ctx.fillRect(x0 + p.x * s, y0 + p.y * s, s, s);
    ctx.fillStyle = INK;
    ctx.font = FONT(s * 0.55, 'bold');
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(((def && def.name) || id)[0].toUpperCase(), x0 + (p.x + 0.5) * s, y0 + (p.y + 0.5) * s);
  }
  // Cover: a small square with its armour value.
  for (const [k, id] of Object.entries(m.cover || {})) {
    const p = parse(k);
    const def = coverTypes.find((c) => c.id === id);
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = INK; ctx.lineWidth = 1;
    const a = s * 0.18;
    ctx.fillRect(x0 + p.x * s + a, y0 + p.y * s + a, s - 2 * a, s - 2 * a);
    ctx.strokeRect(x0 + p.x * s + a, y0 + p.y * s + a, s - 2 * a, s - 2 * a);
    ctx.fillStyle = INK;
    ctx.font = FONT(s * 0.38, 'bold');
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(def ? String(def.ap) : '?', x0 + (p.x + 0.5) * s, y0 + (p.y + 0.5) * s);
  }
  // Triggers: dashed outline round each square, and its number on the first.
  (m.triggers || []).forEach((t, i) => {
    ctx.strokeStyle = '#c00';
    ctx.lineWidth = Math.max(1.5, s * 0.08);
    ctx.setLineDash([s * 0.2, s * 0.12]);
    for (const k of t.cells || []) {
      const p = parse(k);
      ctx.strokeRect(x0 + p.x * s + 1, y0 + p.y * s + 1, s - 2, s - 2);
    }
    ctx.setLineDash([]);
    if (t.cells && t.cells.length) {
      const p = parse(t.cells[0]);
      const r = s * 0.42;
      ctx.beginPath(); ctx.arc(x0 + p.x * s + r, y0 + p.y * s + r, r, 0, Math.PI * 2);
      ctx.fillStyle = '#c00'; ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = FONT(r * 1.1, 'bold');
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(i + 1), x0 + p.x * s + r, y0 + p.y * s + r + 1);
    }
  });
  ctx.restore();
}

/* The key's legend under the map: hazards and cover present, and every
   trigger with what sets it off and the GM's note. Wraps long notes. */
export function drawKeyLegend(ctx, m, { x0, y0, w, pps, hazardTypes, coverTypes, whenName }) {
  ctx.save();
  ctx.fillStyle = INK;
  ctx.textBaseline = 'top';
  const line = pps * 0.26;
  let y = y0;
  const wrap = (text, x, size, weight = '') => {
    ctx.font = FONT(size, weight);
    const words = String(text).split(/\s+/);
    let cur = '';
    for (const word of words) {
      const next = cur ? `${cur} ${word}` : word;
      if (ctx.measureText(next).width > w - x && cur) { ctx.fillText(cur, x0 + x, y); y += size * 1.25; cur = word; } else cur = next;
    }
    if (cur) { ctx.fillText(cur, x0 + x, y); y += size * 1.25; }
  };
  const hz = [...new Set(Object.values(m.hazards || {}))];
  if (hz.length) {
    wrap('Hazards: ' + hz.map((id) => {
      const d = hazardTypes.find((x) => x.id === id);
      return d ? `${d.name[0].toUpperCase()} ${d.name}` : id;
    }).join('   '), 0, pps * 0.2, 'bold');
  }
  const cv = [...new Set(Object.values(m.cover || {}))];
  if (cv.length) {
    wrap('Cover (number = armour points): ' + cv.map((id) => {
      const d = coverTypes.find((x) => x.id === id);
      return d ? `${d.ap} ${d.name}` : id;
    }).join('   '), 0, pps * 0.2, 'bold');
  }
  if ((m.triggers || []).length) {
    y += line * 0.4;
    wrap('Triggers', 0, pps * 0.22, 'bold');
    (m.triggers || []).forEach((t, i) => {
      wrap(`${i + 1}. ${t.name || 'Trigger'} (${whenName(t.when)}${t.once ? ', once' : ', every time'}${t.armed ? '' : ', spent'})${t.note ? `: ${t.note}` : ''}`, pps * 0.1, pps * 0.19);
    });
  }
  ctx.restore();
  return y;
}
