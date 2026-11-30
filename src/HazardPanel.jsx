import React, { useEffect, useMemo, useRef, useState } from 'react';
import { hazardPatches, ruleFor, roundPrompts, promptText } from './hazardrules.js';

/* The GM's hazard desk, under the ground combat round. Each patch of fire,
   gas, vacuum and the rest on the deck in play, with chips for who stands in
   it. When the round wraps, everyone in a patch gets a prompt: the test rolled
   and what failing costs. Apply sends it as the ordinary damage and condition
   events, so the log and the players' screens show it like any other hit.
   Who is where is remembered in this browser, per table. */

const storeKey = (code) => `rt:hazards:${code || '-'}`;
const loadCaught = (code) => {
  try { return JSON.parse(window.localStorage.getItem(storeKey(code)) || '{}') || {}; } catch { return {}; }
};

export default function HazardPanel({ map, ground, dynasty, busy, groundEvent, code }) {
  const patches = useMemo(() => (map ? hazardPatches(map) : []), [map]);
  const [caught, setCaught] = useState(() => loadCaught(code));
  const [prompts, setPrompts] = useState([]);
  const lastRound = useRef(Number(ground && ground.round) || 0);

  useEffect(() => { setCaught(loadCaught(code)); }, [code]);
  useEffect(() => {
    try { window.localStorage.setItem(storeKey(code), JSON.stringify(caught)); } catch { /* private mode */ }
  }, [caught, code]);

  // Who could be standing in something: the crew and the hostiles.
  const people = useMemo(() => {
    const out = {};
    for (const m of (dynasty && dynasty.members) || []) {
      if (m.charId && !m.npc) out[`pc:${m.charId}`] = { name: m.name || 'Crew', card: m.card || null };
    }
    for (const n of (ground && ground.npcs) || []) out[`npc:${n.id}`] = { ...n };
    return out;
  }, [dynasty, ground]);

  const roll = () => setPrompts(roundPrompts(map, caught, people));

  // The round wrapped: everyone in a patch is prompted.
  useEffect(() => {
    const r = Number(ground && ground.round) || 0;
    if (r > lastRound.current && Object.values(caught).some((l) => l && l.length)) roll();
    lastRound.current = r;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ground && ground.round]);

  if (!patches.length) return null;

  const toggle = (patchId, ref) => setCaught((c) => {
    const list = c[patchId] || [];
    return { ...c, [patchId]: list.includes(ref) ? list.filter((x) => x !== ref) : [...list, ref] };
  });
  const done = (key) => setPrompts((ps) => ps.filter((p) => p.key !== key));

  const apply = async (pr) => {
    const [kind, id] = pr.ref.split(':');
    const text = promptText({ ...pr, passed: false });
    if (pr.damage > 0) {
      await groundEvent(kind === 'pc'
        ? { id: 'player_damage', charId: id, amount: pr.damage, text }
        : { id: 'npc_damage', npcId: id, amount: pr.damage, text });
    }
    if (pr.condition) {
      await groundEvent(kind === 'pc'
        ? { id: 'player_condition', charId: id, condition: pr.condition, text: pr.damage > 0 ? `${pr.name}: ${pr.condition.id.replace(/_/g, ' ')}.` : text }
        : { id: 'npc_condition', npcId: id, condition: pr.condition, text: pr.damage > 0 ? `${pr.name}: ${pr.condition.id.replace(/_/g, ' ')}.` : text });
    }
    if (!(pr.damage > 0) && !pr.condition) await groundEvent({ id: 'gm_note', text });
    done(pr.key);
  };
  const logPass = async (pr) => {
    await groundEvent({ id: 'gm_note', text: promptText({ ...pr, passed: true }) });
    done(pr.key);
  };

  const refs = Object.keys(people);
  return (
    <div className="rt-hazdesk">
      <div className="rt-conds-h">Hazards on the deck</div>
      <p className="rt-entry-s">Tap who is standing in each one. When the round ends, each of them gets a test to apply or skip.</p>
      <ul className="rt-list">
        {patches.map((p) => {
          const rule = ruleFor(p.type);
          return (
            <li key={p.id} className="rt-entry">
              <span className="rt-entry-t">{p.name}</span>
              <span className="rt-entry-c">{p.size} square{p.size === 1 ? '' : 's'} from {p.at.x}, {p.at.y}</span>
              <div className="rt-entry-d">
                {rule && <p className="rt-entry-s">{rule.extra}</p>}
                <div className="rt-hazchips">
                  {refs.length ? refs.map((ref) => {
                    const on = (caught[p.id] || []).includes(ref);
                    return (
                      <button key={ref} type="button" className={'rt-hazchip' + (on ? ' on' : '')}
                        aria-pressed={on} onClick={() => toggle(p.id, ref)}>
                        {people[ref].name}
                      </button>
                    );
                  }) : <span className="rt-entry-s">No crew or hostiles yet.</span>}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      <button type="button" className="rt-opt" disabled={busy} onClick={roll}>Roll hazards now</button>
      {prompts.length > 0 && (
        <ul className="rt-list rt-hazprompts">
          {prompts.map((pr) => (
            <li key={pr.key} className={'rt-entry' + (pr.passed === false ? ' bad' : pr.passed ? ' ok' : '')}>
              <span className="rt-entry-t">{pr.name} {'·'} {pr.hazard}</span>
              <span className="rt-entry-c">
                {pr.testName}{pr.mod ? ` ${pr.mod}` : ''}: {pr.roll}{pr.target != null ? ` vs ${pr.target}` : ''}
                {pr.passed === true ? ', passed' : pr.passed === false ? ', failed' : ', your call'}
              </span>
              <div className="rt-entry-d">
                <p className="rt-entry-s">
                  On a failure: {[pr.damage ? `${pr.damage} Wound${pr.damage === 1 ? '' : 's'} (after Toughness${pr.rolled.length ? `, rolled ${pr.rolled.join('+')}` : ''})`
                    : pr.rolled.length ? `no Wounds (rolled ${pr.rolled.join('+')}, Toughness soaks it)` : '',
                    pr.condition ? `${pr.condition.id.replace(/_/g, ' ')}${pr.condition.rounds ? ` for ${pr.condition.rounds} round` : ''}` : ''].filter(Boolean).join(' and ') || 'nothing on the sheet'}
                </p>
                <div className="rt-hazchips">
                  {pr.passed !== true && <button type="button" className="rt-opt" disabled={busy} onClick={() => apply(pr)}>{pr.passed === null ? 'Failed: apply' : 'Apply'}</button>}
                  {pr.passed !== false && <button type="button" className="rt-opt" disabled={busy} onClick={() => logPass(pr)}>{pr.passed === null ? 'Passed' : 'Log the pass'}</button>}
                  <button type="button" className="rt-opt ghost" disabled={busy} onClick={() => done(pr.key)}>Skip</button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
