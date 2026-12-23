// Self-check for the shared session. Run: node lib/mythwired.check.mjs
import assert from 'node:assert/strict'
import { signSession, verifySession, secret, mayEnter, sharedUser, sharedCookie, hubSignIn, safeReturn, onMythwired, TTL, COOKIE } from './mythwired.js'

const key = 'k'.repeat(32)
const who = { uid: '117', email: 'xavi@example.com', name: 'Xavi Ü' }
const token = signSession(who, { key })
assert.deepEqual(verifySession(token, { key }), who)

// nothing but our own unaltered, current token gets in
assert.equal(verifySession(token, { key: 'x'.repeat(32) }), null, 'another key')
const [body, sig] = token.split('.')
const forged = Buffer.from(JSON.stringify({ ...who, uid: '118', exp: 9e9 })).toString('base64url')
assert.equal(verifySession(`${forged}.${sig}`, { key }), null, 'a changed uid')
for (const t of [body, `${body}.`, `.${sig}`, `${token}.x`, `${body}.${sig.slice(1)}`, '', null, undefined, {}]) {
  assert.equal(verifySession(t, { key }), null)
}
const now = Date.now()
assert.ok(verifySession(token, { key, now: now + (TTL - 60) * 1000 }))
assert.equal(verifySession(token, { key, now: now + (TTL + 60) * 1000 }), null, 'out of date')

// a missing or short secret turns the whole thing off, and never signs
assert.equal(secret({}), null)
assert.equal(secret({ MYTHWIRED_SECRET: 'short' }), null)
assert.throws(() => signSession(who, { key: null }))
assert.equal(verifySession(token, { key: null }), null)

// each app's own guest list still holds
assert.ok(mayEnter('a@b.c', {}) && mayEnter('A@b.c', { OWNER_EMAIL: 'x@y.z, a@b.C' }))
assert.equal(mayEnter('a@b.c', { OWNER_EMAIL: 'x@y.z' }), false)

const req = (host, cookies = {}) => ({ headers: { host }, cookies })
process.env.MYTHWIRED_SECRET = key
delete process.env.OWNER_EMAIL
assert.deepEqual(sharedUser(req('rogue.mythwired.com', { [COOKIE]: token })), who)
process.env.OWNER_EMAIL = 'someone@else.com'
assert.equal(sharedUser(req('rogue.mythwired.com', { [COOKIE]: token })), null)
delete process.env.OWNER_EMAIL

// the cookie: out of reach of scripts, over https, and for our own domain alone
const c = sharedCookie('v', 60, req('www.mythwired.com'))
for (const part of ['HttpOnly', 'Secure', 'SameSite=Lax', 'Domain=.mythwired.com']) assert.ok(c.includes(part), part)
assert.ok(!sharedCookie('v', 60, req('localhost:3000')).includes('Domain'))

// look-alike hosts are not ours
assert.ok(onMythwired(req('dnd.mythwired.com:443')) && onMythwired(req('mythwired.com')))
for (const h of ['mythwired.com.evil.net', 'evilmythwired.com', 'shadow-run-builder.vercel.app', '']) assert.equal(onMythwired(req(h)), false, h)
assert.equal(hubSignIn(req('shadow-run-builder.vercel.app')), null, 'its own sign-in on its own address')
assert.equal(hubSignIn(req('rogue.mythwired.com')), 'https://www.mythwired.com/api/auth/google?return=https%3A%2F%2Frogue.mythwired.com%2F')
delete process.env.MYTHWIRED_SECRET
assert.equal(hubSignIn(req('rogue.mythwired.com')), null, 'nor before the secret is set')

// signing in only ever lands on one of our own pages
assert.equal(safeReturn('https://rogue.mythwired.com/#/char/a'), 'https://rogue.mythwired.com/#/char/a')
for (const u of ['https://evil.com/', 'https://mythwired.com.evil.com/', 'http://rogue.mythwired.com/', '//evil.com', 'javascript:alert(1)',
  'https://rogue.mythwired.com@evil.com/', 'https://u:p@rogue.mythwired.com/', 'https://rogue.mythwired.com:8443/', '/x', undefined, ['https://evil.com']]) {
  assert.equal(safeReturn(u), '/', String(u))
}
console.log('mythwired session ok')
