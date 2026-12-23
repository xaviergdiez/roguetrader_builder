/* ONE SIGN-IN FOR EVERY MYTHWIRED APP.

   This file is the same, byte for byte, in every app that takes part. Change it
   in one and copy it to the others.

   Signing in happens in one place, www.mythwired.com. It leaves a cookie on
   .mythwired.com, so rogue., shadowrun. and dnd.mythwired.com are all sent it. The
   cookie says who you are and is signed with MYTHWIRED_SECRET, which every app holds:
   an app can check it without asking anyone, and nobody can write their own.

   The uid is Google's `sub`, which is the same for one person in every app, and is what
   each app has always filed characters under. So nothing had to move: each app keeps
   its own database, and finds its own characters under the same uid.

   An app with no MYTHWIRED_SECRET behaves exactly as it did before this file existed.
   So does one opened on its vercel.app address, which the cookie is never sent to. */
import crypto from "node:crypto";

export const COOKIE = "mw_session";
export const HUB = "https://www.mythwired.com";
export const TTL = 60 * 60 * 24 * 30; // 30 days
const DOMAIN = "mythwired.com";

// Short secrets are refused rather than used: this one is the whole lock.
export function secret(env = process.env) {
  const s = String(env.MYTHWIRED_SECRET || "").trim();
  return s.length >= 32 ? s : null;
}

const hostOf = (req) => String(req?.headers?.host || "").toLowerCase().split(":")[0];
export const isMythwiredHost = (host) => host === DOMAIN || host.endsWith("." + DOMAIN);
export const onMythwired = (req) => isMythwiredHost(hostOf(req));

const mac = (body, key) => crypto.createHmac("sha256", key).update(body).digest("base64url");

export function signSession({ uid, email, name }, { key = secret(), now = Date.now() } = {}) {
  if (!key) throw new Error("MYTHWIRED_SECRET is missing or shorter than 32 characters");
  const body = Buffer.from(JSON.stringify({
    uid, email, name: name || "", exp: Math.floor(now / 1000) + TTL,
  })).toString("base64url");
  return `${body}.${mac(body, key)}`;
}

// The person in the token, or null for anything unsigned, altered or out of date.
export function verifySession(token, { key = secret(), now = Date.now() } = {}) {
  if (!key || typeof token !== "string") return null;
  const [body, sig, extra] = token.split(".");
  if (!body || !sig || extra !== undefined) return null;
  const want = Buffer.from(mac(body, key));
  const got = Buffer.from(sig);
  if (want.length !== got.length || !crypto.timingSafeEqual(want, got)) return null;
  try {
    const p = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (typeof p.uid !== "string" || !p.uid || typeof p.email !== "string") return null;
    if (!(p.exp > now / 1000)) return null;
    return { uid: p.uid, email: p.email, name: p.name || "" };
  } catch {
    return null;
  }
}

// OWNER_EMAIL is each app's own guest list: one address, several with commas, or blank
// for anyone. A shared session has to pass it like any other sign-in.
export function mayEnter(email, env = process.env) {
  const list = String(env.OWNER_EMAIL || "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  return !list.length || list.includes(String(email).toLowerCase());
}

// The person signed in to Mythwired, as far as this app is concerned.
export function sharedUser(req) {
  const who = verifySession(req?.cookies?.[COOKIE]);
  return who && mayEnter(who.email) ? who : null;
}

export function sharedCookie(value, maxAge, req) {
  return [
    `${COOKIE}=${value}`, "HttpOnly", "Path=/", "SameSite=Lax", `Max-Age=${maxAge}`,
    // On localhost or a preview address the cookie stays on that one host.
    ...(onMythwired(req) ? [`Domain=.${DOMAIN}`, "Secure"] : process.env.VERCEL ? ["Secure"] : []),
  ].join("; ");
}

export function addCookie(res, cookie) {
  const prev = res.getHeader("Set-Cookie");
  res.setHeader("Set-Cookie", prev ? [].concat(prev, cookie) : cookie);
}

// Signing out of one is signing out of all.
export const clearShared = (req, res) => addCookie(res, sharedCookie("", 0, req));

// Where an app sends someone to sign in, or null to use its own Google sign-in.
export function hubSignIn(req) {
  return secret() && onMythwired(req)
    ? `${HUB}/api/auth/google?return=${encodeURIComponent(`https://${hostOf(req)}/`)}`
    : null;
}

// Where to go after signing in: one of our own https addresses, or home. Anything else
// would let a stranger's link sign you in here and land you on their page.
export function safeReturn(value) {
  try {
    const u = new URL(String(value));
    if (u.protocol === "https:" && !u.port && !u.username && !u.password && isMythwiredHost(u.hostname)) return u.toString();
  } catch { /* not an address */ }
  return "/";
}
