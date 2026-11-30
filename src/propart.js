/* The props, drawn from above (props.js says what they are).

   Each drawing works in squares: the caller has moved the origin to the
   prop's centre, turned it, and scaled so one unit is one square at the
   prop's size. A prop `w` by `h` squares fills -w/2..w/2 by -h/2..h/2, its
   length along x. Lit from the top left like the walls; metal in the colours
   of the ground the prop stands on, everything else in its own material.

   A painted cell (a sheet the GM had painted for the ground) is drawn instead
   when there is one, fitted into a square the size of the prop's longer side,
   which is how the sheet is asked to lay each prop out. */

const BRASS = '#a8843f', WOOD = '#5b3b22', CLOTH = '#6b1c1c', STONE = '#8b857a', BONE = '#d9ceb0';
const GREEN = '#62f29b', AMBER = '#ffb347', OLIVE = '#4d5634', RUST = '#7a4b2a', BLUE = '#6fc3ff', FLAME = '#ffcf6b';

function rgb(hex) {
  const h = String(hex || '').replace('#', '');
  if (!/^[0-9a-f]{6}$/i.test(h)) return [90, 96, 106];
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
export function tone(hex, f) {
  const c = rgb(hex), t = f >= 0 ? 255 : 0, k = Math.abs(f);
  return '#' + c.map((v) => Math.round(v + (t - v) * k).toString(16).padStart(2, '0')).join('');
}

/* ---- primitives, in squares ---- */
function box(g, x, y, w, h, base, { r = 0.04, edge = true } = {}) {
  const grad = g.createLinearGradient(x, y, x + w * 0.3, y + h);
  grad.addColorStop(0, tone(base, 0.22));
  grad.addColorStop(0.5, base);
  grad.addColorStop(1, tone(base, -0.35));
  g.fillStyle = grad;
  g.beginPath();
  if (g.roundRect) g.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2)); else g.rect(x, y, w, h);
  g.fill();
  if (edge) { g.strokeStyle = 'rgba(8,9,12,0.8)'; g.lineWidth = 0.025; g.stroke(); }
}
function disc(g, x, y, r, base, { edge = true } = {}) {
  const grad = g.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.05, x, y, r);
  grad.addColorStop(0, tone(base, 0.3));
  grad.addColorStop(1, tone(base, -0.3));
  g.fillStyle = grad;
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  if (edge) { g.strokeStyle = 'rgba(8,9,12,0.8)'; g.lineWidth = 0.025; g.stroke(); }
}
function line(g, x1, y1, x2, y2, colour, w = 0.03) {
  g.strokeStyle = colour; g.lineWidth = w;
  g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
}
function glow(g, x, y, w, h, colour, blur = 0.25) {
  g.save();
  g.shadowColor = colour; g.shadowBlur = blur * (g.__unit || 40);
  g.fillStyle = colour; g.fillRect(x, y, w, h);
  g.restore();
}
function glowDisc(g, x, y, r, colour) {
  g.save();
  g.shadowColor = colour; g.shadowBlur = r * 2 * (g.__unit || 40);
  g.fillStyle = colour; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  g.restore();
}
function rivets(g, pts, r = 0.025) {
  g.fillStyle = 'rgba(0,0,0,0.55)';
  for (const [x, y] of pts) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
}
function flame(g, x, y, r) {
  glowDisc(g, x, y, r * 0.6, FLAME);
  g.fillStyle = '#fff3c4'; g.beginPath(); g.arc(x, y, r * 0.3, 0, Math.PI * 2); g.fill();
}
const corners = (w, h, i = 0.08) => [[-w / 2 + i, -h / 2 + i], [w / 2 - i, -h / 2 + i], [-w / 2 + i, h / 2 - i], [w / 2 - i, h / 2 - i]];

