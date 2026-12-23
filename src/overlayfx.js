/* ANIMATED OVERLAY EFFECTS: the motion inside a weapon or warp template.

   The template art in BattleMap.jsx already says where an effect reaches and
   what it catches, clipped to the squares it truly touches. This module only
   adds movement inside that shape, as pure numbers from a shape and a time,
   like motion.js, so the GM's screen and the projector agree and a check can
   hold the time still. Nothing is stored and no state is kept between frames.

   What moves depends on what the weapon is (fxFamily): a lasgun's line
   pulses red, a plasma gun throws glowing bolts, a meltagun's lane shimmers
   with heat, a boltgun's round streaks out on a trail of exhaust, a stubber
   spits tracer, a missile drags smoke. Blasts throw a shockwave and sparks
   and leave smoke hanging; a flamer's cone carries embers and spills smoke
   at its far edge; warp-work turns rather than flies; a melee weapon's reach
   is swept; a field shimmers.

   Every function takes sizes in pixels and a time in seconds, and returns
   positions relative to the origin it was given.

   Pure: see overlayfx.check.mjs. */
import { seedOf } from './motion.js';

const frac = (v) => v - Math.floor(v);

/* --------------------------- what kind of weapon --------------------------- */

/* The colours each family draws in: a bright core and a softer glow, as
   "r,g,b" strings for rgba(). Warp-work takes the warp's own shifting
   colours from the caller instead. */
export const FX_COLOURS = {
  las: { core: '255,90,70', glow: '255,40,30' },
  plasma: { core: '200,235,255', glow: '70,150,255' },
  melta: { core: '255,240,200', glow: '255,110,30' },
  pulse: { core: '190,250,255', glow: '30,200,255' },
  bolt: { core: '255,220,140', glow: '255,140,40' },
  solid: { core: '255,230,160', glow: '255,170,60' },
  shard: { core: '220,255,220', glow: '120,230,160' },
  missile: { core: '255,230,170', glow: '255,150,50' },
  flame: { core: '255,220,120', glow: '255,110,20' },
  nav: { core: '170,255,220', glow: '120,255,200' },
  warp: { core: '200,160,255', glow: '140,90,255' }
};

/* What a template draws as, read off the weapon itself: its name for the
   ranged families (the stat line does not say "las"), and its flags for the
   rest. Anything unrecognised fires solid rounds, which is what most guns in
   the setting do. */
export function fxFamily(w = {}) {
  if (!w) return 'solid';
  if (w.power === 'nav') return 'nav';
  if (w.power === 'psy') return w.fire ? 'flame' : 'warp';
  if (w.isFlame) return 'flame';
  const n = String(w.name || '').toLowerCase();
  if (/plasma/.test(n)) return 'plasma';
  if (/melta|fusion|inferno/.test(n)) return 'melta';
  if (/\blas|lascannon|hellgun|hellpistol|long las/.test(n)) return 'las';
  if (/pulse|ion\b|ion |burst cannon|photon/.test(n)) return 'pulse';
  if (/missile|rocket|launcher|projector/.test(n)) return 'missile';
  if (/\bbolt|bolter/.test(n)) return 'bolt';
  if (/shuriken|splinter|needle|shard|catapult/.test(n)) return 'shard';
  return 'solid';
}

/* --------------------------------- the lane --------------------------------- */

/* What runs down a shot's lane, from firer (u = 0) to target (u = 1):

     streaks  bright dashes {u, len (px), w (px), alpha}: las pulses,
              tracer, a bolt round, a plasma bolt's tail
     heads    glowing blobs {u, r, alpha}: a plasma bolt, a missile's motor
     sparks   small points beside the lane {u, off (px sideways), r, alpha}
     puffs    smoke {u, off, r, alpha}, drawn darkening rather than glowing
     flicker  0..1, how hard the whole lane glows this frame (melta's heat) */
