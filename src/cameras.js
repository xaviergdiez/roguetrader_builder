/* THE CAMERAS WATCHING. Asked, as triggers are, of every change to a deck
   being played: has the party just been placed where an active camera can
   see it? Each camera that sees them trips, once: the alarm is a noise from
   where the party stands (everything hidden within earshot is pinged, as
   awareness.js has it), and the GM is told which camera saw them.

   A tripped camera stays tripped until the GM re-arms it, so the alarm goes
   once a camera, not once a step. The alarm also sends the hostile roster's
   groups within earshot hunting, and wakes the deck's intelligence. A camera switched off, by a click in play,
   a terminal's defence grid or the GM, sees nothing. Pure: see
   cameras.check.mjs. */
import { readMap, cellKey, parseKey, cameraCells } from './battlemap.js';
import { hearNoise } from './hostiles.js';

export function camerasSpotting(prevMap, nextMap) {
  const next = readMap(nextMap);
  const prev = readMap(prevMap);
  const vp = next.viewpoint, was = prev.viewpoint;
  const moved = vp && (!was || was.x !== vp.x || was.y !== vp.y);
  if (!moved) return { map: next, fired: [] };
  const at = cellKey(vp.x, vp.y);
  const seen = [];
  for (const [k, v] of Object.entries(next.markers)) {
    if (v.type !== 'camera' || v.state !== 'active' || v.tripped) continue;
    const pos = parseKey(k);
    if (cameraCells(next, pos).some((c) => c.x === vp.x && c.y === vp.y)) seen.push(k);
  }
  if (!seen.length) return { map: next, fired: [] };
  const markers = { ...next.markers };
  for (const k of seen) markers[k] = { ...markers[k], tripped: true };
  let map = readMap({ ...next, markers, ...hearNoise({ ...next, markers }, vp, 'explosion') });
  // The deck's intelligence, if it has one, wakes to the alarm (hostiles.js).
  const ai = map.roster && map.roster.ai;
  const woke = Boolean(ai && ai.on && !ai.awake);
  if (woke) map = readMap({ ...map, roster: { ...map.roster, ai: { ...ai, awake: true } } });
  const fired = seen.map((k) => ({
    id: 'cam' + k.replace(',', 'x') + Date.now().toString(36),
    name: next.markers[k].label || 'Security camera',
    chosen: true,
    note: `The camera at ${k.replace(',', ', ')} sees the party at ${at.replace(',', ', ')}. Alarm: everything within earshot knows where they are. Switch the cameras off at a terminal, or shoot this one out.`
      + (woke ? ` ${ai.name} wakes: from now on it works the doors and the lifts against them.` : '')
  }));
  return { map, fired };
}
