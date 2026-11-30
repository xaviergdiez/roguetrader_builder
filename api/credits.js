// Paid credits for AI generation, sold as packs through Lemon Squeezy.
//
// Off unless CREDITS_ENABLED=1 and every Lemon Squeezy setting is present
// (lib/lemonsqueezy.js configured). Off, it says so and sells nothing, and
// nothing that spends credits is offered.
//
//   GET  /api/credits               -> { enabled, signedIn, balance, packs, history }
//   POST /api/credits?a=checkout    -> { url }   body { variant }: a hosted checkout
//                                      for one pack, the account riding along
//   POST /api/credits?a=webhook     -> { ok }    Lemon Squeezy's order webhook:
//                                      verified, then credits granted or revoked once
//
// The ledger is lib/credits.js, the provider lib/lemonsqueezy.js; both are
// written to move to another app unchanged. This is only the wiring.

import { redis, NS } from "../lib/storage.js";
import { getSession, requireUser } from "../lib/auth.js";
import { balanceOf, grantPurchase, revokePurchase, historyOf } from "../lib/credits.js";
import {
  API, PROVIDER, packs, packFor, sellingEnabled, checkoutBody, checkoutUrl, apiHeaders, verify, readEvent
} from "../lib/lemonsqueezy.js";

// The webhook is verified against the body exactly as it arrived, so the
// platform must not parse it first.
export const config = { api: { bodyParser: false } };

async function rawBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
  return Buffer.concat(chunks);
}

async function jsonBody(req) {
  try { return JSON.parse((await rawBody(req)).toString("utf8") || "{}"); } catch { return {}; }
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const enabled = sellingEnabled();
  const action = String((req.query && req.query.a) || "");

  if (req.method === "GET") {
    const uid = await getSession(req);
    const shelf = enabled ? packs().map(({ variant, credits, label, price }) => ({ variant, credits, label, price })) : [];
    if (!uid) return res.status(200).json({ enabled, signedIn: false, balance: 0, packs: shelf, history: [] });
    const [balance, history] = enabled
      ? await Promise.all([balanceOf(redis, { ns: NS, uid }), historyOf(redis, { ns: NS, uid })])
      : [0, []];
    return res.status(200).json({ enabled, signedIn: true, balance, packs: shelf, history: history.slice(0, 20) });
  }

  if (req.method !== "POST") return res.status(405).json({ error: "method_not_allowed" });
  if (!enabled) return res.status(404).json({ error: "Credits are not on sale here." });

  if (action === "webhook") {
    const raw = await rawBody(req);
    if (!verify(raw, req.headers["x-signature"], String(process.env.LS_WEBHOOK_SECRET || "").trim())) {
      return res.status(401).json({ error: "bad_signature" });
    }
    let body;
    try { body = JSON.parse(raw.toString("utf8")); } catch { return res.status(400).json({ error: "bad_json" }); }
    const ev = readEvent(body);
    try {
      if (ev.action === "grant") {
        // A test-mode order only counts where the owner has said test orders may.
        if (ev.test && String(process.env.LS_ALLOW_TEST || "") !== "1") return res.status(200).json({ ok: true, ignored: "test order" });
        const out = await grantPurchase(redis, { ns: NS, uid: ev.uid, credits: ev.credits, provider: PROVIDER, orderId: ev.orderId });
        return res.status(200).json({ ok: true, granted: out.granted });
      }
      if (ev.action === "revoke") {
        const out = await revokePurchase(redis, { ns: NS, provider: PROVIDER, orderId: ev.orderId });
        return res.status(200).json({ ok: true, revoked: out.revoked });
      }
      // Anything else is acknowledged, so Lemon Squeezy does not keep retrying it.
      return res.status(200).json({ ok: true, ignored: ev.why });
    } catch (e) {
      console.error("[credits webhook]", e && e.message);
      // A 500 makes Lemon Squeezy retry, which is what is wanted: the grant is idempotent.
      return res.status(500).json({ error: "storage_failed" });
    }
  }

  if (action === "checkout") {
    const uid = await requireUser(req, res);
    if (!uid) return;
    const { variant } = await jsonBody(req);
    const pack = packFor(variant);
    if (!pack) return res.status(400).json({ error: "That pack is not on sale." });
    try {
      const answer = await fetch(`${API}/checkouts`, {
        method: "POST",
        headers: apiHeaders(String(process.env.LS_API_KEY).trim()),
        body: JSON.stringify(checkoutBody({
          storeId: String(process.env.LS_STORE_ID).trim(), variant: pack.variant, uid,
          redirectUrl: String(process.env.LS_REDIRECT_URL || "").trim() || null
        }))
      });
      if (!answer.ok) throw new Error(`Lemon Squeezy ${answer.status}: ${(await answer.text()).slice(0, 200)}`);
      const url = checkoutUrl(await answer.json());
      if (!url) throw new Error("Lemon Squeezy gave no checkout address");
      return res.status(200).json({ url });
    } catch (e) {
      console.error("[credits checkout]", e && e.message);
      return res.status(502).json({ error: "The checkout could not be opened. Try again in a moment." });
    }
  }

  return res.status(400).json({ error: "unknown_action" });
}
