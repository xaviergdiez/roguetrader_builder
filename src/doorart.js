/* Doors, drawn from above.

   Every kind has its own picture and every state changes it, so the table can
   tell a shut bulkhead from a jammed one without a legend:

     bulkhead  two heavy leaves meeting on a hazard-striped seam; open, they
               are back in the jambs; jammed, they stick crooked with a gap
     hatch     a round cover in a coaming; open, a dark shaft with the lid
               standing up beside it; jammed, chained across
     airlock   two pairs of leaves with a chamber between, the jambs striped;
               jammed, the inner pair hangs half open
     passage   a cave's neck between two rock shoulders; shut, a rockfall
     window    armourglass in a frame; shutters down, slats; jammed, half down
     secret    a panel of the wall itself; open, slid into the jamb

   A light on the jamb says the state too (green open, red shut, amber
   jammed), so the picture never has to be the only clue.

   Drawn in the door's own frame: the leaf spans x, the passage runs along y,
   and the whole frame is turned a quarter for a passage running east to west.
   The light comes from the top left, as it does on the walls. */

export const STATE_LIGHT = { open: '#3ddc84', closed: '#e5484d', jammed: '#f5a524' };
const SECRET_MARK = '#b48cff';
const HAZARD_YELLOW = '#e2b11f';
const HAZARD_BLACK = '#15161a';

const clampByte = (v) => Math.max(0, Math.min(255, Math.round(v)));
function rgb(hex) {
  const h = String(hex || '').replace('#', '');
  if (!/^[0-9a-f]{6}$/i.test(h)) return { r: 80, g: 86, b: 96 };
  return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16) };
}
// Toward white for f > 0, toward black for f < 0.
export function shade(hex, f) {
  const c = rgb(hex);
  const t = f >= 0 ? 255 : 0;
  const k = Math.abs(f);
  const ch = (v) => clampByte(v + (t - v) * k).toString(16).padStart(2, '0');
  return '#' + ch(c.r) + ch(c.g) + ch(c.b);
}

// A small, stable jitter for a square, so a cave's shoulders differ door to
// door but never between redraws.
function jitter(seed) {
  let s = (seed * 2654435761) >>> 0;
  return () => {
    s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    return (s % 10000) / 10000;
  };
}

function shadowed(ctx, o, fn) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = o.px * 0.1 * (o.z || 1);
  ctx.shadowOffsetX = o.px * 0.035 * (o.z || 1);
  ctx.shadowOffsetY = o.px * 0.06 * (o.z || 1);
  fn();
  ctx.restore();
}

// A slab of metal, lit from the top: light edge, body, dark edge, outline.
function slab(ctx, x, y, w, h, base) {
  if (w <= 0 || h <= 0) return;
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, shade(base, 0.22));
  g.addColorStop(0.45, base);
  g.addColorStop(1, shade(base, -0.35));
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(8,9,12,0.85)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, Math.max(0, w - 1), Math.max(0, h - 1));
}

