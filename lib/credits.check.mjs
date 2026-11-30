// Self-check for credits.js. Run: node lib/credits.check.mjs
import assert from 'node:assert/strict';
import { balanceOf, spend, refundSpend, grantPurchase, revokePurchase, historyOf, balanceKey, HISTORY } from './credits.js';

// Just enough of the Upstash client.
const fake = () => {
  const kv = new Map();
  return {
    kv,
    async get(k) { return kv.has(k) ? kv.get(k) : null; },
    async set(k, v, opts = {}) { if (opts.nx && kv.has(k)) return null; kv.set(k, v); return 'OK'; },
    async incrby(k, n) { const v = Number(kv.get(k) || 0) + n; kv.set(k, v); return v; },
    async decrby(k, n) { const v = Number(kv.get(k) || 0) - n; kv.set(k, v); return v; },
    async lpush(k, v) { const l = kv.get(k) || []; l.unshift(v); kv.set(k, l); return l.length; },
    async ltrim(k, a, b) { kv.set(k, (kv.get(k) || []).slice(a, b + 1)); return 'OK'; },
    async lrange(k, a, b) { return (kv.get(k) || []).slice(a, b + 1); }
  };
};
const ns = 'test:';

const r = fake();
assert.equal(await balanceOf(r, { ns, uid: 'u1' }), 0, 'nobody starts with credits');
// Spending with none is refused and leaves nothing behind.
assert.deepEqual(await spend(r, { ns, uid: 'u1' }), { ok: false, balance: 0 });
assert.equal(r.kv.get(balanceKey(ns, 'u1')), 0, 'the dip is put back');

// A purchase grants once, however often its webhook arrives.
assert.deepEqual(await grantPurchase(r, { ns, uid: 'u1', credits: 20, provider: 'ls', orderId: '9' }), { granted: true, balance: 20 });
assert.deepEqual(await grantPurchase(r, { ns, uid: 'u1', credits: 20, provider: 'ls', orderId: '9' }), { granted: false, balance: 20 });
assert.equal((await grantPurchase(r, { ns, uid: 'u1', credits: 0, provider: 'ls', orderId: '10' })).granted, false, 'nothing for nothing');
assert.equal((await grantPurchase(r, { ns, uid: 'u1', credits: 2.5, provider: 'ls', orderId: '11' })).granted, false, 'whole credits only');

// Spending takes one at a time; a failed generation gives it back.
assert.deepEqual(await spend(r, { ns, uid: 'u1', what: 'paint-over' }), { ok: true, balance: 19 });
await refundSpend(r, { ns, uid: 'u1', what: 'paint-over' });
assert.equal(await balanceOf(r, { ns, uid: 'u1' }), 20);
assert.deepEqual(await spend(r, { ns, uid: 'u1', cost: 21 }), { ok: false, balance: 20 }, 'not more than is there');
assert.deepEqual(await spend(r, { ns, uid: 'u1', cost: 20 }), { ok: true, balance: 0 });
assert.equal((await spend(r, { ns, uid: 'u1' })).ok, false);

// Accounts do not share.
assert.equal(await balanceOf(r, { ns, uid: 'u2' }), 0);

// A refund takes the order's credits back once, never below zero.
await grantPurchase(r, { ns, uid: 'u2', credits: 10, provider: 'ls', orderId: '20' });
await spend(r, { ns, uid: 'u2', cost: 4 });
assert.deepEqual(await revokePurchase(r, { ns, provider: 'ls', orderId: '20' }), { revoked: true, balance: 0 }, 'six were left, six come off');
assert.equal((await revokePurchase(r, { ns, provider: 'ls', orderId: '20' })).revoked, false, 'once');
assert.equal((await revokePurchase(r, { ns, provider: 'ls', orderId: 'nope' })).revoked, false);

// The history, newest first, capped.
const h = await historyOf(r, { ns, uid: 'u1' });
assert.equal(h[0].kind, 'spend');
assert.equal(h[h.length - 1].kind, 'purchase');
assert.ok(h.every((e) => typeof e.at === 'string'));
for (let i = 0; i < HISTORY + 5; i++) { await grantPurchase(r, { ns, uid: 'u3', credits: 1, provider: 'ls', orderId: 'h' + i }); }
assert.equal((await historyOf(r, { ns, uid: 'u3' })).length, HISTORY);

console.log('credits.js OK');
