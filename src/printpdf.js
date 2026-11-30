/* PRINTING A DECK at true scale: one square to the inch (or 25 mm), split
   across as many sheets of A4 or Letter as it takes, for a table that plays
   on paper with miniatures.

   printPlan works out the tiles: how many squares fit on a sheet inside its
   margins, which way round the sheets go (whichever needs fewer), and which
   squares each sheet carries. Sheets with no deck on them can be left out.
   Every sheet carries its place in the grid (A1, A2, B1...) and a ruler of
   exactly one square, so a printer that shrank the page "to fit" is caught
   before the miniatures go down.

   buildPdf writes the file itself, by hand: a page per sheet, the deck as a
   JPEG on it, lines and Helvetica text over it. Nothing is embedded but the
   pictures, so the file is small and any PDF reader prints it.

   Pure: see printpdf.check.mjs. */

export const PAPERS = {
  a4: { name: 'A4', w: 595.28, h: 841.89 },          // points (1/72 inch)
  letter: { name: 'Letter', w: 612, h: 792 }
};
export const SQUARE_SIZES = { inch: { name: '1 inch', pt: 72 }, mm25: { name: '25 mm', pt: (25 / 25.4) * 72 } };
export const MARGIN_PT = 0.4 * 72;       // printers cannot print to the edge
export const LABEL_PT = 0.25 * 72;       // room for the label along the bottom

/* The sheets for a deck of `cols` by `rows` squares. `used(x, y)` says
   whether a square has anything on it, for leaving empty sheets out. */
export function printPlan({ cols, rows, paper = 'a4', square = 'inch', skipEmpty = true, used = () => true }) {
  const P = PAPERS[paper] || PAPERS.a4;
  const S = (SQUARE_SIZES[square] || SQUARE_SIZES.inch).pt;
  const fit = (w, h) => ({ across: Math.floor((w - 2 * MARGIN_PT) / S), down: Math.floor((h - 2 * MARGIN_PT - LABEL_PT) / S) });
  const options = [
    { landscape: false, w: P.w, h: P.h, ...fit(P.w, P.h) },
    { landscape: true, w: P.h, h: P.w, ...fit(P.h, P.w) }
  ].filter((o) => o.across > 0 && o.down > 0).map((o) => ({ ...o, sheetsAcross: Math.ceil(cols / o.across), sheetsDown: Math.ceil(rows / o.down) }));
  if (!options.length) return null;
  options.sort((a, b) => a.sheetsAcross * a.sheetsDown - b.sheetsAcross * b.sheetsDown || (a.landscape ? 1 : -1));
  const o = options[0];
  const tiles = [];
  for (let j = 0; j < o.sheetsDown; j++) {
    for (let i = 0; i < o.sheetsAcross; i++) {
      const x = i * o.across, y = j * o.down;
      const w = Math.min(o.across, cols - x), h = Math.min(o.down, rows - y);
      let any = !skipEmpty;
      for (let yy = y; yy < y + h && !any; yy++) for (let xx = x; xx < x + w && !any; xx++) if (used(xx, yy)) any = true;
      if (!any) continue;
      tiles.push({ label: `${String.fromCharCode(65 + (j % 26))}${i + 1}`, x, y, w, h });
    }
  }
  return {
    paper: P.name, landscape: o.landscape, pageW: o.w, pageH: o.h, squarePt: S,
    across: o.across, down: o.down, sheetsAcross: o.sheetsAcross, sheetsDown: o.sheetsDown, tiles
  };
}

/* ------------------------------- the PDF itself ------------------------------- */

const enc = new TextEncoder();
const num = (v) => (Math.round(v * 100) / 100).toString();
// Text in a PDF string: brackets and backslashes escaped, plain ASCII only.
const pdfText = (s) => String(s).replace(/[^\x20-\x7e]/g, '-').replace(/([\\()])/g, '\\$1');

/* pages: [{ w, h (points), image: { bytes (JPEG), pxW, pxH, x, y, w, h (points,
   from the bottom left) }, lines: [[x1, y1, x2, y2, width, grey]], texts:
   [[x, y, size, text]] }]. Returns the file as bytes. */
