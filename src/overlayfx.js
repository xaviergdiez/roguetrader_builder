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