export function laneFx(family, lengthPx, t) {
  const L = Math.max(1, lengthPx);
  const out = { streaks: [], heads: [], sparks: [], puffs: [], flicker: 0 };
  const along = (n, speed, salt) => Array.from({ length: n }, (_, i) => frac(t * speed + i / n + seedOf(i, salt, 1) * 0.08));
  switch (family) {
    case 'las':
    case 'nav':
    case 'pulse': {
      // Pulses of light racing down the line, faster than anything solid.
      const speed = family === 'pulse' ? 1.6 : 2.4;
      for (const u of along(3, speed, 11)) {
        out.streaks.push({ u, len: Math.min(46, L * 0.16), w: family === 'pulse' ? 4 : 3, alpha: 0.95 * Math.sin(Math.PI * Math.min(1, u * 1.1)) });
      }
      for (let i = 0; i < 6; i++) {
        const u = frac(seedOf(i, 13, 2) + t * 0.9);
        out.sparks.push({ u, off: (seedOf(i, 17, 3) * 2 - 1) * 4, r: 1.2, alpha: 0.5 * (0.5 + 0.5 * Math.sin(t * 9 + i)) });
      }
      break;
    }
    case 'plasma': {
      // Two fat bolts of plasma with comet tails, shedding sparks.
      for (const u of along(2, 0.9, 19)) {
        const a = Math.sin(Math.PI * Math.min(1, u * 1.05));
        out.heads.push({ u, r: Math.max(4, Math.min(9, L * 0.025)), alpha: 0.95 * a });
        out.streaks.push({ u, len: Math.min(60, L * 0.2), w: 5, alpha: 0.6 * a });
        for (let k = 0; k < 4; k++) {
          const back = u - (k + 1) * 0.015;
          if (back > 0) out.sparks.push({ u: back, off: (seedOf(k, 23, 4) * 2 - 1) * 6, r: 1.4, alpha: 0.6 * a * (1 - k / 4) });
        }
      }
      break;
    }
    case 'melta': {
      // A steady white-hot line that throbs, with heat thrown off its length.
      out.flicker = 0.55 + 0.45 * Math.abs(Math.sin(t * 7.3) * Math.sin(t * 3.1 + 1));
      out.streaks.push({ u: 1, len: L, w: 2.5, alpha: 0.5 + 0.4 * out.flicker });
      for (let i = 0; i < 14; i++) {
        const life = frac(seedOf(i, 29, 5) + t * (0.8 + seedOf(i, 31, 6)));
        out.sparks.push({ u: seedOf(i, 37, 7), off: (i % 2 ? 1 : -1) * (2 + life * 10), r: 1.6 * (1 - life) + 0.4, alpha: 0.8 * (1 - life) });
      }
      break;
    }
    case 'bolt':
    case 'missile': {
      // One round at a time: a hot streak with a motor behind it, and the
      // trail it leaves, sparks for a bolt and hanging smoke for a missile.
      const speed = family === 'bolt' ? 1.3 : 0.6;
      const u = frac(t * speed);
      out.streaks.push({ u, len: Math.min(family === 'bolt' ? 18 : 24, L * 0.1), w: family === 'bolt' ? 3 : 4, alpha: 0.95 });
      out.heads.push({ u, r: family === 'bolt' ? 3 : 4.5, alpha: 0.9 });
      for (let k = 1; k <= 8; k++) {
        const back = u - k * (family === 'bolt' ? 0.012 : 0.03);
        if (back <= 0) break;
        if (family === 'missile') {
          out.puffs.push({ u: back, off: Math.sin(k * 1.7 + t) * 2, r: 3 + k * 1.4, alpha: 0.32 * (1 - k / 9) });
        } else {
          out.sparks.push({ u: back, off: (seedOf(k, 41, 8) * 2 - 1) * 2.5, r: 1.6 * (1 - k / 9) + 0.4, alpha: 0.8 * (1 - k / 9) });
        }
      }
      break;
    }
    case 'shard': {
      // A spray of tiny glinting slivers.
      for (let i = 0; i < 12; i++) {
        const u = frac(seedOf(i, 43, 9) + t * (2.2 + seedOf(i, 47, 10)));
        out.sparks.push({ u, off: (seedOf(i, 53, 11) * 2 - 1) * 5, r: 1.1, alpha: 0.9 * Math.abs(Math.sin(t * 14 + i * 2.1)) });
      }
      break;
    }
    case 'warp': {
      // Motes drifting along the lane in a slow corkscrew.
      for (let i = 0; i < 18; i++) {
        const u = frac(seedOf(i, 59, 12) + t * 0.45);
        out.sparks.push({ u, off: Math.sin(u * 18 + t * 3 + i) * 6, r: 1.6, alpha: 0.4 + 0.5 * Math.abs(Math.sin(t * 2 + i)) });
      }
      break;
    }
    default: {
      // Solid rounds: short tracer dashes, a burst of them.
      for (const u of along(5, 3, 61)) out.streaks.push({ u, len: Math.min(14, L * 0.06), w: 1.6, alpha: 0.85 });
    }
  }
  return out;
}

/* --------------------------------- the cone --------------------------------- */

/* Embers riding a flame or warp cone: born near the nozzle, carried outward
   along the aim with a sideways wander, fading as they reach the limit. */
