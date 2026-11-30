// Generates a battle-map floor texture with Gemini.
//
// Same shape, same key and the same reasoning as generate-avatar.js:
//
//   - Behind sign-in, because it spends money per call and an open endpoint is
//     a billing liability however harmless it looks.
//   - The prompt is assembled server-side from an environment id and an
//     optional condition id (see lib/mapprompt.js). A signed-in caller cannot
//     turn the owner's key into a general-purpose image generator, and the
//     grimdark rules the rest of the set follows are enforced here rather than
//     left to whoever is typing.
//   - Returns the image bytes rather than base64 JSON; base64 inflates it by a
//     third for no benefit and the browser re-encodes it anyway. The caller
//     shrinks it client-side, as it does for a portrait.

import { requireUser } from "../lib/auth.js";
import {
  buildTexturePrompt, buildSpritesPrompt, buildVoidSpritesPrompt, buildBackdropPrompt, buildHandoutPrompt,
  IMAGE_ASPECTS, HANDOUT_ASPECTS
} from "../lib/mapprompt.js";
import {
  buildSketchReadPrompt, readReading, READING_SCHEMA, READ_IMAGE_TYPES, MAX_READ_IMAGE_CHARS
} from "../lib/sketchprompt.js";
import { redis } from "../lib/storage.js";
import { takeAllowance, giveBack, dailyLimit, limitMessage, secondsToReset } from "../lib/quota.js";
import { NS } from "../lib/storage.js";
import { spend, refundSpend } from "../lib/credits.js";
import { sellingEnabled } from "../lib/lemonsqueezy.js";
import { buildPaintoverPrompt, PAINTOVER_IMAGE_TYPES, MAX_GUIDE_CHARS, PAINTOVER_COST } from "../lib/mapprompt.js";

const GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta/models";
// A deck's plan is a black and white PNG a few tens of KB; this is generous.
const MAX_MASK_CHARS = 1_500_000;
const MODEL = "gemini-3.1-flash-image";
// Reading a picture of a map is looking, not drawing: a model that answers in
// words (JSON), and sees well enough to place a room on a photographed page.
// Thinking kept low: on a test sketch it read the same as thinking hard, in
// eight seconds rather than thirty.
const READ_MODEL = "gemini-3.8-flash";

