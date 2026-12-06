import { Connection, PublicKey, Transaction, TransactionInstruction } from '@solana/web3.js'
import * as pq from './pq.js'

const C = Object.assign({ api: '', rpc: 'https://solana-rpc.publicnode.com', ca: '', x: '' }, window.DIRAC || {})
const MEMO = new PublicKey('MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr')
const conn = new Connection(C.rpc, 'confirmed')
const $ = s => document.querySelector(s)
const $$ = s => [...document.querySelectorAll(s)]
const short = (a, n = 4) => a ? a.slice(0, n) + '…' + a.slice(-n) : ''
const seatNo = n => String(n).padStart(4, '0')
const grp = h => h.slice(0, 16).match(/.{4}/g).join(' ')
const sleep = ms => new Promise(r => setTimeout(r, ms))
const tick = () => new Promise(r => setTimeout(r, 20))
const ago = t => { const s = Math.max(1, Date.now() / 1000 - t); return s < 60 ? `${s | 0}s ago` : s < 3600 ? `${s / 60 | 0}m ago` : s < 86400 ? `${s / 3600 | 0}h ago` : `${s / 86400 | 0}d ago` }
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))

// ---------- links ----------
if (C.ca) { $('#caPill').textContent = '$DIRAC · ' + short(C.ca); $('#caPill').href = 'https://dexscreener.com/solana/' + C.ca }
else $('#caPill').removeAttribute('href')
if (C.ca) { $('#offCa').textContent = C.ca; $('#offCaW').hidden = false; $('#offCopy').onclick = () => navigator.clipboard.writeText(C.ca).then(() => { $('#offCopy').textContent = 'Copied'; setTimeout(() => ($('#offCopy').textContent = 'Copy'), 1500) }) }
if (C.x) $('#xLink').href = C.x; else $('#xLink').remove()

// ---------- registry countdown (Anza target) ----------
const START = Date.UTC(2026, 11, 2), END = Date.UTC(2027, 2, 31)
const segs = $('#segs'); segs.innerHTML = '<i></i>'.repeat(60)
function clock() {
  const now = Date.now(), left = Math.max(0, END - now), d = Math.floor(left / 864e5)
  const hms = new Date(left).toISOString().slice(11, 19)
  $('#cd').textContent = `${d}d ${hms}`
  $('#navDays').textContent = `Registry in ${d}d`
  const f = Math.min(60, Math.floor((now - START) / (END - START) * 60))
  ;[...segs.children].forEach((el, i) => el.className = i < f ? 'f' : i === f ? 'n' : '')
}
clock(); setInterval(clock, 1000)

// ---------- live data: tape, statement, table ----------
let seen = new Set(), last = {}
const setNum = (id, v) => { const el = $(id); if (last[id] !== undefined && last[id] !== v) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop') } last[id] = v; el.textContent = v }
function tape(rows, j) {
  const facts = [
    `<span><span class="tk">✓</span><b>${j.wallets.toLocaleString('en-US')}</b> wallets registered</span>`,
    '<span>Dec 2: NSA lists EdDSA (Solana’s signature) as not approved</span>',
    '<span>Anza: PQ key registry by Mar 31, 2027</span>',
  ]
  const items = rows.slice(0, 20).map(r => `<span><span class="tk">✓</span><b>#${r.seat}</b> ${short(r.wallet)} · 3 post-quantum keys · slot ${r.slot.toLocaleString('en-US')}${r.time ? ' · ' + ago(r.time) : ''}</span>`)
  const all = [facts[0], ...items, facts[1], facts[2]].join('')
  $('#tape').innerHTML = all + all
}
async function loadFeed() {
  try {
    const j = await (await fetch(`${C.api}/api/feed`)).json()
    const rows = j.rows || []
    tape(rows, j)
    setNum('#sWallets', j.wallets.toLocaleString('en-US'))
    setNum('#sKeys', (j.wallets * 3).toLocaleString('en-US'))
    setNum('#sRegs', j.total.toLocaleString('en-US'))
    setNum('#sSlot', rows[0] ? rows[0].slot.toLocaleString('en-US') : '—')
    setNum('#sLast', rows[0]?.time ? ago(rows[0].time) : '—')
    if (!rows.length) return
    const first = !seen.size
    $('#feed').innerHTML = rows.map(r => `<a class="tr${!first && !seen.has(r.tx) ? ' fresh' : ''}" href="/w/${r.wallet}">
      <span class="n">#${r.seat}</span><span>${short(r.wallet, 5)}</span><span>${r.root.slice(0, 10)}…${r.root.slice(-6)}</span>
      <span>${r.slot.toLocaleString('en-US')}</span><span>${r.time ? ago(r.time) : ''}</span><span class="v">Verify →</span></a>`).join('')
    rows.forEach(r => seen.add(r.tx))
  } catch {}
}

// ---------- routing ----------
function route() {
  const m = location.pathname.match(/^\/w\/([1-9A-HJ-NP-Za-km-z]{32,44})/)
  $('#home').hidden = !!m; $('#wpage').hidden = !m
  if (m) { window.scrollTo(0, 0); walletPage(m[1]) }
}
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="/w/"]')
  if (a && !e.metaKey && !e.ctrlKey) { e.preventDefault(); history.pushState(0, '', a.getAttribute('href')); route() }
})
window.addEventListener('popstate', route)
$('#checkForm').addEventListener('submit', e => {
  e.preventDefault()
  const v = $('#checkIn').value.trim()
  try { new PublicKey(v) } catch { $('#checkIn').value = ''; $('#checkIn').placeholder = 'That is not a Solana address'; return }
  history.pushState(0, '', '/w/' + v); route()
})