function hazard(ctx, x, y, w, h) {
  if (w <= 0 || h <= 0) return;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = HAZARD_YELLOW;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = HAZARD_BLACK;
  const step = Math.max(3, Math.min(w, h) * 0.55);
  for (let s = x - h; s < x + w + h; s += step * 2) {
    ctx.beginPath();
    ctx.moveTo(s, y + h);
    ctx.lineTo(s + step, y + h);
    ctx.lineTo(s + step + h, y);
    ctx.lineTo(s + h, y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function lamp(ctx, o, x, y, state = o.state) {
  const r = Math.max(1.5, o.S * 0.04);
  ctx.save();
  ctx.fillStyle = '#0c0d10';
  ctx.beginPath(); ctx.arc(x, y, r * 1.6, 0, Math.PI * 2); ctx.fill();
  ctx.shadowColor = STATE_LIGHT[state] || STATE_LIGHT.closed;
  ctx.shadowBlur = r * 4;
  ctx.fillStyle = STATE_LIGHT[state] || STATE_LIGHT.closed;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// The posts either side of the opening, in the wall's own colours.
function jambs(ctx, o, J, depth, striped = false) {
  const { S, look } = o;
  for (const x of [-S / 2, S / 2 - J]) {
    if (striped) {
      hazard(ctx, x, -depth / 2, J, depth);
      ctx.strokeStyle = 'rgba(8,9,12,0.9)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, -depth / 2 + 0.5, J - 1, depth - 1);
    } else {
      slab(ctx, x, -depth / 2, J, depth, look.wall);
    }
  }
}

// Sparks at a stuck seam: a few short amber strokes.
function sparks(ctx, o, x, y) {
  const r = o.S * 0.09;
  ctx.save();
  ctx.strokeStyle = STATE_LIGHT.jammed;
  ctx.lineWidth = Math.max(1, o.S * 0.018);
  ctx.shadowColor = STATE_LIGHT.jammed;
  ctx.shadowBlur = r;
  for (const a of [-1.1, -0.3, 0.5, 2.3, 3.4]) {
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r * 0.35, y + Math.sin(a) * r * 0.35);
    ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    ctx.stroke();
  }
  ctx.restore();
}

/* ---------------------------- the kinds ---------------------------- */

function bulkheadArt(ctx, o, { T: tIn, J: jIn, y = 0, lampOn = true, striped = false } = {}) {
  const { S, D, state, look } = o;
  const T = tIn || (o.edge ? D * 0.72 : Math.max(5, S * 0.3));
  const J = jIn || S * 0.13;
  const jd = o.edge ? D : Math.max(T * 1.6, S * 0.5);
  const inner = S / 2 - J;
  const base = shade(look.wall, 0.28);
  ctx.save();
  ctx.translate(0, y);
  if (!o.edge) {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(-inner, -T * 0.7, inner * 2, T * 1.4);
  }
  if (state === 'open') {
    const lip = S * 0.045;
    slab(ctx, -inner, -T / 2, lip, T, base);
    slab(ctx, inner - lip, -T / 2, lip, T, base);
  } else if (state === 'closed') {
    shadowed(ctx, o, () => {
      ctx.fillStyle = base;
      ctx.fillRect(-inner, -T / 2, inner * 2, T);
    });
    slab(ctx, -inner, -T / 2, inner, T, base);
    slab(ctx, 0, -T / 2, inner, T, base);
    const band = Math.min(S * 0.07, inner * 0.4);
    hazard(ctx, -band, -T / 2 + 1, band * 2, T - 2);
    ctx.strokeStyle = 'rgba(8,9,12,0.95)';
    ctx.lineWidth = Math.max(1, S * 0.015);
    ctx.beginPath(); ctx.moveTo(0, -T / 2); ctx.lineTo(0, T / 2); ctx.stroke();
  } else {
    // Stuck: the left leaf short of the middle, the right one skewed off its
    // track, and a dark gap between them that nobody is getting through.
    const gapL = -S * 0.035, gapR = S * 0.085;
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillRect(gapL, -T / 2, gapR - gapL, T);
    shadowed(ctx, o, () => {
      slab(ctx, -inner, -T / 2, inner + gapL, T, base);
    });
    ctx.save();
    ctx.translate(inner, 0);
    ctx.rotate(-0.09);
    slab(ctx, -(inner - gapR), -T / 2, inner - gapR, T, base);
    hazard(ctx, -(inner - gapR), -T / 2 + 1, Math.min(S * 0.06, inner * 0.3), T - 2);
    ctx.restore();
    hazard(ctx, gapL - Math.min(S * 0.06, inner * 0.3), -T / 2 + 1, Math.min(S * 0.06, inner * 0.3), T - 2);
    sparks(ctx, o, (gapL + gapR) / 2, 0);
  }
  jambs(ctx, o, J, jd, striped);
  if (lampOn) lamp(ctx, o, -S / 2 + J / 2, 0);
  ctx.restore();
}

function hatchArt(ctx, o) {
  const { S, state, look } = o;
  if (o.edge) { bulkheadArt(ctx, o, { J: S * 0.26 }); return; }
  const C = S * 0.36;           // half the coaming
  const R = S * 0.26;           // the cover
  // The coaming: a square collar round the shaft.
  shadowed(ctx, o, () => {
    ctx.fillStyle = shade(look.wall, 0.1);
    ctx.fillRect(-C, -C, C * 2, C * 2);
  });
  slab(ctx, -C, -C, C * 2, C * 2, shade(look.wall, 0.1));
  for (const [bx, by] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    ctx.fillStyle = shade(look.wall, -0.45);
    ctx.beginPath(); ctx.arc(bx * C * 0.8, by * C * 0.8, Math.max(1, S * 0.02), 0, Math.PI * 2); ctx.fill();
  }
  if (state === 'open') {
    const g = ctx.createRadialGradient(0, R * 0.2, R * 0.1, 0, 0, R);
    g.addColorStop(0, '#020203');
    g.addColorStop(1, '#1b1e24');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();
    // Ladder rungs going down.
    ctx.strokeStyle = 'rgba(150,155,165,0.55)';
    ctx.lineWidth = Math.max(1, S * 0.02);
    for (const ry of [-0.4, 0, 0.4]) {
      ctx.beginPath(); ctx.moveTo(-R * 0.45, ry * R); ctx.lineTo(R * 0.45, ry * R); ctx.stroke();
    }
    // The lid, swung up on its hinge: from above, a bar along the rim.
    shadowed(ctx, o, () => slab(ctx, -R, -C + S * 0.02, R * 2, S * 0.09, shade(look.wall, 0.3)));
  } else {
    if (o.hatchImg) {
      ctx.drawImage(o.hatchImg, -C, -C, C * 2, C * 2);
    } else {
      const g = ctx.createRadialGradient(-R * 0.35, -R * 0.35, R * 0.1, 0, 0, R);
      g.addColorStop(0, shade(look.wall, 0.45));
      g.addColorStop(1, shade(look.wall, -0.1));
      shadowed(ctx, o, () => {
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();
      });
      ctx.strokeStyle = 'rgba(8,9,12,0.9)';
      ctx.lineWidth = Math.max(1, S * 0.02);
      ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.stroke();
      // The locking wheel.
      ctx.strokeStyle = shade(look.wall, -0.5);
      ctx.lineWidth = Math.max(1.2, S * 0.03);
      ctx.beginPath(); ctx.arc(0, 0, R * 0.48, 0, Math.PI * 2); ctx.stroke();
      for (let a = 0; a < 4; a++) {
        const t = a * Math.PI / 2 + Math.PI / 4;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(t) * R * 0.48, Math.sin(t) * R * 0.48); ctx.stroke();
      }
      for (let a = 0; a < 8; a++) {
        const t = a * Math.PI / 4;
        ctx.fillStyle = shade(look.wall, -0.4);
        ctx.beginPath(); ctx.arc(Math.cos(t) * R * 0.84, Math.sin(t) * R * 0.84, Math.max(0.8, S * 0.014), 0, Math.PI * 2); ctx.fill();
      }
    }
    if (state === 'jammed') {
      // Chained across: a striped bar corner to corner.
      ctx.save();
      ctx.rotate(Math.PI / 4);
      const bw = S * 0.1;
      shadowed(ctx, o, () => hazard(ctx, -C * 1.15, -bw / 2, C * 2.3, bw));
      ctx.restore();
    }
  }
  lamp(ctx, o, C - S * 0.07, -C + S * 0.07);
}

function airlockArt(ctx, o) {
  const { S, D } = o;
  if (o.edge) { bulkheadArt(ctx, o, { striped: true }); return; }
  const T = Math.max(4, S * 0.15);
  const J = S * 0.13;
  // The chamber between the two pairs.
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.fillRect(-S / 2 + J, -D * 0.24, S - J * 2, D * 0.48);
  const outer = o.state;
  const innerState = o.state === 'jammed' ? 'jammed' : o.state;
  bulkheadArt(ctx, { ...o, state: outer === 'jammed' ? 'closed' : outer }, { T, J, y: -D * 0.24, lampOn: false, striped: true });
  bulkheadArt(ctx, { ...o, state: innerState }, { T, J, y: D * 0.24, lampOn: false, striped: true });
  lamp(ctx, o, 0, 0);
}

const ROCK = '#6e645a';
function passageArt(ctx, o) {
  const { S, D, state } = o;
  const rand = jitter(o.seed || 1);
  const depth = o.edge ? D : D * 0.74;
  // The shoulders: rock pinching in from both sides, jagged at the neck.
  for (const side of [-1, 1]) {
    const neck = S * (0.2 + rand() * 0.06);
    ctx.save();
    ctx.scale(side, 1);
    ctx.beginPath();
    ctx.moveTo(-S / 2, -depth / 2);
    ctx.lineTo(-neck - S * 0.08 * rand(), -depth / 2);
    const n = 5;
    for (let i = 1; i < n; i++) {
      const t = i / n;
      ctx.lineTo(-neck - S * (0.03 + rand() * 0.07) * Math.sin(Math.PI * t), -depth / 2 + depth * t);
    }
    ctx.lineTo(-neck - S * 0.08 * rand(), depth / 2);
    ctx.lineTo(-S / 2, depth / 2);
    ctx.closePath();
    const g = ctx.createLinearGradient(-S / 2, -depth / 2, -neck, depth / 2);
    g.addColorStop(0, shade(ROCK, 0.25));
    g.addColorStop(1, shade(ROCK, -0.3));
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,16,12,0.7)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }
  if (state === 'open') {
    ctx.save();
    ctx.setLineDash([S * 0.06, S * 0.06]);
    ctx.strokeStyle = 'rgba(230,220,200,0.35)';
    ctx.lineWidth = Math.max(1, S * 0.02);
    ctx.beginPath(); ctx.moveTo(-S * 0.2, 0); ctx.lineTo(S * 0.2, 0); ctx.stroke();
    ctx.restore();
    return;
  }
  // A rockfall across the neck; jammed, it is a bigger, tighter one.
  const big = state === 'jammed' ? 1.25 : 1;
  const stones = [[-0.22, -0.12, 0.15], [0.05, -0.2, 0.13], [0.24, -0.04, 0.14], [-0.06, 0.08, 0.17],
    [-0.27, 0.18, 0.11], [0.2, 0.2, 0.12], [0.02, 0.27, 0.09]];
  for (const [fx, fy, fr] of stones) {
    const r = S * fr * big * (0.85 + rand() * 0.3);
    const x = S * fx, y = depth * fy * 1.2;
    const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.1, x, y, r);
    g.addColorStop(0, shade(ROCK, 0.35));
    g.addColorStop(1, shade(ROCK, state === 'jammed' ? -0.45 : -0.3));
    shadowed(ctx, o, () => {
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    });
  }
  if (state === 'jammed') {
    ctx.strokeStyle = 'rgba(20,16,12,0.8)';
    ctx.lineWidth = Math.max(1, S * 0.015);
    ctx.beginPath();
    ctx.moveTo(-S * 0.12, -depth * 0.1); ctx.lineTo(-S * 0.02, depth * 0.05); ctx.lineTo(S * 0.06, -depth * 0.02);
    ctx.stroke();
  }
}

