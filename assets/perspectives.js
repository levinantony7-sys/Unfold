/* UNFOLD. Perspectives — editorial case breakdowns loaded from content/perspectives.json.
   Designed to work cleanly with zero backend and pair directly with Case Workspace solve mode. */
const PERSPECTIVES = (() => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cfg = () => window.UNFOLD_CONFIG || { author: { name: 'Levin K. Antony', bio: '', email: '', linkedin: '' }, perspectivesPath: 'content/perspectives.json' };
  const ATTR_LABEL = {
    analysis: { text: 'My analysis', cls: 'tag-analysis' },
    outcome: { text: 'Documented outcome', cls: 'tag-outcome' },
    'illustrative-model': { text: 'Illustrative model', cls: 'tag-model' },
    'model-answer': { text: 'Model answer', cls: 'tag-subtle' }
  };

  let cache = null;
  let loadPromise = null;

  async function ensureLoaded() {
    if (cache) return cache;
    if (!loadPromise) {
      loadPromise = fetch(cfg().perspectivesPath || 'content/perspectives.json', { cache: 'no-store' })
        .then(r => { if (!r.ok) throw Error('fetch-failed'); return r.json(); })
        .then(json => {
          cache = Array.isArray(json.items) ? json.items : [];
          return cache;
        })
        .catch(() => {
          cache = [];
          return cache;
        });
    }
    return loadPromise;
  }

  const getAll = () => cache || [];
  const findBySlug = slug => getAll().find(p => p.slug === slug) || null;
  const findByCaseId = caseId => getAll().find(p => p.caseId === caseId) || null;

  function sourceBadge(item) {
    const t = item.sourceType || 'illustrative';
    const map = (cfg().sourceTypes) || {};
    const info = map[t] || (t === 'real' ? { label: 'Real-world case', cls: 'tag-real' } : t === 'research' ? { label: 'Research-based adapted case', cls: 'tag-research' } : { label: 'Illustrative case', cls: 'tag-illustrative' });
    return `<span class="tag ${info.cls}" title="${esc(item.sourceNote || '')}">${esc(item.sourceLabel || info.label)}</span>`;
  }

  function formatDate(d) {
    if (!d) return '';
    const dt = new Date(d);
    if (isNaN(dt)) return esc(d);
    return dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function authorLinks() {
    const a = cfg().author || {};
    const out = [];
    if (a.email) out.push(`<a href="mailto:${esc(a.email)}">${esc(a.email)}</a>`);
    if (a.linkedin) out.push(`<a href="${esc(a.linkedin)}" target="_blank" rel="noopener noreferrer">LinkedIn ↗</a>`);
    return out.length ? `<div class="author-links">${out.join('')}</div>` : '';
  }

  function initials(name) {
    return String(name || 'LA').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('');
  }

  function modeSwitch(activeMode, caseId, slug) {
    if (!caseId || !slug) return '';
    return `<nav class="mode-switch" aria-label="Choose how to explore this case">
      <a href="#case/${encodeURIComponent(caseId)}"${activeMode === 'solve' ? ' aria-current="true"' : ''}><span class="dot" aria-hidden="true"></span>Solve it yourself</a>
      <a href="#perspective/${encodeURIComponent(slug)}"${activeMode === 'read' ? ' aria-current="true"' : ''}><span class="dot" aria-hidden="true"></span>Read my breakdown</a>
    </nav>`;
  }

  /* ---------- Perspectives Index (#perspectives) ---------- */
  const filt = { domain: 'All', source: 'all' };

  async function renderIndex(main) {
    const items = await ensureLoaded();
    const author = cfg().author || {};
    const domains = ['All', ...new Set(items.map(i => i.domain).filter(Boolean))];

    main.innerHTML = `
      <section class="wrap persp-head">
        <div class="persp-head-grid">
          <div>
            <span class="eyebrow">UNFOLD Perspectives · Editorial case breakdowns</span>
            <h1>Think past the headline number</h1>
            <p class="lede">First-principles teardowns of operational bottlenecks, inventory traps, sourcing decisions and trade-offs. Read the breakdown straight through — or flip into Solve mode and work it yourself first.</p>
          </div>
          <aside class="author-note" aria-label="About the author">
            <span class="eyebrow">Written by</span>
            <strong>${esc(author.name || 'Levin K. Antony')}</strong>
            <p>${esc(author.bio || '')}</p>
            ${authorLinks()}
          </aside>
        </div>
        <div class="persp-filters">
          <div class="chips" role="group" aria-label="Filter by domain">
            ${domains.map(d => `<button class="chip" type="button" data-pdomain="${esc(d)}" aria-pressed="${filt.domain === d}">${esc(d)}</button>`).join('')}
          </div>
          <label class="field" style="min-width:210px"><span class="sr">Source type</span>
            <select id="psrc">
              <option value="all"${filt.source === 'all' ? ' selected' : ''}>All source types</option>
              <option value="real"${filt.source === 'real' ? ' selected' : ''}>Real-world cases</option>
              <option value="research"${filt.source === 'research' ? ' selected' : ''}>Research-based adapted</option>
              <option value="illustrative"${filt.source === 'illustrative' ? ' selected' : ''}>Illustrative cases</option>
            </select>
          </label>
        </div>
      </section>
      <section class="wrap" style="padding-top:10px" id="persp-body"></section>`;

    const draw = () => {
      const list = items.filter(i =>
        (filt.domain === 'All' || i.domain === filt.domain) &&
        (filt.source === 'all' || i.sourceType === filt.source)
      );
      const body = main.querySelector('#persp-body');
      if (!items.length) {
        body.innerHTML = `<p class="empty">No published Perspectives found yet. Add publications to <code>content/perspectives.json</code> to display them here.</p>`;
        return;
      }
      if (!list.length) {
        body.innerHTML = `<p class="empty">No breakdowns match these filters. <button class="linkish" type="button" id="pclr">Clear filters</button></p>`;
        body.querySelector('#pclr').onclick = () => { filt.domain = 'All'; filt.source = 'all'; renderIndex(main); };
        return;
      }
      const [lead, ...rest] = list;
      body.innerHTML = `
        <article class="persp-lead">
          <div>
            <div class="persp-lead-meta">
              ${sourceBadge(lead)}
              <span class="tag">${esc(lead.domain)}</span>
              <span class="eyebrow">${lead.readMinutes || 5} min read · ${formatDate(lead.publishedAt)}</span>
            </div>
            <h2><a href="#perspective/${encodeURIComponent(lead.slug)}">${esc(lead.title)}</a></h2>
            <p class="persp-q">${esc(lead.question)}</p>
            <p class="persp-sum">${esc(lead.summary)}</p>
            <div class="actions" style="margin-bottom:0">
              <a class="btn" href="#perspective/${encodeURIComponent(lead.slug)}">Read my breakdown</a>
              ${lead.caseId ? `<a class="btn ghost" href="#case/${encodeURIComponent(lead.caseId)}">Solve it yourself</a>` : ''}
            </div>
          </div>
          ${(lead.heroMetrics && lead.heroMetrics.length) ? `<div class="persp-lead-stats" aria-label="Key numbers">${lead.heroMetrics.map(m => `<div class="persp-lead-stat"><b class="${esc(m.tone || '')}">${esc(m.value)}</b><span>${esc(m.label)}</span></div>`).join('')}</div>` : ''}
        </article>
        ${rest.length ? `<div class="persp-rows">${rest.map((item, idx) => `
          <article class="persp-row">
            <span class="eyebrow">${String(idx + 2).padStart(2, '0')}</span>
            <div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:6px">
                ${sourceBadge(item)}
                <span class="eyebrow">${esc(item.domain)} / ${esc(item.type || 'Analysis')} / ${item.readMinutes || 5} min read</span>
              </div>
              <h3><a href="#perspective/${encodeURIComponent(item.slug)}">${esc(item.title)}</a></h3>
              <p class="persp-rq">${esc(item.question)}</p>
              <p class="persp-rsum">${esc(item.summary)}</p>
            </div>
            <div class="persp-row-acts">
              <a class="btn small" href="#perspective/${encodeURIComponent(item.slug)}">Read</a>
              ${item.caseId ? `<a class="btn small ghost" href="#case/${encodeURIComponent(item.caseId)}">Solve</a>` : ''}
            </div>
          </article>`).join('')}</div>` : ''}`;
    };

    main.querySelectorAll('[data-pdomain]').forEach(b => b.onclick = () => {
      filt.domain = b.dataset.pdomain;
      main.querySelectorAll('[data-pdomain]').forEach(x => x.setAttribute('aria-pressed', x === b));
      draw();
    });
    main.querySelector('#psrc').onchange = e => { filt.source = e.target.value; draw(); };
    draw();
  }

  /* ---------- Editorial Reader (#perspective/<slug>) ---------- */
  async function renderDetail(main, slug, onLeave) {
    await ensureLoaded();
    const item = findBySlug(slug);
    if (!item) {
      main.innerHTML = `<section class="wrap page-head"><h1>Perspective not found</h1><p class="lede">That publication isn't available yet.</p><div class="actions"><a class="btn" href="#perspectives">Browse Perspectives</a><a class="btn ghost" href="#cases">Case library</a></div></section>`;
      return;
    }

    const author = cfg().author || {};
    const sections = item.sections || [];
    const fws = (item.frameworks || []).map(id => (typeof FRAMEWORKS !== 'undefined' ? FRAMEWORKS.find(f => f.id === id) : null)).filter(Boolean);

    main.innerHTML = `
      <div class="read-rail" aria-hidden="true"><i id="readbar"></i></div>
      <header class="wrap ed-head">
        <a class="back" href="#perspectives">← Back to Perspectives</a>
        <div class="ed-kicker">
          ${sourceBadge(item)}
          <span class="tag">${esc(item.domain)}</span>
          <span class="tag tag-subtle">${esc(item.type || 'Analysis')}</span>
          <span class="eyebrow">${item.readMinutes || 5} min read · Published ${formatDate(item.publishedAt)}</span>
        </div>
        <h1 class="ed-title">${esc(item.title)}</h1>
        <p class="ed-question">${esc(item.question)}</p>
        <p class="ed-summary">${esc(item.summary)}</p>
        ${item.caseId ? modeSwitch('read', item.caseId, item.slug) : ''}
        ${item.sourceNote ? `<p class="ed-disclosure"><strong>Source integrity:</strong> ${esc(item.sourceNote)}</p>` : ''}
        ${(item.heroMetrics && item.heroMetrics.length) ? `<div class="ed-metrics">${item.heroMetrics.map(m => `<div class="ed-metric"><b class="${esc(m.tone || '')}">${esc(m.value)}</b><span>${esc(m.label)}</span></div>`).join('')}</div>` : ''}
        <div class="ed-byline">
          <div class="ed-byline-left">
            <span class="ed-avatar" aria-hidden="true">${initials(item.author || author.name)}</span>
            <span><strong>${esc(item.author || author.name || 'Levin K. Antony')}</strong> · Personal breakdown</span>
          </div>
          <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap">
            <button class="btn small" type="button" id="sharepersp">Share Case Brief</button>
            <button class="btn small ghost" type="button" id="copypersp">Copy link</button>
            <span class="copy-toast" id="copymsg" role="status"></span>
          </div>
        </div>
      </header>

      <div class="wrap ed-grid">
        <nav class="ed-toc" aria-label="Article sections">
          <span class="eyebrow">UNFOLD Walkthrough</span>
          <ol>${sections.map(s => `<li><a href="#sec-${esc(s.id)}" data-sec-link="${esc(s.id)}"><b>${esc(s.stage || '·')}</b><span>${esc(s.stageLabel || s.heading)}</span></a></li>`).join('')}</ol>
        </nav>

        <article class="ed-article">
          ${sections.map(s => {
            const attr = s.attribution && ATTR_LABEL[s.attribution];
            return `<section class="ed-sec" id="sec-${esc(s.id)}">
              <div class="ed-sec-head">
                <div class="ed-sec-meta">
                  ${s.stage ? `<span class="ed-stage">${esc(s.stage)} · ${esc(s.stageLabel || '')}</span>` : ''}
                  ${attr ? `<span class="tag ${attr.cls}">${esc(attr.text)}</span>` : ''}
                </div>
                <h2>${esc(s.heading)}</h2>
              </div>
              <div class="ed-prose">${UNFOLD_VIZ.renderMd(s.body)}</div>
              ${(s.visuals || []).map(v => UNFOLD_VIZ.renderVisual(v)).join('')}
            </section>`;
          }).join('')}

          ${fws.length ? `<section class="ed-sec" id="sec-frameworks" style="padding-bottom:28px">
            <span class="eyebrow" style="display:block;margin-bottom:10px">Frameworks used in this breakdown</span>
            <div class="fw-links">${fws.map(f => `<a class="tag" href="#toolkit/${esc(f.id)}">${esc(f.name)}</a>`).join('')}</div>
          </section>` : ''}

          ${(item.references && item.references.length) ? `<aside class="ed-refs" id="sources">
            <h2>Sources &amp; references</h2>
            <ol>${item.references.map(r => `<li><strong>${esc(r.title)}</strong>${r.detail ? ` — ${esc(r.detail)}` : ''}${r.url ? ` <a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">Source ↗</a>` : ''}</li>`).join('')}</ol>
          </aside>` : ''}

          ${item.caseId ? `<div class="ed-footer-cta">
            <div>
              <h3>Ready to test your own thinking?</h3>
              <p>Open the same case in Workspace mode with hidden hints, a target timer and model answers.</p>
            </div>
            <div class="actions" style="margin:0">
              <a class="btn" href="#case/${encodeURIComponent(item.caseId)}">Solve it yourself</a>
              <a class="btn ghost" href="#perspectives">More Perspectives</a>
            </div>
          </div>` : ''}

          <footer class="ed-colophon">
            <div><strong>${esc(item.author || author.name || 'Levin K. Antony')}</strong> — ${esc(author.bio || '')}</div>
            ${authorLinks()}
          </footer>
        </article>
      </div>`;

    UNFOLD_VIZ.wireAll(main);

    const shareBtn = main.querySelector('#sharepersp');
    if (shareBtn && typeof UNFOLD_SHARE !== 'undefined') shareBtn.onclick = () => UNFOLD_SHARE.open(item, 'perspective');

    // Copy link button
    const copyBtn = main.querySelector('#copypersp');
    if (copyBtn) copyBtn.onclick = async () => {
      const base = cfg().siteUrl ? cfg().siteUrl.replace(/\/$/, '') + '/app.html' : location.href.split('#')[0];
      const url = `${base}#perspective/${encodeURIComponent(item.slug)}`;
      try {
        await navigator.clipboard.writeText(url);
        main.querySelector('#copymsg').textContent = 'Link copied';
      } catch {
        main.querySelector('#copymsg').textContent = url;
      }
      setTimeout(() => { const el = main.querySelector('#copymsg'); if (el) el.textContent = ''; }, 3000);
    };

    // Smooth in-article jump links without triggering hash router navigation
    main.querySelectorAll('[data-sec-link]').forEach(a => a.onclick = e => {
      e.preventDefault();
      const target = main.querySelector('#sec-' + a.dataset.secLink);
      if (target) target.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    });

    // Reading progress bar
    const bar = main.querySelector('#readbar');
    const onScroll = () => {
      if (!bar) return;
      const doc = document.documentElement;
      const max = Math.max(1, doc.scrollHeight - doc.clientHeight);
      bar.style.width = `${Math.min(100, Math.max(0, window.scrollY / max * 100))}%`;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    onLeave(() => window.removeEventListener('scroll', onScroll));

    // Active section highlight in sticky rail
    if ('IntersectionObserver' in window) {
      const links = new Map([...main.querySelectorAll('[data-sec-link]')].map(a => [a.dataset.secLink, a]));
      const obs = new IntersectionObserver(entries => {
        const visible = entries.filter(en => en.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (!visible.length) return;
        const id = visible[0].target.id.replace(/^sec-/, '');
        links.forEach((el, key) => el.classList.toggle('is-active', key === id));
      }, { rootMargin: '-18% 0px -65% 0px', threshold: 0 });
      sections.forEach(s => { const el = main.querySelector('#sec-' + s.id); if (el) obs.observe(el); });
      onLeave(() => obs.disconnect());
    }
  }

  return { ensureLoaded, getAll, findBySlug, findByCaseId, sourceBadge, modeSwitch, renderIndex, renderDetail };
})();