// ---------- wallet page: everything verified here, in the browser ----------
function checkRow(label) {
  const d = document.createElement('div'); d.innerHTML = `<i></i><span>${label}</span><span class="mono"></span>`
  return { el: d, set(ok, note = '') { d.querySelector('i').className = ok ? 'ok' : 'no'; d.querySelector('.mono').textContent = note } }
}
// how long this wallet's public key has been on chain, and how much SOL sits behind it
async function rpcCall(method, params) {
  const r = await (await fetch(C.rpc, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) })).json()
  if (r.error) throw new Error(r.error.message)
  return r.result
}
async function exposure(w, registered) {
  const el = document.createElement('div'); el.className = 'expo'; $('#wClaims').before(el)
  el.innerHTML = '<div class="eh"><i class="' + (registered ? 'ok' : '') + '"></i>Quantum exposure</div>'
    + '<div class="er"><div><span>Public key on chain since</span><b class="xs">…</b></div><div><span>SOL behind one Ed25519 key</span><b class="xb">…</b></div>'
    + '<div><span>Post-quantum backup key</span><b class="' + (registered ? 'good' : 'bad') + '">' + (registered ? 'Registered' : 'None') + '</b></div></div>'
    + '<div class="ea">' + (registered ? '' : '<a class="b dark" href="/#register">Register this wallet</a>') + '<a class="b line xshare" target="_blank" rel="noopener">Post on X</a></div>'
  let sol = 0, usd = null, since = null, more = false
  const [bal, price] = await Promise.all([
    rpcCall('getBalance', [w]).catch(() => null),
    fetch('https://api.coinbase.com/v2/prices/SOL-USD/spot').then((r) => r.json()).then((j) => +j.data.amount).catch(() => null),
  ])
  if (bal) { sol = bal.value / 1e9; usd = price ? sol * price : null }
  el.querySelector('.xb').textContent = bal ? sol.toLocaleString('en-US', { maximumFractionDigits: sol < 10 ? 3 : 0 }) + ' SOL' + (usd != null ? ' · $' + Math.round(usd).toLocaleString('en-US') : '') : '—'
  let before; more = true                                // exact only once the scan reaches the first transaction
  for (let i = 0; i < 15; i++) {
    const page = await rpcCall('getSignaturesForAddress', [w, { limit: 1000, ...(before ? { before } : {}) }]).catch(() => null)
    if (!page) break
    if (!page.length) { more = false; break }
    const last = page[page.length - 1]; if (last.blockTime) since = last.blockTime; before = last.signature
    if (page.length < 1000) { more = false; break }
  }
  const d = since ? new Date(since * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : null
  el.querySelector('.xs').textContent = d ? (more ? 'before ' + d : d) : 'no activity yet'
  const txt = registered
    ? 'My Solana wallet now has a post-quantum backup key, linked on chain before Q-day.\n\nCheck yours: usedirac.vercel.app/w/' + w
    : "My Solana wallet's public key has been on chain since " + (d || 'its first transaction') + (bal ? ', with ' + sol.toLocaleString('en-US', { maximumFractionDigits: 2 }) + ' SOL behind one Ed25519 key' : '') + '. No quantum-safe backup yet.\n\nCheck yours: usedirac.vercel.app/w/' + w
  el.querySelector('.xshare').href = 'https://x.com/intent/tweet?text=' + encodeURIComponent(txt)
}
async function walletPage(w) {
  $('#wAddr').textContent = w; $('#wSub').textContent = 'Checking…'; $('#wClaims').innerHTML = ''; document.querySelectorAll('.expo').forEach((x) => x.remove())
  let j
  try { j = await (await fetch(`${C.api}/api/wallet/${w}`)).json() } catch { $('#wSub').textContent = 'Could not reach the Dirac API.'; return }
  const claims = j.claims || []
  exposure(w, claims.length > 0)
  if (!claims.length) {
    $('#wSub').textContent = 'No backup key registered.'
    $('#wClaims').innerHTML = `<div class="wnone"><p><b>This wallet has no post-quantum backup key on Dirac.</b></p><p class="muted">Its address is its Ed25519 public key. If Ed25519 is broken, nothing on chain shows who owned it first.</p><a class="b dark big" href="/#register">Register this wallet</a></div>`
    return
  }
  $('#wSub').textContent = `Backup key registered on ${new Date(claims[0].time * 1000).toUTCString().replace(' GMT', ' UTC')}.${claims.length > 1 ? ' ' + claims.length + ' registrations.' : ''}`
  for (const c of claims) {
    const box = document.createElement('div'); box.className = 'claim'
    const pks = Object.fromEntries(pq.SCHEMES.map(s => [s.key, pq.fromB64(c.pks[s.key])]))
    const fp = k => grp(pq.fingerprint(pks[k]))
    box.innerHTML = `<div class="checks"></div>
      <div class="rec"><div class="top"><img class="lg md" src="/mark-96.png" alt=""><b>Dirac record</b><em>#${c.seat}</em></div>
        <div class="kv"><span>Wallet</span><b>${short(w, 6)}</b></div><div class="kv"><span>Falcon-512</span><b>${fp('falcon512')}</b></div><div class="kv"><span>ML-DSA-44</span><b>${fp('mldsa44')}</b></div>
        <div class="kv"><span>SLH-DSA-128s</span><b>${fp('slhdsa128s')}</b></div><div class="kv"><span>Root</span><b>${c.root.slice(0, 8)}…${c.root.slice(-8)}</b></div><div class="kv"><span>Slot</span><b>${c.slot.toLocaleString('en-US')}</b></div></div>`
    const ch = box.querySelector('.checks')
    const rows = {
      tx: checkRow('Memo signed by this wallet, on chain'),
      root: checkRow('Root rebuilt from the three public keys'),
      falcon512: checkRow('Falcon-512 signature'),
      mldsa44: checkRow('ML-DSA-44 signature'),
      slhdsa128s: checkRow('SLH-DSA-128s signature'),
    }
    Object.values(rows).forEach(r => ch.append(r.el))
    await tick()
    const root = pq.rootOf(pks)
    rows.root.set(root === c.root, root.slice(0, 16) + '…')
    const msg = pq.proofMessage(w, c.root)
    for (const s of pq.SCHEMES) { await tick(); rows[s.key].set(pq.verifyOne(s.key, pq.fromB64(c.sigs[s.key]), msg, pks[s.key]), s.family) }
    try {
      const r = await (await fetch(C.rpc, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getTransaction', params: [c.tx, { encoding: 'jsonParsed', commitment: 'confirmed', maxSupportedTransactionVersion: 1 }] }) })).json()
      const t = r.result
      const signed = t.transaction.message.accountKeys.some(k => k.pubkey === w && k.signer)
      const memo = t.transaction.message.instructions.some(ix => ix.programId === MEMO.toBase58() && (ix.parsed === pq.memoText(root) || ix.parsed?.memo === pq.memoText(root)))
      rows.tx.set(!t.meta.err && signed && memo, `slot ${t.slot.toLocaleString('en-US')} · ${short(c.tx, 6)}`)
      rows.tx.el.querySelector('.mono').innerHTML = `<a href="https://solscan.io/tx/${esc(c.tx)}" target="_blank" rel="noopener">slot ${t.slot.toLocaleString('en-US')} ↗</a>`
    } catch { rows.tx.set(false, 'could not read the transaction') }
  }
}

// ---------- boarding ----------
const S = { wallet: null, prov: null, phrase: null, keys: null, root: null, sigs: null, q: [] }
function step(n) {
  $$('.pv').forEach(p => p.hidden = +p.dataset.p !== n)
  $('#steps > div').forEach(li => { const s = +li.dataset.s; li.className = s < n ? 'ok' : s === n ? 'on' : '' })
}
const provider = () => window.phantom?.solana || window.solflare || window.backpack || window.solana

$('#connect').onclick = async () => {
  const p = provider()
  if (!p) { $('#e1').innerHTML = 'No Solana wallet found. Open this page in Phantom, Solflare or Backpack.'; return }
  try {
    const r = await p.connect()
    S.prov = p; S.wallet = (r?.publicKey || p.publicKey).toString()
    $('#connect').textContent = 'Connected · ' + short(S.wallet)
    showPhrase(); step(2)
  } catch (e) { $('#e1').textContent = e?.message || 'Connection refused.' }
}

function showPhrase() {
  S.phrase = pq.newPhrase()
  const w = S.phrase.split(' ')
  $('#words').innerHTML = w.map(x => `<span>${x}</span>`).join('')
  $('#words').classList.remove('show')
  $('#words').onclick = () => $('#words').classList.add('show')
  $('#words').title = 'Click to reveal'
  const a = 1 + (crypto.getRandomValues(new Uint8Array(1))[0] % 12), b = 13 + (crypto.getRandomValues(new Uint8Array(1))[0] % 12)
  S.q = [a, b]; $('#q1n').textContent = a; $('#q2n').textContent = b
  $('#q1').placeholder = 'word ' + a; $('#q2').placeholder = 'word ' + b
}
$('#copyWords').onclick = async () => { $('#words').classList.add('show'); await navigator.clipboard.writeText(S.phrase).catch(() => {}); $('#copyWords').textContent = 'Copied' }
$('#saveWords').onclick = () => {
  $('#words').classList.add('show')
  const txt = `DIRAC PHRASE (post-quantum backup keys)\nWallet: ${S.wallet}\n\n${S.phrase.split(' ').map((w, i) => `${String(i + 1).padStart(2)}. ${w}`).join('\n')}\n\nThis is NOT your wallet's seed phrase. Keep it offline.\nhttps://usedirac.vercel.app\n`
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'text/plain' })); a.download = `dirac-${S.wallet.slice(0, 6)}.txt`; a.click()
}
$('#haveWords').onclick = () => { $('#restore').hidden = false; $('#confirm').hidden = true; $('#words').hidden = true; $('#haveWords').hidden = true; $('#copyWords').hidden = $('#saveWords').hidden = true }

