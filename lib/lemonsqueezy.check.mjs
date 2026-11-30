// Self-check for lemonsqueezy.js. Run: node lib/lemonsqueezy.check.mjs
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { packs, packFor, configured, sellingEnabled, checkoutBody, checkoutUrl, verify, readEvent, apiHeaders } from './lemonsqueezy.js';

const env = {
  LS_API_KEY: 'key', LS_STORE_ID: '42', LS_WEBHOOK_SECRET: 'shh',
  LS_PACKS: JSON.stringify([
    { variant: '111', credits: 20, label: '20 paint-overs', price: '€5' },
    { variant: 222, credits: 100 },
    { variant: 'x', credits: 5 }, { variant: '333', credits: 0 }, { variant: '444', credits: 1.5 }
  ])
};

/* ---- the packs ---- */
assert.deepEqual(packs(env), [
  { variant: '111', credits: 20, label: '20 paint-overs', price: '€5' },
  { variant: '222', credits: 100, label: '100 credits', price: '' }
], 'only well-formed packs are on sale');
assert.deepEqual(packs({ LS_PACKS: 'not json' }), []);
assert.deepEqual(packs({}), []);
assert.equal(packFor(222, env).credits, 100);
assert.equal(packFor('999', env), null);
assert.equal(configured(env), true);
assert.equal(configured({ ...env, LS_WEBHOOK_SECRET: ' ' }), false, 'no secret, no selling');
assert.equal(configured({ ...env, LS_STORE_ID: 'abc' }), false);
assert.equal(configured({ ...env, LS_PACKS: '[]' }), false);
assert.equal(sellingEnabled(env), false, 'configured is not switched on');
assert.equal(sellingEnabled({ ...env, CREDITS_ENABLED: '1' }), true);
assert.equal(sellingEnabled({ ...env, CREDITS_ENABLED: 'yes' }), false, 'only 1 switches it on');

/* ---- the checkout ---- */
const body = checkoutBody({ storeId: '42', variant: '111', uid: 'g:abc', redirectUrl: 'https://example.com/paid' });
assert.equal(body.data.type, 'checkouts');
assert.deepEqual(body.data.attributes.checkout_data.custom, { uid: 'g:abc' }, 'the account rides along');
assert.deepEqual(body.data.relationships.variant.data, { type: 'variants', id: '111' });
assert.deepEqual(body.data.relationships.store.data, { type: 'stores', id: '42' });
assert.equal(body.data.attributes.product_options.redirect_url, 'https://example.com/paid');
assert.equal(apiHeaders('k').Authorization, 'Bearer k');
assert.equal(checkoutUrl({ data: { attributes: { url: 'https://x.lemonsqueezy.com/checkout/custom/1' } } }), 'https://x.lemonsqueezy.com/checkout/custom/1');
assert.equal(checkoutUrl({}), null);

/* ---- the signature ---- */
const raw = Buffer.from('{"meta":{"event_name":"order_created"}}');
const sig = createHmac('sha256', 'shh').update(raw).digest('hex');
assert.equal(verify(raw, sig, 'shh'), true);
assert.equal(verify(raw, sig.toUpperCase(), 'shh'), true, 'hex case does not matter');
assert.equal(verify(raw, sig, 'other'), false, 'wrong secret');
assert.equal(verify(Buffer.from(raw.toString() + ' '), sig, 'shh'), false, 'the body was touched');
assert.equal(verify(raw, 'abc', 'shh'), false);
assert.equal(verify(raw, undefined, 'shh'), false);
assert.equal(verify(raw, sig, ''), false, 'no secret, nothing verifies');

/* ---- what an event means ---- */
const order = (over = {}, meta = {}) => ({
  meta: { event_name: 'order_created', custom_data: { uid: 'g:abc' }, ...meta },
  data: { type: 'orders', id: '7', attributes: { status: 'paid', test_mode: false, first_order_item: { variant_id: 111, quantity: 1 }, ...over } }
});
assert.deepEqual(readEvent(order(), env), { action: 'grant', uid: 'g:abc', orderId: '7', credits: 20, test: false });
assert.equal(readEvent(order({ first_order_item: { variant_id: 111, quantity: 3 } }), env).credits, 60, 'three packs');
assert.equal(readEvent(order({ test_mode: true }), env).test, true);
assert.equal(readEvent(order({ status: 'pending' }), env).action, 'ignore', 'not paid yet');
assert.equal(readEvent(order({ first_order_item: { variant_id: 999 } }), env).action, 'ignore', 'not a pack on sale');
assert.equal(readEvent(order({}, { custom_data: {} }), env).action, 'ignore', 'no account to credit');
assert.equal(readEvent(order({}, { custom_data: { uid: 'g:abc', credits: 9999 } }), env).credits, 20, 'credits come from the pack, not the body');
assert.deepEqual(readEvent(order({ status: 'refunded' }, { event_name: 'order_refunded' }), env), { action: 'revoke', orderId: '7' });
assert.equal(readEvent({ meta: { event_name: 'subscription_created' }, data: { type: 'subscriptions', id: '1', attributes: {} } }, env).action, 'ignore');
assert.equal(readEvent(null, env).action, 'ignore');

console.log('lemonsqueezy.js OK');
