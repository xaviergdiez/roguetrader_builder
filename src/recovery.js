/* What a crash must not cost: the work the browser holds.

   Everything this app keeps locally is under "rt:" in localStorage (the
   character being built, the roster, saved decks and grounds, the homebrew
   library, the markers that say what has been synced). When a screen fails to
   draw, the error screen offers all of it as one file to keep, so a bug in
   drawing never strands the work it was drawing. Pure, with the storage passed
   in: see recovery.check.mjs. */

export const SAVED_PREFIX = 'rt:';

export function savedWork(storage, now = Date.now()) {
  const keys = {};
  try {
    for (let i = 0; i < storage.length; i++) {
      const k = storage.key(i);
      if (typeof k !== 'string' || !k.startsWith(SAVED_PREFIX)) continue;
      try { keys[k] = storage.getItem(k); } catch { /* one unreadable key does not cost the rest */ }
    }
  } catch { /* storage blocked: an empty file says so */ }
  return { app: 'roguetrader-builder', savedAt: new Date(now).toISOString(), keys };
}

export const savedWorkName = (now = Date.now()) =>
  `roguetrader-saved-work-${new Date(now).toISOString().slice(0, 10)}.json`;

// What the error screen says about the error itself: short, and never a stack in the person's face.
export function errorLine(error) {
  const text = error && (error.message || String(error));
  return String(text || 'unknown error').replace(/\s+/g, ' ').slice(0, 200);
}

/* A PAGE OLDER THAN THE APP. The battle map, the void map and the Lore pages
   are fetched the first time they are opened, by the file names the page was
   built with. A deploy replaces those files, so a page opened before it asks
   for files that are gone, and asking again asks for the same gone files:
   Try again can never work. Only loading the page afresh does.

   isCodeFetchError: the error a browser gives for that, in each browser's
   words (Safari, Chrome, Firefox; Vite's own for a stylesheet). */
export function isCodeFetchError(error) {
  const text = String((error && (error.message || error)) || '');
  return /Importing a module script failed|Failed to fetch dynamically imported module|error loading dynamically imported module|Unable to preload CSS/i.test(text);
}

// The page's own built entry, "assets/index-<hash>.js", out of its HTML (or
// its script addresses), or null where there is none (the dev server).
export function entryScript(text) {
  const m = /assets\/index-[A-Za-z0-9_-]+\.js/.exec(String(text || ''));
  return m ? m[0] : null;
}

/* Whether a newer app than this page has been published: the page as served
   now names a different entry than the one running. True or false, or null
   when it cannot be told (offline, the dev server), which is not a yes. */
export async function newerAppThan(running, fetchPage) {
  if (!running) return null;
  try {
    const live = entryScript(await fetchPage());
    return live ? live !== running : null;
  } catch {
    return null;
  }
}
