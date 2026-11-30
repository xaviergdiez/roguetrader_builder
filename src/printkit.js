/* THE PRINTED KIT: what goes in the PDF besides the deck itself, for a table
   that plays on paper. Cut-out templates at the same true scale as the map
   sheets (blasts, flame cones, psychic shapes, a range ruler), a range card
   for every weapon the crew carries, status tokens, a scatter compass, and a
   key to the deck for the GM's eyes only.

   This module works out WHAT goes on the sheets and WHERE, in squares. It
   draws nothing: printdraw.js puts it on a canvas, and printpdf.js turns the
   canvas into a page.

   A template too big for one sheet (a 20 m flamer cone at an inch a square)
   is split across as many sheets as it takes, with its piece numbers, the
   same way the deck is: cut out and taped, it is the size the table measures.

   Pure: see printkit.check.mjs. */

import { rangeRings } from './battlemap.js';

const GAP = 0.5;          // squares between templates on a sheet, for the scissors
const LABEL = 0.6;        // squares above each template for its name

/* ------------------------------ what to print ------------------------------ */

const sq = (metres, mps) => (Number(metres) || 0) / (mps || 1);
const fmt = (n) => (Math.round(n * 10) / 10).toString();

/* The set every table gets: blasts of 1 to 6 metres, the two flamers' cones at
   the overlay's cone angle, and a range ruler. Blast (X) is a radius in
   metres from the point of impact, as the overlay draws it. */
export function standardTemplates({ coneDeg = 30 } = {}) {
  const out = [];
  for (let r = 1; r <= 6; r++) {
    out.push({ id: `blast-${r}`, kind: 'circle', name: `Blast (${r})`, sub: `${r} m radius`, radiusM: r });
  }
  out.push({ id: 'cone-hand-flamer', kind: 'cone', name: 'Hand flamer', sub: `10 m, ${coneDeg}°`, rangeM: 10, deg: coneDeg });
  out.push({ id: 'cone-flamer', kind: 'cone', name: 'Flamer', sub: `20 m, ${coneDeg}°`, rangeM: 20, deg: coneDeg });
  return out;
}

/* A template for each weapon or power that HAS a shape. `items` are overlay
   descriptions as BattleMap builds them (weaponOverlay, powerOverlay), each
   with `name` and `who` (whose it is). A plain gun has no shape, only range
   bands, and goes on the range card instead (rangeCard). */
export function crewTemplates(items, { coneDeg = 30 } = {}) {
  const out = [];
  const seen = new Set();
  const add = (t) => { if (!seen.has(t.id)) { seen.add(t.id); out.push(t); } };
  for (const it of items || []) {
    if (!it) continue;
    const who = it.who ? ` (${it.who})` : '';
    const base = String(it.name || 'Weapon');
    const key = base.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    if (it.blastM > 0) {
      add({ id: `w-blast-${key}`, kind: 'circle', name: base + who, sub: `Blast (${it.blastM})`, radiusM: it.blastM });
    }
    if ((it.isFlame || it.overlayKind === 'cone') && it.range > 0) {
      const deg = it.coneDeg || coneDeg;
      add({ id: `w-cone-${key}`, kind: 'cone', name: base + who, sub: `${it.range} m, ${deg}°`, rangeM: it.range, deg });
    }
    if (it.overlayKind === 'burst' && it.burstM > 0) {
      add({ id: `w-burst-${key}`, kind: 'circle', name: base + who, sub: `${it.burstM} m radius`, radiusM: it.burstM });
    }
    if (it.overlayKind === 'line' && it.lineM > 0) {
      add({ id: `w-line-${key}`, kind: 'line', name: base + who, sub: `${it.lineM} m line`, lengthM: it.lineM });
    }
    if (it.isField && it.auraM > 1) {
      add({ id: `w-aura-${key}`, kind: 'circle', name: base + who, sub: `${it.auraM} m aura`, radiusM: it.auraM });
    }
  }
  return out;
}

/* The standard set and the crew's, without printing the same shape twice:
   a crew flamer IS the standard Flamer cone, so the standard one is labelled
   with whose it is instead of a second copy being cut out. */
const shapeKey = (t) => `${t.kind}:${t.radiusM || ''}:${t.rangeM || ''}:${t.deg || ''}:${t.lengthM || ''}`;
export function mergeTemplates(standard, crew) {
  const out = standard.map((t) => ({ ...t }));
  const byShape = new Map(out.map((t) => [shapeKey(t), t]));
  for (const t of crew || []) {
    const same = byShape.get(shapeKey(t));
    if (same) {
      same.also = [...(same.also || []), t.name];
      same.sub = `${same.sub}; also ${same.also.join(', ')}`;
    } else {
      out.push(t);
      byShape.set(shapeKey(t), t);
    }
  }
  return out;
}

/* The range card: every weapon with a range, its bands in metres and in
   squares on this deck, and what each band does to the roll. Melee weapons
   show their reach. Psychic powers show their range text. */
export function rangeCard(items, map) {
  const mps = (map && map.metresPerSquare) || 1;
  const rows = [];
  for (const it of items || []) {
    if (!it) continue;
    const name = `${it.name || 'Weapon'}${it.who ? ` (${it.who})` : ''}`;
    if (it.isMelee) {
      rows.push({ name, kind: 'Melee', bands: [{ band: 'reach', metres: it.reachM || 1, squares: fmt(sq(it.reachM || 1, mps)), mod: null }] });
      continue;
    }
    if (it.power) {
      rows.push({ name, kind: it.power === 'nav' ? 'Navigator power' : 'Psychic power', text: it.rangeText || it.note || '', bands: [] });
      continue;
    }
    if (!(it.range > 0)) continue;
    const bands = rangeRings(it.range, map).slice().reverse()
      .map((r) => ({ band: r.band, metres: fmt(r.metres), squares: fmt(r.radius), mod: r.mod }));
    rows.push({ name, kind: it.kind || '', bands, blastM: it.blastM || null });
  }
  return rows;
}

