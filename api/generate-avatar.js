// Generates a character portrait with Gemini.
//
// Behind sign-in deliberately: this spends money per call, so an open endpoint
// is a billing liability however harmless it looks.
//
// Returns the image bytes rather than base64 JSON — base64 inflates a ~900KB
// portrait by a third for no benefit, and the browser re-encodes it anyway.
//
// Unlike shadow-run_builder's version there is no sharp dependency and no
// Upstash write: this app keeps portraits as data URLs in the browser, so the
// caller shrinks the image client-side. See shrinkToDataUrl in the component.

import { requireUser } from "../lib/auth.js";
import { buildPrompt, buildEvolvePrompt } from "../lib/prompt.js";
import { redis } from "../lib/storage.js";
import { takeAllowance, giveBack, dailyLimit, limitMessage, secondsToReset } from "../lib/quota.js";

const GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta/models";
const MODEL = "gemini-3.1-flash-image";

/* The portrait to evolve, when there is one: the character's current picture,
   sent back so the model edits it rather than painting a stranger. It is the
   browser's own shrunk JPEG (768 px, a couple of hundred KB), so anything
   much bigger, or not an image, is refused before the allowance is touched. */
const BASE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_BASE_CHARS = 3_000_000;
const readBase = (base) => (base && typeof base === "object"
  && typeof base.image === "string" && base.image.length > 0 && base.image.length <= MAX_BASE_CHARS
  && /^[A-Za-z0-9+/=]+$/.test(base.image) && BASE_TYPES.includes(base.mime)
  ? { image: base.image, mime: base.mime } : null);

async function callGeminiImage(prompt, apiKey, base = null) {
  const parts = base
    ? [{ inlineData: { mimeType: base.mime, data: base.image } }, { text: prompt }]
    : [{ text: prompt }];
  const res = await fetch(`${GEMINI_BASE}/${MODEL}:generateContent?key=${apiKey}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts }],
      generationConfig: { responseModalities: ["IMAGE"] }
    })
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Gemini ${res.status}: ${text.slice(0, 300)}`);
  }

  const data = await res.json();
  const part = data.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
  if (!part) throw new Error("Gemini returned no image data");
  return {
    buf: Buffer.from(part.inlineData.data, "base64"),
    mime: part.inlineData.mimeType || "image/png"
  };
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).end();
  }
  res.setHeader("Cache-Control", "no-store");

  const uid = await requireUser(req, res);
  if (!uid) return;

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    return res.status(503).json({ error: "GEMINI_API_KEY is not configured on this deployment" });
  }

  // An evolution with no usable picture is refused before anything is spent.
  const body = req.body || {};
  const base = body.base ? readBase(body.base) : null;
  if (body.base && !base) {
    return res.status(400).json({ error: "Send the current portrait as a JPEG, PNG or WebP of no more than about 2 MB." });
  }

  // The daily allowance: this spends the owner's money on every call.
  const allowance = await takeAllowance(redis, { uid, limit: dailyLimit() });
  if (!allowance.ok) {
    res.setHeader("Retry-After", String(secondsToReset()));
    return res.status(429).json({ error: limitMessage(allowance.limit) });
  }

  try {
    // The prompt is assembled here, from the character's origin path and
    // sheet, rather than accepted from the client: a signed-in caller should
    // not be able to turn this into a general-purpose image generator on the
    // owner's key. An evolution edits the picture sent with it, but the
    // instruction is still only the one built here.
    const prompt = base ? buildEvolvePrompt(body, body.since) : buildPrompt(body);
    const { buf, mime } = await callGeminiImage(prompt, apiKey.trim(), base);
    res.setHeader("Content-Type", mime);
    res.setHeader("X-Prompt", encodeURIComponent(prompt.slice(0, 900)));
    return res.status(200).send(buf);
  } catch (err) {
    await giveBack(redis, allowance.key);          // nothing was made, so nothing is spent
    console.error("[generate-avatar]", err && err.message);
    return res.status(502).json({ error: err.message || "generation_failed" });
  }
}
