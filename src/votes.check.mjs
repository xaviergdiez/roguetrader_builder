// Self-check for votes.js and the bridge's vote actions. Run: node src/votes.check.mjs
import assert from 'node:assert/strict';
import { readVote, openVote, castBallot, tally, leading, VOTE_CHOICES_MAX } from './votes.js';

assert.equal(readVote(null), null);
assert.equal(readVote({ choices: ['only one'] }), null, 'a vote needs two choices');
const v = openVote({ id: 't1', title: 'Sealed reliquary', scene: 'A reliquary.', choices: ['Force it', 'Read it', 'Leave it', 'Four'] }, 5);
assert.equal(v.choices.length, VOTE_CHOICES_MAX);
assert.deepEqual(v.ballots, []);
assert.equal(v.at, 5);

let r = castBallot(v, { charId: 'c1', name: 'Arch-Militant', choice: 0 });
r = castBallot(r.vote, { charId: 'c2', name: 'Seneschal', choice: 2 });
r = castBallot(r.vote, { charId: 'c3', name: 'Navigator', choice: 0 });
assert.deepEqual(tally(r.vote).map((t) => t.count), [2, 0, 1]);
assert.equal(leading(r.vote), 0);
// A change of mind replaces the ballot.
r = castBallot(r.vote, { charId: 'c1', name: 'Arch-Militant', choice: 2 });
assert.deepEqual(tally(r.vote).map((t) => t.count), [1, 0, 2]);
assert.deepEqual(tally(r.vote)[2].names, ['Seneschal', 'Arch-Militant']);
// A tie leads nowhere.
{
  let t = castBallot(v, { charId: 'a', name: 'A', choice: 0 });
  t = castBallot(t.vote, { charId: 'b', name: 'B', choice: 1 });
  assert.equal(leading(t.vote), null);
  assert.equal(leading(v), null, 'no ballots, no lead');
}
assert.equal(castBallot(v, { charId: 'c1', choice: 7 }).error, 'bad_choice');
assert.equal(castBallot(v, { charId: '', choice: 0 }).error, 'not_aboard');
assert.equal(castBallot(null, { charId: 'c1', choice: 0 }).error, 'no_vote');
assert.equal(readVote({ ...v, ballots: [{ charId: 'x', choice: 0 }, { charId: 'x', choice: 1 }, { charId: 'y', choice: 9 }] }).ballots.length, 1,
  'one ballot a character, and only for a real choice');

/* ---- through the bridge ---- */
process.env.UPSTASH_REDIS_REST_URL ||= 'https://x.upstash.io';
process.env.UPSTASH_REDIS_REST_TOKEN ||= 't';
const { startVote, voteFor, endVote, newDynasty, joinDynasty, newShip, redactShip } = await import('../lib/bridge.js');
let dyn = newDynasty({ code: 'ABCDEF', name: 'D', ownerUid: 'gm', ownerEmail: 'gm@x' });
dyn = joinDynasty(dyn, { uid: 'p1', charId: 'c1', name: 'Vex', role: 'seneschal' }).dynasty || dyn;
let ship = newShip('ABCDEF');
assert.equal(startVote(ship, dyn, { uid: 'p1', id: 't', choices: ['a', 'b'] }).error, 'gm_only');
const o = startVote(ship, dyn, { uid: 'gm', id: 't', title: 'T', scene: 'S', choices: ['a', 'b'] });
assert.ok(o.ship.vote && o.ship.vote.choices.length === 2);
assert.equal(voteFor(o.ship, dyn, { uid: 'stranger', choice: 0 }).error, 'not_aboard');
const c = voteFor(o.ship, dyn, { uid: 'p1', choice: 1 });
assert.equal(c.error, undefined, JSON.stringify(c.error));
assert.deepEqual(c.ship.vote.ballots, [{ charId: 'c1', name: 'Vex', choice: 1 }]);
assert.ok(redactShip(c.ship, { isGm: false, charIds: ['c1'] }).vote, 'players see the vote');
assert.equal(endVote(c.ship, dyn, { uid: 'p1' }).error, 'gm_only');
assert.equal(endVote(c.ship, dyn, { uid: 'gm' }).ship.vote, null);

console.log('votes.check: ok');