// The status tokens: each condition a few times, one square across.
export function tokenList(conditions, copies = 3) {
  const out = [];
  for (const c of conditions || []) for (let i = 0; i < copies; i++) out.push({ id: `${c.id}-${i}`, label: c.name });
  return out;
}

/* ------------------------------ sizes ------------------------------ */

/* How much room a template takes, in squares, with its origin: a circle is its
   diameter; a cone points right from its tip at the left edge, middle height;
   a line is its length by one square. */
export function templateBox(t, mps = 1) {
  if (t.kind === 'circle') {
    const d = 2 * sq(t.radiusM, mps);
    return { w: d, h: d, ox: d / 2, oy: d / 2 };
  }
  if (t.kind === 'cone') {
    const L = sq(t.rangeM, mps);
    const half = Math.min(180, Math.max(1, Number(t.deg) || 30)) / 2 * Math.PI / 180;
    // The tip and the arc, sampled: the box of the whole wedge.
    let minX = 0, maxX = 0, minY = 0, maxY = 0;
    for (let i = 0; i <= 32; i++) {
      const a = -half + (2 * half * i) / 32;
      const x = Math.cos(a) * L, y = Math.sin(a) * L;
      minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    }
    return { w: maxX - minX, h: Math.max(0.5, maxY - minY), ox: -minX, oy: -minY };
  }
  if (t.kind === 'line') {
    return { w: sq(t.lengthM, mps), h: 1, ox: 0, oy: 0.5 };
  }
  return { w: 1, h: 1, ox: 0, oy: 0 };
}

/* ------------------------------ laying sheets out ------------------------------ */

/* Templates onto sheets of `across` by `down` squares. Each comes back as a
   placement { t, box, x, y } (top left of its label, in squares) on a page.
   One too big for a sheet gets pages of its own, one per piece, each
   { t, box, piece: { i, n, col, row, cols, rows }, x, y } with x and y the
   offset of that piece into the template. Shelves, tallest first. */
export function layTemplates(templates, { across, down, mps = 1 }) {
  const pages = [];
  const fits = [];
  for (const t of templates || []) {
    const box = templateBox(t, mps);
    const w = box.w, h = box.h + LABEL;
    if (w <= across && h <= down) fits.push({ t, box, w, h });
    else {
      // Split: as many pieces as it takes each way, the label on the first.
      const cols = Math.ceil(box.w / across), rows = Math.ceil((box.h + LABEL) / down);
      const n = cols * rows;
      let i = 0;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          i++;
          pages.push({ big: true, items: [{ t, box, piece: { i, n, col: c, row: r, cols, rows }, x: c * across, y: r * down }] });
        }
      }
    }
  }
  fits.sort((a, b) => b.h - a.h || b.w - a.w);
  let page = null, shelfY = 0, shelfH = 0, x = 0;
  for (const f of fits) {
    if (!page) { page = { big: false, items: [] }; shelfY = 0; shelfH = 0; x = 0; }
    if (x > 0 && x + f.w > across) { shelfY += shelfH + GAP; x = 0; shelfH = 0; }
    if (shelfY + f.h > down) {
      pages.push(page);
      page = { big: false, items: [] }; shelfY = 0; shelfH = 0; x = 0;
    }
    page.items.push({ t: f.t, box: f.box, x, y: shelfY });
    x += f.w + GAP;
    shelfH = Math.max(shelfH, f.h);
  }
  if (page && page.items.length) pages.push(page);
  // Sheets that hold several templates first, then the big ones in order.
  return [...pages.filter((p) => !p.big), ...pages.filter((p) => p.big)];
}

// Tokens onto sheets: a grid of one-square circles with a little air between.
export function layTokens(tokens, { across, down, size = 1 }) {
  const step = size + 0.25;
  const perRow = Math.max(1, Math.floor((across + 0.25) / step));
  const perCol = Math.max(1, Math.floor((down + 0.25) / step));
  const per = perRow * perCol;
  const pages = [];
  (tokens || []).forEach((tk, i) => {
    const p = Math.floor(i / per), k = i % per;
    if (!pages[p]) pages[p] = [];
    pages[p].push({ ...tk, x: (k % perRow) * step, y: Math.floor(k / perRow) * step, size });
  });
  return pages;
}

/* ------------------------------ the scatter compass ------------------------------
   HOUSE: ten equal directions, 1 straight on (the way it was thrown) and the
   rest clockwise, so one d10 gives the direction. The core book's own diagram
   pairs some numbers on fewer directions; a table that uses it can ignore
   the numbers and keep the rings. Rings mark metres on this deck, out to
   10 m: a thrown Blast weapon that misses scatters 1d5 m. */
export function scatterSpec(mps = 1, maxM = 10) {
  const dirs = Array.from({ length: 10 }, (_, i) => ({ n: i + 1, deg: i * 36 }));
  const rings = [];
  for (let m = 1; m <= maxM; m++) rings.push({ metres: m, squares: sq(m, mps) });
  return { dirs, rings };
}

/* The GM key's scale: the whole deck on one sheet's printable area, never
   bigger than true scale. Returns squares to points. */
export function keyScale({ cols, rows, areaW, areaH, squarePt, legendPt = 0 }) {
  const s = Math.min(areaW / cols, (areaH - legendPt) / rows, squarePt);
  return Math.max(1, s);
}
