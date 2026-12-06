// Dirac v1 key set: one 24-word phrase -> Falcon-512 + ML-DSA-44 + SLH-DSA-SHA2-128s.
// Root = binary Merkle over sha256(0x00|id|pk) leaves (4th leaf empty), nodes sha256(0x01|a|b).
import { falcon512 } from '@noble/post-quantum/falcon.js'
import { ml_dsa44 } from '@noble/post-quantum/ml-dsa.js'
import { slh_dsa_sha2_128s } from '@noble/post-quantum/slh-dsa.js'
import { sha256, sha512 } from '@noble/hashes/sha2.js'
import { generateMnemonic, mnemonicToSeedSync, validateMnemonic } from '@scure/bip39'
import { wordlist } from '@scure/bip39/wordlists/english.js'

export const SCHEMES = [
  { key: 'falcon512', id: 1, name: 'Falcon-512', family: 'lattice (NTRU)', alg: falcon512, seed: 48 },
  { key: 'mldsa44', id: 2, name: 'ML-DSA-44', family: 'lattice (FIPS 204)', alg: ml_dsa44, seed: 32 },
  { key: 'slhdsa128s', id: 3, name: 'SLH-DSA-128s', family: 'hash-based (FIPS 205)', alg: slh_dsa_sha2_128s, seed: 48 },
]
const te = new TextEncoder()
const cat = (...p) => { const o = new Uint8Array(p.reduce((a, x) => a + x.length, 0)); let i = 0; for (const x of p) { o.set(x, i); i += x.length } return o }
export const hex = u => [...u].map(b => b.toString(16).padStart(2, '0')).join('')
export const toB64 = u => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s) }
export const fromB64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0))

export const newPhrase = () => generateMnemonic(wordlist, 256)
export const checkPhrase = p => validateMnemonic(p.trim().toLowerCase().split(/\s+/).join(' '), wordlist)

export function keysFrom(phrase) {
  const seed = mnemonicToSeedSync(phrase.trim().toLowerCase().split(/\s+/).join(' '), 'dirac')
  const out = {}
  for (const s of SCHEMES) {
    const sub = sha512(cat(te.encode('dirac/v1/' + s.key), seed)).slice(0, s.seed)
    out[s.key] = s.alg.keygen(sub)
  }
  return out
}

export function rootOf(pks) {
  const L = SCHEMES.map(s => sha256(cat(new Uint8Array([0, s.id]), pks[s.key])))
  L.push(sha256(new Uint8Array([0, 0])))
  const one = new Uint8Array([1])
  return hex(sha256(cat(one, sha256(cat(one, L[0], L[1])), sha256(cat(one, L[2], L[3])))))
}

export const proofMessage = (wallet, root) => te.encode(`Dirac v1\nwallet ${wallet}\nroot ${root}`)
export const memoText = root => `dirac:v1:${root}`

export function signAll(keys, msg) {
  const sigs = {}
  for (const s of SCHEMES) sigs[s.key] = s.alg.sign(msg, keys[s.key].secretKey)
  return sigs
}
export function verifyOne(key, sig, msg, pk) {
  const s = SCHEMES.find(x => x.key === key)
  try { return s.alg.verify(sig, msg, pk) } catch { return false }
}
export const fingerprint = pk => hex(sha256(pk)).slice(0, 16)
