/* A character's portraits over time: every one made is kept, so a portrait
   that evolved worse than hoped can be taken back, and any of them can be
   downloaded to keep for good.

   KEPT IN THIS BROWSER (IndexedDB, through localfiles.js), not in the
   character. A character is saved whole, and the cloud takes 900 KB of one:
   the portrait on the sheet is already a couple of hundred KB of that, so a
   history of them could never ride along. The portrait on the sheet travels
   with the character as it always has; the history is this computer's, and
   the download is what goes anywhere.

   A history is a LINE: an id the portrait carries (avatar.line), given when
   the first portrait is made, so a sheet not yet saved has one too. Each
   portrait in it is keyed by when it was made (avatar.at).

   The avatar on the sheet is { src, framing } as before, plus, for one made
   here, { line, at, look, how }: look is what the sheet showed when it was
   made (lib/portraitlook.js), which is how the plate knows what has changed
   since, and how is 'generated', 'evolved' or 'uploaded'.

   The pure half is checked by portraits.check.mjs; the IndexedDB half by the
   browser test (tests/e2e/portrait.mjs). */

import { putLocalFile, getLocalFile, deleteLocalFile, listLocalFiles } from './localfiles.js';
import { lookCaption } from '../lib/portraitlook.js';

export const KEEP_PORTRAITS = 30;
export const HOW = { generated: 'Generated', evolved: 'Evolved', uploaded: 'Uploaded' };

const PREFIX = 'portrait:';
const pad = (at) => String(Math.max(0, Math.floor(Number(at) || 0))).padStart(15, '0');
// Padded, so the ids sort in the order the portraits were made.
export const portraitPrefix = (line) => `${PREFIX}${line}:`;
export const portraitKey = (line, at) => portraitPrefix(line) + pad(at);
export const atOfKey = (key) => Number(String(key).split(':').pop()) || 0;

// "data:image/jpeg;base64,AAAA" as the endpoint takes a picture to edit, or
// null for anything that is not an inline image.
export function dataUrlParts(src) {
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(src || ''));
  return m ? { mime: m[1], image: m[2] } : null;
}

// A file name a person can find again: who, when, and how it was made.
export function portraitFileName(name, at, how = '', mime = 'image/jpeg') {
  const who = String(name || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'portrait';
  const d = new Date(Number(at) || Date.now());
  const two = (n) => String(n).padStart(2, '0');
  const stamp = `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}`;
  const ext = mime === 'image/png' ? 'png' : mime === 'image/webp' ? 'webp' : 'jpg';
  return `${who}-${stamp}${HOW[how] ? '-' + how : ''}.${ext}`;
}

// The ids to let go once a history is past its size: the oldest first, and
// never the one on the sheet.
export function overflow(keys, keep = KEEP_PORTRAITS, currentKey = null) {
  const sorted = [...keys].sort();
  const extra = sorted.length - keep;
  if (extra <= 0) return [];
  return sorted.filter((k) => k !== currentKey).slice(0, extra);
}

// What the history shows for one saved portrait.
export function describeEntry(entry) {
  const meta = (entry && entry.meta) || {};
  return { at: atOfKey(entry.id), how: HOW[meta.how] || '', caption: lookCaption(meta.look) };
}

/* ---- this browser ---- */

const toBlob = async (src) => (await fetch(src)).blob();
export const blobToDataUrl = (blob) => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(r.result);
  r.onerror = () => reject(r.error);
  r.readAsDataURL(blob);
});

// Keeps a portrait, then lets the oldest go past the limit.
export async function savePortrait(avatar, name = '') {
  if (!avatar || !avatar.src || !avatar.line || !avatar.at) return;
  const blob = await toBlob(avatar.src);
  const key = portraitKey(avatar.line, avatar.at);
  await putLocalFile(key, blob, {
    name: portraitFileName(name, avatar.at, avatar.how, blob.type),
    meta: { look: avatar.look || null, how: avatar.how || '' }
  });
  const all = await listLocalFiles(portraitPrefix(avatar.line));
  for (const k of overflow(all.map((e) => e.id), KEEP_PORTRAITS, key)) await deleteLocalFile(k);
}

/* The portrait on the sheet, made sure of before it is replaced: one from
   before histories were kept (no line), or one made on another computer
   (this browser has no copy), is kept now rather than lost. Returns the
   avatar as kept, with its line and when. */
export async function keepCurrent(avatar, name = '', newLine) {
  if (!avatar || !avatar.src) return null;
  const kept = avatar.line && avatar.at ? avatar : { ...avatar, line: avatar.line || newLine(), at: Date.now() - 1 };
  const have = await getLocalFile(portraitKey(kept.line, kept.at)).catch(() => null);
  if (!have) await savePortrait(kept, name);
  return kept;
}

// Newest first, each { id, at, how, caption, blob, meta }.
export async function listPortraits(line) {
  if (!line) return [];
  const all = await listLocalFiles(portraitPrefix(line));
  return all.reverse().map((e) => ({ ...e, ...describeEntry(e) }));
}

export const deletePortrait = (line, at) => deleteLocalFile(portraitKey(line, at));

// A download, from a data URL or a blob.
export function downloadPortrait(srcOrBlob, filename) {
  const url = typeof srcOrBlob === 'string' ? srcOrBlob : URL.createObjectURL(srcOrBlob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  if (typeof srcOrBlob !== 'string') setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