$('#toKeys').onclick = async () => {
  $('#e2').textContent = ''
  if (!$('#restore').hidden) {
    const p = $('#restoreIn').value.trim().toLowerCase().split(/\s+/).join(' ')
    if (!pq.checkPhrase(p)) { $('#e2').textContent = 'That is not a valid 24-word phrase.'; return }
    S.phrase = p
  } else {
    const w = S.phrase.split(' ')
    if ($('#q1').value.trim().toLowerCase() !== w[S.q[0] - 1] || $('#q2').value.trim().toLowerCase() !== w[S.q[1] - 1]) { $('#e2').textContent = 'Those words don\'t match. Check what you wrote down.'; return }
  }
  step(3); await makeKeys()
}

async function makeKeys() {
  const g = $('#gen'); g.innerHTML = ''
  const rows = {}
  for (const s of pq.SCHEMES) { const d = document.createElement('div'); d.innerHTML = `<i></i><b>${s.name}</b><span class="muted">${s.family}</span><span class="mono">…</span>`; g.append(d); rows[s.key] = d }
  await tick()
  S.keys = {}
  const t0 = performance.now()
  const all = pq.keysFrom(S.phrase)
  const pks = {}
  for (const s of pq.SCHEMES) { S.keys[s.key] = all[s.key]; pks[s.key] = all[s.key].publicKey }
  S.root = pq.rootOf(pks)
  const msg = pq.proofMessage(S.wallet, S.root)
  S.sigs = {}
  for (const s of pq.SCHEMES) {
    await tick()
    S.sigs[s.key] = s.alg.sign(msg, all[s.key].secretKey)
    const ok = pq.verifyOne(s.key, S.sigs[s.key], msg, pks[s.key])
    rows[s.key].querySelector('i').className = ok ? 'ok' : 'no'
    rows[s.key].querySelector('.mono').textContent = grp(pq.fingerprint(pks[s.key]))
  }
  $('#rootV').textContent = S.root; $('#rootBox').hidden = false; $('#toSign').hidden = false
  console.log('[dirac] keys + signatures in', Math.round(performance.now() - t0), 'ms')
}
$('#toSign').onclick = () => { $('#memoV').textContent = pq.memoText(S.root); step(4) }

