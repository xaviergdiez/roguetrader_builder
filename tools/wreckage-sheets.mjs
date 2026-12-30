/* Makes each ground's WRECKAGE sheet with the app's own prompt.

     node tools/wreckage-sheets.mjs                # every ground without a sheet yet
     node tools/wreckage-sheets.mjs ice jungle     # just these grounds
     node tools/wreckage-sheets.mjs --force        # make them again, over what is there
     node tools/wreckage-sheets.mjs --print ice    # print the prompt and make nothing,
                                                   # for pasting into an image model by hand

   Four heaps of wreckage on a 2x2 image, in the ground's own materials
   (buildWreckagePrompt in lib/mapprompt.js), saved as
   art/sprites/wreckage/<Sheet>_wreckage.jpg (the sheet name is SHEET_FOR_THEME
   in src/spritesheet.js). Then `node tools/slice-sprites.mjs` cuts them into
   public/maps/tokens/<ground>/wreck_*.webp. Look at the sheets before cutting:
   a heap standing on a square of floor will cut as a tile, not a heap.

   Spends the Gemini key in GEMINI_API_KEY, or in .env.local if the
   environment has none. The key is read, never printed. */
import { readFile, mkdir, writeFile, access } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import sharp from 'sharp';
import { buildWreckagePrompt } from '../lib/mapprompt.js';
import { MAP_THEMES } from '../src/battlemap.js';
import { SHEET_FOR_THEME } from '../src/spritesheet.js';

const ROOT = resolve(import.meta.dirname, '..');
const OUT = join(ROOT, 'art', 'sprites', 'wreckage');
const MODEL = 'gemini-3.1-flash-image';
const BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const AT_ONCE = 3;

const args = process.argv.slice(2);
const FORCE = args.includes('--force');
const PRINT = args.includes('--print');
const named = args.filter((a) => !a.startsWith('--'));

// The same words the ground's floor and prop sheet were made from.
const wordsOf = (t) => `${t.subtitle.toLowerCase()}; ${t.desc.replace(/[.\s]+$/, '')}`;
const promptFor = (t) => buildWreckagePrompt({ describe: wordsOf(t) });
const fileFor = (theme) => join(OUT, `${SHEET_FOR_THEME[theme]}_wreckage.jpg`);

const grounds = MAP_THEMES.filter((t) => SHEET_FOR_THEME[t.id]);
const unknown = named.filter((n) => !grounds.some((t) => t.id === n));
if (unknown.length) {
  console.error(`No ground called ${unknown.join(', ')}. Grounds: ${grounds.map((t) => t.id).join(', ')}`);
  process.exit(1);
}
const chosen = named.length ? grounds.filter((t) => named.includes(t.id)) : grounds;

if (PRINT) {
  for (const t of chosen) console.log(`${t.id}:\n${promptFor(t)}\n`);
  process.exit(0);
}

async function apiKey() {
  const fromEnv = process.env.GEMINI_API_KEY;
  if (fromEnv && fromEnv.trim()) return fromEnv.trim();
  try {
    const text = await readFile(join(ROOT, '.env.local'), 'utf8');
    const line = text.split(/\r?\n/).find((l) => /^\s*GEMINI_API_KEY\s*=/.test(l));
    const v = line ? line.replace(/^\s*GEMINI_API_KEY\s*=\s*/, '').replace(/^["']|["']\s*$/g, '').trim() : '';
    if (v) return v;
  } catch { /* no file */ }
  console.error('No GEMINI_API_KEY in the environment or in .env.local.');
  process.exit(1);
}

async function generate(prompt, key) {
  const res = await fetch(`${BASE}/${MODEL}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: '1:1', imageSize: '1K' } }
    })
  });
  if (!res.ok) throw new Error(`Gemini ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const data = await res.json();
  const part = data.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
  if (!part) throw new Error('Gemini returned no image');
  return Buffer.from(part.inlineData.data, 'base64');
}

const exists = (p) => access(p).then(() => true, () => false);

async function one(t, key) {
  const file = fileFor(t.id);
  if (!FORCE && await exists(file)) { console.log(`${t.id.padEnd(20)} already made, skipped (--force to make again)`); return true; }
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const raw = await generate(promptFor(t), key);
      const jpg = await sharp(raw).jpeg({ quality: 90, mozjpeg: true }).toBuffer();
      await writeFile(file, jpg);
      const { width, height } = await sharp(jpg).metadata();
      console.log(`${t.id.padEnd(20)} ${width}x${height}  ${(jpg.length / 1024).toFixed(0)}kB  -> ${file.slice(ROOT.length + 1)}`);
      return true;
    } catch (e) {
      console.warn(`${t.id.padEnd(20)} attempt ${attempt} failed: ${e.message}`);
    }
  }
  return false;
}

const key = await apiKey();
await mkdir(OUT, { recursive: true });
const queue = [...chosen];
const failed = [];
await Promise.all(Array.from({ length: Math.min(AT_ONCE, queue.length) }, async () => {
  while (queue.length) {
    const t = queue.shift();
    if (!(await one(t, key))) failed.push(t.id);
  }
}));
if (failed.length) { console.error(`\nNot made: ${failed.join(', ')}. Run again to retry those.`); process.exit(1); }
console.log('\nNow look at the sheets, then: node tools/slice-sprites.mjs');
