/* DRAWING THE CLOSE-COMBAT BLOWS AND THE HITS DOWNRANGE (overlayfx.js).

   Light is added ('lighter') in three passes, wide and faint, then the
   colour, then a white-hot core, so a cut reads as light thrown on the deck
   rather than paint on it, on a dark projected deck most of all. Dust is laid
   faint and warm rather than dark: on a projector, dark is invisible.

   Canvas only; everything it draws comes from the pure functions in
   overlayfx.js, so it holds nothing between frames. */

const rgba = (rgb, a) => `rgba(${rgb},${Math.max(0, Math.min(1, a)).toFixed(3)})`;

/* A crescent from angle a0 to a1 round (cx, cy), only the part between
   `tail` and `head` (0..1 along it), thickest in the middle, ragged on the
   outside when `jag` is set (a chainblade's teeth). */
function crescentPath(ctx, c, widthScale = 1) {
  const n = 28;
  const lo = Math.max(0, Math.min(c.tail, c.head)), hi = c.head;
  if (hi - lo < 0.01) return false;
  const outer = [], inner = [];
  for (let i = 0; i <= n; i++) {
    const u = lo + (hi - lo) * (i / n);
    const a = c.a0 + (c.a1 - c.a0) * u;
    // thickest mid-swing, tapering at the ends, and thinner towards the tail
    const body = Math.pow(Math.sin(Math.PI * u), 0.7) * (0.35 + 0.65 * ((u - lo) / Math.max(1e-6, hi - lo)));
    const w = c.width * widthScale * body;
    const teeth = c.jag ? (i % 2 ? 1 : -0.4) * c.jag * c.r * body : 0;
    outer.push([c.cx + Math.cos(a) * (c.r + teeth), c.cy + Math.sin(a) * (c.r + teeth)]);
    inner.push([c.cx + Math.cos(a) * (c.r - w), c.cy + Math.sin(a) * (c.r - w)]);
  }
  ctx.beginPath();
  ctx.moveTo(outer[0][0], outer[0][1]);
  for (const p of outer) ctx.lineTo(p[0], p[1]);
  for (let i = inner.length - 1; i >= 0; i--) ctx.lineTo(inner[i][0], inner[i][1]);
  ctx.closePath();
  return true;
}

function drawCrescent(ctx, c, colours) {
  // a scar is the light left in the cut: softer, and no white edge
  const passes = c.scar ? [
    { scale: 3, rgb: colours.glow, a: 0.3 },
    { scale: 1, rgb: colours.core, a: 0.8 }
  ] : [
    { scale: 2.6, rgb: colours.glow, a: 0.22 },
    { scale: 1.3, rgb: colours.glow, a: 0.6 },
    { scale: 0.55, rgb: colours.core, a: 1 },
    { scale: 0.2, rgb: '255,255,255', a: 0.9 }
  ];
  for (const p of passes) {
    if (!crescentPath(ctx, c, p.scale)) return;
    ctx.fillStyle = rgba(p.rgb, p.a * c.alpha);
    ctx.fill();
  }
}

function strokePolyline(ctx, pts, from = 0, to = 1) {
  const n = pts.length - 1;
  const i0 = Math.max(0, Math.floor(from * n)), i1 = Math.min(n, Math.ceil(to * n));
  if (i1 <= i0) return false;
  ctx.beginPath();
  ctx.moveTo(pts[i0][0], pts[i0][1]);
  for (let i = i0 + 1; i <= i1; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.stroke();
  return true;
}

/* Lightning, a lash, a crack: a wide faint glow, then a bright thin core. */
function glowLine(ctx, pts, colours, alpha, width, from = 0, to = 1) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = rgba(colours.glow, 0.3 * alpha);
  ctx.lineWidth = width * 3.2;
  strokePolyline(ctx, pts, from, to);
  ctx.strokeStyle = rgba(colours.core, 0.85 * alpha);
  ctx.lineWidth = width;
  strokePolyline(ctx, pts, from, to);
  ctx.strokeStyle = rgba('255,255,255', 0.8 * alpha);
  ctx.lineWidth = Math.max(0.8, width * 0.35);
  strokePolyline(ctx, pts, from, to);
}

function drawFlash(ctx, x, y, f, colours) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, f.r);
  g.addColorStop(0, rgba('255,255,255', f.alpha));
  g.addColorStop(0.18, rgba(colours.core, f.alpha * 0.9));
  g.addColorStop(0.5, rgba(colours.glow, f.alpha * 0.35));
  g.addColorStop(1, rgba(colours.glow, 0));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, f.r, 0, Math.PI * 2); ctx.fill();
}

