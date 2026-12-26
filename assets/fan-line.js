/* A ceiling-fan factory in one row: winding, assembly, the pile of fans that wait, the test rig, packing and a truck.
   One orange fan is 100 waiting, one box on the truck is 100 shipped, and the truck has room for the 5,000 ordered.
   Drag to turn it (on a phone, to move along it). WebGL2, no library. landing.js owns the numbers and calls set(). */
window.UNFOLD_FANS = (() => {
  const host = document.getElementById('plant'); if (!host) return null;
  const cv = host.querySelector('canvas'), tags = [...host.querySelectorAll('.tag')], cols = [...document.querySelectorAll('#line .stn')];
  const gl = cv.getContext('webgl2', { antialias: true, alpha: false }); if (!gl) { host.classList.add('is-flat'); return null; }
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), listed = matchMedia('(max-width: 859px)');
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  const GROUND = hex('#cdd5c6'), INK = hex('#1b1b1a'), LIME = hex('#d7ff3f'), ORANGE = hex('#ff6a33'), IVORY = hex('#f7f5ec'), COPPER = hex('#e08a55'), STEEL = hex('#c9ccc8'), KRAFT = hex('#d8b583'), MID = hex('#8d9886'), PANEL = hex('#30332e');
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k, soft = k => { k = clamp(k); return k * k * (3 - 2 * k); }, TAU = Math.PI * 2;
  const BR = 3.1, FLOOR = -1.35, X = [-11.2, -5.6, 0, 5.6, 11.2], PACK = X[4] - 2.9, BED = X[4] - 1.75, BOX = .6;

  let S = { k: 0, started: false, asm: 1050, out: 720, tests: 800, fix: {} };
  const has = { push: 0, cover: 0, kit: 0, jig: 0, pace: 0 };
  let last = 0, raf = 0, seen = false, w = 1, h = 1, spin = .3, beltA = 0, beltQ = 0, turn = 0, turnTo = 0, sway = 0, swayTo = 0, mid = 0, midTo = 0, hold = 0, dense = 1.5, slow = 0, phone = false, drag = null;

  /* ---------- meshes: made once; x is the shaft ---------- */
  const M = {}, inst = gl.createBuffer(), pool = new Float32Array(20 * 400);
  const norm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  function grid(nu, nv, f, out = []) {   // a smooth surface from f(u, v), normals by difference
    const e = 1e-3, at = (u, v) => { const p = f(u, v), a = f(Math.min(1, u + e), v), b = f(Math.max(0, u - e), v), c = f(u, Math.min(1, v + e)), d = f(u, Math.max(0, v - e)); return [...p, ...norm(cross(a.map((x, i) => x - b[i]), c.map((x, i) => x - d[i])))]; };
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = at(i / nu, j / nv), b = at((i + 1) / nu, j / nv), c = at((i + 1) / nu, (j + 1) / nv), d = at(i / nu, (j + 1) / nv); out.push(...a, ...b, ...c, ...a, ...c, ...d); }
    return out;
  }
  function lathe(pts, seg = 72, out = []) {   // [x, r] outline turned round the shaft, with crisp corners
    for (let i = 0; i < pts.length - 1; i++) { const [x0, r0] = pts[i], [x1, r1] = pts[i + 1], l = Math.hypot(x1 - x0, r1 - r0) || 1, nx = -(r1 - r0) / l, nr = (x1 - x0) / l;
      for (let j = 0; j < seg; j++) { const p = (x, r, a) => [x, Math.cos(a) * r, Math.sin(a) * r, nx, Math.cos(a) * nr, Math.sin(a) * nr], a = j / seg * TAU, b = (j + 1) / seg * TAU, A = p(x0, r0, a), B = p(x1, r1, a), C = p(x1, r1, b), D = p(x0, r0, b); out.push(...A, ...B, ...C, ...A, ...C, ...D); } }
    return out;
  }
  const round = (x0, x1, r, q, n = 5) => { const o = [[x0, 0], [x0, r - q]]; for (let i = 1; i <= n; i++) { const a = i / n * Math.PI / 2; o.push([x0 + q - Math.cos(a) * q, r - q + Math.sin(a) * q]); } for (let i = 0; i <= n; i++) { const a = i / n * Math.PI / 2; o.push([x1 - q + Math.sin(a) * q, r - q + Math.cos(a) * q]); } o.push([x1, 0]); return o; };
  const turned = (src, a) => { const c = Math.cos(a), s = Math.sin(a), o = []; for (let i = 0; i < src.length; i += 6) o.push(src[i], src[i + 1] * c - src[i + 2] * s, src[i + 1] * s + src[i + 2] * c, src[i + 3], src[i + 4] * c - src[i + 5] * s, src[i + 4] * s + src[i + 5] * c); return o; };
  function mesh(id, data) { const a = new Float32Array(data), vao = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); [0, 1].forEach(i => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12); }); gl.bindBuffer(gl.ARRAY_BUFFER, inst); for (let i = 2; i < 7; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribDivisor(i, 1); } M[id] = { vao, n: a.length / 6 }; }
  function rbox(cx, cy, cz, sx, sy, sz, q = .08, out = []) {   // a box with soft edges
    const c = [cx, cy, cz], H = [sx / 2, sy / 2, sz / 2], small = q < .09, steps = v => small ? [-v, -v + q, v - q, v] : [-v, -v + q * .3, -v + q, v - q, v - q * .3, v], N = small ? 3 : 5;
    for (let ax = 0; ax < 3; ax++) for (const sg of [-1, 1]) { const u = (ax + 1) % 3, v = (ax + 2) % 3, A = steps(H[u]), B = steps(H[v]);
      const at = (a, b) => { const p = []; p[ax] = sg * H[ax]; p[u] = a; p[v] = b; const inn = p.map((x, i) => clamp(x, -H[i] + q, H[i] - q)), n = norm(p.map((x, i) => x - inn[i])); return [...inn.map((x, i) => x + n[i] * q + c[i]), ...n]; };
      for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) { const p = at(A[a], B[b]), r = at(A[a + 1], B[b]), t = at(A[a + 1], B[b + 1]), o = at(A[a], B[b + 1]); out.push(...p, ...r, ...t, ...p, ...t, ...o); } }
    return out;
  }
  const BELTS = { A: [X[0] - 2.6, X[1] + 1.5], Q: [X[1] + 1.7, X[3] + 1.9], S: [X[3] + 2.1, PACK + .75] };
  function meshes() {
    // the motor's winding: a steel core with twelve teeth and a copper coil on each
    for (const [tail, a, b, rings] of [['', 12, 4, 5], ['S', 8, 4, 3]]) {
    const core = lathe(round(-.34, .34, .62, .05), tail ? 20 : 40), coils = [];
    for (let t = 0; t < 12; t++) {
      const one = [], tooth = grid(1, 16, (u, v) => { const a = v * TAU, q = k => Math.sign(k) * Math.pow(Math.abs(k), .25); return [q(Math.cos(a)) * .3, q(Math.sin(a)) * .11, .5 + u * .86]; });
      grid(1, 6, (u, v) => { const a = (v - .5) * .44; return [(u - .5) * .68, Math.sin(a) * 1.37, Math.cos(a) * 1.37]; }, tooth); core.push(...turned(tooth, t * TAU / 12));
      for (let ring = 0; ring < rings; ring++) { const z = .75 + ring * .48 / (rings - 1), wide = .115 + ring * .08 / (rings - 1), th = tail ? .1 : .062; grid(a, b, (u, v) => { const a = u * TAU, b = v * TAU, q = k => Math.sign(k) * Math.pow(Math.abs(k), .55), cx = q(Math.cos(a)), cy = q(Math.sin(a)), l = Math.hypot(cx, cy); return [cx * .37 + cx / l * Math.cos(b) * th, cy * wide + cy / l * Math.cos(b) * th, z + Math.sin(b) * th]; }, one); }
      coils.push(...turned(one, t * TAU / 12));
    }
    mesh('core' + tail, core); mesh('coils' + tail, coils);
    }
    // a ceiling fan: three twisted blades with round tips, and the motor they hang from
    for (const [tail, a, b] of [['', 18, 16], ['S', 7, 8]]) {
    const blades = [], hub = [];
    for (let i = 0; i < 3; i++) {
      const one = []; grid(a, b, (u, v) => { const r = mix(1.12, BR, u), a = v * TAU, tip = Math.sqrt(1 - Math.pow(clamp((u - .8) / .2), 2) * .985), root = mix(.7, 1, soft(u / .25)), half = mix(.46, .68, u) * tip * root, tw = mix(.34, .16, u), y = Math.cos(a) * half + .1 * Math.sin(u * 2.6), x = Math.sin(a) * .06 * tip + .05 * Math.pow(Math.cos(a), 2); return [x * Math.cos(tw) - y * Math.sin(tw), y * Math.cos(tw) + x * Math.sin(tw), r]; }, one); blades.push(...turned(one, i * TAU / 3));
      const arm = []; grid(tail ? 1 : 4, tail ? 5 : 10, (u, v) => { const a = v * TAU, y = Math.cos(a) * mix(.17, .3, u); return [Math.sin(a) * .06 - y * .3 + .05, y * .94, mix(.6, 1.42, u)]; }, arm); hub.push(...turned(arm, i * TAU / 3));
    }
    mesh('blades' + tail, blades); lathe([[-.36, 0], [-.36, .76], [-.28, .86], [.14, .88], [.26, .82], [.38, .62], [.44, .36], [.45, 0]], tail ? 18 : 40, hub); mesh('hub' + tail, hub);
    }
    // machines: a cabinet with a dark window behind the belt; the window shows the work it does
    const frame = (id, wide, tall) => { const body = [], top = tall + .3, d = 1.9;
      rbox(0, 2.3, (top + FLOOR) / 2, wide, 1.1, top - FLOOR, .12, body); [-1, 1].forEach(q => rbox(q * (wide / 2 - .13), 1.35, (top + FLOOR) / 2, .26, d, top - FLOOR, .1, body)); rbox(0, 1.35, top - .16, wide, d, .32, .1, body);
      mesh(id, body); mesh(id + 'win', rbox(0, 1.72, tall / 2 + .12, wide - .5, .1, tall - .15, .04)); mesh(id + 'bar', rbox(0, .36, top - .16, wide - .3, .1, .16, .04)); };
    frame('cab', 3.1, 3.3); frame('rig', 4.1, 4.3);
    const arch = []; [-1, 1].forEach(q => rbox(0, q * 1.35, (2.1 + FLOOR) / 2, .8, .3, 2.1 - FLOOR, .08, arch)); rbox(0, 0, 2.1, .9, 3, .5, .1, arch); mesh('arch', arch);
    for (const k in BELTS) { const [a, b] = BELTS[k], legs = []; mesh('belt' + k, rbox((a + b) / 2, 0, -.2, b - a, 2.3, .36, .16)); for (let x = a + .6; x < b; x += (b - a - 1.2) / Math.max(1, Math.round((b - a) / 3))) [-.8, .8].forEach(y => rbox(x, y, (FLOOR - .3) / 2, .16, .16, -FLOOR - .3, .03, legs)); mesh('legs' + k, legs); }
    // the truck: an open bed five boxes long, two deep and five high
    const bed = rbox(BED + 2.2, 0, -.52, 5.5, 2, .26, .06), cab = rbox(BED + 4.35, 0, .5, 1.55, 2, 2.5, .26), wheels = [];
    rbox(BED + 3.4, 0, .5, .14, 1.9, 2, .05, bed); rbox(BED + 4.35, 0, -.78, 1.7, 1.9, .3, .08, bed);
    [.5, 1.45, 4.35].forEach(x => [-.86, .86].forEach(y => { const t = lathe(round(-.17, .17, .5, .07, 3), 32); for (let i = 0; i < t.length; i += 6) { const [a, b, c, d, e, g] = t.slice(i, i + 6); wheels.push(BED + x + b, y - a, FLOOR + .5 + c, e, -d, g); } }));
    mesh('bed', bed); mesh('lorry', cab); mesh('wheels', wheels); mesh('glass', [...rbox(BED + 4.55, -.98, 1, .85, .08, .8, .03), ...rbox(BED + 5.1, 0, 1, .1, 1.6, .8, .03)]);
    mesh('box', rbox(0, 0, 0, BOX - .04, BOX + .26, BOX - .04, .03)); mesh('pallet', rbox(0, 0, FLOOR + .07, 1.7, 1.7, .14, .03));
    mesh('floor', [-90, -90, 0, 0, 0, 0, 90, -90, 0, 0, 0, 0, 90, 90, 0, 0, 0, 0, -90, -90, 0, 0, 0, 0, 90, 90, 0, 0, 0, 0, -90, 90, 0, 0, 0, 0]);
  }

  /* ---------- camera ---------- */
  const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
  const look = (e, c, up) => { const z = norm(e.map((v, i) => v - c[i])), x = norm(cross(up, z)), y = cross(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]); };
  const LIGHT = norm([.42, -.75, 1.15]), lightM = mul(new Float32Array([1 / 13, 0, 0, 0, 0, 1 / 13, 0, 0, 0, 0, -1 / 26, 0, 0, 0, -1, 1]), look(LIGHT.map(v => v * 26), [0, 0, 0], [0, 0, 1]));
  const F = 1 / Math.tan(.105); let cam, eye, units = 31;
  function camera() {
    const asp = w / h, D = units / asp * F / 2, yaw = turn + sway, p = .36, at = [mid, 0, phone ? 1.95 : 1.9];
    eye = [at[0] + Math.sin(yaw) * Math.cos(p) * D, at[1] - Math.cos(yaw) * Math.cos(p) * D, at[2] + Math.sin(p) * D]; const a = Math.max(1, D - 34), b = D + 90;
    cam = mul(new Float32Array([F / asp, 0, 0, 0, 0, F, 0, 0, 0, 0, -(b + a) / (b - a), -1, 0, 0, -2 * a * b / (b - a), 0]), look(eye, at, [0, 0, 1]));
  }
  const project = p => { const q = cam[3] * p[0] + cam[7] * p[1] + cam[11] * p[2] + cam[15]; return [((cam[0] * p[0] + cam[4] * p[1] + cam[8] * p[2] + cam[12]) / q + 1) / 2 * w, (1 - (cam[1] * p[0] + cam[5] * p[1] + cam[9] * p[2] + cam[13]) / q) / 2 * h]; };

  /* ---------- GL ---------- */
  let prog, shade, fbo, kept, keptFor = ''; const U = {}, V = {}, SM = 1024;
  function setup() {
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, '#version 300 es\nprecision highp float;\n' + s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); return o; };
    const link = (v, f, u, names) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, v)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); names.forEach(k => u[k] = gl.getUniformLocation(p, k)); return p; };
    prog = link('layout(location=0) in vec3 p;layout(location=1) in vec3 n;layout(location=2) in mat4 mod;layout(location=6) in vec4 tint;uniform mat4 cam,sun;out vec3 vn,vp,lp;out vec4 vs,vt;void main(){vt=tint;vec4 q=mod*vec4(p,1.);vn=mat3(mod)*n;vp=q.xyz;lp=p;vs=sun*q;gl_Position=cam*q;}', `
      precision highp sampler2DShadow;in vec3 vn,vp,lp;in vec4 vs,vt;uniform sampler2DShadow dep;uniform vec3 light,eye;uniform float metal,day;uniform int kind;out vec4 o;
      float shadow(float w){vec3 q=vs.xyz*.5+.5;float s=0.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)s+=texture(dep,vec3(q.xy+vec2(x,y)*w,q.z-.0035));return s/9.;}
      void main(){vec3 col=vt.rgb;float alpha=vt.a;
        if(kind==1){vec3 q=vs.xyz*.5+.5;q.z-=.0035;float s=0.;for(int i=0;i<4;i++)s+=texture(dep,vec3(q.xy+(vec2(i&1,i>>1)-.5)*.0026,q.z));o=vec4(col*mix(.83,1.,s*.25),1.);return;}
        vec3 c=col,v=normalize(eye-vp),n=normalize(vn);if(dot(n,v)<0.)n=-n;float glow=0.;
        if(kind==2&&n.z>.8){float a=fract((lp.x+abs(lp.y)*.35-day)/.9);c=mix(c,vec3(.31,.33,.3),smoothstep(.0,.04,a)*smoothstep(.2,.16,a));}
        if(kind==5&&abs(lp.x)<.055)c=vec3(.93,.86,.72);
        if(kind==3&&length(lp.yz)>2.74)c=vec3(.843,1.,.247);vec3 r=reflect(-v,n);float df=max(dot(n,light),0.),s=kind==3||kind==6?1.:mix(.3,1.,shadow(.0012)),fr=pow(1.-max(dot(n,v),0.),4.);
        float sky=mix(.32,1.,smoothstep(-.5,.75,r.z)),box=smoothstep(.72,.93,dot(r,normalize(vec3(.35,-.45,.85)))),strip=smoothstep(.13,.05,abs(r.z-.12))*smoothstep(.0,.5,-r.y);
        vec3 plain=c*(.5+.16*n.z+.56*df*s)+(.05+.4*fr)*sky*.5+box*.22*s,met=c*(.22+.72*sky+.3*df*s)+(c*.6+.4)*(box*.7*s+strip*.35)+fr*.25;
        o=vec4(min(mix(mix(plain,met,metal),c,glow),1.),alpha);}`, U, ['cam', 'sun', 'mod', 'dep', 'light', 'eye', 'metal', 'day', 'kind']);
    shade = link('layout(location=0) in vec3 p;layout(location=2) in mat4 mod;uniform mat4 sun;void main(){gl_Position=sun*mod*vec4(p,1.);}', 'void main(){}', V, ['sun']);
    const depth = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SM, SM);
    [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(([a, b]) => gl.texParameteri(gl.TEXTURE_2D, a, b));
    const o = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, o); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0); gl.drawBuffers([gl.NONE]); return o; }; kept = depth(); fbo = depth(); gl.enable(gl.DEPTH_TEST); meshes();
  }

  /* ---------- one frame ---------- */
  const flat = (x, y, z, s = 1, a = 0) => { const c = Math.cos(a) * s, q = Math.sin(a) * s; return new Float32Array([0, 0, s, 0, c, q, 0, 0, -q, c, 0, 0, x, y, z, 1]); };        // lying on the belt
  const front = (x, y, z, s = 1, a = 0) => { const c = Math.cos(a) * s, q = Math.sin(a) * s; return new Float32Array([0, -s, 0, 0, c, 0, q, 0, -q, 0, c, 0, x, y, z, 1]); };     // facing you
  const put = (x = 0, y = 0, z = 0) => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
  let list = [], live = false;
  const add = (id, m, col, metal = 0, more) => list.push({ id, m, col, metal, live, ...more });
  const FAN = .36, GAP = 2.45, blend = (a, b, k) => a.map((v, i) => mix(v, b[i], k));
  const fan = (m, wait, tail = 'S') => { add('hub' + tail, m, INK, .4); add('blades' + tail, m, wait ? ORANGE : IVORY, .04, { kind: wait ? 6 : 3 }); };
  const spots = [[-2.1, -2.75], [2.1, -2.75], [0, -2.75], [-2.1, 2.7], [2.1, 2.7], [0, 2.7]].map(([x, y]) => [x + X[2] + .1, y]);
  const pile = i => { const [x, y] = spots[i % 6], lv = Math.floor(i / 6); return [x, y, FLOOR + .34 + lv * .37, i * 1.9]; };
  const slot = i => { const lv = Math.floor(i / 10), r = i % 10; return [BED + .3 + (r >> 1) * BOX, (r % 2 ? -.45 : .45), -.09 + lv * BOX]; };
  const waiting = () => (1400 + (S.started ? (S.asm - S.out) * S.k * 5 : 0)) / 100;
  function compose() {
    list = []; const fixed = [has.pace, Math.max(has.push, has.jig), 0, Math.max(has.cover, has.kit)];
    add('floor', put(0, 0, FLOOR), GROUND, 0, { kind: 1 });
    for (const k in BELTS) { add('belt' + k, put(), INK, 0, { kind: 2, day: k === 'A' ? beltA : beltQ }); add('legs' + k, put(), INK); }
    [[0, 'cab'], [1, 'cab'], [3, 'rig']].forEach(([i, id]) => { add(id, put(X[i]), IVORY); add(id + 'win', put(X[i]), PANEL); add(id + 'bar', put(X[i]), blend(i === 3 ? ORANGE : MID, LIME, fixed[i])); });
    add('arch', put(PACK), IVORY);
    // the work in each window
    live = true;
    const wind = front(X[0], 1.05, 1.95, .95, spin * .35); add('core', wind, STEEL, 1); add('coils', wind, COPPER, .8);
    const dip = Math.abs(Math.sin(beltA * 1.28)), motor = front(X[1], .95, 1.95, .44, .3); add('hub', motor, INK, .4); add('blades', front(X[1], .95 - dip * .5, 1.95, .44, .3), IVORY, .04, { kind: 3 });
    const test = front(X[3], .95, 2.45, .62, spin); fan(test, false, '');
    for (let i = 1; i < 5; i++) add('blades', front(X[3], .95, 2.45, .62, spin - i * .09), IVORY, .04, { kind: 3, alpha: .2 * (1 - i / 5) });
    // on the belts: windings to assembly, fans to the rig, tested fans to packing
    const row = (from, to, at, make) => { for (let x = from + at % GAP; x < to; x += GAP) make(x, clamp((x - from) / .5) * clamp((to - x) / .5)); };
    row(X[0] - .2, X[1], beltA, (x, s) => { const m = flat(x, 0, .3, .62 * s + .001); add('coreS', m, STEEL, 1); add('coilsS', m, COPPER, .8); });
    row(X[1] + 1.2, X[3], beltQ, (x, s) => fan(flat(x, 0, .16, FAN * s + .001, x * .4), true));
    row(X[3] + .2, PACK, beltQ, (x, s) => fan(flat(x, 0, .16, FAN * s + .001, x * .4)));
    // the pile: one fan for every 100, and the next one flying in from assembly
    live = false; const moving = S.started && S.k < 1, q = waiting(); spots.forEach(([x, y]) => add('pallet', put(x, y), KRAFT));
    for (let i = 0; i < Math.ceil(q - .001); i++) { const to = pile(i), f = moving ? clamp(q - i) : 1, e = soft(f), a = [X[1] + 1.2, 0, .5]; live = f < 1; fan(f < 1 ? flat(mix(a[0], to[0], e), mix(a[1], to[1], e), mix(a[2], to[2], e) + Math.sin(e * Math.PI) * 1.5, FAN * clamp(f * 5), to[3]) : flat(to[0], to[1], to[2], FAN, to[3]), true); }
    live = false;
    // the truck: a box for every 100 shipped, a faint one for each still owed
    add('bed', put(), INK, .2); add('lorry', put(), LIME); add('wheels', put(), INK, .1); add('glass', put(), PANEL, .5);
    const sent = S.started ? S.out * S.k * 5 / 100 : 0, full = S.started && S.k >= 1, n = Math.ceil(sent - .001);
    for (let i = 0; i < n; i++) { const to = slot(i), e = moving ? soft(clamp(sent - i)) : 1; live = e < 1; add('box', e < 1 ? put(mix(PACK, to[0], e), mix(0, to[1], e), mix(.35, to[2], e) + Math.sin(e * Math.PI) * 1.4) : put(...to), KRAFT, 0, { kind: 5 }); }
    live = false;
    for (let i = 49; i >= n; i--) add('box', put(...slot(i)), full ? ORANGE : IVORY, 0, { alpha: full ? .34 : .1 });
  }
  function size() {
    const d = Math.min(devicePixelRatio || 1, dense); w = cv.clientWidth || 1; h = cv.clientHeight || 1; cv.width = Math.round(w * d); cv.height = Math.round(h * d);
    const was = phone; phone = w < 700; if (phone !== was || !phone) mid = midTo = phone ? 5.8 : listed.matches ? .9 : 0;
    const c = cols.map(e => { const r = e.getBoundingClientRect(); return r.left + r.width / 2; }); units = phone ? 18.2 : listed.matches ? 30.5 : (X[4] - X[0]) * w / Math.max(1, c[4] - c[0]);
  }
  function batch() {   // like objects together: one draw for all the fans, one for all the boxes
    const g = new Map(); for (const o of list) { const k = [o.id, o.kind || 0, o.metal, o.day || 0, o.alpha ? 1 : 0, o.live ? 1 : 0].join(); if (!g.has(k)) g.set(k, { ...o, clear: !!o.alpha, all: [] }); g.get(k).all.push(o); }
    let n = 0; for (const b of g.values()) { b.at = n; for (const o of b.all) { pool.set(o.m, n * 20); pool.set(o.col, n * 20 + 16); pool[n * 20 + 19] = o.alpha || 1; n++; } }
    gl.bindBuffer(gl.ARRAY_BUFFER, inst); gl.bufferData(gl.ARRAY_BUFFER, pool.subarray(0, n * 20), gl.DYNAMIC_DRAW); return drawn = [...g.values()];
  }
  function draw(b) { gl.bindVertexArray(M[b.id].vao); gl.bindBuffer(gl.ARRAY_BUFFER, inst); for (let i = 0; i < 5; i++) gl.vertexAttribPointer(2 + i, 4, gl.FLOAT, false, 80, b.at * 80 + i * 16); gl.drawArraysInstanced(gl.TRIANGLES, 0, M[b.id].n, b.all.length); }
  let drawn = [];
  function frame(dt) {
    const still = calm.matches; Object.keys(has).forEach(k => { const to = S.fix[k] ? 1 : 0; has[k] = still ? to : mix(has[k], to, Math.min(1, dt * 8)); });
    sway = mix(sway, swayTo, Math.min(1, dt * 4)); if (!drag) turnTo *= Math.exp(-dt * .9); turn = mix(turn, turnTo, Math.min(1, dt * 9)); mid = mix(mid, midTo, Math.min(1, dt * 9));
    const pace = S.started && S.k < 1 ? 2.2 : 1; spin += dt * S.out / 1000 * 5 * pace; beltA += dt * S.asm / 1000 * pace; beltQ += dt * S.out / 1000 * pace;
    camera(); compose(); const groups = batch();
    gl.disable(gl.BLEND); gl.depthMask(true); gl.viewport(0, 0, SM, SM); gl.useProgram(shade); gl.uniformMatrix4fv(V.sun, false, lightM);
    const casts = b => b.kind !== 1 && !b.clear, key = groups.filter(b => casts(b) && !b.live).map(b => b.id + b.all.length).join();
    if (key !== keptFor) { keptFor = key; gl.bindFramebuffer(gl.FRAMEBUFFER, kept); gl.clear(gl.DEPTH_BUFFER_BIT); for (const b of groups) if (casts(b) && !b.live) draw(b); }
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, kept); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fbo); gl.blitFramebuffer(0, 0, SM, SM, 0, 0, SM, SM, gl.DEPTH_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    for (const b of groups) if (casts(b) && b.live) draw(b);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(...GROUND, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.useProgram(prog);
    gl.uniformMatrix4fv(U.cam, false, cam); gl.uniformMatrix4fv(U.sun, false, lightM); gl.uniform1i(U.dep, 0); gl.uniform3fv(U.light, LIGHT); gl.uniform3fv(U.eye, eye); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    for (const clear of [false, true]) { if (clear) { gl.enable(gl.BLEND); gl.depthMask(false); } for (const b of clear ? groups : [...groups.slice(1), groups[0]]) if (b.clear === clear) { gl.uniform1f(U.metal, b.metal); gl.uniform1i(U.kind, b.kind || 0); gl.uniform1f(U.day, b.day || 0); draw(b); } }
    gl.depthMask(true);
    // the signs stand over what they name
    const top = [[X[0], 1.6, 3.7], [X[1], 1.6, 3.7], [X[2] + .1, 2.7, Math.max(1.1, FLOOR + 1 + waiting() / 6 * .37)], [X[3], 1.6, 4.7], [X[4] + .1, 0, 3.7]];
    tags.forEach((e, i) => { const p = project(top[i]); e.style.transform = `translate(${p[0].toFixed(1)}px, ${p[1].toFixed(1)}px) translate(-50%, -100%)`; });
  }
  function tick(now) { raf = 0; const gap = now - last, busy = drag || (S.started && S.k < 1); if (gap > (busy && now > hold ? 13 : 30)) { last = now; slow = busy ? slow * .9 + (gap > 25 ? .1 : 0) : 0; if (slow > .5 && dense > 1) { dense -= .25; slow = 0; size(); } frame(Math.min(.05, gap / 1000)); } wake(); }
  function wake() { if (!raf && seen && !document.hidden && !calm.matches) raf = requestAnimationFrame(tick); }
  const redraw = () => { if (raf && !calm.matches) return; frame(0); };

  try { setup(); } catch (e) { console.warn('UNFOLD fan line:', e.message); host.classList.add('is-flat'); return null; }
  size(); redraw();
  new ResizeObserver(() => { size(); redraw(); }).observe(cv);
  new IntersectionObserver(es => { seen = es.at(-1).isIntersecting; last = performance.now(); if (!seen) { cancelAnimationFrame(raf); raf = 0; } wake(); }).observe(cv);
  addEventListener('scroll', () => { hold = performance.now() + 140; }, { passive: true });
  document.addEventListener('visibilitychange', () => { last = performance.now(); wake(); });
  cv.addEventListener('pointerdown', e => { drag = [e.clientX, phone ? midTo : turnTo]; try { cv.setPointerCapture(e.pointerId); } catch {} });
  cv.addEventListener('pointermove', e => {
    const r = cv.getBoundingClientRect(); if (e.pointerType === 'mouse') swayTo = ((e.clientX - r.left) / w - .5) * -.1; if (!drag) return;
    const by = (e.clientX - drag[0]) / w; if (phone) midTo = clamp(drag[1] - by * units, -6.5, 7); else turnTo = clamp(drag[1] - by * 1.6, -.2, .4);
    if (calm.matches) { mid = midTo; turn = turnTo; redraw(); }
  });
  ['pointerup', 'pointercancel'].forEach(k => cv.addEventListener(k, () => { drag = null; })); cv.addEventListener('pointerleave', () => { swayTo = 0; });
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); cancelAnimationFrame(raf); host.classList.add('is-flat'); });
  return { set(s) { S = { ...S, ...s }; redraw(); }, get draws() { return drawn.length; }, time(dt) { const t = performance.now(); frame(dt); return performance.now() - t; } };
})();
