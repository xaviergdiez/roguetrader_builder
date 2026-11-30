// Self-check for printpdf.js. Run: node src/printpdf.check.mjs
import assert from 'node:assert/strict';
import { printPlan, buildPdf, sheetPage, PAPERS, MARGIN_PT } from './printpdf.js';

/* ---- the plan ---- */
// A4 landscape inside 0.4" margins and a label strip: 10 across, 7 down at an inch.
const p = printPlan({ cols: 30, rows: 20, paper: 'a4' });
assert.equal(p.landscape, true, 'a wide deck goes on landscape sheets when that takes fewer');
assert.equal(p.across, 10);
assert.equal(p.down, 7);
assert.equal(p.tiles.length, p.sheetsAcross * p.sheetsDown);
assert.deepEqual(p.tiles[0], { label: 'A1', x: 0, y: 0, w: 10, h: 7 });
const last = p.tiles[p.tiles.length - 1];
assert.equal(last.x + last.w, 30, 'the last column of sheets reaches the edge');
assert.equal(last.y + last.h, 20);
// Every square is on exactly one sheet.
const seen = new Map();
for (const t of p.tiles) for (let y = t.y; y < t.y + t.h; y++) for (let x = t.x; x < t.x + t.w; x++) seen.set(`${x},${y}`, (seen.get(`${x},${y}`) || 0) + 1);
assert.equal(seen.size, 600);
assert.ok([...seen.values()].every((n) => n === 1));
// Sheets with nothing on them are left out when asked.
const sparse = printPlan({ cols: 30, rows: 20, used: (x, y) => x < 5 && y < 5 });
assert.equal(sparse.tiles.length, 1);
assert.equal(printPlan({ cols: 30, rows: 20, used: () => false, skipEmpty: false }).tiles.length, p.tiles.length);
// 25 mm squares fit one more across; Letter is wider.
assert.ok(printPlan({ cols: 30, rows: 20, square: 'mm25' }).across >= p.across);
assert.equal(printPlan({ cols: 8, rows: 8, paper: 'letter' }).paper, 'Letter');
assert.equal(printPlan({ cols: 7, rows: 7, paper: 'letter' }).tiles.length, 1);

/* ---- the file ---- */
// A tiny but real JPEG is not needed to check the structure: any bytes will do.
const img = { bytes: new Uint8Array([0xff, 0xd8, 1, 2, 3, 0xff, 0xd9]), pxW: 10, pxH: 6 };
const pages = p.tiles.slice(0, 2).map((t) => sheetPage(p, t, img, 'Deck 1'));
assert.equal(pages[0].image.w, 10 * 72, 'at true size: ten squares, ten inches');
assert.equal(pages[0].image.x, MARGIN_PT);
const bytes = buildPdf(pages, { title: 'Deck (1)' });
const text = new TextDecoder('latin1').decode(bytes);
assert.ok(text.startsWith('%PDF-1.4'));
assert.ok(text.trimEnd().endsWith('%%EOF'));
assert.ok(text.includes('/Count 2'));
assert.ok(text.includes('/Title (Deck \\(1\\))'), 'brackets escaped');
assert.ok(text.includes('one square. Sheet A1'));
// The cross-reference table points at each object.
const xrefAt = Number(text.match(/startxref\n(\d+)/)[1]);
assert.ok(text.slice(xrefAt).startsWith('xref'));
const entries = text.slice(xrefAt).split('\n').slice(3).filter((l) => / n $/.test(l));
for (const [i, e] of entries.entries()) {
  const off = Number(e.slice(0, 10));
  assert.ok(text.slice(off).startsWith(`${i + 1} 0 obj`), `object ${i + 1} is where the table says`);
}
assert.deepEqual(Object.keys(PAPERS), ['a4', 'letter']);

console.log('printpdf OK');

/* ---- kit pages ---- */
{
  const { printPlan: pp, kitPage, kitArea } = await import('./printpdf.js');
  const plan = pp({ cols: 30, rows: 20, paper: 'a4', square: 'inch' });
  const area = kitArea(plan);
  assert.ok(area.w > 0 && area.h > 0 && area.w <= plan.pageW && area.h <= plan.pageH);
  const page = kitPage(plan, { bytes: new Uint8Array([1]), pxW: 10, pxH: 10 }, 'Templates 1 of 2.');
  assert.equal(page.image.w, area.w);
  assert.equal(page.lines.length, 3, 'the ruler');
  assert.match(page.texts[0][3], /one square\. Templates 1 of 2\./);
  const key = kitPage(plan, { bytes: new Uint8Array([1]), pxW: 10, pxH: 10 }, 'GM key.', { trueScale: false });
  assert.equal(key.lines.length, 0, 'no ruler on a sheet that is not to scale');
  console.log('printpdf kit ok');
}