export function coneEmbers(aimRad, halfRad, reachPx, t, count = 46) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const s = seedOf(i, 71, 5);
    const life = frac(s * 9.17 + t * (0.55 + s * 0.5));
    const spread = (seedOf(i, 73, 6) * 2 - 1) * halfRad * (0.25 + life * 0.75);
    const a = aimRad + spread + Math.sin(t * 3 + s * 6.3) * 0.03;
    const d = reachPx * (0.08 + life * 0.92);
    out.push({
      x: Math.cos(a) * d, y: Math.sin(a) * d,
      r: Math.max(0.8, Math.min(3.2, reachPx * 0.008) * (1 - life * 0.55)),
      alpha: Math.sin(life * Math.PI) * 0.7,
      hot: 1 - life
    });
  }
  return out;
}

/* Smoke rolling off the far half of a flame cone, rising and swelling. */
export function coneSmoke(aimRad, halfRad, reachPx, t, count = 10) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const life = frac(seedOf(i, 79, 13) + t * 0.18);
    const a = aimRad + (seedOf(i, 81, 14) * 2 - 1) * halfRad * 0.8;
    const d = reachPx * (0.55 + life * 0.4);
    out.push({ x: Math.cos(a) * d, y: Math.sin(a) * d - life * reachPx * 0.05, r: reachPx * (0.04 + life * 0.07), alpha: 0.22 * Math.sin(life * Math.PI) });
  }
  return out;
}

/* How hard a flame cone burns this frame, 0.75..1: the fill breathes. */
export const coneBreath = (t) => 0.85 + 0.15 * Math.sin(t * 11) * Math.sin(t * 4.3 + 0.7);

/* --------------------------------- the blast --------------------------------- */

/* Debris and sparks thrown from a blast core, looping so a held template
   keeps smouldering rather than freezing after one burst. */
export function blastSparks(radiusPx, t, count = 40) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const s = seedOf(i, 83, 7);
    const life = frac(s * 7.71 + t * (0.7 + s * 0.6));
    const a = s * Math.PI * 2 + seedOf(i, 89, 8) * 0.6;
    const d = radiusPx * life * (0.55 + seedOf(i, 97, 9) * 0.45);
    out.push({
      x: Math.cos(a) * d, y: Math.sin(a) * d - radiusPx * 0.12 * life * life,
      r: Math.max(0.7, radiusPx * 0.014 * (1 - life)),
      alpha: (1 - life) * 0.9, hot: 1 - life
    });
  }
  return out;
}

/* Shockwaves: rings running out from the centre to the blast's edge, two at
   a time, fading as they go. {r (px), w (px), alpha}. */
export function shockRings(radiusPx, t, count = 2) {
  return Array.from({ length: count }, (_, i) => {
    const life = frac(t * 0.55 + i / count);
    return { r: radiusPx * life, w: Math.max(1.5, radiusPx * 0.05 * (1 - life)), alpha: 0.55 * (1 - life) * Math.min(1, life * 6) };
  });
}

/* Smoke hanging over a blast, drifting up and swelling. */
export function blastSmoke(radiusPx, t, count = 9) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const life = frac(seedOf(i, 113, 15) + t * 0.12);
    const a = seedOf(i, 127, 16) * Math.PI * 2;
    const d = radiusPx * 0.55 * seedOf(i, 131, 17);
    out.push({ x: Math.cos(a) * d, y: Math.sin(a) * d - life * radiusPx * 0.25, r: radiusPx * (0.12 + life * 0.18), alpha: 0.2 * Math.sin(life * Math.PI) });
  }
  return out;
}

/* ---------------------------------- warp ---------------------------------- */

/* Motes turning inside a warp burst or personal power: they orbit rather
   than fly outward, which is what separates warp-work from fire. */
export function warpMotes(radiusPx, t, count = 34) {
  const out = [];
  for (let i = 0; i < count; i++) {
    const s = seedOf(i, 101, 10);
    const orbit = radiusPx * (0.2 + seedOf(i, 103, 11) * 0.75);
    const a = s * Math.PI * 2 + t * (0.5 + s * 0.9) * (i % 2 ? 1 : -1);
    out.push({
      x: Math.cos(a) * orbit, y: Math.sin(a) * orbit * 0.92,
      r: Math.max(0.8, radiusPx * 0.016),
      alpha: 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(t * 2.4 + s * 6.3)),
      band: i % 4
    });
  }
  return out;
}

/* A broken ring turning slowly round a warp effect's edge: its rotation in
   radians, and how many arcs it is broken into. */
export const warpRing = (t) => ({ rot: t * 0.6, arcs: 7, pulse: 0.6 + 0.4 * Math.sin(t * 2.2) });

/* ------------------------------ melee and fields ------------------------------ */

/* A swing sweeping round a melee weapon's reach: the leading edge's angle
   in radians, and how wide the bright arc behind it is. */