/* ---- the props ---- */
const DRAW = {
  pew(g, { w, h }) {
    box(g, -w / 2, -h / 2, w, h * 0.32, tone(WOOD, -0.15));            // the back rail
    box(g, -w / 2 + 0.04, -h / 2 + h * 0.3, w - 0.08, h * 0.62, WOOD);   // the seat
    for (let i = 1; i < 6; i++) line(g, -w / 2 + (w * i) / 6, -h / 2 + h * 0.34, -w / 2 + (w * i) / 6, h / 2 - h * 0.1, 'rgba(0,0,0,0.25)', 0.015);
    box(g, -w / 2, -h / 2, 0.1, h, tone(WOOD, -0.3)); box(g, w / 2 - 0.1, -h / 2, 0.1, h, tone(WOOD, -0.3));
  },
  altar(g, { w, h }, o) {
    box(g, -w / 2, -h / 2, w, h, STONE);
    box(g, -w / 2 + 0.25, -h / 2 + 0.02, w - 0.5, h - 0.04, CLOTH, { r: 0.02 });
    line(g, -w / 2 + 0.25, -h / 2 + 0.08, w / 2 - 0.25, -h / 2 + 0.08, o.accent || BRASS, 0.04);
    for (let i = 0; i < 5; i++) flame(g, -w / 2 + 0.35 + i * ((w - 0.7) / 4), -h / 2 + 0.2, 0.09);
    box(g, -0.15, -0.05, 0.3, 0.35, BRASS, { r: 0.03 });
  },
  pulpit(g, { w, h }, o) {
    box(g, -w / 2 + 0.1, -h / 2 + 0.1, w - 0.2, h - 0.2, o.look.wall, { r: 0.08 });
    box(g, -0.3, -0.38, 0.6, 0.3, WOOD, { r: 0.04 });
    box(g, -0.22, -0.34, 0.44, 0.2, '#e6dcc2', { r: 0.01 });
    for (let i = 0; i < 3; i++) box(g, -0.25, 0.12 + i * 0.1, 0.5, 0.08, tone(o.look.wall, -0.15 * i), { r: 0.01 });
  },
  statue(g, { w, h }) {
    box(g, -w / 2 + 0.05, -h / 2 + 0.05, w - 0.1, h - 0.1, tone(STONE, -0.2), { r: 0.03 });
    disc(g, 0, 0.05, 0.34, STONE);                                        // the robes
    disc(g, 0, -0.08, 0.15, tone(STONE, 0.15));                            // the head
    line(g, -0.3, 0.05, 0.3, 0.05, 'rgba(0,0,0,0.25)', 0.03);              // the arms
  },
  brazier(g) {
    disc(g, 0, 0, 0.38, tone(RUST, -0.2));
    const grad = g.createRadialGradient(0, 0, 0, 0, 0, 0.3);
    grad.addColorStop(0, '#ffe08a'); grad.addColorStop(0.5, '#ff7a1f'); grad.addColorStop(1, '#5a1a08');
    g.save(); g.shadowColor = '#ff8a2a'; g.shadowBlur = 0.6 * (g.__unit || 40);
    g.fillStyle = grad; g.beginPath(); g.arc(0, 0, 0.29, 0, Math.PI * 2); g.fill(); g.restore();
  },
  reliquary(g, { w, h }, o) {
    box(g, -w / 2 + 0.05, -h / 2 + 0.05, w - 0.1, h - 0.1, BRASS, { r: 0.05 });
    box(g, -w / 2 + 0.18, -h / 2 + 0.16, w - 0.36, h - 0.32, 'rgba(150,200,220,0.5)', { r: 0.02 });
    disc(g, 0, 0, 0.08, BONE, { edge: false });
    rivets(g, corners(w, h, 0.12));
    line(g, -w / 2 + 0.05, 0, -w / 2 + 0.18, 0, o.accent || BRASS);
  },
  throne(g, { w, h }, o) {
    box(g, -w / 2, -h / 2, w, h * 0.3, tone(o.look.wall, -0.1), { r: 0.06 });     // the high back
    box(g, -w / 2 + 0.1, -h / 2 + h * 0.25, w - 0.2, h * 0.6, CLOTH, { r: 0.05 }); // the seat
    box(g, -w / 2, -h / 2 + h * 0.25, 0.2, h * 0.7, o.look.wall, { r: 0.04 });     // the arms
    box(g, w / 2 - 0.2, -h / 2 + h * 0.25, 0.2, h * 0.7, o.look.wall, { r: 0.04 });
    glow(g, -w / 2 + 0.05, h / 2 - 0.3, 0.1, 0.12, GREEN, 0.15);
    glow(g, w / 2 - 0.15, h / 2 - 0.3, 0.1, 0.12, AMBER, 0.15);
  },
  hololith(g, { w }, o) {
    disc(g, 0, 0, w / 2 - 0.05, o.look.wall);
    disc(g, 0, 0, w / 2 - 0.22, tone(o.look.wall, -0.45));
    g.save(); g.globalAlpha = 0.7;
    g.strokeStyle = GREEN; g.lineWidth = 0.02;
    g.shadowColor = GREEN; g.shadowBlur = 0.3 * (g.__unit || 40);
    for (const r of [0.25, 0.45, 0.62]) { g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke(); }
    for (const [x, y, r] of [[0.2, -0.15, 0.05], [-0.35, 0.2, 0.04], [0.1, 0.42, 0.06], [-0.05, -0.5, 0.035]]) {
      g.fillStyle = GREEN; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
    g.restore();
  },
  cogitator(g, { w, h }, o) {
    box(g, -w / 2, -h / 2, w, h, o.look.wall);
    for (let i = 0; i < 3; i++) {
      const x = -w / 2 + 0.1 + i * ((w - 0.2) / 3);
      box(g, x, -h / 2 + 0.1, (w - 0.2) / 3 - 0.06, h * 0.45, tone(o.look.wall, -0.4), { r: 0.02 });
      glow(g, x + 0.06, -h / 2 + 0.16, (w - 0.2) / 3 - 0.18, h * 0.3, i === 1 ? AMBER : GREEN, 0.18);
      disc(g, x + 0.15, h / 2 - 0.22, 0.07, BRASS);
    }
    line(g, -w / 2 + 0.05, h / 2 - 0.06, w / 2 - 0.05, h / 2 - 0.06, o.accent || BRASS, 0.03);
  },
  auspex(g, { w, h }, o) {
    box(g, -w / 2 + 0.06, -h / 2 + 0.06, w - 0.12, h - 0.12, o.look.wall, { r: 0.1 });
    disc(g, 0, -0.04, 0.3, '#0b1a12');
    g.save(); g.strokeStyle = GREEN; g.lineWidth = 0.02; g.shadowColor = GREEN; g.shadowBlur = 0.2 * (g.__unit || 40);
    for (const r of [0.1, 0.2]) { g.beginPath(); g.arc(0, -0.04, r, 0, Math.PI * 2); g.stroke(); }
    g.beginPath(); g.moveTo(0, -0.04); g.lineTo(0.22, -0.2); g.stroke(); g.restore();
    for (let i = 0; i < 4; i++) glow(g, -0.3 + i * 0.18, 0.32, 0.08, 0.05, i % 2 ? AMBER : GREEN, 0.1);
  },
  vox(g, { w, h }, o) {
    box(g, -w / 2 + 0.1, -h / 2 + 0.15, w - 0.2, h - 0.3, OLIVE, { r: 0.05 });
    disc(g, -0.15, -0.02, 0.17, tone(o.look.wall, -0.2));
    for (const r of [0.12, 0.07]) { g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 0.015; g.beginPath(); g.arc(-0.15, -0.02, r, 0, Math.PI * 2); g.stroke(); }
    disc(g, 0.2, -0.12, 0.06, BRASS); disc(g, 0.2, 0.1, 0.06, BRASS);
    line(g, 0.3, -0.3, 0.45, -0.48, '#222', 0.025);
    glow(g, 0.08, 0.2, 0.06, 0.05, AMBER, 0.1);
  },
  alcove(g, { w, h }, o) {
    box(g, -w / 2 + 0.05, -h / 2 + 0.05, w - 0.1, h - 0.1, tone(o.look.wall, -0.3), { r: 0.06 });
    box(g, -w / 2 + 0.12, -h / 2 + 0.12, w - 0.24, h * 0.3, o.look.wall, { r: 0.04 });
    disc(g, 0, 0.12, 0.2, '#6d6255');                                      // the servitor's shoulders
    disc(g, 0, 0.04, 0.1, '#a99a86');                                      // its head
    glowDisc(g, 0.04, 0.03, 0.025, '#ff3b2f');                               // its augmetic eye
    line(g, -0.15, -0.2, -0.1, 0.05, '#1b1b1b', 0.03); line(g, 0.15, -0.2, 0.1, 0.05, '#1b1b1b', 0.03);
  },
  generator(g, { w, h }, o) {
    box(g, -w / 2 + 0.05, -h / 2 + 0.05, w - 0.1, h - 0.1, o.look.wall, { r: 0.12 });
    disc(g, 0, 0, 0.62, tone(o.look.wall, -0.35));
    const grad = g.createRadialGradient(0, 0, 0.05, 0, 0, 0.45);
    grad.addColorStop(0, '#e8fbff'); grad.addColorStop(0.4, BLUE); grad.addColorStop(1, '#0c2a44');
    g.save(); g.shadowColor = BLUE; g.shadowBlur = 0.5 * (g.__unit || 40);
    g.fillStyle = grad; g.beginPath(); g.arc(0, 0, 0.45, 0, Math.PI * 2); g.fill(); g.restore();
    g.strokeStyle = 'rgba(10,12,16,0.85)'; g.lineWidth = 0.04;
    for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i * 0.16, -0.43); g.lineTo(i * 0.16, 0.43); g.stroke(); }
    rivets(g, corners(w, h, 0.18), 0.04);
    for (const [x, y] of [[-0.85, 0], [0.85, 0]]) box(g, x - 0.08, y - 0.3, 0.16, 0.6, BRASS, { r: 0.03 });
  },
  conduit(g, { w, h }, o) {
    const n = 3;
    for (let i = 0; i < n; i++) {
      const y = -h / 2 + (h * (i + 0.5)) / n, r = (h / n) * 0.45;
      const grad = g.createLinearGradient(0, y - r, 0, y + r);
      const base = i === 1 ? tone(BRASS, -0.1) : o.look.wall;
      grad.addColorStop(0, tone(base, 0.35)); grad.addColorStop(0.5, base); grad.addColorStop(1, tone(base, -0.45));
      g.fillStyle = grad; g.fillRect(-w / 2, y - r, w, r * 2);
    }
    for (const x of [-w / 2 + 0.3, 0, w / 2 - 0.3]) box(g, x - 0.06, -h / 2 - 0.02, 0.12, h + 0.04, tone(o.look.wall, -0.2), { r: 0.02 });
  },
  spool(g) {
    disc(g, 0, 0, 0.42, WOOD);
    disc(g, 0, 0, 0.3, '#1d1d1f', { edge: false });
    g.strokeStyle = 'rgba(255,255,255,0.08)'; g.lineWidth = 0.02;
    for (const r of [0.12, 0.18, 0.24]) { g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke(); }
    disc(g, 0, 0, 0.07, tone(WOOD, -0.3));
    line(g, 0.2, 0.2, 0.48, 0.45, '#1d1d1f', 0.06);
  },
  shrine(g, { w, h }, o) {
    box(g, -w / 2 + 0.08, -h / 2 + 0.08, w - 0.16, h - 0.16, tone(o.look.wall, -0.1), { r: 0.05 });
    // A cog, in brass.
    g.save(); g.fillStyle = BRASS;
    for (let i = 0; i < 8; i++) { g.save(); g.rotate((i * Math.PI) / 4); g.fillRect(-0.05, -0.3, 0.1, 0.1); g.restore(); }
    g.restore();
    disc(g, 0, 0, 0.23, BRASS); disc(g, 0, 0, 0.09, tone(o.look.wall, -0.4));
    flame(g, -0.33, -0.33, 0.08); flame(g, 0.33, -0.33, 0.08);
  },
  ammo(g, { w, h }) {
    box(g, -w / 2, -h / 2, w, h, OLIVE, { r: 0.03 });
    line(g, -w / 2, 0, w / 2, 0, 'rgba(0,0,0,0.35)', 0.03);
    box(g, -0.2, -0.12, 0.4, 0.1, '#d4c483', { r: 0.01, edge: false });
    for (const x of [-w / 2 + 0.04, w / 2 - 0.1]) box(g, x, -0.12, 0.06, 0.24, '#2b2b20', { r: 0.02 });
  },
  container(g, { w, h }, o) {
    box(g, -w / 2, -h / 2, w, h, tone(RUST, 0.05), { r: 0.04 });
    g.strokeStyle = 'rgba(0,0,0,0.3)'; g.lineWidth = 0.025;
    for (let x = -w / 2 + 0.15; x < w / 2; x += 0.18) { g.beginPath(); g.moveTo(x, -h / 2 + 0.06); g.lineTo(x, h / 2 - 0.06); g.stroke(); }
    box(g, -w / 2, -h / 2, w, 0.1, tone(RUST, -0.25)); box(g, -w / 2, h / 2 - 0.1, w, 0.1, tone(RUST, -0.35));
    box(g, -0.5, -0.18, 1, 0.36, o.accent || '#c9a227', { r: 0.02, edge: false });
    g.save(); g.globalAlpha = 0.35; box(g, -0.5, -0.18, 1, 0.36, '#000', { r: 0.02, edge: false }); g.restore();
  },
  drums(g) {
    for (const [x, y] of [[-0.22, -0.22], [0.22, -0.22], [-0.22, 0.22], [0.22, 0.22]]) {
      disc(g, x, y, 0.21, '#7d3a1b');
      g.strokeStyle = 'rgba(0,0,0,0.4)'; g.lineWidth = 0.02; g.beginPath(); g.arc(x, y, 0.15, 0, Math.PI * 2); g.stroke();
      g.fillStyle = '#e2b11f'; g.beginPath(); g.arc(x + 0.08, y - 0.08, 0.035, 0, Math.PI * 2); g.fill();
    }
  },
  sandbags(g, { w, h }) {
    const n = Math.max(3, Math.round(w / 0.4));
    for (let row = 0; row < 2; row++) {
      for (let i = 0; i < n; i++) {
        const bw = w / n, x = -w / 2 + i * bw + (row ? bw / 2 : 0);
        if (row && i === n - 1) continue;
        box(g, x + 0.01, -h / 2 + row * (h / 2), bw - 0.02, h / 2 - 0.01, row ? '#8a7a52' : '#9b8a5e', { r: 0.12 });
      }
    }
  },
  rack(g, { w, h }, o) {
    box(g, -w / 2, -h / 2, w, h, tone(o.look.wall, -0.2), { r: 0.03 });
    const n = 6;
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + 0.16 + (i * (w - 0.32)) / (n - 1);
      box(g, x - 0.05, -h / 2 + 0.06, 0.1, h - 0.12, '#2a2622', { r: 0.03 });
      box(g, x - 0.03, -h / 2 + 0.08, 0.06, h * 0.35, WOOD, { r: 0.02, edge: false });
    }
  },
  lockers(g, { w, h }, o) {
    const n = 4;
    for (let i = 0; i < n; i++) {
      const lw = w / n;
      box(g, -w / 2 + i * lw + 0.01, -h / 2, lw - 0.02, h, tone(o.look.wall, i % 2 ? 0.05 : -0.05), { r: 0.02 });
      for (let v = 0; v < 3; v++) line(g, -w / 2 + i * lw + 0.08, -h / 2 + 0.12 + v * 0.06, -w / 2 + (i + 1) * lw - 0.08, -h / 2 + 0.12 + v * 0.06, 'rgba(0,0,0,0.4)', 0.015);
    }
  },
  bunk(g, { w, h }, o) {
    box(g, -w / 2, -h / 2, w, h, o.look.wall, { r: 0.04 });
    box(g, -w / 2 + 0.06, -h / 2 + 0.06, w - 0.5, h - 0.12, '#5d6066', { r: 0.06 });     // the blanket
    box(g, -w / 2 + 0.08, -h / 2 + 0.12, 0.3, h - 0.24, '#bdb6a6', { r: 0.08 });         // the pillow
    box(g, w / 2 - 0.4, -h / 2 + 0.1, 0.34, h - 0.2, OLIVE, { r: 0.03 });                // the footlocker
  },
  table(g, { w, h }, o) {
    box(g, -w / 2 + 0.1, -h / 2, w - 0.2, h * 0.18, tone(o.look.wall, -0.2), { r: 0.03 });
    box(g, -w / 2 + 0.1, h / 2 - h * 0.18, w - 0.2, h * 0.18, tone(o.look.wall, -0.2), { r: 0.03 });
    box(g, -w / 2, -h * 0.28, w, h * 0.56, o.look.wall, { r: 0.04 });
    for (const [x, y] of [[-0.6, -0.1], [-0.1, 0.12], [0.45, -0.05]]) disc(g, x, y, 0.07, '#9aa0a6');
  },
  medslab(g, { w, h }, o) {
    box(g, -w / 2 + 0.05, -h / 2 + 0.1, w - 0.1, h - 0.2, '#c8cdd0', { r: 0.05 });
    box(g, -w / 2 + 0.12, -h / 2 + 0.18, w - 0.24, h - 0.36, '#e8eceb', { r: 0.04 });
    disc(g, w / 2 - 0.35, -h / 2 + 0.12, 0.14, o.look.wall);              // the surgical arm's head
    line(g, w / 2 - 0.35, -h / 2 + 0.12, w / 2 - 0.05, -h / 2 - 0.02, o.look.wall, 0.06);
    line(g, -w / 2 + 0.3, h / 2 - 0.1, -w / 2 + 0.6, h / 2 + 0.02, '#c23b3b', 0.025);
  },
  planter(g, { w, h }, o) {
    box(g, -w / 2, -h / 2, w, h, o.look.wall, { r: 0.04 });
    box(g, -w / 2 + 0.06, -h / 2 + 0.06, w - 0.12, h - 0.12, '#2c2216', { r: 0.03 });
    for (let x = -w / 2 + 0.2; x < w / 2 - 0.1; x += 0.3) for (const y of [-0.2, 0.2]) disc(g, x, y, 0.11, '#8fbf5a', { edge: false });
    glow(g, -w / 2 + 0.05, -0.02, w - 0.1, 0.04, '#ff4fd8', 0.2);
  },
  rubble(g, { w }) {
    const rocks = [[-0.3, -0.25, 0.25], [0.2, -0.3, 0.2], [0.35, 0.15, 0.24], [-0.15, 0.2, 0.28], [0.05, -0.02, 0.22], [-0.45, 0.1, 0.15]];
    for (const [x, y, r] of rocks) disc(g, (x * w) / 1.5, (y * w) / 1.5, (r * w) / 1.5, STONE);
    line(g, -0.4, -0.4, 0.3, 0.35, '#5a3a24', 0.04); line(g, 0.4, -0.35, -0.1, 0.45, '#5a3a24', 0.035);
  },
  wreck(g) {
    disc(g, -0.05, 0.05, 0.3, '#5e5a52');
    disc(g, 0.22, -0.2, 0.13, '#8d8070');
    line(g, -0.3, 0.2, -0.45, 0.42, '#3a3631', 0.08); line(g, 0.1, 0.3, 0.3, 0.45, '#3a3631', 0.07);
    line(g, -0.1, -0.1, -0.35, -0.38, '#222', 0.03);
    glowDisc(g, -0.36, -0.4, 0.03, '#9fe0ff');
  },
  skulls(g) {
    for (const [x, y] of [[-0.15, -0.1], [0.15, -0.12], [0, 0.12], [-0.25, 0.2], [0.25, 0.2], [0.02, -0.3]]) {
      disc(g, x, y, 0.12, BONE);
      g.fillStyle = '#2a2116'; g.beginPath(); g.arc(x - 0.04, y + 0.01, 0.025, 0, Math.PI * 2); g.arc(x + 0.04, y + 0.01, 0.025, 0, Math.PI * 2); g.fill();
    }
  },
  candles(g) {
    for (const [x, y, r] of [[-0.2, -0.15, 0.06], [0.1, -0.2, 0.05], [0.22, 0.1, 0.07], [-0.1, 0.18, 0.05], [0.0, 0.0, 0.08], [-0.3, 0.08, 0.04]]) {
      disc(g, x, y + 0.02, r * 1.6, 'rgba(230,220,190,0.35)', { edge: false });
      disc(g, x, y, r, '#efe6cf');
      flame(g, x, y, r * 0.9);
    }
  },
  carpet(g, { w, h }, o) {
    box(g, -w / 2, -h / 2, w, h, CLOTH, { r: 0.02, edge: false });
    g.strokeStyle = o.accent || BRASS; g.lineWidth = 0.04; g.strokeRect(-w / 2 + 0.07, -h / 2 + 0.07, w - 0.14, h - 0.14);
    g.save(); g.globalAlpha = 0.18; g.fillStyle = '#000';
    for (let y = -h / 2 + 0.3; y < h / 2; y += 0.6) g.fillRect(-w / 2 + 0.15, y, w - 0.3, 0.15);
    g.restore();
  },
  grate(g, { w, h }, o) {
    box(g, -w / 2 + 0.08, -h / 2 + 0.08, w - 0.16, h - 0.16, '#0c0d0f', { r: 0.02 });
    g.strokeStyle = o.look.wall; g.lineWidth = 0.05;
    for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(-0.38, i * 0.15); g.lineTo(0.38, i * 0.15); g.stroke(); }
    g.strokeRect(-w / 2 + 0.08, -h / 2 + 0.08, w - 0.16, h - 0.16);
  }
};
export const DRAWN_PROPS = Object.keys(DRAW);
// Props whose outline is round, for their shadow.
const ROUND = new Set(['statue', 'brazier', 'drums', 'spool', 'hololith', 'rubble', 'skulls', 'candles', 'wreck', 'auspex']);

