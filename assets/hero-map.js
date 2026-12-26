/* UNFOLD first screen: a folded paper map opens, the number standing on it (₹240) comes apart into crates,
   and the crates go to work in the plant behind that number. WebGL2, no library.
   The paper is a Miura fold: 14 by 9 panels whose angles are worked out every frame. */
(() => {
  const host = document.getElementById('map'); if (!host) return;
  const cv = host.querySelector('canvas'), pins = [...host.querySelectorAll('[data-pin]')];
  const btnAgain = document.getElementById('map-again');
  const gl = cv.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true });
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const WIDE = '(min-width: 700px)';   // the map as a stage under the headline; below that it stands in the page
  const W = 14, D = 9, INK = [.08, .08, .08], PAPER = [.96, .957, .93], LIME = [.80, .98, .16], ORANGE = [1, .40, .20], SAGE = [.66, .73, .61], WHITE = [1, .995, .97];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k;
  const ease = k => 1 - (1 - clamp(k)) ** 3, soft = k => { k = clamp(k); return k * k * (3 - 2 * k); };
  const pop = k => { k = clamp(k); return k === 0 ? 0 : 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2; };

  /* ---------- the plan: roads the crates follow, in sheet units (x across, y away from the reader) ---------- */
  const ROADS = [
    { p: [[.9, 7.6], [2.6, 7.6], [2.6, 5.1], [3.4, 5.1]], n: 9 }, { p: [[.9, 4.5], [3.4, 4.5]], n: 7 }, { p: [[.9, 1.5], [2.6, 1.5], [2.6, 3.9], [3.4, 3.9]], n: 9 },
    { p: [[4.8, 5], [5.3, 5], [5.3, 6.9], [6, 6.9]], n: 9 }, { p: [[4.8, 4], [5.3, 4], [5.3, 2.1], [6, 2.1]], n: 9 },
    { p: [[7.7, 6.9], [8.5, 6.9], [8.5, 5.4]], n: 8 }, { p: [[7.7, 2.1], [8.5, 2.1], [8.5, 3.6]], n: 8 },
    { p: [[9.2, 4.5], [10.2, 4.5]], n: 3 }, { p: [[11.3, 4.5], [12, 4.5]], n: 2 }
  ];
  const LORRY = [{ p: [[12.9, 6.1], [12.9, 8.9]], n: 1 }, { p: [[12.9, 2.9], [12.9, .1]], n: 1 }];
  const measure = r => { r.len = 0; r.seg = r.p.slice(1).map((b, i) => { const a = r.p[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), s = { a, b, l, at: r.len }; r.len += l; return s; }); };
  [...ROADS, ...LORRY].forEach(measure);
  const along = (r, s) => { const g = r.seg.find(x => s <= x.at + x.l) || r.seg[r.seg.length - 1], k = (s - g.at) / g.l; return [mix(g.a[0], g.b[0], k), mix(g.a[1], g.b[1], k), Math.abs(g.b[0] - g.a[0]) > .01]; };

  /* x, y, width, depth, height, colour, base height, turn-on order */
  const BLOCKS = [];
  const box = (x, y, w, d, h, c, z = 0, o = 0) => BLOCKS.push({ x, y, w, d, h, c, z, o });
  [[.7, 7.6], [.7, 4.5], [.7, 1.5]].forEach(([x, y], i) => { box(x, y, .8, .8, .5, i === 1 ? SAGE : WHITE, 0, .1 * i); box(x, y, .5, .5, .22, INK, .5, .1 * i); });
  for (let i = 0; i < 3; i++) box(4.1, 3.7 + i * .8, 1.25, .2, .75, SAGE, 0, .25);
  box(6.85, 6.9, 1.6, 1.7, .8, WHITE, 0, .4); for (let i = 0; i < 4; i++) BLOCKS.push({ x: 6.25 + i * .4, y: 6.9, w: .4, d: 1.7, h: .36, c: INK, z: .8, o: .45, saw: 1 });
  box(7.3, 8.1, .24, .24, 1.9, INK, 0, .5); box(6.8, 8.1, .24, .24, 1.55, INK, 0, .55); box(7.3, 8.1, .27, .27, .14, ORANGE, 1.6, .5);
  box(6.85, 2.1, 1.6, 1.7, .62, WHITE, 0, .45); box(6.5, 2.4, .42, .42, .24, SAGE, .62, .5); box(7.15, 2.4, .42, .42, .24, SAGE, .62, .52); box(6.85, 1.7, 1.1, .3, .16, INK, .62, .55);
  box(8.85, 3.95, .34, .34, 1.7, INK, 0, .6); box(8.85, 5.05, .34, .34, 1.7, INK, 0, .6); box(8.85, 4.5, .4, 1.44, .34, ORANGE, 1.7, .7);
  box(10.75, 4.5, 1, 1.5, .7, WHITE, 0, .75); box(10.75, 4.5, .7, 1.1, .12, INK, .7, .8);
  box(12.5, 4.5, .9, 2.5, .95, SAGE, 0, .85); box(12.5, 4.5, 1.02, 2.62, .1, INK, .95, .9);
  [[3.3, 7.9], [3.8, 8.2], [9.9, 7.6], [10.5, 8], [11.1, 7.5], [9.8, 1.2], [10.5, .9], [11.2, 1.4], [4, .9], [3.5, 1.3], [1.9, 6.1], [1.8, 2.9]].forEach(([x, y], i) => { box(x, y, .07, .07, .22, INK, 0, .3 + i * .04); box(x, y, .36, .36, .42, i % 3 ? SAGE : [.44, .55, .40], .2, .3 + i * .04); });

  /* where crates that are not travelling end up: racks, the pile before the test rig, the dispatch yard */
  const SLOTS = [];
  for (let i = 0; i < 3; i++) for (let l = 0; l < 2; l++) for (let k = 0; k < 6; k++) SLOTS.push([3.6 + k * .2, 3.86 + i * .8, l * .2, LIME]);
  for (let l = 0; l < 4; l++) for (let a = 0; a < 5; a++) for (let b = 0; b < 7 - l; b++) SLOTS.push([7.35 + a * .22, 3.75 + (b + l / 2) * .22, l * .2, ORANGE]);
  for (let l = 0; l < 3; l++) for (let a = 0; a < 3; a++) for (let b = 0; b < 6; b++) SLOTS.push([10.4 + a * .21, 5.75 + b * .21, l * .2, LIME]);
  for (let l = 0; l < 3; l++) for (let a = 0; a < 3; a++) for (let b = 0; b < 6; b++) SLOTS.push([10.4 + a * .21, 2.2 + b * .21, l * .2, LIME]);

  /* ---------- the number, in crates ---------- */
  function numberSpots() {
    const c = document.createElement('canvas'), n = 21, k = 8; c.width = 62 * k; c.height = n * k;
    const g = c.getContext('2d', { willReadFrequently: true }); g.font = `600 ${n * k * 1.28}px "Instrument Sans", system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.fillText('₹240', c.width / 2, n * k * .97);
    const d = g.getImageData(0, 0, c.width, c.height).data, out = [], step = .225;
    for (let y = 0; y < n; y++) for (let x = 0; x < 62; x++) if (d[((y * k + k / 2) * c.width + x * k + k / 2) * 4 + 3] > 120) out.push([W / 2 + (x - 30.5) * step, D / 2 - (y - (n - 1) / 2) * step]);
    return out;
  }
  let crates = [];
  function makeCrates() {
    const flow = []; ROADS.forEach(r => { for (let i = 0; i < r.n; i++) flow.push({ r, off: i / r.n * r.len }); });
    const spots = numberSpots().sort((a, b) => a[0] - b[0]);
    const goals = [...flow.map(f => ({ ...f, key: f.r.p[0][0] })), ...SLOTS.map(s => ({ s, key: s[0] }))].slice(0, Math.max(spots.length, flow.length)).sort((a, b) => a.key - b.key);
    crates = spots.map((p, i) => ({ p, g: goals[Math.floor(i * goals.length / spots.length)], first: true, d: (p[0] / W) * .9 + ((i * 37) % 17) / 17 * .5, i }));
    const seen = new Set(); crates.forEach(c => { if (seen.has(c.g)) c.first = false; seen.add(c.g); });
  }

  /* ---------- the print on the paper ---------- */
  function print(w) {
    const c = document.createElement('canvas'); c.width = w; c.height = Math.round(w * D / W);
    const g = c.getContext('2d'), u = w / W, X = x => x * u, Y = y => c.height - y * u;
    g.fillStyle = '#f5f4ed'; g.fillRect(0, 0, c.width, c.height);
    g.lineWidth = u * .008; g.strokeStyle = 'rgba(20,20,20,.13)';
    for (let i = 0; i <= W * 4; i++) { g.beginPath(); g.moveTo(X(i / 4), 0); g.lineTo(X(i / 4), c.height); g.stroke(); }
    for (let i = 0; i <= D * 4; i++) { g.beginPath(); g.moveTo(0, Y(i / 4)); g.lineTo(c.width, Y(i / 4)); g.stroke(); }
    const zone = (x, y, a, b, f) => { g.fillStyle = f; g.beginPath(); g.roundRect(X(x), Y(y + b), a * u, b * u, u * .16); g.fill(); g.lineWidth = u * .022; g.strokeStyle = '#141414'; g.stroke(); };
    const path = r => { g.beginPath(); r.p.forEach(([x, y], i) => i ? g.lineTo(X(x), Y(y)) : g.moveTo(X(x), Y(y))); };
    g.lineJoin = 'round'; g.lineCap = 'butt';
    [...ROADS, ...LORRY].forEach(r => { path(r); g.lineWidth = u * .46; g.strokeStyle = '#141414'; g.stroke(); });
    [...ROADS, ...LORRY].forEach(r => { path(r); g.lineWidth = u * .41; g.strokeStyle = '#34352f'; g.stroke(); });
    g.setLineDash([u * .12, u * .1]); [...ROADS, ...LORRY].forEach(r => { path(r); g.lineWidth = u * .025; g.strokeStyle = '#d7ff3f'; g.stroke(); }); g.setLineDash([]);
    zone(3.35, 3.1, 1.5, 2.8, '#e4e8d8'); zone(5.9, 5.85, 1.9, 2.6, '#ebe9dd'); zone(5.9, 1.05, 1.9, 2.1, '#ebe9dd'); zone(7.15, 3.55, 1.25, 1.9, '#ffd9c8'); zone(10.2, 2, 1.1, 5.2, '#e9f3bd'); zone(11.95, 2.95, 1.15, 3.1, '#e4e8d8');
    g.fillStyle = '#141414'; g.font = `600 ${u * .25}px "Instrument Sans", sans-serif`; g.textBaseline = 'alphabetic';
    [['Stores', 3.42, 2.78], ['Casting', 5.95, 5.55], ['Machining', 5.95, .72], ['Test', 7.2, 3.22], ['Packing', 10.2, 1.7], ['Dispatch', 11.2, 6.2], ['Suppliers', .3, 5.35]].forEach(([t, x, y]) => g.fillText(t, X(x), Y(y)));
    g.lineWidth = u * .05; g.strokeStyle = '#141414'; g.strokeRect(u * .14, u * .14, c.width - u * .28, c.height - u * .28);
    return c;
  }

  /* ---------- the fold ---------- */
  const TAN = 1 / .18, SING = Math.sin(Math.atan(TAN)), B = 1 / SING, X = new Float32Array(W + 1), L = new Float32Array(W + 1), H = new Float32Array(W + 1), V = new Float32Array(W + 1);
  function fold(theta) {
    let x = 0, was = 0; const S = [];
    for (let i = 0; i <= W; i++) { const th = theta(i), c = Math.cos(th), q = Math.sqrt(1 + c * c * TAN * TAN), s = B * c * TAN / q; S.push(s); if (i) x += (was + s) / 2; was = s; X[i] = x; L[i] = Math.sqrt(1 - (Math.sin(th) * SING) ** 2); H[i] = Math.sin(th) * SING; V[i] = B / q; }
    const mid = x / 2; for (let i = 0; i <= W; i++) X[i] -= mid;
  }
  const vert = (i, j) => [X[i], L[i] * (j - D / 2) + (i & 1 ? V[i] : 0) - .09, j & 1 ? H[i] : 0];
  function surf(x, y) {   // a point on the flat print, wherever the fold has taken it
    const i = clamp(Math.floor(x), 0, W - 1), a = x - i, zig = .18 * (i & 1 ? 1 - a : a), yy = y - zig, j = clamp(Math.floor(yy), 0, D - 1), b = yy - j;
    const p = vert(i, j), q = vert(i + 1, j), r = vert(i, j + 1), s = vert(i + 1, j + 1);
    return [0, 1, 2].map(k => mix(mix(p[k], q[k], a), mix(r[k], s[k], a), b));
  }

  /* ---------- geometry, rebuilt each frame ---------- */
  const N = 11, buf = new Float32Array(30000 * N); let n = 0;
  const put = (p, nn, c, u = -1, v = -1) => { const o = n++ * N; buf[o] = p[0]; buf[o + 1] = p[1]; buf[o + 2] = p[2]; buf[o + 3] = nn[0]; buf[o + 4] = nn[1]; buf[o + 5] = nn[2]; buf[o + 6] = c[0]; buf[o + 7] = c[1]; buf[o + 8] = c[2]; buf[o + 9] = u; buf[o + 10] = v; };
  const UP = [0, 0, 1], quad = (a, b, c, d, nn, col) => { put(a, nn, col); put(b, nn, col); put(c, nn, col); put(a, nn, col); put(c, nn, col); put(d, nn, col); };
  function cube(x, y, z, w, d, h, c) {
    if (n > 29960 || w < .004) return; const x0 = x - w / 2, x1 = x + w / 2, y0 = y - d / 2, y1 = y + d / 2, t = z + h;
    quad([x0, y0, t], [x1, y0, t], [x1, y1, t], [x0, y1, t], UP, c); quad([x0, y0, z], [x1, y0, z], [x1, y0, t], [x0, y0, t], [0, -1, 0], c); quad([x1, y1, z], [x0, y1, z], [x0, y1, t], [x1, y1, t], [0, 1, 0], c);
    quad([x0, y1, z], [x0, y0, z], [x0, y0, t], [x0, y1, t], [-1, 0, 0], c); quad([x1, y0, z], [x1, y1, z], [x1, y1, t], [x1, y0, t], [1, 0, 0], c);
  }
  function saw(x, y, z, w, d, h, c) {   // one tooth of a factory roof
    const x0 = x - w / 2, x1 = x + w / 2, y0 = y - d / 2, y1 = y + d / 2, l = Math.hypot(w, h);
    quad([x0, y0, z], [x1, y0, z + h], [x1, y1, z + h], [x0, y1, z], [-h / l, 0, w / l], c); quad([x1, y0, z], [x1, y1, z], [x1, y1, z + h], [x1, y0, z + h], [1, 0, 0], LIME);
    put([x0, y0, z], [0, -1, 0], c); put([x1, y0, z], [0, -1, 0], c); put([x1, y0, z + h], [0, -1, 0], c);
  }
  const lerp3 = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];

  const T = { open: .25, stand: 1.0, go: 3.3, end: 6.2 };
  function build(t, scroll, px, py, live) {
    n = 0;
    const rest = i => .17 + .02 * Math.sin(t * .8 + i * .55) * live, near = i => px === null ? 0 : .2 * Math.exp(-((i - px) ** 2) / 2.2);
    fold(i => { const k = soft((t - T.open - Math.abs(i - W / 2) * .11) / 1.5); return clamp(mix(1.5, rest(i) + near(i), k) + scroll * .95 * (.6 + .4 * Math.cos(i)), 0, 1.5); });
    for (let i = 0; i < W; i++) for (let j = 0; j < D; j++) {
      const a = vert(i, j), b = vert(i + 1, j), c = vert(i + 1, j + 1), d = vert(i, j + 1), z = i & 1 ? .18 : 0, z2 = .18 - z;
      const face = (p, q, r, up, uq, ur) => { const e = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], f = [r[0] - p[0], r[1] - p[1], r[2] - p[2]], m = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...m) || 1; m[0] /= l; m[1] /= l; m[2] /= l; put(p, m, PAPER, ...up); put(q, m, PAPER, ...uq); put(r, m, PAPER, ...ur); };
      const ua = [i / W, (j + z) / D], ub = [(i + 1) / W, (j + z2) / D], uc = [(i + 1) / W, (j + 1 + z2) / D], ud = [i / W, (j + 1 + z) / D];
      face(a, b, c, ua, ub, uc); face(a, c, d, ua, uc, ud);
    }
    const flat = 1 - clamp(scroll * 1.3);
    BLOCKS.forEach(b => {
      const k = pop((t - T.go - .1 - b.o * 1.3) / .8) * flat; if (k <= .01) return; const [x, y, z] = surf(b.x, b.y);
      if (b.saw) saw(x, y, z + b.z * k, b.w * Math.min(1, k), b.d * Math.min(1, k), b.h * k, b.c);
      else cube(x, y, z + (b.z ? b.z * k : -.16), b.w * Math.min(1, k), b.d * Math.min(1, k), b.h * k + (b.z ? 0 : .16), b.c);
    });
    const S = .19;
    crates.forEach(c => {
      const up = pop((t - T.stand - c.p[0] / W * .55 - (c.i % 7) * .03) / .6); if (up <= 0) return;
      const k = soft((t - T.go - c.d) / 1.15), from = surf(c.p[0], c.p[1]); let to, col = LIME, size = 1;
      if (c.g.r) { const r = c.g.r, s = (c.g.off + t * .55) % r.len, q = along(r, s); to = surf(q[0], q[1]); size = clamp(Math.min(s, r.len - s) / .22); }
      else { to = surf(c.g.s[0], c.g.s[1]); to[2] += c.g.s[2]; col = c.g.s[3]; }
      const s = S * mix(up, c.first ? size : 0, k) * flat, p = lerp3(from, to, k); p[2] += Math.sin(k * Math.PI) * (1.1 + (c.i % 5) * .22);
      cube(p[0], p[1], p[2] - .02, s, s, s * mix(1.9, 1, k), lerp3(INK, col, clamp(k * 2.4)));
    });
    const lk = clamp((t - T.go - 1.8) / .6) * flat;
    if (lk) LORRY.forEach((r, i) => { const s = (t * .7 + i * 1.3) % r.len, q = along(r, s), p = surf(q[0], q[1]), k = lk * clamp(Math.min(s, r.len - s) / .3), dir = i ? -1 : 1; cube(p[0], p[1] - dir * .1, p[2] + .06, .34 * k, .62 * k, .4 * k, LIME); cube(p[0], p[1] + dir * .33, p[2] + .06, .32 * k, .2 * k, .28 * k, INK); });
  }

  /* ---------- matrices ---------- */
  const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
  const norm = v => { const l = Math.hypot(...v); return v.map(x => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const look = (e, c, up) => { const z = norm(e.map((v, i) => v - c[i])), x = norm(cross(up, z)), y = cross(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]); };
  const LIGHT = norm([-.62, .42, .82]);
  const lightM = mul(new Float32Array([1 / 9.5, 0, 0, 0, 0, 1 / 9.5, 0, 0, 0, 0, -1 / 14, 0, 0, 0, -1, 1]), look(LIGHT.map(v => v * 14), [0, 0, 0], [0, 0, 1]));
  let cam, eyeRef, rayInv, room = [0, 1, 0, 1];
  /* the sheet is fitted between the words and the right edge of the screen (room, as shares of the width) */
  function camera(aspect, wide, sway, t) {
    const free = aspect / (room[3] - room[2]), Y = -.36, T0 = wide ? clamp(1.1 + (1.6 - free) * .5, .84, 1.24) : .95, f = 1 / Math.tan(.27), at = [0, 0, .2];
    const view = (yaw, pitch, d) => { const e = [Math.sin(yaw) * Math.cos(pitch) * d, -Math.cos(yaw) * Math.cos(pitch) * d, Math.sin(pitch) * d]; return [e, look(e, at, [0, 0, 1])]; };
    const span = d => { const m = view(Y, T0, d)[1], xs = [], ys = []; [[-7, -4.6, 0], [7, -4.6, 0], [-7, 4.6, 0], [7, 4.6, 0], [0, 4.6, 1.5]].forEach(p => { const v = k => m[k] * p[0] + m[4 + k] * p[1] + m[8 + k] * p[2] + m[12 + k], z = -v(2); xs.push(f / aspect * v(0) / z); ys.push(f * v(1) / z); }); return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]; };
    const l = room[0] * 2 - 1, r = room[1] * 2 - 1, top = 1 - 2 * room[2], low = 1 - 2 * room[3], tall = top - low; let d = 22, s = span(d);
    for (let i = 0; i < 4; i++) { d *= Math.max((s[1] - s[0]) / (r - l), (s[3] - s[2]) / tall); s = span(d); }
    const sx = (s[0] + s[1]) / 2 - (l + r) / 2, sy = (s[2] + s[3]) / 2 - (top + low) / 2;
    const [eye, m] = view(Y + sway[0] * .05, T0 + sway[1] * .04, d * mix(.86, 1, ease(t / 2.2)));
    const near = Math.max(1, d - 16), far = d + 24;   // the depth range follows the camera, so no part of the sheet is ever cut off
    const P = new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, sx, sy, -(far + near) / (far - near), -1, 0, 0, -2 * far * near / (far - near), 0]);   // the third column shifts the lens
    cam = mul(P, m); eyeRef = eye; rayInv = { m, f, aspect, sx, sy };
  }
  const project = p => { const w = cam[3] * p[0] + cam[7] * p[1] + cam[11] * p[2] + cam[15]; return [(cam[0] * p[0] + cam[4] * p[1] + cam[8] * p[2] + cam[12]) / w, (cam[1] * p[0] + cam[5] * p[1] + cam[9] * p[2] + cam[13]) / w]; };
  function touchAt(nx, ny) {   // where the pointer meets the sheet, in columns
    const { m, f, aspect, sx, sy } = rayInv, d = [(nx + sx) * aspect / f, (ny + sy) / f, -1], w = [0, 1, 2].map(k => m[k * 4] * d[0] + m[k * 4 + 1] * d[1] + m[k * 4 + 2] * d[2]), k = -eyeRef[2] / w[2];
    const x = eyeRef[0] + w[0] * k, y = eyeRef[1] + w[1] * k; return k > 0 && Math.abs(x) < W / 2 + 1 && Math.abs(y) < D / 2 + 1 ? x + W / 2 : null;
  }

  /* ---------- GL ---------- */
  let prog, shade, vao, vbo, depthFbo, U = {}, SM = 2048;
  function setup() {
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, '#version 300 es\nprecision highp float;\n' + src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); return s; };
    const link = (v, f) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, v)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); return p; };
    prog = link(`layout(location=0) in vec3 p;layout(location=1) in vec3 n;layout(location=2) in vec3 c;layout(location=3) in vec2 uv;uniform mat4 cam,sun;out vec3 vn,vc;out vec2 vu;out vec4 vs;void main(){vn=n;vc=c;vu=uv;vs=sun*vec4(p+n*.035,1.);gl_Position=cam*vec4(p,1.);}`,
      `precision highp sampler2DShadow;in vec3 vn,vc;in vec2 vu;in vec4 vs;uniform sampler2D art;uniform sampler2DShadow dep;uniform vec3 light;out vec4 o;void main(){vec3 n=normalize(vn);bool pap=vu.x>=0.;vec3 a=pap?texture(art,vu).rgb:vc;if(pap&&!gl_FrontFacing)a=vec3(.80,.79,.74);float d=pap?abs(dot(n,light)):max(dot(n,light),0.);vec3 q=vs.xyz*.5+.5;float s=0.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)s+=texture(dep,vec3(q.xy+vec2(x,y)*.0007,q.z-.0025));s/=9.;
      float l=pap?.42+pow(d,2.)*.98*mix(.36,1.,s):.42+d*.72*mix(.3,1.,s)+.12*n.z;o=vec4(min(a*l,1.),1.);}`);
    shade = link(`layout(location=0) in vec3 p;uniform mat4 sun;void main(){gl_Position=sun*vec4(p,1.);}`, `void main(){}`);
    ['cam', 'sun', 'art', 'dep', 'light'].forEach(k => U[k] = gl.getUniformLocation(prog, k)); U.sun2 = gl.getUniformLocation(shade, 'sun');
    vao = gl.createVertexArray(); gl.bindVertexArray(vao); vbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, buf.byteLength, gl.DYNAMIC_DRAW);
    [[3, 0], [3, 3], [3, 6], [2, 9]].forEach(([s, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, s, gl.FLOAT, false, N * 4, o * 4); });
    const art = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, art); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, print(innerWidth < 800 ? 2048 : 3072)); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    const dep = gl.createTexture(); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, dep); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SM, SM); [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([a, b]) => gl.texParameteri(gl.TEXTURE_2D, a, b));
    depthFbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, depthFbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, dep, 0); gl.drawBuffers([gl.NONE]);
    gl.enable(gl.DEPTH_TEST);
  }

  /* ---------- running ---------- */
  let clock = 0, last = 0, raf = 0, seen = true, mouse = null, sway = [0, 0], col = null, lift = true, w = 0, h = 0;
  const PIN = { costs: [6.85, 6.9, 1.3], line: [8.85, 4.5, 2.1], today: [12.5, 4.5, 1.1], drill: [4.1, 4.5, .85] };
  function size() { lift = true; const d = Math.min(devicePixelRatio || 1, 1.5); w = cv.clientWidth; h = cv.clientHeight; cv.width = Math.round(w * d); cv.height = Math.round(h * d);
    if (!matchMedia(WIDE).matches) { room = [.015, .985, .04, .96]; return; }
    const a = cv.getBoundingClientRect(), b = document.getElementById('hero-h').getBoundingClientRect(); room = [.02, .98, (b.bottom - a.top + 10) / h, .985]; }
  function frame() {
    const wide = matchMedia(WIDE).matches, phone = matchMedia('(max-width: 699px)').matches, box = host.getBoundingClientRect(), scroll = calm.matches ? 0 : clamp((-box.top - 40) / (h * .95));
    const aim = mouse ? [clamp((mouse[0] - box.left) / w * 2 - 1, -1, 1), clamp(1 - (mouse[1] - box.top) / h * 2, -1, 1)] : [0, 0];
    sway = sway.map((v, i) => mix(v, aim[i], .06)); camera(w / h, wide, sway, clock);
    const hit = mouse && clock > T.go + 1 ? touchAt(...aim) : null; col = hit === null ? null : col === null ? hit : mix(col, hit, .12);
    build(clock, scroll, col, 0, 1);
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf.subarray(0, n * N));
    gl.bindFramebuffer(gl.FRAMEBUFFER, depthFbo); gl.viewport(0, 0, SM, SM); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(shade); gl.uniformMatrix4fv(U.sun2, false, lightM); gl.drawArrays(gl.TRIANGLES, 0, n);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.useProgram(prog);
    gl.uniformMatrix4fv(U.cam, false, cam); gl.uniformMatrix4fv(U.sun, false, lightM); gl.uniform1i(U.art, 0); gl.uniform1i(U.dep, 1); gl.uniform3fv(U.light, LIGHT); gl.drawArrays(gl.TRIANGLES, 0, n);
    const show = clock > T.end - .9 && scroll < .12; host.classList.toggle('is-open', show);
    const boxes = [], fit = lift && show;
    pins.forEach(a => { const q = PIN[a.dataset.pin], p = surf(q[0], q[1]); p[2] += q[2]; if (phone) { a.style.transform = ''; return; } const s = project(p), half = a.offsetWidth / 2 + 8; a.style.transform = `translate(${clamp((s[0] + 1) / 2 * w, half, w - half).toFixed(1)}px, ${((1 - s[1]) / 2 * h).toFixed(1)}px) translate(-50%, -100%)`;
      if (!fit) return;   // labels that would touch stand on longer poles; worked out once per size
      const bx = clamp((s[0] + 1) / 2 * w, half, w - half); const by = (1 - s[1]) / 2 * h, top = wide ? room[2] * h + 26 + a.offsetHeight : 0, free = (u, gap) => by - u >= top && !boxes.some(b => Math.abs(b[0] - bx) < b[2] + half - gap && Math.abs(b[1] - by + u) < a.offsetHeight + 6);
      const ups = [0, -10, -20, ...Array.from({ length: 20 }, (_, i) => i * 10 + 10)], up = ups.find(u => free(u, 8)) ?? ups.find(u => free(u, 18)) ?? 0;   // never over the headline
      boxes.push([bx, by - up, half]); a.style.setProperty('--pole', 26 + up + 'px');
    });
    if (fit) lift = false;
  }
  function tick(now) { raf = 0; const gap = now - last; if (gap > 13) { last = now; clock += Math.min(.05, gap / 1000); frame(); } wake(); }
  function wake() { if (!raf && seen && !document.hidden && !calm.matches) raf = requestAnimationFrame(tick); }
  function start() {
    setup(); makeCrates(); size(); host.classList.add('is-live');
    if (calm.matches) { clock = 9; frame(); }
    last = performance.now(); wake();
    new ResizeObserver(() => { size(); frame(); }).observe(host);
    new IntersectionObserver(es => { seen = es.at(-1).isIntersecting; last = performance.now(); wake(); }).observe(host);
    document.addEventListener('visibilitychange', () => { last = performance.now(); wake(); });
    calm.addEventListener('change', () => { if (calm.matches) { clock = Math.max(clock, 9); requestAnimationFrame(frame); } else { last = performance.now(); wake(); } });
    host.closest('section').addEventListener('pointermove', e => { if (e.pointerType === 'mouse') mouse = [e.clientX, e.clientY]; }); host.closest('section').addEventListener('pointerleave', () => { mouse = null; });
    btnAgain.onclick = () => { clock = 0; last = performance.now(); wake(); };
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); cancelAnimationFrame(raf); flatMap(); });
    window.UNFOLD_MAP = { at: t => { clock = t; frame(); }, get verts() { return n; } };
  }
  function flatMap() { host.classList.remove('is-live'); host.classList.add('is-flat'); if (!host.querySelector('.map__flat')) { const c = print(1600); c.className = 'map__flat'; host.prepend(c); } }
  const fonts = document.fonts ? Promise.race([document.fonts.load('600 40px "Instrument Sans"', '₹240'), new Promise(r => setTimeout(r, 1500))]) : Promise.resolve();
  fonts.catch(() => {}).then(() => { if (!gl) return flatMap(); try { start(); } catch (e) { console.warn('UNFOLD map:', e.message); flatMap(); } });
})();