export const meleeSweep = (t) => ({ angle: frac(t * 0.45) * Math.PI * 2, width: Math.PI / 3 });

/* Crackle on a power weapon's reach: points on the ring that flash. */
export function ringCrackle(radiusPx, t, count = 8) {
  return Array.from({ length: count }, (_, i) => {
    const a = seedOf(i, 137, Math.floor(t * 8)) * Math.PI * 2;
    return { x: Math.cos(a) * radiusPx, y: Math.sin(a) * radiusPx, r: 1.5 + seedOf(i, 139, 18) * 2, alpha: 0.4 + 0.6 * seedOf(i, 149, Math.floor(t * 8)) };
  });
}

/* A shimmer crossing a shield aura: one bright band sweeping the field,
   returning its centre as a fraction of the radius, -1..1. */
export const shieldSweep = (t) => Math.sin(t * 0.9) * 0.85;

/* A ripple running out across a field from its bearer, as a fraction of
   the radius, with how bright it is. */
export const shieldRipple = (t) => { const life = frac(t * 0.4); return { at: life, alpha: 0.35 * (1 - life) }; };

/* ------------------------------- close combat -------------------------------

   A blow, played once when the GM aims a melee weapon at a square, then left
   to settle. In the manner of a combat VFX sheet, in distinct phases:

     wind-up   light gathering at the bearer, and for a heavy blow a ring
               closing on the target
     strike    the swing itself: a crescent cut, a chainblade's three ragged
               rakes, a lash running out to its tip, or (for a hammer, a fist,
               a maul) nothing until it lands
     impact    a white-hot flash, rays, a shock ring, sparks thrown the way
               the blow was going; a hammer cracks the floor and raises dust,
               a power field throws lightning, a force weapon's warp folds in
               and bursts, a shock weapon keeps arcing
     settle    a faint scar where it landed, breathing, so the table can still
               see what was struck; a power field still crackles on it now
               and then

   What it looks like comes from the weapon (meleeStyle): its shape from what
   it is, its light from its field. Everything is a pure function of the time
   since the blow began and a seed, so a check can stop the clock anywhere.
   Positions are in pixels relative to the bearer's square. */

/* The light each kind of field strikes in, "r,g,b" like FX_COLOURS. A force
   weapon takes the warp's shifting colours from the caller instead. */
export const STRIKE_COLOURS = {
  steel: { core: '245,250,255', glow: '150,195,255' },
  chain: { core: '255,236,196', glow: '255,118,36' },
  power: { core: '228,246,255', glow: '64,156,255' },
  shock: { core: '226,252,255', glow: '80,214,255' },
  heat: { core: '255,247,222', glow: '255,104,26' },
  force: { core: '236,214,255', glow: '150,90,255' },
  // a plain hammer or staff: warm light off stone, not a field's glow
  stone: { core: '255,244,226', glow: '255,186,120' },
  whiff: { core: '255,190,180', glow: '231,76,60' }
};

/* Which of STRIKE_COLOURS a blow is drawn in. */
export const strikeColourKey = (style = {}, reaches = true) => (!reaches ? 'whiff'
  : style.shape === 'smash' && style.energy === 'steel' ? 'stone' : style.energy || 'steel');

/* How a melee weapon strikes, read off its name and qualities:
   shape  slash | rake | smash | lash
   energy steel | chain | power | shock | heat | force  (its light)
   heavy  an Unwieldy or Unbalanced weapon swings slower and lands harder */
export function meleeStyle(w = {}) {
  const n = String((w && w.name) || '').toLowerCase();
  const q = ((w && w.qualities) || []).join(' ').toLowerCase();
  const heavy = /unwieldy|unbalanced/.test(q) || /great|eviscerator|thunder|fist|gauntlet/.test(n);
  const head = /fist|gauntlet|hammer|maul|mace|club|staff|flail/.test(n) || /concussive/.test(q);
  const energy = /\bforce\b/.test(q) || /force|witch/.test(n) ? 'force'
    : /power field/.test(q) || /\bpower\b/.test(n) ? 'power'
      : /fusion|cutter|melta/.test(n) || /unstable/.test(q) ? 'heat'
        : /tearing/.test(q) || /chain|eviscerator/.test(n) ? 'chain'
          : /shocking/.test(q) || /shock|agoniser|electro/.test(n) ? 'shock'
            : 'steel';
  const shape = /flexible/.test(q) || /whip|lash|agoniser/.test(n) ? 'lash'
    : head ? 'smash'
      : energy === 'chain' ? 'rake'
        : 'slash';
  return { shape, energy, heavy };
}

