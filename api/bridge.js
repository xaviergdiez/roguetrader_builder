// The shared bridge. One dynasty, one ship, one GM.
//
//   POST /api/bridge  {action:"create", name}          -> {dynasty, ship}
//   POST /api/bridge  {action:"join", code, charId, name, role}
//   POST /api/bridge  {action:"leave", code}
//   POST /api/bridge  {action:"assign", code, charId, name, role}   (GM only)
//   POST /api/bridge  {action:"unassign", code, charId}             (GM only)
//   GET  /api/bridge?code=<code>[&since=<rev>]         -> {dynasty, ship} | 204
//   POST /api/bridge  {action:"write", code, vitals, doc, log}
//   POST /api/bridge  {action:"event", code, event}
//   POST /api/bridge  {action:"message", code, to, text}           (GM only)
//   POST /api/bridge  {action:"handout", code, to, kind, title, text, image}  (GM only)
//   POST /api/bridge  {action:"handout_withdraw", code, id}        (GM only)
//   GET  /api/bridge?code=<code>&handout=<id>          -> {image}
//     A handout's picture, kept apart from the ship document so the poll
//     never carries one; answered only to those the handout is for.
//   POST /api/bridge  {action:"ground_event", code, event}
//     Ground combat's own event action, separate from "event" (which stays
//     ship-vitals-only, GM-only, unchanged): a ground event may be fired by
//     a player against their own character, so it needs its own
//     authorization path — see authorizeGroundEvent in lib/bridge.js.
//
// WHY POLLING
//
// A Vercel function is request-scoped: it answers and dies, so there is no
// process to hold a socket or a room. For a turn-based bridge that is fine —
// the GET carries the rev the client already has and answers 204 when nothing
// has changed, which costs one Redis read.
//
// ponytail: 5-second polling while the bridge view is open. Upstash's free
// tier is 10k commands/day and five players at 5s is ~3.6k per hour of play,
// so a long session needs a longer interval or the paid tier. Raise
// POLL_SECONDS before reaching for a realtime service.
//
// Permissions are enforced here, not only in the client. The client greys out
// controls with the same functions; only this copy counts.

import { redis } from "../lib/storage.js";
import { requireSession, getUser, updateUser, answerBusy } from "../lib/auth.js";
import {
  dynastyKey, shipKey, newCode, normaliseCode,
  newDynasty, isGm, memberOf, joinDynasty, leaveDynasty,
  assignNpc, unassignNpc, addMessage, charIdsFor,
  addHandout, withdrawHandout, mayReadHandout, handoutImageKey, HANDOUT_IMAGE_TTL,
  authorizeWrite, authorizeEvent,
  newShip, applyPatch, applyWrite, appendLog, redactShip, redactDynasty,
  mirrorPlayerWounds, authorizeGroundEvent, setReady, startVote, voteFor, endVote
} from "../lib/bridge.js";
import { applyEvent } from "../src/voidcombat.js";
import { applyGroundEvent } from "../src/groundcombat.js";
import { HANDOUT_IMAGE, MAX_HANDOUT_IMAGE, HANDOUT_ID } from "../src/handouts.js";

export const POLL_SECONDS = 5;

// Codes are short, so a collision is possible rather than merely theoretical:
// 32^6 is a billion, but a few hundred tries beats a duplicated table.
const CODE_TRIES = 5;

const load = async (code) => ({
  dynasty: await redis.get(dynastyKey(code)),
  ship: await redis.get(shipKey(code))
});

// The dynasties an account belongs to, kept on the user record next to chars
// so a player can find their table again without remembering the code.
async function remember(uid, code) {
  await updateUser(uid, (u) => {
    const codes = Array.isArray(u.dynasties) ? u.dynasties : [];
    if (codes.includes(code)) return false;
    u.dynasties = [...codes, code].slice(-20);
  });
}

async function forget(uid, code) {
  await updateUser(uid, (u) => {
    const codes = Array.isArray(u.dynasties) ? u.dynasties : [];
    if (!codes.includes(code)) return false;
    u.dynasties = codes.filter((c) => c !== code);
  });
}

export default async function handler(req, res) {
  try {
    return await handle(req, res);
  } catch (e) {
    if (answerBusy(res, e)) return;
    throw e;
  }
}

