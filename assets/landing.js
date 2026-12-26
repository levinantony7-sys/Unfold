/* UNFOLD landing page. Everything on it works on the same data and the same saved progress as app.html:
   the costing sheet, today's case, the fan line, the method folds, the maths questions and the case finder. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = n => Math.round(n).toLocaleString('en-IN');
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const LEVELS = ['', 'Foundation', 'Intermediate', 'Advanced'];

  /* ---------- saved progress (the app's own store, see assets/app.js) ---------- */
  const KEY = 'unfold.v2';
  const read = () => {
    try { return { cases: {}, drills: [], custom: [], days: [], ...JSON.parse(localStorage.getItem(KEY) || '{}') }; }
    catch { return { cases: {}, drills: [], custom: [], days: [] }; }
  };
  // Reads the store afresh on every write, so a case open in another tab is not overwritten.
  function write(id, change) {
    const S = read(), s = S.cases[id] || (S.cases[id] = { seconds: 0 });
    for (const k of ['answers', 'numericChecks', 'ratings', 'revealed', 'rubric']) s[k] = s[k] || {};
    if (s.assisted === undefined) s.assisted = false;
    change(s);
    const day = new Date().toLocaleDateString('en-CA');
    if (!S.days.includes(day)) S.days.push(day);
    try { localStorage.setItem(KEY, JSON.stringify(S)); return true; } catch { return false; }
  }
  const answered = s => new Set([...Object.keys(s?.answers || {}).filter(i => String(s.answers[i]).trim()), ...Object.keys(s?.revealed || {}), ...Object.keys(s?.numericChecks || {})]).size;
  const status = s => !s ? 'new' : s.completed ? 'done' : answered(s) || s.seconds > 0 ? 'started' : 'new';
  const caseLink = id => 'app.html#case/' + encodeURIComponent(id);

  /* ---------- text ---------- */
  const bold = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\*(.+?)\*/g, '<em>$1</em>');
  const md = text => String(text).split(/\n{2,}/).map(block => {
    const lines = block.split('\n'), li = lines.filter(l => /^- /.test(l)), p = lines.filter(l => !/^- /.test(l));
    return (p.length ? `<p>${p.map(bold).join('<br>')}</p>` : '') + (li.length ? `<ul>${li.map(l => `<li>${bold(l.slice(2))}</li>`).join('')}</ul>` : '');
  }).join('');

  /* a number that runs from what it was to what it is */
  function roll(el, to, show) {
    const from = Number(el.dataset.v ?? to); el.dataset.v = to;
    cancelAnimationFrame(el._raf);
    if (reduced() || from === to) { el.textContent = show(to); return; }
    const t0 = performance.now();
    const step = t => {
      const k = Math.min(1, (t - t0) / 420), e = 1 - (1 - k) ** 3;
      el.textContent = show(Math.round(from + (to - from) * e));
      if (k < 1) el._raf = requestAnimationFrame(step);
    };
    el._raf = requestAnimationFrame(step);
  }

  /* ---------- the costing sheet ---------- */
  function sheet() {
    const rows = $$('.sheet__row'), avoid = $('#avoid'), say = $('#say');
    const WHY = {
      material: 'Look at material again. If you stop making the housing, you stop buying the metal for it.',
      labour: 'Look at direct labour again. These are contract workers, so the cost ends when the work does.',
      variable: 'Look at power and consumables again. They are only used while the line is casting.',
      super: 'Look at the supervisor again. This person works only on this line, so ₹7.5 lakh a year goes with it.',
      shared: 'Look at rent, depreciation and management again. The plant pays that ₹45 whether it makes this part or not.'
    };
    const stays = r => r.getAttribute('aria-pressed') === 'true';
    const total = () => rows.reduce((a, r) => a + (stays(r) ? 0 : +r.dataset.cost), 0);
    avoid.dataset.v = 240;
    rows.forEach(r => r.addEventListener('click', () => {
      r.setAttribute('aria-pressed', !stays(r));
      $('[data-tag]', r).textContent = stays(r) ? 'Stays' : 'Goes';
      $(`[data-seg="${r.dataset.row}"]`).classList.toggle('is-folded', stays(r));
      const t = total();
      roll(avoid, t, v => '₹' + v);
      say.className = 'sheet__say';
      say.textContent = `Buying would save ₹${t} of the ₹240. The supplier charges ₹200.`;
      $$('[data-decide]').forEach(b => b.removeAttribute('data-picked'));
    }));
    $$('[data-decide]').forEach(b => b.addEventListener('click', () => {
      const pick = b.dataset.decide, wrong = rows.find(r => stays(r) !== (r.dataset.row === 'shared'));
      $$('[data-decide]').forEach(x => x.toggleAttribute('data-picked', x === b));
      const next = ` <a href="${caseLink('make-or-buy')}">Go on to question 2</a>`;
      let ok = false, html;
      if (!rows.some(stays) && pick === 'buy') html = 'That is the CFO’s answer too. It counts every rupee of the ₹240 as saved. Which of these costs would the plant still pay?';
      else if (wrong) html = WHY[wrong.dataset.row];
      else if (pick === 'buy') html = 'Your sheet says otherwise. You would save ₹195 and pay ₹200, so buying costs ₹2.5 lakh more a year.';
      else { ok = true; html = 'Right. You would save ₹195 and pay ₹200, so making it is ₹2.5 lakh a year cheaper.' + next; }
      say.className = 'sheet__say ' + (ok ? 'is-ok' : 'is-no');
      say.innerHTML = html;
    }));
  }

  /* ---------- today's case ---------- */
  function today(all) {
    const c = all[Math.floor(Date.now() / 864e5) % all.length];   // the same pick as caseOfDay() in app.js
    const ex = c.exhibits?.[0], src = c.sourceType === 'real' ? 'Real company' : 'Illustrative';
    let at = Math.max(0, c.questions.findIndex((_, i) => !read().cases[c.id]?.revealed?.[i]));
    $('#today-meta').textContent = `${c.domain}, ${LEVELS[c.level].toLowerCase()}, about ${c.minutes} minutes. ${src}.`;
    $('#today-body').innerHTML = `
      <div class="span-5 brief">
        <h3>${esc(c.title)}</h3>
        <div class="brief__text">${md(c.brief)}</div>
        ${ex ? `<div class="scroll" tabindex="0" role="region" aria-label="${esc(ex.title)}"><table class="data"><caption>${esc(ex.title)}</caption><thead><tr>${ex.columns.map(x => `<th scope="col">${esc(x)}</th>`).join('')}</tr></thead><tbody>${ex.rows.map(r => `<tr>${r.map((x, i) => i ? `<td>${esc(x)}</td>` : `<th scope="row">${esc(x)}</th>`).join('')}</tr>`).join('')}</tbody></table></div>` : ''}
        ${c.exhibits?.length > 1 ? `<p><a class="link" href="${caseLink(c.id)}">See ${c.exhibits.length - 1} more table${c.exhibits.length > 2 ? 's' : ''} in the full case</a></p>` : ''}
      </div>
      <div class="span-6 start-7 work"><div class="work__steps" role="group" aria-label="Questions">${c.questions.map((_, i) => `<button type="button" data-q="${i}" aria-label="Question ${i + 1}">${i + 1}</button>`).join('')}</div><div id="work-q"></div></div>`;
    const box = $('#work-q');
    let timer;
    function draw(focus) {
      const s = read().cases[c.id] || {}, q = c.questions[at], shown = !!s.revealed?.[at], nc = s.numericChecks?.[at], num = q.eval?.type === 'numeric';
      $$('[data-q]').forEach((b, i) => { b.toggleAttribute('data-done', !!s.revealed?.[i]); i === at ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'); });
      box.innerHTML = `
        <h3 tabindex="-1" id="wq">${esc(q.q)}</h3>
        ${num ? `<div class="work__num"><label for="w-n">Your number${q.eval.unit ? `, in ${esc(q.eval.unit)}` : ''}</label><div><input id="w-n" type="text" inputmode="decimal" autocomplete="off" value="${esc(nc?.raw || '')}"><button class="btn btn--secondary" type="button" data-do="num">Check number</button></div><p id="w-nf" role="status">${esc(nc?.message || '')}</p></div>` : ''}
        <label for="w-a">Your answer</label>
        <textarea id="w-a" rows="5" placeholder="A few lines will do. Say what you think and which number shows it.">${esc(s.answers?.[at] || '')}</textarea>
        <p class="work__saved muted" id="w-s" role="status">${s.answers?.[at] ? 'Saved in this browser.' : ''}</p>
        ${q.hint ? '<p class="work__hint" id="w-h" hidden></p>' : ''}
        <div class="btn-row">${shown ? '' : '<button class="btn btn--primary" type="button" data-do="show">Compare with the model answer</button>'}${q.hint && !shown ? '<button class="btn btn--secondary" type="button" data-do="hint">Show a hint</button>' : ''}</div>
        ${shown ? `<div class="model"><div class="model__in"><h4>Model answer</h4>${md(q.answer)}
          <div class="rate" role="group" aria-label="Mark your own answer">${[['nail', 'Nailed it'], ['partial', 'Partly there'], ['miss', 'Missed it']].map(([k, t]) => `<button type="button" data-rate="${k}" aria-pressed="${s.ratings?.[at] === k}">${t}</button>`).join('')}</div></div></div>
          <div class="btn-row">${at < c.questions.length - 1 ? '<button class="btn btn--primary" type="button" data-do="next">Go to the next question</button>' : `<a class="btn btn--primary" href="${caseLink(c.id)}">Finish and score the case</a>`}</div>` : ''}`;
      if (focus) $('#wq').focus({ preventScroll: true });
    }
    const keep = () => {
      clearTimeout(timer);
      const el = $('#w-a'); if (!el) return;
      const i = at, v = el.value;
      if ((read().cases[c.id]?.answers?.[i] || '') === v) return;
      const ok = write(c.id, s => { s.answers[i] = v; });
      const out = $('#w-s'); if (out) out.textContent = ok ? 'Saved in this browser.' : 'This browser is blocking storage, so your answer is not saved.';
    };
    box.addEventListener('input', e => { if (e.target.id === 'w-a') { clearTimeout(timer); timer = setTimeout(keep, 450); } });
    addEventListener('pagehide', keep);
    const checkNum = () => {
      const raw = $('#w-n').value, i = at, res = UNFOLD_SCORING.checkNumeric(c.questions[i].eval, raw);
      if (!res) return;
      if (res.status !== 'invalid') write(c.id, s => { s.numericChecks[i] = { ...res, raw }; });
      $('#w-nf').textContent = res.message;
    };
    box.addEventListener('keydown', e => { if (e.target.id === 'w-n' && e.key === 'Enter') { e.preventDefault(); checkNum(); } });
    $('#today-body').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.q != null) { keep(); at = +b.dataset.q; draw(true); return; }
      if (b.dataset.rate) { write(c.id, s => { s.ratings[at] = b.dataset.rate; }); $$('[data-rate]').forEach(x => x.setAttribute('aria-pressed', x === b)); return; }
      const act = b.dataset.do;
      if (act === 'num') checkNum();
      if (act === 'hint') { const h = $('#w-h'); h.hidden = !h.hidden; h.textContent = c.questions[at].hint; b.textContent = h.hidden ? 'Show a hint' : 'Hide the hint'; }
      if (act === 'show') { keep(); write(c.id, s => { if (!s.completed) s.assisted = true; s.revealed[at] = true; }); draw(); const h = $('.model h4'); h.tabIndex = -1; h.focus({ preventScroll: true }); $('.model').classList.add('is-new'); }
      if (act === 'next') { keep(); at++; draw(true); $('#today-body .work').scrollIntoView({ block: 'nearest' }); }
    });
    draw();
  }

  /* ---------- the fan line: numbers from the fan-bottleneck case ---------- */
  function line() {
    const DAYS = 5, LEN = 9500, fans = window.UNFOLD_FANS, btn = $('#runline'), say = $('#line-say');
    const on = id => $(`[data-fix="${id}"]`).checked;
    let raf = 0, m;
    const near = v => Math.round(v / 5) * 5;
    function model() {
      const mins = 420 + (on('cover') ? 40 : 0) + (on('kit') ? 10 : 0), tests = 800 / 420 * mins, pass = on('jig') ? .96 : .9;
      const out = near(tests * pass), asm = on('pace') ? out : on('push') ? 1155 : 1050;
      return { tests, pass, out, asm, spend: (on('kit') ? 5000 : 0) + (on('jig') ? 30000 : 0) };
    }
    const fixes = () => Object.fromEntries($$('[data-fix]').map(x => [x.dataset.fix, x.checked]));
    function machines() {
      const set = (id, v) => { $('#t-' + id).textContent = v; };
      set('wind', fmt(on('pace') ? m.out : 1100) + ' a day'); set('asm', fmt(m.asm) + ' a day'); set('rig', `passes ${fmt(m.out)} a day`);
    }
    function show(k, started) {   // k: 0 to 1 through the week
      const sent = started ? m.out * k * DAYS : 0, q = fmt(1400 + (started ? (m.asm - m.out) * k * DAYS : 0)) + ' fans';
      $('#r-s').textContent = fmt(sent); $('#t-q').textContent = q;
      $('#t-ship').textContent = started && k >= 1 ? `${fmt(5000 - sent)} fans short` : 'room for 5,000';
      if (fans) fans.set({ k, started, asm: m.asm, out: m.out, tests: m.tests, fix: fixes() });
    }
    function result() {
      const q = 1400 + (m.asm - m.out) * DAYS, gain = m.out - 720, money = `Spent ₹${fmt(m.spend)}. `;
      const pileUp = m.asm > m.out ? `, and the queue has grown to ${fmt(q)}` : ', and the queue has stopped growing';
      if (!gain) return on('push') && !on('pace') ? `${money}Still 720 a day${pileUp}. Assembly was never the limit.` : `${money}Still 720 a day${pileUp}.`;
      return `${money}About ${m.out} a day${pileUp}. The extra ${gain} fans earn ₹${fmt(gain * 450)} a day.` + (m.out >= 860 ? ' That is the most these fixes can do.' : '');
    }
    function run() {
      cancelAnimationFrame(raf); m = model(); machines();
      const done = () => { show(1, true); say.textContent = result(); btn.textContent = 'Run the week again'; };
      if (reduced()) return done();
      const DAY = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']; let d = -1;
      const score = $('.line__score'); if (score.getBoundingClientRect().top < 70 || $('#plant').getBoundingClientRect().bottom > innerHeight) score.scrollIntoView({ block: 'start', behavior: 'smooth' });
      const t0 = performance.now();
      raf = requestAnimationFrame(function step(t) { const k = Math.min(1, Math.max(0, (t - t0) / LEN)); show(k, true); const n = Math.min(4, Math.floor(k * DAYS)); if (n !== d && k < 1) say.textContent = `${DAY[d = n]}.`; if (k < 1) raf = requestAnimationFrame(step); else done(); });
    }
    m = model(); machines(); show(0, false);
    btn.addEventListener('click', run);
    // a fix changes the machine at once; the week starts again from Monday
    $$('[data-fix]').forEach(x => x.addEventListener('change', () => { cancelAnimationFrame(raf); m = model(); machines(); show(0, false); btn.textContent = 'Run the week'; say.textContent = `Spent ₹${fmt(m.spend)} of ₹50,000. Run the week to see what it does.`; }));
  }

  /* ---------- the method: one fold open at a time ---------- */
  function method() {
    const folds = $$('[data-fold]');
    const open = f => folds.forEach(x => { const y = x === f; x.classList.toggle('is-open', y); $('.fold__tab', x).setAttribute('aria-expanded', y); $('.fold__body', x).inert = !y; });
    folds.forEach((f, i) => {
      const tab = $('.fold__tab', f);
      f.addEventListener('click', e => { if (!f.classList.contains('is-open') || e.target.closest('.fold__tab')) open(f); });
      tab.addEventListener('keydown', e => {
        const to = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1 }[e.key];
        if (to === undefined) return;
        e.preventDefault(); const n = folds[(to + folds.length) % folds.length]; open(n); $('.fold__tab', n).focus();
      });
    });
    $('.folds').classList.add('is-live');
    open(folds[0]);
  }

  /* ---------- maths questions ---------- */
  function drill() {
    let set = 'mixed', q, done = false; const log = [];
    const a = $('#d-a'), say = $('#d-say'), go = $('#d-go');
    const sets = $('#drill-sets');
    sets.innerHTML = DRILLS.SETS.map(s => `<button class="chip" type="button" data-set="${s.id}" aria-pressed="${s.id === set}">${esc(s.name)}</button>`).join('');
    function next(focus) {
      q = DRILLS.make(set, q?.gen); done = false;
      $('#d-topic').textContent = q.topic; $('#d-q').textContent = q.q;
      $('#d-unit').textContent = q.unit ? `, in ${q.unit === '%' ? 'per cent' : q.unit}` : '';
      a.value = ''; a.readOnly = false; say.textContent = ''; say.className = 'drill__say'; go.textContent = 'Check answer';
      if (focus) a.focus({ preventScroll: true });
    }
    $('#drill-form').addEventListener('submit', e => {
      e.preventDefault();
      if (done) return next(true);
      const ok = DRILLS.check(q, a.value);
      if (ok === null) { say.className = 'drill__say is-no'; say.textContent = 'Type a number, for example 12.5.'; a.focus(); return; }
      done = true; a.readOnly = true; log.push(ok);
      say.className = 'drill__say ' + (ok ? 'is-ok' : 'is-no');
      say.textContent = (ok ? 'Right. ' : `Not quite, it is ${DRILLS.fmt(q.answer)}. `) + q.explain;
      go.textContent = 'Next question';
      $('#d-tally').innerHTML = log.slice(-10).map(x => `<i class="${x ? 'ok' : 'no'}"></i>`).join('');
      $('#d-score').textContent = `${log.filter(Boolean).length} right of ${log.length}`;
    });
    sets.addEventListener('click', e => {
      const b = e.target.closest('[data-set]'); if (!b) return;
      set = b.dataset.set; $$('[data-set]', sets).forEach(x => x.setAttribute('aria-pressed', x === b)); next();
    });
    next();
  }

  /* ---------- case finder ---------- */
  function finder(all) {
    const FIRST = 8; let more = false, S = read();
    const q = $('#f-q'), t = $('#f-t'), d = $('#f-d'), s = $('#f-s'), btn = $('#f-more');
    d.insertAdjacentHTML('beforeend', [...new Set(all.map(c => c.domain))].sort().map(x => `<option>${esc(x)}</option>`).join(''));
    // cases already open come first, then real and illustrative ones in turn
    const live = c => status(S.cases[c.id]) === 'started', turn = new Map();
    for (const real of [true, false]) all.filter(c => (c.sourceType === 'real') === real).forEach((c, i) => turn.set(c.id, i * 2 + (real ? 1 : 0)));
    all = [...all].sort((a, b) => live(b) - live(a) || turn.get(a.id) - turn.get(b.id));
    const LABEL = { new: '', started: 'In progress', done: 'Completed' };
    function draw() {
      S = read();
      const words = q.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
      const hit = all.filter(c => c.minutes <= +t.value && (!d.value || c.domain === d.value) && (!s.value || (c.sourceType === 'real') === (s.value === 'real')) &&
        words.every(w => [c.title, c.hook, c.domain, c.industry, c.type, c.brief, (c.frameworks || []).map(f => FRAMEWORKS.find(x => x.id === f)?.name).join(' ')].join(' ').toLowerCase().includes(w)));
      $('#f-count').textContent = hit.length ? `${hit.length} case${hit.length === 1 ? '' : 's'}` : 'No case matches. Try a longer time or a wider area.';
      $('#f-list').innerHTML = hit.slice(0, more ? 99 : FIRST).map(c => {
        const st = status(S.cases[c.id]);
        return `<li><a href="${caseLink(c.id)}"><i class="lamp ${st === 'done' ? 'is-done' : st === 'started' ? 'is-started' : ''}" aria-hidden="true"></i><span><b>${esc(c.title)}</b><small>${esc(c.domain)}, ${LEVELS[c.level].toLowerCase()}${c.sourceType === 'real' ? ', real company' : ''}</small></span><span class="finder__end">${c.minutes} min${LABEL[st] ? `<small>${LABEL[st]}</small>` : ''}</span></a></li>`;
      }).join('');
      btn.hidden = hit.length <= FIRST; btn.textContent = more ? 'Show fewer cases' : `Show all ${hit.length} cases`;
    }
    $('#finder').addEventListener('input', () => { more = false; draw(); });
    $('#finder').addEventListener('submit', e => e.preventDefault());
    btn.addEventListener('click', () => { more = !more; draw(); });
    draw();
  }

  /* ---------- what a returning reader left ---------- */
  function returning(all) {
    const S = read(), rec = all.map(c => ({ c, s: S.cases[c.id] })).filter(x => x.s);
    const done = rec.filter(x => status(x.s) === 'done').length, open = rec.filter(x => status(x.s) === 'started').pop();
    if (open) {
      const n = answered(open.s), p = $('#resume');
      p.innerHTML = `You left a case open: <a href="${caseLink(open.c.id)}">${esc(open.c.title)}</a>, ${n} of ${open.c.questions.length} answered.`;
      p.hidden = false;
    }
    if (done || S.drills.length) $('#record').textContent = `You have completed ${done} of ${all.length}` + (S.drills.length ? ` and taken ${S.drills.length} maths set${S.drills.length === 1 ? '' : 's'}.` : '.');
  }

  async function start() {
    sheet(); line(); method(); drill();
    let real = [];
    try { const r = await fetch('content/real-cases.json'); if (r.ok) real = (await r.json()).cases || []; } catch { /* offline or opened as a file: the built-in cases still work */ }
    const all = CASES.concat(real);
    returning(all); today(all); finder(all);
  }
  start();
})();