function drawRays(ctx, x, y, rays, colours) {
  for (const r of rays) {
    if (r.len <= 0) continue;
    const dx = Math.cos(r.angle), dy = Math.sin(r.angle);
    const nx = -dy, ny = dx;
    const g = ctx.createLinearGradient(x, y, x + dx * r.len, y + dy * r.len);
    g.addColorStop(0, rgba('255,255,255', r.alpha));
    g.addColorStop(0.4, rgba(colours.core, r.alpha * 0.7));
    g.addColorStop(1, rgba(colours.glow, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x + nx * r.w, y + ny * r.w);
    ctx.lineTo(x + dx * r.len, y + dy * r.len);
    ctx.lineTo(x - nx * r.w, y - ny * r.w);
    ctx.closePath();
    ctx.fill();
  }
}

function drawRings(ctx, x, y, rings, colours) {
  for (const r of rings) {
    if (r.r <= 0) continue;
    ctx.strokeStyle = rgba(colours.glow, r.alpha * 0.45);
    ctx.lineWidth = r.w * 2.4;
    ctx.beginPath(); ctx.arc(x, y, r.r, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = rgba(colours.core, r.alpha);
    ctx.lineWidth = r.w;
    ctx.beginPath(); ctx.arc(x, y, r.r, 0, Math.PI * 2); ctx.stroke();
  }
}

/* Sparks as short streaks along the way they fly, white while hot and the
   field's colour as they cool. */
function drawSparks(ctx, ox, oy, sparks, colours) {
  ctx.lineCap = 'round';
  for (const p of sparks) {
    const x = ox + p.x, y = oy + p.y;
    const tx = x - (p.vx || 0) * (p.len || 0), ty = y - (p.vy || 0) * (p.len || 0);
    ctx.strokeStyle = rgba(colours.glow, p.alpha * 0.35);
    ctx.lineWidth = p.r * 3.2;
    ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(x, y); ctx.stroke();
    ctx.strokeStyle = rgba(p.hot > 0.5 ? '255,255,255' : colours.core, p.alpha);
    ctx.lineWidth = p.r;
    ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(x, y); ctx.stroke();
  }
}

function drawDust(ctx, ox, oy, puffs, rgb = '196,184,164') {
  for (const p of puffs) {
    const x = ox + p.x, y = oy + p.y;
    const g = ctx.createRadialGradient(x, y, 0, x, y, p.r);
    g.addColorStop(0, rgba(rgb, p.alpha));
    g.addColorStop(1, rgba(rgb, 0));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, p.r, 0, Math.PI * 2); ctx.fill();
  }
}

/* A melee blow (strikeFx), with the bearer's square centred on (ox, oy).
   `colours` is {core, glow}; `moteColour(band)` gives a force weapon's
   shifting warp colours, "r,g,b". `px` is the square size, for line widths. */
export function drawStrike(ctx, ox, oy, fx, colours, px, moteColour = null) {
  if (!fx) return;
  ctx.save();
  ctx.translate(ox, oy);
  const ax = fx.at.x, ay = fx.at.y;
  drawDust(ctx, 0, 0, fx.dust);
  ctx.globalCompositeOperation = 'lighter';
  if (fx.charge && fx.charge.alpha > 0.01) drawFlash(ctx, fx.charge.x, fx.charge.y, fx.charge, colours);
  if (fx.closing && fx.closing.alpha > 0.01) drawRings(ctx, ax, ay, [fx.closing], colours);
  for (const c of fx.cracks) glowLine(ctx, c.pts, colours, c.alpha, Math.max(1, px * 0.025));
  for (const c of fx.slashes) if (c.alpha > 0.005) drawCrescent(ctx, c, colours);
  if (fx.lash && fx.lash.alpha > 0.005) {
    glowLine(ctx, fx.lash.pts, colours, fx.lash.alpha, Math.max(1.2, fx.lash.width), fx.lash.tail, fx.lash.head);
  }
  drawRings(ctx, ax, ay, fx.rings, colours);
  if (fx.flash) drawFlash(ctx, ax, ay, fx.flash, colours);
  drawRays(ctx, ax, ay, fx.rays, colours);
  for (const a of fx.arcs) glowLine(ctx, a.pts, colours, a.alpha, Math.max(1, px * 0.022));
  drawSparks(ctx, 0, 0, fx.sparks, colours);
  for (const m of fx.motes) {
    const rgb = moteColour ? moteColour(m.band) : colours.core;
    ctx.fillStyle = rgba(rgb, m.alpha * 0.3);
    ctx.beginPath(); ctx.arc(m.x, m.y, m.r * 2.8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = rgba(rgb, m.alpha);
    ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

/* A hit at the end of a lane (laneImpact), centred on (x, y). */
export function drawImpact(ctx, x, y, imp, colours) {
  if (!imp) return;
  ctx.save();
  drawDust(ctx, x, y, imp.smoke, '150,146,140');
  ctx.globalCompositeOperation = 'lighter';
  drawRings(ctx, x, y, imp.rings, colours);
  if (imp.flash) drawFlash(ctx, x, y, imp.flash, colours);
  drawSparks(ctx, x, y, imp.sparks, colours);
  ctx.restore();
}
