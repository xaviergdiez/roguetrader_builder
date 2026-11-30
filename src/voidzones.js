/* THE VOID CHART'S BUILT-IN ZONES: ready-made trigger zones, and the zone
   weather a scene was rolled with (Solar Flares, Radiation Bursts), made into
   something the GM can roll at the end of a turn and apply with one click.

   HOUSE throughout: Rogue Trader names these and leaves what they do to the
   GM. The numbers are here, in one place, to change.

   Pure; dice are injected. See voidzones.check.mjs. */

import { readVoidMap, readVoidTrigger, BODY_KINDS, segDist } from './voidmap.js';

/* ------------------------------ trigger presets ------------------------------
   A preset fills in a zone's name, when it goes off, who it watches and what it
   does. Where it sits and how wide it is stay the GM's. */
export const VOID_TRIGGER_PRESETS = [
  { id: 'minefield', name: 'Minefield', r: 5,
    patch: { when: 'enter', sides: ['player'], once: false, reveal: false,
      strike: { n: 1, d: 10, bonus: 6, armour: true },
      note: 'House: a mine for every ship that comes in, every time. Turrets do not stop them. A Hard (-20) Pilot test at half speed threads through without one.' } },
  { id: 'sensor_buoy', name: 'Sensor buoy', r: 8,
    patch: { when: 'enter', sides: ['player'], once: true, reveal: false, strike: null,
      note: 'The buoy calls it in: the enemy knows this ship’s place and heading. A Tech-Use test from the Etherics station jams it next turn.' } },
  { id: 'ambush', name: 'Ambush', r: 6,
    patch: { when: 'enter', sides: ['player'], once: true, reveal: true, strike: null,
      note: 'Ships running silent here power up. They act first next turn; the crew tests Awareness or loses its first Extended Action.' } },
  { id: 'distress_beacon', name: 'Distress beacon', r: 4,
    patch: { when: 'enter', sides: ['player', 'ally'], once: true, reveal: true, strike: null,
      note: 'The beacon’s last message plays. Put the handout up, or read it out.' } },
  { id: 'plasma_storm', name: 'Plasma storm', r: 7,
    patch: { when: 'turn', turn: 0, sides: ['player', 'ally', 'enemy', 'neutral'], once: false, reveal: false,
      strike: { n: 1, d: 10, bonus: 0, armour: false },
      note: 'House: burns every ship inside it at the end of each turn, through armour.' } },
  { id: 'warp_eddy', name: 'Warp eddy', r: 5,
    patch: { when: 'turn', turn: 0, sides: ['player', 'ally', 'enemy', 'neutral'], once: false, reveal: false,
      strike: { n: 1, d: 5, bonus: 0, armour: false },
      note: 'House: the veil is thin. Every ship inside loses 1d5 hull through armour each turn, and its Navigator tests Psyniscience or the crew gains 1 Corruption.' } }
];
export const voidPresetById = (id) => VOID_TRIGGER_PRESETS.find((p) => p.id === id) || null;

// A trigger zone made over to a preset: id, place and armed state kept.
export function applyVoidPreset(t, presetId) {
  const p = voidPresetById(presetId);
  if (!p || !t) return t;
  return readVoidTrigger({ ...t, ...p.patch, name: p.name, r: t.r || p.r, id: t.id, x: t.x, y: t.y, armed: true });
}

/* ------------------------------ zone weather ------------------------------
   Each weather the scene has is rolled for at the end of a turn: on 1d10 at or
   under its chance it strikes. The chance grows with intensity. */
export const WEATHER_RULES = {
  solar_flares: { name: 'Solar flare', chance: (n) => Math.min(8, 1 + n),
    strike: { n: 1, d: 5, bonus: 0, armour: false }, shade: true,
    text: 'House: a flare washes over the chart. Every ship in the open takes 1d5 hull through armour, and the GM may rule its void shields down until the turn ends. A world between a ship and the star shades it.' },
  radiation_bursts: { name: 'Radiation burst', chance: (n) => Math.min(8, 1 + n),
    crew: { n: 1, d: 5 }, shade: false,
    text: 'House: a burst of hard radiation. Every ship loses 1d5 Morale and 1d5 Population; a ship whose shields are up loses half (rounded down).' }
};

/* Is a ship shaded from the star by a world? The line from the nearest star's
   centre to the ship passes through something solid. */
export function shaded(map, ship) {
  const m = map && map.bodies ? map : readVoidMap(map);
  if (!m.stars || !m.stars.length) return false;
  let star = m.stars[0];
  for (const s of m.stars) if (Math.hypot(s.x - ship.x, s.y - ship.y) < Math.hypot(star.x - ship.x, star.y - ship.y)) star = s;
  return m.bodies.some((b) => BODY_KINDS[b.kind] && BODY_KINDS[b.kind].blocks && b.r >= 1
    && segDist({ x: b.x, y: b.y }, { x: star.x, y: star.y }, { x: ship.x, y: ship.y }) < b.r);
}

/* The turn's weather, rolled: one entry per weather the scene has.
   { id, name, chance, roll, fired, text, hits: [{ shipId, name, strike }],
     crew: [{ shipId, name, morale, population }], shadedNames } */
export function rollWeather(map, rng = Math.random) {
  const m = readVoidMap(map);
  const d = (n) => 1 + Math.floor(rng() * n);
  const out = [];
  for (const h of m.hazards || []) {
    const w = WEATHER_RULES[h.id];
    if (!w) continue;
    const chance = w.chance(h.intensity || 1);
    const roll = d(10);
    const fired = roll <= chance;
    const entry = { id: h.id, name: w.name, chance, roll, fired, text: w.text, hits: [], crew: [], shadedNames: [] };
    if (fired) {
      for (const s of m.ships) {
        if (w.shade && shaded(m, s)) { entry.shadedNames.push(s.name); continue; }
        if (w.strike) entry.hits.push({ shipId: s.id, name: s.name, strike: w.strike });
        if (w.crew) {
          const roll1 = (k) => Array.from({ length: k.n }, () => d(k.d)).reduce((a, b) => a + b, 0);
          entry.crew.push({ shipId: s.id, name: s.name, morale: roll1(w.crew), population: roll1(w.crew) });
        }
      }
    }
    out.push(entry);
  }
  return out;
}
