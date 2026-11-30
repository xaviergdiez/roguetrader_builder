/* Which "done for this phase" marks still count: those made in the phase and
   chart turn the ship is in now. Shared by the server (lib/bridge.js), which
   stores the marks, and the bridge screen, which shows them. */

export const readyStamp = (ship) => {
  const c = (ship && ship.combat) || {};
  const turn = Number(c.void && c.void.map && c.void.map.turn) || 0;
  return `${c.phase || 'extended'}:${turn}`;
};

export const readyNow = (ship) => {
  const stamp = readyStamp(ship);
  return ((ship && ship.ready) || []).filter((r) => r && r.stamp === stamp);
};