/* Seconds into the blow at which each phase begins, and when it has settled. */
export function strikeTiming(style = {}) {
  const k = style.heavy ? 1.3 : 1;
  const wind = 0.16 * k;
  const hit = wind + (style.shape === 'smash' ? 0.07 : style.shape === 'lash' ? 0.2 : 0.14) * k;
  return { wind, hit, settle: hit + 1.05 * k };
}

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeOut = (v) => 1 - Math.pow(1 - clamp01(v), 3);
const easeIn = (v) => Math.pow(clamp01(v), 2);
const fade = (u, life) => Math.max(0, 1 - u / life);

/* A bolt of lightning from (x1, y1) to (x2, y2): a jagged polyline whose kinks
   change `rate` times a second, so it flickers rather than slides. */
export function lightning(x1, y1, x2, y2, t, salt = 0, { kinks = 7, jitter = 0.22, rate = 24 } = {}) {
  const frame = Math.floor(t * rate);
  const len = Math.hypot(x2 - x1, y2 - y1) || 1;
  const nx = -(y2 - y1) / len, ny = (x2 - x1) / len;
  const pts = [[x1, y1]];
  for (let i = 1; i < kinks; i++) {
    const u = i / kinks;
    const off = (seedOf(i, salt, frame) * 2 - 1) * len * jitter * Math.sin(Math.PI * u);
    pts.push([x1 + (x2 - x1) * u + nx * off, y1 + (y2 - y1) * u + ny * off]);
  }
  pts.push([x2, y2]);
  return pts;
}

/* The blow at `s` seconds since it began. `geo`: the target's centre
   relative to the bearer's (tx, ty), the square size (px), the reach in
   pixels and whether the target is within it. A target out of reach gets a
   swing that falls short at the end of the reach and lands on nothing.

   Returns { phase, at, charge, closing, slashes, lash, flash, rays, rings,
   sparks, arcs, cracks, motes, dust, idle }, any part empty or null. */
