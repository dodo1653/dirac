window.DOCS = {
  brand: 'Dirac',
  logo: '/icon.png',
  home: '/',
  accent: '#9a86ff',
  hot: '#ff6b8b',
  nav: [
    { label: 'Register', href: '/#register' },
    { label: 'Check', href: '/#check' },
    { label: 'Docs', href: '/docs', docs: true },
    { label: 'GitHub', href: 'https://github.com/dodo1653/dirac' },
  ],
  footer: 'Dirac / Quantum-safe backup keys / Documentation',
  done: { label: 'Register your wallet', href: '/#register' },
  searchHint: ['quantum', 'phrase', 'registry', 'verify'],
  overview: {
    kicker: 'Dirac / Field notes',
    title: 'How Dirac works',
    summary: 'Dirac is named after Paul Dirac, one of the founders of quantum mechanics. Quantum computers threaten every Solana wallet, because every Solana address is a public key. These pages explain the problem, Solana\'s planned fix, and exactly what Dirac records on chain, how to verify it, and what it does not do.',
  },
  pages: [
    {
      slug: 'the-problem', title: 'The problem', kicker: 'Start here',
      summary: 'Every Solana wallet is protected by one Ed25519 key, and its public half is the address everyone can see.',
      sections: [
        { id: 'address-is-key', heading: 'Your address is your public key', blocks: [
          { p: 'A Solana wallet is an **Ed25519** key pair. The private key signs transactions. The public key is the wallet address itself: the 32 bytes you share to receive funds are the exact bytes a signature is checked against.' },
          { p: 'That is fine against ordinary computers. Turning an Ed25519 public key back into its private key is the elliptic-curve discrete logarithm problem, and no classical computer can solve it at this size.' },
        ]},
        { id: 'what-a-quantum-computer-does', heading: 'What a quantum computer changes', blocks: [
          { p: 'Shor\'s algorithm, run on a large enough fault-tolerant quantum computer, solves the discrete logarithm problem efficiently. Given any Solana address, it would return the private key. Whoever holds that key can sign anything the owner can: transfers, approvals, closing accounts.' },
          { terms: [
            ['Bitcoin', 'Most addresses are hashes of a public key. The key only becomes visible once coins are spent from it, so unspent, unused addresses have some cover.'],
            ['Ethereum', 'Addresses are hashes too, but every account that has ever sent a transaction has revealed its public key on chain.'],
            ['Solana', 'No hash. The address is the public key, so every wallet is exposed from the day it is created.'],
          ]},
          { note: 'Nobody has demonstrated this against a real key today. The concern is the timeline: on Dec 2, 2026 the NSA advisory "Immediate Actions to Push Toward Post-Quantum" listed EdDSA among algorithms not approved under CNSA 2.0.', tone: 'ac', title: 'Where things stand' },
        ]},
        { id: 'why-timing', heading: 'Why timing matters', blocks: [
          { p: 'The fix for any chain is a second, quantum-safe key per wallet. But a backup key only helps if it is clear the real owner added it. Once Ed25519 can be broken, an attacker can sign "my backup key is X" just as easily as the owner can, and the chain cannot tell them apart.' },
          { p: 'So the only backup key that proves ownership is one linked **before** Ed25519 falls, with a timestamp anyone can check. That is the gap Dirac fills.' },
        ]},
      ],
    },
    {
      slug: 'solanas-plan', title: 'Solana\'s plan', kicker: 'The official fix',
      summary: 'Anza is building a post-quantum key registry for Solana, targeted for March 31, 2027.',
      sections: [
        { id: 'the-registry', heading: 'The PQ key registry', blocks: [
          { p: 'Anza, the team behind Solana\'s Agave validator, has published a plan for a native registry program. Each wallet links its current Ed25519 key to a **32-byte Merkle root** of one or more post-quantum public keys.' },
          { flow: [
            ['Today: wallets register a root', 'The Ed25519 key signs the registration while it is still safe.'],
            ['If Ed25519 is broken', 'The network can switch signature schemes, in the worst case after a coordinated halt.'],
            ['After the switch', 'The registry tells the network which post-quantum key controls each wallet.'],
          ]},
          { p: 'Reported schemes include Falcon-512 and Dilithium2 (ML-DSA-44), plus hash-based options. Anza\'s private test cluster ran Falcon-512 signatures at about 18,400 transactions per second. Read the source: [Anza\'s post](https://www.anza.xyz/blog/solanas-post-quantum-path-in-the-ai-era).' },
        ]},
        { id: 'quantumglow', heading: 'Quantumglow covers consensus, not wallets', blocks: [
          { p: 'On Dec 6, 2026 @solana introduced [Quantumglow](https://x.com/solana/status/2129469218186010899): a proposed adaptation of Alpenglow, Solana\x27s new consensus, so validator votes stay safe from quantum computers while finality stays fast.' },
          { p: 'That protects the network\x27s agreement on blocks. It does not give your wallet a backup key. Wallets are what the key registry above is for, and that is what Dirac records today.' },
        ]},
        { id: 'the-gap', heading: 'The gap before it opens', blocks: [
          { p: 'Until the registry ships, there is no official place to link a backup key. Dirac records the same thing in the same shape, a Merkle root of post-quantum keys signed by your wallet, using Solana\'s Memo program, which exists today.' },
          { note: 'Dirac is not the official registry and nobody is obliged to honour it. It is public, timestamped evidence that your wallet named these keys first. When the official registry opens, register there as well.', tone: 'hot', title: 'Important' },
        ]},
      ],
    },
    {
      slug: 'the-keys', title: 'The three keys', kicker: 'Cryptography',
      summary: 'Dirac gives every wallet three post-quantum keys from three different families, so one broken scheme does not leave you exposed.',
      sections: [
        { id: 'schemes', heading: 'The schemes', blocks: [
          { terms: [
            ['Falcon-512', 'Lattice-based (NTRU). Small signatures. The scheme Anza used for its post-quantum test network.'],
            ['ML-DSA-44', 'Lattice-based (module lattices). NIST FIPS 204, the standardised version of Dilithium2.'],
            ['SLH-DSA-128s', 'Hash-based (FIPS 205, SPHINCS+). Its security rests only on SHA-256, the most conservative assumption available.'],
          ]},
        ]},
        { id: 'sizes', heading: 'Sizes', blocks: [
          { table: { head: ['Scheme', 'Public key', 'Signature', 'Family'], rows: [
            ['Falcon-512', '897 bytes', '~654 bytes', 'Lattice'],
            ['ML-DSA-44', '1,312 bytes', '2,420 bytes', 'Lattice'],
            ['SLH-DSA-SHA2-128s', '32 bytes', '7,856 bytes', 'Hash'],
          ], mono: [1, 2] } },
          { p: 'All three are implemented with [noble-post-quantum](https://github.com/paulmillr/noble-post-quantum), an open-source, dependency-free JavaScript library. Making all three keys and signing takes about 1.5 seconds in a browser; most of that is SLH-DSA.' },
        ]},
        { id: 'why-three', heading: 'Why three', blocks: [
          { list: [
            'Two lattice schemes cover the options Solana is most likely to adopt.',
            'One hash-based scheme covers the case where lattice cryptography itself turns out weaker than expected.',
            'All three go into one root, so registering them costs the same as registering one.',
          ]},
        ]},
      ],
    },
    {
      slug: 'your-phrase', title: 'Your Dirac phrase', kicker: 'Key handling',
      summary: 'Your post-quantum keys come from a new 24-word phrase made in your browser. It is not your wallet\'s seed phrase.',
      sections: [
        { id: 'why-a-new-phrase', heading: 'Why a new phrase', blocks: [
          { p: 'Deriving post-quantum keys from your wallet\'s seed phrase would mean typing that seed into a website. No website should ever ask for it, so Dirac never does. It makes a fresh 24-word BIP-39 phrase (256 bits of randomness from your browser\'s crypto API) instead.' },
          { note: 'The phrase and the secret keys never leave your browser. The Dirac API only ever receives public keys and signatures.', tone: 'ac', title: 'Stays local' },
        ]},
        { id: 'derivation', heading: 'How keys are derived', blocks: [
          { p: 'The same phrase always produces the same three keys, so you can rebuild them any time:' },
          { code: `seed = BIP39.mnemonicToSeed(phrase, passphrase = "dirac")   // 64 bytes
sub(name, n) = SHA-512("dirac/v1/" + name || seed)[0..n]

falcon512   = Falcon512.keygen(sub("falcon512", 48))
mldsa44     = ML_DSA_44.keygen(sub("mldsa44", 32))
slhdsa128s  = SLH_DSA_SHA2_128s.keygen(sub("slhdsa128s", 48))`, lang: 'spec' },
          { note: 'Falcon key generation is implementation-specific: the same seed gives the same key in noble-post-quantum, but other libraries may produce a different Falcon key. Your registered public keys are stored, so verification never depends on this.', tone: 'hot', title: 'Falcon note' },
        ]},
        { id: 'keeping-it', heading: 'Keeping it safe', blocks: [
          { list: [
            'Write it down on paper or download the .txt and move it offline.',
            'Anyone with the phrase can sign as your post-quantum key. Treat it like a seed phrase.',
            'If you lose it, nobody can recover it. You can register a new phrase; your first registration stays the earliest record.',
          ]},
        ]},
      ],
    },
    {
      slug: 'registering', title: 'Registering a wallet', kicker: 'Step by step',
      summary: 'One memo transaction links your wallet to your keys. It costs one network fee and moves no funds.',
      sections: [
        { id: 'steps', heading: 'The steps', blocks: [
          { flow: [
            ['Connect your wallet', 'Phantom, Solflare or Backpack. Dirac reads your address only.'],
            ['Save your Dirac phrase', 'Confirm two of the 24 words to continue.'],
            ['Make keys', 'Your browser derives the three keys, builds the root and has each key sign a note naming your wallet.'],
            ['Sign on Solana', 'Your wallet signs one Memo program instruction containing the root.'],
            ['Recorded', 'The API checks the transaction on chain and stores your public keys and signatures.'],
          ]},
        ]},
        { id: 'the-memo', heading: 'What your wallet signs', blocks: [
          { p: 'The transaction has a single instruction to the Memo program (`MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr`) with your wallet as a required signer. The memo text is:' },
          { code: 'dirac:v1:<root as 64 hex characters>', lang: 'memo' },
          { p: 'Because your wallet is a signer of that instruction, the Memo program itself checks your Ed25519 signature. The slot the transaction lands in is your timestamp.' },
        ]},
        { id: 'proof-of-possession', heading: 'Why each key signs too', blocks: [
          { p: 'Each post-quantum key signs this exact message:' },
          { code: 'Dirac v1\nwallet <your address>\nroot <root hex>', lang: 'text' },
          { p: 'This proves the keys belong to whoever registered them for this wallet. Nobody can copy someone else\'s public keys into their own registration, because they cannot produce these signatures.' },
        ]},
        { id: 'cost', heading: 'Cost', blocks: [
          { table: { head: ['Item', 'Cost'], rows: [
            ['Network fee', '0.000005 SOL'],
            ['Dirac fee', 'None'],
            ['Funds moved', 'None'],
          ] } },
        ]},
      ],
    },
    {
      slug: 'verifying', title: 'Verifying a wallet', kicker: 'Checks',
      summary: 'Anyone can check any registration. The wallet page runs every check in your browser instead of trusting the API.',
      sections: [
        { id: 'five-checks', heading: 'The five checks', blocks: [
          { flow: [
            ['The memo is on chain and signed by the wallet', 'Read from Solana RPC: the transaction succeeded, the wallet is a signer, and the memo equals dirac:v1:<root>.'],
            ['The root matches the keys', 'Rebuilt from the three stored public keys.'],
            ['Falcon-512 signature', 'Verified over the Dirac v1 message.'],
            ['ML-DSA-44 signature', 'Verified over the same message.'],
            ['SLH-DSA-128s signature', 'Verified over the same message.'],
          ]},
          { p: 'Open `/w/<address>` on the site, or use the Check box on the home page.' },
        ]},
        { id: 'the-root', heading: 'How the root is built', blocks: [
          { code: `leaf(id, pk) = SHA-256(0x00 || id || pk)      // id: 1 falcon512, 2 mldsa44, 3 slhdsa128s
empty        = SHA-256(0x00 || 0x00)
node(a, b)   = SHA-256(0x01 || a || b)

root = node( node(leaf(1, falcon), leaf(2, mldsa)),
             node(leaf(3, slh),    empty) )`, lang: 'spec' },
          { p: 'Leaves and nodes use different prefixes (`0x00` and `0x01`) so a node can never be passed off as a leaf.' },
        ]},
        { id: 'yourself', heading: 'Check it without the site', blocks: [
          { p: 'Everything needed is public. Fetch a record, then verify with any post-quantum library:' },
          { code: `curl https://dirac-api.trenchcounty.workers.dev/api/wallet/<address>
# returns { claims: [ { seat, tx, root, slot, time, pks: {...}, sigs: {...} } ] }
# keys and signatures are base64

# then read the transaction from any Solana RPC
getTransaction(<tx>, { encoding: "jsonParsed", maxSupportedTransactionVersion: 1 })`, lang: 'shell' },
        ]},
      ],
    },
    {
      slug: 'api', title: 'API reference', kicker: 'Reference',
      summary: 'A small public API on Cloudflare Workers. Reads are open; writes are only accepted after the transaction checks out on chain.',
      sections: [
        { id: 'endpoints', heading: 'Endpoints', blocks: [
          { p: 'Base URL: `https://dirac-api.trenchcounty.workers.dev`' },
          { table: { head: ['Method', 'Path', 'Returns'], rows: [
            ['GET', '/api/feed', 'Latest 60 registrations, total count, distinct wallets'],
            ['GET', '/api/wallet/:address', 'Every registration for one wallet, with keys and signatures'],
            ['POST', '/api/claim', 'Records a registration after checking it on chain'],
          ], mono: [0, 1] } },
        ]},
        { id: 'claim', heading: 'POST /api/claim', blocks: [
          { code: `{
  "wallet": "<base58 address>",
  "tx": "<base58 signature of the memo transaction>",
  "pks":  { "falcon512": "<b64>", "mldsa44": "<b64>", "slhdsa128s": "<b64>" },
  "sigs": { "falcon512": "<b64>", "mldsa44": "<b64>", "slhdsa128s": "<b64>" }
}`, lang: 'json' },
          { p: 'The Worker checks key sizes, rebuilds the root, reads the transaction (confirmed, version 1 supported), and requires: no error, the wallet as a signer, and a Memo instruction equal to `dirac:v1:<root>`. Each transaction can be recorded once.' },
          { note: 'The Worker does not verify the post-quantum signatures itself (too heavy for its CPU limit). Every visitor\'s browser does, on the wallet page. A bad signature shows as a failed check for everyone.', tone: 'ac', title: 'By design' },
        ]},
        { id: 'errors', heading: 'Errors', blocks: [
          { table: { head: ['Status', 'Error', 'Meaning'], rows: [
            ['400', 'bad wallet or tx', 'Not a valid address or signature'],
            ['400', 'bad keys', 'Missing keys or wrong key sizes'],
            ['400', 'wallet did not sign', 'The wallet is not a signer of the transaction'],
            ['400', 'memo does not match these keys', 'The memo root differs from the root of the keys sent'],
            ['404', 'transaction not found yet', 'Not confirmed yet; retry in a few seconds'],
            ['409', 'already recorded', 'This transaction is already registered'],
          ], mono: [0] } },
        ]},
      ],
    },
    {
      slug: 'limits', title: 'Limits and risks', kicker: 'Ground rules',
      summary: 'What Dirac can and cannot do, stated plainly.',
      sections: [
        { id: 'what-it-does', heading: 'What it does', blocks: [
          { list: [
            'Creates three post-quantum key pairs in your browser.',
            'Records, on Solana, that your wallet named those keys, at a specific slot.',
            'Lets anyone verify that record without trusting Dirac.',
          ]},
        ]},
        { id: 'what-it-does-not', heading: 'What it does not do', blocks: [
          { list: [
            'It does not protect funds today. Your wallet is still secured by Ed25519 until Solana switches schemes.',
            'It is not the official Solana registry, and nobody is obliged to accept it.',
            'It does not hold, move or touch any funds or tokens.',
            'It cannot recover a lost Dirac phrase.',
          ]},
          { note: 'Dirac is evidence, not a guarantee. Its value is that the link was signed while Ed25519 still held, in public, with a timestamp. Register with the official registry too when it opens.', tone: 'hot', title: 'Read this' },
        ]},
        { id: 'trust', heading: 'What you are trusting', blocks: [
          { terms: [
            ['Your browser', 'Generates the phrase and keys. Use an up-to-date browser on a clean device.'],
            ['noble-post-quantum', 'The open-source library that implements the three schemes.'],
            ['Dirac API', 'Stores public keys and signatures. If it disappears, your phrase rebuilds the same keys and root, and the memo stays on Solana.'],
            ['Solana', 'Holds the memo and its slot permanently.'],
          ]},
        ]},
      ],
    },
  ],
}
