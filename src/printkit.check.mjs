// Self-check for printkit.js. Run: node src/printkit.check.mjs
import assert from 'node:assert/strict';
import {
  standardTemplates, crewTemplates, rangeCard, tokenList, templateBox, layTemplates, layTokens, scatterSpec, keyScale
} from './printkit.js';
import { weaponOverlay } from './battlemap.js';
import { GEAR } from './gear.js';

const near = (a, b, e = 0.01) => Math.abs(a - b) <= e;

/* ---- the standard set ---- */
{
  const s = standardTemplates({ coneDeg: 30 });
  assert.deepEqual(s.filter((t) => t.kind === 'circle').map((t) => t.radiusM), [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(s.filter((t) => t.kind === 'cone').map((t) => t.rangeM), [10, 20]);
  assert.ok(new Set(s.map((t) => t.id)).size === s.length);
}

/* ---- the crew's shapes ---- */
{
  const ov = (key, who) => ({ ...weaponOverlay(GEAR[key].stats, { kind: GEAR[key].kind, name: key }), name: key, who });
  const items = [ov('flamer', 'Kell'), ov('stikkbomb', 'Kell'), ov('lasgun', 'Vex'), ov('flamer', 'Kell'),
    { power: 'psy', name: 'Fire Storm', overlayKind: 'burst', burstM: 6, who: 'Ione' },
    { power: 'psy', name: 'Lightning', overlayKind: 'line', lineM: 12, who: 'Ione' }];
  const t = crewTemplates(items, { coneDeg: 40 });
  const names = t.map((x) => `${x.kind}:${x.name}`);
  assert.ok(names.includes('cone:flamer (Kell)'));
  assert.equal(t.find((x) => x.kind === 'cone').deg, 40, 'the overlay’s cone angle');
  assert.ok(t.some((x) => x.kind === 'circle' && /stikk/.test(x.name)), 'a grenade has a Blast');
  assert.ok(!names.some((n) => /lasgun/.test(n)), 'a lasgun has no shape');
  assert.equal(t.filter((x) => /flamer/.test(x.name)).length, 1, 'once, however often it is carried');
  assert.ok(t.some((x) => x.kind === 'circle' && x.radiusM === 6), 'a psychic burst');
  assert.ok(t.some((x) => x.kind === 'line' && x.lengthM === 12), 'a psychic line');

  // The range card: bands in metres and squares, nearest first.
  const card = rangeCard(items, { metresPerSquare: 2 });
  const las = card.find((r) => /lasgun/.test(r.name));
  assert.equal(las.bands[0].band, 'point_blank');
  const std = las.bands.find((b) => b.band === 'standard');
  assert.equal(Number(std.metres), Number(GEAR.lasgun.stats.match(/(\d+)m/)[1]));
  assert.equal(Number(std.squares), Number(std.metres) / 2, 'two metres a square');
  assert.ok(card.some((r) => r.kind === 'Psychic power'));
}

/* ---- sizes ---- */
{
  const c = templateBox({ kind: 'circle', radiusM: 3 }, 1);
  assert.equal(c.w, 6); assert.equal(c.ox, 3);
  assert.equal(templateBox({ kind: 'circle', radiusM: 3 }, 2).w, 3, 'two metres a square halves it');
  const cone = templateBox({ kind: 'cone', rangeM: 10, deg: 30 }, 1);
  assert.ok(near(cone.w, 10)); assert.ok(near(cone.h, 2 * 10 * Math.sin(Math.PI / 12)));
  assert.ok(near(cone.ox, 0)); assert.ok(near(cone.oy, cone.h / 2));
  const wide = templateBox({ kind: 'cone', rangeM: 4, deg: 180 }, 1);
  assert.ok(near(wide.h, 8) && near(wide.w, 4), 'a half circle');
  assert.deepEqual(templateBox({ kind: 'line', lengthM: 12 }, 1), { w: 12, h: 1, ox: 0, oy: 0.5 });
}

/* ---- laying out ---- */
{
  const sheet = { across: 7, down: 10, mps: 1 };
  const pages = layTemplates(standardTemplates(), sheet);
  const placed = pages.flatMap((p) => p.items);
  // Every template is somewhere.
  for (const t of standardTemplates()) assert.ok(placed.some((x) => x.t.id === t.id), t.id);
  // Small ones share sheets and stay inside them.
  for (const p of pages.filter((pp) => !pp.big)) {
    for (const it of p.items) {
      assert.ok(it.x + it.box.w <= sheet.across + 1e-9 && it.y + it.box.h + 0.6 <= sheet.down + 1e-9);
    }
    // No two overlap.
    for (let i = 0; i < p.items.length; i++) for (let j = i + 1; j < p.items.length; j++) {
      const a = p.items[i], b = p.items[j];
      const apart = a.x + a.box.w <= b.x || b.x + b.box.w <= a.x || a.y + a.box.h + 0.6 <= b.y || b.y + b.box.h + 0.6 <= a.y;
      assert.ok(apart, `${a.t.id} and ${b.t.id}`);
    }
  }
  // Blast (6) is 12 squares across: split into pieces, numbered.
  const b6 = placed.filter((x) => x.t.id === 'blast-6');
  assert.equal(b6.length, 4, 'two by two');
  assert.deepEqual(b6.map((x) => x.piece.i), [1, 2, 3, 4]);
  assert.ok(b6.every((x) => x.piece.n === 4));
  // The flamer's 20 m cone needs 3 sheets along.
  const fl = placed.filter((x) => x.t.id === 'cone-flamer');
  assert.equal(fl[0].piece.cols, 3);
  // Big ones come after the shared sheets.
  const firstBig = pages.findIndex((p) => p.big);
  assert.ok(pages.slice(firstBig).every((p) => p.big));
}

/* ---- tokens, scatter, key ---- */
{
  const toks = tokenList([{ id: 'stunned', name: 'Stunned' }, { id: 'prone', name: 'Prone' }], 3);
  assert.equal(toks.length, 6);
  const pages = layTokens(Array.from({ length: 45 }, (_, i) => ({ id: i, label: 'x' })), { across: 7, down: 10 });
  assert.equal(pages[0].length, 5 * 8, 'five across, eight down at 1.25 squares a step');
  assert.equal(pages[1].length, 5, 'the rest on a second sheet');
  assert.ok(pages[0].every((t) => t.x + 1 <= 7 && t.y + 1 <= 10));
  const s = scatterSpec(2);
  assert.equal(s.dirs.length, 10); assert.equal(s.dirs[0].deg, 0); assert.equal(s.dirs[9].deg, 324);
  assert.equal(s.rings[3].squares, 2, '4 m is 2 squares at 2 m a square');
  assert.equal(keyScale({ cols: 30, rows: 20, areaW: 500, areaH: 700, squarePt: 72 }), 500 / 30);
  assert.equal(keyScale({ cols: 3, rows: 2, areaW: 500, areaH: 700, squarePt: 72 }), 72, 'never bigger than true scale');
}

/* ---- no shape twice ---- */
{
  const { mergeTemplates } = await import('./printkit.js');
  const std = standardTemplates({ coneDeg: 30 });
  const crew = [
    { id: 'w-cone-flamer', kind: 'cone', name: 'flamer (Kell)', sub: '20 m', rangeM: 20, deg: 30 },
    { id: 'w-blast-stikkbomb', kind: 'circle', name: 'stikkbomb (Kell)', sub: 'Blast (3)', radiusM: 3 },
    { id: 'w-cone-heavy', kind: 'cone', name: 'heavy flamer (Vex)', sub: '30 m', rangeM: 30, deg: 30 }
  ];
  const all = mergeTemplates(std, crew);
  assert.equal(all.length, std.length + 1, 'only the heavy flamer is new');
  assert.match(all.find((t) => t.id === 'cone-flamer').sub, /also flamer \(Kell\)/);
  assert.match(all.find((t) => t.id === 'blast-3').sub, /also stikkbomb/);
  assert.equal(std.find((t) => t.id === 'blast-3').sub, '3 m radius', 'the standard list itself is left alone');
}

console.log('printkit ok');
