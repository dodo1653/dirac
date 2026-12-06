// Checks the key set end to end: the same phrase gives the same keys, every signature verifies, a tampered one fails,
// and the browser's root matches the Worker's (WebCrypto) root.
import assert from 'node:assert/strict'
import * as pq from '../src/pq.js'

const phrase = pq.newPhrase()
assert.ok(pq.checkPhrase(phrase), 'phrase is valid BIP-39')
const a = pq.keysFrom(phrase), b = pq.keysFrom(phrase)
const pks = Object.fromEntries(pq.SCHEMES.map((s) => [s.key, a[s.key].publicKey]))
for (const s of pq.SCHEMES) assert.deepEqual(a[s.key].publicKey, b[s.key].publicKey, `${s.name} is deterministic`)

const wallet = 'So11111111111111111111111111111111111111112'
const root = pq.rootOf(pks), msg = pq.proofMessage(wallet, root), sigs = pq.signAll(a, msg)
for (const s of pq.SCHEMES) {
  assert.ok(pq.verifyOne(s.key, sigs[s.key], msg, pks[s.key]), `${s.name} signature verifies`)
  assert.ok(!pq.verifyOne(s.key, sigs[s.key], pq.proofMessage(wallet, root.replace(/^./, root[0] === 'a' ? 'b' : 'a')), pks[s.key]), `${s.name} rejects another root`)
}

// the Worker's root, computed the way worker/src/index.js does it
const sha = async (...parts) => { const n = parts.reduce((x, p) => x + p.length, 0), buf = new Uint8Array(n); let o = 0; for (const p of parts) { buf.set(p, o); o += p.length } return new Uint8Array(await crypto.subtle.digest('SHA-256', buf)) }
const L = []; for (const s of pq.SCHEMES) L.push(await sha(new Uint8Array([0, s.id]), pks[s.key])); L.push(await sha(new Uint8Array([0, 0])))
const one = new Uint8Array([1]), wroot = Buffer.from(await sha(one, await sha(one, L[0], L[1]), await sha(one, L[2], L[3]))).toString('hex')
assert.equal(wroot, root, 'browser and Worker agree on the root')
assert.equal(pq.memoText(root), `dirac:v1:${root}`)
console.log('ok: keys, signatures and root check out', root.slice(0, 16) + '…')
