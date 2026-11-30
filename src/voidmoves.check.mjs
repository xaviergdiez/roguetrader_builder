// Self-check for the void chart's manoeuvre previews, scenery rules and
// squadrons. Run: node src/voidmoves.check.mjs
import assert from 'node:assert/strict';
import {
  readVoidMap, manoeuvreFan, hullOf, driftAt, terrainOn, detectionOn, isSquadron, squadronStrikes,
  WELL_TURN, MAX_SQUADRON
} from './voidmap.js';
import { endVoidTurn, friendly, meetAlong, courseFrom } from './voidturn.js';
import { dogfight, interceptTorpedoes, turnLimit } from './voidcombat.js';

const near = (a, b, eps = 0.02) => Math.abs(a - b) <= eps;

/* ---- the manoeuvre fan ---- */
{
  const map = readVoidMap({ cols: 60, rows: 60 });
  const ship = { x: 30, y: 30, heading: 0 };
  // Basic: straight up 8 VU, then any heading within 90.
  const f = manoeuvreFan(map, ship, { speed: 8, limit: turnLimit('frigate') });
  assert.equal(f.speed, 8); assert.equal(f.limit, 90);
  assert.ok(f.ends.every((e) => near(e.x, 30) && near(e.y, 22)), 'a basic move ends straight ahead');
  const hs = f.ends.map((e) => e.heading).sort((a, b) => a - b);
  assert.ok(hs.includes(0) && hs.includes(90) && hs.includes(270), 'turns either way to the limit');
  // A cruiser turns only 45.
  assert.equal(manoeuvreFan(map, ship, { speed: 8, limit: turnLimit('Light Cruiser') }).limit, 45);
  // Adjust Speed changes the distance; never below nothing.
  assert.equal(manoeuvreFan(map, ship, { speed: 8, speedDelta: -3 }).speed, 5);
  assert.equal(manoeuvreFan(map, ship, { speed: 2, speedDelta: -5 }).speed, 0);
  // Heading 90 points right (east).
  const e = manoeuvreFan(map, { x: 10, y: 10, heading: 90 }, { speed: 4 });
  assert.ok(near(e.ends[0].x, 14) && near(e.ends[0].y, 10));
  // Adjust Bearing: ends spread sideways, none further than the speed.
  const ab = manoeuvreFan(map, ship, { speed: 8, limit: 90, manoeuvre: 'adjust_bearing' });
  assert.ok(ab.ends.some((p) => p.x > 32) && ab.ends.some((p) => p.x < 28), 'turning early swings the end sideways');
  assert.ok(ab.ends.every((p) => Math.hypot(p.x - 30, p.y - 30) <= 8.01));
  // Come to New Heading: a second turn after the first.
  const cn = manoeuvreFan(map, ship, { speed: 8, limit: 45, manoeuvre: 'come_to_new_heading' });
  assert.ok(cn.ends.some((p) => p.heading === 90), 'two 45s make 90');
  // The hull is a closed outline around the ends.
  const hull = hullOf([...ab.ends, { x: 30, y: 30 }]);
  assert.ok(hull.length >= 3);
  // A gravity well widens the turn.
  const wm = readVoidMap({ cols: 60, rows: 60, bodies: [{ id: 'p', kind: 'planet', x: 30, y: 40, r: 3, well: 12 }] });
  const wf = manoeuvreFan(wm, ship, { speed: 8, limit: 45 });
  assert.equal(wf.inWell, true); assert.equal(wf.limit, 45 + WELL_TURN);
}

/* ---- scenery with rules ---- */
{
  const map = readVoidMap({
    cols: 60, rows: 60,
    fields: [{ id: 'd', kind: 'dust_cloud', shape: 'circle', x: 10, y: 10, r: 4 }, { id: 'g', kind: 'nebula', shape: 'circle', x: 12, y: 10, r: 4 }],
    bodies: [{ id: 'p', kind: 'planet', x: 40, y: 40, r: 3, well: 10 }, { id: 'gg', kind: 'gas_giant', x: 10, y: 50, r: 4, well: 9 }]
  });
  assert.equal(map.fields[0].detection, -10);
  assert.equal(map.fields[1].detection, -20);
  // Inside both clouds: both count.
  assert.equal(detectionOn(map, { x: 11, y: 10 }), -30);
  const t = terrainOn(map, { x: 11, y: 10 });
  assert.equal(t.length, 2); assert.ok(/Detection/.test(t[0].text));
  assert.equal(terrainOn(map, { x: 30, y: 10 }).length, 0, 'open space says nothing');
  // A planet pulls 1 VU toward it, a gas giant 2.
  assert.equal(map.bodies[0].pull, 1); assert.equal(map.bodies[1].pull, 2);
  const d = driftAt(map, { x: 46, y: 40 });
  assert.ok(near(d[0], -1, 0.11) && near(d[1], 0, 0.11), 'pulled 1 VU toward the world');
  assert.deepEqual(driftAt(map, { x: 55, y: 40 }), [0, 0], 'outside the well, nothing');
  // Never pulled into the world.
  const close = driftAt(map, { x: 43.6, y: 40 });
  assert.ok(43.6 + close[0] >= 43.5 - 0.11);
  assert.ok(terrainOn(map, { x: 46, y: 40 }).some((x) => /gravity well/.test(x.text)));
  // A ship in a well sinks over a turn's end.
  const m2 = endVoidTurn({ ...map, ships: [{ id: 's', name: 'Ship', x: 46, y: 40, heading: 0, side: 'player' }] }).map;
  assert.ok(m2.ships[0].x < 46);
}