// `images` are base64 PNGs, or { data, mime } for another type.
async function callGeminiImage(prompt, apiKey, imageConfig = null, images = []) {
  const res = await fetch(`${GEMINI_BASE}/${MODEL}:generateContent?key=${apiKey}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      // The words first, then any image they talk about (a deck's plan).
      contents: [{ parts: [{ text: prompt }, ...images.map((im) => (typeof im === "string"
        ? { inlineData: { mimeType: "image/png", data: im } }
        : { inlineData: { mimeType: im.mime, data: im.data } }))] }],
      generationConfig: { responseModalities: ["IMAGE"], ...(imageConfig ? { imageConfig } : {}) }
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

/* A picture of a map read into a plan (lib/sketchprompt.js): the words, then
   the picture, and the answer asked for as JSON in the plan's shape. */
async function callGeminiRead(prompt, apiKey, image, mime) {
  const res = await fetch(`${GEMINI_BASE}/${READ_MODEL}:generateContent?key=${apiKey}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }, { inlineData: { mimeType: mime, data: image } }] }],
      generationConfig: {
        responseMimeType: "application/json", responseSchema: READING_SCHEMA, thinkingConfig: { thinkingLevel: "low" }
      }
    })
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Gemini ${res.status}: ${text.slice(0, 300)}`);
  }
  const data = await res.json();
  const text = (data.candidates?.[0]?.content?.parts || []).filter((p) => p.text && !p.thought).map((p) => p.text).join("");
  if (!text) throw new Error("Gemini returned no reading");
  try {
    return JSON.parse(text);
  } catch {
    throw new Error("The picture could not be read into a plan");
  }
}

const readableImage = (body) => typeof body.image === "string" && body.image.length > 0
  && body.image.length <= MAX_READ_IMAGE_CHARS && /^[A-Za-z0-9+/=]+$/.test(body.image)
  && READ_IMAGE_TYPES.includes(body.mime);

async function paintOver(body, res, uid, apiKey) {
  if (!sellingEnabled()) return res.status(404).json({ error: "Paint-over is not available here." });
  const guide = typeof body.guide === "string" ? body.guide.replace(/^data:[^,]*,/, "") : "";
  const mime = PAINTOVER_IMAGE_TYPES.includes(body.mime) ? body.mime : null;
  if (!mime || !guide || guide.length > MAX_GUIDE_CHARS || !/^[A-Za-z0-9+/=]+$/.test(guide)) {
    return res.status(400).json({ error: "Send the map as a JPEG or PNG of no more than about 3 MB." });
  }
  const paid = await spend(redis, { ns: NS, uid, cost: PAINTOVER_COST, what: "paint-over" });
  if (!paid.ok) return res.status(402).json({ error: "Out of credits. Buy a pack to paint this map over.", balance: paid.balance });
  try {
    const aspect = IMAGE_ASPECTS.includes(body.aspect) ? body.aspect : "16:9";
    const prompt = buildPaintoverPrompt({ ...body, aspect });
    const { buf, mime: outMime } = await callGeminiImage(prompt, apiKey, { aspectRatio: aspect, imageSize: "2K" }, [{ data: guide, mime }]);
    res.setHeader("Content-Type", outMime);
    res.setHeader("X-Credits", String(paid.balance));
    return res.status(200).send(buf);
  } catch (err) {
    await refundSpend(redis, { ns: NS, uid, cost: PAINTOVER_COST, what: "paint-over" });
    console.error("[paintover]", err && err.message);
    return res.status(502).json({ error: "The paint-over failed and the credit was given back. Try again in a moment." });
  }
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

  // A picture to read that is not one is refused before anything is spent.
  if (req.body && req.body.kind === "read_sketch" && !readableImage(req.body)) {
    return res.status(400).json({ error: "Send the picture as a JPEG, PNG or WebP of no more than about 3 MB." });
  }

  /* A PAINT-OVER is paid for in credits, not out of the daily allowance: the
     map as drawn here goes in as the guide and comes back repainted, at 2K.
     Only offered where credits are on sale (lib/lemonsqueezy.js
     sellingEnabled); anywhere else it does not exist. */
  if (req.body && req.body.kind === "paintover") return paintOver(req.body, res, uid, apiKey.trim());

  // The daily allowance: this spends the owner's money on every call.
  const allowance = await takeAllowance(redis, { uid, limit: dailyLimit() });
  if (!allowance.ok) {
    res.setHeader("Retry-After", String(secondsToReset()));
    return res.status(429).json({ error: limitMessage(allowance.limit) });
  }

  try {
    /* Two things this endpoint makes, from the same description: the floor,
       and the sixteen props that stand on it. One endpoint rather than two
       because this project is on a plan that allows twelve serverless
       functions (ten in use, with generate-video.js); the shape of the call is identical and
       only the wrapper around the description differs. */
    /* And two more since: the void chart's own sheet of worlds, rocks and
       ships, and a whole picture to lie under a deck or the chart, asked for
       in the shape of what it covers and at 2K, since it is drawn across a
       whole screen rather than tiled from a corner of one. */
    const body = req.body || {};
    /* And a fifth that makes nothing: a picture of a map, read into a sketch
       plan for the battle map's Sketch tool. It is answered in JSON, and
       counted against the same allowance, because it spends the same key. */
    if (body.kind === "read_sketch") {
      const raw = await callGeminiRead(buildSketchReadPrompt(body), apiKey.trim(), body.image, body.mime);
      return res.status(200).json({ reading: readReading(raw) });
    }
    let prompt;
    let imageConfig = null;
    const images = [];
    if (body.kind === "sprites") prompt = buildSpritesPrompt(body);
    else if (body.kind === "void_sprites") {
      prompt = buildVoidSpritesPrompt(body);
      imageConfig = { aspectRatio: "1:1", imageSize: "2K" };
    } else if (body.kind === "backdrop") {
      const aspect = IMAGE_ASPECTS.includes(body.aspect) ? body.aspect : "16:9";
      // The deck's plan, if sent: a PNG, black and white, small.
      const mask = typeof body.mask === "string" && body.mask.length <= MAX_MASK_CHARS && /^[A-Za-z0-9+/=]+$/.test(body.mask)
        ? body.mask : null;
      prompt = buildBackdropPrompt({ ...body, aspect, masked: Boolean(mask) });
      imageConfig = { aspectRatio: aspect, imageSize: "2K" };
      if (mask) images.push(mask);
    } else if (body.kind === "handout") {
      // A picture for a handout on the map (maphandouts.js), in the shape it
      // will be shown at.
      prompt = buildHandoutPrompt(body);
      imageConfig = { aspectRatio: HANDOUT_ASPECTS.includes(body.aspect) ? body.aspect : "4:3" };
    } else prompt = buildTexturePrompt(body);
    const { buf, mime } = await callGeminiImage(prompt, apiKey.trim(), imageConfig, images);
    res.setHeader("Content-Type", mime);
    res.setHeader("X-Prompt", encodeURIComponent(prompt.slice(0, 900)));
    return res.status(200).send(buf);
  } catch (err) {
    await giveBack(redis, allowance.key);          // nothing was made, so nothing is spent
    console.error("[generate-texture]", err && err.message);
    return res.status(502).json({ error: err.message || "generation_failed" });
  }
}
