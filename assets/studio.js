/* UNFOLD. Creator Studio & Admin CMS — simplified 6-stage authoring workflow.
   Supports: Quick Create, Raw Notes -> 6 UNFOLD Stages (client-side), Word/MD/JSON import,
   Source URL brief, Duplicate existing case, Draft/Publish, Preview & Case Brief sharing. */
const UNFOLD_STUDIO = (() => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const DRAFT_KEY = 'unfold.studio.v3';
  const STAGES = () => (window.UNFOLD_CONFIG && window.UNFOLD_CONFIG.stages) || [
    { key: 'U', label: 'Understand' }, { key: 'N', label: 'Narrow' }, { key: 'F', label: 'Find' },
    { key: 'O', label: 'Options' }, { key: 'L', label: 'Lay Out' }, { key: 'D', label: 'Debrief' }
  ];
  const TYPES = ['Diagnostic', 'Decision', 'Estimation', 'Open-ended'];
  const blankStageMap = () => ({ U: '', N: '', F: '', O: '', L: '', D: '' });
  const blankDraft = () => ({
    id: '', title: '', hook: '', domain: 'Manufacturing', industry: '', type: 'Diagnostic',
    level: 2, minutes: 20, sourceType: 'illustrative', sourceUrl: '', sourceTitle: '', sourceNote: '',
    status: 'draft', board: [['', ''], ['', ''], ['', '']], brief: '',
    stages: blankStageMap(), exhibits: [], questions: [{ q: '', hint: '', answer: '' }],
    takeaways: '', frameworks: []
  });

  let draft = (() => {
    try { return { ...blankDraft(), ...JSON.parse(localStorage.getItem(DRAFT_KEY) || '{}') }; }
    catch { return blankDraft(); }
  })();
  let mode = 'quick'; // quick | notes | import | url | dup | advanced | manage
  const saveDraftLocal = () => { try { localStorage.setItem(DRAFT_KEY, JSON.stringify(draft)); } catch {} };

  /* ---------- rule-based raw notes -> 6 UNFOLD stages parser (zero paid AI) ---------- */
  function parseRawNotes(raw) {
    let text = String(raw || '').replace(/\r\n/g, '\n').trim();
    if (!text) return null;
    // Split inline headings like "Context: ... Problem: ... Root cause: ..." onto separate blocks
    text = text.replace(/([.!?]|\s)\s+(?=(?:Expected\s+impact|Root\s+cause|Context|Background|Problem|Challenge|Data|Findings?|Options?|Alternatives?|Recommend(?:ation|ed)?|Solution|Learnings?|Takeaways?|Debrief)\s*:)|([.!?])\s+(?=Impact\s*:)/gi, '$1$2\n\n');
    const lines = text.split('\n');
    const titleLine = lines.find(l => l.trim() && !/^(url|source|http)/i.test(l.trim())) || 'Untitled case';
    const title = titleLine.replace(/^#+\s*/, '').replace(/^(title|case)\s*:\s*/i, '').trim().slice(0, 120);
    const urlMatch = text.match(/https?:\/\/[^\s)]+/);

    const out = blankStageMap();
    const bucket = [
      ['D', /^(learn|takeaway|framework|lesson|debrief|reflect|principle)/i],
      ['L', /^(recommend|solution|plan|implement|action|expected\s+impact|impact|payback|outcome|result)/i],
      ['O', /^(option|alternative|trade[- ]?off|scenario|compare)/i],
      ['F', /^(root\s+cause|data|finding|metric|number|figure|cause|analysis|hypothesis|evidence|queue|wip|cost|margin|lead\s+time)/i],
      ['N', /^(problem|challenge|central\s+question|issue|gap|why\s+is)/i],
      ['U', /^(context|background|overview|company|situation|constraint|objective|about)/i]
    ];
    let current = 'U';
    const paragraphs = text.split(/\n{2,}/).map(p => p.trim()).filter(Boolean);
    paragraphs.forEach((p, idx) => {
      if (idx === 0 && p.replace(/^#+\s*/, '').trim() === title) return;
      const headLine = p.split('\n')[0].replace(/^#+\s*/, '').trim();
      const labelPart = headLine.includes(':') ? headLine.split(':')[0].trim() : headLine.slice(0, 32);
      const hit = bucket.find(([, re]) => re.test(labelPart));
      if (hit) current = hit[0];
      out[current] = out[current] ? out[current] + '\n\n' + p : p;
    });
    if (!out.U && paragraphs.length) out.U = paragraphs[0];
    return { title, url: urlMatch ? urlMatch[0] : '', stages: out };
  }

  function draftToCaseObj(d, forcedStatus) {
    const slug = (d.id || d.title || 'custom-case').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 64) || 'custom-case';
    const briefParts = [];
    if (d.brief && d.brief.trim()) briefParts.push(d.brief.trim());
    else {
      if (d.stages.U) briefParts.push(d.stages.U.trim());
      if (d.stages.N) briefParts.push('**Problem:** ' + d.stages.N.trim());
    }
    const questions = (d.questions || []).filter(q => (q.q || '').trim() || (q.answer || '').trim());
    if (!questions.length && (d.stages.F || d.stages.L)) {
      questions.push({ q: d.stages.N ? d.stages.N.trim().split('\n')[0] : 'Diagnose the root cause and recommend a solution.', hint: '', answer: [d.stages.F, d.stages.O, d.stages.L].filter(Boolean).join('\n\n') });
    }
    const refs = [];
    if (d.sourceUrl && /^https?:\/\//i.test(d.sourceUrl.trim())) refs.push({ title: d.sourceTitle || d.sourceUrl.trim(), url: d.sourceUrl.trim(), detail: d.sourceNote || '' });
    else if (d.sourceTitle) refs.push({ title: d.sourceTitle, detail: d.sourceNote || '' });

    const st = forcedStatus || d.status || 'draft';
    return {
      id: slug,
      title: (d.title || 'Untitled case').trim(),
      hook: (d.hook || (d.stages.N || d.brief || '').split('\n')[0]).slice(0, 180).trim(),
      domain: (d.domain || 'Operations').trim(),
      industry: (d.industry || d.domain || 'General').trim(),
      type: TYPES.includes(d.type) ? d.type : 'Diagnostic',
      level: [1, 2, 3].includes(Number(d.level)) ? Number(d.level) : 2,
      minutes: Math.max(5, Math.min(180, Number(d.minutes) || 20)),
      sourceType: ['real', 'research', 'illustrative'].includes(d.sourceType) ? d.sourceType : 'illustrative',
      sourceNote: d.sourceNote || (d.sourceType === 'illustrative' ? 'Illustrative practice case created in UNFOLD Studio.' : 'Source citation attached.'),
      board: (d.board || []).filter(b => b[0] && b[1]).map(b => [String(b[0]).trim(), String(b[1]).trim()]),
      brief: briefParts.join('\n\n') || 'Add business context and constraints.',
      exhibits: (d.exhibits || []).map(e => {
        const lines = String(e.table || '').split('\n').filter(l => l.trim()).map(l => l.replace(/^\s*\||\|\s*$/g, '').split(/\t|\|/).map(x => x.trim()));
        return { title: (e.title || 'Data').trim(), columns: e.head && lines.length > 1 ? lines[0] : null, rows: e.head && lines.length > 1 ? lines.slice(1) : lines, note: (e.note || '').trim() };
      }).filter(e => e.rows.length),
      questions: questions.length ? questions : [{ q: 'What is the core operational bottleneck and your recommendation?', hint: '', answer: 'Add your worked answer in Creator Studio.' }],
      takeaways: String(d.takeaways || d.stages.D || '').split('\n').map(s => s.replace(/^\s*[-•*]\s*/, '').trim()).filter(Boolean),
      frameworks: Array.isArray(d.frameworks) ? d.frameworks : [],
      references: refs,
      stages: { ...blankStageMap(), ...(d.stages || {}) },
      status: st,
      updatedAt: new Date().toISOString()
    };
  }

  function caseToDraft(c, clone = false) {
    const board = (c.board || []).slice(0, 3).map(b => [String(b[0] ?? ''), String(b[1] ?? '')]);
    while (board.length < 3) board.push(['', '']);
    const ref0 = (c.references && c.references[0]) || {};
    return {
      ...blankDraft(),
      id: clone ? '' : (c.id || ''),
      title: clone ? `${c.title} (Copy)` : (c.title || ''),
      hook: c.hook || '', domain: c.domain || 'Operations', industry: c.industry || '',
      type: c.type || 'Diagnostic', level: Number(c.level) || 2, minutes: Number(c.minutes) || 20,
      sourceType: c.sourceType || 'illustrative', sourceUrl: ref0.url || '', sourceTitle: ref0.title || '',
      sourceNote: c.sourceNote || '', status: clone ? 'draft' : (c.status || 'draft'),
      board, brief: c.brief || '',
      stages: { ...blankStageMap(), U: c.stages?.U || c.brief || '', N: c.stages?.N || '', F: c.stages?.F || '', O: c.stages?.O || '', L: c.stages?.L || '', D: c.stages?.D || (c.takeaways || []).join('\n') },
      exhibits: (c.exhibits || []).map(e => ({ title: e.title || '', head: !!(e.columns && e.columns.length), table: (e.columns ? [e.columns] : []).concat(e.rows || []).map(r => r.join(' | ')).join('\n'), note: e.note || '' })),
      questions: (c.questions && c.questions.length ? c.questions : [{ q: '', hint: '', answer: '' }]).map(q => ({ q: q.q || '', hint: q.hint || '', answer: q.answer || '' })),
      takeaways: (c.takeaways || []).join('\n'), frameworks: (c.frameworks || []).slice()
    };
  }

  function render(main, ctx) {
    const { allCases, customCases, saveCustom, deleteCustom, frameworks, renderCaseRow, openAuth } = ctx;
    const authConfigured = typeof UNFOLD_AUTH !== 'undefined' && UNFOLD_AUTH.isConfigured();
    const isAdmin = typeof UNFOLD_AUTH !== 'undefined' && UNFOLD_AUTH.isAdmin();

    // Strict admin gate when backend auth IS configured
    if (authConfigured && !isAdmin) {
      main.innerHTML = `<section class="wrap page-head">
        <span class="eyebrow">Protected administrator area</span>
        <h1>Creator Studio is restricted</h1>
        <p class="lede">Regular users can browse cases, read Perspectives and track learning progress. Publishing and managing cases requires an administrator account.</p>
        <div class="actions">
          <button type="button" class="btn" id="st-login">Sign in as administrator</button>
          <a class="btn ghost" href="#cases">Back to Case library</a>
        </div>
      </section>`;
      main.querySelector('#st-login').onclick = openAuth;
      return;
    }

    const stages = STAGES();
    const modeTabs = [
      ['quick', 'Quick create'],
      ['notes', 'Paste raw notes'],
      ['import', 'Import file'],
      ['url', 'Source URL'],
      ['dup', 'Duplicate case'],
      ['advanced', '6-stage editor'],
      ['manage', `Manage (${customCases.length})`]
    ];

    main.innerHTML = `
      <section class="wrap page-head">
        <span class="eyebrow">UNFOLD Studio · Create → Edit → Preview → Draft or Publish</span>
        <h1>Creator Studio</h1>
        <p class="lede">Write directly, paste unstructured notes, import Word/Markdown/JSON, attach a source URL, or clone an existing case. Only a title and core problem are needed to start.</p>
        <div class="ed-disclosure" style="margin-top:14px">
          ${authConfigured
            ? `<strong>Cloud publishing active (Admin):</strong> Published cases save to Supabase and appear immediately for all visitors without redeploying.`
            : `<strong>Local preview mode:</strong> Supabase auth is not yet configured (see <code>SUPABASE_SETUP.md</code>). Drafts stay private in this browser; export JSON or connect Supabase to publish publicly without redeploying.`}
        </div>
        <div class="chips" role="tablist" aria-label="Creation method" style="margin-top:20px">
          ${modeTabs.map(([k, lbl]) => `<button class="chip" type="button" data-stmode="${k}" aria-pressed="${mode === k}">${esc(lbl)}</button>`).join('')}
        </div>
      </section>

      <section class="wrap" id="st-panel" style="padding-top:8px"></section>
      <section class="wrap" id="st-preview" hidden></section>`;

    const panel = main.querySelector('#st-panel');
    const prevWrap = main.querySelector('#st-preview');

    const showMsg = (el, text, ok = true) => { if (!el) return; el.className = 'msg ' + (ok ? 'ok' : 'err'); el.innerHTML = text; };

    function renderPreview(caseObj) {
      prevWrap.hidden = false;
      prevWrap.innerHTML = `<div class="preview-box">
        <div class="section-head"><div><span class="eyebrow">Live preview · ${esc(caseObj.status.toUpperCase())}</span><h2 style="margin:4px 0 0">${esc(caseObj.title)}</h2></div>
          <div class="actions" style="margin:0"><button type="button" class="btn small ghost" id="st-share-prev">Share Case Brief</button></div>
        </div>
        <div class="case-tags" style="margin:12px 0">${PERSPECTIVES.sourceBadge({ sourceType: caseObj.sourceType, sourceLabel: window.UNFOLD_CONFIG?.sourceTypes?.[caseObj.sourceType]?.label })}<span class="tag">${esc(caseObj.domain)}</span><span class="tag">${esc(caseObj.type)}</span><span class="tag">${caseObj.minutes} min</span></div>
        <div class="ed-prose">${UNFOLD_VIZ.renderMd(caseObj.brief)}</div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;margin-top:18px">
          ${stages.map(st => caseObj.stages?.[st.key] ? `<div class="stat"><span class="ed-stage">${st.key} · ${st.label}</span><p style="font-size:14px;color:var(--muted);margin:10px 0 0">${esc(caseObj.stages[st.key]).slice(0, 180)}${caseObj.stages[st.key].length > 180 ? '…' : ''}</p></div>` : '').join('')}
        </div>
        ${caseObj.references?.length ? `<p class="note" style="margin-top:16px"><strong>Source:</strong> ${esc(caseObj.references[0].title)} ${caseObj.references[0].url ? `(<a href="${esc(caseObj.references[0].url)}" target="_blank" rel="noopener noreferrer">${esc(caseObj.references[0].url)}</a>)` : ''}</p>` : ''}
      </div>`;
      const sb = prevWrap.querySelector('#st-share-prev');
      if (sb) sb.onclick = () => UNFOLD_SHARE.open(caseObj, 'case');
      prevWrap.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    }

    async function persistCase(status, msgEl) {
      if (!draft.title.trim()) { showMsg(msgEl, 'Add a title before saving.', false); return; }
      const obj = draftToCaseObj(draft, status);
      if (authConfigured && isAdmin) {
        try {
          await UNFOLD_AUTH.upsertPublication({ id: obj.id, slug: obj.id, kind: 'case', status, payload: obj });
          saveCustom(obj);
          showMsg(msgEl, `${status === 'published' ? 'Published live to all visitors.' : 'Saved as private draft.'} <a href="#case/${encodeURIComponent(obj.id)}">Open case</a>`, true);
        } catch (ex) { showMsg(msgEl, esc(ex.message), false); }
      } else {
        saveCustom(obj);
        showMsg(msgEl, `${status === 'published' ? 'Published locally.' : 'Saved as private draft in this browser.'} <a href="#case/${encodeURIComponent(obj.id)}">Open case</a>`, true);
      }
      draft = blankDraft(); saveDraftLocal();
      if (ctx.onRefreshCases) ctx.onRefreshCases();
    }

    function drawPanel() {
      prevWrap.hidden = true;
      if (mode === 'quick') {
        panel.innerHTML = `<form id="st-qform" class="caseform" novalidate>
          <fieldset><legend>Quick create</legend>
            <label class="field"><span>Title <em>required</em></span><input type="text" id="q-title" value="${esc(draft.title)}" placeholder="e.g., Why did port congestion double container lead time?"></label>
            <div class="grid4">
              <label class="field"><span>Domain</span><input type="text" id="q-dom" value="${esc(draft.domain)}" placeholder="Supply chain"></label>
              <label class="field"><span>Industry</span><input type="text" id="q-ind" value="${esc(draft.industry)}" placeholder="Maritime"></label>
              <label class="field"><span>Source type</span><select id="q-src"><option value="real"${draft.sourceType === 'real' ? ' selected' : ''}>Real-world case</option><option value="research"${draft.sourceType === 'research' ? ' selected' : ''}>Research-based adapted</option><option value="illustrative"${draft.sourceType === 'illustrative' ? ' selected' : ''}>Illustrative case</option></select></label>
              <label class="field"><span>Minutes</span><input type="number" id="q-min" min="5" max="180" value="${esc(draft.minutes)}"></label>
            </div>
            <label class="field"><span>Core situation / brief <em>required</em></span><textarea id="q-brief" rows="5" placeholder="Describe the business context, numbers and central challenge. You can expand the 6 UNFOLD stages anytime.">${esc(draft.brief)}</textarea></label>
            <label class="field"><span>One-line hook <em>optional</em></span><input type="text" id="q-hook" value="${esc(draft.hook)}" placeholder="A sharp sentence that makes operators curious"></label>
          </fieldset>
          <div class="actions form-actions">
            <button type="button" class="btn" id="q-pub">Publish</button>
            <button type="button" class="btn ghost" id="q-draft">Save draft</button>
            <button type="button" class="btn ghost" id="q-prev">Preview</button>
            <button type="button" class="btn ghost" id="q-adv">Open 6-stage editor</button>
          </div>
          <p class="msg" id="st-msg" role="status"></p>
        </form>`;
        const sync = () => {
          draft.title = panel.querySelector('#q-title').value;
          draft.domain = panel.querySelector('#q-dom').value;
          draft.industry = panel.querySelector('#q-ind').value;
          draft.sourceType = panel.querySelector('#q-src').value;
          draft.minutes = panel.querySelector('#q-min').value;
          draft.brief = panel.querySelector('#q-brief').value;
          draft.stages.U = draft.brief;
          draft.hook = panel.querySelector('#q-hook').value;
          saveDraftLocal();
        };
        panel.querySelector('#st-qform').oninput = sync;
        panel.querySelector('#q-prev').onclick = () => { sync(); renderPreview(draftToCaseObj(draft, 'draft')); };
        panel.querySelector('#q-draft').onclick = () => { sync(); persistCase('draft', panel.querySelector('#st-msg')); };
        panel.querySelector('#q-pub').onclick = () => { sync(); persistCase('published', panel.querySelector('#st-msg')); };
        panel.querySelector('#q-adv').onclick = () => { sync(); mode = 'advanced'; render(main, ctx); };
      } else if (mode === 'notes') {
        panel.innerHTML = `<div class="studio">
          <div>
            <label class="field"><span>Paste raw research notes or unstructured case text</span><textarea id="n-raw" rows="13" placeholder="Paste rough notes, bullet points, article excerpts or your analysis. UNFOLD maps paragraphs straight into the 6 stages (U · N · F · O · L · D) locally with zero paid AI calls."></textarea></label>
            <div class="actions"><button type="button" class="btn" id="n-parse">Structure into 6 UNFOLD stages</button></div>
            <p class="msg" id="st-msg" role="status"></p>
          </div>
          <aside class="spec">
            <h2>Exact 6-stage mapping</h2>
            <ul class="spec-list">${stages.map(s => `<li><b>${s.key} — ${s.label}:</b> ${esc(s.desc)}</li>`).join('')}</ul>
            <p class="note">Root Cause maps automatically under <b>Find</b>. Expected Impact maps under <b>Lay Out</b>. You always edit before saving or publishing.</p>
          </aside>
        </div>`;
        panel.querySelector('#n-parse').onclick = () => {
          const parsed = parseRawNotes(panel.querySelector('#n-raw').value);
          if (!parsed) return showMsg(panel.querySelector('#st-msg'), 'Paste some notes first.', false);
          draft.title = parsed.title;
          draft.stages = parsed.stages;
          draft.brief = parsed.stages.U || panel.querySelector('#n-raw').value.slice(0, 500);
          if (parsed.url) { draft.sourceUrl = parsed.url; draft.sourceType = 'research'; }
          saveDraftLocal();
          mode = 'advanced';
          render(main, ctx);
        };
      } else if (mode === 'import') {
        panel.innerHTML = `<div class="studio">
          <div>
            <label class="drop" id="st-drop">
              <input type="file" id="st-file" accept=".docx,.md,.txt,.json,application/json,text/plain,text/markdown">
              <span class="drop-big">Drop Word, Markdown or JSON</span>
              <span>or <u>choose a file</u> (.docx, .md, .txt, .json)</span>
            </label>
            <p class="msg" id="st-msg" role="status"></p>
            <div class="actions"><a class="btn ghost small" href="assets/unfold-case-template.docx" download>Download Word template</a></div>
          </div>
          <aside class="spec">
            <h2>Supported formats</h2>
            <ul class="spec-list">
              <li><b>Word (.docx):</b> Reads headings, bold labels, lists and tables locally using the browser.</li>
              <li><b>Markdown / Text (.md, .txt):</b> Maps structured sections or raw prose directly into the editor.</li>
              <li><b>JSON (.json):</b> Imports exported UNFOLD case objects or arrays cleanly.</li>
            </ul>
          </aside>
        </div>`;
        const handleFile = async file => {
          if (!file) return;
          const m = panel.querySelector('#st-msg');
          try {
            if (file.name.toLowerCase().endsWith('.json')) {
              const json = JSON.parse(await file.text());
              const obj = Array.isArray(json) ? json[0] : json;
              draft = caseToDraft(obj, false);
              saveDraftLocal(); mode = 'advanced'; render(main, ctx); return;
            }
            const blocks = await DOCX.read(file);
            const { draft: parsed } = DOCX.toCase(blocks, frameworks);
            draft = caseToDraft(parsed, true);
            draft.title = parsed.title || file.name.replace(/\.[^.]+$/, '');
            saveDraftLocal(); mode = 'advanced'; render(main, ctx);
          } catch (ex) { showMsg(m, `Could not import ${esc(file.name)}: ${esc(ex.message)}`, false); }
        };
        panel.querySelector('#st-file').onchange = e => handleFile(e.target.files[0]);
        const dz = panel.querySelector('#st-drop');
        dz.ondragover = e => { e.preventDefault(); dz.classList.add('over'); };
        dz.ondragleave = () => dz.classList.remove('over');
        dz.ondrop = e => { e.preventDefault(); dz.classList.remove('over'); handleFile(e.dataTransfer.files[0]); };
      } else if (mode === 'url') {
        panel.innerHTML = `<form id="st-uform" class="caseform">
          <fieldset><legend>Create from research source URL</legend>
            <p class="help">Attach a credible public source (annual report, SEC filing, university paper, industry publication) and frame an original case around documented facts — never paste copyrighted paywalled text.</p>
            <label class="field"><span>Source URL <em>required</em></span><input type="text" id="u-url" value="${esc(draft.sourceUrl)}" placeholder="https://www.sec.gov/..."></label>
            <label class="field"><span>Source title</span><input type="text" id="u-stitle" value="${esc(draft.sourceTitle)}" placeholder="Company FY2024 Annual Report"></label>
            <label class="field"><span>Proposed case title</span><input type="text" id="u-title" value="${esc(draft.title)}" placeholder="e.g., Why inventory turns dropped during expansion"></label>
            <label class="field"><span>Key documented facts &amp; notes</span><textarea id="u-notes" rows="5" placeholder="Paste key facts and verified numbers you want to build the case around..."></textarea></label>
          </fieldset>
          <div class="actions"><button type="submit" class="btn">Build editable 6-stage draft</button></div>
          <p class="msg" id="st-msg" role="status"></p>
        </form>`;
        panel.querySelector('#st-uform').onsubmit = e => {
          e.preventDefault();
          const url = panel.querySelector('#u-url').value.trim();
          if (!/^https?:\/\//i.test(url)) return showMsg(panel.querySelector('#st-msg'), 'Enter a valid http(s) URL.', false);
          draft.sourceUrl = url;
          draft.sourceTitle = panel.querySelector('#u-stitle').value.trim() || url;
          draft.sourceType = 'research';
          draft.title = panel.querySelector('#u-title').value.trim() || 'Research-based case draft';
          const n = panel.querySelector('#u-notes').value.trim();
          if (n) { draft.brief = n; draft.stages.U = n; }
          saveDraftLocal(); mode = 'advanced'; render(main, ctx);
        };
      } else if (mode === 'dup') {
        const list = allCases();
        panel.innerHTML = `<p class="help">Clone any existing case into a fresh editable draft — ideal for creating cohort variants or adapting a case to a new industry.</p>
        <div class="case-list" style="margin-top:14px">${list.map(c => `<div class="case-row">
          <span class="eyebrow">${esc(c.sourceType === 'real' ? 'REAL' : c.sourceType === 'research' ? 'RES' : 'ILL')}</span>
          <span><strong>${esc(c.title)}</strong><span class="case-hook">${esc(c.domain)} · ${esc(c.industry || '')}</span></span>
          <span class="case-meta"><button type="button" class="btn small ghost" data-clone="${esc(c.id)}">Duplicate &amp; customise</button></span>
        </div>`).join('')}</div>`;
        panel.querySelectorAll('[data-clone]').forEach(b => b.onclick = () => {
          const src = list.find(x => x.id === b.dataset.clone);
          if (!src) return;
          draft = caseToDraft(src, true);
          saveDraftLocal(); mode = 'advanced'; render(main, ctx);
        });
      } else if (mode === 'advanced') {
        panel.innerHTML = `<form id="st-aform" class="caseform" novalidate>
          ${draft.id ? `<p class="editing">Editing existing case <code>${esc(draft.id)}</code>. <button type="button" class="linkish" id="a-new">Start fresh</button></p>` : ''}
          <fieldset><legend>Metadata &amp; source integrity</legend>
            <label class="field"><span>Title <em>required</em></span><input type="text" id="a-title" value="${esc(draft.title)}"></label>
            <label class="field"><span>One-line hook</span><input type="text" id="a-hook" value="${esc(draft.hook)}"></label>
            <div class="grid4">
              <label class="field"><span>Domain</span><input type="text" id="a-dom" value="${esc(draft.domain)}"></label>
              <label class="field"><span>Industry</span><input type="text" id="a-ind" value="${esc(draft.industry)}"></label>
              <label class="field"><span>Type</span><select id="a-type">${TYPES.map(t => `<option${t === draft.type ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
              <label class="field"><span>Minutes</span><input type="number" id="a-min" value="${esc(draft.minutes)}"></label>
            </div>
            <div class="pair">
              <label class="field"><span>Source classification</span><select id="a-src"><option value="real"${draft.sourceType === 'real' ? ' selected' : ''}>Real-world case</option><option value="research"${draft.sourceType === 'research' ? ' selected' : ''}>Research-based adapted case</option><option value="illustrative"${draft.sourceType === 'illustrative' ? ' selected' : ''}>Illustrative case</option></select></label>
              <label class="field"><span>Source URL <em>optional</em></span><input type="text" id="a-url" value="${esc(draft.sourceUrl)}" placeholder="https://..."></label>
            </div>
          </fieldset>

          <fieldset><legend>6-stage UNFOLD editor</legend>
            <p class="help">Every stage is optional while drafting. Root Cause sits inside <b>F — Find</b>. Expected Impact sits inside <b>L — Lay Out</b>.</p>
            ${stages.map(s => `<label class="field"><span><span class="ed-stage">${s.key}</span> ${esc(s.label)} <em>${esc(s.desc)}</em></span><textarea data-stage="${s.key}" rows="3">${esc(draft.stages?.[s.key] || '')}</textarea></label>`).join('')}
          </fieldset>

          <fieldset><legend>Frameworks <em>optional</em></legend>
            <div class="fw-picks">${frameworks.map(f => `<label class="pick"><input type="checkbox" name="afw" value="${esc(f.id)}"${(draft.frameworks || []).includes(f.id) ? ' checked' : ''}><span>${esc(f.name)}</span></label>`).join('')}</div>
          </fieldset>

          <div class="actions form-actions">
            <button type="button" class="btn" id="a-pub">Publish</button>
            <button type="button" class="btn ghost" id="a-draft">Save draft</button>
            <button type="button" class="btn ghost" id="a-prev">Preview</button>
            <button type="button" class="btn ghost" id="a-share">Share Case Brief</button>
          </div>
          <p class="msg" id="st-msg" role="status"></p>
        </form>`;
        const sync = () => {
          draft.title = panel.querySelector('#a-title').value;
          draft.hook = panel.querySelector('#a-hook').value;
          draft.domain = panel.querySelector('#a-dom').value;
          draft.industry = panel.querySelector('#a-ind').value;
          draft.type = panel.querySelector('#a-type').value;
          draft.minutes = panel.querySelector('#a-min').value;
          draft.sourceType = panel.querySelector('#a-src').value;
          draft.sourceUrl = panel.querySelector('#a-url').value;
          panel.querySelectorAll('[data-stage]').forEach(t => { draft.stages[t.dataset.stage] = t.value; });
          if (draft.stages.U) draft.brief = draft.stages.U;
          draft.frameworks = [...panel.querySelectorAll('input[name=afw]:checked')].map(x => x.value);
          saveDraftLocal();
        };
        panel.querySelector('#st-aform').oninput = sync;
        const nw = panel.querySelector('#a-new'); if (nw) nw.onclick = () => { draft = blankDraft(); saveDraftLocal(); drawPanel(); };
        panel.querySelector('#a-prev').onclick = () => { sync(); renderPreview(draftToCaseObj(draft, draft.status)); };
        panel.querySelector('#a-draft').onclick = () => { sync(); persistCase('draft', panel.querySelector('#st-msg')); };
        panel.querySelector('#a-pub').onclick = () => { sync(); persistCase('published', panel.querySelector('#st-msg')); };
        panel.querySelector('#a-share').onclick = () => { sync(); UNFOLD_SHARE.open(draftToCaseObj(draft, draft.status), 'case'); };
      } else if (mode === 'manage') {
        panel.innerHTML = `<div class="section-head">
          <h2>Manage your cases &amp; drafts</h2>
          ${customCases.length ? `<button type="button" class="btn small ghost" id="m-exp">Export all JSON</button>` : ''}
        </div>
        <div class="case-list">${customCases.length ? customCases.map(c => `<div class="case-row">
          <span class="lamp ${c.status === 'published' ? 'done' : 'started'}" title="${esc(c.status || 'draft')}"></span>
          <span><strong>${esc(c.title)}</strong><span class="case-hook">${esc(c.domain)} · ${esc((c.status || 'published').toUpperCase())} · ${esc(c.sourceType || 'illustrative')}</span></span>
          <span class="case-meta">
            <a class="btn small ghost" href="#case/${encodeURIComponent(c.id)}">Open</a>
            <button type="button" class="btn small ghost" data-medit="${esc(c.id)}">Edit</button>
            <button type="button" class="btn small ghost" data-mtog="${esc(c.id)}">${c.status === 'published' ? 'Unpublish' : 'Publish'}</button>
            <button type="button" class="btn small ghost" data-msh="${esc(c.id)}">Brief</button>
            <button type="button" class="btn small danger" data-mdel="${esc(c.id)}">Delete</button>
          </span>
        </div>`).join('') : '<p class="empty">No custom cases or drafts saved yet.</p>'}</div>
        <p class="msg" id="st-msg" role="status"></p>`;
        const exp = panel.querySelector('#m-exp');
        if (exp) exp.onclick = () => {
          const a = document.createElement('a');
          a.href = URL.createObjectURL(new Blob([JSON.stringify(customCases, null, 2)], { type: 'application/json' }));
          a.download = 'unfold-studio-cases.json'; a.click();
        };
        panel.querySelectorAll('[data-medit]').forEach(b => b.onclick = () => {
          const c = customCases.find(x => x.id === b.dataset.medit);
          if (c) { draft = caseToDraft(c, false); saveDraftLocal(); mode = 'advanced'; render(main, ctx); }
        });
        panel.querySelectorAll('[data-mtog]').forEach(b => b.onclick = async () => {
          const c = customCases.find(x => x.id === b.dataset.mtog); if (!c) return;
          const nextStatus = c.status === 'published' ? 'draft' : 'published';
          const upd = { ...c, status: nextStatus, updatedAt: new Date().toISOString() };
          if (authConfigured && isAdmin) { try { await UNFOLD_AUTH.upsertPublication({ id: upd.id, slug: upd.id, kind: 'case', status: nextStatus, payload: upd }); } catch (ex) { return showMsg(panel.querySelector('#st-msg'), esc(ex.message), false); } }
          saveCustom(upd); drawPanel();
        });
        panel.querySelectorAll('[data-msh]').forEach(b => b.onclick = () => {
          const c = customCases.find(x => x.id === b.dataset.msh);
          if (c) UNFOLD_SHARE.open(c, 'case');
        });
        panel.querySelectorAll('[data-mdel]').forEach(b => b.onclick = async () => {
          const c = customCases.find(x => x.id === b.dataset.mdel); if (!c) return;
          if (!confirm(`Delete "${c.title}"? This cannot be undone.`)) return;
          if (authConfigured && isAdmin) { try { await UNFOLD_AUTH.deletePublication(c.id); } catch (ex) { return showMsg(panel.querySelector('#st-msg'), esc(ex.message), false); } }
          deleteCustom(c.id); render(main, ctx);
        });
      }
    }

    main.querySelectorAll('[data-stmode]').forEach(b => b.onclick = () => {
      mode = b.dataset.stmode;
      main.querySelectorAll('[data-stmode]').forEach(x => x.setAttribute('aria-pressed', x === b));
      drawPanel();
    });
    drawPanel();
  }

  return { render, parseRawNotes };
})();