/* One prop. o: { type (from props.js), prop: { x, y, rot, scale }, px, z,
   look, accent, painted (a canvas or image, or null), selected } */
export function drawPropArt(ctx, o) {
  const { type, prop, px } = o;
  const unit = px * prop.scale;
  ctx.save();
  ctx.translate(prop.x * px, prop.y * px);
  ctx.rotate((prop.rot * Math.PI) / 180);
  ctx.scale(unit, unit);
  ctx.__unit = unit * (o.z || 1);
  const w = type.w, h = type.h;
  // A soft shadow under everything that stands up off the deck, in the
  // prop's own outline (round or square). The shape is drawn far off to one
  // side and only its blurred shadow is brought back, so no hard edge shows.
  if (type.cover || ROUND.has(type.id)) {
    const away = 10000;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 0.16 * ctx.__unit;
    // Offsets are in screen pixels: the turn does not move the light.
    ctx.shadowOffsetX = away * (o.screenScale || 1) + 0.05 * ctx.__unit;
    ctx.shadowOffsetY = 0.09 * ctx.__unit;
    ctx.fillStyle = '#000';
    ctx.beginPath();
    const back = away * (o.screenScale || 1) / ctx.__unit;
    // Off to the left in screen terms, whichever way the prop is turned.
    const a = (-prop.rot * Math.PI) / 180;
    const ox = -back * Math.cos(a), oy = -back * Math.sin(a);
    if (ROUND.has(type.id)) ctx.arc(ox, oy, Math.min(w, h) * 0.42, 0, Math.PI * 2);
    else ctx.rect(ox - w / 2 + 0.05, oy - h / 2 + 0.05, w - 0.1, h - 0.1);
    ctx.fill();
    ctx.restore();
  }
  if (o.painted) {
    const side = Math.max(w, h);
    ctx.drawImage(o.painted, -side / 2, -side / 2, side, side);
  } else {
    (DRAW[type.id] || DRAW.ammo)(ctx, { w, h }, o);
  }
  if (o.selected) {
    ctx.setLineDash([0.08, 0.06]);
    ctx.strokeStyle = '#4dd6ff';
    ctx.lineWidth = 0.04;
    ctx.strokeRect(-w / 2 - 0.05, -h / 2 - 0.05, w + 0.1, h + 0.1);
    ctx.setLineDash([]);
  }
  delete ctx.__unit;
  ctx.restore();
}
