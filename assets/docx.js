/* UNFOLD. Word (.docx) and plain-text reader that turns a written case into the case structure.
   No libraries: a .docx is a zip file, read here with the browser's own DecompressionStream. */
const DOCX = (() => {
  const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';

  /* ---------- zip ---------- */
  async function unzip(buf, want) {
    const v = new DataView(buf), u8 = new Uint8Array(buf);
    let eocd = -1;
    for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65557); i--) if (v.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw Error('not-zip');
    const count = v.getUint16(eocd + 10, true);
    let p = v.getUint32(eocd + 16, true);
    const dec = new TextDecoder();
    for (let n = 0; n < count; n++) {
      if (v.getUint32(p, true) !== 0x02014b50) break;
      const method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true);
      const nameLen = v.getUint16(p + 28, true), extra = v.getUint16(p + 30, true), comment = v.getUint16(p + 32, true);
      const local = v.getUint32(p + 42, true);
      const name = dec.decode(u8.subarray(p + 46, p + 46 + nameLen));
      p += 46 + nameLen + extra + comment;
      if (name !== want) continue;
      const start = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
      const data = u8.subarray(start, start + size);
      if (method === 0) return dec.decode(data);
      if (method !== 8) throw Error('compression');
      const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      return new Response(stream).text();
    }
    throw Error('not-word');
  }

  /* ---------- Word XML to blocks ---------- */
  const kids = (el, name) => [...el.children].filter(c => c.namespaceURI === W && (!name || c.localName === name));
  const kid = (el, name) => kids(el, name)[0];
  const attr = (el, name) => el && (el.getAttributeNS(W, name) ?? el.getAttribute('w:' + name));

  function runText(r) {
    let t = '';
    for (const c of r.children) {
      if (c.localName === 't') t += c.textContent;
      else if (c.localName === 'tab') t += '\t';
      else if (c.localName === 'br' || c.localName === 'cr') t += '\n';
    }
    return t;
  }
  function isBold(r) {
    const rPr = kid(r, 'rPr'), b = rPr && kid(rPr, 'b');
    if (!b) return false;
    const val = attr(b, 'val');
    return !val || !/^(0|false|off)$/i.test(val);
  }
  function paraText(p, withBold) {
    const parts = [];
    const walk = el => {
      for (const c of el.children) {
        if (c.namespaceURI !== W) continue;
        if (c.localName === 'r') parts.push({ t: runText(c), b: withBold && isBold(c) });
        else if (['hyperlink', 'ins', 'smartTag', 'fldSimple', 'sdt', 'sdtContent'].includes(c.localName)) walk(c);
      }
    };
    walk(p);
    // merge neighbouring runs with the same weight, then mark bold
    const merged = [];
    parts.forEach(x => { const last = merged[merged.length - 1]; if (last && last.b === x.b) last.t += x.t; else merged.push({ ...x }); });
    return merged.map(x => x.b && x.t.trim() ? x.t.replace(/^(\s*)(.*?)(\s*)$/s, '$1**$2**$3') : x.t).join('');
  }
  function paragraph(p) {
    const pPr = kid(p, 'pPr');
    const style = attr(pPr && kid(pPr, 'pStyle'), 'val') || '';
    const heading = /^(heading|title|subtitle|berschrift|titre|titulo)/i.test(style) || /^heading/i.test(style);
    const list = !!(pPr && kid(pPr, 'numPr')) || /list/i.test(style);
    return { kind: 'p', text: paraText(p, !heading), plain: paraText(p, false), heading, list };
  }
  function table(tbl) {
    return {
      kind: 'table',
      rows: kids(tbl, 'tr').map(tr => kids(tr, 'tc').map(tc => kids(tc, 'p').map(p => paraText(p, false)).join(' ').replace(/\s+/g, ' ').trim()))
        .filter(r => r.some(Boolean))
    };
  }
  function blocksFromXml(xml) {
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    const body = doc.getElementsByTagNameNS(W, 'body')[0];
    if (!body) throw Error('not-word');
    const out = [];
    const walk = el => {
      for (const c of kids(el)) {
        if (c.localName === 'p') out.push(paragraph(c));
        else if (c.localName === 'tbl') out.push(table(c));
        else if (c.localName === 'sdt' || c.localName === 'sdtContent' || c.localName === 'customXml') walk(c);
      }
    };
    walk(body);
    return out;
  }
  function blocksFromText(text) {
    const out = [];
    let tbl = null;
    text.replace(/\r/g, '').split('\n').forEach(line => {
      // runs of "a | b | c" lines (or tab-separated lines) become a table
      if (/\t|\s\|\s|^\|/.test(line) && !/^\s*(-|•|\*)\s/.test(line)) {
        const cells = line.replace(/^\s*\||\|\s*$/g, '').split(/\t|\|/).map(s => s.trim());
        if (cells.every(c => /^:?-{2,}:?$/.test(c))) return; // markdown separator row
        if (!tbl) { tbl = { kind: 'table', rows: [], fromText: true }; out.push(tbl); }
        tbl.rows.push(cells); return;
      }
      tbl = null;
      const t = line.replace(/^#+\s*/, '');
      out.push({ kind: 'p', text: t, plain: t, heading: /^#/.test(line), list: false });
    });
    return out;
  }

  /* ---------- blocks to case ---------- */
  const LABELS = [
    ['title', '(case )?title|case name'],
    ['hook', 'hook|one[- ]?liner?|tagline|summary'],
    ['domain', 'domain|area|function|industry|category'],
    ['type', '(case )?type'],
    ['level', 'level|difficulty'],
    ['minutes', 'minutes|time( needed| limit| box)?|duration|target time'],
    ['board', 'key (numbers|figures|metrics|facts)|numbers|board|headline numbers'],
    ['brief', '(the )?(brief|background|situation|context|case brief|problem|scenario)'],
    ['exhibit', '(table|exhibit|data)( [0-9]+)?'],
    ['note', 'note|source'],
    ['questions', '(the )?questions'],
    ['hint', 'hint|clue|tip'],
    ['answer', '(model |suggested |sample )?(answer|solution)'],
    ['takeaways', '(key )?(takeaways?|lessons?( learned)?|learnings?)'],
    ['frameworks', 'frameworks?|tools? used|concepts?( used)?']
  ].map(([f, s]) => [f, new RegExp('^(?:' + s + ')$')]);
  const QUESTION = /^(?:question\s*\d*\s*[:.)\-–—]|question\s+\d+\b|q\s*\d+\s*[:.)\-–—])/i;
  const QSTRIP = /^\s*(?:\*\*)?\s*(?:question\s*\d*\s*[:.)\-–—]?|q\s*\d+\s*[:.)\-–—])\s*(?:\*\*)?\s*/i;

  // Returns [field, rest] when a paragraph starts with a label, else null.
  function labelOf(b) {
    const plain = b.plain.replace(/\*\*/g, '').trim();
    if (QUESTION.test(plain)) return ['question', b.text.replace(QSTRIP, '').trim()];
    const m = plain.match(/^([A-Za-z][A-Za-z0-9 '\-]{0,30}?)\s*[:：]\s*(.*)$/s);
    if (m) {
      const name = m[1].toLowerCase().replace(/\s+/g, ' ').trim();
      const hit = LABELS.find(([, re]) => re.test(name));
      if (hit) return [hit[0], b.text.slice(b.text.search(/[:：]/) + 1).replace(/^\s*\*\*\s*/, '').trim()];
    }
    const whole = plain.replace(/[:：.]\s*$/, '').toLowerCase().replace(/\s+/g, ' ');
    const words = whole.split(' ').length;
    if (b.heading || words <= 4) {
      const hit = LABELS.find(([, re]) => re.test(whole));
      if (hit) return [hit[0], ''];
    }
    if (b.heading || words <= 8) {
      const ex = plain.match(/^(?:table|exhibit)\s*\d*\s*[.\-–—]\s*(.+)$/i); // "Exhibit 1 – Canteen data"
      if (ex) return ['exhibit', ex[1].trim()];
    }
    return null;
  }

  const LEVEL_WORDS = [[1, /^1|foundation|easy|basic|beginner|junior/i], [2, /^2|intermediate|medium|moderate/i], [3, /^3|advanced|hard|expert|senior|difficult/i]];
  const TYPES = ['Diagnostic', 'Decision', 'Estimation', 'Open-ended'];
  const bullet = s => s.replace(/^\s*(?:[-•*–·▪●◦]|\d+[.)])\s+/, '');
  const isBulletText = s => /^\s*(?:[-•*–·▪●◦])\s+/.test(s);
  const splitPair = s => {
    const parts = s.split(/\t|\s*\|\s*|\s+[–—-]\s+/).map(x => x.trim()).filter(Boolean);
    if (parts.length >= 2) return [parts[0], parts.slice(1).join(' ')];
    const c = s.match(/^(.+?):\s*(.+)$/);
    return c ? [c[2].trim(), c[1].trim()] : null;
  };

  function toCase(blocks, frameworks) {
    const d = { title: '', hook: '', domain: '', type: '', level: '', minutes: '', board: [], brief: '', exhibits: [], questions: [], takeaways: [], frameworks: [] };
    const warn = [];
    let field = null, pendingTitle = null, lastList = {}, qList = false;
    const curQ = () => d.questions[d.questions.length - 1];
    const lastEx = () => d.exhibits[d.exhibits.length - 1];

    // Append a paragraph to a long-text field, keeping bullets on their own lines and blank lines between paragraphs.
    function addText(get, set, key, b) {
      const raw = b.text.trim(); if (!raw) return;
      const asBullet = b.list || isBulletText(raw);
      const line = asBullet ? '- ' + bullet(raw) : raw;
      const prev = get();
      set(prev ? prev + (asBullet && lastList[key] ? '\n' : '\n\n') + line : line);
      lastList[key] = asBullet;
    }
    const plainOf = b => b.plain.trim();

    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      if (b.kind === 'table') {
        const rows = b.rows;
        if (!rows.length) continue;
        if (field === 'board' || (!d.board.length && field !== 'exhibit' && rows.length <= 4 && rows.every(r => r.length === 2) && /board|key|number/i.test(pendingTitle || ''))) {
          rows.forEach(r => { if (r[0] && r[1] && !/^value$/i.test(r[0])) d.board.push([r[0], r[1]]); });
          continue;
        }
        if (field === 'answer' || field === 'hint' || field === 'question') {
          const q = curQ(); const txt = rows.map(r => r.join(' | ')).join('\n');
          if (q) q[field === 'question' ? 'q' : field] += (q[field === 'question' ? 'q' : field] ? '\n\n' : '') + txt;
          continue;
        }
        const width = Math.max(...rows.map(r => r.length));
        const norm = rows.map(r => r.concat(Array(width - r.length).fill('')));
        let ex = lastEx();
        if (!(field === 'exhibit' && ex && !ex.rows.length)) { ex = { title: pendingTitle || `Data ${d.exhibits.length + 1}`, columns: '', rows: [], note: '' }; d.exhibits.push(ex); }
        ex.columns = norm.length > 1 ? norm[0] : null;
        ex.rows = norm.length > 1 ? norm.slice(1) : norm;
        pendingTitle = null; field = 'exhibit';
        continue;
      }

      const text = b.text.trim();
      if (!text || /^\[[\s\S]*\]$/.test(b.plain.trim())) continue; // [instructions] are skipped
      const lab = labelOf(b);
      if (lab) {
        const [f, rest] = lab;
        lastList = {};
        switch (f) {
          case 'title': d.title = d.title || rest.replace(/\*\*/g, ''); field = rest ? null : 'title'; break;
          case 'hook': d.hook = rest.replace(/\*\*/g, ''); field = rest ? null : 'hook'; break;
          case 'domain': d.domain = rest.replace(/\*\*/g, ''); field = rest ? null : 'domain'; break;
          case 'type': d.type = rest.replace(/\*\*/g, ''); field = rest ? null : 'type'; break;
          case 'level': d.level = rest.replace(/\*\*/g, ''); field = rest ? null : 'level'; break;
          case 'minutes': d.minutes = rest.replace(/\*\*/g, ''); field = rest ? null : 'minutes'; break;
          case 'board': field = 'board'; pendingTitle = 'key numbers'; if (rest) { const p = splitPair(rest); if (p) d.board.push(p); } break;
          case 'brief': field = 'brief'; if (rest) addText(() => d.brief, v => d.brief = v, 'brief', { ...b, text: rest, list: false }); break;
          case 'exhibit': field = 'exhibit'; pendingTitle = rest.replace(/\*\*/g, '') || null; d.exhibits.push({ title: pendingTitle || `Data ${d.exhibits.length + 1}`, columns: '', rows: [], note: '' }); break;
          case 'note': { const ex = lastEx(); if (ex) ex.note = rest; field = 'note'; break; }
          case 'question': d.questions.push({ q: rest, hint: '', answer: '' }); field = 'question'; break;
          case 'questions': qList = true; field = 'questions'; break;
          case 'hint': if (!curQ()) d.questions.push({ q: '', hint: '', answer: '' }); curQ().hint = rest; field = 'hint'; break;
          case 'answer': if (!curQ()) d.questions.push({ q: '', hint: '', answer: '' }); curQ().answer = rest; field = 'answer'; break;
          case 'takeaways': field = 'takeaways'; if (rest) d.takeaways.push(bullet(rest)); break;
          case 'frameworks': field = 'frameworks'; if (rest) d.frameworks.push(...rest.split(/[,;\n]/)); break;
        }
        continue;
      }

      // Text without a label belongs to whatever came before it.
      switch (field) {
        case 'title': d.title = plainOf(b); field = null; break;
        case 'hook': case 'domain': case 'type': case 'level': case 'minutes': d[field] = plainOf(b); field = null; break;
        case 'board': { const p = splitPair(bullet(plainOf(b))); if (p) d.board.push(p); else { field = 'brief'; addText(() => d.brief, v => d.brief = v, 'brief', b); } break; }
        case 'exhibit': {
          const ex = lastEx();
          const cells = plainOf(b).split(/\t|\|/).map(s => s.trim()).filter(Boolean);
          if (ex && cells.length >= 2) { if (!ex.rows.length && ex.columns === '') ex.columns = cells; else ex.rows.push(cells); }
          else if (ex) ex.note = ex.note ? ex.note + ' ' + plainOf(b) : plainOf(b);
          break;
        }
        case 'note': { const ex = lastEx(); if (ex) ex.note += (ex.note ? ' ' : '') + plainOf(b); break; }
        case 'questions': d.questions.push({ q: bullet(b.text.trim()), hint: '', answer: '' }); field = 'question'; break;
        case 'question': addText(() => curQ().q, v => curQ().q = v, 'q', b); break;
        case 'hint': addText(() => curQ().hint, v => curQ().hint = v, 'hint', b); break;
        case 'answer':
          if (qList && /^\d+[.)]\s/.test(plainOf(b))) { d.questions.push({ q: bullet(b.text.trim()), hint: '', answer: '' }); field = 'question'; break; }
          addText(() => curQ().answer, v => curQ().answer = v, 'answer' + d.questions.length, b); break;
        case 'takeaways': d.takeaways.push(bullet(plainOf(b))); break;
        case 'frameworks': d.frameworks.push(...plainOf(b).split(/[,;]/)); break;
        default:
          if (!d.title) d.title = plainOf(b).replace(/\*\*/g, '');
          else { field = 'brief'; addText(() => d.brief, v => d.brief = v, 'brief', b); }
      }
    }

    // tidy up
    d.exhibits = d.exhibits.filter(e => e.rows.length).map(e => {
      if (e.columns === '') e.columns = null;
      return e;
    });
    d.questions = d.questions.filter(q => q.q.trim() || q.answer.trim());
    const lv = LEVEL_WORDS.find(([, re]) => re.test(String(d.level).trim()));
    if (d.level && !lv) warn.push(`Level "${d.level}" wasn't recognised, so it was set to Intermediate.`);
    d.level = lv ? lv[0] : 2;
    const mins = parseInt(String(d.minutes).replace(/[^\d]/g, ''), 10);
    d.minutes = mins > 0 ? mins : 20;
    const ty = TYPES.find(t => t.toLowerCase().startsWith(String(d.type).trim().toLowerCase().slice(0, 4)) && d.type);
    if (d.type && !ty) warn.push(`Type "${d.type}" isn't one of ${TYPES.join(', ')}, so it was set to Diagnostic.`);
    d.type = ty || 'Diagnostic';
    const unknown = [];
    d.frameworks = [...new Set(d.frameworks.map(s => s.replace(/\*\*/g, '').trim()).filter(Boolean).map(s => {
      const k = s.toLowerCase();
      const f = frameworks.find(f => f.id === k || f.name.toLowerCase() === k || f.name.toLowerCase().includes(k) || k.includes(f.name.toLowerCase()));
      if (!f) unknown.push(s);
      return f ? f.id : null;
    }).filter(Boolean))];
    if (unknown.length) warn.push(`These frameworks aren't in the toolkit and were left out: ${unknown.join(', ')}.`);
    d.board = d.board.slice(0, 3);
    if (!d.title) warn.push('No title was found. Add one before saving.');
    if (!d.brief) warn.push('No brief was found. Put the situation under a "Brief" heading.');
    if (!d.questions.length) warn.push('No questions were found. Start each one with "Question 1:", "Question 2:" and so on.');
    d.questions.forEach((q, i) => { if (!q.answer.trim()) warn.push(`Question ${i + 1} has no model answer. Put it after "Answer:".`); });
    return { draft: d, warn };
  }

  async function read(file) {
    const name = file.name.toLowerCase();
    if (name.endsWith('.doc')) throw Error('old-doc');
    if (name.endsWith('.txt') || name.endsWith('.md') || file.type.startsWith('text/')) return blocksFromText(await file.text());
    const xml = await unzip(await file.arrayBuffer(), 'word/document.xml');
    return blocksFromXml(xml);
  }

  return { read, toCase, blocksFromText };
})();
