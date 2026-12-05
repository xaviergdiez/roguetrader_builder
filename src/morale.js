/* MORALE: when the hostiles have had enough.

   Rogue Trader has Fear and Pinning but no rule for a gang of hostiles
   losing its nerve, so this is a house rule, and every number in it is the
   table's to change. A hostile tests its nerve, once each, when:

     bloodied   it is down to half its Wounds or fewer
     losses     half or more of the hostiles on the board are down

   The test is Willpower (30 for a hostile written without one), -10 for the
   losses test, -10 more for a Coward. Fanatics and the Fearless never test.
   A pass holds. A fail breaks it: it is Fleeing (RT table 10-4), and if it
   gets off the deck, whatever it was carrying goes with it.

   The GM is prompted, not overruled: the bridge shows who is due a test, one
   tap rolls it, and the result goes on the log as an ordinary ground event
   (npc_morale), which marks that test as taken.

   Pure: see morale.check.mjs. */

import { resolveTest } from './dice.js';

export const MORALE_REASONS = [
  { id: 'bloodied', name: 'Bloodied', mod: 0, note: 'Down to half its Wounds.' },
  { id: 'losses', name: 'Losses', mod: -10, note: 'Half its side is down.' }
];
export const moraleReasonById = (id) => MORALE_REASONS.find((r) => r.id === id) || null;

export const DEFAULT_NERVE = 30;
export const COWARD_MOD = -10;

const down = (n) => (Number(n.max) || 0) > 0 && (Number(n.damage) || 0) >= (Number(n.max) || 0);
const has = (n, id) => (n.conditions || []).some((c) => c && c.id === id);
export const neverBreaks = (n) => Boolean(n && (n.fearless || n.combatRole === 'fanatic'));
// Out of the fight already: down, or running.
const out = (n) => down(n) || has(n, 'fleeing');

/* Who is due a test, and why, in board order. A hostile due for both is
   listed once, for the harder test. */
export function moraleDue(npcs) {
  const list = Array.isArray(npcs) ? npcs : [];
  if (!list.length) return [];
  const fallen = list.filter(down).length;
  const losses = fallen * 2 >= list.length && fallen > 0;
  const due = [];
  for (const n of list) {
    if (!n || out(n) || neverBreaks(n)) continue;
    const taken = Array.isArray(n.morale) ? n.morale : [];
    const max = Number(n.max) || 0;
    const bloodied = max > 0 && (Number(n.damage) || 0) * 2 >= max;
    const reason = losses && !taken.includes('losses') ? 'losses'
      : bloodied && !taken.includes('bloodied') ? 'bloodied' : null;
    if (reason) due.push({ npcId: n.id, name: n.name, reason });
  }
  return due;
}

/* One hostile's test. `roll` is the d100. */
export function moraleTest({ npc, reason, roll } = {}) {
  const r = moraleReasonById(reason);
  if (!npc || !r) return null;
  if (neverBreaks(npc)) return { reason, holds: true, skipped: true, broke: false };
  const base = Number.isFinite(npc.willpower) ? npc.willpower : DEFAULT_NERVE;
  const mod = r.mod + (npc.combatRole === 'coward' ? COWARD_MOD : 0);
  const t = resolveTest(base, mod, roll);
  return { ...t, reason, mod, holds: t.success, skipped: false, broke: !t.success };
}

// What the table is told: whether it held or broke. The numbers are the GM's.
export const moraleLine = (npc, t) => (t.skipped
  ? `${npc.name} stands firm.`
  : t.holds ? `${npc.name} holds its nerve.` : `${npc.name} breaks and runs.`);

export const moraleGmLine = (t) => (t.skipped
  ? 'It never breaks.'
  : `Rolled ${t.roll} vs ${t.target}: ${t.holds ? 'it holds.' : 'it is Fleeing. If it gets off the deck, whatever it carried goes with it.'}`);

/* The event's effect on the hostile: the test marked as taken, and Fleeing
   if it broke. Used by groundcombat.js's npc_morale. */
export function markMorale(npc, { reason, broke } = {}) {
  if (!npc || !moraleReasonById(reason)) return npc;
  const taken = [...new Set([...(Array.isArray(npc.morale) ? npc.morale : []), reason])];
  const conditions = broke && !has(npc, 'fleeing')
    ? [...(npc.conditions || []), { id: 'fleeing', rounds: null }]
    : (npc.conditions || []);
  return { ...npc, morale: taken, conditions };
}