export function strikeFx(style, geo, s, seed = 0) {
  const st = { shape: 'slash', energy: 'steel', heavy: false, ...(style || {}) };
  const tm = strikeTiming(st);
  const px = Math.max(8, geo.px || 40);
  const dist = Math.hypot(geo.tx || 0, geo.ty || 0) || px;
  const fx = (geo.tx || 0) / dist, fy = (geo.ty || 0) / dist;       // forward, bearer to target
  const reaches = geo.reaches !== false;
  const reachPx = Math.max(px * 0.6, geo.reachPx || px);
  // Where the blow lands: on the target, or at the end of the reach.
  const at = reaches ? { x: geo.tx || fx * px, y: geo.ty || fy * px } : { x: fx * reachPx, y: fy * reachPx };
  const ang = Math.atan2(fy, fx);
  const side = seedOf(seed | 0, 151, 19) < 0.5 ? 1 : -1;          // forehand or backhand
  const big = st.heavy ? 1.25 : 1;
  const R = px * big;
  const out = {
    phase: s < tm.wind ? 'wind-up' : s < tm.hit ? 'strike' : s < tm.settle ? 'impact' : 'settled',
    at, reaches, side,
    charge: null, closing: null, slashes: [], lash: null,
    flash: null, rays: [], rings: [], sparks: [], arcs: [], cracks: [], motes: [], dust: [], idle: 0
  };
  if (s < 0) return out;

  // WIND-UP: light gathers at the bearer's leading edge.
  if (s < tm.hit) {
    const k = easeIn(s / tm.wind);
    const g = s < tm.wind ? k : 1 - easeOut((s - tm.wind) / (tm.hit - tm.wind));
    out.charge = { x: fx * px * 0.32, y: fy * px * 0.32, r: px * (0.18 + 0.2 * k) * big, alpha: 0.75 * g };
    if (st.shape === 'smash' && reaches) {
      // the weight coming down: a ring closing on where it will land
      const c = clamp01(s / tm.hit);
      out.closing = { r: R * (1.15 - 0.85 * easeIn(c)), w: Math.max(1.5, px * 0.05), alpha: 0.55 * c };
    }
  }

  // THE SWING. A crescent round a point one radius behind the target, so the
  // cut crosses the target square mid-swing, curving back toward the bearer
  // at either end, the way the blade was travelling. The bright edge runs
  // ahead with a smear behind it; once it has passed, the smear runs out and
  // leaves a thin scar of light where the cut went (scar: true).
  const swing = clamp01((s - tm.wind) / (tm.hit - tm.wind));
  const after = s - tm.hit;                                      // seconds since it landed
  const heat = st.energy === 'heat';
  const crescent = (offset, delay, rScale, width, jag) => {
    const sw = clamp01((s - tm.wind - delay) / (tm.hit - tm.wind));
    if (sw <= 0) return [];
    const r = R * 0.95 * rScale;
    const cx = at.x - fx * r - fy * offset, cy = at.y - fy * r + fx * offset;
    // the band's middle, not its outer edge, runs through the target
    const base = { cx, cy, r: r + R * width * 0.5, a0: ang - side * 1.05, a1: ang + side * 1.05, jag };
    const head = easeOut(sw);
    const lead = Math.max(0, head - 0.6);
    const tail = after > 0 ? Math.min(1, lead + after / 0.2) : lead;
    const parts = [];
    if (tail < 1) parts.push({ ...base, head, tail, width: R * width, alpha: 1 });
    if (after > 0 && reaches) {
      const scar = Math.max(heat ? 0.6 * Math.exp(-after / 1) : 0.55 * Math.exp(-after / 0.45),
        s >= tm.settle - 0.3 ? 0.12 + 0.05 * Math.sin((s - tm.settle) * 2.2) : 0);
      parts.push({ ...base, head: 1, tail: 0, width: R * width * (heat ? 0.5 : 0.32), alpha: scar, scar: true, jag: jag * 0.5 });
    }
    return parts;
  };
  if (st.shape === 'slash') {
    out.slashes.push(...crescent(0, 0, 1, 0.26, 0));
  } else if (st.shape === 'rake') {
    // three ragged rakes in quick succession, the teeth of a chainblade
    for (let i = 0; i < 3; i++) {
      out.slashes.push(...crescent((i - 1) * R * 0.2, i * 0.035, 0.94 + i * 0.05, 0.12, 0.05 + i * 0.012));
    }
  } else if (st.shape === 'lash') {
    // the lash runs out from the bearer to its tip in a travelling curve
    const head = easeOut(swing);
    const tail = after > 0 ? clamp01(after / 0.25) : Math.max(0, head - 0.75);
    const pts = [];
    const nx = -fy, ny = fx;
    const L = Math.hypot(at.x, at.y);
    for (let i = 0; i <= 24; i++) {
      const u = i / 24;
      const wave = Math.sin(Math.PI * u) * Math.sin(Math.PI * (u * 2.2 - swing * 1.6)) * px * 0.32 * side;
      pts.push([fx * L * u + nx * wave, fy * L * u + ny * wave]);
    }
    out.lash = { pts, head, tail, width: px * 0.06, alpha: after > 0 ? Math.exp(-after / 0.3) : 1 };
  }

  if (after < 0) return out;
  if (!reaches) return out;                                      // a swing at nothing lands on nothing

  // IMPACT. Sizes grow with the weight of the blow.
  const smash = st.shape === 'smash';
  const punch = big * (smash ? 1.3 : 1);
  out.flash = {
    x: at.x, y: at.y,
    r: px * (0.3 + 0.45 * easeOut(after / 0.1)) * punch,
    alpha: 0.95 * Math.exp(-after / (0.08 * big))
  };
  // rays: across the cut for a blade, all round for a blow that crushes
  const nRays = smash ? 8 : st.shape === 'lash' ? 4 : 6;
  for (let i = 0; i < nRays; i++) {
    const a = smash
      ? (i / nRays) * Math.PI * 2 + seedOf(i, 157, seed) * 0.5
      : ang + side * Math.PI / 2 + (seedOf(i, 157, seed) * 2 - 1) * 1.1;
    const life = 0.12 + 0.1 * seedOf(i, 163, seed);
    out.rays.push({
      angle: a,
      len: px * (0.5 + 0.6 * seedOf(i, 167, seed)) * punch * easeOut(after / 0.05),
      w: px * 0.045 * punch,
      alpha: fade(after, life) * 0.9
    });
  }
  // shock rings
  const nRings = smash ? 2 : 1;
  for (let i = 0; i < nRings; i++) {
    const u = after - i * 0.07;
    if (u <= 0) continue;
    const life = (smash ? 0.5 : 0.32) * big;
    const spread = smash ? (st.heavy ? 1.35 : 0.85) : 0.7;
    out.rings.push({
      r: px * (0.25 + spread * easeOut(u / life)) * big,
      w: Math.max(1.5, px * (smash ? 0.09 : 0.05) * (1 - clamp01(u / life))),
      alpha: 0.7 * fade(u, life)
    });
  }
  // sparks, thrown the way the blade was going (or all round for a crush)
  const nSparks = { chain: 30, steel: 16, power: 20, heat: 18, shock: 12, force: 0 }[st.energy] + (smash ? 8 : 0);
  const cutX = -fy * side, cutY = fx * side;                     // the way the edge was moving
  for (let i = 0; i < nSparks; i++) {
    const life = 0.3 + 0.45 * seedOf(i, 173, seed);
    const l = after / life;
    if (l >= 1) continue;
    const spreadA = smash
      ? seedOf(i, 179, seed) * Math.PI * 2
      : Math.atan2(cutY, cutX) * 0.7 + ang * 0.3 + (seedOf(i, 179, seed) * 2 - 1) * 0.9;
    const v = px * (0.5 + 1.4 * seedOf(i, 181, seed)) * punch;
    const d = v * easeOut(l);
    const dx = Math.cos(spreadA), dy = Math.sin(spreadA);
    out.sparks.push({
      x: at.x + dx * d, y: at.y + dy * d,
      vx: dx, vy: dy, len: px * 0.18 * (1 - l) * punch,
      r: Math.max(0.8, px * 0.022 * (1 - l * 0.6)),
      alpha: 0.95 * (1 - l), hot: 1 - l
    });
  }
  // a crushing blow raises dust; a heavy one, or plain iron, cracks the floor
  // (a shock maul stuns rather than breaks)
  if (smash) {
    const grow = easeOut(after / 0.09);
    const nCracks = st.heavy ? 6 : st.energy === 'steel' ? 4 : 0;
    for (let i = 0; i < nCracks; i++) {
      const a = (i / nCracks) * Math.PI * 2 + seedOf(i, 191, seed) * 0.8;
      const len = px * (0.55 + 0.45 * seedOf(i, 193, seed)) * big * grow;
      const pts = lightning(at.x, at.y, at.x + Math.cos(a) * len, at.y + Math.sin(a) * len, 0, 197 + i + (seed | 0) * 13, { kinks: 5, jitter: 0.18, rate: 0 });
      out.cracks.push({ pts, alpha: 0.85 * Math.exp(-after / 0.45) + 0.12 * fade(after, tm.settle - tm.hit) });
    }
    for (let i = 0; i < 9; i++) {
      const life = 0.8 + 0.5 * seedOf(i, 199, seed);
      const l = after / life;
      if (l >= 1) continue;
      const a = (i / 9) * Math.PI * 2 + seedOf(i, 211, seed);
      const d = px * (0.35 + 0.75 * easeOut(l)) * big;
      out.dust.push({ x: at.x + Math.cos(a) * d, y: at.y + Math.sin(a) * d, r: px * (0.16 + 0.24 * l) * big, alpha: 0.22 * (1 - l) });
    }
  }
  // a power field or a shock weapon throws lightning off what it struck
  if (st.energy === 'power' || st.energy === 'shock') {
    const life = st.energy === 'shock' ? 0.85 : 0.45;
    if (after < life) {
      const n = st.energy === 'shock' ? 4 : 3 + (smash ? 2 : 0);
      for (let i = 0; i < n; i++) {
        const a = seedOf(i, 223, Math.floor(after * 12) + (seed | 0)) * Math.PI * 2;
        const len = px * (0.45 + 0.5 * seedOf(i, 227, Math.floor(after * 12))) * big;
        out.arcs.push({ pts: lightning(at.x, at.y, at.x + Math.cos(a) * len, at.y + Math.sin(a) * len, after, 229 + i), alpha: 0.9 * fade(after, life) });
      }
    }
  }
  // a force weapon's warp folds in on the struck and bursts out
  if (st.energy === 'force') {
    for (let i = 0; i < 22; i++) {
      const s0 = seedOf(i, 233, seed);
      const l = clamp01(after / 0.7);
      const inward = l < 0.25 ? 1 - l / 0.25 : (l - 0.25) / 0.75;    // in, then out
      const a = s0 * Math.PI * 2 + after * (2 + s0 * 2) * (i % 2 ? 1 : -1);
      const d = px * (0.15 + 0.95 * inward * (0.5 + 0.5 * seedOf(i, 239, seed))) * big;
      out.motes.push({ x: at.x + Math.cos(a) * d, y: at.y + Math.sin(a) * d, r: Math.max(1, px * 0.028), alpha: 0.9 * (1 - l), band: i % 4 });
    }
  }
  // what is left once it has settled: a faint scar breathing where it landed
  if (s >= tm.settle - 0.3) {
    out.idle = 0.12 + 0.05 * Math.sin((s - tm.settle) * 2.2);
    if (out.lash) out.lash.alpha = Math.max(out.lash.alpha, out.idle * 0.8);
    for (const c of out.cracks) c.alpha = Math.max(c.alpha, out.idle * 0.7);
    // a power field still crackles on it now and then
    if ((st.energy === 'power' || st.energy === 'shock') && s >= tm.settle) {
      const every = st.energy === 'shock' ? 1.1 : 1.7;
      const u = frac((s - tm.settle) / every) * every;
      if (u < 0.09) {
        const k = Math.floor((s - tm.settle) / every);
        const a = seedOf(k, 241, seed) * Math.PI * 2;
        out.arcs.push({ pts: lightning(at.x, at.y, at.x + Math.cos(a) * px * 0.5, at.y + Math.sin(a) * px * 0.5, s, 251 + k), alpha: 0.7 });
      }
    }
  }
  if (out.flash && out.flash.alpha < 0.01) out.flash = null;
  out.rays = out.rays.filter((r) => r.alpha > 0.01);
  out.rings = out.rings.filter((r) => r.alpha > 0.01);
  return out;
}

