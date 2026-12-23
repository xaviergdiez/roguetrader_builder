// Self-check for overlayfx.js. Run: node src/overlayfx.check.mjs
import assert from 'node:assert/strict';
import {
  FX_COLOURS, fxFamily, laneFx, coneEmbers, coneSmoke, coneBreath, blastSparks, shockRings, blastSmoke,
  warpMotes, warpRing, meleeSweep, ringCrackle, shieldSweep, shieldRipple,
  meleeStyle, strikeTiming, strikeFx, lightning, STRIKE_COLOURS, strikeColourKey, laneArrivals, laneImpact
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

/* ---- close combat: how each weapon strikes ---- */
const style = (name) => {
  const g = GEAR[name];
  const st = meleeStyle(weaponOverlay(g.stats, { kind: g.kind, name }));
  return `${st.shape}/${st.energy}${st.heavy ? ' heavy' : ''}`;
};
assert.equal(style('knife'), 'slash/steel');
assert.equal(style('sword'), 'slash/steel');
assert.equal(style('power sword'), 'slash/power');
assert.equal(style('power axe'), 'slash/power heavy');
assert.equal(style('chainsword'), 'rake/chain');
assert.equal(style('eviscerator'), 'rake/chain heavy');
assert.equal(style('thunder hammer'), 'smash/power heavy');
assert.equal(style('power fist'), 'smash/power heavy');
assert.equal(style('warhammer'), 'smash/steel');
assert.equal(style('force sword'), 'slash/force');
assert.equal(style('force staff'), 'smash/force');
assert.equal(style('shock maul'), 'smash/shock');
assert.equal(style('shock whip'), 'lash/shock');
assert.equal(style('whip'), 'lash/steel');
assert.equal(style('fusion blade'), 'slash/heat');
const SHAPES = ['slash', 'rake', 'smash', 'lash'];
const ENERGIES = ['steel', 'chain', 'power', 'shock', 'heat', 'force'];
const melee = Object.entries(GEAR).filter(([, g]) => g.kind === 'Melee');
assert.ok(melee.length > 20);
for (const [name, g] of melee) {
  const st = meleeStyle(weaponOverlay(g.stats, { kind: g.kind, name }));
  assert.ok(SHAPES.includes(st.shape) && ENERGIES.includes(st.energy), `${name} strikes as something`);
  assert.ok(STRIKE_COLOURS[strikeColourKey(st)], `${name} has colours`);
}
assert.equal(strikeColourKey({ shape: 'slash', energy: 'power' }, false), 'whiff');
assert.equal(strikeColourKey({ shape: 'smash', energy: 'steel' }), 'stone');
for (const k of Object.keys(STRIKE_COLOURS)) assert.ok(/^\d+,\d+,\d+$/.test(STRIKE_COLOURS[k].core) && /^\d+,\d+,\d+$/.test(STRIKE_COLOURS[k].glow));

/* ---- close combat: the blow, phase by phase ---- */
const okNum = (v) => Number.isFinite(v);
const okA = (a) => okNum(a) && a >= 0 && a <= 1 + 1e-9;
function sane(fx, tag) {
  for (const c of fx.slashes) assert.ok(okNum(c.cx) && okNum(c.r) && c.r > 0 && okA(c.alpha) && c.head >= c.tail && okA(c.head), `${tag} slash`);
  if (fx.flash) assert.ok(okNum(fx.flash.r) && fx.flash.r > 0 && okA(fx.flash.alpha), `${tag} flash`);
  for (const r of fx.rays) assert.ok(okNum(r.len) && okA(r.alpha), `${tag} ray`);
  for (const r of fx.rings) assert.ok(r.r > 0 && r.w > 0 && okA(r.alpha), `${tag} ring`);
  for (const p of fx.sparks) assert.ok(okNum(p.x) && okNum(p.y) && p.r > 0 && okA(p.alpha), `${tag} spark`);
  for (const a of [...fx.arcs, ...fx.cracks]) assert.ok(a.pts.length >= 2 && a.pts.every(([x, y]) => okNum(x) && okNum(y)) && okA(a.alpha), `${tag} line`);
  for (const m of [...fx.motes, ...fx.dust]) assert.ok(okNum(m.x) && okNum(m.y) && okA(m.alpha), `${tag} mote`);
  assert.ok(okA(fx.idle), `${tag} idle`);
}
const PX = 60;
const adjacent = { tx: PX, ty: 0, px: PX, reachPx: PX, reaches: true };
for (const [name, g] of melee) {
  const st = meleeStyle(weaponOverlay(g.stats, { kind: g.kind, name }));
  const tm = strikeTiming(st);
  assert.ok(tm.wind > 0 && tm.hit > tm.wind && tm.settle > tm.hit + 0.5 && tm.settle < 2, `${name} timing`);
  let last = -1;
  const order = ['wind-up', 'strike', 'impact', 'settled'];
  for (let s = 0; s <= tm.settle + 1; s += 0.02) {
    const fx = strikeFx(st, adjacent, s, 5);
    sane(fx, `${name} at ${s.toFixed(2)}`);
    const i = order.indexOf(fx.phase);
    assert.ok(i >= last, `${name}: phases run in order`);
    last = i;
    if (s < tm.hit) assert.ok(!fx.flash && !fx.sparks.length && !fx.rays.length, `${name}: nothing lands before the hit`);
  }
  const hit = strikeFx(st, adjacent, tm.hit + 0.03, 5);
  assert.ok(hit.flash && hit.flash.alpha > 0.5, `${name}: a flash as it lands`);
  assert.ok(hit.sparks.length || hit.motes.length, `${name}: something thrown off`);
  const settled = strikeFx(st, adjacent, tm.settle + 2, 5);
  assert.equal(settled.phase, 'settled');
  assert.ok(!settled.flash && !settled.rays.length && !settled.sparks.length && !settled.rings.length, `${name}: settles`);
  assert.ok(settled.idle > 0, `${name}: leaves something to see`);
  assert.ok(settled.slashes.every((c) => c.scar), `${name}: only the scar is left`);
  // the same blow twice is the same blow
  assert.deepEqual(strikeFx(st, adjacent, 0.4, 9), strikeFx(st, adjacent, 0.4, 9));
}
// a cut crosses the target square mid-swing
{
  const st = meleeStyle({ name: 'power sword', qualities: ['Power Field'] });
  const tm = strikeTiming(st);
  for (const [tx, ty] of [[PX, 0], [0, -PX], [PX, PX], [-PX, PX]]) {
    const fx = strikeFx(st, { tx, ty, px: PX, reachPx: PX, reaches: true }, tm.wind + (tm.hit - tm.wind) * 0.9, 3);
    const c = fx.slashes[0];
    const mid = (c.a0 + c.a1) / 2;
    const d = Math.hypot(c.cx + Math.cos(mid) * c.r - tx, c.cy + Math.sin(mid) * c.r - ty);
    assert.ok(d <= c.width, `the cut runs through the target (${tx},${ty}): ${d.toFixed(1)}`);
  }
  // forehand and backhand both happen
  const sides = new Set(Array.from({ length: 12 }, (_, i) => strikeFx(st, adjacent, 0.2, i).side));
  assert.deepEqual([...sides].sort(), [-1, 1]);
}
// out of reach: a swing that falls short and lands on nothing
for (const name of ['sword', 'thunder hammer', 'chainsword', 'shock whip']) {
  const g = GEAR[name];
  const st = meleeStyle(weaponOverlay(g.stats, { kind: g.kind, name }));
  const tm = strikeTiming(st);
  const geo = { tx: PX * 3, ty: 0, px: PX, reachPx: PX, reaches: false };
  for (let s = 0; s <= tm.settle + 1; s += 0.05) {
    const fx = strikeFx(st, geo, s, 4);
    assert.ok(!fx.flash && !fx.sparks.length && !fx.rings.length && !fx.arcs.length && !fx.cracks.length, `${name} whiff lands on nothing`);
    assert.ok(Math.abs(fx.at.x - PX) < 1e-9 && fx.at.y === 0, `${name} whiff at the end of the reach`);
    assert.ok(!fx.slashes.some((c) => c.scar), `${name} whiff leaves no scar`);
  }
}

/* ---- lightning ---- */
{
  const pts = lightning(0, 0, 100, 0, 1.3, 7, { kinks: 6 });
  assert.equal(pts.length, 7);
  assert.deepEqual(pts[0], [0, 0]);
  assert.deepEqual(pts[6], [100, 0]);
  assert.deepEqual(lightning(0, 0, 100, 0, 1.3, 7), lightning(0, 0, 100, 0, 1.31, 7), 'holds still within a frame');
}

/* ---- hits downrange ---- */
// the arrivals are the rounds laneFx draws, reaching the end of the lane
for (const t of [0.13, 1.7, 4.02]) {
  const us = laneFx('las', 300, t).streaks.map((s) => s.u).sort();
  const arr = laneArrivals('las', t).map((a) => a * 2.4).sort();
  us.forEach((u, i) => assert.ok(Math.abs(u - arr[i]) < 1e-9));
}
// a bolt flashes as it arrives, not in flight
assert.ok(laneImpact('bolt', 60, 0.01 / 1.3).flash, 'bolt lands');
assert.equal(laneImpact('bolt', 60, 0.5 / 1.3).flash, null, 'bolt in flight');
// melta glows steadily; warp-work, flame and shards draw no hit here
for (const t of [0, 0.4, 2.2]) assert.ok(laneImpact('melta', 60, t).flash.alpha > 0.4);
for (const f of ['warp', 'flame', 'shard']) assert.equal(laneImpact(f, 60, 0.3).flash, null);
for (const f of ['las', 'plasma', 'bolt', 'missile', 'solid', 'pulse']) {
  for (let t = 0; t < 3; t += 0.05) {
    const im = laneImpact(f, 60, t);
    if (im.flash) assert.ok(okA(im.flash.alpha) && im.flash.r > 0);
    for (const p of im.sparks) assert.ok(okA(p.alpha) && Math.hypot(p.x, p.y) < 60);
  }
}

console.log('overlayfx.check: ok');
