/* HANDOUTS ON THE MAP: something the party finds by working a thing on a
   deck. The cogitator gives up its logs, the crate holds a pict and a
   recorded vox message, the shrine's plaque is read. The GM writes it into a
   mission (endeavours.js) and ties it to a thing on a saved deck; in play, a
   click on that thing puts it up over the map as a pop-up.

     { id, kind, title, text, image, video, audio, (and each's name),
       deck, at }

   `kind` dresses it as one of the handouts' kinds (handouts.js). `image`,
   `video` and `audio` are files kept in this browser (localfiles.js), like a
   deck's picture floor; any, all or none. `deck` is a saved deck's id and
   `at` the square of the thing it is tied to ("x,y"). A published map keeps
   the id of the deck it came from (battlemap.js's publishMap), which is how
   the live map finds what is tied to it.

   GM-only: a mission's handouts on the map never reach the table's copy of
   the endeavour (redactEndeavour). Kept free of the map module, because the
   server reads endeavours too; the things on a deck a handout can be tied to
   are battlemap.js's thingsOn. Pure: see maphandouts.check.mjs. */

import { kindById } from './handouts.js';

export const MAX_MAP_HANDOUTS = 40;
const ID = /^mh[a-z0-9]{4,40}$/;
const FILE_ID = /^[a-z0-9][a-z0-9-]{0,47}$/i;
const DECK_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
const KEY = /^\d{1,3},\d{1,3}$/;

const line = (v, max) => String(v == null ? '' : v).replace(/\s+$/, '').slice(0, max);
const file = (v) => (typeof v === 'string' && FILE_ID.test(v) ? v : null);

let seq = 0;
export const newMapHandoutId = () => 'mh' + Date.now().toString(36) + (seq++).toString(36) + Math.random().toString(36).slice(2, 6);

export function readMapHandout(v) {
  if (!v || typeof v !== 'object' || typeof v.id !== 'string' || !ID.test(v.id)) return null;
  return {
    id: v.id,
    kind: kindById(v.kind).id,
    title: line(v.title, 80),
    text: line(v.text, 4000),
    image: file(v.image), imageName: line(v.imageName, 120),
    video: file(v.video), videoName: line(v.videoName, 120),
    audio: file(v.audio), audioName: line(v.audioName, 120),
    deck: typeof v.deck === 'string' && DECK_ID.test(v.deck) ? v.deck : '',
    at: typeof v.at === 'string' && KEY.test(v.at) ? v.at : ''
  };
}

export function readMapHandouts(list) {
  const seen = new Set();
  const out = [];
  for (const raw of Array.isArray(list) ? list : []) {
    const h = readMapHandout(raw);
    if (!h || seen.has(h.id) || out.length >= MAX_MAP_HANDOUTS) continue;
    seen.add(h.id);
    out.push(h);
  }
  return out;
}

export const newMapHandout = (kind = 'dataslate') => readMapHandout({ id: newMapHandoutId(), kind });

/* What is tied to one deck, by square, from every mission of every
   endeavour. Two tied to one thing: the first written wins. */
export function handoutsOnDeck(endeavours, deckId) {
  const out = {};
  if (!deckId) return out;
  for (const e of Array.isArray(endeavours) ? endeavours : []) {
    for (const m of (e && Array.isArray(e.missions) ? e.missions : [])) {
      for (const h of readMapHandouts(m && m.mapHandouts)) {
        if (h.deck === deckId && h.at && !out[h.at]) out[h.at] = h;
      }
    }
  }
  return out;
}

// Where a square is, the way the GM reads the grid: column, then row.
export const squareName = (at) => {
  if (!at) return '';
  const [x, y] = at.split(',').map(Number);
  return `${x + 1}, ${y + 1}`;
};