/* ------------------------------- hits downrange ------------------------------

   Where a shot lands: a flash each time a round, a pulse or a bolt arrives at
   the end of its lane, timed to laneFx so the light breaks as the streak
   gets there. Heat (melta) glows steadily instead; warp-work and the rest
   draw no hit here. {flash: {r, alpha}, sparks, rings, smoke}, positions
   relative to the target's centre. */
const LANE_SHOTS = {
  las: { n: 3, speed: 2.4, salt: 11, life: 0.12, size: 0.28, sparks: 4 },
  nav: { n: 3, speed: 2.4, salt: 11, life: 0.12, size: 0.24, sparks: 0 },
  pulse: { n: 3, speed: 1.6, salt: 11, life: 0.16, size: 0.34, sparks: 4 },
  plasma: { n: 2, speed: 0.9, salt: 19, life: 0.3, size: 0.6, sparks: 10, ring: true },
  bolt: { n: 1, speed: 1.3, life: 0.32, size: 0.5, sparks: 12, ring: true, smoke: true },
  missile: { n: 1, speed: 0.6, life: 0.4, size: 0.7, sparks: 14, ring: true, smoke: true },
  solid: { n: 5, speed: 3, salt: 61, life: 0.08, size: 0.16, sparks: 3 },
  shard: { n: 0 }
};

