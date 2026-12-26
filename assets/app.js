/* UNFOLD. app: hash router, pages and local progress storage. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const main = $('#main');
  const LEVELS = ['', 'Foundation', 'Intermediate', 'Advanced'];
  const RATE = { miss: 'Missed it', partial: 'Partly there', nail: 'Nailed it' };
  const STATUS_LABEL = { new: 'Not started', started: 'In progress', done: 'Completed' };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- storage & remote data layers ---------- */
  const KEY = 'unfold.v2';
  const blank = () => ({ cases: {}, drills: [], custom: [], days: [] });
  let S = load();
  let REAL_CASES = [];
  let CLOUD_CASES = [];
  function load() {
    try { return { ...blank(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return blank(); }
  }
  function save(syncCaseId) {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* storage full or blocked */ }
    if (syncCaseId && typeof UNFOLD_AUTH !== 'undefined' && UNFOLD_AUTH.getUser()) {
      UNFOLD_AUTH.pushCaseProgress(syncCaseId, S.cases[syncCaseId]);
    }
  }
  const dayKey = (d = new Date()) => d.toLocaleDateString('en-CA');
  function markActive() {
    const d = dayKey();
    if (!S.days.includes(d)) {
      S.days.push(d); save();
      if (typeof UNFOLD_AUTH !== 'undefined' && UNFOLD_AUTH.getUser()) UNFOLD_AUTH.pushDay(d);
    }
  }

  const allCases = () => {
    const isAdmin = typeof UNFOLD_AUTH !== 'undefined' && UNFOLD_AUTH.isAdmin();
    const map = new Map();
    CASES.forEach(c => map.set(c.id, c));
    REAL_CASES.forEach(c => map.set(c.id, c));
    CLOUD_CASES.forEach(row => {
      if (row.status === 'published' || isAdmin) {
        map.set(row.id, { ...row.payload, id: row.id, status: row.status, cloud: true, custom: true });
      }
    });
    S.custom.forEach(c => {
      if (!map.has(c.id) || c.status !== 'draft' || !CLOUD_CASES.length) {
        map.set(c.id, { ...c, custom: true });
      }
    });
    return [...map.values()];
  };
  const findCase = id => allCases().find(c => c.id === id);
  const caseState = id => S.cases[id] || (S.cases[id] = { answers: {}, numericChecks: {}, ratings: {}, revealed: {}, rubric: {}, assisted: false, seconds: 0 });
  function statusOf(id) {
    const s = S.cases[id];
    if (!s) return 'new';
    if (s.completed) return 'done';
    const touched = Object.values(s.answers || {}).some(a => String(a).trim()) || Object.keys(s.revealed || {}).length || Object.keys(s.numericChecks || {}).length || (s.seconds || 0) > 0;
    return touched ? 'started' : 'new';
  }
  function caseOfDay() { const pool = CASES.concat(REAL_CASES); return pool[Math.floor(Date.now() / 864e5) % pool.length]; }
  async function loadRealCases() {
    const path = (window.UNFOLD_CONFIG && window.UNFOLD_CONFIG.realCasesPath) || 'content/real-cases.json';
    try {
      const r = await fetch(path, { cache: 'no-store' });
      if (!r.ok) return;
      const json = await r.json();
      REAL_CASES = Array.isArray(json.cases) ? json.cases : [];
    } catch { REAL_CASES = []; }
  }
  const realReady = loadRealCases();
  async function loadCloudCases() {
    if (typeof UNFOLD_AUTH === 'undefined' || !UNFOLD_AUTH.isConfigured()) return;
    CLOUD_CASES = await UNFOLD_AUTH.fetchPublished(UNFOLD_AUTH.isAdmin());
  }

  /* ---------- helpers ---------- */
  const inline = s => s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  function md(text) {
    if (typeof UNFOLD_VIZ !== 'undefined' && UNFOLD_VIZ.renderMd) return UNFOLD_VIZ.renderMd(text);
    return esc(text).split(/\n{2,}/).map(block => {
      const lines = block.split('\n');
      if (lines.every(l => /^- /.test(l))) return '<ul>' + lines.map(l => `<li>${inline(l.slice(2))}</li>`).join('') + '</ul>';
      if (lines.some(l => /^- /.test(l))) {
        const head = lines.filter(l => !/^- /.test(l)), items = lines.filter(l => /^- /.test(l));
        return `<p>${head.map(inline).join('<br>')}</p><ul>${items.map(l => `<li>${inline(l.slice(2))}</li>`).join('')}</ul>`;
      }
      return `<p>${lines.map(inline).join('<br>')}</p>`;
    }).join('');
  }
  const levelBars = l => `<span class="level" title="Difficulty: ${LEVELS[l]}">${[1, 2, 3].map(i => `<i class="${i <= l ? 'on' : ''}"></i>`).join('')}<span>${LEVELS[l]}</span></span>`;
  const clock = n => String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0');
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  function download(data, name, type = 'application/json') {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([data], { type }));
    a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  async function copy(text) { try { await navigator.clipboard.writeText(text); return true; } catch { return false; } }

  /* ---------- router ---------- */
  let cleanup = [];
  const onLeave = fn => cleanup.push(fn);
  const routes = { today, home, perspectives: perspectivesList, perspective: perspectiveDetail, cases, case: caseView, gym, toolkit, progress, studio };
  function render() {
    cleanup.forEach(fn => fn()); cleanup = [];
    const [r, ...rest] = (location.hash.slice(1) || 'cases').split('/');
    const page = routes[r];
    $$('[data-nav]').forEach(a => a.toggleAttribute('aria-current', a.dataset.nav === r || (r === 'case' && a.dataset.nav === 'cases') || (r === 'perspective' && a.dataset.nav === 'perspectives')));
    $$('[data-nav][aria-current]').forEach(a => a.setAttribute('aria-current', 'page'));
    window.scrollTo(0, 0);
    if (page) page(decodeURIComponent(rest.join('/'))); else notFound();
    document.title = !page ? 'UNFOLD: think beyond the obvious' : (main.querySelector('h1')?.textContent || 'UNFOLD') + ' | UNFOLD';
  }
  function perspectivesList() {
    PERSPECTIVES.renderIndex(main).then(() => {
      document.title = (main.querySelector('h1')?.textContent || 'Perspectives') + ' | UNFOLD';
    });
  }
  function perspectiveDetail(slug) {
    PERSPECTIVES.renderDetail(main, slug, onLeave).then(() => {
      document.title = (main.querySelector('h1')?.textContent || 'Perspective') + ' | UNFOLD';
    });
  }
  window.addEventListener('hashchange', () => { render(); main.focus({ preventScroll: true }); });
  $('#skip').addEventListener('click', e => { e.preventDefault(); main.focus(); });
  // A link to the page you're already on (e.g. "Brain gym" mid-set) re-renders it.
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (a && a.id !== 'skip' && a.getAttribute('href') === (location.hash || '#cases')) { e.preventDefault(); render(); main.focus({ preventScroll: true }); }
  });

  function notFound(msg) {
    main.innerHTML = `<section class="wrap page-head"><h1>Page not found</h1><p class="lede">${esc(msg || 'That address doesn\'t match any page.')}</p><div class="actions"><a class="btn" href="index.html">Go to the home page</a><a class="btn ghost" href="#cases">Browse cases</a></div></section>`;
  }

  /* ---------- shared pieces ---------- */
  function sourceShort(c) {
    if (c.sourceType === 'real') return 'Real-world';
    if (c.sourceType === 'research') return 'Research-adapted';
    return 'Illustrative';
  }
  function sourceBadgeHTML(c) {
    const cls = c.sourceType === 'real' ? 'tag-real' : c.sourceType === 'research' ? 'tag-research' : 'tag-illustrative';
    const lbl = c.sourceType === 'real' ? 'Real-world case' : c.sourceType === 'research' ? 'Research-based adapted case' : 'Illustrative case';
    return `<span class="tag ${cls}" title="${esc(c.sourceNote || '')}">${lbl}</span>`;
  }
  function caseRow(c, i) {
    const st = statusOf(c.id), num = Number.isInteger(i) ? String(i + 1).padStart(2, '0') : '00';
    const hasPersp = typeof PERSPECTIVES !== 'undefined' && PERSPECTIVES.findByCaseId(c.id);
    const kind = ` / ${sourceShort(c)}`;
    const draftFlag = c.status === 'draft' ? ' / Draft' : '';
    const sc = S.cases[c.id]?.score;
    return `<a class="entry" href="#case/${encodeURIComponent(c.id)}">
      <span class="entry-num"><span class="eyebrow">${num}</span><span class="lamp ${st}" role="img" aria-label="${STATUS_LABEL[st]}" title="${STATUS_LABEL[st]}"></span></span>
      <div><span class="eyebrow">${esc(c.domain)}${c.industry ? ' · ' + esc(c.industry) : ''} / ${esc(c.type)} / ${LEVELS[c.level]} / ${c.minutes} min${kind}${hasPersp ? ' / <span class="lime">Breakdown available</span>' : ''}${typeof sc === 'number' ? ` / <span class="lime">${sc}/100</span>` : ''}${draftFlag}${c.custom ? ' / Studio' : ''}</span><h3>${esc(c.title)}</h3><p>${esc(c.hook || '')}</p></div>
      <span class="entry-go" aria-hidden="true">↗</span>
    </a>`;
  }

  /* ---------- today: open the case of the day; home: the landing page */
  // Waits for the real-world cases, so the pick is the same as on the landing page and in the library.
  async function today() {
    await realReady;
    if (location.hash === '#today') location.replace('#case/' + encodeURIComponent(caseOfDay().id));
  }
  function home() { location.replace('index.html'); }

  /* ---------- case library ---------- */
  const filt = { q: '', domain: 'All', industry: 'All', type: 'All', source: 'all', level: '0', status: 'all' };
  function cases() {
    const list = allCases();
    const domains = ['All', ...new Set(list.map(c => c.domain).filter(Boolean))];
    const industries = ['All', ...new Set(list.map(c => c.industry).filter(Boolean))].sort();
    const types = ['All', ...new Set(list.map(c => c.type).filter(Boolean))];
    const realCount = list.filter(c => c.sourceType === 'real').length;
    const resCount = list.filter(c => c.sourceType === 'research').length;
    const illCount = list.filter(c => !c.sourceType || c.sourceType === 'illustrative').length;
    main.innerHTML = `
    <section class="wrap page-head">
      <h1>Case library</h1>
      <p class="lede">${list.length} operations cases — <strong>${realCount} real-world</strong>, <strong>${resCount} research-adapted</strong>, and <strong>${illCount} illustrative</strong> practice cases. Filter by domain, industry, type, source or difficulty.</p>
    </section>
    <section class="wrap" style="margin-top:28px">
      <div class="filters" role="search">
        <label class="field grow"><span>Search</span><input id="fq" type="search" placeholder="Bottleneck, inventory, Lego, Suez, forecast…" value="${esc(filt.q)}"></label>
        <label class="field"><span>Source</span><select id="fsource">${[['all', 'All sources'], ['real', 'Real-world'], ['research', 'Research-adapted'], ['illustrative', 'Illustrative']].map(([v, t]) => `<option value="${v}" ${filt.source === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
        <label class="field"><span>Industry</span><select id="findustry">${industries.map(ind => `<option value="${esc(ind)}" ${filt.industry === ind ? 'selected' : ''}>${esc(ind)}</option>`).join('')}</select></label>
        <label class="field"><span>Case type</span><select id="ftype">${types.map(t => `<option value="${esc(t)}" ${filt.type === t ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>
        <label class="field"><span>Difficulty</span><select id="flevel"><option value="0">Any</option>${[1, 2, 3].map(l => `<option value="${l}" ${filt.level == l ? 'selected' : ''}>${LEVELS[l]}</option>`).join('')}</select></label>
        <label class="field"><span>Progress</span><select id="fstatus">${[['all', 'Any'], ['new', 'Not started'], ['started', 'In progress'], ['done', 'Completed']].map(([v, t]) => `<option value="${v}" ${filt.status === v ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      </div>
      <div class="chips" role="group" aria-label="Operational domain">${domains.map(d => `<button class="chip" type="button" aria-pressed="${d === filt.domain}" data-domain="${esc(d)}">${esc(d)}</button>`).join('')}</div>
      <p class="sr" id="count" aria-live="polite"></p>
      <div class="case-list" id="list"></div>
    </section>`;
    const draw = () => {
      const q = filt.q.trim().toLowerCase();
      const rows = list.filter(c =>
        (filt.domain === 'All' || c.domain === filt.domain) &&
        (filt.industry === 'All' || c.industry === filt.industry) &&
        (filt.type === 'All' || c.type === filt.type) &&
        (filt.source === 'all' || (c.sourceType || 'illustrative') === filt.source) &&
        (filt.level === '0' || String(c.level) === filt.level) &&
        (filt.status === 'all' || statusOf(c.id) === filt.status) &&
        (!q || [c.title, c.hook, c.domain, c.industry, c.type, c.brief].join(' ').toLowerCase().includes(q)));
      $('#count').textContent = plural(rows.length, 'case') + ' shown';
      $('#list').innerHTML = rows.length ? rows.map(caseRow).join('') : '<p class="empty">No cases match these filters. <button class="linkish" id="clear" type="button">Clear filters</button></p>';
      const clr = $('#clear');
      if (clr) clr.onclick = () => { Object.assign(filt, { q: '', domain: 'All', industry: 'All', type: 'All', source: 'all', level: '0', status: 'all' }); cases(); };
    };
    $('#fq').oninput = e => { filt.q = e.target.value; draw(); };
    $('#fsource').onchange = e => { filt.source = e.target.value; draw(); };
    $('#findustry').onchange = e => { filt.industry = e.target.value; draw(); };
    $('#ftype').onchange = e => { filt.type = e.target.value; draw(); };
    $('#flevel').onchange = e => { filt.level = e.target.value; draw(); };
    $('#fstatus').onchange = e => { filt.status = e.target.value; draw(); };
    $$('.chip').forEach(b => b.onclick = () => { filt.domain = b.dataset.domain; $$('.chip').forEach(x => x.setAttribute('aria-pressed', x === b)); draw(); });
    draw();
  }

  /* ---------- case workspace ---------- */
  function exhibit(e, i) {
    return `<figure class="exhibit"><figcaption>Exhibit ${i + 1}: ${esc(e.title)}</figcaption>
      <div class="table-scroll"><table>${e.columns ? `<thead><tr>${e.columns.map(h => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead>` : ''}
      <tbody>${(e.rows || []).map(r => `<tr>${r.map(v => `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
      ${e.note ? `<p class="note">${esc(e.note)}</p>` : ''}</figure>`;
  }

  function questionHTML(s, q, i) {
    const rev = !!s.revealed[i], r = s.ratings[i];
    const nc = (s.numericChecks && s.numericChecks[i]) || null;
    const hasNum = q.eval && q.eval.type === 'numeric';
    return `<article class="q" data-i="${i}">
      <div class="q-top"><span class="q-num" aria-hidden="true">${i + 1}</span><h3>${esc(q.q)}</h3></div>
      ${hasNum ? `<div class="num-check">
        <label for="nc${i}">Quick numeric check</label>
        <input id="nc${i}" type="text" inputmode="decimal" placeholder="Enter value" value="${esc(nc?.raw || '')}" data-ninput="${i}">
        ${q.eval.unit ? `<span class="num-unit">${esc(q.eval.unit)}</span>` : ''}
        <button class="btn small ghost" type="button" data-ncheck="${i}">Check</button>
        <span class="num-fb ${nc ? (nc.status === 'correct' ? 'ok' : 'no') : ''}" id="nfb${i}" aria-live="polite">${nc ? esc(nc.message) : ''}</span>
      </div>` : ''}
      <label class="sr" for="a${i}">Your answer to question ${i + 1}</label>
      <textarea id="a${i}" data-answer="${i}" placeholder="Write your structure, workings and answer">${esc(s.answers[i] || '')}</textarea>
      <div class="q-actions">
        ${q.hint ? `<button class="btn small ghost" type="button" data-hint="${i}" aria-expanded="false" aria-controls="hint${i}">Show hint</button>` : ''}
        <button class="btn small" type="button" data-reveal="${i}" ${rev ? 'hidden' : ''}>Reveal model answer</button>
      </div>
      ${q.hint ? `<div class="hint" id="hint${i}" hidden><strong>Hint.</strong> ${esc(q.hint)}</div>` : ''}
      <div class="model" id="model${i}" ${rev ? '' : 'hidden'}>
        <h4>Model answer <span class="tag tag-subtle" style="margin-left:6px;font-size:11px">Verified workings</span></h4>${md(q.answer)}
        <div class="rate" role="group" aria-label="How did you do on question ${i + 1}?"><span>How did you do?</span>
          ${Object.entries(RATE).map(([k, t]) => `<button class="rate-btn ${k}" type="button" data-rate="${k}" data-i="${i}" aria-pressed="${r === k}">${t}</button>`).join('')}
        </div>
      </div>
    </article>`;
  }

  function caseView(id) {
    const c = findCase(id);
    if (!c) return notFound('That case isn\'t in the library. If it was a case you added, it may have been deleted.');
    const s = caseState(id);
    if (!s.numericChecks) s.numericChecks = {};
    if (!s.rubric) s.rubric = {};
    const persp = typeof PERSPECTIVES !== 'undefined' ? PERSPECTIVES.findByCaseId(id) : null;
    const srcBadge = sourceBadgeHTML(c);
    const refsHTML = (c.references && c.references.length)
      ? `<div class="ed-refs" style="margin-top:24px;padding:18px"><h2 style="font-size:17px;margin-bottom:8px">Sources &amp; references</h2><ol style="gap:6px">${c.references.map(r => `<li><strong>${esc(r.title)}</strong>${r.detail ? ` — ${esc(r.detail)}` : ''}${r.url ? ` <a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">Source ↗</a>` : ''}</li>`).join('')}</ol></div>`
      : '';
    let showTk = false, running = false, tick = null, saveT = null;
    main.innerHTML = `
    <section class="wrap case-head">
      <a class="back" href="#cases">Back to the library</a>
      <h1>${esc(c.title)}</h1>
      <div class="case-tags"><span class="tag">${esc(c.domain)}</span>${c.industry ? `<span class="tag tag-subtle">${esc(c.industry)}</span>` : ''}<span class="tag">${esc(c.type)}</span>${srcBadge}${levelBars(c.level)}${c.status === 'draft' ? '<span class="tag tag-model">Draft</span>' : ''}${c.custom ? '<span class="tag">Studio</span>' : ''}</div>
      <div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap">
        ${persp ? PERSPECTIVES.modeSwitch('solve', c.id, persp.slug) : ''}
        <div id="case-mode-slot"></div>
        <button class="btn small ghost" type="button" id="sharecase" style="margin-top:16px">Share Case Brief</button>
      </div>
      <div class="timer">
        <span class="timer-read" id="clock" role="timer" aria-label="Time spent">${clock(s.seconds)}</span>
        <span class="timer-target">Target ${c.minutes} min</span>
        <button class="btn small" type="button" id="clockbtn">${s.seconds ? 'Resume timer' : 'Start timer'}</button>
        <button class="btn small ghost" type="button" id="clockreset">Reset</button>
      </div>
    </section>
    <section class="wrap ws">
      <div class="brief"><h2>The brief</h2>${md(c.brief)}${(c.exhibits || []).map(exhibit).join('')}${c.sourceNote ? `<p class="ed-disclosure" style="margin-top:18px;font-size:13px"><strong>Source note:</strong> ${esc(c.sourceNote)}</p>` : ''}${refsHTML}</div>
      <div class="questions"><h2>Questions</h2>${c.questions.map((q, i) => questionHTML(s, q, i)).join('')}<div class="wrapup" id="wrapup"></div></div>
    </section>`;
    const scb = $('#sharecase');
    if (scb && typeof UNFOLD_SHARE !== 'undefined') scb.onclick = () => UNFOLD_SHARE.open(c, 'case');
    if (!persp && typeof PERSPECTIVES !== 'undefined') {
      PERSPECTIVES.ensureLoaded().then(() => {
        if (location.hash !== '#case/' + encodeURIComponent(id) && location.hash !== '#case/' + id) return;
        const found = PERSPECTIVES.findByCaseId(id);
        const slot = $('#case-mode-slot');
        if (found && slot && !$('.mode-switch')) slot.outerHTML = PERSPECTIVES.modeSwitch('solve', c.id, found.slug);
      });
    }

    const persist = () => { clearTimeout(saveT); saveT = setTimeout(() => save(id), 450); };
    const paint = () => { const el = $('#clock'); el.textContent = clock(s.seconds); el.classList.toggle('over', s.seconds > c.minutes * 60); };
    paint();
    const stop = () => { running = false; clearInterval(tick); save(id); };
    $('#clockbtn').onclick = e => {
      if (running) { stop(); e.target.textContent = 'Resume timer'; return; }
      running = true; markActive(); e.target.textContent = 'Pause timer';
      tick = setInterval(() => { s.seconds++; paint(); if (s.seconds % 5 === 0) save(id); }, 1000);
    };
    $('#clockreset').onclick = () => { stop(); s.seconds = 0; paint(); $('#clockbtn').textContent = 'Start timer'; save(id); };
    onLeave(() => { stop(); clearTimeout(saveT); if (statusOf(id) === 'new' && !s.completed) { delete S.cases[id]; save(); } });

    main.oninput = e => {
      if (e.target.dataset.answer != null) {
        s.answers[e.target.dataset.answer] = e.target.value; markActive(); persist();
      } else if (e.target.dataset.rubric != null) {
        const k = e.target.dataset.rubric;
        s.rubric[k] = Number(e.target.value);
        const out = main.querySelector(`[data-rout="${k}"]`);
        const dim = UNFOLD_SCORING.rubricDef().find(d => d.id === k);
        if (out && dim) out.textContent = `${s.rubric[k]} / ${dim.max}`;
        const sum = UNFOLD_SCORING.summarize(c, s);
        s.score = typeof sum.total === 'number' ? sum.total : undefined;
        const tot = main.querySelector('.rubric-total b');
        if (tot) tot.textContent = sum.hasRubric ? sum.total : '–';
        markActive(); persist();
      }
    };
    main.onchange = e => {
      if (e.target.dataset.rubric != null) wrap();
    };
    main.onclick = e => {
      const t = e.target.closest('button');
      if (!t) return;
      if (t.dataset.hint != null) {
        const h = $('#hint' + t.dataset.hint), open = h.hidden;
        h.hidden = !open; t.setAttribute('aria-expanded', open); t.textContent = open ? 'Hide hint' : 'Show hint';
      } else if (t.dataset.ncheck != null) {
        const i = t.dataset.ncheck;
        const inp = $('#nc' + i), fb = $('#nfb' + i);
        const res = UNFOLD_SCORING.checkNumeric(c.questions[i].eval, inp.value);
        if (!res) return;
        s.numericChecks[i] = { ...res, raw: inp.value };
        fb.className = 'num-fb ' + (res.status === 'correct' ? 'ok' : 'no');
        fb.textContent = res.message;
        markActive(); save(id); wrap();
      } else if (t.dataset.reveal != null) {
        const i = t.dataset.reveal;
        if (!s.completed) s.assisted = true;
        s.revealed[i] = true; markActive(); save(id);
        t.hidden = true; const m = $('#model' + i); m.hidden = false; m.querySelector('h4').setAttribute('tabindex', '-1'); m.querySelector('h4').focus();
        wrap();
      } else if (t.dataset.rate) {
        const i = t.dataset.i; s.ratings[i] = t.dataset.rate; save(id);
        $$(`[data-rate][data-i="${i}"]`).forEach(b => b.setAttribute('aria-pressed', b === t));
        wrap();
      }
    };
    onLeave(() => { main.oninput = null; main.onchange = null; main.onclick = null; });

    function nextCase() {
      const list = allCases(), at = list.findIndex(x => x.id === id);
      for (let k = 1; k < list.length; k++) { const n = list[(at + k) % list.length]; if (statusOf(n.id) !== 'done') return n; }
      return null;
    }
    function wrap() {
      const total = c.questions.length, done = c.questions.filter((_, i) => s.revealed[i]).length;
      const rated = Object.values(s.ratings), nailed = rated.filter(r => r === 'nail').length;
      const nx = nextCase(), fw = (c.frameworks || []).map(f => FRAMEWORKS.find(x => x.id === f)).filter(Boolean);
      const open = done === total || showTk || Boolean(s.completed);
      const sum = UNFOLD_SCORING.summarize(c, s);
      if (typeof sum.total === 'number') s.score = sum.total;
      $('#wrapup').innerHTML = `<h2>Wrap-up &amp; evaluation</h2>
        ${done < total ? `<p>You've revealed ${done} of ${total} model answers. Takeaways open once you've worked every question${showTk ? '.' : ', or you can <button class="linkish" type="button" id="showtk">show them now</button>.'}</p>` : `<p>You rated yourself "Nailed it" on ${nailed} of ${total} questions.</p>`}
        <div ${open ? '' : 'hidden'}>
          <h3>Takeaways</h3><ul>${(c.takeaways || []).map(t => `<li>${esc(t)}</li>`).join('')}</ul>
          ${fw.length ? `<h3>Frameworks used</h3><div class="fw-links">${fw.map(f => `<a class="tag" href="#toolkit/${f.id}">${esc(f.name)}</a>`).join('')}</div>` : ''}
        </div>
        ${typeof UNFOLD_SCORING !== 'undefined' ? UNFOLD_SCORING.renderRubricUI(c, s) : ''}
        ${(s.completed || sum.hasRubric || sum.numChecked > 0) && typeof UNFOLD_SCORING !== 'undefined' ? UNFOLD_SCORING.renderResults(c, s, allCases(), statusOf, clock, FRAMEWORKS) : ''}
        <div class="actions">
          ${s.completed ? `<p class="done-note"><span class="lamp done" aria-hidden="true"></span>Completed on ${new Date(s.completed).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</p><button class="btn ghost small" type="button" id="reopen">Mark as not completed</button>` : '<button class="btn" type="button" id="complete">Mark case completed</button>'}
          ${nx ? `<a class="btn ghost" href="#case/${encodeURIComponent(nx.id)}">Next case: ${esc(nx.title)}</a>` : ''}
        </div>`;
      const st = $('#showtk'); if (st) st.onclick = () => { showTk = true; wrap(); };
      const cp = $('#complete'); if (cp) cp.onclick = () => { s.completed = Date.now(); markActive(); stop(); $('#clockbtn').textContent = 'Resume timer'; save(id); wrap(); };
      const ro = $('#reopen'); if (ro) ro.onclick = () => { delete s.completed; save(id); wrap(); };
    }
    wrap();
  }

  /* ---------- brain gym ---------- */
  function gym() {
    const hist = S.drills.slice(-5).reverse();
    main.innerHTML = `
    <section class="wrap page-head">
      <h1>Brain gym</h1>
      <p class="lede">Ten quick questions on the maths operators do in their heads: percentages, margins, takt time, inventory and capacity. Fast, approximate and right is the goal.</p>
    </section>
    <section class="wrap" style="margin-top:32px">
      <h2>Choose a set</h2>
      <div class="set-grid">${DRILLS.SETS.map(s => `<button class="set-card" type="button" data-set="${s.id}"><strong>${esc(s.name)}</strong><span>${esc(s.desc)}</span></button>`).join('')}</div>
    </section>
    ${hist.length ? `<section class="wrap"><h2>Your recent sets</h2><ul class="review">${hist.map(d => `<li><span class="lamp ${d.score >= 8 ? 'done' : d.score >= 5 ? 'started' : 'no'}" aria-hidden="true"></span><span><strong>${d.score} of ${d.total}</strong> in ${esc(DRILLS.SETS.find(x => x.id === d.set)?.name || 'Mixed warm-up')}<small>${new Date(d.date).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}, ${clock(d.seconds)}</small></span></li>`).join('')}</ul></section>` : ''}`;
    $$('[data-set]').forEach(b => b.onclick = () => runSet(b.dataset.set));
  }

  function runSet(setId) {
    const set = DRILLS.SETS.find(x => x.id === setId), qs = DRILLS.makeSet(setId, 10), results = [];
    const t0 = Date.now(); let i = 0;
    const tick = setInterval(() => { const el = $('#gclock'); if (el) el.textContent = clock(Math.floor((Date.now() - t0) / 1000)); }, 1000);
    onLeave(() => clearInterval(tick));
    markActive();
    const show = () => {
      const q = qs[i];
      main.innerHTML = `<section class="wrap page-head">
        <div class="gym-bar"><span>${esc(set.name)}</span><span>Question ${i + 1} of ${qs.length}</span><span id="gclock" aria-label="Time">${clock(Math.floor((Date.now() - t0) / 1000))}</span><button class="linkish" type="button" id="quit">End set</button></div>
        <div class="progress" aria-hidden="true"><i style="width:${i / qs.length * 100}%"></i></div>
        <form class="gym-card" id="gform" novalidate>
          <p class="gym-topic">${esc(q.topic)}</p>
          <h1 class="gym-q">${esc(q.q)}</h1>
          <div class="gym-input"><label class="sr" for="gans">Your answer</label><input id="gans" type="text" inputmode="decimal" autocomplete="off">${q.unit ? `<span>${esc(q.unit)}</span>` : ''}</div>
          <button class="btn" id="gcheck">Check answer</button>
          <div id="gfb" aria-live="polite"></div>
        </form></section>`;
      const input = $('#gans'); input.focus();
      $('#quit').onclick = () => finish();
      $('#gform').onsubmit = e => {
        e.preventDefault();
        if (results[i]) { next(); return; }
        const ok = DRILLS.check(q, input.value);
        if (ok === null) { $('#gfb').innerHTML = '<div class="feedback no"><strong>Enter a number.</strong>Digits only. Commas, ₹ and % are fine.</div>'; return; }
        results[i] = { q, given: input.value, ok };
        input.readOnly = true;
        $('#gfb').innerHTML = `<div class="feedback ${ok ? 'ok' : 'no'}"><strong>${ok ? 'Correct.' : `Not quite. The answer is ${DRILLS.fmt(q.answer)}${q.unit === '%' ? '%' : q.unit ? ' ' + esc(q.unit.replace('rupees ', '')) : ''}.`}</strong>${esc(q.explain)}</div>`;
        const btn = $('#gcheck'); btn.textContent = i + 1 < qs.length ? 'Next question' : 'See my score'; btn.focus();
      };
    };
    const next = () => { i++; if (i < qs.length) show(); else finish(); };
    const finish = () => {
      clearInterval(tick);
      const answered = results.filter(Boolean), score = answered.filter(r => r.ok).length, secs = Math.floor((Date.now() - t0) / 1000);
      if (answered.length) {
        const entry = { date: Date.now(), set: setId, score, total: answered.length, seconds: secs };
        S.drills.push(entry); save();
        if (typeof UNFOLD_AUTH !== 'undefined' && UNFOLD_AUTH.getUser()) UNFOLD_AUTH.pushDrill(entry);
      }
      main.innerHTML = `<section class="wrap page-head">
        <h1>Set finished</h1>
        <p class="score-big">${score}<span style="font-size:.4em;color:var(--ink-2)"> of ${answered.length}</span></p>
        <p class="lede">${answered.length ? `${clock(secs)} in total, about ${Math.round(secs / answered.length)} seconds a question.` : 'No questions answered, so nothing was saved.'}</p>
        <div class="actions"><button class="btn amber" type="button" id="again">Run another ${esc(set.name.toLowerCase())} set</button><a class="btn ghost" href="#gym">Choose a different set</a></div>
        ${answered.length ? `<h2 style="margin-top:48px">Review</h2><ul class="review">${answered.map(r => `<li><span class="lamp ${r.ok ? 'done' : 'no'}" role="img" aria-label="${r.ok ? 'Correct' : 'Incorrect'}"></span><span>${esc(r.q.q)}<small>You said ${esc(r.given)}. Answer: ${DRILLS.fmt(r.q.answer)}${r.q.unit === '%' ? '%' : ''}. ${esc(r.q.explain)}</small></span></li>`).join('')}</ul>` : ''}
      </section>`;
      $('#again').onclick = () => runSet(setId);
    };
    show();
  }

  /* ---------- toolkit ---------- */
  function toolkit(open) {
    const usedIn = id => allCases().filter(c => (c.frameworks || []).includes(id));
    main.innerHTML = `
    <section class="wrap page-head">
      <h1>Toolkit</h1>
      <p class="lede">The method, frameworks and vocabulary behind every case. Read it before a case, or come back when a model answer uses something new.</p>
    </section>
    <section class="wrap" style="margin-top:40px">
      <h2>The UNFOLD method</h2>
      <ol class="method">${METHOD.map(([l, t, d]) => `<li><b aria-hidden="true">${l}</b><div><h3>${esc(t)}</h3><p>${esc(d)}</p></div></li>`).join('')}</ol>
    </section>
    <section class="wrap">
      <h2>Frameworks</h2>
      <div class="fw-list">${FRAMEWORKS.map(f => {
        const u = usedIn(f.id);
        return `<details class="fw" id="fw-${f.id}" ${f.id === open ? 'open' : ''}><summary><span class="fw-name">${esc(f.name)}</span><span class="fw-when">${esc(f.when)}</span></summary>
          <div class="fw-body">${md(f.body)}${u.length ? `<p class="used">Practise it in: ${u.map(c => `<a href="#case/${encodeURIComponent(c.id)}">${esc(c.title)}</a>`).join(', ')}</p>` : ''}</div></details>`;
      }).join('')}</div>
    </section>
    <section class="wrap">
      <h2>Concepts</h2>
      <label class="field" style="max-width:420px"><span>Search terms</span><input id="tq" type="search" placeholder="OEE, takt, safety stock…"></label>
      <dl class="glossary" id="gl"></dl>
    </section>`;
    const draw = () => {
      const q = $('#tq').value.toLowerCase();
      const rows = TERMS.filter(t => t.join(' ').toLowerCase().includes(q));
      $('#gl').innerHTML = rows.length ? rows.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('') : '<p class="empty">No terms match. Try a shorter word.</p>';
    };
    $('#tq').oninput = draw; draw();
    if (open) { const el = $('#fw-' + open); if (el) setTimeout(() => el.scrollIntoView({ block: 'start' }), 0); }
  }

  /* ---------- progress ---------- */
  function streak() {
    const set = new Set(S.days); let n = 0; const d = new Date();
    if (!set.has(dayKey(d))) d.setDate(d.getDate() - 1);
    while (set.has(dayKey(d))) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  function drillChart(list) {
    const W = 560, H = 180, pad = 28, bw = (W - pad) / Math.max(list.length, 1);
    return `<svg class="chart" viewBox="0 0 ${W} ${H + 24}" role="img" aria-label="Scores for your last ${list.length} brain-gym sets">
      ${[0, 5, 10].map(v => `<line x1="${pad}" x2="${W}" y1="${H - v / 10 * (H - 10)}" y2="${H - v / 10 * (H - 10)}" stroke="#333331" stroke-width="1"/><text x="${pad - 8}" y="${H - v / 10 * (H - 10) + 4}" font-size="12" text-anchor="end" fill="#a8a79f">${v}</text>`).join('')}
      ${list.map((d, i) => { const v = d.score / d.total * 10, h = v / 10 * (H - 10), x = pad + i * bw + bw * .2; return `<rect x="${x}" y="${H - h}" width="${bw * .6}" height="${h}" rx="2" fill="${v >= 8 ? '#d7ff3f' : v >= 5 ? '#7d9431' : '#ff7043'}"><title>${d.score} of ${d.total}</title></rect><text x="${x + bw * .3}" y="${H + 18}" font-size="11" text-anchor="middle" fill="#a8a79f">${new Date(d.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</text>`; }).join('')}
    </svg>`;
  }
  function progress() {
    const list = allCases(), st = list.map(c => statusOf(c.id));
    const count = k => st.filter(x => x === k).length, done = count('done'), started = count('started'), fresh = count('new');
    const attempted = done + started;
    const totalSecs = Object.values(S.cases).reduce((sum, x) => sum + (x.seconds || 0), 0) + S.drills.reduce((sum, d) => sum + (d.seconds || 0), 0);
    const totalHrs = totalSecs >= 3600 ? `${(totalSecs / 3600).toFixed(1)} h` : `${Math.round(totalSecs / 60)} min`;
    const scored = list.map(c => S.cases[c.id]?.score).filter(v => typeof v === 'number');
    const avgScore = scored.length ? Math.round(scored.reduce((a, b) => a + b, 0) / scored.length) : null;
    const ratings = Object.values(S.cases).flatMap(s => Object.values(s.ratings || {}));
    const rc = k => ratings.filter(r => r === k).length;
    const best = S.drills.reduce((m, d) => Math.max(m, d.score), 0);
    const empty = !attempted && !S.drills.length;

    // Performance by operational domain
    const domains = [...new Set(list.map(c => c.domain))];
    const domStats = domains.map(dom => {
      const group = list.filter(c => c.domain === dom);
      const dDone = group.filter(c => statusOf(c.id) === 'done').length;
      const dScores = group.map(c => S.cases[c.id]?.score).filter(v => typeof v === 'number');
      const dAvg = dScores.length ? Math.round(dScores.reduce((a, b) => a + b, 0) / dScores.length) : null;
      return { dom, total: group.length, done: dDone, pct: Math.round(dDone / Math.max(1, group.length) * 100), avg: dAvg };
    }).sort((a, b) => b.pct - a.pct || a.dom.localeCompare(b.dom));

    // Recommended next steps
    const weakest = domStats.filter(d => d.done < d.total).sort((a, b) => (a.avg ?? 50) - (b.avg ?? 50) || a.pct - b.pct);
    const nextCases = [];
    weakest.slice(0, 3).forEach(w => {
      const pick = list.find(c => c.domain === w.dom && statusOf(c.id) !== 'done');
      if (pick) nextCases.push(pick);
    });

    const user = typeof UNFOLD_AUTH !== 'undefined' ? UNFOLD_AUTH.getUser() : null;
    const authCfg = typeof UNFOLD_AUTH !== 'undefined' && UNFOLD_AUTH.isConfigured();
    main.innerHTML = `
    <section class="wrap page-head">
      <h1>Your learning dashboard</h1>
      <p class="lede">${user ? `Signed in as <strong>${esc(UNFOLD_AUTH.getProfile()?.full_name || user.email)}</strong>. Your progress syncs privately to your account.` : authCfg ? 'Viewing as guest (saved in this browser). Sign in to sync records privately across devices.' : 'Running in guest browser-local mode. Export your backup anytime, or configure Supabase (see SUPABASE_SETUP.md) for cross-device accounts.'}</p>
      ${empty ? `<div class="actions"><a class="btn amber" href="#case/${encodeURIComponent(caseOfDay().id)}">Start today's case</a><a class="btn ghost" href="#perspectives">Read a Perspective</a><a class="btn ghost" href="#gym">Run a brain-gym set</a></div>` : ''}
      <div class="stat-row">
        <div class="stat"><b>${attempted}<small style="font-size:.45em;color:var(--ink-2)"> / ${list.length}</small></b><span>Attempted (${done} completed)</span></div>
        <div class="stat"><b>${avgScore != null ? avgScore : '–'}<small style="font-size:.45em;color:var(--ink-2)">${avgScore != null ? ' / 100' : ''}</small></b><span>Average case score</span></div>
        <div class="stat"><b>${totalHrs}</b><span>Time spent learning</span></div>
        <div class="stat"><b>${streak()}</b><span>Day streak</span></div>
        <div class="stat"><b>${S.drills.length ? `${best}/10` : '–'}</b><span>Best brain-gym (${S.drills.length} sets)</span></div>
      </div>
    </section>
    <section class="wrap two-col">
      <div>
        <h2>Performance by domain</h2>
        <div class="dom-bars">${domStats.map(d => `<div class="dom-bar-row">
          <div class="dom-bar-top"><span>${esc(d.dom)}</span><b>${d.done}/${d.total} done${d.avg != null ? ` · avg ${d.avg}/100` : ''}</b></div>
          <div class="cbar-track"><i class="cbar-fill ${d.pct === 100 ? 'lime' : d.pct > 0 ? '' : ''}" style="width:${Math.max(d.done ? 6 : 0, d.pct)}%"></i></div>
        </div>`).join('')}</div>
        <h3 style="margin-top:28px">Question self-ratings</h3>
        ${ratings.length ? `<div class="andon-bar" role="img" aria-label="${rc('nail')} nailed, ${rc('partial')} partly, ${rc('miss')} missed"><i style="width:${rc('nail') / ratings.length * 100}%;background:var(--green)"></i><i style="width:${rc('partial') / ratings.length * 100}%;background:var(--amber)"></i><i style="width:${rc('miss') / ratings.length * 100}%;background:var(--red)"></i></div>
        <div class="legend"><span>Nailed it ${rc('nail')}</span><span>Partly there ${rc('partial')}</span><span>Missed it ${rc('miss')}</span></div>` : '<p class="empty">Rate yourself after revealing a model answer and the split shows here.</p>'}
      </div>
      <div>
        <h2>Brain-gym scores</h2>
        ${S.drills.length ? drillChart(S.drills.slice(-12)) : '<p class="empty">Your last 12 sets will chart here.</p>'}
        ${nextCases.length ? `<h3 style="margin-top:28px">Recommended next steps</h3>
        <div class="next-grid">${nextCases.map(nc => `<a class="next-card" href="#case/${encodeURIComponent(nc.id)}"><span class="eyebrow">${esc(nc.domain)} · ${sourceShort(nc)}</span><strong>${esc(nc.title)}</strong><span>${LEVELS[nc.level]} · ${nc.minutes} min</span></a>`).join('')}</div>` : ''}
      </div>
    </section>
    <section class="wrap">
      <h2>Case-solving history</h2>
      <div class="table-scroll"><table class="data-table"><thead><tr><th scope="col">Case</th><th scope="col">Source</th><th scope="col">Status</th><th scope="col">Attempt</th><th scope="col">Score</th><th scope="col">Time</th></tr></thead>
      <tbody>${list.map((c, k) => {
        const s = S.cases[c.id] || {};
        const att = st[k] === 'new' ? '–' : s.assisted ? 'Assisted' : 'Independent';
        return `<tr><td><a href="#case/${encodeURIComponent(c.id)}">${esc(c.title)}</a></td><td>${esc(sourceShort(c))}</td><td><span class="lamp ${st[k]}" aria-hidden="true"></span> ${STATUS_LABEL[st[k]]}</td><td>${att}</td><td>${typeof s.score === 'number' ? `${s.score}/100` : '–'}</td><td>${s.seconds ? clock(s.seconds) : '–'}</td></tr>`;
      }).join('')}</tbody></table></div>
    </section>
    <section class="wrap">
      <h2>Your data</h2>
      <div class="actions">
        <button class="btn ghost" type="button" id="exp">Export progress</button>
        <button class="btn ghost" type="button" id="imp">Import progress</button>
        <button class="btn ghost" type="button" id="pauth">${user ? 'Account &amp; sync' : 'Sign in / Cloud sync'}</button>
        <button class="btn danger" type="button" id="reset">Reset progress</button>
        <input type="file" id="impfile" accept=".json,application/json" hidden>
      </div>
      <p class="msg" id="pmsg" role="status"></p>
    </section>`;
    $('#pauth').onclick = openAuthModal;
    $('#exp').onclick = () => download(JSON.stringify(S, null, 2), `unfold-progress-${dayKey()}.json`);
    $('#imp').onclick = () => $('#impfile').click();
    $('#impfile').onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      try {
        const d = JSON.parse(await f.text());
        if (!d || typeof d !== 'object' || typeof d.cases !== 'object' || !Array.isArray(d.drills)) throw Error();
        if (!confirm('Replace your current progress with the imported file?')) return;
        S = { ...blank(), ...d }; save(); progress();
        $('#pmsg').className = 'msg ok'; $('#pmsg').textContent = 'Progress imported.';
      } catch { $('#pmsg').className = 'msg err'; $('#pmsg').textContent = 'That file isn\'t an UNFOLD progress export. Choose a file made with Export progress.'; }
    };
    $('#reset').onclick = () => {
      if (!confirm('Reset all answers, ratings, timers and brain-gym scores? Cases you added are kept. This can\'t be undone.')) return;
      S = { ...blank(), custom: S.custom }; save(); progress();
      $('#pmsg').className = 'msg ok'; $('#pmsg').textContent = 'Progress reset.';
    };
  }

  /* ---------- add a case ---------- */
  const EXAMPLE = {
    title: 'Why is the canteen queue 20 minutes long?',
    domain: 'Service operations', type: 'Diagnostic', level: 1, minutes: 15,
    hook: '600 workers, one 30-minute lunch break and a queue that eats half of it.',
    board: [['600', 'Workers at lunch'], ['20 min', 'Average wait'], ['2', 'Serving counters']],
    brief: 'A plant canteen serves 600 workers in a single 30-minute lunch break. Workers say they spend most of the break queuing.\n\nThe HR head asks whether a third counter is needed.',
    exhibits: [{ title: 'Canteen data', columns: ['Measure', 'Value'], rows: [['Counters', '2'], ['Time to serve one person', '20 seconds'], ['Arrivals', 'Almost all in the first 5 minutes']] }],
    questions: [
      { q: 'What is the serving capacity in 30 minutes?', hint: 'Seconds available ÷ seconds per person, per counter.', answer: '2 counters × 1,800 seconds ÷ 20 seconds = **180 people every 30 minutes**, against 600 workers.' },
      { q: 'What would you recommend?', answer: '- Stagger lunch breaks across departments.\n- Pre-plate standard meals to cut serving time.\n- Only then consider a third counter.' }
    ],
    takeaways: ['Peaks, not averages, create queues.', 'Shift demand before adding capacity.'],
    frameworks: ['capacity']
  };
  const AI_PROMPT = `Write an operations case study for interview practice as JSON only, with these keys:
title (string), domain (string, e.g. Manufacturing, Inventory, Supply chain, Commercial, Service operations, Leadership), type (Diagnostic, Decision, Estimation or Open-ended), level (1, 2 or 3), minutes (number), hook (one sentence), board (array of three [value, label] pairs), brief (string; blank line between paragraphs), exhibits (array of {title, columns: [..], rows: [[..]], note}), questions (array of {q, hint, answer}; answers may use "- " bullets and **bold**), takeaways (array of strings), frameworks (array of ids from: ${FRAMEWORKS.map(f => f.id).join(', ')}).
Use realistic numbers and check every calculation in the answers. Do not present an invented company as real.`;

  function validate(o) {
    const errs = [];
    const str = (k, req) => { if (o[k] == null) { if (req) errs.push(`"${k}" is missing.`); } else if (typeof o[k] !== 'string' || !o[k].trim()) errs.push(`"${k}" must be text.`); };
    if (!o || typeof o !== 'object' || Array.isArray(o)) return { errs: ['The JSON must be a single object, starting with { and ending with }.'] };
    str('title', true); str('brief', true); ['domain', 'type', 'hook'].forEach(k => str(k));
    if (!Array.isArray(o.questions) || !o.questions.length) errs.push('"questions" must be a list with at least one question.');
    else o.questions.forEach((q, i) => { if (!q || typeof q.q !== 'string' || typeof q.answer !== 'string') errs.push(`Question ${i + 1} needs "q" and "answer" as text.`); });
    if (o.exhibits != null && (!Array.isArray(o.exhibits) || o.exhibits.some(e => !e || !Array.isArray(e.rows)))) errs.push('Each exhibit needs "rows" as a list of lists.');
    if (o.board != null && (!Array.isArray(o.board) || o.board.some(b => !Array.isArray(b) || b.length !== 2))) errs.push('"board" must be a list of [value, label] pairs.');
    if (o.takeaways != null && !Array.isArray(o.takeaways)) errs.push('"takeaways" must be a list of text.');
    if (errs.length) return { errs };
    const slug = (o.id || o.title).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'case';
    const id = CASES.some(c => c.id === slug) ? slug + '-own' : slug;
    const lvl = [1, 2, 3].includes(Number(o.level)) ? Number(o.level) : 2;
    return { errs, c: {
      id, title: o.title.trim(), domain: o.domain || 'Custom', type: o.type || 'Diagnostic', level: lvl, minutes: Number(o.minutes) > 0 ? Math.round(o.minutes) : 20,
      hook: o.hook || '', board: o.board || [], brief: o.brief, exhibits: (o.exhibits || []).map(e => ({ title: String(e.title || 'Data'), columns: Array.isArray(e.columns) ? e.columns.map(String) : null, rows: e.rows.map(r => (Array.isArray(r) ? r : [r]).map(String)), note: e.note ? String(e.note) : '' })),
      questions: o.questions.map(q => ({ q: q.q, hint: typeof q.hint === 'string' ? q.hint : '', answer: q.answer })),
      takeaways: (o.takeaways || []).map(String), frameworks: Array.isArray(o.frameworks) ? o.frameworks.filter(f => FRAMEWORKS.some(x => x.id === f)) : []
    } };
  }

  /* ---------- studio: form, Word upload, JSON ---------- */
  const DRAFT_KEY = 'unfold.draft';
  const TYPES = ['Diagnostic', 'Decision', 'Estimation', 'Open-ended'];
  const emptyDraft = () => ({ id: '', title: '', hook: '', domain: '', type: 'Diagnostic', level: 2, minutes: 20, board: [['', ''], ['', ''], ['', '']], brief: '', exhibits: [], questions: [{ q: '', hint: '', answer: '' }], takeaways: '', frameworks: [] });
  const tableText = e => (e.columns ? [e.columns] : []).concat(e.rows).map(r => r.join(' | ')).join('\n');
  function caseToDraft(c) {
    const board = (c.board || []).slice(0, 3).map(b => [String(b[0] ?? ''), String(b[1] ?? '')]);
    while (board.length < 3) board.push(['', '']);
    return {
      id: c.id || '', title: c.title || '', hook: c.hook || '', domain: c.domain || '', type: TYPES.includes(c.type) ? c.type : 'Diagnostic',
      level: [1, 2, 3].includes(Number(c.level)) ? Number(c.level) : 2, minutes: Number(c.minutes) > 0 ? Number(c.minutes) : 20, board, brief: c.brief || '',
      exhibits: (c.exhibits || []).map(e => ({ title: e.title || '', table: tableText({ columns: e.columns, rows: e.rows || [] }), head: !!(e.columns && e.columns.length), note: e.note || '' })),
      questions: (c.questions && c.questions.length ? c.questions : [{ q: '', hint: '', answer: '' }]).map(q => ({ q: q.q || '', hint: q.hint || '', answer: q.answer || '' })),
      takeaways: (c.takeaways || []).join('\n'), frameworks: (c.frameworks || []).slice()
    };
  }
  function draftToCase(d) {
    const cells = l => l.split(/\t|\|/).map(s => s.trim());
    return {
      id: d.id || undefined, title: d.title.trim(), hook: d.hook.trim(), domain: d.domain.trim() || 'Custom', type: d.type, level: Number(d.level), minutes: Number(d.minutes) || 20,
      board: d.board.filter(b => b[0].trim() && b[1].trim()).map(b => [b[0].trim(), b[1].trim()]),
      brief: d.brief.trim(),
      exhibits: d.exhibits.map(e => {
        const lines = e.table.split('\n').filter(l => l.trim()).map(l => cells(l.replace(/^\s*\||\|\s*$/g, '')));
        return { title: e.title.trim() || 'Data', columns: e.head && lines.length > 1 ? lines[0] : null, rows: e.head && lines.length > 1 ? lines.slice(1) : lines, note: e.note.trim() };
      }).filter(e => e.rows.length),
      questions: d.questions.filter(q => q.q.trim() || q.answer.trim()).map(q => ({ q: q.q.trim(), hint: q.hint.trim(), answer: q.answer.trim() })),
      takeaways: d.takeaways.split('\n').map(s => s.replace(/^\s*[-•*]\s*/, '').trim()).filter(Boolean),
      frameworks: d.frameworks
    };
  }
  let draft = (() => { try { return { ...emptyDraft(), ...JSON.parse(localStorage.getItem(DRAFT_KEY)) }; } catch { return emptyDraft(); } })();
  let studioMode = 'form';
  const saveDraft = () => { try { localStorage.setItem(DRAFT_KEY, JSON.stringify(draft)); } catch { /* ignore */ } };

  function studio() {
    if (typeof UNFOLD_STUDIO !== 'undefined') {
      UNFOLD_STUDIO.render(main, {
        allCases,
        customCases: S.custom,
        frameworks: FRAMEWORKS,
        saveCustom: obj => { S.custom = S.custom.filter(x => x.id !== obj.id).concat(obj); save(); },
        deleteCustom: id => { S.custom = S.custom.filter(x => x.id !== id); delete S.cases[id]; save(); },
        onRefreshCases: async () => { await loadCloudCases(); },
        renderCaseRow: caseRow,
        openAuth: openAuthModal
      });
      return;
    }
    const domains = [...new Set(allCases().map(c => c.domain))];
    main.innerHTML = `
    <section class="wrap page-head">
      <h1>Add your own case</h1>
      <p class="lede">Type a case into the form, or upload a Word file and the form fills itself. Check it, then save. Cases you add stay in this browser.</p>
      <div class="chips" role="group" aria-label="How do you want to add the case?">
        <button class="chip" type="button" data-mode="form" aria-pressed="${studioMode === 'form'}">Type it in</button>
        <button class="chip" type="button" data-mode="word" aria-pressed="${studioMode === 'word'}">Upload a Word file</button>
        <button class="chip" type="button" data-mode="json" aria-pressed="${studioMode === 'json'}">Paste JSON</button>
      </div>
    </section>

    <section class="wrap studio-panel" data-panel="word" ${studioMode === 'word' ? '' : 'hidden'}>
      <div class="studio">
        <div>
          <label class="drop" id="drop">
            <input type="file" id="wordfile" accept=".docx,.txt,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain">
            <span class="drop-big">Drop a Word file here</span>
            <span>or <u>choose a file</u> (.docx or .txt)</span>
          </label>
          <p class="msg" id="wmsg" role="status"></p>
          <div class="actions"><a class="btn" href="assets/unfold-case-template.docx" download>Download the Word template</a></div>
        </div>
        <aside class="spec">
          <h2>How to write it in Word</h2>
          <p>Start each part with its label. Labels can be headings or bold text with a colon.</p>
          <ul class="spec-list">
            <li><b>Title:</b> the case name</li>
            <li><b>Hook:</b> one line that makes people want to open it</li>
            <li><b>Domain:</b>, <b>Type:</b>, <b>Level:</b> (Foundation, Intermediate or Advanced), <b>Minutes:</b></li>
            <li><b>Key numbers</b>, then up to three lines like <code>600 | Workers at lunch</code></li>
            <li><b>Brief</b>, then the situation in normal paragraphs and bullets</li>
            <li><b>Table: name</b>, then a Word table. A <b>Note:</b> line under it is optional</li>
            <li><b>Question 1:</b>, then <b>Hint:</b> (optional) and <b>Answer:</b>. Repeat for each question</li>
            <li><b>Takeaways</b>, then a bullet list</li>
            <li><b>Frameworks:</b> names from the toolkit, separated by commas</li>
          </ul>
          <p>Nothing is uploaded anywhere. The file is read in your browser and fills the form for you to check.</p>
        </aside>
      </div>
    </section>

    <section class="wrap studio-panel" data-panel="json" ${studioMode === 'json' ? '' : 'hidden'}>
      <div class="studio">
        <div>
          <label class="field"><span>Case JSON</span><textarea id="json" class="code" spellcheck="false" placeholder="Paste case JSON here"></textarea></label>
          <div class="actions"><button class="btn" type="button" id="usejson">Put it in the form</button><button class="btn ghost" type="button" id="prompt">Copy AI prompt</button><button class="btn ghost" type="button" id="ex">Show the example</button></div>
          <p class="msg" id="jmsg" role="status"></p>
        </div>
        <aside class="spec">
          <h2>For AI-written cases</h2>
          <p>Copy AI prompt gives you instructions to paste into an AI assistant so it answers with a case in this format. Paste its answer here and press Put it in the form. Check the numbers before you save.</p>
        </aside>
      </div>
    </section>

    <section class="wrap studio-panel" data-panel="form" ${studioMode === 'form' ? '' : 'hidden'}>
      <form id="caseform" class="caseform" novalidate></form>
    </section>
    <section class="wrap" id="previewwrap" hidden><h2>Preview</h2><div class="preview-box" id="preview"></div></section>
    <section class="wrap">
      <div class="section-head"><h2>Your cases</h2>${S.custom.length ? '<button class="btn ghost small" type="button" id="expcases">Export your cases</button>' : ''}</div>
      <div class="case-list">${S.custom.length ? S.custom.map(c => `<div class="case-row"><span class="lamp ${statusOf(c.id)}" aria-hidden="true"></span><span><strong>${esc(c.title)}</strong><span class="case-hook">${esc(c.domain)}, ${plural(c.questions.length, 'question')}</span></span><span class="case-meta"><a class="btn small ghost" href="#case/${encodeURIComponent(c.id)}">Open</a><button class="btn small ghost" type="button" data-edit="${esc(c.id)}">Edit</button><button class="btn small danger" type="button" data-del="${esc(c.id)}">Delete</button></span></div>`).join('') : '<p class="empty">You haven\'t added any cases yet.</p>'}</div>
    </section>
    <datalist id="domains">${domains.map(d => `<option value="${esc(d)}">`).join('')}</datalist>`;

    const form = $('#caseform');
    const setMode = m => {
      studioMode = m;
      $$('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === m));
      $$('[data-panel]').forEach(p => p.hidden = p.dataset.panel !== m);
    };
    $$('[data-mode]').forEach(b => b.onclick = () => setMode(b.dataset.mode));
    const say = (id, t, ok) => { const m = $(id); m.className = 'msg ' + (ok ? 'ok' : 'err'); m.innerHTML = t; };

    /* --- the form --- */
    const area = (name, val, rows, ph = '', req = false) => `<textarea name="${name}" rows="${rows}" placeholder="${esc(ph)}"${req ? ' aria-required="true"' : ''}>${esc(val)}</textarea>`;
    function drawForm() {
      const d = draft;
      form.innerHTML = `
      ${d.id ? `<p class="editing">Editing a saved case. Saving replaces it. <button type="button" class="linkish" id="newcase">Start a new case instead</button></p>` : ''}
      <fieldset><legend>The basics</legend>
        <label class="field"><span>Title <em>required</em></span><input type="text" name="title" value="${esc(d.title)}" placeholder="Why is the canteen queue 20 minutes long?" aria-required="true"></label>
        <label class="field"><span>One-line hook</span><input type="text" name="hook" value="${esc(d.hook)}" placeholder="600 workers, one 30-minute lunch break and a queue that eats half of it."></label>
        <div class="grid4">
          <label class="field"><span>Domain</span><input type="text" name="domain" value="${esc(d.domain)}" list="domains" placeholder="Manufacturing"></label>
          <label class="field"><span>Type</span><select name="type">${TYPES.map(t => `<option${t === d.type ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
          <label class="field"><span>Level</span><select name="level">${[1, 2, 3].map(l => `<option value="${l}"${l === Number(d.level) ? ' selected' : ''}>${LEVELS[l]}</option>`).join('')}</select></label>
          <label class="field"><span>Minutes</span><input type="number" name="minutes" min="1" max="180" value="${esc(d.minutes)}"></label>
        </div>
      </fieldset>

      <fieldset><legend>Key numbers <em>optional</em></legend>
        <p class="help">Up to three numbers that sum up the problem, like "20 min" and "Average wait".</p>
        ${d.board.map((b, i) => `<div class="pair"><label class="field"><span>Number ${i + 1}</span><input type="text" name="bv${i}" value="${esc(b[0])}" placeholder="${['600', '20 min', '2'][i]}"></label><label class="field"><span>What it is</span><input type="text" name="bl${i}" value="${esc(b[1])}" placeholder="${['Workers at lunch', 'Average wait', 'Serving counters'][i]}"></label></div>`).join('')}
      </fieldset>

      <fieldset><legend>The brief <em>required</em></legend>
        <p class="help">The situation, as you'd tell it to a candidate. Leave a blank line between paragraphs. Start a line with "- " for a bullet and wrap words in **double stars** for bold.</p>
        ${area('brief', d.brief, 7, 'A plant canteen serves 600 workers in a single 30-minute lunch break...', true)}
      </fieldset>

      <fieldset><legend>Data tables <em>optional</em></legend>
        <p class="help">One row per line, with cells separated by | . You can also copy cells from Excel or Word and paste them here.</p>
        <div id="xlist">${d.exhibits.map((e, i) => `
          <div class="item" data-x="${i}">
            <div class="item-head"><b>Table ${i + 1}</b><button type="button" class="btn small ghost" data-rmx="${i}">Remove table</button></div>
            <label class="field"><span>Table name</span><input type="text" name="xt${i}" value="${esc(e.title)}" placeholder="Canteen data"></label>
            <label class="field"><span>Rows</span>${area('xr' + i, e.table, 5, 'Measure | Value\nCounters | 2\nTime to serve one person | 20 seconds')}</label>
            <label class="check"><input type="checkbox" name="xh${i}"${e.head ? ' checked' : ''}> First row is the column headings</label>
            <label class="field"><span>Note under the table</span><input type="text" name="xn${i}" value="${esc(e.note)}" placeholder="Source, or anything to watch out for"></label>
          </div>`).join('')}</div>
        <button type="button" class="btn ghost small" id="addx">Add a table</button>
      </fieldset>

      <fieldset><legend>Questions <em>at least one</em></legend>
        <p class="help">The model answer stays hidden until the person has had a go. Show the working, not just the result.</p>
        <div id="qlist">${d.questions.map((q, i) => `
          <div class="item" data-q="${i}">
            <div class="item-head"><b>Question ${i + 1}</b>${d.questions.length > 1 ? `<button type="button" class="btn small ghost" data-rmq="${i}">Remove question</button>` : ''}</div>
            <label class="field"><span>Question</span>${area('qq' + i, q.q, 2, 'What is the serving capacity in 30 minutes?')}</label>
            <label class="field"><span>Hint <em>optional</em></span><input type="text" name="qh${i}" value="${esc(q.hint)}" placeholder="Seconds available ÷ seconds per person, per counter."></label>
            <label class="field"><span>Model answer</span>${area('qa' + i, q.answer, 5, '2 counters × 1,800 seconds ÷ 20 seconds = **180 people every 30 minutes**, against 600 workers.')}</label>
          </div>`).join('')}</div>
        <button type="button" class="btn ghost small" id="addq">Add a question</button>
      </fieldset>

      <fieldset><legend>Wrap-up <em>optional</em></legend>
        <label class="field"><span>Takeaways, one per line</span>${area('takeaways', d.takeaways, 3, 'Peaks, not averages, create queues.\nShift demand before adding capacity.')}</label>
        <div class="field"><span>Frameworks used</span>
          <div class="fw-picks">${FRAMEWORKS.map(f => `<label class="pick"><input type="checkbox" name="fw" value="${f.id}"${d.frameworks.includes(f.id) ? ' checked' : ''}><span>${esc(f.name)}</span></label>`).join('')}</div>
        </div>
      </fieldset>

      <div class="actions form-actions">
        <button class="btn" type="submit">Save case</button>
        <button class="btn ghost" type="button" id="prev">Preview</button>
        <button class="btn ghost" type="button" id="clear">Clear the form</button>
      </div>
      <p class="msg" id="smsg" role="status"></p>`;
      wireForm();
    }
    function readForm() {
      const f = form.elements, v = n => (f[n] ? f[n].value : '');
      draft = {
        id: draft.id, title: v('title'), hook: v('hook'), domain: v('domain'), type: v('type'), level: Number(v('level')), minutes: v('minutes'),
        board: [0, 1, 2].map(i => [v('bv' + i), v('bl' + i)]), brief: v('brief'),
        exhibits: draft.exhibits.map((_, i) => ({ title: v('xt' + i), table: v('xr' + i), head: !!(f['xh' + i] && f['xh' + i].checked), note: v('xn' + i) })),
        questions: draft.questions.map((_, i) => ({ q: v('qq' + i), hint: v('qh' + i), answer: v('qa' + i) })),
        takeaways: v('takeaways'), frameworks: $$('input[name=fw]:checked', form).map(x => x.value)
      };
      saveDraft();
      return draft;
    }
    function check() {
      const d = readForm(), c = draftToCase(d);
      const fail = (name, text) => { say('#smsg', text); const el = form.elements[name]; if (el) { el.focus(); el.scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' }); } return null; };
      if (!c.title) return fail('title', 'Add a title before saving.');
      if (!c.brief) return fail('brief', 'Add the brief: the situation the person has to work through.');
      if (!c.questions.length) return fail('qq0', 'Add at least one question with a model answer.');
      const bad = d.questions.findIndex(q => (q.q.trim() && !q.answer.trim()) || (!q.q.trim() && q.answer.trim()));
      if (bad >= 0) return fail(d.questions[bad].q.trim() ? 'qa' + bad : 'qq' + bad, `Question ${bad + 1} needs both the question and a model answer.`);
      const r = validate(c);
      if (r.errs.length) return say('#smsg', r.errs.join(' ')), null;
      if (d.id) r.c.id = d.id;
      return r.c;
    }
    function wireForm() {
      form.oninput = () => readForm();
      form.onchange = () => readForm();
      $('#addq').onclick = () => { readForm(); draft.questions.push({ q: '', hint: '', answer: '' }); drawForm(); form.elements['qq' + (draft.questions.length - 1)].focus(); };
      $('#addx').onclick = () => { readForm(); draft.exhibits.push({ title: '', table: '', head: true, note: '' }); drawForm(); form.elements['xt' + (draft.exhibits.length - 1)].focus(); };
      $$('[data-rmq]', form).forEach(b => b.onclick = () => { readForm(); draft.questions.splice(+b.dataset.rmq, 1); drawForm(); $('#addq').focus(); });
      $$('[data-rmx]', form).forEach(b => b.onclick = () => { readForm(); draft.exhibits.splice(+b.dataset.rmx, 1); drawForm(); $('#addx').focus(); });
      const nc = $('#newcase'); if (nc) nc.onclick = () => { draft = emptyDraft(); saveDraft(); drawForm(); form.elements.title.focus(); };
      $('#clear').onclick = () => {
        if ((draft.title || draft.brief) && !confirm('Clear everything in the form? Saved cases are not affected.')) return;
        draft = emptyDraft(); saveDraft(); drawForm(); $('#previewwrap').hidden = true; form.elements.title.focus();
      };
      $('#prev').onclick = () => {
        const c = check(); if (!c) return;
        $('#previewwrap').hidden = false;
        $('#preview').innerHTML = `<div class="case-list">${caseRow(c)}</div><h3 style="margin-top:20px">${esc(c.title)}</h3>${md(c.brief)}${c.exhibits.map(exhibit).join('')}<h3 style="margin-top:20px">Questions</h3><ol>${c.questions.map(q => `<li>${esc(q.q)}</li>`).join('')}</ol>`;
        say('#smsg', 'Preview is below the form. Save when you\'re happy with it.', true);
        $('#previewwrap').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
      };
      form.onsubmit = e => {
        e.preventDefault();
        const c = check(); if (!c) return;
        const replacing = S.custom.some(x => x.id === c.id);
        if (replacing && !draft.id && !confirm(`You already have a case called "${c.title}". Replace it?`)) return;
        S.custom = S.custom.filter(x => x.id !== c.id).concat(c); save();
        draft = emptyDraft(); saveDraft(); studioMode = 'form';
        studio();
        say('#smsg', `${replacing ? 'Case updated.' : 'Case saved.'} <a href="#case/${encodeURIComponent(c.id)}">Open "${esc(c.title)}"</a>`, true);
      };
    }
    function loadIntoForm(obj, msgText) {
      draft = { ...caseToDraft(obj), id: obj.id && S.custom.some(x => x.id === obj.id) ? obj.id : '' };
      saveDraft(); setMode('form'); drawForm();
      say('#smsg', msgText, true);
      form.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
    }
    drawForm();

    /* --- Word upload --- */
    async function readWord(file) {
      if (!file) return;
      say('#wmsg', `Reading ${esc(file.name)}…`, true);
      try {
        const blocks = await DOCX.read(file);
        const { draft: d, warn } = DOCX.toCase(blocks, FRAMEWORKS);
        const found = [d.title && 'the title', d.brief && 'the brief', d.exhibits.length && plural(d.exhibits.length, 'table'), d.questions.length && plural(d.questions.length, 'question')].filter(Boolean);
        if (!found.length) return say('#wmsg', 'Nothing in that file matched the case layout. Download the Word template, copy your case into it and try again.');
        say('#wmsg', '', true);
        loadIntoForm(d, `Read ${esc(file.name)}: found ${found.join(', ')}. Check every field, then save.` + (warn.length ? `<ul class="warn">${warn.map(w => `<li>${esc(w)}</li>`).join('')}</ul>` : ''));
      } catch (e) {
        const m = { 'old-doc': 'That\'s an older .doc file. In Word, choose File, Save As, and pick Word Document (.docx), then upload that.', 'not-zip': 'That file isn\'t a Word document. Upload a .docx or .txt file.', 'not-word': 'That file isn\'t a Word document. Upload a .docx or .txt file.' }[e.message];
        say('#wmsg', m || 'That file couldn\'t be read. Save it again as .docx in Word and try once more, or type the case into the form.');
      }
    }
    $('#wordfile').onchange = e => { readWord(e.target.files[0]); e.target.value = ''; };
    const drop = $('#drop');
    drop.ondragover = e => { e.preventDefault(); drop.classList.add('over'); };
    drop.ondragleave = () => drop.classList.remove('over');
    drop.ondrop = e => { e.preventDefault(); drop.classList.remove('over'); readWord(e.dataTransfer.files[0]); };

    /* --- JSON --- */
    $('#ex').onclick = () => { $('#json').value = JSON.stringify(EXAMPLE, null, 2); say('#jmsg', 'Example shown. Press Put it in the form to edit it there.', true); };
    $('#prompt').onclick = async () => say('#jmsg', (await copy(AI_PROMPT)) ? 'AI prompt copied.' : 'Copying was blocked. Use the example as the format instead.', true);
    $('#usejson').onclick = () => {
      let o; try { o = JSON.parse($('#json').value); } catch (e) { return say('#jmsg', 'The JSON can\'t be read: ' + esc(e.message) + '. Check for a missing comma or quote.'); }
      const list = Array.isArray(o) ? o : [o];
      const r = validate(list[0]); if (r.errs.length) return say('#jmsg', esc(r.errs.join(' ')));
      loadIntoForm({ ...list[0], id: '' }, 'JSON put into the form. Check it, then save.' + (list.length > 1 ? ` The file had ${list.length} cases; only the first was loaded.` : ''));
    };

    /* --- saved cases --- */
    $$('[data-del]').forEach(b => b.onclick = () => {
      const c = S.custom.find(x => x.id === b.dataset.del);
      if (!confirm(`Delete "${c.title}" and its answers? This can't be undone.`)) return;
      S.custom = S.custom.filter(x => x.id !== c.id); delete S.cases[c.id]; save();
      if (draft.id === c.id) { draft = emptyDraft(); saveDraft(); }
      studio(); say('#smsg', 'Case deleted.', true);
    });
    $$('[data-edit]').forEach(b => b.onclick = () => {
      const c = S.custom.find(x => x.id === b.dataset.edit);
      loadIntoForm(c, `Editing "${esc(c.title)}". Save to replace it.`);
      form.elements.title.focus();
    });
    const ex = $('#expcases'); if (ex) ex.onclick = () => download(JSON.stringify(S.custom, null, 2), 'unfold-my-cases.json');
  }

  /* ---------- account button & boot sequence ---------- */
  function paintAcctBtn() {
    const btn = $('#acctbtn');
    if (!btn || typeof UNFOLD_AUTH === 'undefined') return;
    const u = UNFOLD_AUTH.getUser();
    const p = UNFOLD_AUTH.getProfile();
    if (u) {
      btn.textContent = (p?.full_name || u.email).split(' ')[0] + (UNFOLD_AUTH.isAdmin() ? ' · Admin' : '');
      btn.classList.add('is-in');
    } else {
      btn.textContent = UNFOLD_AUTH.isConfigured() ? 'Sign in' : 'Guest';
      btn.classList.remove('is-in');
    }
  }
  async function syncFromCloud(mode) {
    if (typeof UNFOLD_AUTH === 'undefined' || !UNFOLD_AUTH.getUser()) return null;
    if (mode === 'migrate') {
      const res = await UNFOLD_AUTH.migrateGuestProgress(S);
      await loadCloudCases();
      return res;
    }
    const cloud = await UNFOLD_AUTH.pullProgress();
    if (cloud) {
      S.cases = { ...cloud.cases, ...S.cases };
      const seenDrills = new Set(S.drills.map(d => d.date));
      cloud.drills.forEach(d => { if (!seenDrills.has(d.date)) S.drills.push(d); });
      cloud.days.forEach(day => { if (!S.days.includes(day)) S.days.push(day); });
      save();
    }
    await loadCloudCases();
    render();
    return true;
  }
  function openAuthModal() {
    if (typeof UNFOLD_AUTH !== 'undefined') UNFOLD_AUTH.openModal(syncFromCloud);
  }
  const acctBtn = $('#acctbtn');
  if (acctBtn) acctBtn.onclick = openAuthModal;

  if (typeof UNFOLD_AUTH !== 'undefined') {
    UNFOLD_AUTH.onChange(async state => {
      paintAcctBtn();
      if (state.user) await loadCloudCases();
    });
    UNFOLD_AUTH.init().then(paintAcctBtn);
  }

  Promise.all([
    realReady,
    typeof PERSPECTIVES !== 'undefined' ? PERSPECTIVES.ensureLoaded() : Promise.resolve(),
    loadCloudCases()
  ]).then(() => {
    const r = (location.hash.slice(1) || 'cases').split('/')[0];
    if (['cases', 'case', 'progress', 'toolkit', 'studio'].includes(r)) render();
  });

  render();
})();