$('#send').onclick = async () => {
  $('#e4').textContent = ''; $('#send').disabled = true
  const log = $('#sendLog'); log.innerHTML = ''
  const line = t => { const d = document.createElement('div'); d.innerHTML = `<i></i><span>${t}</span><span class="mono"></span>`; log.append(d); return { ok(n = '') { d.querySelector('i').className = 'ok'; d.querySelector('.mono').textContent = n }, no() { d.querySelector('i').className = 'no' } } }
  let L = line('Waiting for your wallet')
  try {
    const wallet = new PublicKey(S.wallet)
    const tx = new Transaction().add(new TransactionInstruction({ programId: MEMO, keys: [{ pubkey: wallet, isSigner: true, isWritable: false }], data: new TextEncoder().encode(pq.memoText(S.root)) }))
    tx.feePayer = wallet
    const { blockhash, lastValidBlockHeight } = await conn.getLatestBlockhash('confirmed')
    tx.recentBlockhash = blockhash
    let sig
    if (S.prov.signAndSendTransaction) { const r = await S.prov.signAndSendTransaction(tx); sig = r.signature || r }
    else { const signed = await S.prov.signTransaction(tx); sig = await conn.sendRawTransaction(signed.serialize()) }
    if (typeof sig !== 'string') { const { default: bs58 } = await import('bs58'); sig = bs58.encode(sig) }
    L.ok(short(sig, 6)); L = line('Confirming on Solana')
    await conn.confirmTransaction({ signature: sig, blockhash, lastValidBlockHeight }, 'confirmed')
    L.ok(); L = line('Recording your keys')
    const body = { wallet: S.wallet, tx: sig, pks: {}, sigs: {} }
    for (const s of pq.SCHEMES) { body.pks[s.key] = pq.toB64(S.keys[s.key].publicKey); body.sigs[s.key] = pq.toB64(S.sigs[s.key]) }
    let j
    for (let i = 0; i < 4; i++) {
      j = await (await fetch(`${C.api}/api/claim`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })).json()
      if (j.ok || !/not found/.test(j.error || '')) break
      await sleep(2500)
    }
    if (!j.ok) throw new Error(j.error || 'Could not record it')
    L.ok('#' + j.seat)
    S.keys = null // drop secret keys from memory
    $('#p4h').textContent = `Registered. Record #${j.seat}.`
    $('#send').hidden = true; $('#done').hidden = false
    $('#myPass').href = '/w/' + S.wallet
    const text = `I registered a quantum-safe backup key for my Solana wallet.\n\nFalcon-512, ML-DSA-44 and SLH-DSA keys, linked to my wallet on Solana before quantum computers can fake its signature.\n\nusedirac.vercel.app/w/${S.wallet}`
    $('#sharePass').href = 'https://x.com/intent/tweet?text=' + encodeURIComponent(text)
    loadFeed()
  } catch (e) {
    L.no(); $('#e4').textContent = e?.message || String(e); $('#send').disabled = false
  }
}

// ---------- go ----------
route()
loadFeed()
$('#navConnect').onclick = () => { location.hash = 'register'; $('#connect').click() }
setInterval(loadFeed, 12000)
