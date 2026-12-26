/* UNFOLD. visualisations & rich safe Markdown for Perspectives and Cases.
   Zero external libraries: pure semantic HTML + SVG tuned to UNFOLD's ink/paper/lime/orange palette. */
const UNFOLD_VIZ = (() => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const inr = n => Number(n).toLocaleString('en-IN', { maximumFractionDigits: 1 });
  const safeHref = u => {
    const t = String(u || '').trim();
    return /^(https?:\/\/|mailto:|#|[a-zA-Z0-9._/-]+\.html(#|$))/i.test(t) ? t : '#';
  };

  /* ---------- upgraded safe markdown ---------- */
  function inline(text) {
    let s = esc(text);
    // inline code first
    s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
    // markdown links [label](url)
    s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, url) => `<a href="${esc(safeHref(url))}"${/^https?:\/\//i.test(url) ? ' target="_blank" rel="noopener noreferrer"' : ''}>${label}</a>`);
    // bold then italic
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/(^|[\s(])\*([^*\n]+)\*/g, '$1<em>$2</em>');
    return s;
  }

  function renderMd(raw) {
    const src = String(raw || '').replace(/\r\n/g, '\n').trim();
    if (!src) return '';
    return src.split(/\n{2,}/).map(block => {
      const lines = block.split('\n');
      if (lines.length === 1 && /^---+$/.test(lines[0].trim())) return '<hr>';
      if (lines.length === 1 && /^###\s+/.test(lines[0])) return `<h3>${inline(lines[0].replace(/^###\s+/, ''))}</h3>`;
      if (lines.length === 1 && /^##\s+/.test(lines[0])) return `<h3>${inline(lines[0].replace(/^##\s+/, ''))}</h3>`;
      if (lines.every(l => /^>\s?/.test(l))) {
        return `<blockquote>${lines.map(l => inline(l.replace(/^>\s?/, ''))).join('<br>')}</blockquote>`;
      }
      if (lines.every(l => /^[-*]\s+/.test(l))) {
        return '<ul>' + lines.map(l => `<li>${inline(l.replace(/^[-*]\s+/, ''))}</li>`).join('') + '</ul>';
      }
      if (lines.every(l => /^\d+[.)]\s+/.test(l))) {
        return '<ol>' + lines.map(l => `<li>${inline(l.replace(/^\d+[.)]\s+/, ''))}</li>`).join('') + '</ol>';
      }
      if (lines.some(l => /^[-*]\s+/.test(l))) {
        const out = [];
        let list = [];
        const flush = () => { if (list.length) { out.push('<ul>' + list.map(i => `<li>${inline(i)}</li>`).join('') + '</ul>'); list = []; } };
        lines.forEach(l => {
          if (/^[-*]\s+/.test(l)) list.push(l.replace(/^[-*]\s+/, ''));
          else { flush(); out.push(`<p>${inline(l)}</p>`); }
        });
        flush();
        return out.join('');
      }
      return `<p>${lines.map(inline).join('<br>')}</p>`;
    }).join('');
  }

  /* ---------- static data-driven diagrams ---------- */
  function processFlow(v) {
    const nodes = v.nodes || [];
    return `<figure class="viz">
      <div class="viz-head"><h3 class="viz-title">${esc(v.title)}</h3><span class="viz-badge">Process flow</span></div>
      <div class="pflow" style="--n:${Math.max(nodes.length, 1)}">
        ${nodes.map(n => `<div class="pflow-node ${n.status ? 'is-' + esc(n.status) : ''}">
          <span class="pflow-name">${esc(n.name)}</span>
          <strong class="pflow-val">${esc(n.metric)}</strong>
          ${n.sub ? `<span class="pflow-sub">${esc(n.sub)}</span>` : ''}
          ${n.note ? `<span class="pflow-pill">${esc(n.note)}</span>` : ''}
        </div>`).join('')}
      </div>
      ${v.demand ? `<div class="pflow-demand"><span>Customer demand: ${inr(v.demand)} / day</span><span>Highlighted stage sets plant output</span></div>` : ''}
      ${v.caption ? `<figcaption class="viz-caption">${esc(v.caption)}</figcaption>` : ''}
    </figure>`;
  }

  function comparisonBars(v) {
    const bars = v.bars || [];
    const max = v.max || Math.max(...bars.map(b => b.value), 1);
    const unit = v.unit || '';
    return `<figure class="viz">
      <div class="viz-head"><h3 class="viz-title">${esc(v.title)}</h3><span class="viz-badge">Pareto breakdown</span></div>
      <div class="cbars">
        ${bars.map(b => `<div class="cbar-row">
          <div class="cbar-top"><span>${esc(b.label)}</span><b>${esc(b.display || (inr(b.value) + unit))}</b></div>
          <div class="cbar-track" aria-hidden="true"><i class="cbar-fill ${esc(b.tone || '')}" style="width:${Math.max(2, Math.min(100, b.value / max * 100))}%"></i></div>
          ${b.note ? `<span class="cbar-note">${esc(b.note)}</span>` : ''}
        </div>`).join('')}
      </div>
      ${v.caption ? `<figcaption class="viz-caption">${esc(v.caption)}</figcaption>` : ''}
    </figure>`;
  }

  function waterfall(v) {
    const steps = v.steps || [];
    const W = 680, H = 260, padL = 48, padR = 20, padT = 28, padB = 56;
    const plotW = W - padL - padR, plotH = H - padT - padB;
    let running = 0;
    const bars = steps.map(st => {
      if (st.kind === 'total' || st.kind === 'muted') {
        running = st.value;
        return { ...st, y0: 0, y1: st.value };
      }
      const y0 = running, y1 = running + st.value;
      running = y1;
      return { ...st, y0: Math.min(y0, y1), y1: Math.max(y0, y1) };
    });
    const maxVal = Math.max(...bars.map(b => b.y1), v.referenceLine ? v.referenceLine.value : 0, 10) * 1.12;
    const yOf = val => padT + plotH - (val / maxVal) * plotH;
    const slot = plotW / Math.max(bars.length, 1);
    const bw = Math.min(54, slot * 0.62);
    const ticks = [0, 50, 100, 150, 200, 250].filter(t => t <= maxVal * 1.02);
    const colorOf = k => ({ add: '#d7ff3f', total: '#f5f4ed', fixed: '#ff7043', muted: '#5c5c57', sub: '#ff7043' }[k] || '#d7ff3f');
    const unit = v.unit || '';
    const refY = v.referenceLine ? yOf(v.referenceLine.value) : null;

    return `<figure class="viz">
      <div class="viz-head"><h3 class="viz-title">${esc(v.title)}</h3><span class="viz-badge">Cost bridge</span></div>
      <div class="wf-wrap">
        <svg class="wf-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(v.title)}">
          ${ticks.map(t => `<line x1="${padL}" x2="${W - padR}" y1="${yOf(t)}" y2="${yOf(t)}" stroke="rgba(245,244,237,0.1)" stroke-width="1"/><text x="${padL - 8}" y="${yOf(t) + 4}" font-size="11" text-anchor="end" fill="#a8a79f">${esc(unit)}${t}</text>`).join('')}
          ${v.referenceLine ? `<line x1="${padL}" x2="${W - padR}" y1="${refY}" y2="${refY}" stroke="#f5f4ed" stroke-dasharray="5 4" stroke-width="1.25" opacity="0.65"/>` : ''}
          ${bars.map((b, i) => {
            const x = padL + i * slot + (slot - bw) / 2;
            const y = yOf(b.y1);
            const h = Math.max(2, yOf(b.y0) - y);
            const fill = colorOf(b.kind);
            const valLabel = (b.kind === 'total' || b.kind === 'muted' ? '' : '+') + unit + inr(b.value);
            const conn = (i < bars.length - 1 && b.kind !== 'muted')
              ? `<line x1="${x + bw}" x2="${padL + (i + 1) * slot + (slot - bw) / 2}" y1="${yOf(b.y1)}" y2="${yOf(b.y1)}" stroke="rgba(245,244,237,0.22)" stroke-dasharray="3 3" stroke-width="1"/>`
              : '';
            return `${conn}
              <rect x="${x}" y="${y}" width="${bw}" height="${h}" rx="4" fill="${fill}"/>
              <text x="${x + bw / 2}" y="${y - 8}" font-size="11" text-anchor="middle" fill="#f5f4ed" font-weight="500" style="paint-order:stroke;stroke:#1d1d1b;stroke-width:4px;stroke-linejoin:round">${esc(valLabel)}</text>
              <text x="${x + bw / 2}" y="${H - padB + 18}" font-size="11" text-anchor="middle" fill="#a8a79f">${esc(b.label)}</text>`;
          }).join('')}
          ${v.referenceLine ? `<rect x="${padL + 6}" y="${refY - 22}" width="138" height="18" rx="4" fill="#141414" stroke="rgba(245,244,237,0.32)" stroke-width="0.9"/>
            <text x="${padL + 13}" y="${refY - 9}" font-size="10.5" fill="#f5f4ed">${esc(v.referenceLine.label)}</text>` : ''}
        </svg>
      </div>
      <div class="wf-legend">
        <span><i style="background:#d7ff3f"></i>Avoidable cost</span>
        <span><i style="background:#f5f4ed"></i>Relevant total (₹195)</span>
        <span><i style="background:#ff7043"></i>Unavoidable fixed OH</span>
        <span><i style="background:#5c5c57"></i>Book cost (misleading)</span>
      </div>
      ${v.caption ? `<figcaption class="viz-caption">${esc(v.caption)}</figcaption>` : ''}
    </figure>`;
  }

  function decisionTree(v) {
    return `<figure class="viz">
      <div class="viz-head"><h3 class="viz-title">${esc(v.title)}</h3><span class="viz-badge">Decision tree</span></div>
      <div class="dtree">
        <div class="dtree-root"><strong>${esc(v.root.label)}</strong>${v.root.sub ? `<span>${esc(v.root.sub)}</span>` : ''}</div>
        <div class="dtree-branches">
          ${(v.branches || []).map(b => `<div class="dtree-branch ${esc(b.tone || '')}">
            <strong>${esc(b.label)}</strong>
            ${b.sub ? `<span>${esc(b.sub)}</span>` : ''}
            <div class="dtree-out">${esc(b.outcome)}</div>
          </div>`).join('')}
        </div>
      </div>
      ${v.caption ? `<figcaption class="viz-caption">${esc(v.caption)}</figcaption>` : ''}
    </figure>`;
  }

  function tradeoffMatrix(v) {
    return `<figure class="viz">
      <div class="viz-head"><h3 class="viz-title">${esc(v.title)}</h3><span class="viz-badge">Trade-off matrix</span></div>
      <div class="table-scroll">
        <table>
          <thead><tr>${(v.columns || []).map(c => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead>
          <tbody>${(v.rows || []).map(r => `<tr class="tmatrix-row ${esc(r.tone || '')}"><td>${esc(r.label)}</td>${(r.cells || []).map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody>
        </table>
      </div>
      ${v.caption ? `<figcaption class="viz-caption">${esc(v.caption)}</figcaption>` : ''}
    </figure>`;
  }

  /* ---------- interactive simulators ---------- */
  function fanSimulatorShell(v, uid) {
    return `<figure class="viz" data-sim="fan" id="${uid}">
      <div class="viz-head"><h3 class="viz-title">${esc(v.title)}</h3><span class="viz-badge">Interactive model · Illustrative</span></div>
      <div class="sim-grid">
        <div class="sim-controls">
          <label class="sim-toggle"><input type="checkbox" data-k="breaks" checked><span><b>Cross-cover operator breaks (+40 min)</b><small>Idle capacity from Packing · ₹0 upfront cost</small></span></label>
          <label class="sim-toggle"><input type="checkbox" data-k="calib" checked><span><b>Pre-staged calibration kit (+10 min)</b><small>Cuts shift-start calibration 20 → 10 min · ₹5,000</small></span></label>
          <label class="sim-toggle"><input type="checkbox" data-k="jig" checked><span><b>Polarity error-proofing jig (+6% yield)</b><small>Lifts first-pass yield 90% → 96% · ₹30,000</small></span></label>
          <label class="sim-range">
            <span class="sim-range-top"><b>Extra rig minutes saved (what-if)</b><output data-out="extra">0 min</output></span>
            <input type="range" min="0" max="10" step="1" value="0" data-k="extra" aria-label="Extra rig minutes saved">
          </label>
        </div>
        <div class="sim-out" aria-live="polite">
          <div class="sim-kpi"><b data-out="good">–</b><span>Good fans / day</span></div>
          <div class="sim-kpi"><b data-out="delta">–</b><span>Change vs 720 baseline</span></div>
          <div class="sim-kpi"><b data-out="contrib">–</b><span>Extra contribution / day</span></div>
          <div class="sim-kpi"><b data-out="payback">–</b><span>Payback period</span></div>
          <div class="sim-verdict" data-out="verdict"></div>
        </div>
      </div>
      ${v.caption ? `<figcaption class="viz-caption">${esc(v.caption)}</figcaption>` : ''}
    </figure>`;
  }

  function wireFanSim(el) {
    const baseRate = 800 / 420;
    const update = () => {
      const breaks = el.querySelector('[data-k="breaks"]').checked;
      const calib = el.querySelector('[data-k="calib"]').checked;
      const jig = el.querySelector('[data-k="jig"]').checked;
      const extra = Number(el.querySelector('[data-k="extra"]').value || 0);
      const mins = Math.min(480, 420 + (breaks ? 40 : 0) + (calib ? 10 : 0) + extra);
      const pass = jig ? 0.96 : 0.90;
      const attempts = mins * baseRate;
      const good = Math.round(attempts * pass);
      const delta = good - 720;
      const spend = (calib ? 5000 : 0) + (jig ? 30000 : 0);
      const contrib = delta * 450;
      const gap = Math.max(0, 1000 - good);

      el.querySelector('[data-out="extra"]').textContent = `+${extra} min`;
      const goodEl = el.querySelector('[data-out="good"]');
      goodEl.textContent = inr(good);
      goodEl.className = delta > 0 ? 'lime' : '';

      const deltaEl = el.querySelector('[data-out="delta"]');
      deltaEl.textContent = `${delta >= 0 ? '+' : ''}${inr(delta)} (${Math.round(delta / 720 * 100)}%)`;
      deltaEl.className = delta > 0 ? 'lime' : '';

      const conEl = el.querySelector('[data-out="contrib"]');
      conEl.textContent = `₹${inr(contrib)}`;
      conEl.className = contrib > 0 ? 'lime' : '';

      el.querySelector('[data-out="payback"]').textContent = spend === 0 ? 'Instant (₹0)' : contrib > 0 ? `${(spend / contrib).toFixed(2)} days` : '–';

      const verd = el.querySelector('[data-out="verdict"]');
      verd.className = 'sim-verdict ' + (good >= 850 ? 'lime' : good > 720 ? '' : 'orange');
      verd.textContent = gap > 0
        ? `Running ${mins} min at ${Math.round(pass * 100)}% yield ships ${inr(good)} fans/day — still ${inr(gap)} short of 1,000/day demand.`
        : `Meets the 1,000 fans/day target.`;
    };
    el.addEventListener('input', update);
    el.addEventListener('change', update);
    update();
  }

  function makebuySimulatorShell(v, uid) {
    return `<figure class="viz" data-sim="makebuy" id="${uid}">
      <div class="viz-head"><h3 class="viz-title">${esc(v.title)}</h3><span class="viz-badge">Interactive model · Illustrative</span></div>
      <div class="sim-grid">
        <div class="sim-controls">
          <label class="sim-range">
            <span class="sim-range-top"><b>Supplier quote per housing</b><output data-out="quote">₹200</output></span>
            <input type="range" min="175" max="230" step="1" value="200" data-k="quote" aria-label="Supplier quote per housing">
          </label>
          <label class="sim-toggle"><input type="checkbox" data-k="redeploy" checked><span><b>Redeploy freed casting line to valve body</b><small>Unchecked = line sits idle (zero opportunity value)</small></span></label>
          <label class="sim-range" data-wrap="valve">
            <span class="sim-range-top"><b>Valve body annual contribution</b><output data-out="valve">₹8.0L</output></span>
            <input type="range" min="0" max="14" step="0.5" value="8" data-k="valve" aria-label="Valve body annual contribution in lakhs">
          </label>
        </div>
        <div class="sim-out" aria-live="polite">
          <div class="sim-kpi"><b data-out="sourcing">–</b><span>Buying vs ₹195 avoidable</span></div>
          <div class="sim-kpi"><b data-out="breakeven">–</b><span>Max viable supplier quote</span></div>
          <div class="sim-kpi wide"><b data-out="net">–</b><span>Net annual impact of buying</span></div>
          <div class="sim-verdict" data-out="verdict"></div>
        </div>
      </div>
      ${v.caption ? `<figcaption class="viz-caption">${esc(v.caption)}</figcaption>` : ''}
    </figure>`;
  }

  function wireMakebuySim(el) {
    const update = () => {
      const quote = Number(el.querySelector('[data-k="quote"]').value);
      const redeploy = el.querySelector('[data-k="redeploy"]').checked;
      const valveInput = el.querySelector('[data-k="valve"]');
      valveInput.disabled = !redeploy;
      el.querySelector('[data-wrap="valve"]').style.opacity = redeploy ? '1' : '0.45';
      const valveLakh = redeploy ? Number(valveInput.value) : 0;
      const sourcingLakh = ((195 - quote) * 50000) / 100000;
      const netLakh = sourcingLakh + valveLakh;
      const maxQuote = 195 + (valveLakh * 100000) / 50000;
      const fmtL = x => `${x > 0 ? '+' : x < 0 ? '−' : ''}₹${Math.abs(x).toFixed(1)}L/yr`;

      el.querySelector('[data-out="quote"]').textContent = `₹${quote}`;
      el.querySelector('[data-out="valve"]').textContent = `₹${Number(valveInput.value).toFixed(1)}L`;

      const sEl = el.querySelector('[data-out="sourcing"]');
      sEl.textContent = fmtL(sourcingLakh);
      sEl.className = sourcingLakh >= 0 ? 'lime' : 'orange';

      el.querySelector('[data-out="breakeven"]').textContent = `₹${maxQuote.toFixed(0)} / unit`;

      const nEl = el.querySelector('[data-out="net"]');
      nEl.textContent = fmtL(netLakh);
      nEl.className = netLakh > 0 ? 'lime' : netLakh < 0 ? 'orange' : '';

      const verd = el.querySelector('[data-out="verdict"]');
      if (netLakh > 0) {
        verd.className = 'sim-verdict lime';
        verd.textContent = `Recommendation: BUY (${fmtL(netLakh)}). Decision holds as long as the quote stays below ₹${maxQuote.toFixed(0)}/unit.`;
      } else if (netLakh < 0) {
        verd.className = 'sim-verdict orange';
        verd.textContent = `Recommendation: MAKE IN-HOUSE. Buying destroys ₹${Math.abs(netLakh).toFixed(1)}L/yr at ₹${quote}/unit.`;
      } else {
        verd.className = 'sim-verdict';
        verd.textContent = 'Financial break-even. Decide based on supplier quality, lead time, IP protection and Year-3 leverage.';
      }
    };
    el.addEventListener('input', update);
    el.addEventListener('change', update);
    update();
  }

  let uidCounter = 0;
  function renderVisual(v) {
    if (!v || !v.type) return '';
    const uid = 'viz-' + (++uidCounter);
    switch (v.type) {
      case 'process-flow': return processFlow(v);
      case 'comparison-bars': return comparisonBars(v);
      case 'waterfall': return waterfall(v);
      case 'decision-tree': return decisionTree(v);
      case 'tradeoff-matrix': return tradeoffMatrix(v);
      case 'fan-simulator': return fanSimulatorShell(v, uid);
      case 'makebuy-simulator': return makebuySimulatorShell(v, uid);
      default: return '';
    }
  }

  function wireAll(root) {
    root.querySelectorAll('[data-sim="fan"]').forEach(wireFanSim);
    root.querySelectorAll('[data-sim="makebuy"]').forEach(wireMakebuySim);
  }

  return { renderMd, renderVisual, wireAll };
})();
