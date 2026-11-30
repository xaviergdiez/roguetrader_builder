// Self-check for voidzones.js and the zone rules in voidmap.js.
// Run: node src/voidzones.check.mjs
import assert from 'node:assert/strict';
import { VOID_TRIGGER_PRESETS, applyVoidPreset, shaded, rollWeather, WEATHER_RULES } from './voidzones.js';
import { readVoidMap, readVoidTrigger, terrainOn, detectionOn, zoneRuleOf, ZONE_RULES } from './voidmap.js';

/* ---- presets ---- */
{
  const t = readVoidTrigger({ id: 'z1', x: 10, y: 12, r: 3, armed: false });
  for (const p of VOID_TRIGGER_PRESETS) {
    const out = applyVoidPreset(t, p.id);
    assert.equal(out.id, 'z1'); assert.equal(out.x, 10); assert.equal(out.y, 12);
    assert.equal(out.r, 3, 'the width the GM drew stays');
    assert.equal(out.name, p.name); assert.equal(out.armed, true);
    assert.equal(out.when, p.patch.when);
    assert.equal(Boolean(out.strike), Boolean(p.patch.strike));
  }
  const mine = applyVoidPreset(t, 'minefield');
  assert.equal(mine.once, false); assert.deepEqual(mine.sides, ['player']);
  assert.equal(applyVoidPreset(t, 'nope'), t);
}

/* ---- zone rules ---- */
{
  const inner = readVoidMap({ cols: 40, rows: 30, source: { zoneId: 'inner_cauldron', zoneName: 'Inner Cauldron' } });
  assert.equal(zoneRuleOf(inner), ZONE_RULES.inner_cauldron);
  assert.equal(detectionOn(inner, { x: 5, y: 5 }), -10, 'glare everywhere');
  assert.ok(terrainOn(inner, { x: 5, y: 5 }).some((t) => t.id === 'zone'));
  const bio = readVoidMap({ cols: 40, rows: 30, source: { zoneId: 'primary_biosphere' } });
  assert.equal(terrainOn(bio, { x: 5, y: 5 }).length, 0, 'no rule, no line');
  const outer = readVoidMap({ cols: 40, rows: 30, source: { zoneId: 'outer_reaches' } });
  assert.equal(detectionOn(outer, { x: 5, y: 5 }), 10);
  assert.equal(zoneRuleOf(readVoidMap({ cols: 40, rows: 30 })), null);
}

/* ---- weather ---- */
{
  const map = readVoidMap({
    cols: 40, rows: 30,
    stars: [{ typeId: 'vigorous', x: -10, y: 15, r: 6 }],
    bodies: [{ id: 'p', kind: 'planet', x: 20, y: 15, r: 3 }],
    hazards: [{ id: 'solar_flares', name: 'Solar Flares', intensity: 2 }, { id: 'radiation_bursts', name: 'Radiation Bursts', intensity: 1 }, { id: 'odd', name: 'Odd' }],
    ships: [
      { id: 'a', name: 'Behind', x: 30, y: 15, heading: 0, side: 'player' },
      { id: 'b', name: 'Open', x: 30, y: 4, heading: 0, side: 'enemy' }
    ]
  });
  assert.equal(shaded(map, map.ships[0]), true, 'the planet is between it and the star');
  assert.equal(shaded(map, map.ships[1]), false);
  assert.equal(WEATHER_RULES.solar_flares.chance(2), 3);
  // Every die low: both fire.
  const w = rollWeather(map, () => 0);
  assert.equal(w.length, 2, 'weather it has no rule for is left to the GM');
  const flare = w.find((x) => x.id === 'solar_flares');
  assert.equal(flare.fired, true);
  assert.deepEqual(flare.hits.map((h) => h.shipId), ['b']);
  assert.deepEqual(flare.shadedNames, ['Behind']);
  const burst = w.find((x) => x.id === 'radiation_bursts');
  assert.deepEqual(burst.crew.map((c) => [c.shipId, c.morale, c.population]), [['a', 1, 1], ['b', 1, 1]], 'no shade from radiation');
  // Every die high: nothing.
  const calm = rollWeather(map, () => 0.99);
  assert.ok(calm.every((x) => !x.fired && !x.hits.length && !x.crew.length));
}

console.log('voidzones ok');