/* Seconds since each of a lane's rounds last reached the target, matching
   the positions laneFx draws them at. */
export function laneArrivals(family, t) {
  const shot = LANE_SHOTS[family];
  if (!shot || !shot.n) return [];
  if (shot.n === 1) return [frac(t * shot.speed) / shot.speed];
  return Array.from({ length: shot.n }, (_, i) => frac(t * shot.speed + i / shot.n + seedOf(i, shot.salt, 1) * 0.08) / shot.speed);
}

export function laneImpact(family, px, t) {
  const out = { flash: null, sparks: [], rings: [], smoke: [] };
  const P = Math.max(8, px || 40);
  if (family === 'melta') {
    const h = 0.6 + 0.4 * Math.abs(Math.sin(t * 7.3) * Math.sin(t * 3.1 + 1));
    out.flash = { r: P * 0.34 * (0.9 + 0.2 * h), alpha: 0.55 + 0.35 * h };
    return out;
  }
  const shot = LANE_SHOTS[family];
  if (!shot || !shot.n) return out;
  let best = Infinity;
  laneArrivals(family, t).forEach((since, i) => {
    if (since < best) best = since;
    if (since >= shot.life * 2.5) return;
    const l = since / (shot.life * 2.5);
    const salt = Math.floor(t * shot.speed + i / shot.n);
    for (let k = 0; k < shot.sparks; k++) {
      const a = seedOf(k, 263, salt + i * 7) * Math.PI * 2;
      const d = P * (0.15 + 0.6 * seedOf(k, 269, salt)) * easeOut(l);
      out.sparks.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, vx: Math.cos(a), vy: Math.sin(a), len: P * 0.1 * (1 - l), r: Math.max(0.7, P * 0.018), alpha: 0.9 * (1 - l), hot: 1 - l });
    }
    if (shot.ring && since < shot.life * 1.5) {
      const u = since / (shot.life * 1.5);
      out.rings.push({ r: P * (0.15 + shot.size * easeOut(u)), w: Math.max(1, P * 0.04 * (1 - u)), alpha: 0.6 * (1 - u) });
    }
    if (shot.smoke && since < 1.2) {
      for (let k = 0; k < 3; k++) {
        const u = since / 1.2;
        const a = seedOf(k, 271, salt) * Math.PI * 2;
        out.smoke.push({ x: Math.cos(a) * P * 0.2 * u, y: Math.sin(a) * P * 0.2 * u - P * 0.15 * u, r: P * (0.15 + 0.25 * u), alpha: 0.2 * (1 - u) });
      }
    }
  });
  if (best < shot.life) out.flash = { r: P * shot.size * (0.6 + 0.4 * easeOut(best / shot.life)), alpha: 0.95 * (1 - best / shot.life) };
  return out;
}