export function buildPdf(pages, { title = 'Battle map' } = {}) {
  const chunks = [];
  let length = 0;
  const offsets = [];
  const push = (data) => { const b = typeof data === 'string' ? enc.encode(data) : data; chunks.push(b); length += b.length; };
  const object = (id, body, stream = null) => {
    offsets[id] = length;
    push(`${id} 0 obj\n${body}\n`);
    if (stream) { push('stream\n'); push(stream); push('\nendstream\n'); }
    push('endobj\n');
  };
  push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  // 1 catalog, 2 pages, 3 font, 4 info; then per page: page, contents, image.
  const pageIds = pages.map((_, i) => 5 + i * 3);
  object(1, '<< /Type /Catalog /Pages 2 0 R >>');
  object(2, `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>`);
  object(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  object(4, `<< /Title (${pdfText(title)}) /Producer (Rogue Trader builder) >>`);
  pages.forEach((p, i) => {
    const id = pageIds[i], cid = id + 1, iid = id + 2;
    const ops = [];
    if (p.image) ops.push(`q ${num(p.image.w)} 0 0 ${num(p.image.h)} ${num(p.image.x)} ${num(p.image.y)} cm /Im0 Do Q`);
    for (const [x1, y1, x2, y2, w = 0.5, grey = 0] of p.lines || []) ops.push(`${num(grey)} G ${num(w)} w ${num(x1)} ${num(y1)} m ${num(x2)} ${num(y2)} l S`);
    for (const [x, y, size, text] of p.texts || []) ops.push(`BT /F1 ${num(size)} Tf 0 g ${num(x)} ${num(y)} Td (${pdfText(text)}) Tj ET`);
    const content = enc.encode(ops.join('\n'));
    object(id, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${num(p.w)} ${num(p.h)}] /Contents ${cid} 0 R`
      + ` /Resources << /Font << /F1 3 0 R >>${p.image ? ` /XObject << /Im0 ${iid} 0 R >>` : ''} >> >>`);
    object(cid, `<< /Length ${content.length} >>`, content);
    if (p.image) {
      object(iid, `<< /Type /XObject /Subtype /Image /Width ${p.image.pxW} /Height ${p.image.pxH}`
        + ` /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.image.bytes.length} >>`, p.image.bytes);
    } else {
      object(iid, '<< >>');
    }
  });
  const count = 5 + pages.length * 3;
  const xref = length;
  let table = `xref\n0 ${count}\n0000000000 65535 f \n`;
  for (let id = 1; id < count; id++) table += `${String(offsets[id] || 0).padStart(10, '0')} 00000 n \n`;
  push(table);
  push(`trailer\n<< /Size ${count} /Root 1 0 R /Info 4 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  const out = new Uint8Array(length);
  let at = 0;
  for (const c of chunks) { out.set(c, at); at += c.length; }
  return out;
}

/* One sheet's page, laid out: the tile's picture at true size from the top
   left inside the margins, a hairline frame round it, and along the bottom
   its place in the grid, which squares it carries, and a one-square ruler. */
export function sheetPage(plan, tile, image, deckName = '') {
  const S = plan.squarePt;
  const w = tile.w * S, h = tile.h * S;
  const left = MARGIN_PT, top = plan.pageH - MARGIN_PT;
  const bottom = top - h;
  const rulerY = bottom - 14;
  return {
    w: plan.pageW, h: plan.pageH,
    image: { ...image, x: left, y: bottom, w, h },
    lines: [
      [left, bottom, left + w, bottom, 0.4, 0.4], [left + w, bottom, left + w, top, 0.4, 0.4],
      [left, top, left + w, top, 0.4, 0.4], [left, bottom, left, top, 0.4, 0.4],
      // The ruler: exactly one square, with ticks at its ends.
      [left, rulerY, left + S, rulerY, 1, 0], [left, rulerY - 3, left, rulerY + 3, 1, 0], [left + S, rulerY - 3, left + S, rulerY + 3, 1, 0]
    ],
    texts: [
      [left + S + 8, rulerY - 3, 8, `<- one square. Sheet ${tile.label} of ${plan.sheetsDown} x ${plan.sheetsAcross}: columns ${tile.x + 1}-${tile.x + tile.w}, rows ${tile.y + 1}-${tile.y + tile.h}${deckName ? `. ${deckName}` : ''}. Print at 100%, not "fit to page".`]
    ]
  };
}

/* A page of the kit (templates, tokens, the range card, the GM's key): one
   picture filling the printable area from the top left, and along the bottom
   what it is and, when it is at true scale, the one-square ruler to check the
   printer by. */
export function kitArea(plan) {
  return { w: plan.pageW - 2 * MARGIN_PT, h: plan.pageH - 2 * MARGIN_PT - LABEL_PT };
}
export function kitPage(plan, image, label, { trueScale = true } = {}) {
  const S = plan.squarePt;
  const area = kitArea(plan);
  const left = MARGIN_PT, top = plan.pageH - MARGIN_PT;
  const bottom = top - area.h;
  const rulerY = bottom - 14;
  const lines = trueScale
    ? [[left, rulerY, left + S, rulerY, 1, 0], [left, rulerY - 3, left, rulerY + 3, 1, 0], [left + S, rulerY - 3, left + S, rulerY + 3, 1, 0]]
    : [];
  return {
    w: plan.pageW, h: plan.pageH,
    image: { ...image, x: left, y: bottom, w: area.w, h: area.h },
    lines,
    texts: [[trueScale ? left + S + 8 : left, rulerY - 3, 8,
      `${trueScale ? '<- one square. ' : ''}${label}${trueScale ? ' Print at 100%, not "fit to page".' : ''}`]]
  };
}
