/* HAZARD RULES: what standing in a hazard does, round by round.

   The battle map has no tokens (the fight is played with miniatures), so the
   app cannot see who stands in the fire. The GM says who is in each hazard
   patch; at the end of each round every one of them gets a prompt here: the
   test, already rolled, and what a failure costs. The GM applies it or skips
   it with one click. Nothing is applied without that click.

   The rules lean on Rogue Trader where it has one (fire, On Fire, Stunned,
   Fatigue) and are HOUSE where it leaves the toll to the GM (gas, vacuum,
   radiation, the warp). Every number is here, in one table, to change.

   Pure; dice are injected. See hazardrules.check.mjs. */

import { readMap, parseKey, cellKey, hazardById } from './battlemap.js';

const R = (test, mod, fail, extra) => ({ test, mod, fail, extra: extra || '' });

// test: the characteristic tested. fail: what a failed test costs.
//   damage { n, d }: Wounds, less Toughness Bonus, and armour unless `pierce`.
//   condition: a ground condition id, or { id, rounds }.
export const HAZARD_RULES = {
  fire: R('ag', 0, { condition: 'on_fire' },
    'Standing in flames: an Agility Test or catch fire (On Fire burns 1d10 a round, ignoring armour, until put out).'),
  toxic: R('t', -10, { damage: { n: 1, d: 5 }, pierce: true, condition: 'fatigued' },
    'House: Difficult (-10) Toughness Test or 1d5 Wounds, ignoring armour, and a level of Fatigue.'),
  void: R('t', 0, { damage: { n: 1, d: 10 }, pierce: true, condition: 'fatigued' },
    'House: no air. A Toughness Test or 1d10 Wounds, ignoring armour, and Fatigue. Anything unsealed is dragged 1d5 m toward the breach.'),
  radiation: R('t', -20, { damage: { n: 1, d: 10 }, pierce: true },
    'House: Hard (-20) Toughness Test or 1d10 Wounds, ignoring armour.'),
  electrical: R('ag', 0, { damage: { n: 1, d: 10 }, pierce: false, condition: { id: 'stunned', rounds: 1 } },
    'A live conduit: an Agility Test or 1d10 Energy damage and Stunned for a round.'),
  warp: R('wp', -10, { condition: 'shaken' },
    'House: Difficult (-10) Willpower Test or Shaken; the GM may roll Psychic Phenomena (right-click the rift).'),
  zerog: R('ag', 0, { condition: { id: 'startled', rounds: 1 } },
    'House: drifting. An Agility Test or only a single Half Action next turn.'),
  promethium: R('ag', 0, { condition: { id: 'prone', rounds: 1 } },
    'House: slick underfoot. Running or charging across it: an Agility Test or fall Prone.'),
  flooded: R('ag', 10, { condition: { id: 'startled', rounds: 1 } },
    'House: knee-deep water, half movement. Running through it: an Ordinary (+10) Agility Test or lose footing.')
};
export const ruleFor = (type) => HAZARD_RULES[type] || null;
export const TEST_NAMES = { ag: 'Agility', t: 'Toughness', wp: 'Willpower', s: 'Strength', per: 'Perception' };

/* Each patch of one hazard, flooded square to square: its id is its type and
   its first square, so it keeps its id while the GM paints the rest of it. */
export function hazardPatches(map) {
  const m = readMap(map);
  const seen = new Set();
  const out = [];
  const keys = Object.keys(m.hazards || {}).sort((a, b) => {
    const pa = parseKey(a), pb = parseKey(b);
    return pa.y - pb.y || pa.x - pb.x;
  });
  for (const k of keys) {
    if (seen.has(k)) continue;
    const type = m.hazards[k];
    const cells = [];
    const stack = [k];
    seen.add(k);
    while (stack.length) {
      const c = stack.pop();
      cells.push(c);
      const p = parseKey(c);
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const n = cellKey(p.x + dx, p.y + dy);
        if (!seen.has(n) && m.hazards[n] === type) { seen.add(n); stack.push(n); }
      }
    }
    const first = parseKey(k);
    const def = hazardById(type);
    out.push({ id: `${type}:${k}`, type, name: def ? def.name : type, cells, at: first, size: cells.length });
  }
  return out;
}

/* A characteristic for a combatant, if there is one to read:
   a player's published card, or a hostile's bonuses (bonus x 10 + 5, the
   middle of the band). null means the GM rolls against what they know. */
