/* PAID CREDITS: a balance per account, spent one generation at a time.

   Written to lift into another app as it stands (a D&D map generator, say):
   nothing in here knows about Rogue Trader, decks or images. The caller hands
   in the Redis client, a namespace for its keys, and the account id it trusts
   (from its own sign-in).

   A balance is a plain integer under one key, so a top-up and a spend are
   single INCRBY / DECRBY calls and can never lose each other. A spend that
   would go below zero is put straight back and refused; for the instant in
   between, another spend on the same account sees the dip and is refused too,
   which errs the safe way (nobody gets a generation they did not pay for).

   A PURCHASE IS GRANTED ONCE. Payment providers retry webhooks, and the same
   order arrives more than once; the order id is claimed with SET NX before
   the credits go on, so the second delivery finds it claimed and adds
   nothing. A refund takes the credits back the same way, once.

   Every change is also written to a short history (the last 50), for a GM
   asking where their credits went and for the owner checking a dispute.

   Pure, with the client passed in: see credits.check.mjs. */

export const HISTORY = 50;
const YEAR = 365 * 24 * 60 * 60;

export const balanceKey = (ns, uid) => `${ns}credits:${uid}`;
export const historyKey = (ns, uid) => `${ns}credits:log:${uid}`;
export const orderKey = (ns, provider, id) => `${ns}credits:order:${provider}:${id}`;

const whole = (n) => (Number.isInteger(n) && n > 0 ? n : 0);

async function log(redis, ns, uid, entry, now) {
  try {
    await redis.lpush(historyKey(ns, uid), JSON.stringify({ ...entry, at: new Date(now).toISOString() }));
    await redis.ltrim(historyKey(ns, uid), 0, HISTORY - 1);
  } catch { /* the history is a convenience; the balance is what counts */ }
}

export async function balanceOf(redis, { ns, uid }) {
  const v = Number(await redis.get(balanceKey(ns, uid)));
  return Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;
}

/* Takes `cost` credits for `what`. { ok, balance } — ok false and nothing
   taken when there were not enough. */
export async function spend(redis, { ns, uid, cost = 1, what = 'generation', now = Date.now() }) {
  const n = whole(cost);
  if (!n) return { ok: false, balance: await balanceOf(redis, { ns, uid }) };
  const left = await redis.decrby(balanceKey(ns, uid), n);
  if (left < 0) {
    const back = await redis.incrby(balanceKey(ns, uid), n);
    return { ok: false, balance: Math.max(0, back) };
  }
  await log(redis, ns, uid, { kind: 'spend', credits: -n, what }, now);
  return { ok: true, balance: left };
}

/* Gives back what a spend took, after the thing paid for did not happen
   (the model failed, the request timed out). Never throws: it runs on an
   error path. */
export async function refundSpend(redis, { ns, uid, cost = 1, what = 'generation', now = Date.now() }) {
  const n = whole(cost);
  if (!n) return;
  try {
    await redis.incrby(balanceKey(ns, uid), n);
    await log(redis, ns, uid, { kind: 'refund', credits: n, what }, now);
  } catch { /* the credit stays spent; the call already failed and said so */ }
}

/* Credits bought: `credits` onto the account for order `orderId` with
   `provider`, unless that order was granted already. { granted, balance }. */
export async function grantPurchase(redis, { ns, uid, credits, provider, orderId, now = Date.now() }) {
  const n = whole(credits);
  if (!n || !uid || !orderId) return { granted: false, balance: uid ? await balanceOf(redis, { ns, uid }) : 0 };
  const claimed = await redis.set(orderKey(ns, provider, orderId), JSON.stringify({ uid, credits: n }), { nx: true, ex: YEAR * 3 });
  if (claimed === null || claimed === false || claimed === 0) {
    return { granted: false, balance: await balanceOf(redis, { ns, uid }) };
  }
  const balance = await redis.incrby(balanceKey(ns, uid), n);
  await log(redis, ns, uid, { kind: 'purchase', credits: n, provider, order: String(orderId) }, now);
  return { granted: true, balance };
}

/* An order refunded: what it granted comes off again, once, never below zero
   (credits already spent stay spent; the owner settles that by hand).
   { revoked, balance }. */
export async function revokePurchase(redis, { ns, provider, orderId, now = Date.now() }) {
  const rec = await redis.get(orderKey(ns, provider, orderId));
  const parsed = typeof rec === 'string' ? (() => { try { return JSON.parse(rec); } catch { return null; } })() : rec;
  if (!parsed || !parsed.uid || parsed.revoked) return { revoked: false, balance: null };
  const { uid, credits } = parsed;
  await redis.set(orderKey(ns, provider, orderId), JSON.stringify({ ...parsed, revoked: true }), { ex: YEAR * 3 });
  const have = await balanceOf(redis, { ns, uid });
  const take = Math.min(have, whole(credits));
  const balance = take ? await redis.decrby(balanceKey(ns, uid), take) : have;
  await log(redis, ns, uid, { kind: 'revoked', credits: -take, provider, order: String(orderId) }, now);
  return { revoked: true, balance };
}

export async function historyOf(redis, { ns, uid }) {
  const rows = (await redis.lrange(historyKey(ns, uid), 0, HISTORY - 1)) || [];
  return rows.map((r) => {
    if (r && typeof r === 'object') return r;
    try { return JSON.parse(r); } catch { return null; }
  }).filter(Boolean);
}
