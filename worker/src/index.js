// dirac-api: stores post-quantum backup-key claims after checking the wallet's memo on chain.
// PQ signatures are verified by every visitor's browser (too heavy for the free CPU limit here);
// this Worker checks the transaction and recomputes the Merkle root from the public keys.
import { DurableObject } from 'cloudflare:workers'

const MEMO = 'MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr'
const SCHEMES = [['falcon512', 1], ['mldsa44', 2], ['slhdsa128s', 3]]
const SIZES = { falcon512: 897, mldsa44: 1312, slhdsa128s: 32 }
const B58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/
const SIG58 = /^[1-9A-HJ-NP-Za-km-z]{64,90}$/

const cors = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET,POST,OPTIONS',
  'access-control-allow-headers': 'content-type',
}
const json = (b, s = 200, extra = {}) =>
  new Response(JSON.stringify(b), { status: s, headers: { 'content-type': 'application/json', ...cors, ...extra } })

const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0))
const hex = u => [...new Uint8Array(u)].map(b => b.toString(16).padStart(2, '0')).join('')
const sha = async (...parts) => {
  const n = parts.reduce((a, p) => a + p.length, 0), buf = new Uint8Array(n)
  let o = 0
  for (const p of parts) { buf.set(p, o); o += p.length }
  return new Uint8Array(await crypto.subtle.digest('SHA-256', buf))
}
async function rootOf(pks) {
  const L = []
  for (const [name, id] of SCHEMES) L.push(await sha(new Uint8Array([0, id]), pks[name]))
  L.push(await sha(new Uint8Array([0, 0])))
  const one = new Uint8Array([1])
  return hex(await sha(one, await sha(one, L[0], L[1]), await sha(one, L[2], L[3])))
}

async function rpc(env, method, params) {
  const r = await fetch(env.RPC, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  })
  const j = await r.json()
  if (j.error) throw new Error(j.error.message || 'rpc')
  return j.result
}

export class Dirac extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env)
    this.sql = ctx.storage.sql
    this.sql.exec(`CREATE TABLE IF NOT EXISTS claims (
      seat INTEGER PRIMARY KEY AUTOINCREMENT, wallet TEXT, tx TEXT UNIQUE, root TEXT,
      slot INTEGER, time INTEGER, body TEXT, at INTEGER)`)
    this.sql.exec(`CREATE INDEX IF NOT EXISTS cw ON claims(wallet)`)
  }
  async fetch(req) {
    const u = new URL(req.url), p = u.pathname
    if (p === '/claim' && req.method === 'POST') return this.claim(await req.json())
    if (p === '/wallet') {
      const rows = this.sql.exec(`SELECT seat,wallet,tx,root,slot,time,body FROM claims WHERE wallet=? ORDER BY seat`, u.searchParams.get('w')).toArray()
      return json({ claims: rows.map(r => ({ ...r, ...JSON.parse(r.body), body: undefined })) })
    }
    if (p === '/feed') {
      const rows = this.sql.exec(`SELECT seat,wallet,tx,root,slot,time FROM claims ORDER BY seat DESC LIMIT 60`).toArray()
      const total = this.sql.exec(`SELECT COUNT(*) n, COUNT(DISTINCT wallet) w FROM claims`).one()
      return json({ total: total.n, wallets: total.w, rows }, 200, { 'cache-control': 'public, max-age=5' })
    }
    return json({ error: 'not found' }, 404)
  }
  async claim(b) {
    const { wallet, tx } = b || {}
    if (!B58.test(wallet || '') || !SIG58.test(tx || '')) return json({ error: 'bad wallet or tx' }, 400)
    if (this.sql.exec(`SELECT 1 FROM claims WHERE tx=?`, tx).toArray().length) return json({ error: 'already recorded' }, 409)
    const pks = {}, sigs = {}
    try {
      for (const [name] of SCHEMES) {
        pks[name] = b64(b.pks[name]); sigs[name] = b64(b.sigs[name])
        if (pks[name].length !== SIZES[name]) throw 0
        if (sigs[name].length < 32 || sigs[name].length > 9000) throw 0
      }
    } catch { return json({ error: 'bad keys' }, 400) }
    const root = await rootOf(pks)
    const memo = `dirac:v1:${root}`
    let t
    for (let i = 0; i < 6; i++) {
      t = await rpc(this.env, 'getTransaction', [tx, { encoding: 'jsonParsed', commitment: 'confirmed', maxSupportedTransactionVersion: 1 }]).catch(() => null)
      if (t) break
      await new Promise(r => setTimeout(r, 1500))
    }
    if (!t) return json({ error: 'transaction not found yet, try again' }, 404)
    if (t.meta?.err) return json({ error: 'transaction failed' }, 400)
    const keys = t.transaction.message.accountKeys
    if (!keys.some(k => k.pubkey === wallet && k.signer)) return json({ error: 'wallet did not sign' }, 400)
    const ok = t.transaction.message.instructions.some(ix =>
      ix.programId === MEMO && (ix.parsed === memo || ix.parsed?.memo === memo))
    if (!ok) return json({ error: 'memo does not match these keys' }, 400)
    const body = JSON.stringify({ pks: b.pks, sigs: b.sigs })
    this.sql.exec(`INSERT INTO claims (wallet,tx,root,slot,time,body,at) VALUES (?,?,?,?,?,?,?)`,
      wallet, tx, root, t.slot, t.blockTime || 0, body, Date.now())
    const seat = this.sql.exec(`SELECT seat FROM claims WHERE tx=?`, tx).one().seat
    return json({ ok: true, seat, root, slot: t.slot, time: t.blockTime })
  }
}

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors })
    const u = new URL(req.url)
    const stub = env.DIRAC.get(env.DIRAC.idFromName('main'))
    if (u.pathname === '/api/claim' && req.method === 'POST') return stub.fetch('https://do/claim', { method: 'POST', body: await req.text() })
    if (u.pathname === '/api/feed') return stub.fetch('https://do/feed')
    const m = u.pathname.match(/^\/api\/wallet\/([1-9A-HJ-NP-Za-km-z]{32,44})$/)
    if (m) return stub.fetch('https://do/wallet?w=' + m[1])
    return json({ name: 'dirac-api', ok: true })
  },
}