export function statOf(who, test) {
  if (!who) return null;
  const ch = who.characteristics || (who.card && who.card.characteristics) || null;
  if (ch && Number.isFinite(Number(ch[test])) && Number(ch[test]) > 0) return Number(ch[test]);
  if (test === 't' && Number.isFinite(who.toughnessBonus)) return who.toughnessBonus * 10 + 5;
  if (test === 'ag' && Number.isFinite(who.agilityBonus)) return who.agilityBonus * 10 + 5;
  if (test === 'wp' && Number.isFinite(who.willpower)) return who.willpower;
  return null;
}
const toughnessBonusOf = (who) => {
  if (Number.isFinite(who && who.toughnessBonus)) return who.toughnessBonus;
  const t = statOf(who, 't');
  return t ? Math.floor(t / 10) : 0;
};

/* One prompt: the test rolled, and what a failure would cost.
   rolls: { d100, damage: [d...] }. A failed test with no characteristic on
   file still produces the prompt; `passed` is then null and the GM decides. */
export function hazardPrompt(who, type, rolls = {}) {
  const rule = ruleFor(type);
  if (!rule) return null;
  const stat = statOf(who, rule.test);
  const target = stat == null ? null : stat + rule.mod;
  const roll = Number(rolls.d100) || 0;
  let passed = null;
  if (target != null && roll) passed = roll <= 5 ? true : roll >= 96 ? false : roll <= target;
  const f = rule.fail || {};
  let damage = 0;
  let rolled = [];
  if (f.damage) {
    rolled = (rolls.damage || []).slice(0, f.damage.n);
    const raw = rolled.reduce((a, b) => a + (Number(b) || 0), 0);
    const armour = f.pierce ? 0 : Math.max(0, Number(who && who.armour) || 0);
    damage = Math.max(0, raw - toughnessBonusOf(who) - armour);
  }
  const condition = f.condition ? (typeof f.condition === 'string' ? { id: f.condition, rounds: null } : f.condition) : null;
  const def = hazardById(type);
  return {
    type, hazard: def ? def.name : type,
    test: rule.test, testName: TEST_NAMES[rule.test] || rule.test, mod: rule.mod,
    target, roll, passed,
    damage, rolled, condition,
    rule: rule.extra
  };
}

// Dice for a prompt, from an rng in [0,1).
export function hazardDice(type, rng = Math.random) {
  const rule = ruleFor(type);
  const f = (rule && rule.fail) || {};
  return {
    d100: 1 + Math.floor(rng() * 100),
    damage: f.damage ? Array.from({ length: f.damage.n }, () => 1 + Math.floor(rng() * f.damage.d)) : []
  };
}

/* Everyone the GM has put in a hazard, as prompts for this round.
   caught: { patchId: ['pc:<charId>' | 'npc:<id>'] }. combatants: those refs
   to { name, ...stats }. A patch painted out since is dropped. */
export function roundPrompts(map, caught, combatants, rng = Math.random) {
  const patches = hazardPatches(map);
  const out = [];
  for (const p of patches) {
    for (const ref of (caught && caught[p.id]) || []) {
      const who = combatants[ref];
      if (!who) continue;
      const pr = hazardPrompt(who, p.type, hazardDice(p.type, rng));
      if (pr) out.push({ key: `${p.id}|${ref}`, ref, name: who.name || 'Someone', patchId: p.id, ...pr });
    }
  }
  return out;
}

// The prompt as one line for the log.
export function promptText(pr) {
  const test = `${pr.testName}${pr.mod ? ` ${pr.mod > 0 ? '+' : ''}${pr.mod}` : ''}`;
  const rolled = pr.target == null ? `rolled ${pr.roll}` : `rolled ${pr.roll} against ${pr.target}`;
  if (pr.passed) return `${pr.name} in the ${pr.hazard}: ${test} passed (${rolled}).`;
  const bits = [];
  if (pr.damage) bits.push(`${pr.damage} Wound${pr.damage === 1 ? '' : 's'}`);
  if (pr.condition) bits.push(pr.condition.id.replace(/_/g, ' '));
  return `${pr.name} in the ${pr.hazard}: ${test} failed (${rolled})${bits.length ? `: ${bits.join(' and ')}` : ''}.`;
}
