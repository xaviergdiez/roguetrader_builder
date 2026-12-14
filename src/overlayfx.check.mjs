// Self-check for overlayfx.js. Run: node src/overlayfx.check.mjs
import assert from 'node:assert/strict';
import {
  FX_COLOURS, fxFamily, laneFx, coneEmbers, coneSmoke, coneBreath, blastSparks, shockRings, blastSmoke,
  warpMotes, warpRing, meleeSweep, ringCrackle, shieldSweep, shieldRipple
} from './overlayfx.js';
import { GEAR } from './gear.js';
import { weaponOverlay } from './battlemap.js';

/* ---- which family a weapon draws as ---- */
const fam = (name) => {
  const g = GEAR[name];
  return fxFamily(weaponOverlay(g.stats, { kind: g.kind, name }));
};
assert.equal(fam('lasgun'), 'las');
assert.equal(fam('lascannon'), 'las');
assert.equal(fam('hellgun'), 'las');
assert.equal(fam('plasma gun'), 'plasma');
assert.equal(fam('meltagun'), 'melta');
assert.equal(fam('inferno pistol'), 'melta');
assert.equal(fam('boltgun'), 'bolt');
assert.equal(fam('heavy bolter'), 'bolt');
assert.equal(fam('autogun'), 'solid');
assert.equal(fam('heavy stubber'), 'solid');
assert.equal(fam('pulse rifle'), 'pulse');
assert.equal(fam('shuriken catapult'), 'shard');
assert.equal(fam('missile pod'), 'missile');
assert.equal(fam('flamer'), 'flame');
assert.equal(fxFamily({ power: 'psy' }), 'warp');
assert.equal(fxFamily({ power: 'psy', fire: true }), 'flame');
assert.equal(fxFamily({ power: 'nav' }), 'nav');
assert.equal(fxFamily(null), 'solid');
for (const f of ['las', 'plasma', 'melta', 'pulse', 'bolt', 'solid', 'shard', 'missile', 'flame', 'nav', 'warp']) {
  assert.ok(FX_COLOURS[f] && /^\d+,\d+,\d+$/.test(FX_COLOURS[f].core) && /^\d+,\d+,\d+$/.test(FX_COLOURS[f].glow), `${f} has colours`);
}

/* ---- the lane ---- */
const inLane = (fx, L) => {
  for (const s of fx.streaks) assert.ok(s.u >= 0 && s.u <= 1 && s.len > 0 && s.len <= L && s.alpha >= 0 && s.alpha <= 1);
  for (const h of fx.heads) assert.ok(h.u >= 0 && h.u <= 1 && h.r > 0 && h.alpha >= 0 && h.alpha <= 1);
  for (const p of [...fx.sparks, ...fx.puffs]) assert.ok(p.u >= 0 && p.u <= 1 && Math.abs(p.off) <= 12 && p.r > 0 && p.alpha >= 0 && p.alpha <= 1);
};
for (const f of ['las', 'plasma', 'melta', 'pulse', 'bolt', 'solid', 'shard', 'missile', 'nav', 'warp', 'unknown']) {
  for (const t of [0, 0.37, 1.9, 12.5]) {
    const fx = laneFx(f, 300, t);
    inLane(fx, 300);
    assert.ok(fx.streaks.length + fx.heads.length + fx.sparks.length + fx.puffs.length > 0, `${f} draws something`);
  }
  assert.deepEqual(laneFx(f, 300, 2), laneFx(f, 300, 2), `${f}: same time, same frame`);
}
assert.notDeepEqual(laneFx('las', 300, 1), laneFx('las', 300, 1.2), 'las pulses move');
assert.ok(laneFx('missile', 300, 0.5).puffs.length > 0, 'a missile drags smoke');
assert.equal(laneFx('bolt', 300, 0.5).puffs.length, 0, 'a bolt round sheds sparks, not smoke');
assert.ok(laneFx('plasma', 300, 0.3).heads.length === 2, 'two plasma bolts in the lane');
const m = laneFx('melta', 300, 1);
assert.ok(m.flicker >= 0.5 && m.flicker <= 1, 'melta throbs');
assert.ok(laneFx('las', 5, 1).streaks.every((s) => s.len <= 5), 'a short lane keeps its pulses short');

/* ---- the cone ---- */
const cone = coneEmbers(0, Math.PI / 6, 200, 1.25);
assert.equal(cone.length, 46);
for (const p of cone) {
  assert.ok(Math.hypot(p.x, p.y) <= 205, 'ember stays inside the cone reach');
  assert.ok(p.alpha >= 0 && p.alpha <= 1 && p.hot >= 0 && p.hot <= 1);
}
assert.deepEqual(coneEmbers(0, Math.PI / 6, 200, 1.25), cone, 'same time, same embers');
assert.notDeepEqual(coneEmbers(0, Math.PI / 6, 200, 1.5), cone, 'embers move with time');
for (const p of coneSmoke(0, Math.PI / 6, 200, 3)) {
  assert.ok(p.x > 0 && Math.hypot(p.x, p.y) <= 205, 'smoke on the far side of the cone');
  assert.ok(p.alpha >= 0 && p.alpha <= 0.25);
}
for (const t of [0, 1, 2.5, 9]) assert.ok(coneBreath(t) >= 0.7 && coneBreath(t) <= 1);

/* ---- the blast ---- */
for (const p of blastSparks(120, 2)) assert.ok(Math.hypot(p.x, p.y) <= 140);
for (const r of shockRings(120, 3.3)) assert.ok(r.r >= 0 && r.r <= 120 && r.alpha >= 0 && r.alpha <= 0.55);
assert.equal(shockRings(120, 0).length, 2);
for (const p of blastSmoke(120, 4)) assert.ok(Math.hypot(p.x, p.y) <= 120 && p.alpha <= 0.2);

/* ---- warp, melee, fields ---- */
for (const p of warpMotes(90, 2)) assert.ok(Math.hypot(p.x, p.y) <= 95 && p.band >= 0 && p.band < 4);
const wr = warpRing(3);
assert.ok(wr.arcs > 2 && wr.pulse >= 0.2 && wr.pulse <= 1);
const sw = meleeSweep(1.7);
assert.ok(sw.angle >= 0 && sw.angle < Math.PI * 2 && sw.width > 0);
for (const p of ringCrackle(50, 2)) assert.ok(Math.abs(Math.hypot(p.x, p.y) - 50) < 1e-6 && p.alpha <= 1);
assert.ok(Math.abs(shieldSweep(1)) <= 1);
const rip = shieldRipple(1.3);
assert.ok(rip.at >= 0 && rip.at < 1 && rip.alpha >= 0 && rip.alpha <= 0.35);

console.log('overlayfx.check: ok');
