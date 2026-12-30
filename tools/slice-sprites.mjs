/* Cuts the master sprite sheets into the tokens the app draws.

   Run by hand, not by the build, and the output is committed:

     node tools/slice-sprites.mjs            # art/sprites -> public/maps/tokens
     node tools/slice-sprites.mjs --size 320 # bigger tokens
     node tools/slice-sprites.mjs --dry      # say what it would do
     node tools/slice-sprites.mjs --wreckage # only the wreckage sheets (tools/wreckage-sheets.mjs)

   WHY THE MASTERS ARE NOT IN public/
   A sheet is a 2048px JPEG weighing about 3MB, and there are nine. Left where
   they arrived — public/maps/sprites — every one of them is a static asset on
   the deployment, 29MB of art shipped to hold 3MB of tokens, and any of it a
   stray URL could pull down in full. They live in art/ instead, which Vite
   does not copy, and this tool is the only thing that reads them.

   WHY sharp IS A devDependency
   It is a native library and it is big, and it never runs in the browser or in
   a Vercel function: it runs here, on a desktop, when new art arrives. The
   browser does the same job with a canvas (see src/BattleMap.jsx, which cuts
   up sheets the GM generates during a session) using the same keying rules out
   of src/spritesheet.js, so the two cannot drift. */

import { readdir, mkdir, writeFile, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import sharp from 'sharp';
import {
  SHEET_CELLS, SPRITE_SLOTS, SHEET_FOR_THEME, TOKENS_BORROWED, VOID_SLOTS, cellRect, keyBlack, keyCells, voidKeyOptions,
  cellCoverage, MIN_COVERAGE, WRECK_SLOTS, WRECK_COLS, WRECK_ROWS
} from '../src/spritesheet.js';

const ROOT = resolve(import.meta.dirname, '..');
const SRC = join(ROOT, 'art', 'sprites');
const WRECK_SRC = join(SRC, 'wreckage');
// The share of a wreckage cell's side cleared round its edge (see below).
const WRECK_EDGE = 0.025;
const OUT = join(ROOT, 'public', 'maps', 'tokens');

const arg = (name, fallback) => {
  const i = process.argv.indexOf('--' + name);
  return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
};
const SIZE = Math.max(64, Math.min(512, Number(arg('size', 256))));
const QUALITY = Math.max(40, Math.min(100, Number(arg('quality', 82))));
const DRY = process.argv.includes('--dry');
// Only the wreckage sheets, leaving the tokens already cut from the big ones as they are.
const ONLY_WRECK = process.argv.includes('--wreckage');

// Sheet file -> theme id, the other way round from the app's lookup.
const THEME_FOR_SHEET = Object.fromEntries(
  Object.entries(SHEET_FOR_THEME).map(([theme, sheet]) => [sheet, theme]));
/* The void chart's sheet, Void_sprite.*, is cut by its own slots into
   tokens/void, with a set.json beside it: the chart asks for that one file to
   learn whether a stock set is there at all, rather than sixteen pictures that
   may not be (useVoidArt.js). */
const VOID_SHEET = 'Void';

const kb = (n) => (n / 1024).toFixed(0) + 'kB';

/* One cell, cut at full resolution and shrunk only afterwards. In that order
   on purpose — shrinking first would average the art with the background it
   has not been separated from yet, and every token would come out with a dark
   halo baked in that no later keying could find.

   The sheet is keyed WHOLE, before any of this, so that the flood fill which
   separates background from the art's own shadows sees one continuous
   background rather than sixteen framed ones — and so that it does exactly
   what the browser does to a generated sheet.

   The cell is copied out of the sheet's pixels by hand rather than with
   sharp's extract, because a sharp pipeline is single use: asking one for
   sixteen different crops gets you one crop and fifteen errors, and building
   sixteen pipelines decodes the same 2048px JPEG sixteen times. */
async function cutCell(raw, sheetW, sheetH, index, size = SIZE, cols, rows) {
  const r = cellRect(index, sheetW, sheetH, cols, rows);
  const cell = new Uint8ClampedArray(r.w * r.h * 4);
  for (let y = 0; y < r.h; y++) {
    const from = ((r.y + y) * sheetW + r.x) * 4;
    cell.set(raw.subarray(from, from + r.w * 4), y * r.w * 4);
  }

  const coverage = cellCoverage(cell);

  const webp = await sharp(Buffer.from(cell.buffer, cell.byteOffset, cell.length),
    { raw: { width: r.w, height: r.h, channels: 4 } })
    .resize(size, size, { fit: 'fill', kernel: 'lanczos3' })
    .webp({ quality: QUALITY, alphaQuality: 90, effort: 6 })
    .toBuffer();
  return { webp, coverage };
}

async function main() {
  let sheets;
  try {
    sheets = (await readdir(SRC)).filter((f) => /_sprite\.(jpe?g|png)$/i.test(f)).sort();
  } catch {
    console.error(`No ${SRC}. Put the master sheets there (Deck_sprite.jpg and the rest).`);
    process.exit(1);
  }
  if (sheets.length === 0) { console.error(`No *_sprite.* files in ${SRC}.`); process.exit(1); }
  if (ONLY_WRECK) sheets = [];

  let totalBytes = 0;
  let thin = 0;
  const unknown = [];

  for (const file of sheets) {
    const name = file.replace(/_sprite\.(jpe?g|png)$/i, '');
    const isVoid = name === VOID_SHEET;
    const theme = isVoid ? 'void' : THEME_FOR_SHEET[name];
    if (!theme) { unknown.push(name); continue; }
    const slots = isVoid ? VOID_SLOTS : SPRITE_SLOTS;
    // A world can fill a third of the chart's height, so the void's tokens are
    // cut larger than a deck's, which never draw past a few squares.
    const size = isVoid ? Math.max(SIZE, 384) : SIZE;

    const path = join(SRC, file);
    const src = (await stat(path)).size;
    // Decoded once, in full, with an alpha channel the JPEG does not have —
    // keyBlack writes into it.
    const { data: raw, info: meta } = await sharp(path, { limitInputPixels: 80e6 })
      .ensureAlpha().raw().toBuffer({ resolveWithObject: true });

    if (meta.width % 4 || meta.height % 4) {
      console.warn(`  ! ${file} is ${meta.width}x${meta.height}; cells will lose the odd pixel`);
    }

    // The black into alpha, once, over the whole sheet; the void's cell by
    // cell, each with its own band (voidKeyOptions in src/spritesheet.js).
    if (isVoid) keyCells(raw, meta.width, meta.height, (i) => voidKeyOptions(VOID_SLOTS[i].role));
    else keyBlack(raw, { w: meta.width, h: meta.height });

    const dir = join(OUT, theme);
    if (!DRY) await mkdir(dir, { recursive: true });

    let sheetBytes = 0;
    const flags = [];
    for (let i = 0; i < SHEET_CELLS; i++) {
      const { webp, coverage } = await cutCell(raw, meta.width, meta.height, i, size);
      const role = slots[i].role;
      if (coverage < MIN_COVERAGE) { flags.push(`${role} looks empty (${(coverage * 100).toFixed(1)}%)`); thin++; }
      if (!DRY) await writeFile(join(dir, role + '.webp'), webp);
      sheetBytes += webp.length;
    }
    if (isVoid && !DRY) {
      await writeFile(join(dir, 'set.json'), JSON.stringify({ roles: slots.map((x) => x.role), size }) + '\n');
    }
    totalBytes += sheetBytes;
    console.log(`${theme.padEnd(20)} ${String(SHEET_CELLS).padStart(2)} tokens  ${kb(src).padStart(7)} -> ${kb(sheetBytes).padStart(6)}`);
    for (const f of flags) console.log('   !', f);
    if (TOKENS_BORROWED[theme]) {
      console.log(`   ! ${theme} has its own set now: take it out of TOKENS_BORROWED in src/spritesheet.js`);
    }
  }

  for (const n of unknown) {
    console.warn(`  ! ${n}_sprite: no theme claims this sheet. Add it to SHEET_FOR_THEME in src/spritesheet.js.`);
  }

  /* WRECKAGE: art/sprites/wreckage/<Sheet>_wreckage.*, four heaps on a 2x2
     sheet (tools/wreckage-sheets.mjs), keyed whole the same way and cut into
     the ground's own folder, never a lender's (WRECK_SLOTS in spritesheet.js). */
  let wrecks = [];
  try { wrecks = (await readdir(WRECK_SRC)).filter((f) => /_wreckage\.(jpe?g|png)$/i.test(f)).sort(); } catch { /* none yet */ }
  for (const file of wrecks) {
    const name = file.replace(/_wreckage\.(jpe?g|png)$/i, '');
    const theme = THEME_FOR_SHEET[name];
    if (!theme) { console.warn(`  ! ${file}: no theme claims this sheet.`); continue; }
    const path = join(WRECK_SRC, file);
    const { data: raw, info: meta } = await sharp(path, { limitInputPixels: 80e6 })
      .ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    keyBlack(raw, { w: meta.width, h: meta.height });
    /* The model is told no lines between the cells and draws them anyway on
       about one sheet in three: a pale hairline that keying leaves, and that
       would draw as a line down two sides of every heap. The heaps stand
       well inside their quarters, so a thin band round each quarter is
       cleared to nothing. */
    for (const slot of WRECK_SLOTS) {
      const r = cellRect(slot.slot, meta.width, meta.height, WRECK_COLS, WRECK_ROWS);
      const band = Math.max(2, Math.round(Math.min(r.w, r.h) * WRECK_EDGE));
      for (let y = r.y; y < r.y + r.h; y++) {
        for (let x = r.x; x < r.x + r.w; x++) {
          if (x - r.x >= band && r.x + r.w - 1 - x >= band && y - r.y >= band && r.y + r.h - 1 - y >= band) continue;
          raw[(y * meta.width + x) * 4 + 3] = 0;
        }
      }
    }
    const dir = join(OUT, theme);
    if (!DRY) await mkdir(dir, { recursive: true });
    let bytes = 0;
    const flags = [];
    for (const slot of WRECK_SLOTS) {
      const { webp, coverage } = await cutCell(raw, meta.width, meta.height, slot.slot, SIZE, WRECK_COLS, WRECK_ROWS);
      if (coverage < MIN_COVERAGE) { flags.push(`${slot.role} looks empty (${(coverage * 100).toFixed(1)}%)`); thin++; }
      // Nearly all of the cell kept: the heap came with its floor, and will draw as a tile.
      if (coverage > 0.85) flags.push(`${slot.role} kept ${(coverage * 100).toFixed(0)}% of its cell: a floor under the heap?`);
      if (!DRY) await writeFile(join(dir, slot.role + '.webp'), webp);
      bytes += webp.length;
    }
    totalBytes += bytes;
    console.log(`${(theme + ' wreckage').padEnd(28)} ${WRECK_SLOTS.length} tokens  -> ${kb(bytes).padStart(6)}`);
    for (const f of flags) console.log('   !', f);
  }
  console.log(`\n${SIZE}px, quality ${QUALITY}: ${kb(totalBytes)} of tokens in all${DRY ? ' (dry run, nothing written)' : ''}`);
  if (thin) console.log(`${thin} cell(s) came out nearly empty — look at those before shipping them.`);
}

main().catch((e) => { console.error(e); process.exit(1); });
