/* UNFOLD. structured scoring & 100-point rubric evaluation engine.
   Auto-grades objective/numerical answers accurately; uses explicit self-rubric for open-ended dimensions.
   Never fabricates arbitrary scores for open-ended text. */
const UNFOLD_SCORING = (() => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rubricDef = () => (window.UNFOLD_CONFIG && window.UNFOLD_CONFIG.defaultRubric) || [
    { id: 'problem', label: 'Problem identification', max: 20, desc: '' },
    { id: 'data', label: 'Data analysis & numerical accuracy', max: 25, desc: '' },
    { id: 'rootcause', label: 'Root cause identification', max: 20, desc: '' },
    { id: 'solution', label: 'Solution quality & feasibility', max: 25, desc: '' },
    { id: 'clarity', label: 'Clarity of reasoning', max: 10, desc: '' }
  ];

  /* ---------- numerical evaluation ---------- */
  function parseNum(raw) {
    if (raw == null) return null;
    const cleaned = String(raw)
      .replace(/[₹$,£€%\s,×x]/gi, '')
      .replace(/−/g, '-')
      .replace(/[a-z/]+$/i, '')
      .trim();
    if (!cleaned || !/^-?\d+(\.\d+)?$/.test(cleaned)) return null;
    const v = Number(cleaned);
    return Number.isFinite(v) ? v : null;
  }

  function checkNumeric(ev, raw) {
    if (!ev || ev.type !== 'numeric') return null;
    const val = parseNum(raw);
    if (val === null) return { status: 'invalid', message: 'Enter a number (currency symbols, commas and % are ignored).' };
    const candidates = [ev.answer, ...(Array.isArray(ev.altAnswers) ? ev.altAnswers : [])];
    const hit = candidates.some(target => {
      const lim = Math.max(ev.tolAbs || 0, (ev.tol ?? 0.02) * Math.abs(target));
      return Math.abs(val - target) <= lim + 1e-9;
    });
    return {
      status: hit ? 'correct' : 'incorrect',
      given: val,
      expected: ev.answer,
      unit: ev.unit || '',
      message: hit
        ? `Correct (${val.toLocaleString('en-IN', { maximumFractionDigits: 2 })}${ev.unit ? ' ' + ev.unit : ''}).`
        : `Expected ~${Number(ev.answer).toLocaleString('en-IN', { maximumFractionDigits: 2 })}${ev.unit ? ' ' + ev.unit : ''} (you entered ${val.toLocaleString('en-IN', { maximumFractionDigits: 2 })}).`
    };
  }

  /* ---------- score aggregation ---------- */
  function summarize(c, s) {
    const def = rubricDef();
    const rub = (s && s.rubric) || {};
    const ratedDims = def.filter(d => typeof rub[d.id] === 'number');
    const rubricTotal = ratedDims.reduce((sum, d) => sum + Math.max(0, Math.min(d.max, rub[d.id])), 0);
    const rubricComplete = ratedDims.length === def.length;

    const numQs = (c.questions || []).map((q, i) => ({ q, i })).filter(x => x.q.eval && x.q.eval.type === 'numeric');
    const nc = (s && s.numericChecks) || {};
    const numChecked = numQs.filter(x => nc[x.i] && (nc[x.i].status === 'correct' || nc[x.i].status === 'incorrect'));
    const numCorrect = numChecked.filter(x => nc[x.i].status === 'correct').length;

    const assisted = Boolean(s && s.assisted);
    const hasRubric = ratedDims.length > 0;
    const total = rubricComplete ? Math.round(rubricTotal) : (hasRubric ? Math.round(rubricTotal) : null);

    // Derive strengths and improvement areas strictly from actual rubric & numeric outcomes
    const strengths = [];
    const improvements = [];
    ratedDims.forEach(d => {
      const pct = rub[d.id] / d.max;
      if (pct >= 0.8) strengths.push(`${d.label} (${rub[d.id]}/${d.max})`);
      else if (pct < 0.65) improvements.push(`${d.label} (${rub[d.id]}/${d.max})`);
    });
    if (numChecked.length) {
      if (numCorrect === numChecked.length) strengths.push(`Numerical checks (${numCorrect}/${numChecked.length} accurate)`);
      else if (numCorrect < numChecked.length) improvements.push(`Numerical accuracy (${numCorrect}/${numChecked.length} correct)`);
    }

    return {
      total,
      max: 100,
      rubricComplete,
      hasRubric,
      rubricTotal,
      numTotal: numQs.length,
      numChecked: numChecked.length,
      numCorrect,
      assisted,
      strengths,
      improvements
    };
  }

  function renderRubricUI(c, s) {
    const def = rubricDef();
    const rub = (s && s.rubric) || {};
    const sum = summarize(c, s);
    return `<div class="rubric-box">
      <div class="rubric-head">
        <div>
          <h3>Structured evaluation rubric <span class="muted" style="font-weight:400">(100 points)</span></h3>
          <p class="help">Explicit self-assessment — UNFOLD never assigns arbitrary scores to open-ended answers. Score each dimension honestly after checking your workings.</p>
        </div>
        <div class="rubric-total"><b>${sum.hasRubric ? sum.total : '–'}</b><span>/ 100 pts</span></div>
      </div>
      <div class="rubric-rows">
        ${def.map(d => {
          const val = typeof rub[d.id] === 'number' ? rub[d.id] : '';
          return `<div class="rubric-row">
            <div class="rubric-label"><strong>${esc(d.label)}</strong><span>${esc(d.desc)}</span></div>
            <div class="rubric-input">
              <input type="range" min="0" max="${d.max}" step="1" value="${val === '' ? 0 : val}" data-rubric="${d.id}" aria-label="${esc(d.label)} out of ${d.max}">
              <output data-rout="${d.id}">${val === '' ? '–' : val} / ${d.max}</output>
            </div>
          </div>`;
        }).join('')}
      </div>
    </div>`;
  }

  function renderResults(c, s, allCasesList, statusFn, clockFn, frameworksList) {
    const sum = summarize(c, s);
    const fws = (c.frameworks || []).map(id => (frameworksList || []).find(f => f.id === id)).filter(Boolean);
    const suggestions = (allCasesList || [])
      .filter(x => x.id !== c.id && statusFn(x.id) !== 'done')
      .sort((a, b) => (a.domain === c.domain ? -1 : 0) - (b.domain === c.domain ? -1 : 0) || Math.abs(a.level - c.level) - Math.abs(b.level - c.level))
      .slice(0, 3);
    const minsRatio = s.seconds && c.minutes ? s.seconds / (c.minutes * 60) : 0;

    return `<div class="results-card">
      <div class="results-top">
        <div>
          <span class="eyebrow">Case results · ${sum.assisted ? 'Assisted (model answers viewed before completion)' : 'Independent attempt'}</span>
          <h3>${sum.rubricComplete ? `${sum.total} / 100 points` : sum.hasRubric ? `${sum.total} / 100 (partial rubric)` : 'Score the rubric above to record your /100 score'}</h3>
        </div>
        <span class="tag ${sum.assisted ? 'tag-model' : 'tag-real'}">${sum.assisted ? 'Assisted attempt' : 'Independent'}</span>
      </div>
      <div class="results-kpis">
        <div><b>${sum.numTotal ? `${sum.numCorrect}/${sum.numChecked} checked` : 'Open-ended'}</b><span>Auto-graded numerical</span></div>
        <div><b>${clockFn(s.seconds || 0)}</b><span>Time taken (target ${c.minutes} min${minsRatio > 1 ? ' · over' : ''})</span></div>
        <div><b>${Object.values(s.ratings || {}).filter(r => r === 'nail').length}/${(c.questions || []).length}</b><span>Questions nailed</span></div>
      </div>
      <div class="results-cols">
        <div>
          <h4>Strengths</h4>
          ${sum.strengths.length ? `<ul>${sum.strengths.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : '<p class="help">Complete the rubric or numerical checks to highlight strengths.</p>'}
        </div>
        <div>
          <h4>Areas to tighten</h4>
          ${sum.improvements.length ? `<ul>${sum.improvements.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : '<p class="help">No weak dimensions flagged yet.</p>'}
        </div>
      </div>
      ${fws.length ? `<div class="results-fws"><span class="eyebrow" style="display:block;margin-bottom:6px">Recommended frameworks</span><div class="fw-links">${fws.map(f => `<a class="tag" href="#toolkit/${esc(f.id)}">${esc(f.name)}</a>`).join('')}</div></div>` : ''}
      ${suggestions.length ? `<div class="results-next"><span class="eyebrow" style="display:block;margin-bottom:6px">Suggested next cases</span><div class="results-next-list">${suggestions.map(n => `<a href="#case/${encodeURIComponent(n.id)}"><strong>${esc(n.title)}</strong><span>${esc(n.domain)} · ${n.minutes} min</span></a>`).join('')}</div></div>` : ''}
    </div>`;
  }

  return { rubricDef, checkNumeric, summarize, renderRubricUI, renderResults };
})();
