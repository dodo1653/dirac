// Launch docs kit renderer. Needs window.DOCS from docs-data.js:
// { brand, logo, home, accent, nav:[{label,href,docs?}], footer, overview:{kicker,title,summary}, pages:[{slug,title,kicker,summary,sections:[{id,heading,blocks:[...]}]}] }
// Blocks: {p} | {list:[..]} | {note, tone:'ac'|'hot', title?} | {terms:[[term,desc]..]} | {flow:[text | [text, small]]} | {code, lang} | {table:{head:[..], rows:[[..]..], mono?:[colIdx]}}
// Inline: **bold**, `code`, [text](href)
(() => {
  const D = window.DOCS, $ = s => document.querySelector(s)
  if (D.accent) document.documentElement.style.setProperty('--ac', D.accent)
  if (D.hot) document.documentElement.style.setProperty('--hot', D.hot)
  const base = D.base || '/docs'
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
  const inl = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`(.+?)`/g, '<code>$1</code>')
    .replace(/\[(.+?)\]\((.+?)\)/g, (_, t, h) => `<a class="in" href="${h}"${/^https?:/.test(h) ? ' target="_blank" rel="noopener"' : ''}>${t}</a>`)
  const plain = s => String(s).replace(/\*\*|`/g, '').replace(/\[(.+?)\]\(.+?\)/g, '$1')
  const num = i => String(i + 1).padStart(2, '0')

  // ---------- shell ----------
  document.title = `Docs | ${D.brand}`
  document.body.innerHTML = `<a class="skip" href="#art">Skip to content</a>
  <header class="dh"><a class="logo" href="${D.home}">${D.logo ? `<img src="${D.logo}" alt="">` : ''}${esc(D.brand)}</a>
    <nav>${(D.nav || []).map(n => `<a href="${n.href}"${n.docs ? ' class="on"' : ''}${/^https?:/.test(n.href) ? ' target="_blank" rel="noopener"' : ''}>${esc(n.label)}</a>`).join('')}</nav>
    <button class="burger" aria-label="Menu"><i></i></button></header>
  <div class="scrim"></div>
  <div class="dgrid">
    <aside class="side">
      <div class="search" role="combobox" aria-expanded="false"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
        <input id="q" placeholder="Search the docs" autocomplete="off" spellcheck="false" aria-label="Search the docs"><kbd>/</kbd><button class="clr" aria-label="Clear">✕</button>
        <div class="res" id="res" hidden></div></div>
      <nav class="snav" id="snav"></nav>
      <a class="back" href="${D.home}">← Back to ${esc(D.brand)}</a>
    </aside>
    <main class="art" id="art" tabindex="-1"></main>
    <aside class="toc" id="toc"></aside>
  </div>
  <footer class="dfoot">${esc(D.footer || `${D.brand} / Documentation`)}</footer>`

  $('#snav').innerHTML = `<a class="ov" href="${base}" data-s=""><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M2 5h7a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H2zM22 5h-7a3 3 0 0 0-3 3v12a2 2 0 0 1 2-2h8z"/></svg>Overview</a>` +
    D.pages.map((p, i) => `<a href="${base}/${p.slug}" data-s="${p.slug}"><span class="n">${num(i)}</span><span>${esc(p.title)}</span></a>`).join('')

  // ---------- blocks ----------
  function block(b) {
    if (b.p) return `<p>${inl(b.p)}</p>`
    if (b.list) return `<ul class="dl">${b.list.map(x => `<li>${inl(x)}</li>`).join('')}</ul>`
    if (b.note) return `<div class="note${b.tone === 'hot' ? ' hot' : ''}">${b.title ? `<b class="t">${esc(b.title)}</b>` : ''}${inl(b.note)}</div>`
    if (b.terms) return `<dl class="terms">${b.terms.map(([t, d]) => `<div><dt>${esc(t)}</dt><dd>${inl(d)}</dd></div>`).join('')}</dl>`
    if (b.flow) return `<ol class="flow">${b.flow.map(x => Array.isArray(x) ? `<li>${inl(x[0])}<small>${inl(x[1])}</small></li>` : `<li>${inl(x)}</li>`).join('')}</ol>`
    if (b.code !== undefined) {
      const h = esc(b.code).replace(/(^|\s)(\/\/[^\n]*|#[^\n]*)/gm, '$1<span class="c">$2</span>')
      return `<pre class="code">${b.lang ? `<span class="lang">${esc(b.lang)}</span>` : ''}<code>${h}</code><button class="cp">Copy</button></pre>`
    }
    if (b.table) { const m = b.table.mono || []; return `<div class="tbl"><table><thead><tr>${b.table.head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${b.table.rows.map(r => `<tr>${r.map((c, i) => `<td${m.includes(i) ? ' class="m"' : ''}>${inl(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` }
    return ''
  }

  // ---------- pages ----------
  let obs
  function render() {
    const slug = location.pathname.replace(/\/+$/, '').slice(base.length).replace(/^\//, '')
    const art = $('#art'), toc = $('#toc')
    document.querySelectorAll('#snav a').forEach(a => a.classList.toggle('on', a.dataset.s === slug))
    document.body.classList.remove('open')
    obs && obs.disconnect()
    if (!slug) {
      const o = D.overview
      document.title = `${D.brand} Docs`
      art.innerHTML = `<div class="d-rise"><div class="kick">${esc(o.kicker)}</div><h1>${esc(o.title)}</h1><p class="lede">${inl(o.summary)}</p>
        <div class="cards">${D.pages.map((p, i) => `<a href="${base}/${p.slug}"><span class="n">${num(i)}</span><b>${esc(p.title)}</b><span>${inl(p.summary)}</span></a>`).join('')}</div>
        ${D.pages[0] ? `<div class="pager"><a class="nx" href="${base}/${D.pages[0].slug}"><span class="pl">Start reading →</span><span class="pt">${esc(D.pages[0].title)}</span></a></div>` : ''}</div>`
      toc.innerHTML = ''
      return
    }
    const i = D.pages.findIndex(p => p.slug === slug), p = D.pages[i]
    if (!p) {
      document.title = `Not found | ${D.brand} Docs`
      art.innerHTML = `<div class="d-rise"><div class="kick">Off the map</div><h1>No page called "${esc(slug)}"</h1><p class="lede">It may have moved. The overview lists every page.</p><div class="pager"><a href="${base}"><span class="pl">← Docs</span><span class="pt">Open the docs overview</span></a></div></div>`
      toc.innerHTML = ''; return
    }
    document.title = `${p.title} | ${D.brand} Docs`
    const prev = i > 0 ? D.pages[i - 1] : null, next = D.pages[i + 1]
    art.innerHTML = `<div class="d-rise"><div class="kick">${esc(p.kicker)}</div><h1>${esc(p.title)}</h1><p class="lede">${inl(p.summary)}</p>
      ${p.sections.map(s => `<section><h2 id="${s.id}"><a href="#${s.id}">${esc(s.heading)}</a></h2>${s.blocks.map(block).join('')}</section>`).join('')}
      <div class="pager">${prev ? `<a href="${base}/${prev.slug}"><span class="pl">← Previous</span><span class="pt">${esc(prev.title)}</span></a>` : `<a href="${base}"><span class="pl">← Overview</span><span class="pt">All pages</span></a>`}
      ${next ? `<a class="nx" href="${base}/${next.slug}"><span class="pl">Next →</span><span class="pt">${esc(next.title)}</span></a>` : `<a class="nx" href="${D.done?.href || D.home}"><span class="pl">Done reading →</span><span class="pt">${esc(D.done?.label || 'Back to ' + D.brand)}</span></a>`}</div></div>`
    toc.innerHTML = `<div class="tt">On this page</div><ul>${p.sections.map(s => `<li><a href="#${s.id}" data-id="${s.id}">${esc(s.heading)}</a></li>`).join('')}</ul>`
    const hs = [...art.querySelectorAll('h2')]
    obs = new IntersectionObserver(es => {
      const vis = hs.filter(h => h.getBoundingClientRect().top < innerHeight * .4)
      const cur = (vis[vis.length - 1] || hs[0])?.id
      toc.querySelectorAll('a').forEach(a => a.classList.toggle('on', a.dataset.id === cur))
    }, { rootMargin: '0px 0px -55% 0px', threshold: [0, 1] })
    hs.forEach(h => obs.observe(h))
    toc.querySelector('a')?.classList.add('on')
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView()
  }

  // ---------- routing ----------
  const go = (href, push = true) => { if (push) history.pushState(0, '', href); render(); if (!href.includes('#')) scrollTo(0, 0); $('#art').focus({ preventScroll: true }) }
  document.addEventListener('click', e => {
    const cp = e.target.closest('.cp')
    if (cp) { navigator.clipboard.writeText(cp.parentElement.querySelector('code').innerText).then(() => { cp.textContent = 'Copied'; setTimeout(() => cp.textContent = 'Copy', 1400) }); return }
    const a = e.target.closest('a[href]')
    if (!a || e.metaKey || e.ctrlKey || a.target) return
    const h = a.getAttribute('href')
    if (h.startsWith(base)) { e.preventDefault(); closeRes(); $('#q').value = ''; $('.search').classList.remove('has'); go(h) }
  })
  addEventListener('popstate', () => render())
  $('.burger').onclick = () => document.body.classList.toggle('open')
  $('.scrim').onclick = () => document.body.classList.remove('open')

  // ---------- search ----------
  const idx = []
  D.pages.forEach(p => {
    idx.push({ href: `${base}/${p.slug}`, page: p.title, sec: p.title, text: plain(p.summary) })
    p.sections.forEach(s => {
      const t = s.blocks.map(b => b.p || b.note || (b.list || []).join(' ') || (b.terms || []).map(x => x.join(' ')).join(' ') || (b.flow || []).flat().join(' ') || (b.table ? b.table.rows.flat().join(' ') : '') || b.code || '').join(' ')
      idx.push({ href: `${base}/${p.slug}#${s.id}`, page: p.title, sec: s.heading, text: plain(t) })
    })
  })
  let hits = [], sel = -1
  const closeRes = () => { $('#res').hidden = true; $('.search').setAttribute('aria-expanded', 'false'); sel = -1 }
  function search(q) {
    $('.search').classList.toggle('has', !!q)
    if (!q.trim()) return closeRes()
    const words = q.toLowerCase().split(/\s+/).filter(Boolean)
    hits = idx.map(e => { const hay = (e.sec + ' ' + e.text).toLowerCase(); let sc = 0; for (const w of words) { if (!hay.includes(w)) return null; sc += e.sec.toLowerCase().includes(w) ? 3 : 1 } return { ...e, sc } }).filter(Boolean).sort((a, b) => b.sc - a.sc).slice(0, 8)
    const snip = t => { const l = t.toLowerCase(), k = l.indexOf(words[0]), s = Math.max(0, k - 40); let x = esc((s ? '…' : '') + t.slice(s, s + 120) + (t.length > s + 120 ? '…' : '')); for (const w of words) x = x.replace(new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), m => `<mark>${m}</mark>`); return x }
    $('#res').innerHTML = hits.length ? hits.map((h, i) => `<a href="${h.href}" data-i="${i}"><div class="rp">${esc(h.page)}${h.sec !== h.page ? ' / ' + esc(h.sec) : ''}</div><div class="rs">${snip(h.text)}</div></a>`).join('')
      : `<div class="empty">Nothing matches "${esc(q)}". Try ${esc((D.searchHint || ['setup', 'fees', 'safety']).join(', '))}.</div>`
    $('#res').hidden = false; $('.search').setAttribute('aria-expanded', 'true'); sel = -1
  }
  $('#q').addEventListener('input', e => search(e.target.value))
  $('#q').addEventListener('keydown', e => {
    const as = [...$('#res').querySelectorAll('a')]
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + as.length) % as.length; as.forEach((a, i) => a.classList.toggle('on', i === sel)) }
    else if (e.key === 'Enter' && as[sel >= 0 ? sel : 0]) { e.preventDefault(); as[sel >= 0 ? sel : 0].click() }
    else if (e.key === 'Escape') { $('#q').value = ''; search(''); $('#q').blur() }
  })
  $('.clr').onclick = () => { $('#q').value = ''; search(''); $('#q').focus() }
  addEventListener('keydown', e => { if (e.key === '/' && document.activeElement.tagName !== 'INPUT') { e.preventDefault(); $('#q').focus() } })
  document.addEventListener('click', e => { if (!e.target.closest('.search')) closeRes() })

  render()
})()