function windowArt(ctx, o) {
  const { S, D, state, look } = o;
  const F = o.edge ? D : Math.max(6, S * 0.24);
  const J = S * 0.1;
  const inner = S / 2 - J;
  const gh = F * 0.52;
  // The frame, in the wall's colour, spanning the opening.
  shadowed(ctx, o, () => {
    ctx.fillStyle = look.wall;
    ctx.fillRect(-S / 2, -F / 2, S, F);
  });
  slab(ctx, -S / 2, -F / 2, S, F, look.wall);
  const glass = (x0, x1) => {
    if (x1 <= x0) return;
    const g = ctx.createLinearGradient(0, -gh / 2, 0, gh / 2);
    g.addColorStop(0, 'rgba(170,220,245,0.95)');
    g.addColorStop(1, 'rgba(70,130,170,0.95)');
    ctx.fillStyle = g;
    ctx.fillRect(x0, -gh / 2, x1 - x0, gh);
    ctx.save();
    ctx.beginPath(); ctx.rect(x0, -gh / 2, x1 - x0, gh); ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = Math.max(1, S * 0.02);
    for (const gx of [x0 + (x1 - x0) * 0.2, x0 + (x1 - x0) * 0.62]) {
      ctx.beginPath(); ctx.moveTo(gx, gh / 2); ctx.lineTo(gx + gh, -gh / 2); ctx.stroke();
    }
    ctx.restore();
  };
  const slats = (x0, x1) => {
    if (x1 <= x0) return;
    const base = shade(look.wall, 0.15);
    ctx.fillStyle = base;
    ctx.fillRect(x0, -gh / 2, x1 - x0, gh);
    ctx.strokeStyle = shade(look.wall, -0.5);
    ctx.lineWidth = 1;
    const step = Math.max(2.5, S * 0.055);
    for (let x = x0 + step; x < x1; x += step) {
      ctx.beginPath(); ctx.moveTo(x, -gh / 2); ctx.lineTo(x, gh / 2); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(8,9,12,0.9)';
    ctx.strokeRect(x0 + 0.5, -gh / 2 + 0.5, x1 - x0 - 1, gh - 1);
  };
  if (state === 'open') {
    // Light through the glass, a faint spill either side.
    for (const sgn of [-1, 1]) {
      const g = ctx.createLinearGradient(0, sgn * F / 2, 0, sgn * (F / 2 + S * 0.16));
      g.addColorStop(0, 'rgba(150,205,235,0.22)');
      g.addColorStop(1, 'rgba(150,205,235,0)');
      ctx.fillStyle = g;
      ctx.fillRect(-inner, sgn > 0 ? F / 2 : -F / 2 - S * 0.16, inner * 2, S * 0.16);
    }
    glass(-inner, inner);
  } else if (state === 'closed') {
    slats(-inner, inner);
  } else {
    const stop = -inner + inner * 2 * 0.62;
    glass(stop, inner);
    slats(-inner, stop);
  }
  // Mullions.
  ctx.fillStyle = shade(look.wall, -0.2);
  const mw = Math.max(1.5, S * 0.03);
  for (const mx of [-inner / 3, inner / 3]) ctx.fillRect(mx - mw / 2, -gh / 2, mw, gh);
  lamp(ctx, o, -S / 2 + J / 2, 0);
}

function secretPanel(ctx, o, slide) {
  const { S, D, look } = o;
  const T = o.edge ? D * 0.8 : Math.max(5, S * 0.34);
  ctx.save();
  ctx.beginPath(); ctx.rect(-S / 2, -T, S, T * 2); ctx.clip();
  shadowed(ctx, o, () => {
    ctx.fillStyle = look.wall;
    ctx.fillRect(-S / 2 + slide, -T / 2, S, T);
  });
  slab(ctx, -S / 2 + slide, -T / 2, S, T, look.wall);
  ctx.restore();
  return T;
}

function secretArt(ctx, o) {
  const { S, state } = o;
  const slide = state === 'open' ? -S * 0.78 : state === 'jammed' ? -S * 0.32 : 0;
  if (state !== 'closed') {
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(-S / 2, -S * 0.12, S, S * 0.24);
  }
  const T = secretPanel(ctx, o, slide);
  if (o.gm) {
    ctx.save();
    ctx.setLineDash([Math.max(2, S * 0.05), Math.max(2, S * 0.04)]);
    ctx.strokeStyle = SECRET_MARK;
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = Math.max(1, S * 0.025);
    ctx.strokeRect(-S / 2 + 1, -T / 2 - 1, S - 2, T + 2);
    ctx.restore();
  }
  if (state === 'jammed') sparks(ctx, o, -S / 2 + S + slide, 0);
}

/* A secret door nobody has found: the wall carried on through the doorway.
   On the GM's own screen it is ringed and lettered, so the GM always knows it
   is there. */
function hiddenArt(ctx, o) {
  const { S, D, look } = o;
  const T = o.edge ? D * 0.65 : Math.max(6, S * 0.44);
  slab(ctx, -S / 2, -T / 2, S, T, look.wall);
  if (o.accent) {
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = o.accent;
    ctx.lineWidth = Math.max(1, S * 0.02);
    ctx.beginPath(); ctx.moveTo(-S / 2, 0); ctx.lineTo(S / 2, 0); ctx.stroke();
    ctx.restore();
  }
  if (!o.gm) return;
  ctx.save();
  ctx.setLineDash([Math.max(2, S * 0.05), Math.max(2, S * 0.04)]);
  ctx.strokeStyle = SECRET_MARK;
  ctx.lineWidth = Math.max(1, S * 0.025);
  ctx.strokeRect(-S / 2 + 1, -T / 2 + 1, S - 2, T - 2);
  ctx.setLineDash([]);
  if (S >= 18 && !o.edge) {
    ctx.fillStyle = SECRET_MARK;
    ctx.font = `700 ${Math.round(S * 0.24)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // Upright on the screen, whichever way the door is turned.
    if (o.axis === 'ew') ctx.rotate(Math.PI / 2);
    ctx.fillText('S', 0, 1);
  }
  ctx.restore();
}

/* A barred gate: iron bars across the opening in a heavy frame. Down, the
   bars fill it, and the deck shows between them; raised, only their tips
   show at the top of the frame. Jammed, they hang crooked. */
function gateArt(ctx, o) {
  const { S, D, state, look } = o;
  const F = o.edge ? D : Math.max(6, S * 0.24);
  const J = S * 0.1;
  const inner = S / 2 - J;
  // The posts either side, in the wall's colour.
  shadowed(ctx, o, () => {
    ctx.fillStyle = look.wall;
    ctx.fillRect(-S / 2, -F / 2, J, F);
    ctx.fillRect(S / 2 - J, -F / 2, J, F);
  });
  slab(ctx, -S / 2, -F / 2, J, F, look.wall);
  slab(ctx, S / 2 - J, -F / 2, J, F, look.wall);
  const bars = Math.max(4, Math.round(inner * 2 / Math.max(4, S * 0.12)));
  const step = (inner * 2) / bars;
  ctx.lineCap = 'round';
  if (state === 'open') {
    // Raised: a rail across the top and stubs, the way through clear.
    ctx.strokeStyle = '#5a6068';
    ctx.lineWidth = Math.max(2, S * 0.05);
    ctx.beginPath(); ctx.moveTo(-inner, -F / 2); ctx.lineTo(inner, -F / 2); ctx.stroke();
    ctx.lineWidth = Math.max(1.5, S * 0.035);
    for (let i = 0; i <= bars; i++) {
      const x = -inner + i * step;
      ctx.beginPath(); ctx.moveTo(x, -F / 2); ctx.lineTo(x, -F / 2 + F * 0.18); ctx.stroke();
    }
    return;
  }
  const crooked = state === 'jammed';
  // Shadow, then iron, then a highlight down each bar.
  for (const [col, w, dx] of [['rgba(0,0,0,0.55)', 0.06, 1], ['#4a4f57', 0.05, 0], ['rgba(220,225,235,0.55)', 0.015, -0.5]]) {
    ctx.strokeStyle = col;
    ctx.lineWidth = Math.max(1, S * w);
    for (let i = 0; i <= bars; i++) {
      const x = -inner + i * step + dx;
      const tilt = crooked ? (i % 2 ? 1 : -1) * F * 0.18 : 0;
      ctx.beginPath(); ctx.moveTo(x - tilt, -F / 2); ctx.lineTo(x + tilt, F / 2); ctx.stroke();
    }
  }
  // The crossbar.
  ctx.strokeStyle = '#3d4249';
  ctx.lineWidth = Math.max(2, S * 0.05);
  ctx.beginPath(); ctx.moveTo(-inner, 0); ctx.lineTo(inner, 0); ctx.stroke();
}

/* A BREACH POINT. Shut: the wall carried on through it, with the cut line of
   the charges round it in hazard orange, for everyone to see. Blown: the wall
   torn back to either side, its edges still hot, and the slag of it on the
   deck. */
const BREACH_CUT = '#ff8a50';
function breachArt(ctx, o) {
  const { S, D, state, look } = o;
  const T = o.edge ? D * 0.65 : Math.max(6, S * 0.44);
  if (state !== 'open') {
    slab(ctx, -S / 2, -T / 2, S, T, look.wall);
    ctx.save();
    ctx.setLineDash([Math.max(2, S * 0.07), Math.max(2, S * 0.05)]);
    ctx.strokeStyle = BREACH_CUT;
    ctx.lineWidth = Math.max(1.5, S * 0.035);
    ctx.strokeRect(-S / 2 + S * 0.08, -T / 2 + T * 0.18, S - S * 0.16, T - T * 0.36);
    ctx.restore();
    return;
  }
  const rand = jitter(o.seed || 7);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.beginPath();
    ctx.moveTo(-S / 2, -T / 2);
    ctx.lineTo(-S * (0.34 + rand() * 0.06), -T / 2);
    for (let i = 1; i < 4; i++) ctx.lineTo(-S * (0.26 + rand() * 0.14), -T / 2 + (T * i) / 4);
    ctx.lineTo(-S * (0.34 + rand() * 0.06), T / 2);
    ctx.lineTo(-S / 2, T / 2);
    ctx.closePath();
    ctx.fillStyle = look.wall;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,138,80,0.75)';
    ctx.lineWidth = Math.max(1, S * 0.03);
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = 'rgba(120,108,96,0.9)';
  for (let i = 0; i < 6; i++) {
    const x = (rand() - 0.5) * S * 0.5, y = (rand() - 0.5) * T * 1.6, r = S * (0.03 + rand() * 0.04);
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
}

const ART = {
  breach: breachArt,
  bulkhead: (ctx, o) => bulkheadArt(ctx, o),
  hatch: hatchArt,
  airlock: airlockArt,
  passage: passageArt,
  window: windowArt,
  gate: gateArt,
  secret: secretArt
};

/* Draw one door.
   o: { kind, state, x0, y0, px, z, placement: { edge, axis }, look, accent,
        hidden (a secret door not yet found), gm (the GM's own screen),
        hatchImg (a painted hatch cover for this ground, if it has one), seed } */
export function drawDoor(ctx, o) {
  const { px, x0, y0 } = o;
  const placement = o.placement || { edge: null, axis: 'ns' };
  const edge = placement.edge;
  let cx = x0 + px / 2, cy = y0 + px / 2;
  if (edge === 'n') cy = y0;
  else if (edge === 's') cy = y0 + px;
  else if (edge === 'e') cx = x0 + px;
  else if (edge === 'w') cx = x0;
  const frame = { ...o, S: px, D: edge ? Math.max(6, px * 0.24) : px, edge: Boolean(edge), axis: placement.axis };
  ctx.save();
  ctx.translate(cx, cy);
  // A quarter turn back, so the top of the door's frame is the lit west side.
  if (placement.axis === 'ew') ctx.rotate(-Math.PI / 2);
  if (o.hidden) hiddenArt(ctx, frame);
  else (ART[o.kind] || ART.bulkhead)(ctx, frame);
  ctx.restore();
}