async function handle(req, res) {
  res.setHeader("Cache-Control", "no-store");

  const session = await requireSession(req, res);
  if (!session) return;
  const { uid } = session;

  /* ------------------------------- reading ------------------------------- */

  if (req.method === "GET") {
    const code = normaliseCode(req.query.code);
    if (!code) return res.status(400).json({ error: "bad_code" });

    const { dynasty, ship } = await load(code);
    if (!dynasty) return res.status(404).json({ error: "unknown_dynasty" });

    const gm = isGm(dynasty, uid);
    if (!gm && !memberOf(dynasty, uid)) {
      // Not a member: the table's existence is not a secret, its state is.
      return res.status(403).json({ error: "not_a_member" });
    }

    // A handout's picture, to those it is for.
    if (req.query.handout != null) {
      const id = String(req.query.handout);
      if (!HANDOUT_ID.test(id)) return res.status(400).json({ error: "bad_handout" });
      const h = mayReadHandout(ship, id, { isGm: gm, charIds: charIdsFor(dynasty, uid) });
      const image = h && h.hasImage ? await redis.get(handoutImageKey(code, id)) : null;
      if (!image) return res.status(404).json({ error: "no_image" });
      return res.status(200).json({ image });
    }

    // Nothing has changed since the client last looked, so send no body.
    const since = Number(req.query.since);
    if (Number.isFinite(since) && ship && Number(ship.rev) === since) {
      return res.status(204).end();
    }

    return res.status(200).json({
      dynasty: redactDynasty(dynasty, { isGm: gm }),
      ship: redactShip(ship, { isGm: gm, charIds: charIdsFor(dynasty, uid) }),
      isGm: gm,
      pollSeconds: POLL_SECONDS
    });
  }

  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).end();
  }

  const body = req.body ?? {};
  const action = String(body.action || "");

  /* ------------------------------- creating ------------------------------- */

  if (action === "create") {
    // Only a GM session may open a table. Checked here and not merely hidden
    // in the UI, because the UI is not a gate: the button being absent stops
    // nobody from posting this.
    if (!session.gm) {
      return res.status(403).json({ error: "gm_session_required" });
    }
    let code = null;
    for (let i = 0; i < CODE_TRIES && !code; i++) {
      const candidate = newCode();
      // eslint-disable-next-line no-await-in-loop
      if (!(await redis.get(dynastyKey(candidate)))) code = candidate;
    }
    if (!code) return res.status(503).json({ error: "no_code_available" });

    const user = (await getUser(uid)) ?? {};
    const dynasty = newDynasty({
      code, name: body.name, ownerUid: uid, ownerEmail: user.email || null
    });
    const ship = newShip(code);

    // Ship first: a dynasty pointing at a ship that is not there would show an
    // empty bridge, where an unreferenced ship is merely inert.
    await redis.set(shipKey(code), ship);
    await redis.set(dynastyKey(code), dynasty);
    await remember(uid, code);

    return res.status(200).json({
      dynasty: redactDynasty(dynasty, { isGm: true }),
      ship,
      isGm: true,
      pollSeconds: POLL_SECONDS
    });
  }

  const code = normaliseCode(body.code);
  if (!code) return res.status(400).json({ error: "bad_code" });

  const { dynasty, ship } = await load(code);
  if (!dynasty) return res.status(404).json({ error: "unknown_dynasty" });

  /* -------------------------------- joining -------------------------------- */

  if (action === "join") {
    const { dynasty: next, error } = joinDynasty(dynasty, {
      uid, charId: body.charId, name: body.name, role: body.role,
      // The player publishes their own reference card: the GM cannot read
      // another account's character sheet, so it has to come from them.
      card: body.card
    });
    // The Rogue Trader is the GM's character; a player asking for that
    // station is told so rather than seated somewhere else.
    if (error) return res.status(403).json({ error });
    await redis.set(dynastyKey(code), next);
    await remember(uid, code);

    // Same reasoning as the card: Wounds live on the player's own sheet, so
    // the current state has to be published by them, not read by the server.
    // A join with no `wounds` payload leaves the ship's copy untouched.
    const nextShip = mirrorPlayerWounds(ship, body.charId, body.wounds);
    if (nextShip !== ship) await redis.set(shipKey(code), nextShip);

    const gm = isGm(next, uid);
    return res.status(200).json({
      dynasty: redactDynasty(next, { isGm: gm }),
      ship: redactShip(nextShip, { isGm: gm, charIds: charIdsFor(next, uid) }),
      isGm: gm,
      pollSeconds: POLL_SECONDS
    });
  }

  /* ------------------------ the GM's officers ------------------------
     A GM runs a bridge full of NPCs, each one a character from their own
     roster seated at its own station. Player seats are one per account;
     these are one per character, so they are addressed by charId. */

  if (action === "assign" || action === "unassign") {
    if (!isGm(dynasty, uid)) {
      return res.status(403).json({ error: "gm_only" });
    }

    if (action === "unassign") {
      const next = unassignNpc(dynasty, body.charId);
      await redis.set(dynastyKey(code), next);
      return res.status(200).json({
        dynasty: redactDynasty(next, { isGm: true }),
        isGm: true
      });
    }

    const { dynasty: next, error } = assignNpc(dynasty, {
      uid, charId: body.charId, name: body.name, role: body.role, card: body.card
    });
    if (error) {
      // 409 rather than 400 for the cap: the request is well formed, the
      // bridge is simply full.
      return res.status(error === "too_many_npcs" ? 409 : 400).json({ error });
    }
    await redis.set(dynastyKey(code), next);
    return res.status(200).json({
      dynasty: redactDynasty(next, { isGm: true }),
      isGm: true
    });
  }

  if (action === "leave") {
    // The GM cannot leave their own table: nothing transfers the role, so the
    // dynasty would be left with no one able to run it.
    if (isGm(dynasty, uid)) return res.status(409).json({ error: "gm_cannot_leave" });
    await redis.set(dynastyKey(code), leaveDynasty(dynasty, uid));
    await forget(uid, code);
    return res.status(200).json({ ok: true });
  }

  /* -------------------------------- writing -------------------------------- */

  if (action === "write") {
    const obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : null);
    const vitals = obj(body.vitals);
    const doc = obj(body.doc);
    if (!vitals && !doc) return res.status(400).json({ error: "nothing_to_write" });

    const auth = authorizeWrite(dynasty, uid, {
      vitals: vitals ? Object.keys(vitals) : [],
      doc: doc ? Object.keys(doc) : []
    });
    if (!auth.ok) {
      return res.status(403).json({ error: auth.reason, denied: auth.denied });
    }

    let next = applyWrite(ship, { vitals, doc });
    if (body.log) {
      next = appendLog(next, {
        by: auth.isGm ? "gm" : (auth.role || "crew"),
        text: String(body.log).slice(0, 300)
      });
    }
    await redis.set(shipKey(code), next);

    return res.status(200).json({
      ship: redactShip(next, { isGm: auth.isGm }),
      rev: next.rev
    });
  }

  /* ------------------------- done for this phase -------------------------
     A seated player marks their station done, or not, for the phase the
     ship is in now. Set server-side so the mark is always for the current
     phase, whatever the client last saw. */

  if (action === "ready") {
    const { ship: next, error } = setReady(ship, dynasty, { uid, ready: body.ready !== false });
    if (error) return res.status(403).json({ error });
    await redis.set(shipKey(code), next);
    return res.status(200).json({ ship: redactShip(next, { isGm: isGm(dynasty, uid), charIds: charIdsFor(dynasty, uid) }), rev: next.rev });
  }

  /* ------------------------------ crew votes ------------------------------
     An event card put to the crew (votes.js). The GM opens and closes it;
     a seated player casts or changes a ballot. Each is applied here to the
     ship as it is now, so two players voting at once do not undo each other. */

  if (action === "vote_open" || action === "vote_cast" || action === "vote_close") {
    const r = action === "vote_open"
      ? startVote(ship, dynasty, { uid, id: body.id, title: body.title, scene: body.scene, choices: body.choices })
      : action === "vote_cast"
        ? voteFor(ship, dynasty, { uid, choice: body.choice })
        : endVote(ship, dynasty, { uid });
    if (r.error) return res.status(r.error === "gm_only" || r.error === "not_aboard" ? 403 : 400).json({ error: r.error });
    await redis.set(shipKey(code), r.ship);
    return res.status(200).json({ ship: redactShip(r.ship, { isGm: isGm(dynasty, uid), charIds: charIdsFor(dynasty, uid) }), rev: r.ship.rev });
  }

  /* --------------------------- a private word ---------------------------
     GM to one character. Appended here rather than written as a field, so a
     client holding a stale copy cannot drop everyone else's messages by
     sending the whole list back. */

  if (action === "message") {
    if (!isGm(dynasty, uid)) return res.status(403).json({ error: "gm_only" });

    const { ship: next, error } = addMessage(ship, {
      to: body.to, text: body.text
    });
    if (error) return res.status(400).json({ error });

    await redis.set(shipKey(code), next);
    return res.status(200).json({ ship: next, rev: next.rev });
  }

  if (action === "handout") {
    if (!isGm(dynasty, uid)) return res.status(403).json({ error: "gm_only" });
    const image = typeof body.image === "string" && body.image ? body.image : null;
    if (image && !HANDOUT_IMAGE.test(image)) return res.status(400).json({ error: "bad_image" });
    if (image && image.length > MAX_HANDOUT_IMAGE) return res.status(413).json({ error: "image_too_large" });
    const { ship: next, handout, dropped, error } = addHandout(ship, dynasty, {
      to: body.to, kind: body.kind, title: body.title, text: body.text, hasImage: Boolean(image)
    });
    if (error) return res.status(400).json({ error });
    // The picture first: a listed handout must never point at nothing.
    if (image) await redis.set(handoutImageKey(code, handout.id), image, { ex: HANDOUT_IMAGE_TTL });
    await redis.set(shipKey(code), next);
    for (const id of dropped) await redis.del(handoutImageKey(code, id));
    return res.status(200).json({ ship: next, rev: next.rev, handout });
  }

  if (action === "handout_withdraw") {
    if (!isGm(dynasty, uid)) return res.status(403).json({ error: "gm_only" });
    const { ship: next, removed } = withdrawHandout(ship, body.id);
    if (!removed) return res.status(404).json({ error: "unknown_handout" });
    await redis.set(shipKey(code), next);
    if (removed.hasImage) await redis.del(handoutImageKey(code, removed.id));
    return res.status(200).json({ ship: next, rev: next.rev });
  }

  if (action === "event") {
    const event = body.event && typeof body.event === "object" ? body.event : null;
    if (!event) return res.status(400).json({ error: "event_required" });

    const auth = authorizeEvent(dynasty, uid, event.id);
    if (!auth.ok) return res.status(403).json({ error: auth.reason });

    // The event decides what it writes; the client does not get to say.
    const target = event.target === "fleet" ? null : (ship && ship.vitals) || {};
    if (!target) {
      return res.status(400).json({ error: "fleet_events_not_supported" });
    }
    const { patch, unknown } = applyEvent(target, event);
    if (unknown) return res.status(400).json({ error: "unknown_event" });

    let next = applyPatch(ship, { vitals: { ...target, ...patch } });
    next = appendLog(next, { by: "gm", event: event.id,
      text: String(event.text || event.id).slice(0, 300) });
    await redis.set(shipKey(code), next);

    return res.status(200).json({ ship: next, rev: next.rev, patch });
  }

  /* ---------------------------- ground combat ----------------------------
     Its own action rather than a branch of "event": that path's
     authorizeEvent() is GM-only by design (see shiproles.js's own comment —
     "whatever it owns"), and weakening it to let a player through for their
     own character would loosen ship combat along with it. Ground combat gets
     a parallel, narrower door instead. */

  if (action === "ground_event") {
    const event = body.event && typeof body.event === "object" ? body.event : null;
    if (!event) return res.status(400).json({ error: "event_required" });

    const auth = authorizeGroundEvent(dynasty, uid, event);
    if (!auth.ok) return res.status(403).json({ error: auth.reason });

    // The per-round toll of Blood Loss and On Fire is rolled here: the
    // module stays pure and takes its dice, and a client cannot pick its own
    // burn damage by sending a number.
    const { patch, unknown } = applyGroundEvent(ship.combat, event, {
      d10: () => 1 + Math.floor(Math.random() * 10)
    });
    if (unknown) return res.status(400).json({ error: "unknown_event" });

    let next = applyPatch(ship, { combat: { ...ship.combat, ...patch } });
    next = appendLog(next, {
      by: auth.isGm ? "gm" : "player", charId: event.charId || null,
      event: event.id, text: String(event.text || event.id).slice(0, 300),
      // How an attack was made and whether it landed, for the session
      // diary. Informational only: nothing in the fight reads these back.
      ...(event.attack === "ranged" || event.attack === "melee"
        ? { attack: event.attack, hit: Number(event.amount) > 0 } : {})
    });
    await redis.set(shipKey(code), next);

    return res.status(200).json({
      ship: redactShip(next, { isGm: auth.isGm, charIds: charIdsFor(dynasty, uid) }),
      rev: next.rev, patch
    });
  }

  return res.status(400).json({ error: "unknown_action" });
}
