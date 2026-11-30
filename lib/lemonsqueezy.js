/* LEMON SQUEEZY, for selling credit packs.

   Lemon Squeezy is the merchant of record: it charges the card, collects and
   pays the EU VAT, and sends the money on, so the business selling the
   credits files no VAT returns for them. Everything here is the small part
   this side has to do:

     packs        which product variants are on sale and how many credits each
                  gives, from the environment (LS_PACKS), never from the browser
     checkoutBody the request that opens a hosted checkout for one pack, with
                  the buyer's account id riding along as custom data
     verify       that a webhook really came from Lemon Squeezy: the lowercase
                  hex HMAC-SHA256 of the raw body, keyed with the signing secret
     readEvent    what a verified webhook says: an order paid (credits to
                  grant) or refunded (credits to take back), for which account

   App-agnostic, like credits.js. Pure: see lemonsqueezy.check.mjs.

   Environment:
     LS_API_KEY         an API key from Settings > API
     LS_STORE_ID        the store's numeric id
     LS_WEBHOOK_SECRET  the signing secret typed in when the webhook was made
     LS_PACKS           JSON: [{"variant":"123456","credits":20,"label":"20 paint-overs","price":"€5"}]
     LS_REDIRECT_URL    where the buyer lands after paying (optional) */

import { createHmac, timingSafeEqual } from 'node:crypto';

export const API = 'https://api.lemonsqueezy.com/v1';
export const PROVIDER = 'lemonsqueezy';

// The packs on sale, checked: a variant id of digits, a whole number of
// credits from 1 to 10000, and a label and price shown as given.
export function packs(env = process.env) {
  let raw;
  try { raw = JSON.parse(String(env.LS_PACKS || '[]')); } catch { return []; }
  if (!Array.isArray(raw)) return [];
  return raw.map((p) => {
    const variant = String((p && p.variant) ?? '').trim();
    const credits = Number(p && p.credits);
    if (!/^\d{1,12}$/.test(variant) || !Number.isInteger(credits) || credits < 1 || credits > 10000) return null;
    return {
      variant, credits,
      label: String((p && p.label) || `${credits} credits`).slice(0, 60),
      price: String((p && p.price) || '').slice(0, 20)
    };
  }).filter(Boolean);
}
export const packFor = (variant, env = process.env) => packs(env).find((p) => p.variant === String(variant)) || null;

// Is selling switched on at all? Every setting it needs, present.
export const configured = (env = process.env) =>
  Boolean(String(env.LS_API_KEY || '').trim() && /^\d+$/.test(String(env.LS_STORE_ID || '').trim())
    && String(env.LS_WEBHOOK_SECRET || '').trim() && packs(env).length);

/* Is the paid tier switched on here? The owner's own switch (CREDITS_ENABLED=1)
   AND every setting selling needs. Off, nothing is sold and nothing that costs
   credits is offered, so the code can sit in an app without going live. */
export const sellingEnabled = (env = process.env) => String(env.CREDITS_ENABLED || '').trim() === '1' && configured(env);

/* The body for POST /v1/checkouts: one variant, the account id as custom
   data (it comes back on the order's webhook as meta.custom_data.uid), and
   where to send them after. */
export function checkoutBody({ storeId, variant, uid, redirectUrl = null, email = null }) {
  return {
    data: {
      type: 'checkouts',
      attributes: {
        checkout_data: { custom: { uid: String(uid) }, ...(email ? { email } : {}) },
        product_options: { enabled_variants: [Number(variant)], ...(redirectUrl ? { redirect_url: redirectUrl } : {}) },
        checkout_options: { embed: false }
      },
      relationships: {
        store: { data: { type: 'stores', id: String(storeId) } },
        variant: { data: { type: 'variants', id: String(variant) } }
      }
    }
  };
}

export const apiHeaders = (key) => ({
  Accept: 'application/vnd.api+json',
  'Content-Type': 'application/vnd.api+json',
  Authorization: `Bearer ${key}`
});

// The hosted checkout's address, from the API's answer.
export const checkoutUrl = (answer) => (answer && answer.data && answer.data.attributes && answer.data.attributes.url) || null;

/* Did Lemon Squeezy send this? `raw` is the body exactly as it arrived (a
   Buffer or string), `signature` the X-Signature header. */
export function verify(raw, signature, secret) {
  if (!secret || typeof signature !== 'string' || !/^[0-9a-f]{64}$/i.test(signature.trim())) return false;
  const digest = createHmac('sha256', secret).update(raw).digest('hex');
  const a = Buffer.from(digest, 'utf8'), b = Buffer.from(signature.trim().toLowerCase(), 'utf8');
  return a.length === b.length && timingSafeEqual(a, b);
}

/* What a verified webhook body means for the credits:
     { action: 'grant', uid, orderId, credits, test }   a paid order for a pack on sale
     { action: 'revoke', orderId }                      a refunded order
     { action: 'ignore', why }                          anything else
   Credits come from the variant bought, looked up in LS_PACKS, never from
   anything in the body a buyer could have set. */
export function readEvent(body, env = process.env) {
  const name = body && body.meta && body.meta.event_name;
  const data = body && body.data;
  const at = (data && data.attributes) || {};
  const orderId = data && data.type === 'orders' && data.id != null ? String(data.id) : null;
  if (!orderId) return { action: 'ignore', why: 'not an order' };
  if (name === 'order_refunded' || at.status === 'refunded') return { action: 'revoke', orderId };
  if (name !== 'order_created') return { action: 'ignore', why: `event ${name || 'unnamed'}` };
  if (at.status !== 'paid') return { action: 'ignore', why: `order ${at.status || 'without a status'}` };
  const uid = body.meta.custom_data && body.meta.custom_data.uid;
  if (typeof uid !== 'string' || !uid.trim()) return { action: 'ignore', why: 'no account on the order' };
  const variant = at.first_order_item && at.first_order_item.variant_id;
  const pack = packFor(variant, env);
  if (!pack) return { action: 'ignore', why: `variant ${variant} is not a pack on sale` };
  const quantity = Number(at.first_order_item.quantity) || 1;
  return { action: 'grant', uid: uid.trim(), orderId, credits: pack.credits * Math.max(1, Math.min(100, quantity)), test: Boolean(at.test_mode) };
}
