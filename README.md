<p align="center"><img src="banner.png" alt="Dirac" width="100%"></p>

# Dirac

**Post-quantum backup keys for Solana wallets.**

Every Solana address is an Ed25519 public key. A large enough quantum computer running Shor's algorithm can turn that public key into the private key. Solana's fix is a registry that links each wallet to post-quantum backup keys ([Anza's plan](https://www.anza.xyz/blog/solanas-post-quantum-path-in-the-ai-era), target March 31, 2027), but a backup key only proves the wallet is yours if it was linked **before** quantum computers can fake your signature.

Dirac makes that link today: three post-quantum keys made in your browser, their 32-byte Merkle root signed onto Solana by your wallet in one memo, with a slot timestamp anyone can verify.

**Official CA:** `353eTdsUMEnnkd1hpBio7G6HhSfeWK7f3EPS3ynvDRAC` ($DIRAC, Solana)

- Site: https://usedirac.vercel.app
- Docs: https://usedirac.vercel.app/docs
- API: https://dirac-api.trenchcounty.workers.dev

## How it works

1. **A new 24-word phrase** (BIP-39, 256 bits) is generated in the browser. It is not your wallet's seed phrase and never leaves the page.
2. **Three keys** are derived from it, one per post-quantum family:

   | Scheme | Family | Public key | Signature |
   |---|---|---|---|
   | Falcon-512 | lattice (NTRU) | 897 B | ~654 B |
   | ML-DSA-44 | lattice, FIPS 204 | 1,312 B | 2,420 B |
   | SLH-DSA-SHA2-128s | hash-based, FIPS 205 | 32 B | 7,856 B |

3. **Each key signs** `Dirac v1\nwallet <address>\nroot <root>`, so nobody can reuse the keys for another wallet.
4. **Your wallet signs one memo**, `dirac:v1:<root>`, through the Memo program (`MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr`) with the wallet as a required signer. The slot is the timestamp.
5. **The API records** the public keys and signatures after checking the transaction on chain. Anyone can then verify the whole record in their browser.

## Spec

```
seed       = BIP39.mnemonicToSeed(phrase, passphrase = "dirac")            // 64 bytes
sub(n, k)  = SHA-512("dirac/v1/" + n || seed)[0..k]
falcon512  = Falcon512.keygen(sub("falcon512", 48))
mldsa44    = ML_DSA_44.keygen(sub("mldsa44", 32))
slhdsa128s = SLH_DSA_SHA2_128s.keygen(sub("slhdsa128s", 48))

leaf(id, pk) = SHA-256(0x00 || id || pk)          // id: 1 falcon512, 2 mldsa44, 3 slhdsa128s
empty        = SHA-256(0x00 || 0x00)
node(a, b)   = SHA-256(0x01 || a || b)
root         = node(node(leaf(1), leaf(2)), node(leaf(3), empty))

memo         = "dirac:v1:" + hex(root)
```

Falcon key generation is implementation-specific: the same seed gives the same Falcon key in [noble-post-quantum](https://github.com/paulmillr/noble-post-quantum), but other libraries may differ. Registered public keys are stored, so verification never depends on it.

## Verify a wallet yourself

```sh
curl https://dirac-api.trenchcounty.workers.dev/api/wallet/<address>
# { claims: [ { seat, tx, root, slot, time, pks: {...}, sigs: {...} } ] }   keys and signatures are base64
```

Then, with any Solana RPC and any post-quantum library:

1. `getTransaction(tx, { encoding: "jsonParsed", maxSupportedTransactionVersion: 1 })`: the wallet signed it, it succeeded, and the memo equals `dirac:v1:<root>`.
2. Rebuild the root from the three public keys (spec above).
3. Verify each signature over `Dirac v1\nwallet <address>\nroot <root>`.

The site's `/w/<address>` page runs exactly these checks in the browser.

## Repository

| Path | What |
|---|---|
| `src/pq.js` | Key derivation, Merkle root, signing and verification |
| `src/app.js` | The site's app: register flow, wallet checks, live feed |
| `worker/` | Cloudflare Worker + Durable Object (SQLite): checks the memo on chain, stores claims |
| `site/` | The static site (built `app.js`), docs at `site/docs` |
| `test/` | `npm test`: determinism, signatures, tamper check, browser/Worker root parity |

```sh
npm install
npm test          # key set end to end
npm run build     # bundles src/app.js into site/assets/app.js
cd worker && npx wrangler deploy
```

## Limits

- Dirac is **not** the official Solana registry and nobody is obliged to honour it. It is public, timestamped evidence that a wallet named these keys first. Register with the official registry too when it opens.
- It does not protect funds today: the wallet is still secured by Ed25519 until Solana switches schemes.
- It never holds or moves funds. One memo transaction, one network fee.
- A lost phrase cannot be recovered.
- Research-grade software, not audited.

## License

MIT
