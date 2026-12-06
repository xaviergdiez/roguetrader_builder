/* THE CREW VOTES. An event card put to the table: the GM opens a vote with
   the scene and its choices, each seated player picks one on their phone,
   and the GM sees the tally before pressing the choice that stands. The GM
   still decides: a vote is advice, not a lock.

   One vote at a time, kept on the ship document as `vote`:
     { id, title, scene, choices: [label], ballots: [{ charId, name, choice }], at }

   Shared by the server (lib/bridge.js) and the client. Pure: see
   votes.check.mjs. */

export const VOTE_CHOICES_MAX = 3;

export function readVote(v) {
  if (!v || typeof v !== 'object') return null;
  const choices = (Array.isArray(v.choices) ? v.choices : [])
    .map((c) => String(c == null ? '' : c).trim().slice(0, 60)).filter(Boolean).slice(0, VOTE_CHOICES_MAX);
  if (choices.length < 2) return null;
  const seen = new Set();
  const ballots = (Array.isArray(v.ballots) ? v.ballots : [])
    .filter((b) => b && typeof b.charId === 'string' && b.charId && Number.isInteger(b.choice) && b.choice >= 0 && b.choice < choices.length)
    .filter((b) => (seen.has(b.charId) ? false : (seen.add(b.charId), true)))
    .slice(0, 40)
    .map((b) => ({ charId: b.charId.slice(0, 64), name: String(b.name || '').slice(0, 60), choice: b.choice }));
  return {
    id: String(v.id || '').slice(0, 64),
    title: String(v.title || 'The crew decides').slice(0, 80),
    scene: String(v.scene || '').slice(0, 500),
    choices,
    ballots,
    at: Number.isFinite(v.at) ? v.at : 0
  };
}

// A fresh vote, nobody's ballot in yet.
export const openVote = ({ id, title, scene, choices }, now = Date.now()) =>
  readVote({ id, title, scene, choices, ballots: [], at: now });

// A player's pick, or a change of mind. One ballot a character.
export function castBallot(vote, { charId, name, choice }) {
  const v = readVote(vote);
  if (!v) return { error: 'no_vote' };
  if (!Number.isInteger(choice) || choice < 0 || choice >= v.choices.length) return { error: 'bad_choice' };
  if (!charId) return { error: 'not_aboard' };
  return { vote: readVote({ ...v, ballots: [...v.ballots.filter((b) => b.charId !== charId), { charId, name, choice }] }) };
}

// How many picked each choice, and who.
export function tally(vote) {
  const v = readVote(vote);
  if (!v) return [];
  return v.choices.map((label, i) => {
    const who = v.ballots.filter((b) => b.choice === i);
    return { label, count: who.length, names: who.map((b) => b.name).filter(Boolean) };
  });
}

// The choice most picked, or null on a tie or no ballots.
export function leading(vote) {
  const t = tally(vote);
  const top = Math.max(0, ...t.map((x) => x.count));
  if (!top) return null;
  const at = t.map((x, i) => (x.count === top ? i : -1)).filter((i) => i >= 0);
  return at.length === 1 ? at[0] : null;
}