/* ---- squadrons ---- */
{
  const map = readVoidMap({
    cols: 60, rows: 60,
    bodies: [
      { id: 'b', kind: 'attack_craft', name: 'Bombers', craft: 'bombers', count: 5, side: 'enemy', x: 10, y: 10, r: 0.8, course: courseFrom(90, 10), strike: { n: 1, d: 10, bonus: 4 } },
      { id: 'f', kind: 'attack_craft', name: 'Fury wing', craft: 'fighters', count: 4, side: 'player', x: 30, y: 10, r: 0.8, course: courseFrom(270, 10), strike: { n: 1, d: 10 } },
      { id: 't', kind: 'torpedoes', name: 'Salvo', count: 99, side: 'enemy', x: 50, y: 50, r: 0.7 },
      { id: 'x', kind: 'attack_craft', craft: 'nonsense', x: 1, y: 1 }
    ],
    ships: [
      { id: 'mine', name: 'Mine', x: 15, y: 10, heading: 0, side: 'player' },
      { id: 'theirs', name: 'Theirs', x: 18, y: 10, heading: 0, side: 'enemy' }
    ]
  });
  const [b, f, t, x] = map.bodies;
  assert.ok(isSquadron(b) && isSquadron(t));
  assert.equal(t.count, MAX_SQUADRON, 'capped'); assert.equal(t.craft, 'torpedoes');
  assert.equal(x.craft, 'fighters'); assert.equal(x.count, 4); assert.equal(x.side, 'player');
  assert.equal(squadronStrikes(b), true); assert.equal(squadronStrikes(f), false, 'fighters strike no ships');
  assert.equal(isSquadron({ kind: 'planet' }), false);
  const r = endVoidTurn(map);
  const onMine = r.struck.filter((s) => s.shipId === 'mine');
  assert.equal(onMine.length, 1, 'bombers strike the enemy ship they pass');
  assert.equal(onMine[0].times, 5, 'once per craft');
  assert.ok(!r.struck.some((s) => s.shipId === 'theirs'), 'and spare their own');
  assert.ok(!r.struck.some((s) => s.by === 'Fury wing'), 'fighters strike no ships');
  assert.deepEqual(r.meetings.map((m) => [m.a, m.b]), [['b', 'f']], 'the fighters meet the bombers head on');
  // Teams.
  assert.ok(friendly('player', 'ally')); assert.ok(!friendly('player', 'enemy')); assert.ok(friendly('enemy', 'enemy'));
  // Passing far apart is no meeting.
  assert.equal(meetAlong({ x: 0, y: 0, r: 0.5 }, { x: 10, y: 0 }, { x: 0, y: 5, r: 0.5 }, { x: 10, y: 5 }), false);
  // A squadron with none left strikes nothing.
  const gone = endVoidTurn({ ...map, bodies: [{ ...map.bodies[0], count: 0 }] });
  assert.equal(gone.struck.length, 0);
}

/* ---- dogfights and turrets ---- */
{
  // Fighters +1: 5 vs 5 is a fighter win; 3+1 vs 6+1 a fighter loss.
  const r = dogfight({ fighters: 3, foes: 4, foeCraft: 'bombers', rolls: [{ fighter: 5, foe: 5 }, { fighter: 3, foe: 6 }, { fighter: 4, foe: 5 }, { fighter: 9, foe: 1 }] });
  assert.equal(r.log.length, 3, 'only as many pairs as fighters');
  assert.equal(r.foesLost, 1); assert.equal(r.fightersLost, 1);
  // Fighter against fighter: both have the edge, so it is even; ties live.
  const ff = dogfight({ fighters: 1, foes: 1, foeCraft: 'fighters', rolls: [{ fighter: 4, foe: 4 }] });
  assert.equal(ff.foesLost + ff.fightersLost, 0);
  // Torpedoes never kill fighters.
  const tt = dogfight({ fighters: 2, foes: 2, foeCraft: 'torpedoes', rolls: [{ fighter: 1, foe: 10 }, { fighter: 9, foe: 1 }] });
  assert.equal(tt.fightersLost, 0); assert.equal(tt.foesLost, 1);
  // Turrets on a squadron: the same opposed roll as on torpedoes.
  assert.equal(interceptTorpedoes({ turretRating: 2, torpedoRating: 0, rolls: [{ turret: 5, torpedo: 6 }, { turret: 1, torpedo: 9 }] }).stopped, 1);
}

console.log('voidmoves ok');
