/* UNFOLD. Case Brief — distinctive editorial LinkedIn sharing visual generator.
   Renders crisp high-res PNGs directly on client-side Canvas: Portrait (1080×1350) & Landscape (1200×627).
   Zero watermarks, zero external servers, optional local image upload stays 100% in browser. */
const UNFOLD_SHARE = (() => {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const cfg = () => window.UNFOLD_CONFIG || { author: { name: 'Levin K. Antony' }, siteUrl: '' };

  function wrapText(ctx, text, maxWidth, maxLines = 4) {
    const words = String(text || '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
    const lines = [];
    let cur = '';
    for (const w of words) {
      const test = cur ? cur + ' ' + w : w;
      if (ctx.measureText(test).width > maxWidth && cur) {
        lines.push(cur);
        cur = w;
        if (lines.length === maxLines - 1) break;
      } else cur = test;
    }
    if (cur && lines.length < maxLines) lines.push(cur);
    const used = lines.join(' ').split(' ').length;
    if (used < words.length && lines.length) lines[lines.length - 1] = lines[lines.length - 1].replace(/[.,;:\s]*$/, '') + '…';
    return lines;
  }

  function domainMotif(domain) {
    const d = String(domain || '').toLowerCase();
    if (/manufactur|bottleneck|quality/.test(d)) return 'flow';
    if (/inventor|demand|forecast/.test(d)) return 'wave';
    if (/supply|logistic|warehous|network/.test(d)) return 'network';
    if (/procure|cost|commercial|turnaround/.test(d)) return 'waterfall';
    return 'gauge';
  }

  function drawMotif(ctx, kind, x, y, w, h) {
    ctx.save();
    // Subtle blueprint frame
    ctx.strokeStyle = 'rgba(245,244,237,0.12)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, w, h);

    if (kind === 'flow') {
      const labels = ['STAGE 1', 'STAGE 2', 'CONSTRAINT', 'STAGE 4'];
      const gap = w * 0.04;
      const bw = (w - gap * 5) / 4;
      const bh = h * 0.44;
      const by = y + (h - bh) / 2;
      labels.forEach((lbl, i) => {
        const bx = x + gap + i * (bw + gap);
        const isBot = i === 2;
        ctx.fillStyle = isBot ? 'rgba(255,112,67,0.2)' : 'rgba(245,244,237,0.06)';
        ctx.strokeStyle = isBot ? '#ff7043' : 'rgba(245,244,237,0.28)';
        ctx.lineWidth = isBot ? 2.5 : 1.5;
        ctx.fillRect(bx, by, bw, bh);
        ctx.strokeRect(bx, by, bw, bh);
        ctx.fillStyle = isBot ? '#ff7043' : '#a8a79f';
        let fs = Math.max(9, Math.round(h * 0.08));
        ctx.font = `500 ${fs}px "DM Mono", monospace`;
        while (fs > 8 && ctx.measureText(lbl).width > bw - 12) {
          fs -= 1;
          ctx.font = `500 ${fs}px "DM Mono", monospace`;
        }
        const tw = ctx.measureText(lbl).width;
        ctx.fillText(lbl, bx + (bw - tw) / 2, by + bh / 2 + fs * 0.35);
        if (i < 3) {
          ctx.strokeStyle = 'rgba(215,255,63,0.7)';
          ctx.beginPath();
          ctx.moveTo(bx + bw + 3, by + bh / 2);
          ctx.lineTo(bx + bw + gap - 3, by + bh / 2);
          ctx.stroke();
        }
      });
    } else if (kind === 'waterfall') {
      const vals = [0.6, 0.22, 0.14, 0.08, 0.72, 0.25];
      const colors = ['#d7ff3f', '#d7ff3f', '#d7ff3f', '#d7ff3f', '#f5f4ed', '#ff7043'];
      const slot = (w - 40) / vals.length;
      const base = y + h - 24;
      const usable = h - 48;
      let acc = 0;
      vals.forEach((v, i) => {
        const bx = x + 20 + i * slot + slot * 0.14;
        const bw = slot * 0.72;
        const bh = Math.max(8, (i === 4 ? v : v * 0.7) * usable);
        const top = i === 4 ? base - bh : base - acc - bh;
        if (i < 4) acc += bh * 0.55;
        ctx.fillStyle = colors[i];
        ctx.fillRect(bx, top, bw, bh);
      });
      ctx.strokeStyle = 'rgba(245,244,237,0.55)';
      ctx.setLineDash([7, 6]);
      ctx.beginPath(); ctx.moveTo(x + 14, y + h * 0.34); ctx.lineTo(x + w - 14, y + h * 0.34); ctx.stroke();
      ctx.setLineDash([]);
    } else if (kind === 'network') {
      const pts = [[0.14, 0.5], [0.42, 0.24], [0.42, 0.76], [0.68, 0.45], [0.88, 0.25], [0.88, 0.75]].map(([px, py]) => [x + px * w, y + py * h]);
      const edges = [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4], [3, 5]];
      ctx.strokeStyle = 'rgba(245,244,237,0.32)'; ctx.lineWidth = 2;
      edges.forEach(([a, b]) => { ctx.beginPath(); ctx.moveTo(pts[a][0], pts[a][1]); ctx.lineTo(pts[b][0], pts[b][1]); ctx.stroke(); });
      pts.forEach(([px, py], i) => {
        ctx.beginPath(); ctx.arc(px, py, i === 3 ? 11 : 7, 0, Math.PI * 2);
        ctx.fillStyle = i === 3 ? '#d7ff3f' : (i === 0 ? '#ff7043' : '#f5f4ed'); ctx.fill();
      });
    } else if (kind === 'wave') {
      // Demand volatility curve + steady replenishment line
      ctx.strokeStyle = '#ff7043'; ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let i = 0; i <= 40; i++) {
        const px = x + 16 + (w - 32) * (i / 40);
        const py = y + h * 0.5 + Math.sin(i * 0.55) * h * 0.24 + Math.cos(i * 1.1) * h * 0.08;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.strokeStyle = '#d7ff3f'; ctx.lineWidth = 2.5; ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.moveTo(x + 16, y + h * 0.5); ctx.lineTo(x + w - 16, y + h * 0.5); ctx.stroke();
      ctx.setLineDash([]);
    } else {
      // Utilization / capacity queue threshold bars
      const bars = [0.42, 0.58, 0.69, 0.78, 0.87, 0.96, 0.91];
      const slot = (w - 40) / bars.length;
      bars.forEach((v, i) => {
        const bx = x + 20 + i * slot + slot * 0.16;
        const bw = slot * 0.68;
        const bh = v * (h - 42);
        ctx.fillStyle = v > 0.85 ? '#ff7043' : (v > 0.7 ? '#d7ff3f' : 'rgba(245,244,237,0.35)');
        ctx.fillRect(bx, y + h - 20 - bh, bw, bh);
      });
      ctx.strokeStyle = 'rgba(215,255,63,0.7)'; ctx.setLineDash([6, 5]);
      ctx.beginPath(); ctx.moveTo(x + 14, y + h - 20 - 0.85 * (h - 42)); ctx.lineTo(x + w - 14, y + h - 20 - 0.85 * (h - 42)); ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  async function renderCanvas(canvas, payload, format, bgImage) {
    if (document.fonts && document.fonts.ready) { try { await document.fonts.ready; } catch {} }
    const isPortrait = format === 'portrait';
    const W = isPortrait ? 1080 : 1200;
    const H = isPortrait ? 1350 : 627;
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');

    // Background ink base
    ctx.fillStyle = '#141414';
    ctx.fillRect(0, 0, W, H);

    // Optional uploaded industrial photograph blended dark duotone
    if (bgImage) {
      const scale = Math.max(W / bgImage.width, H / bgImage.height);
      const dw = bgImage.width * scale, dh = bgImage.height * scale;
      ctx.save();
      ctx.globalAlpha = 0.24;
      ctx.drawImage(bgImage, (W - dw) / 2, (H - dh) / 2, dw, dh);
      ctx.restore();
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, 'rgba(20,20,20,0.84)');
      grad.addColorStop(0.55, 'rgba(20,20,20,0.88)');
      grad.addColorStop(1, 'rgba(20,20,20,0.96)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
    }

    // Subtle editorial architectural grid dots
    ctx.fillStyle = 'rgba(245,244,237,0.06)';
    const step = isPortrait ? 44 : 36;
    for (let gx = step; gx < W; gx += step) {
      for (let gy = step; gy < H; gy += step) {
        ctx.fillRect(gx, gy, 2, 2);
      }
    }

    // Top lime hairline rule
    ctx.fillStyle = '#d7ff3f';
    ctx.fillRect(0, 0, W, isPortrait ? 8 : 6);

    const pad = isPortrait ? 72 : 56;
    const innerW = W - pad * 2;
    const srcLabel = payload.sourceType === 'real' ? 'REAL-WORLD CASE' : payload.sourceType === 'research' ? 'RESEARCH-ADAPTED' : 'ILLUSTRATIVE CASE';

    // Top header: UNFOLD Case Brief + Domain + Source label
    ctx.fillStyle = '#a8a79f';
    ctx.font = `500 ${isPortrait ? 20 : 14}px "DM Mono", monospace`;
    ctx.fillText(`UNFOLD CASE BRIEF  ·  ${String(payload.domain || 'OPERATIONS').toUpperCase()}`, pad, pad + (isPortrait ? 26 : 16));

    // Provenance pill right-aligned
    ctx.font = `500 ${isPortrait ? 17 : 13}px "DM Mono", monospace`;
    const pw = ctx.measureText(srcLabel).width + (isPortrait ? 30 : 22);
    const ph = isPortrait ? 36 : 28;
    const px = W - pad - pw, py = pad + (isPortrait ? 0 : -4);
    ctx.fillStyle = payload.sourceType === 'real' ? 'rgba(215,255,63,0.16)' : 'rgba(245,244,237,0.1)';
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = payload.sourceType === 'real' ? '#d7ff3f' : 'rgba(245,244,237,0.3)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(px, py, pw, ph);
    ctx.fillStyle = payload.sourceType === 'real' ? '#d7ff3f' : '#f5f4ed';
    ctx.fillText(srcLabel, px + (isPortrait ? 15 : 11), py + (isPortrait ? 24 : 18));

    if (isPortrait) {
      // Title
      ctx.fillStyle = '#f5f4ed';
      ctx.font = '600 66px "Instrument Sans", sans-serif';
      const titleLines = wrapText(ctx, payload.title, innerW, 3);
      let y = pad + 130;
      titleLines.forEach(line => { ctx.fillText(line, pad, y); y += 74; });

      // Central business question
      y += 22;
      ctx.fillStyle = '#d7ff3f';
      ctx.font = '500 34px "Instrument Sans", sans-serif';
      const qLines = wrapText(ctx, payload.question, innerW, 3);
      qLines.forEach(line => { ctx.fillText(line, pad, y); y += 44; });

      // Operational motif diagram
      const diagY = Math.max(y + 42, 600);
      const diagH = 260;
      drawMotif(ctx, domainMotif(payload.domain), pad, diagY, innerW, diagH);

      // Two striking headline numbers
      const mY = diagY + diagH + 74;
      const metrics = (payload.metrics || []).slice(0, 2);
      metrics.forEach((m, i) => {
        const mx = pad + i * (innerW / 2 + 12);
        ctx.fillStyle = i === 0 ? '#d7ff3f' : '#f5f4ed';
        ctx.font = '500 58px "DM Mono", monospace';
        ctx.fillText(String(m.value || ''), mx, mY);
        ctx.fillStyle = '#a8a79f';
        ctx.font = '400 22px "Instrument Sans", sans-serif';
        wrapText(ctx, m.label || '', innerW / 2 - 20, 2).forEach((l, li) => ctx.fillText(l, mx, mY + 34 + li * 26));
      });

      // Footer rule & brand mark
      ctx.strokeStyle = 'rgba(245,244,237,0.16)';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(pad, H - 118); ctx.lineTo(W - pad, H - 118); ctx.stroke();

      ctx.fillStyle = '#f5f4ed';
      ctx.font = '600 40px "Instrument Sans", sans-serif';
      ctx.fillText('unfold', pad, H - 62);
      const uw = ctx.measureText('unfold').width;
      ctx.fillStyle = '#d7ff3f';
      ctx.fillText('.', pad + uw, H - 62);

      ctx.fillStyle = '#a8a79f';
      ctx.font = '400 20px "DM Mono", monospace';
      const rightTxt = `Read & solve at UNFOLD  ·  ${cfg().author?.name || 'Levin K. Antony'}`;
      ctx.fillText(rightTxt, W - pad - ctx.measureText(rightTxt).width, H - 66);
    } else {
      // Landscape 1200×627 split editorial composition
      const leftW = innerW * 0.56;
      const rightX = pad + leftW + 38;
      const rightW = W - pad - rightX;

      ctx.fillStyle = '#f5f4ed';
      ctx.font = '600 46px "Instrument Sans", sans-serif';
      let y = pad + 88;
      wrapText(ctx, payload.title, leftW, 3).forEach(line => { ctx.fillText(line, pad, y); y += 52; });

      y += 14;
      ctx.fillStyle = '#d7ff3f';
      ctx.font = '500 24px "Instrument Sans", sans-serif';
      wrapText(ctx, payload.question, leftW, 3).forEach(line => { ctx.fillText(line, pad, y); y += 32; });

      // Right: operational diagram + 2 headline numbers
      drawMotif(ctx, domainMotif(payload.domain), rightX, pad + 62, rightW, 195);
      const metrics = (payload.metrics || []).slice(0, 2);
      metrics.forEach((m, i) => {
        const my = pad + 318 + i * 96;
        ctx.fillStyle = i === 0 ? '#d7ff3f' : '#f5f4ed';
        ctx.font = '500 40px "DM Mono", monospace';
        ctx.fillText(String(m.value || ''), rightX, my);
        ctx.fillStyle = '#a8a79f';
        ctx.font = '400 17px "Instrument Sans", sans-serif';
        ctx.fillText(String(m.label || '').slice(0, 40), rightX, my + 26);
      });

      // Footer
      ctx.strokeStyle = 'rgba(245,244,237,0.16)';
      ctx.beginPath(); ctx.moveTo(pad, H - 76); ctx.lineTo(W - pad, H - 76); ctx.stroke();
      ctx.fillStyle = '#f5f4ed'; ctx.font = '600 30px "Instrument Sans", sans-serif';
      ctx.fillText('unfold', pad, H - 36);
      ctx.fillStyle = '#d7ff3f';
      ctx.fillText('.', pad + ctx.measureText('unfold').width, H - 36);
      ctx.fillStyle = '#a8a79f'; ctx.font = '400 15px "DM Mono", monospace';
      const rightTxt = `Think beyond the obvious  ·  ${cfg().author?.name || 'Levin K. Antony'}`;
      ctx.fillText(rightTxt, W - pad - ctx.measureText(rightTxt).width, H - 38);
    }
  }

  function buildPayload(obj, mode) {
    const isPersp = mode === 'perspective';
    const baseUrl = cfg().siteUrl ? cfg().siteUrl.replace(/\/$/, '') + '/app.html' : location.href.split('#')[0];
    const hash = isPersp ? `#perspective/${encodeURIComponent(obj.slug)}` : `#case/${encodeURIComponent(obj.id)}`;
    const url = baseUrl + hash;
    const metrics = isPersp
      ? (obj.heroMetrics || []).slice(0, 2)
      : (obj.board || []).slice(0, 2).map(([value, label]) => ({ value, label }));
    const question = isPersp ? obj.question : (obj.hook || obj.title);
    const hook = `${question}`;
    const caption = [
      question,
      '',
      metrics.map(m => `→ ${m.value} — ${m.label}`).join('\n'),
      '',
      `I broke this ${obj.sourceType === 'real' ? 'real-world' : obj.sourceType === 'research' ? 'research-adapted' : 'illustrative'} ${String(obj.domain || 'operations').toLowerCase()} case down using the 6-stage UNFOLD method (Understand → Narrow → Find → Options → Lay Out → Debrief).`,
      '',
      `Try solving it yourself or read the full breakdown on UNFOLD: ${url}`,
      '#OperationsManagement #SupplyChain #FirstPrinciples #MBA'
    ].filter((l, i, arr) => !(l === '' && arr[i - 1] === '')).join('\n');
    return {
      title: obj.title,
      domain: obj.domain,
      sourceType: obj.sourceType || 'illustrative',
      question,
      metrics,
      url,
      hook,
      caption,
      slug: obj.slug || obj.id
    };
  }

  function open(obj, mode = 'perspective') {
    const payload = buildPayload(obj, mode);
    let format = 'portrait';
    let bgImage = null;

    let ov = document.getElementById('unfold-share-modal');
    if (ov) ov.remove();
    ov = document.createElement('div');
    ov.id = 'unfold-share-modal';
    ov.className = 'uf-modal-bg';
    ov.innerHTML = `<div class="uf-modal uf-modal-wide" role="dialog" aria-modal="true" aria-labelledby="share-h">
      <div class="uf-modal-head">
        <div><span class="eyebrow">LinkedIn editorial asset</span><h2 id="share-h" style="margin:2px 0 0">UNFOLD Case Brief</h2></div>
        <button type="button" class="btn small ghost" id="sh-close">Close</button>
      </div>
      <div class="share-grid">
        <div class="share-preview-col">
          <div class="chips" style="margin:0 0 12px">
            <button type="button" class="chip" data-fmt="portrait" aria-pressed="true">Portrait 1080×1350</button>
            <button type="button" class="chip" data-fmt="landscape" aria-pressed="false">Landscape 1200×627</button>
          </div>
          <div class="share-canvas-wrap"><canvas id="sh-canvas"></canvas></div>
          <div class="actions" style="margin-top:12px">
            <button type="button" class="btn small" id="sh-dl-p">Download Portrait PNG</button>
            <button type="button" class="btn small ghost" id="sh-dl-l">Download Landscape PNG</button>
          </div>
          <label class="field" style="margin-top:10px;font-size:13px">
            <span>Optional background photo <em style="color:var(--muted);font-weight:400">stays local in your browser</em></span>
            <input type="file" id="sh-bg" accept="image/*">
          </label>
        </div>
        <div class="share-copy-col">
          <label class="field"><span>Opening hook</span><input type="text" id="sh-hook" value="${esc(payload.hook)}"></label>
          <label class="field" style="margin-top:12px"><span>Suggested short LinkedIn caption</span><textarea id="sh-cap" rows="8">${esc(payload.caption)}</textarea></label>
          <label class="field" style="margin-top:12px"><span>Direct link</span><input type="text" id="sh-url" value="${esc(payload.url)}" readonly></label>
          <div class="actions">
            <button type="button" class="btn small" id="sh-copy-cap">Copy caption</button>
            <button type="button" class="btn small ghost" id="sh-copy-url">Copy link</button>
            <span class="copy-toast" id="sh-msg" role="status"></span>
          </div>
        </div>
      </div>
    </div>`;
    document.body.appendChild(ov);

    const canvas = ov.querySelector('#sh-canvas');
    const redraw = () => {
      payload.question = ov.querySelector('#sh-hook').value.trim() || payload.question;
      renderCanvas(canvas, payload, format, bgImage);
    };
    const close = () => ov.remove();
    ov.addEventListener('click', e => { if (e.target === ov) close(); });
    ov.querySelector('#sh-close').onclick = close;
    ov.querySelectorAll('[data-fmt]').forEach(b => b.onclick = () => {
      format = b.dataset.fmt;
      ov.querySelectorAll('[data-fmt]').forEach(x => x.setAttribute('aria-pressed', x === b));
      redraw();
    });
    ov.querySelector('#sh-hook').oninput = redraw;
    ov.querySelector('#sh-bg').onchange = e => {
      const f = e.target.files[0]; if (!f) return;
      const reader = new FileReader();
      reader.onload = ev => {
        const img = new Image();
        img.onload = () => { bgImage = img; redraw(); };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(f);
    };
    const downloadFmt = async fmt => {
      const tmp = document.createElement('canvas');
      payload.question = ov.querySelector('#sh-hook').value.trim() || payload.question;
      await renderCanvas(tmp, payload, fmt, bgImage);
      const a = document.createElement('a');
      a.download = `unfold-brief-${payload.slug}-${fmt}.png`;
      a.href = tmp.toDataURL('image/png');
      a.click();
    };
    ov.querySelector('#sh-dl-p').onclick = () => downloadFmt('portrait');
    ov.querySelector('#sh-dl-l').onclick = () => downloadFmt('landscape');
    const toast = t => { const el = ov.querySelector('#sh-msg'); el.textContent = t; setTimeout(() => { el.textContent = ''; }, 2400); };
    ov.querySelector('#sh-copy-cap').onclick = async () => {
      try { await navigator.clipboard.writeText(ov.querySelector('#sh-cap').value); toast('Caption copied'); } catch { toast('Copy blocked'); }
    };
    ov.querySelector('#sh-copy-url').onclick = async () => {
      try { await navigator.clipboard.writeText(ov.querySelector('#sh-url').value); toast('Link copied'); } catch { toast('Copy blocked'); }
    };
    redraw();
  }

  return { open, renderCanvas };
})();
