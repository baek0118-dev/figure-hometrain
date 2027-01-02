/* 우아한 발레형 · 오프아이스 왈츠 점프. three.js 만 씁니다. 몸은 코드로 빚고, 움직임 숫자는 build(move) 로 받습니다(src/data/character). */
import * as THREE from 'three';

/* ───────────── 1. 작은 수학 도구 ───────────── */
const { min, max, abs, sqrt, sin, cos, exp, atan2, PI, pow, floor, ceil, asin, hypot } = Math;
const TAU = PI * 2, RAD = PI / 180;
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const mix = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => sqrt(dot(a, a));
const unit = (a) => mul(a, 1 / (len(a) || 1));
const mix3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hex = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
/** 점 목록을 지나는 부드러운 값 (Catmull-Rom). arr 는 숫자 또는 배열의 목록 */
function spline(arr, t) {
  const n = arr.length - 1, x = clamp(t) * n, i = min(floor(x), n - 1), f = x - i;
  const p0 = arr[max(i - 1, 0)], p1 = arr[i], p2 = arr[i + 1], p3 = arr[min(i + 2, n)];
  const g = (a, b, c, d) => 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f * f * f);
  return typeof p1 === 'number' ? g(p0, p1, p2, p3) : p1.map((_, k) => g(p0[k], p1[k], p2[k], p3[k]));
}
/** [[x,y],...] 표를 부드럽게 잇는 1차원 함수 */
function curve1(tab) {
  const n = tab.length, xs = tab.map((p) => p[0]), ys = tab.map((p) => p[1]), m = [];
  for (let i = 0; i < n; i++) {
    const a = i ? (ys[i] - ys[i - 1]) / (xs[i] - xs[i - 1]) : null, b = i < n - 1 ? (ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]) : null;
    m.push(a === null ? b : b === null ? a : a * b <= 0 ? 0 : (2 * a * b) / (a + b));
  }
  return (x) => {
    if (x <= xs[0]) return ys[0]; if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0; while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}

/* ───────────── 2. 거리 함수(부드럽게 이어 붙는 덩어리) ───────────── */
const smin = (a, b, k) => { const h = k - abs(a - b); return h <= 0 ? (a < b ? a : b) : (a < b ? a : b) - (h * h) / (4 * k); };
const smax = (a, b, k) => -smin(-a, -b, k);
const ell = (c, r) => { const [cx, cy, cz] = c, [a, b, d] = r; const m = min(a, b, d);
  return (x, y, z) => { x = (x - cx) / a; y = (y - cy) / b; z = (z - cz) / d; const k0 = sqrt(x * x + y * y + z * z); x /= a; y /= b; z /= d; const k1 = sqrt(x * x + y * y + z * z); return k1 < 1e-9 ? -m : k0 * (k0 - 1) / k1; }; };
const cap = (a, b, ra, rb = ra) => { const [ax, ay, az] = a, dx = b[0] - ax, dy = b[1] - ay, dz = b[2] - az, q = 1 / (dx * dx + dy * dy + dz * dz + 1e-12), dr = rb - ra;
  return (x, y, z) => { x -= ax; y -= ay; z -= az; let t = (x * dx + y * dy + z * dz) * q; t = t < 0 ? 0 : t > 1 ? 1 : t; x -= t * dx; y -= t * dy; z -= t * dz; return sqrt(x * x + y * y + z * z) - ra - t * dr; }; };
/** 굵기가 변하는 부드러운 관 */
function tube(pts, rs, n = 16) {
  const P = new Float64Array((n + 1) * 4), Q = new Float64Array(n * 5);
  for (let i = 0; i <= n; i++) { const p = spline(pts, i / n); P[i * 4] = p[0]; P[i * 4 + 1] = p[1]; P[i * 4 + 2] = p[2]; P[i * 4 + 3] = spline(rs, i / n); }
  for (let i = 0; i < n; i++) { const a = i * 4; const x = P[a + 4] - P[a], y = P[a + 5] - P[a + 1], z = P[a + 6] - P[a + 2]; Q[i * 5] = x; Q[i * 5 + 1] = y; Q[i * 5 + 2] = z; Q[i * 5 + 3] = 1 / (x * x + y * y + z * z + 1e-12); Q[i * 5 + 4] = P[a + 7] - P[a + 3]; }
  return (x, y, z) => {
    let best = 1e9;
    for (let i = 0; i < n; i++) {
      const a = i * 4, b = i * 5, px = x - P[a], py = y - P[a + 1], pz = z - P[a + 2], dx = Q[b], dy = Q[b + 1], dz = Q[b + 2];
      let t = (px * dx + py * dy + pz * dz) * Q[b + 3]; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const ex = px - t * dx, ey = py - t * dy, ez = pz - t * dz, d = sqrt(ex * ex + ey * ey + ez * ez) - P[a + 3] - t * Q[b + 4];
      if (d < best) best = d;
    }
    return best;
  };
}

/* ───────────── 3. 덩어리 → 매끈한 그물 (성긴 표면망 + 표면으로 당기기) ───────────── */
function polygonise(f, lo, hi, h, { slack = 1.5, nEps = 0.7, relax = 2 } = {}) {
  const nx = ceil((hi[0] - lo[0]) / h) + 1, ny = ceil((hi[1] - lo[1]) / h) + 1, nz = ceil((hi[2] - lo[2]) / h) + 1;
  const sx = 1, sy = nx, sz = nx * ny, F = new Float32Array(nx * ny * nz).fill(NaN), I = new Int32Array(nx * ny * nz).fill(-1);
  const B = 4, lim = slack * h * B * 0.87 + h * 0.5, pos = [], cells = [];
  const corner = [0, sx, sy, sx + sy, sz, sx + sz, sy + sz, sx + sy + sz];
  const ed = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let bk = 0; bk < nz - 1; bk += B) for (let bj = 0; bj < ny - 1; bj += B) for (let bi = 0; bi < nx - 1; bi += B) {
    if (abs(f(lo[0] + (bi + B / 2) * h, lo[1] + (bj + B / 2) * h, lo[2] + (bk + B / 2) * h)) > lim) continue;
    const ei = min(bi + B, nx - 1), ej = min(bj + B, ny - 1), ek = min(bk + B, nz - 1);
    for (let k = bk; k <= ek; k++) for (let j = bj; j <= ej; j++) for (let i = bi; i <= ei; i++) { const q = i + j * sy + k * sz; if (F[q] !== F[q]) F[q] = f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h); }
    for (let k = bk; k < ek; k++) for (let j = bj; j < ej; j++) for (let i = bi; i < ei; i++) {
      const q = i + j * sy + k * sz; let m = 0;
      for (let c = 0; c < 8; c++) if (F[q + corner[c]] < 0) m |= 1 << c;
      if (m === 0 || m === 255) continue;
      let x = 0, y = 0, z = 0, n = 0;
      for (const [a, b] of ed) {
        if (((m >> a) & 1) === ((m >> b) & 1)) continue;
        const fa = F[q + corner[a]], fb = F[q + corner[b]], t = fa / (fa - fb);
        x += (a & 1) + t * ((b & 1) - (a & 1)); y += ((a >> 1) & 1) + t * (((b >> 1) & 1) - ((a >> 1) & 1)); z += (a >> 2) + t * ((b >> 2) - (a >> 2)); n++;
      }
      I[q] = pos.length / 3; cells.push(q); pos.push(lo[0] + (i + x / n) * h, lo[1] + (j + y / n) * h, lo[2] + (k + z / n) * h);
    }
  }
  const idx = [];
  const quad = (a, b, c, d, flip) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    const D = (p, q) => (pos[p * 3] - pos[q * 3]) ** 2 + (pos[p * 3 + 1] - pos[q * 3 + 1]) ** 2 + (pos[p * 3 + 2] - pos[q * 3 + 2]) ** 2;
    if (flip) { const t = b; b = d; d = t; }
    if (D(a, c) < D(b, d)) idx.push(a, b, c, a, c, d); else idx.push(a, b, d, b, c, d);
  };
  for (const q of cells) {
    const s = F[q] < 0;
    if ((F[q + sx] < 0) !== s) quad(I[q], I[q - sy], I[q - sy - sz], I[q - sz], !s);
    if ((F[q + sy] < 0) !== s) quad(I[q], I[q - sz], I[q - sz - sx], I[q - sx], !s);
    if ((F[q + sz] < 0) !== s) quad(I[q], I[q - sx], I[q - sx - sy], I[q - sy], !s);
  }
  const N = pos.length, nor = new Float32Array(N), P = new Float32Array(pos), e = h * nEps;
  const g = [0, 0, 0];
  const grad = (x, y, z) => { const a = f(x + e, y - e, z - e), b = f(x - e, y - e, z + e), c = f(x - e, y + e, z - e), d = f(x + e, y + e, z + e); g[0] = a - b - c + d; g[1] = -a - b + c + d; g[2] = -a + b - c + d; return (a + b + c + d) / 4; };
  for (let i = 0; i < N; i += 3) {
    let x = P[i], y = P[i + 1], z = P[i + 2];
    for (let it = 0; it < relax; it++) {
      const d = grad(x, y, z), l2 = g[0] * g[0] + g[1] * g[1] + g[2] * g[2] || 1; let s = (-d * 4 * e) / l2; const st = abs(s) * sqrt(l2); if (st > h * 0.45) s *= (h * 0.45) / st;
      if (it < relax - 1) { x += g[0] * s; y += g[1] * s; z += g[2] * s; }
    }
    const l = sqrt(g[0] * g[0] + g[1] * g[1] + g[2] * g[2]) || 1; P[i] = x; P[i + 1] = y; P[i + 2] = z; nor[i] = g[0] / l; nor[i + 1] = g[1] / l; nor[i + 2] = g[2] / l;
  }
  return { pos: P, nor, idx, n: N / 3 };
}

/* ───────────── 4. 그물 다루기 ───────────── */
/** 가로 u, 세로 v 격자로 면 만들기. fn(u,v)->[x,y,z] */
function sheet(fn, nu, nv, { wrapU = false, flip = false } = {}) {
  const pos = [], uv = [], idx = [], W = nu + 1;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = fn(i / nu, j / nv); pos.push(p[0], p[1], p[2]); uv.push(i / nu, j / nv); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * W + i, b = a + 1, c = a + W + 1, d = a + W; if (flip) idx.push(a, d, c, a, c, b); else idx.push(a, b, c, a, c, d); }
  const nor = new Float32Array(pos.length), v = (i) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];
  for (let i = 0; i < idx.length; i += 3) { const a = v(idx[i]), n = cross(sub(v(idx[i + 1]), a), sub(v(idx[i + 2]), a)); for (let k = 0; k < 3; k++) for (let c = 0; c < 3; c++) nor[idx[i + k] * 3 + c] += n[c]; }
  if (wrapU) for (let j = 0; j <= nv; j++) for (let c = 0; c < 3; c++) { const a = (j * W) * 3 + c, b = (j * W + nu) * 3 + c, s = nor[a] + nor[b]; nor[a] = nor[b] = s; }
  for (let i = 0; i < nor.length; i += 3) { const l = hypot(nor[i], nor[i + 1], nor[i + 2]) || 1; nor[i] /= l; nor[i + 1] /= l; nor[i + 2] /= l; }
  return { pos: new Float32Array(pos), nor, uv: new Float32Array(uv), idx, n: pos.length / 3 };
}
/** 길을 따라가는 납작한 관(머리카락 다발·끈·속눈썹). size(t)->[반폭, 반두께], up(p,t)->바깥 방향 */
function lock(path, size, up, seg = 14, rad = 8, closed = false) {
  const pts = [], F = [];
  for (let j = 0; j <= seg; j++) pts.push(closed ? path(j / seg) : typeof path === 'function' ? path(j / seg) : spline(path, j / seg));
  for (let j = 0; j <= seg; j++) {
    const a = closed ? pts[(j - 1 + seg) % seg] : pts[max(j - 1, 0)], b = closed ? pts[(j + 1) % seg] : pts[min(j + 1, seg)], T = unit(sub(b, a));
    let N = up ? up(pts[j], j / seg) : (F[j - 1] ? F[j - 1][1] : abs(T[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]);
    N = unit(add(N, T, -dot(N, T))); F.push([unit(cross(T, N)), N]);
  }
  return sheet((u, v) => { const j = Math.round(v * seg), [B, N] = F[j], [w, h] = size(j / seg), a = u * TAU; return add(add(pts[j], B, cos(a) * w), N, sin(a) * h); }, rad, seg, { wrapU: true, flip: true });
}
function merge(list) {
  let n = 0; const has = (k) => list.some((g) => g[k]);
  for (const g of list) n += g.n;
  const o = { pos: new Float32Array(n * 3), nor: new Float32Array(n * 3), idx: [], n }; if (has('uv')) o.uv = new Float32Array(n * 2); if (has('col')) o.col = new Float32Array(n * 3).fill(1); if (has('si')) { o.si = new Uint16Array(n * 4); o.sw = new Float32Array(n * 4); }
  let k = 0; for (const g of list) { o.pos.set(g.pos, k * 3); o.nor.set(g.nor, k * 3); if (g.uv) o.uv.set(g.uv, k * 2); if (g.col) o.col.set(g.col, k * 3); if (g.si) { o.si.set(g.si, k * 4); o.sw.set(g.sw, k * 4); } for (let i = 0; i < g.idx.length; i++) o.idx.push(g.idx[i] + k); k += g.n; }
  return o;
}
/** 축 X,Y,Z 와 원점 O, 배율 s 로 옮기기(거울이면 면 방향도 뒤집음) */
function place(g, O, X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1], s = 1) {
  const pos = new Float32Array(g.pos.length), nor = new Float32Array(g.pos.length), mir = dot(cross(X, Y), Z) < 0;
  for (let i = 0; i < pos.length; i += 3) for (let c = 0; c < 3; c++) {
    pos[i + c] = O[c] + s * (g.pos[i] * X[c] + g.pos[i + 1] * Y[c] + g.pos[i + 2] * Z[c]); nor[i + c] = g.nor[i] * X[c] + g.nor[i + 1] * Y[c] + g.nor[i + 2] * Z[c];
  }
  const idx = g.idx.slice(); if (mir) for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
  return { ...g, pos, nor, idx };
}
/** 점마다 색. fn(x,y,z,nx,ny,nz)->[r,g,b] 를 기존 색에 곱함 */
function paint(g, fn) {
  if (!g.col) g.col = new Float32Array(g.n * 3).fill(1);
  for (let i = 0; i < g.n * 3; i += 3) { const c = fn(g.pos[i], g.pos[i + 1], g.pos[i + 2], g.nor[i], g.nor[i + 1], g.nor[i + 2], i / 3); g.col[i] *= c[0]; g.col[i + 1] *= c[1]; g.col[i + 2] *= c[2]; }
  return g;
}
function mapUV(g, fn) { g.uv = new Float32Array(g.n * 2); for (let i = 0; i < g.n; i++) { const [u, v] = fn(g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]); g.uv[i * 2] = u; g.uv[i * 2 + 1] = v; } return g; }
function occluder(caps) { const fs = caps.map((c) => cap(c[0], c[1], c[2], c[3] ?? c[2])); return (x, y, z) => { let d = 1e9; for (const f of fs) { const v = f(x, y, z); if (v < d) d = v; } return d; }; }
function shadeAO(g, occ, tint = [0.8, 0.85, 0.72], k = 1, xf) {
  const hs = [0.02, 0.045, 0.08, 0.13];
  return paint(g, (x, y, z, a, b, c) => { let o = 0; if (xf) [x, y, z] = xf(x, y, z); for (const h of hs) o += clamp((h - occ(x + a * h, y + b * h, z + c * h)) / h, 0, 1.3); o = clamp(o * 0.25 * k); return [1 - o * tint[0], 1 - o * tint[1], 1 - o * tint[2]]; });
}

/* ───────────── 5. 캔버스 무늬 ───────────── */
function canvasTex(w, h, draw, { repeat = false, srgb = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
/** 얼굴 그림판: 얼굴 좌표(x -0.5..0.5, y -0.62..0.38)를 그대로 써서 그림 */
const FACE = { x0: -0.5, y0: -0.62, s: 1 };
const faceUV = (x, y) => [(x - FACE.x0) / FACE.s, (y - FACE.y0) / FACE.s];
const faceTex = (skin, draw, size = 1024) => canvasTex(size, size, (c, w, h) => { c.fillStyle = skin; c.fillRect(0, 0, w, h); c.setTransform(w / FACE.s, 0, 0, -h / FACE.s, -FACE.x0 * w / FACE.s, h + FACE.y0 * h / FACE.s); c.lineCap = c.lineJoin = 'round'; draw(c); });
const glow = (c, x, y, rx, ry, rgb, a) => { c.save(); c.translate(x, y); c.scale(rx, ry); const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); for (let i = 0; i <= 8; i++) { const t = i / 8; g.addColorStop(t, `rgba(${rgb},${a * (1 - t * t) * (1 - t * t)})`); } c.fillStyle = g; c.beginPath(); c.arc(0, 0, 1, 0, TAU); c.fill(); c.restore(); };

/** 손: x=손끝 쪽, y=손등 쪽, z=엄지 쪽. 길이 1 */
function handGeom(h = {}) {
  const fr = h.fr ?? 1, fl = h.fl ?? 1, wd = h.wd ?? 1, cell = h.cell ?? 0.03, four = h.four;
  const F = four
    ? [[0.50, 0.150, 0.40, 0.052, 0.10, 0.02], [0.53, 0.0, 0.44, 0.054, 0.0, -0.02], [0.49, -0.150, 0.38, 0.050, -0.12, -0.05]]
    : [[0.50, 0.150, 0.40, 0.046, 0.13, 0.05], [0.53, 0.050, 0.45, 0.047, 0.03, -0.04], [0.52, -0.050, 0.42, 0.045, -0.06, -0.07], [0.47, -0.140, 0.34, 0.040, -0.17, 0.00]];
  const palm = [], fing = [], tips = [];
  for (const [x, z0, l0, r0, sp, lift] of F) {
    const z = z0 * wd, l = l0 * fl, r = r0 * fr;
    palm.push(cap([0.03, 0, z * 0.45], [x, 0.012, z], 0.078 * (fr * 0.4 + 0.6), 0.066 * (fr * 0.5 + 0.5)));
    const p = [[x - 0.05, 0.012, z], [x + l * 0.45, 0.018 + lift * 0.4, z + sp * l * 0.45], [x + l * 0.78, -0.008 + lift * 0.7, z + sp * l * 0.75], [x + l, -0.05 + lift, z + sp * l * 0.9]];
    fing.push(tube(p, [r * 1.08, r * 1.04, r * 0.94, r * 0.80], 7)); tips.push(p);
  }
  const t = tube([[0.10, -0.015, 0.09 * wd], [0.27, -0.035, 0.225 * wd], [0.42, -0.045, 0.30 * wd], [0.55, -0.045, 0.325 * wd]], [0.075 * fr, 0.066 * fr, 0.052 * fr, 0.040 * fr], 8);
  const wr = cap([-0.13, 0, 0], [0.08, 0, 0], h.wr ?? 0.115, (h.wr ?? 0.115) * 0.98);
  const f = (x, y, z) => {
    let p = 1e9; for (const q of palm) p = smin(p, q(x, y, z), 0.09); p = smin(p, wr(x, y, z), 0.12);
    let g = 1e9; for (const q of fing) g = smin(g, q(x, y, z), 0.012);
    return smin(smin(p, g, 0.045), t(x, y, z), 0.06);
  };
  const g = polygonise(f, [-0.3, -0.24, -0.36 * wd - 0.06], [1.12, 0.22, 0.5 * wd + 0.08], cell, { relax: 3 });
  return paint(g, (x, y, z) => { const k = sstep(0.62, 1.0, x) * 0.6 + sstep(0.4, 0.6, x) * sstep(0.2, 0.3, z) * 0.4; return [1, 1 - 0.13 * k, 1 - 0.11 * k]; });
}


/* ───────────── 6. 색 자르기: 면을 선 따라 나눠 칠해서 옷 경계가 또렷하게 ───────────── */
const setCol = (g, h) => { const c = typeof h === 'string' ? hex(h) : h; g.col = new Float32Array(g.n * 3); for (let i = 0; i < g.n * 3; i++) g.col[i] = c[i % 3]; return g; };
/** fn 값이 levels 를 지날 때마다 colors[i] 로 칠함(null = 그대로, 함수 = 자리마다 색) */
function cut(g, fn, levels, colors) {
  let pos = Array.from(g.pos), nor = Array.from(g.nor), col = Array.from(g.col), idx = g.idx, val = [];
  for (let i = 0; i < g.n; i++) val.push(fn(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]));
  let reg = new Array(idx.length / 3).fill(0);
  levels.forEach((L, li) => {
    const out = [], rg = [], mem = new Map();
    const mid = (a, b) => { const key = a < b ? a * 4194304 + b : b * 4194304 + a; let q = mem.get(key); if (q !== undefined) return q; const t = (L - val[a]) / (val[b] - val[a]); q = val.length; for (let c = 0; c < 3; c++) { pos.push(mix(pos[a * 3 + c], pos[b * 3 + c], t)); nor.push(mix(nor[a * 3 + c], nor[b * 3 + c], t)); col.push(mix(col[a * 3 + c], col[b * 3 + c], t)); } val.push(L); mem.set(key, q); return q; };
    for (let t = 0; t < idx.length; t += 3) {
      const v = [idx[t], idx[t + 1], idx[t + 2]], s = v.map((q) => val[q] >= L), k = s[0] + s[1] + s[2], r = reg[t / 3];
      if (k === 0) { out.push(...v); rg.push(r); continue; } if (k === 3) { out.push(...v); rg.push(r === li ? li + 1 : r); continue; }
      const o = k === 1 ? s.indexOf(true) : s.indexOf(false), a = v[o], b = v[(o + 1) % 3], c = v[(o + 2) % 3], ab = mid(a, b), ac = mid(a, c), A = k === 1 ? li + 1 : r, B = k === 1 ? r : li + 1;
      out.push(a, ab, ac, ab, b, c, ab, c, ac); rg.push(A, B, B);
    }
    idx = out; reg = rg;
  });
  // 칸마다 점을 따로 둠
  const P = [], N = [], C = [], I = [], m = new Map(), cs = colors.map((c) => (typeof c === 'string' ? hex(c) : c));
  for (let t = 0; t < idx.length; t++) { const v = idx[t], r = reg[floor(t / 3)], key = v * 8 + r; let q = m.get(key); if (q === undefined) { q = P.length / 3; m.set(key, q); const p = [pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]]; P.push(...p); N.push(nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2]); let c = cs[r]; if (typeof c === 'function') c = c(...p); if (c) C.push(c[0], c[1], c[2]); else C.push(col[v * 3], col[v * 3 + 1], col[v * 3 + 2]); } I.push(q); }
  return { pos: new Float32Array(P), nor: new Float32Array(N), col: new Float32Array(C), idx: I, n: P.length / 3 };
}
const ballGeom = (c, r, nu = 14, nv = 9) => sheet((u, v) => { const a = u * TAU, b = v * PI; return [c[0] + sin(b) * cos(a) * r[0], c[1] + cos(b) * r[1], c[2] + sin(b) * sin(a) * r[2]]; }, nu, nv, { wrapU: true });
const inF = (F, p, s = 1) => add(add(mul(F.X, p[0] * s), F.Y, p[1] * s), F.Z, p[2] * s);
const toF = (F, d) => [dot(d, F.X), dot(d, F.Y), dot(d, F.Z)];
/** 반짝이 돌: 납작한 여섯모 */
const gem = (() => { const p = [], id = []; const n = 6; p.push([0, 0, 0.6]); for (let i = 0; i < n; i++) p.push([cos(i / n * TAU), sin(i / n * TAU), 0]); for (let i = 0; i < n; i++) id.push(0, 1 + i, 1 + (i + 1) % n); return { pos: new Float32Array(p.flat()), nor: new Float32Array(p.flatMap((q, i) => (i ? unit([q[0], q[1], 0.7]) : [0, 0, 1]))), idx: id, n: n + 1 }; })();
const gems = (list, r, cols) => merge(list.map(([p, n], i) => { const N = unit(n), X = unit(cross(abs(N[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], N)), k = r * (0.75 + 0.5 * ((i * 7919) % 10) / 10); return setCol(place(gem, p, X, cross(N, X), N, k), cols[i % cols.length]); }));
/** 납작한 꽃 */
function flowerGeom(r, col, mid, n = 5) { const pet = []; for (let i = 0; i < n; i++) { const a = i / n * TAU; pet.push(setCol(ballGeom([cos(a) * r * 0.58, sin(a) * r * 0.58, 0.02 * r], [r * 0.44, r * 0.44, r * 0.16], 7, 4), col)); } pet.push(setCol(ballGeom([0, 0, r * 0.12], [r * 0.27, r * 0.27, r * 0.2], 6, 4), mid)); return merge(pet); }
const seat = (g, p, n, s = 1, up = [0, 1, 0]) => { const N = unit(n), X = unit(cross(abs(dot(up, N)) < 0.95 ? up : [1, 0, 0], N)); return place(g, p, X, cross(N, X), N, s); };
function geom(g) { const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(g.pos, 3)); b.setAttribute('normal', new THREE.BufferAttribute(g.nor, 3)); if (g.uv) b.setAttribute('uv', new THREE.BufferAttribute(g.uv, 2)); if (g.col) b.setAttribute('color', new THREE.BufferAttribute(g.col, 3)); b.setIndex(g.idx); return b; }


/* ───────────── 7. 몸 치수와 기본자세(팔을 비스듬히 내린 A자세) ───────────── */
const SKIN = '#fad8c2', BLUE = '#6fb6e6', WHITE = '#fdfaf4';
const ANKLE_H = 0.076, BALL_Z = 0.086, BALL_H = 0.020; // 운동화: 발목 높이, 발목→발볼 거리, 발볼 관절 높이
const SD = { R: -1, L: 1 };
/** 관절·몸통 좌표 */
function bindPose(D) {
  const J = {}, T = D.torso, cz = curve1(D.spine), L1 = D.thigh, L2 = D.shin, E = { X: [1, 0, 0], Y: [0, 1, 0], Z: [0, 0, 1] };
  J.Fp = J.Fc = J.Fh = E; J.T = T; J.fr = () => E;
  const th = unit([0.085, -1, 0.012]), sn = unit([0.055, -1, -0.030]), up = unit([0.72, -0.69, 0.0]), fo = unit([0.665, -0.70, 0.20]);
  const pelY = ANKLE_H - th[1] * L1 - sn[1] * L2; J.pel = [0, pelY, 0];
  J.at = (f, x = 0, z = 0) => [x, pelY + f * T, z + cz(f)];
  const O = new Float64Array(3); J.tc = (x, y, z) => { const f = (y - pelY) / T; O[0] = f; O[1] = x; O[2] = z - cz(f); return O; };
  for (const n of 'RL') {
    const s = SD[n], m = (v) => [s * v[0], v[1], v[2]];
    J['sh' + n] = J.at(D.sh[1], s * D.sh[0], 0); J['cl' + n] = J.at(0.90, s * 0.018, 0.004);
    J['uA' + n] = m(up); J['uF' + n] = m(fo); J['el' + n] = add(J['sh' + n], m(up), D.armU); J['wr' + n] = add(J['el' + n], m(fo), D.foreA); J['hd' + n] = m(fo);
    J['hip' + n] = [s * D.hipX, pelY, 0]; J['uT' + n] = m(th); J['uS' + n] = m(sn); J['kn' + n] = add(J['hip' + n], m(th), L1); J['an' + n] = add(J['kn' + n], m(sn), L2);
    J['knee' + n] = J['kn' + n]; J['ank' + n] = J['an' + n]; J['front' + n] = [0, 0, 1];
    const toe = J['toe' + n] = unit([s * 0.105, 0, 0.994]); J['ball' + n] = add([J['an' + n][0], BALL_H, J['an' + n][2]], toe, BALL_Z);
    // 손: 손등이 바깥-위, 엄지가 앞
    const X = J['uF' + n], Y = unit(add(m([0.70, 0.66, 0.0]), X, -dot(m([0.70, 0.66, 0.0]), X))); J['hf' + n] = { X, Y, Z: mul(cross(X, Y), s) };
  }
  J.nb = J.at(0.97); J.skullBase = add(J.nb, unit([0, 1, 0.14]), D.neck); J.headC = add(J.skullBase, [0, 0.335, 0.07], D.hs);
  J.sA = J.at(0.20); J.sB = J.at(0.46); J.ch = J.at(0.70);
  return J;
}

/* ───────────── 8. 뼈대: 큰 자세 → 뼈 48개 (비틀림·반관절 뼈 포함) ───────────── */
const ARM = ['clav', 'shH', 'up0', 'up1', 'up2', 'elH', 'fo0', 'fo1', 'fo2', 'wrH', 'hand', 'fing'], LEG = ['hipH', 'th0', 'th1', 'th2', 'knH', 'sh0', 'anH', 'foot', 'toe'];
const BONES = ['pel', 'spA', 'spB', 'chest', 'neck', 'head', ...['R', 'L'].flatMap((n) => [...ARM, ...LEG].map((b) => b + n))], BI = Object.fromEntries(BONES.map((b, i) => [b, i]));
const PIV = (J) => { const p = { pel: J.pel, spA: J.sA, spB: J.sB, chest: J.ch, neck: J.nb, head: J.skullBase }; for (const n of 'RL') { const f = (l, q) => l.forEach((b) => { p[b + n] = q; }); f(['clav'], J['cl' + n]); f(['shH', 'up0', 'up1', 'up2'], J['sh' + n]); f(['elH', 'fo0', 'fo1', 'fo2'], J['el' + n]); f(['wrH', 'hand'], J['wr' + n]); f(['fing'], add(J['wr' + n], J['uF' + n], 0.056)); f(['hipH', 'th0', 'th1', 'th2'], J['hip' + n]); f(['knH', 'sh0'], J['kn' + n]); f(['anH', 'foot'], J['an' + n]); f(['toe'], J['ball' + n]); } return p; };
/** 데이터에 담는 큰 뼈(세상 기준 회전) 순서 */
const MAIN = ['pel', 'chest', 'head', 'clavR', 'upR', 'foR', 'haR', 'clavL', 'upL', 'foL', 'haL', 'thR', 'snR', 'ftR', 'thL', 'snL', 'ftL'];
/** M = { pos:[x,y,z], q:{이름:Quaternion}, toeR, toeL, fingR, fingL } → out[뼈] = {p:Vector3, q:Quaternion} */
function makeRig(J) {
  const P = PIV(J), Q = () => new THREE.Quaternion(), V = () => new THREE.Vector3(), out = BONES.map(() => ({ p: V(), q: Q() })), o = Object.fromEntries(BONES.map((b, i) => [b, out[i]]));
  const B = Object.fromEntries(Object.entries(P).map(([k, v]) => [k, new THREE.Vector3(...v)])), rel = Q(), tw = Q(), sw = Q(), tmp = V(), one = Q(), ax = {}, X1 = new THREE.Vector3(1, 0, 0);
  for (const n of 'RL') { ax['up' + n] = new THREE.Vector3(...J['uA' + n]); ax['fo' + n] = new THREE.Vector3(...J['uF' + n]); ax['th' + n] = new THREE.Vector3(...J['uT' + n]); const h = J['hf' + n]; ax['fg' + n] = new THREE.Vector3(...h.Z).multiplyScalar(-SD[n]); }
  const put = (c, par, q) => { o[c].q.copy(q); tmp.copy(B[c]).sub(B[par]).applyQuaternion(o[par].q); o[c].p.copy(o[par].p).add(tmp); }, same = (c, p) => { o[c].p.copy(o[p].p); };
  /** parent 기준 child 의 비틀림(축 a)과 휘두름을 나눔 */
  const split = (qp, qc, a) => { rel.copy(qp).invert().multiply(qc); const d = rel.x * a.x + rel.y * a.y + rel.z * a.z; tw.set(a.x * d, a.y * d, a.z * d, rel.w); if (tw.lengthSq() < 1e-8) tw.identity(); tw.normalize(); if (tw.w < 0) tw.set(-tw.x, -tw.y, -tw.z, -tw.w); sw.copy(rel).multiply(rel.copy(tw).invert()); };
  const part = (dst, qp, k) => { dst.copy(qp).multiply(sw).multiply(rel.copy(one).slerp(tw, k)); };
  return (M) => {
    const q = M.q; o.pel.p.set(...M.pos); o.pel.q.copy(q.pel);
    put('spA', 'pel', rel.copy(q.pel).slerp(q.chest, 0.33)); put('spB', 'spA', rel.copy(q.pel).slerp(q.chest, 0.72)); put('chest', 'spB', q.chest);
    put('neck', 'chest', rel.copy(q.chest).slerp(q.head, 0.45)); put('head', 'neck', q.head);
    for (const n of 'RL') {
      put('clav' + n, 'chest', q['clav' + n]); put('up2' + n, 'clav' + n, q['up' + n]); for (const b of ['shH', 'up0', 'up1']) same(b + n, 'up2' + n);
      split(q['clav' + n], q['up' + n], ax['up' + n]); part(o['up0' + n].q, q['clav' + n], 0.12); part(o['up1' + n].q, q['clav' + n], 0.55); o['shH' + n].q.copy(q['clav' + n]).slerp(o['up0' + n].q, 0.5);
      put('fo0' + n, 'up2' + n, q['fo' + n]); for (const b of ['elH', 'fo1', 'fo2']) same(b + n, 'fo0' + n); o['elH' + n].q.copy(q['up' + n]).slerp(q['fo' + n], 0.5);
      split(q['fo' + n], q['ha' + n], ax['fo' + n]); part2(o['fo1' + n].q, q['fo' + n], 0.5); part2(o['fo2' + n].q, q['fo' + n], 0.95); put('hand' + n, 'fo0' + n, q['ha' + n]); same('wrH' + n, 'hand' + n); o['wrH' + n].q.copy(o['fo2' + n].q).slerp(q['ha' + n], 0.5);
      put('fing' + n, 'hand' + n, rel.copy(q['ha' + n]).multiply(tw.setFromAxisAngle(ax['fg' + n], M['fing' + n] || 0)));
      put('th2' + n, 'pel', q['th' + n]); for (const b of ['hipH', 'th0', 'th1']) same(b + n, 'th2' + n);
      split(q.pel, q['th' + n], ax['th' + n]); part(o['th0' + n].q, q.pel, 0.15); part(o['th1' + n].q, q.pel, 0.55); o['hipH' + n].q.copy(q.pel).slerp(o['th0' + n].q, 0.5);
      put('sh0' + n, 'th2' + n, q['sn' + n]); same('knH' + n, 'sh0' + n); o['knH' + n].q.copy(q['th' + n]).slerp(q['sn' + n], 0.5);
      put('foot' + n, 'sh0' + n, q['ft' + n]); same('anH' + n, 'foot' + n); o['anH' + n].q.copy(q['sn' + n]).slerp(q['ft' + n], 0.5);
      put('toe' + n, 'foot' + n, rel.copy(q['ft' + n]).multiply(tw.setFromAxisAngle(new3[n], M['toe' + n] || 0)));
    }
    return out;
  };
  /** 아래팔: 휘두름은 빼고 비틀림만 */
  function part2(dst, qp, k) { dst.copy(qp).multiply(rel.copy(one).slerp(tw, k)); }
}
const new3 = {}; // 발가락 굽힘 축(운동화 옆 방향)
function toeAxes(J) { for (const n of 'RL') { const t = J['toe' + n]; new3[n] = new THREE.Vector3(...unit(cross([0, 1, 0], t))); } }

/* 살이 뼈를 따라가는 정도(위치만으로 정하므로 겹친 옷·살이 늘 같이 움직임) */
const hats = (x, xs) => { const n = xs.length; if (x <= xs[0]) return [[0, 1]]; if (x >= xs[n - 1]) return [[n - 1, 1]]; let i = 0; while (x > xs[i + 1]) i++; const t = (x - xs[i]) / (xs[i + 1] - xs[i]); return [[i, 1 - t], [i + 1, t]]; };
function skinField(J, D) {
  const cache = {}; for (const n of 'RL') { cache[n] = { e: unit(add(J['uA' + n], J['uF' + n])), k: unit(add(J['uT' + n], J['uS' + n])) }; }
  const crt = J.skullBase[1];
  return (x, y, z, part) => {
    const w = new Map(), put = (b, v) => { if (v > 1e-4) { const i = BI[b]; w.set(i, (w.get(i) || 0) + v); } }, p = [x, y, z], n = x < 0 ? 'R' : 'L';
    if (part === 'leg') {
      const f = (y - J.pel[1]) / J.T; let rest = 1;
      for (const m of 'RL') {
        const s = SD[m], side = sstep(-0.014, 0.014, s * x); if (side <= 0) continue; const q = sub(p, J['hip' + m]), s1 = dot(q, J['uT' + m]), X = sstep(-0.060, 0.070, s1) * side; if (X <= 0) continue; rest -= X;
        const dk = dot(sub(p, J['kn' + m]), cache[m].k), da = p[1] - J['an' + m][1], a = 2 * min(X, 1 - X), b = X - a / 2; // a 반관절, b 허벅지
        put('hipH' + m, a); put('pel', X - a - b > 0 ? X - a - b : 0);
        const Y = sstep(-0.048, 0.044, dk), A = sstep(0.030, -0.022, da), kh = 2 * min(Y, 1 - Y), low = max(0, 2 * Y - 1), hi = max(0, 1 - 2 * Y);
        for (const [i, v] of hats(s1 / D.thigh, [0.28, 0.55, 0.80])) put('th' + i + m, b * hi * v); put('knH' + m, b * kh);
        const ah = 2 * min(A, 1 - A), al = max(0, 2 * A - 1), au = max(0, 1 - 2 * A); put('sh0' + m, b * low * au); put('anH' + m, b * low * ah); put('foot' + m, b * low * al);
      }
      if (rest > 0) for (const [i, v] of hats(f, [0.10, 0.34])) put(['pel', 'spA'][i], rest * v);
      return w;
    }
    // 윗몸·팔
    const q = sub(p, J['sh' + n]), s1 = dot(q, J['uA' + n]), dt = J.torsoF(x, y, z), dr = J.armD(n, x, y, z); let X = part === 'hand' ? 1 : sstep(-0.036, 0.052, s1) * sstep(-0.020, 0.022, dt - dr);
    if (dot(sub(p, J['el' + n]), cache[n].e) > -0.02) X = 1;
    const base = max(0, 1 - 2 * X), half = 2 * min(X, 1 - X), arm = max(0, 2 * X - 1); put('shH' + n, half);
    if (arm > 0) {
      const de = dot(sub(p, J['el' + n]), cache[n].e), dw = dot(sub(p, J['wr' + n]), J['uF' + n]), Y = sstep(-0.036, 0.034, de), Z = sstep(-0.020, 0.024, dw), eh = 2 * min(Y, 1 - Y), lo = max(0, 2 * Y - 1), hi = max(0, 1 - 2 * Y);
      for (const [i, v] of hats(s1 / D.armU, [0.28, 0.55, 0.80])) put('up' + i + n, arm * hi * v); put('elH' + n, arm * eh);
      const wh = 2 * min(Z, 1 - Z), wl = max(0, 2 * Z - 1), wu = max(0, 1 - 2 * Z), t2 = dot(sub(p, J['el' + n]), J['uF' + n]) / D.foreA;
      for (const [i, v] of hats(t2, [0.2, 0.55, 0.88])) put('fo' + i + n, arm * lo * wu * v); put('wrH' + n, arm * lo * wh);
      let fg = 0; if (part === 'hand') { const h = J['hf' + n], c = sub(p, J['wr' + n]), hx = dot(c, h.X) / D.hand, hz = dot(c, h.Z) / D.hand; fg = sstep(0.36, 0.68, hx) * (1 - sstep(0.19, 0.27, hz) * sstep(0.66, 0.5, hx)); }
      put('hand' + n, arm * lo * wl * (1 - fg)); put('fing' + n, arm * lo * wl * fg);
    }
    if (base > 0) {
      const f = (y - J.pel[1]) / J.T, nk = sstep(J.nb[1] - 0.022, crt + 0.020, y - 0.35 * max(0, z)) * sstep(0.075, 0.045, abs(x)), nh = 2 * min(nk, 1 - nk), hd = max(0, 2 * nk - 1), bd = max(0, 1 - 2 * nk) * base;
      put('neck', base * nh); put('head', base * hd);
      const c = 0.92 * sstep(0.022, 0.090, abs(x)) * sstep(0.60, 0.90, f); put('clav' + n, bd * c); for (const [i, v] of hats(f, [0.08, 0.34, 0.58, 0.80])) put(['pel', 'spA', 'spB', 'chest'][i], bd * (1 - c) * v);
    }
    return w;
  };
}
/** 그물에 뼈 번호와 비율을 붙임 */
function skinTo(g, W, part, shift) {
  const si = new Uint16Array(g.n * 4), sw = new Float32Array(g.n * 4);
  for (let i = 0; i < g.n; i++) { const w = typeof W === 'function' ? W(g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2], part, i) : W, e = [...w].sort((a, b) => b[1] - a[1]).slice(0, 4); let s = 0; for (const [, v] of e) s += v; e.forEach(([b, v], k) => { si[i * 4 + k] = b; sw[i * 4 + k] = v / s; }); }
  g.si = si; g.sw = sw; return g;
}

/* ───────────── 9. 운동화 (단위 m, 바닥 y=0, 발목이 원점 위, z = 발끝) ───────────── */
function trainer(cell) {
  const zs = [-0.030, 0.006, 0.050, 0.088, 0.122], foot = tube([[0, 0.043, zs[0]], [0, 0.043, zs[1]], [0, 0.038, zs[2]], [0, 0.0325, zs[3]], [0, 0.029, zs[4]]], [0.0262, 0.0265, 0.0290, 0.0305, 0.0240], 14);
  const shaft = tube([[0, 0.045, -0.018], [0, 0.074, -0.012], [0, 0.108, -0.006]], [0.0290, 0.0300, 0.0330], 8), ins = cap([0, 0.074, 0.012], [0, 0.046, 0.062], 0.0225, 0.0205), collar = curve1([[-0.06, 0.092], [-0.036, 0.090], [-0.008, 0.076], [0.014, 0.080], [0.034, 0.096], [0.06, 0.10]]);
  const f = (x, y, z) => { let d = smin(smin(foot(x, y, z), shaft(x, y, z), 0.020), ins(x, y, z), 0.016); d = smax(d, (y - collar(z)) * 0.8, 0.006); return smax(d, 0.0145 - y, 0.004); };
  const upper = polygonise(f, [-0.044, 0.008, -0.068], [0.044, 0.106, 0.156], cell, { relax: 3 });
  // 밑창: 발 모양을 조금 넓힌 판을 층층이
  const plan = tube([[0, 0, zs[0]], [0, 0, zs[1]], [0, 0, zs[2]], [0, 0, zs[3]], [0, 0, zs[4]]], [0.0272, 0.0258, 0.0278, 0.0318, 0.0260], 14), dirs = [], NU = 44;
  for (let i = 0; i < NU; i++) { const a = i / NU * TAU, dx = sin(a) * 0.030, dz = cos(a) * 0.088; let k = 1.5; for (let j = 0; j < 50; j++) { const d = plan(dx * k, 0, 0.046 + dz * k); if (d < 0.0001) break; k -= d * 9; } dirs.push([dx * k, 0.046 + dz * k]); }
  const topY = (z) => 0.0250 - 0.0050 * sstep(-0.02, 0.09, z) + 0.0035 * sstep(0.115, 0.148, z), rise = (z) => 0.0055 * pow(clamp((z - 0.108) / 0.04), 1.6) + 0.0025 * pow(clamp((-0.040 - z) / 0.018), 1.5);
  const ring = (rows) => sheet((u, v) => { const [x, z] = dirs[Math.round(u * NU) % NU], [k, h] = rows[Math.round(v * (rows.length - 1))], q = 0.046; return [x * k, mix(rise(z), topY(z), h), q + (z - q) * (1 - (1 - k) * 0.35)]; }, NU, rows.length - 1, { wrapU: true });
  const out = ring([[0.0, 0], [0.90, 0], [1.0, 0.10], [1.02, 0.30]]), stripe = ring([[1.02, 0.30], [1.035, 0.45], [1.02, 0.60]]), mid = ring([[1.02, 0.60], [1.02, 0.86], [0.96, 1.02], [0.80, 1.10]]);
  // 끈: 발등에서 발목 앞까지 엇갈려 묶음
  const rows = [], nr = 6; for (let i = 0; i < nr; i++) { const t = i / (nr - 1); rows.push([spline([[0, 0.030, 0.088], [0, 0.042, 0.060], [0, 0.056, 0.036], [0, 0.074, 0.016]], t), unit(mix3([0, 1, 0.35], [0, 0.72, 0.9], t))]); }
  const on = (i, x, off) => { const [ax, dn] = rows[i]; let r = 0.06; const b = add(ax, [1, 0, 0], x); for (let k = 0; k < 40; k++) { const d = f(...add(b, dn, r)); if (d < 0.0002) break; r -= d * 0.75; if (r < -0.02) break; } return add(b, dn, r + off); }, lw = 0.0125, laces = [];
  for (let i = 0; i < nr; i++) laces.push(lock((t) => { const x = mix(-lw, lw, t); return on(i, x, 0.0012 + 0.0008 * sin(t * PI)); }, () => [0.0028, 0.0017], () => rows[i][1], 6, 6));
  for (let i = 0; i < nr - 1; i++) for (const q of [-1, 1]) laces.push(lock((t) => add(mix3(on(i, q * lw, 0.0016), on(i + 1, -q * lw, 0.0016), t), rows[i][1], 0.0045 * sin(t * PI)), () => [0.0024, 0.0016], () => rows[i][1], 5, 5));
  { const p = on(nr - 1, 0, 0.004), dn = rows[nr - 1][1], u = unit(cross([1, 0, 0], dn)); for (const q of [-1, 1]) { laces.push(lock((t) => { const a = t * TAU; return add(add(add(p, [1, 0, 0], q * 0.0115 * (1 - cos(a))), u, 0.0070 * sin(a) + 0.002 * (1 - cos(a))), dn, 0.0035 * sin(a / 2)); }, () => [0.0021, 0.0016], () => dn, 14, 5)); laces.push(lock([p, add(add(p, [q * 0.010, 0, 0]), u, 0.008), add(add(add(p, [q * 0.0165, 0, 0]), u, 0.020), dn, -0.004)], () => [0.0019, 0.0014], () => dn, 6, 5)); } laces.push(ballGeom(add(p, dn, 0.001), [0.0045, 0.0038, 0.0040], 8, 6)); }
  // 봉제선: 앞코와 끈 자리
  const onS = (p, d) => { let r = 0.07; for (let k = 0; k < 50; k++) { const e = f(...add(p, d, r)); if (e < 0.0002 || r < 0) break; r -= e * 0.75; } return add(p, d, r + 0.0003); }, lines = [];
  lines.push(lock((t) => { const a = mix(-1.45, 1.45, t); return onS([0, 0.022, 0.108 - 0.012 * cos(a)], unit([sin(a), max(0.03, cos(a)) * 0.95, -0.10 * cos(a)])); }, () => [0.0010, 0.0006], (p) => unit(sub(p, [0, 0.02, 0.1])), 22, 4));
  for (const q of [-1, 1]) lines.push(lock((t) => { const k = t * (nr - 1), i = min(floor(k), nr - 2); return mix3(on(i, q * 0.0178, 0.0003), on(i + 1, q * 0.0178, 0.0003), k - i); }, () => [0.0010, 0.0006], () => [0, 0.6, 1], 14, 4));
  // 뒤꿈치 색 고리
  const tab = lock((t) => { const p = [0, mix(0.056, 0.084, t), -0.03]; return add(onS(p, [0, 0, -1]), [0, 0, 0.0006]); }, () => [0.0052, 0.0020], () => [0, 0, -1], 8, 6);
  return { f, upper, out, stripe, mid, laces: merge(laces), lines: merge(lines), tab };
}

/* ───────────── 10. 몸과 옷 ───────────── */
/** 부피 함수들(그물 없이도 쓰임) */
function bodyField(D) {
  const J = bindPose(D), W = D.widths, LUT = 80, tab = (k) => { const c = curve1(W.map((r) => [r[0], r[k]])), a = new Float64Array(LUT + 2); for (let i = 0; i <= LUT + 1; i++) a[i] = c(mix(-0.4, 1.2, i / LUT)); return (f) => { const q = clamp((f + 0.4) / 1.6) * LUT, i = floor(q); return a[i] + (a[i + 1] - a[i]) * (q - i); }; }, wa = tab(1), wb = tab(2), T = D.torso, tc = J.tc, m3 = mix3;
  J.ab = (f) => [wa(f), wb(f)];
  const torso = (x, y, z) => { const o = tc(x, y, z), f = o[0], a = wa(f), b = wb(f), u = o[1] / a, w = o[2] / b, k0 = sqrt(u * u + w * w), k1 = sqrt((u * u) / (a * a) + (w * w) / (b * b)); const d = k1 < 1e-9 ? -min(a, b) : (k0 * (k0 - 1)) / k1; return f > 1 ? smax(d, (f - 1) * T, 0.04) : f < -0.12 ? smax(d, (-0.12 - f) * T, 0.05) : d; };
  const R = D.rArm, L = D.rLeg, arm = {}, leg = {}, ex = {};
  for (const n of 'RL') { const a = J['sh' + n], e = J['el' + n], w = J['wr' + n]; arm[n] = tube([a, m3(a, e, 0.5), e, m3(e, w, 0.45), w, add(w, J['hd' + n], 0.012)], [R[0], R[1], R[2], R[3], R[4], R[4]], 14); }
  const shl = [-1, 1].map((q) => cap(J.at(0.985, q * D.trap[0], -0.004), add(J[q < 0 ? 'shR' : 'shL'], [1, 0, 0], -q * 0.006), D.trap[1], R[0] * 0.95));
  const nk = tube([J.at(0.9), J.nb, mix3(J.nb, J.skullBase, 0.6), add(J.skullBase, [0, 1, 0], 0.17 * D.hs)], [D.rNeck * 1.3, D.rNeck * 1.12, D.rNeck, D.rNeck], 8);
  const bust = [-1, 1].map((q) => ell(J.at(0.70, q * 0.034, wb(0.7) * 0.55), [0.036, 0.034, 0.036 * D.bust]));
  const near = (p, c, r) => sstep(r * 1.9, r * 0.8, hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]));
  J.torsoF = torso; J.armD = (n, x, y, z) => arm[n](x, y, z);
  J.topF = (x, y, z) => {
    let d = smin(torso(x, y, z), min(bust[0](x, y, z), bust[1](x, y, z)), 0.05); d = smin(d, smin(shl[0](x, y, z), shl[1](x, y, z), 0.02), 0.045);
    const p = [x, y, z]; d = smin(d, arm.R(x, y, z), 0.004 + 0.040 * near(p, J.shR, 0.075)); d = smin(d, arm.L(x, y, z), 0.004 + 0.040 * near(p, J.shL, 0.075)); return smin(d, nk(x, y, z), 0.03) - 0.0008;
  };
  J.armT = (n, x, y, z) => { const p = [x, y, z], a = J['sh' + n], e = J['el' + n], w = J['wr' + n], u1 = sub(e, a), u2 = sub(w, e), t1 = dot(sub(p, a), u1) / dot(u1, u1), t2 = dot(sub(p, e), u2) / dot(u2, u2); const d1 = len(sub(p, add(a, u1, clamp(t1)))), d2 = len(sub(p, add(e, u2, clamp(t2)))); return d1 < d2 ? min(t1, 1) : 1 + max(t2, 0); };
  J.beyond = (t) => (x, y, z) => { const n = x < 0 ? 'R' : 'L', d = arm[n](x, y, z); return max((t - J.armT(n, x, y, z)) * 0.17, d - torso(x, y, z) - 0.004); };
  for (const n of 'RL') { const a = J['hip' + n], k = J['kn' + n], b = J['an' + n], fr = [0, 0, 1], end = add(b, [0, -1, 0.10], 0.028); leg[n] = tube([a, m3(a, k, 0.5), k, m3(k, b, 0.33), m3(k, b, 0.72), b, end], [...L, L[5] * 0.98], 21); ex[n] = [cap(add(m3(k, b, 0.16), fr, -0.011), add(m3(k, b, 0.48), fr, -0.010), L[3] * 0.84, L[3] * 0.62), cap(add(m3(a, k, 0.3), fr, 0.008), add(k, fr, 0.006), L[1] * 0.88, L[2] * 0.86)]; }
  const but = [-1, 1].map((q) => ell(J.at(0, q * D.hipX * 0.8, -wb(0) * 0.36), [L[0] * 0.94, L[0], L[0] * 0.88])), one = (n, x, y, z) => smin(smin(leg[n](x, y, z), ex[n][0](x, y, z), 0.035), ex[n][1](x, y, z), 0.035);
  J.legF = (x, y, z) => { const a = one('R', x, y, z), b = one('L', x, y, z), nr = near([x, y, z], J.pel, 0.11); const p = smin(torso(x, y, z), smin(but[0](x, y, z), but[1](x, y, z), 0.03), 0.04); return smin(smin(a, p, 0.004 + 0.03 * nr), smin(b, p, 0.004 + 0.03 * nr), 0.003 + 0.01 * nr); };
  J.legT = (x, y, z) => { const n = x < 0 ? 'R' : 'L', p = [x, y, z], a = J['hip' + n], k = J['kn' + n], b = J['an' + n], u1 = sub(k, a), u2 = sub(b, k), t1 = dot(sub(p, a), u1) / dot(u1, u1), t2 = dot(sub(p, k), u2) / dot(u2, u2), first = len(sub(p, add(a, u1, clamp(t1)))) < len(sub(p, add(k, u2, clamp(t2)))); return [n, first ? min(t1, 1) : 1 + max(t2, 0)]; };
  J.hipSide = (q) => but[q < 0 ? 0 : 1];
  return J;
}
/** 치마 허리선(몸통 둘레 각도 → 높이)과 기본 모양: sin/cos 방향으로 벌어짐 */
const SK = { nu: 48, nv: 9, NU: 132, NV: 14, f: (th) => 0.34 - 0.07 * cos(th), len: (th) => 0.196 + 0.098 * (1 - cos(th)) / 2 };
const waistRing = (J, nu) => { const r = []; for (let i = 0; i < nu; i++) { const th = i / nu * TAU, f = SK.f(th), [a, b] = J.ab(f), d = [sin(th), 0, cos(th)]; let q = J.at(f, d[0] * (a + 0.004), d[2] * (b + 0.004)); r.push(q); } return r; };

function buildBody(put, D) {
  const J = bodyField(D), T = D.torso, tc = J.tc, h = 0.0107, W = skinField(J, D), R = D.rArm, L = D.rLeg, [wa, wb] = [(f) => J.ab(f)[0], (f) => J.ab(f)[1]];
  const tuck = (x, y, z) => { const f = tc(x, y, z)[0], w = SK.f(atan2(x, z)); return 0.0042 * sstep(w - 0.01, w - 0.07, f) * sstep(-0.10, 0.02, f); }; // 치마 속 몸은 아주 조금 안으로
  const topG = (x, y, z) => max(J.topF(x, y, z) + tuck(x, y, z), (0.16 - tc(x, y, z)[0]) * T);
  const bound = (ps, r) => { const lo = [9, 9, 9], hi = [-9, -9, -9]; for (const p of ps) for (let c = 0; c < 3; c++) { lo[c] = min(lo[c], p[c] - r); hi[c] = max(hi[c], p[c] + r); } return [lo, hi]; };
  let [lo, hi] = bound([J.wrR, J.wrL, J.at(0.14), J.skullBase], 0.05); lo[2] = min(lo[2], -0.10); hi[2] = max(hi[2], 0.12); let top = polygonise(topG, lo, hi, h, { slack: 1.8 });
  [lo, hi] = bound([J.anR, J.anL, J.at(0.24)], 0.05); lo[0] = min(lo[0], -0.13); hi[0] = max(hi[0], 0.13); lo[2] = min(lo[2], -0.13); hi[2] = max(hi[2], 0.12); let legs = polygonise((x, y, z) => max(J.legF(x, y, z) + tuck(x, y, z), (tc(x, y, z)[0] - 0.22) * T), lo, hi, 0.0122, { slack: 1.8 });
  const occ = occluder([[J.hipR, J.knR, L[0] * 0.8, L[2] * 0.8], [J.hipL, J.knL, L[0] * 0.8, L[2] * 0.8], [add(J.headC, [0, 1, 0], -0.12 * D.hs), add(J.headC, [0, 1, 0], 0.1 * D.hs), 0.33 * D.hs], ...[0.05, 0.4, 0.8].map((f) => { const a = wa(f), b = wb(f); return [J.at(f, -(a - b)), J.at(f, a - b), b * 0.9]; })]);
  setCol(top, BLUE); setCol(legs, T_SKIN(SKIN, 0.97));
  const g = (x, y, z) => { const f = tc(x, y, z)[0], n = x < 0 ? 'R' : 'L', a = J.armD(n, x, y, z), d = J.torsoF(x, y, z), k = a < d ? sstep(0.25, 1.85, J.armT(n, x, y, z)) : (1 - sstep(0.95, 0.30, f)) * 0.12; return mix3(hex('#5fa9e0'), hex(WHITE), k); };
  for (const [fn, lv, cs] of [[() => -1, [0], [g, null]], [fLine(J, (th) => 0.80 - 0.07 * exp(-((th / 0.30) ** 2)) + 0.02 * cos(th * 2)), [-0.0001, 0.0038], [T_SKIN(SKIN, 0.98), WHITE, null]], [(x, y, z) => { const o = tc(x, y, z), ax = abs(o[1]); return max((0.795 - o[0]) * T, ax - 0.088); }, [0], [null, null]], [J.beyond(0.10), [0], [g, null]], [highNeck(J, 0.018), [0, 0.0055], [SKIN, WHITE, null]]]) top = cut(top, fn, lv, cs);
  legs = cut(legs, brief(J, 0.60), [0, 0.0025], [hex(BLUE), hex('#d6ecfb'), null]);
  const tint = [0.42, 0.55, 0.40]; shadeAO(top, occ, tint, 0.6); shadeAO(legs, occ, tint, 0.5);
  put(skinTo(top, W, 'top'), 'top'); put(skinTo(legs, W, 'leg'), 'legs');
  const H = handGeom({ cell: 0.036, wr: 0.15, fr: 1.06, fl: 1.04 }), hands = merge(['R', 'L'].map((n) => { const F = J['hf' + n]; return place(H, J['wr' + n], F.X, F.Y, F.Z, D.hand); })), sk = hex(SKIN); for (let i = 0; i < hands.n * 3; i++) hands.col[i] *= sk[i % 3];
  put(skinTo(hands, W, 'hand'), 'hands', { ink: 0.5 });
  // 운동화
  const S = trainer(0.0082), parts = { upper: [], out: [], mid: [], lines: [] };
  for (const n of 'RL') {
    const Z = J['toe' + n], X = cross([0, 1, 0], Z), O = [J['an' + n][0], 0, J['an' + n][2]], c = n === 'R' ? '#f28322' : '#35a552', wf = (x, y, z) => { const t = dot(sub([x, y, z], J['ball' + n]), Z), k = sstep(-0.022, 0.020, t); return new Map([[BI['foot' + n], 1 - k], [BI['toe' + n], k]]); }, pl = (q) => skinTo(place(q, O, X, [0, 1, 0], Z), wf);
    { const u = setCol(pl(S.upper), '#fffdf8'); paint(u, (x, y, z, a, b) => { const k = sstep(0.45, 0.8, b) * sstep(0.064, 0.074, y) * sstep(0.030, 0.012, dot(sub([x, y, z], O), Z)); return [1 - 0.20 * k, 1 - 0.23 * k, 1 - 0.16 * k]; }); parts.upper.push(u); } parts.out.push(setCol(pl(S.out), '#e9ded0')); parts.out.push(setCol(pl(S.stripe), c)); parts.mid.push(setCol(pl(S.mid), '#ffffff')); parts.lines.push(setCol(pl(S.laces), c), setCol(pl(S.tab), c), setCol(pl(S.lines), '#b9b2bd'));
  }
  put(merge(parts.upper), 'shoes', { ink: 0.8 }); put(merge([...parts.out, ...parts.mid]), 'soles', { ink: 0.6 }); put(merge(parts.lines), 'laces', { ink: 0 });
  // 반짝이
  const surf = (p, d, F, off) => { let r = 0.12; for (let i = 0; i < 50; i++) { const e = F(...add(p, d, r)); if (e < 0.0004) break; r -= e * 0.75; } return add(p, d, r + off); };
  J.nTop = (p) => { const e = 0.003, F = J.topF, d = F(...p); return unit([F(p[0] + e, p[1], p[2]) - d, F(p[0], p[1] + e, p[2]) - d, F(p[0], p[1], p[2] + e) - d]); };
  J.on = (f, th, off = 0) => surf(J.at(f), [sin(th), 0, cos(th)], J.topF, off);
  J.onArm = (n, t, a, off = 0) => { const s = J['sh' + n], e = J['el' + n], w = J['wr' + n], c = t < 1 ? mix3(s, e, t) : mix3(e, w, t - 1), ax = unit(t < 1 ? sub(e, s) : sub(w, e)); let u = [0, 1, 0]; u = unit(add(u, ax, -dot(u, ax))); const v = cross(ax, u), d = add(mul(u, cos(a)), v, sin(a)); let r = 0.07; for (let i = 0; i < 40; i++) { const q = J.armD(n, ...add(c, d, r)); if (q < 0.0004) break; r -= q * 0.8; } return [add(c, d, r + off), d]; };
  const silver = ['#ffffff', '#e4f4ff', '#bfe3fb'];
  const gw = (l) => skinTo(l, (x, y, z, p, i) => { const k = floor(i / gem.n) * gem.n * 3; return W(l.pos[k], l.pos[k + 1], l.pos[k + 2], 'top'); });
  put(gw(scatter(J, 60, 3, (Rn) => { const th = (Rn() - 0.5) * 6.2; return [0.80 - 0.07 * exp(-((th / 0.30) ** 2)) + 0.02 * cos(th * 2) - pow(Rn(), 2.2) * 0.30, th]; }, silver, 0.0042)), 'gems', { ink: 0 }); put(gw(armGems(J, 30, 8, 0.15, 1.2, silver, 0.0036)), 'gems', { ink: 0 });
  J.W = W; return J;
}

/* ───────────── 11. 머리·머리카락 (머리 높이 = 1 인 좌표) ───────────── */
function skull(o) {
  const w = o.w ?? 1, jw = o.jaw ?? 1, ch = o.chin ?? 0, cr = ell([0, 0.085, -0.04], [0.402 * w, 0.405, 0.405]), fa = ell([0, -0.12 + ch * 0.4, 0.04], [0.320 * jw, 0.335 - ch * 0.3, 0.320]), chk = ell([0.158 * jw, -0.180 + (o.cheekY ?? 0), 0.13], [0.150 * (o.cheek ?? 1), 0.135 * (o.cheek ?? 1), 0.140]), cn = ell([0, -0.385 + ch, 0.226], [(o.chinW ?? 0.075), 0.060, 0.070]), jb = o.square ? ell([0.20 * jw, -0.30 + ch, 0.03], [0.10, 0.09, 0.14]) : null, k = o.k ?? 0.14;
  return (x, y, z) => { const ax = abs(x); let d = smin(cr(x, y, z), fa(x, y, z), k); d = smin(d, chk(ax, y, z), k * 0.8); if (jb) d = smin(d, jb(ax, y, z), 0.12); return smin(d, cn(ax, y, z), k); };
}
/** 돌돌 감은 똥머리. N = 튀어나온 방향 */
function bun(c, N, R, o = {}) {
  const X = unit(cross(abs(N[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], N)), Y = cross(N, X), h = o.h ?? 0.8, tn = o.turns ?? 2.4, at = (a, q) => add(add(add(c, X, cos(a) * sin(q) * R), Y, sin(a) * sin(q) * R), N, cos(q) * R * h), parts = [];
  parts.push(place(ballGeom([0, 0, 0], [R * 0.93, R * h * 0.93, R * 0.93], o.seg ? 10 : 18, o.seg ? 6 : 10), c, X, N, mul(Y, -1)));
  parts.push(lock((t) => { const q = mix(1.75, 0.16, t); return at(t * tn * TAU + (o.a0 ?? 0), q); }, (t) => { const w = R * (o.w ?? 0.36) * (0.55 + 0.45 * sin(PI * clamp(t * 1.05))) * (1 - 0.5 * t); return [w, R * 0.13]; }, (p) => unit(sub(p, add(c, N, -R * 0.1))), o.seg ?? 54, 6));
  return merge(parts);
}

function buildHead(H, J, D, F, Hr, addH) {
  const hs = D.hs, base = skull(F.skull || {}), skin = D.skin, gl = toF(J.Fh, [0, -1, 0]), toW = (p) => add(J.headC, inF(J.Fh, p, hs)), wD = (d) => toF(J.Fh, d);
  const ns = F.nose || {}, nA = ell([0, ns.y ?? -0.165, ns.z ?? 0.384], [(ns.w ?? 0.024) * 1.15, (ns.h ?? 0.022) * 1.2, (ns.d ?? 0.034) * 1.15]), nB = cap([0, 0.005, 0.330], [0, (ns.y ?? -0.165) + 0.012, (ns.z ?? 0.384) + 0.006], 0.012, 0.019);
  const er = F.ear ?? 1, earA = ell([0.405, -0.075, -0.045], [0.040, 0.100 * er, 0.068 * er]), earB = ell([0.446, -0.070, -0.022], [0.026, 0.064 * er, 0.040 * er]), eX = (F.skull?.w ?? 1) - 1;
  const full = (x, y, z) => { const ax = abs(x), ex = ax - z * 0.22 - eX * 0.36; let d = smin(base(x, y, z), smin(nA(x, y, z), nB(x, y, z), 0.03), 0.035); if (z > 0.2) { const lip = hypot(x * 0.55, (y - (F.lipY ?? -0.262)) * 1.4, z - 0.326) - 0.047; d = smin(d, lip, 0.05); } return smin(d, smax(earA(ex, y, z), -earB(ex, y, z), 0.018), 0.025); };
  const sk = polygonise(full, [-0.54, -0.55, -0.5], [0.54, 0.53, 0.50], 0.0300, { relax: 3, nEps: 0.6 }); mapUV(sk, (x, y, z) => faceUV(x, z < 0 ? -0.61 : y));
  sk.col = new Float32Array(sk.n * 3).fill(1); paint(sk, (x, y, z) => { const e = sstep(0.012, -0.004, earB(abs(x) - z * 0.22 - eX * 0.36, y, z) - 0.008) * 0.22, u = sstep(-0.30, -0.44, y) * sstep(0.30, 0.0, z) * 0.12; return [1 - u * 0.6, 1 - e - u, 1 - e - u * 0.8]; });
  const TX = FACES.map((q) => faceTex(skin, (c) => F.draw(c, q))), fm = addH(sk, 'headSkin', { tex: TX[0], mat: 'face' });
  // 귀 안쪽 선
  const surfOut = (y, z, s) => { let x = 0.62; for (let i = 0; i < 50; i++) { const d = full(s * x, y, z); if (d < 0.001) break; x -= d * 0.7; } return s * x; };
  addH(setCol(merge([-1, 1].flatMap((s) => [lock((t) => { const a = mix(-0.7, 3.7, t), y = -0.066 + sin(a) * 0.062 * er, z = -0.040 + cos(a) * 0.036 * er; return [surfOut(y, z, s) + s * 0.002, y, z]; }, (t) => [0.0058 * sin(PI * clamp(0.1 + t * 0.85)), 0.004], () => [s, 0, 0.2], 16, 5), lock((t) => { const y = -0.05 - t * 0.055 * er, z = -0.045 + 0.016 * sin(t * 3); return [surfOut(y, z, s) + s * 0.002, y, z]; }, (t) => [0.005 * sin(PI * clamp(0.15 + t * 0.8)), 0.004], () => [s, 0, 0.2], 7, 5)])), D.inkSoft), 'earLine', { ink: 0 });

  /* 머리카락 덮개 */
  const o = Hr, hl = curve1(o.line), K = o.K || [0, 0.1, -0.44], C = [0, 0.05, -0.05], A = unit(sub(K, C)), E1 = unit(cross(A, [1, 0, 0])), E2 = cross(A, E1), th = o.thick ?? 0.035, vol = o.volume ?? 0.012;
  const phi = (x, y, z) => { const p = [x - C[0], y - C[1], z - C[2]]; return [atan2(dot(p, E2), dot(p, E1)), dot(p, A) / (len(p) || 1)]; };
  const ang = (x, z) => abs(atan2(x, z + 0.03)) / RAD, smooth = (x, y, z) => { let t = mix(-0.03, th, sstep(-0.04, o.ramp ?? 0.10, y - hl(ang(x, z)))); if (y > 0) t += vol * sstep(0.05, 0.4, y); if (o.vol) t += o.vol(x, y, z); return base(x, y, z) - t; };
  const hd = o.shape ? (x, y, z) => o.shape(smooth(x, y, z), x, y, z, base) : smooth, bx = o.box || [[-0.54, -0.44, -0.58], [0.54, 0.64, 0.50]];
  const cp = polygonise(hd, bx[0], bx[1], 0.0345, { relax: 2, slack: 1.9 });
  { const keep = [], b = new Uint8Array(cp.n); for (let i = 0; i < cp.n; i++) b[i] = base(cp.pos[i * 3], cp.pos[i * 3 + 1], cp.pos[i * 3 + 2]) < -0.012 ? 1 : 0; for (let i = 0; i < cp.idx.length; i += 3) if (!(b[cp.idx[i]] && b[cp.idx[i + 1]] && b[cp.idx[i + 2]])) keep.push(cp.idx[i], cp.idx[i + 1], cp.idx[i + 2]); cp.idx = keep; }
  mapUV(cp, o.uv || ((x, y, z) => { const [a, c] = phi(x, y, z); return [(a / TAU + 0.5) * 5, c]; }));
  if (!o.uv) { const P = Array.from(cp.pos), N = Array.from(cp.nor), U = Array.from(cp.uv), I = cp.idx, m = new Map(); for (let i = 0; i < I.length; i += 3) { const us = [0, 1, 2].map((q) => U[I[i + q] * 2]); if (max(...us) - min(...us) > 2.5) for (let q = 0; q < 3; q++) if (us[q] < 2.5) { const v = I[i + q]; if (!m.has(v)) { m.set(v, P.length / 3); P.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); N.push(N[v * 3], N[v * 3 + 1], N[v * 3 + 2]); U.push(U[v * 2] + 5, U[v * 2 + 1]); } I[i + q] = m.get(v); } } cp.pos = new Float32Array(P); cp.nor = new Float32Array(N); cp.uv = new Float32Array(U); cp.n = P.length / 3; }
  const surf = (a, y, off = 0) => { const sx = sin(a * RAD), sz = cos(a * RAD); let r = 0.95; for (let i = 0; i < 60; i++) { const d = smooth(sx * r, y, -0.03 + sz * r) - off; if (d < 0.0008) break; r -= d * 0.75; if (r < 0.01) break; } return [sx * r, y, -0.03 + sz * r]; };
  const ray = (d, off = 0) => { d = unit(d); let r = 1; for (let i = 0; i < 60; i++) { const q = hd(d[0] * r, d[1] * r, d[2] * r) - off; if (q < 0.0008) break; r -= q * 0.75; } return mul(d, r); };
  const nrm = (p) => { const e = 0.01, [x, y, z] = p, q = hd(x, y, z); return unit([hd(x + e, y, z) - q, hd(x, y + e, z) - q, hd(x, y, z + e) - q]); };
  const strand = (b) => lock((t) => { const p = surf(spline(b.a, t), spline(b.y, t), (b.off ?? 0.012) * mix(-0.6, 1, sstep(0, 0.3, t)) * (b.bulge ? 1 + b.bulge * sin(t * PI) : 1)); return b.out ? add(p, [sin(b.a[b.a.length - 1] * RAD), 0, cos(b.a[b.a.length - 1] * RAD)], b.out * t * t) : p; }, (t) => { const q = (b.root ?? 0.55) + (1 - (b.root ?? 0.55)) * sstep(0, 0.35, t), e = pow(max(1 - pow(t, b.sharp ?? 2.6), 0), 0.8); return [b.w * q * e + 0.0008, b.h * q * (0.25 + 0.75 * e) + 0.0004]; }, nrm, b.seg ?? 14, 7);
  /** 중력으로 늘어지는 길. d0 처음 방향(머리 기준), wind 는 세상 기준 바람 */
  const hang = (p0, d0, L, { n = 12, stiff = 0.6, wind = [0, 0, 0], r = 0.05, body = true } = {}) => { let p = p0.slice(), d = unit(d0); const g = unit(add(gl, wD(wind))), st = L / n, out = [p]; const col = (q) => { let v = hd(...q) - r; if (body) v = min(v, J.topF(...toW(q)) / hs - r); return v; };
    for (let i = 0; i < n; i++) { d = unit(add(mul(d, stiff), g, 1 - stiff)); let q = add(p, d, st); for (let k = 0; k < 8; k++) { const v = col(q); if (v > 0) break; const e = 0.01, N = unit([col([q[0] + e, q[1], q[2]]) - v, col([q[0], q[1] + e, q[2]]) - v, col([q[0], q[1], q[2] + e]) - v]); q = add(q, N, min(-v, 0.05)); } d = unit(sub(q, p)); p = add(p, d, st); out.push(p); } return out; };
  const colr = (g, f = 1, h = o.color) => { const c = hex(h); g.col = new Float32Array(g.n * 3); for (let i = 0; i < g.n; i++) { const d = f * mix(o.low ?? 0.86, 1.04, sstep(-0.35, 0.40, g.pos[i * 3 + 1])); for (let k = 0; k < 3; k++) g.col[i * 3 + k] = c[k] * d; } return g; };
  colr(cp); if (o.capCuts) { const uvs = o.capCuts; for (const f of uvs) paint(cp, f); }
  addH(cp, 'hairCap', { mat: 'hair' });
  if (o.bangs && o.bangs.length) addH(colr(merge(o.bangs.map(strand))), 'bangs', { mat: 'hair' });
  const kit = { surf, ray, nrm, hang, colr, toW, wD, gl, hd, strand, hs, add: (g, n, op = {}) => addH(op.keep ? g : colr(g, op.f ?? 1, op.color), n, { mat: 'hair', ...op }), deco: (g, col, n, op = {}) => addH(col ? setCol(g, col) : g, n, { mat: 'headCloth', ...op }) };
  if (o.style) o.style(kit);
  return { fm, TX };
}

/* ───────────── 12. 얼굴 그리기 도구 (머리 좌표, y 위쪽) ───────────── */
const INK = '#4b3040';
const stroke = (c, pts, w, col = INK) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); pts.forEach((p, i) => (i ? (p.length === 6 ? c.bezierCurveTo(...p) : p.length === 4 ? c.quadraticCurveTo(...p) : c.lineTo(...p)) : c.moveTo(...p))); c.stroke(); };
/** 가운데가 굵고 끝이 가는 붓선 */
function brush(c, pts, w, col = INK, bias = 0.5) { const n = 22, P = []; for (let i = 0; i <= n; i++) P.push(spline(pts, i / n)); const L = [], R = []; for (let i = 0; i <= n; i++) { const a = P[max(i - 1, 0)], b = P[min(i + 1, n)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1, t = i / n, k = w * 0.5 * (0.22 + 0.78 * pow(sin(PI * pow(t, Math.log(0.5) / Math.log(bias))), 0.7)); L.push([P[i][0] - (b[1] - a[1]) / l * k, P[i][1] + (b[0] - a[0]) / l * k]); R.push([P[i][0] + (b[1] - a[1]) / l * k, P[i][1] - (b[0] - a[0]) / l * k]); } c.fillStyle = col; c.beginPath(); [...L, ...R.reverse()].forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.closePath(); c.fill(); }
const both = (fn) => { fn(-1); fn(1); };
/** 눈 하나. +x 가 바깥쪽 */
function drawEye(c, s, e, closed) {
  const { x, y, w, hu, hl, oy = 0, iy = 0, tilt = 0, col = INK } = e; c.save(); c.translate(s * x, y); c.scale(s * 1.34, 1.34); c.rotate(tilt);
  const lash = (n, up, at) => { for (let i = 0; i < n; i++) { const [px, py, dx, dy] = at(i / max(n - 1, 1)); brush(c, [[px, py], [px + dx * 0.55, py + dy * 0.4], [px + dx, py + dy * up]], e.lw ?? 0.009, col, 0.3); } };
  if (closed || e.shut) {
    const up = e.shut === 'smile' ? 1 : -1, q = e.shut ? hu * 0.9 : hl * 0.75; brush(c, [[-w, up > 0 ? -0.01 : 0.004], [-w * 0.45, up * q * 0.8], [w * 0.35, up * q * 0.85], [w * 1.08, up > 0 ? -0.012 : oy * 0.5]], e.lid ?? 0.014, col, 0.6);
    if (e.lash) lash(e.lash, up, (t) => { const k = mix(0.25, 1.02, t), yy = up * q * 0.85 * (1 - pow(abs(k), 2.2)); return [w * k, yy, 0.016 + 0.014 * t, up > 0 ? 0.016 : 0.024]; });
    if (e.crease) brush(c, [[-w * 0.7, hu * 0.55], [0, hu * 0.8], [w * 0.8, hu * 0.55]], 0.006, e.creaseCol || 'rgba(120,60,60,.55)'); c.restore(); return;
  }
  const upTop = () => { c.bezierCurveTo(-w * 0.62, hu * 1.32, w * 0.42, hu * 1.36, w, oy); }, shape = () => { c.beginPath(); c.moveTo(-w, iy); upTop(); c.bezierCurveTo(w * 0.62, -hl * 1.30, -w * 0.48, -hl * 1.36, -w, iy); c.closePath(); };
  if (e.shadow) { c.save(); c.translate(0, hu * 0.25); glow(c, w * 0.15, 0, w * 1.35, hu * 1.6, e.shadow, 0.5); c.restore(); }
  c.fillStyle = e.white || '#fffaf2'; shape(); c.fill(); c.save(); shape(); c.clip();
  const r = e.r, gx = (e.gx ?? 0) * s, gy = e.gy ?? 0, rt = r * (e.tall ?? 1.12); const g = c.createLinearGradient(0, gy + rt, 0, gy - rt); e.iris.forEach((q, i) => g.addColorStop(i / (e.iris.length - 1), q)); c.fillStyle = g; c.beginPath(); c.ellipse(gx, gy, r, rt, 0, 0, TAU); c.fill(); c.strokeStyle = e.rim || INK; c.lineWidth = 0.007; c.stroke();
  c.fillStyle = e.pupil || '#2c1a26'; c.beginPath(); c.ellipse(gx, gy + 0.004, r * 0.48, rt * 0.52, 0, 0, TAU); c.fill();
  c.strokeStyle = 'rgba(255,240,215,.35)'; c.lineWidth = 0.004; for (let i = 0; i < 7; i++) { const a = -PI * (0.18 + 0.64 * i / 6); c.beginPath(); c.moveTo(gx + cos(a) * r * 0.6, gy + sin(a) * rt * 0.6); c.lineTo(gx + cos(a) * r * 0.88, gy + sin(a) * rt * 0.88); c.stroke(); }
  c.fillStyle = 'rgba(90,50,80,.20)'; c.beginPath(); c.moveTo(-w, iy + 0.02); upTop(); c.lineTo(w, oy - 0.012); c.bezierCurveTo(w * 0.42, hu * 1.05, -w * 0.62, hu * 1.0, -w, iy - 0.006); c.fill();
  c.fillStyle = '#fff'; const hx = gx - s * r * 0.34; c.beginPath(); c.ellipse(hx, gy + rt * 0.40, r * (e.hi ?? 0.30), r * (e.hi ?? 0.30) * 1.2, 0, 0, TAU); c.fill(); c.beginPath(); c.arc(gx + s * r * 0.36, gy - rt * 0.42, r * 0.14, 0, TAU); c.fill(); c.restore();
  // 윗눈꺼풀 붓선
  const t = e.lid ?? 0.014; c.fillStyle = col; c.beginPath(); c.moveTo(-w * 1.02, iy - 0.002); upTop(); const wing = e.wing ?? 0; c.lineTo(w * 1.02 + wing, oy + wing * 0.55); c.bezierCurveTo(w * 0.5, hu * 1.36 + t * 1.5, -w * 0.66, hu * 1.32 + t * 1.1, -w * 1.02, iy - 0.002); c.fill();
  if (e.low !== 0) brush(c, [[-w * 0.3, -hl * 0.96], [w * 0.35, -hl * 0.92], [w * 0.96, oy - 0.004]], e.low ?? 0.0065, col, 0.7);
  if (e.lash) lash(e.lash, 1, (q) => { const k = mix(0.30, 1.0, q); return [w * k, mix(hu * 0.93, oy, pow(k, 3.0)), (0.012 + 0.020 * q) * (e.ll ?? 1), 0.024 * (e.ll ?? 1)]; });
  if (e.crease) brush(c, [[-w * 0.75, hu * 0.95 + e.crease], [0, hu * 1.12 + e.crease], [w * 0.85, hu * 0.60 + e.crease]], 0.0062, e.creaseCol || 'rgba(120,60,60,.6)');
  c.restore();
}
const brow = (c, s, x, y, w, ang, arch, th, col, bias = 0.4) => brush(c, [[s * (x - w), y - ang * w], [s * (x - w * 0.1), y + arch], [s * (x + w), y + ang * w - arch * 0.2]], th, col, bias);
/** 색연필로 문지른 볼 */
function cheek(c, s, x, y, w, h, rgb, a = 0.42, n = 13) { const r = rng(12 + s); glow(c, s * x, y, w * 1.25, h * 1.5, rgb, a * 0.55); c.strokeStyle = `rgba(${rgb},${a})`; c.lineWidth = 0.008; for (let i = 0; i < n; i++) { const t = i / (n - 1) * 2 - 1, q = h * sqrt(1 - t * t) + 0.003, px = s * x + t * w; c.beginPath(); c.moveTo(px - 0.012 + (r() - 0.5) * 0.008, y - q); c.lineTo(px + 0.014 + (r() - 0.5) * 0.008, y + q); c.stroke(); } }
/* ───────────── 13. 그림책 재질과 먹선, 한 사람 완성하기 ───────────── */
/** 색연필 결이 살짝 보이는 납작한 재질 */
function paperMat(scale, extra = {}, amt = 1, back = 1, rest = false) {
  const ramp = new THREE.DataTexture(new Uint8Array([176, 206, 255, 255].flatMap((v) => [v, v, v, 255])), 4, 1); ramp.minFilter = ramp.magFilter = THREE.NearestFilter; ramp.needsUpdate = true;
  const m = new THREE.MeshToonMaterial({ color: '#ffffff', gradientMap: ramp, vertexColors: true, ...extra });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vPp; varying vec3 vPn;${rest ? ' attribute vec3 rest; attribute vec3 restN;' : ''}`).replace('#include <begin_vertex>', `#include <begin_vertex>\nvPp = ${rest ? 'rest' : 'position'} * ${scale.toFixed(4)}; vPn = ${rest ? 'restN' : 'normal'};`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vPp; varying vec3 vPn;
      float ph(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
      float pn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(ph(i), ph(i + vec2(1,0)), f.x), mix(ph(i + vec2(0,1)), ph(i + vec2(1,1)), f.x), f.y); }
      float cray(vec2 p){ vec2 q = vec2(p.x * 0.80 + p.y * 0.60, p.y * 0.80 - p.x * 0.60); return pn(q * vec2(38.0, 420.0)) * 0.55 + pn(p * 900.0) * 0.30 + pn(p * 16.0) * 0.45; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n vec3 w = pow(abs(normalize(vPn)), vec3(5.0)); w /= w.x + w.y + w.z; float cr = cray(vPp.zy) * w.x + cray(vPp.xz) * w.y + cray(vPp.xy) * w.z; diffuseColor.rgb *= 1.0 + (cr - 0.65) * ${(0.26 * amt).toFixed(3)};${back < 1 ? `\n if (!gl_FrontFacing) diffuseColor.rgb *= vec3(${back.toFixed(2)}, ${(back * 0.95).toFixed(2)}, ${back.toFixed(2)});` : ''}`);
  };
  m.customProgramCacheKey = () => 'paper' + scale.toFixed(4) + amt + back + rest; return m;
}
const hairLines = (seed, dark, light, n = 6) => canvasTex(512, 64, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); const r = rng(seed); for (let i = 0; i < n; i++) { const x = (i + 0.3 + r() * 0.4) * w / n; c.strokeStyle = i % 2 ? dark : light; c.lineWidth = 4 + r() * 6; c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } }, { repeat: true });
/** 치마 그림: x 는 둘레, y 는 0 허리 → 256 밑단 */
const skirtTex = (draw) => canvasTex(1024, 256, (c, w, h) => { c.setTransform(1, 0, 0, -1, 0, h); c.lineCap = 'round'; draw(c, w, h, rng(31)); }, { repeat: true });
const grad = (c, w, h, cols) => { const g = c.createLinearGradient(0, 0, 0, h); cols.forEach(([t, q]) => g.addColorStop(t, q)); c.fillStyle = g; c.fillRect(0, 0, w, h); };
/** 주름을 따라 손으로 그은 선 */
const pleats = (c, w, h, n, col, r, lw = 3) => { c.strokeStyle = col; for (let i = 0; i < n; i++) { const x = (i + 0.5 + (r() - 0.5) * 0.5) * w / n, y0 = h * (0.05 + r() * 0.35); c.lineWidth = lw * (0.6 + r() * 0.8); c.beginPath(); c.moveTo(x, y0); c.quadraticCurveTo(x + (r() - 0.5) * 14, (y0 + h) / 2, x + (r() - 0.5) * 16, h * (0.86 + r() * 0.14)); c.stroke(); } };
const dots = (c, w, h, n, cols, r, y0, y1, s0 = 2, s1 = 5) => { for (let i = 0; i < n; i++) { c.fillStyle = cols[i % cols.length]; const x = r() * w, y = mix(y0, y1, r()) * h, s = mix(s0, s1, r()); c.beginPath(); c.ellipse(x, y, s, s * 1.15, 0, 0, TAU); c.fill(); } };

const D0 = {
  hs: 0.236, torso: 0.365, sh: [0.100, 0.875, 0], trap: [0.022, 0.0215], armU: 0.192, foreA: 0.172, hand: 0.116, rArm: [0.0345, 0.0300, 0.0255, 0.0265, 0.0180], rNeck: 0.0325, neck: 0.074, hipX: 0.050, thigh: 0.325, shin: 0.305, boot: 0.2,
  rLeg: [0.054, 0.0465, 0.0350, 0.0350, 0.0260, 0.0230], spine: [[-0.3, 0], [0, 0], [0.3, 0.014], [0.6, 0.016], [0.82, 0.008], [1, -0.004]],
  widths: [[-0.4, 0.05, 0.05], [-0.2, 0.082, 0.064], [0, 0.098, 0.077], [0.14, 0.092, 0.073], [0.42, 0.066, 0.053], [0.66, 0.078, 0.060], [0.84, 0.083, 0.056], [0.95, 0.058, 0.044], [1.05, 0.04, 0.04], [1.2, 0.03, 0.03]],
};
const wScale = (kx, kz, fn) => D0.widths.map(([f, a, b]) => { const q = fn ? fn(f) : 1; return [f, a * kx * q, b * kz * q]; });
const LINE = [[0, 0.245], [25, 0.235], [45, 0.19], [60, 0.085], [71, -0.01], [80, 0.02], [98, 0.035], [110, -0.10], [125, -0.21], [180, -0.29]];
const T_SKIN = (h, k = 0.93) => { const c = hex(h); return [c[0] * k, c[1] * k * 0.96, c[2] * k * 0.95]; };
const highNeck = (J, h) => { const Y = unit(sub(J.skullBase, J.nb)), k = dot(J.nb, Y) + h; return (x, y, z) => { const o = J.tc(x, y, z)[0]; const d = sub([x, y, z], J.nb), q = len(add(d, Y, -dot(d, Y))); return o < 0.85 ? 0.1 : max(k - (x * Y[0] + y * Y[1] + z * Y[2]), q - 0.055); }; };
const brief = (J, t = 0.13) => { const c = 0.022 + t * 0.32, L = ['R', 'L'].map((n) => [J['hip' + n], unit(sub(J['knee' + n], J['hip' + n]))]); return (x, y, z) => { let v = -1; for (const [h, d] of L) { const q = sub([x, y, z], h), k = dot(q, d); v = max(v, min(k - c, 0.088 - len(add(q, d, -k)))); } return max(v, (J.legT(x, y, z)[1] - 0.70) * 0.3); }; };
const fLine = (J, fn) => (x, y, z) => { const o = J.tc(x, y, z), th = atan2(o[1], o[2]); return (fn(th, o[1]) - o[0]) * J.T; };
/** 몸통에 흩뿌린 돌 자리 */
const scatter = (J, n, seed, pick, cols, r) => { const R = rng(seed), l = []; let g = 0; while (l.length < n && g++ < n * 20) { const q = pick(R); if (!q) continue; const p = J.on(q[0], q[1], 0.0004); if (min(J.armD('R', ...p), J.armD('L', ...p)) < 0.004) continue; l.push([p, J.nTop(p)]); } return gems(l, r, cols); };
const armGems = (J, n, seed, t0, t1, cols, r) => { const R = rng(seed), l = []; for (let i = 0; i < n; i++) l.push(J.onArm(i % 2 ? 'R' : 'L', mix(t0, t1, pow(R(), 1.2)), R() * TAU, 0.0004)); return gems(l, r, cols); };

/** 얼굴 그림 모음: 뜬 눈(앞·왼·오른쪽 보기), 반쯤 감은 눈, 감은 눈 */
const SCALE = 1.03; // 폈을 때 키 약 1.4
const FACES = [{ gx: 0 }, { gx: 0.011 }, { gx: -0.011 }, { gx: 0, half: 1 }, { gx: 0, shut: 1 }];
const DIMS = {
  ...D0, hs: 0.229, neck: 0.084, rNeck: 0.0295, widths: wScale(0.95, 0.94), rArm: [0.032, 0.0275, 0.0235, 0.0245, 0.017], rLeg: [0.052, 0.0445, 0.0340, 0.0340, 0.0252, 0.0225], thigh: 0.335, shin: 0.318, bust: 0.9, skin: SKIN, inkSoft: '#7a4a48',
};
const FACE_SPEC = { skull: { w: 0.97, jaw: 0.89, chin: 0.022, cheek: 1.0, cheekY: -0.020, chinW: 0.084 }, nose: { w: 0.023, h: 0.019, d: 0.030, y: -0.166, z: 0.394 }, ear: 0.88, lipY: -0.256, draw: (c, q) => {
  both((s) => { glow(c, s * 0.232, -0.214, 0.098, 0.066, '248,138,128', 0.46); drawEye(c, s, { x: 0.160, y: -0.092, w: 0.070, hu: q.half ? 0.026 : 0.056, hl: q.half ? 0.030 : 0.039, oy: q.half ? 0.002 : 0.008, iy: -0.014, r: 0.050, tall: 1.14, gx: q.gx, gy: q.half ? -0.006 : 0.003, iris: ['#2e1a16', '#6a3d29', '#b9794c'], pupil: '#1a0e0f', rim: '#2a1818', col: '#3a2529', hi: 0.33, lash: 0, lid: 0.0125, low: 0.0045, crease: 0.010, creaseCol: 'rgba(165,95,80,.45)', shadow: '245,180,160', wing: 0.015, ...(q.shut ? { wing: 0 } : {}) }, !!q.shut); brow(c, s, 0.162, 0.040, 0.056, -0.05, 0.012, 0.0150, '#634438'); });
  brush(c, [[-0.011, -0.194], [0.001, -0.199], [0.013, -0.193]], 0.007, '#c98070');
  c.fillStyle = '#ea8d92'; c.beginPath(); c.moveTo(-0.044, -0.250); c.quadraticCurveTo(0, -0.268, 0.044, -0.250); c.quadraticCurveTo(0.018, -0.290, 0, -0.290); c.quadraticCurveTo(-0.018, -0.290, -0.044, -0.250); c.fill();
  brush(c, [[-0.070, -0.232], [-0.034, -0.256], [0.034, -0.256], [0.070, -0.232]], 0.0090, '#9a4650'); glow(c, 0, -0.276, 0.016, 0.006, '255,235,232', 0.7); } };
const HAIR_SPEC = { color: '#46322f', line: LINE.map(([a, y]) => [a, a < 50 ? y + 0.01 * cos(a * 7 * RAD) : y]), K: [0, -0.20, -0.44], thick: 0.034, volume: 0.016, style: (k) => {
  const N = [0, -0.35, -1], c = [0, -0.175, -0.475], G = { g: k.group([0, -0.17, -0.40], 'bun') };
  k.add(bun(c, unit(N), 0.165, { h: 0.72, turns: 2.3 }), 'bun', G); k.add(lock((t) => { const a = t * TAU; return add(add([0, -0.165, -0.43], [cos(a) * 0.165, sin(a) * 0.150, 0]), [0, 0, 0.02]); }, (t) => [0.042, 0.034 + 0.006 * sin(t * TAU * 9)], (p) => unit(sub(p, [0, -0.17, -0.38])), 44, 7, true), 'bunBraid', { f: 0.93, ...G });
  const pins = []; for (let i = 0; i < 7; i++) { const a = mix(0.25, PI - 0.25, i / 6), p = [cos(a) * 0.185, -0.155 + sin(a) * 0.17, -0.445]; pins.push(place(flowerGeom(0.042, '#ffffff', '#ffe08a'), p, [1, 0, 0], [0, 1, 0.3], unit([cos(a) * 0.7, sin(a) * 0.7, -0.6]))); } k.deco(merge(pins), null, 'flowers', { ink: 0.6, ...G });
  for (const s of [-1, 1]) { const p = k.surf(s * 70, 0.06, 0.004); k.add(lock(k.hang(p, [s * 0.02, -1, 0.10], 0.15, { n: 7, r: 0.004, stiff: 0.8, body: false }).map((v, i) => add(v, [0, 0, 0.032 * sin(PI * i / 8)])), (t) => [0.0060 * pow(1 - t, 0.7) + 0.0004, 0.0045 * pow(1 - t, 0.7) + 0.0003], (q) => k.nrm(q), 12, 5), 'wisp', { ink: 0, f: 0.80, g: k.group(p, s < 0 ? 'wR' : 'wL') }); }
} };

/* ───────────── 14. 움직이는 치마 ───────────── */
/** 성긴 천 점(미리 계산) → 촘촘한 치마 + 주름 + 흰 밑단. 매 장면 CPU 로 가볍게 계산 */
function liveSkirt() {
  const { nu, nv, NU, NV } = SK, W = NU + 1, n = W * (NV + 1), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx = [];
  const cr = (t) => [0.5 * (-t + 2 * t * t - t * t * t), 0.5 * (2 - 5 * t * t + 3 * t * t * t), 0.5 * (t + 4 * t * t - 3 * t * t * t), 0.5 * (-t * t + t * t * t)];
  const V = [], U = []; for (let j = 0; j <= NV; j++) { const y = j / NV * nv, k = min(floor(y), nv - 1); V.push([[k - 1, k, k + 1, k + 2].map((q) => clamp(q, 0, nv)), cr(y - k)]); }
  for (let i = 0; i <= NU; i++) { const x = (i % NU) / NU * nu, k = floor(x); U.push([[k - 1, k, k + 1, k + 2].map((q) => (q + nu) % nu), cr(x - k)]); }
  for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { uv[(j * W + i) * 2] = i / NU; uv[(j * W + i) * 2 + 1] = j / NV; }
  for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = j * W + i, b = a + 1, c = a + W + 1, d = a + W; idx.push(a, d, c, a, c, b); }
  const pl = new Float32Array(n); for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { const u = (i % NU) / NU, v = j / NV; pl[j * W + i] = 0.0070 * pow(v, 1.2) * (0.35 + 0.65 * sin(u * TAU * 11 + 0.6 * sin(u * TAU * 2)) + 0.2 * sin(u * TAU * 22 + 1)); }
  const col = new Float32Array((NV + 1) * nu * 3), cross2 = () => {
    nor.fill(0); for (let t = 0; t < idx.length; t += 3) { const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3, x1 = pos[b] - pos[a], y1 = pos[b + 1] - pos[a + 1], z1 = pos[b + 2] - pos[a + 2], x2 = pos[c] - pos[a], y2 = pos[c + 1] - pos[a + 1], z2 = pos[c + 2] - pos[a + 2], nx = y1 * z2 - z1 * y2, ny = z1 * x2 - x1 * z2, nz = x1 * y2 - y1 * x2; for (const q of [a, b, c]) { nor[q] += nx; nor[q + 1] += ny; nor[q + 2] += nz; } }
    for (let j = 0; j <= NV; j++) { const a = j * W * 3, b = a + NU * 3; for (let c = 0; c < 3; c++) nor[a + c] = nor[b + c] = nor[a + c] + nor[b + c]; }
    for (let i = 0; i < n * 3; i += 3) { const l = hypot(nor[i], nor[i + 1], nor[i + 2]) || 1; nor[i] /= l; nor[i + 1] /= l; nor[i + 2] /= l; }
  };
  const HR = 6, hp = new Float32Array(W * HR * 3), hn = new Float32Array(W * HR * 3), hi = []; for (let i = 0; i < NU; i++) for (let k = 0; k < HR; k++) { const a = i * HR + k, b = i * HR + (k + 1) % HR; hi.push(a, b, b + HR, a, b + HR, a + HR); }
  /** X: (nv+1)*nu*3 천 점 */
  const run = (X) => {
    for (let j = 0; j <= NV; j++) { const [r, w] = V[j]; for (let i = 0; i < nu * 3; i++) col[j * nu * 3 + i] = X[r[0] * nu * 3 + i] * w[0] + X[r[1] * nu * 3 + i] * w[1] + X[r[2] * nu * 3 + i] * w[2] + X[r[3] * nu * 3 + i] * w[3]; }
    for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { const [r, w] = U[i], o = j * nu, q = (j * W + i) * 3; for (let c = 0; c < 3; c++) pos[q + c] = col[(o + r[0]) * 3 + c] * w[0] + col[(o + r[1]) * 3 + c] * w[1] + col[(o + r[2]) * 3 + c] * w[2] + col[(o + r[3]) * 3 + c] * w[3]; }
    cross2(); for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) pos[i * 3 + c] += nor[i * 3 + c] * pl[i]; cross2();
    const R = NV * W; for (let i = 0; i <= NU; i++) { const q = (R + i) * 3, a = (R + (i - 1 + NU) % NU) * 3, b = (R + (i + 1) % NU) * 3; let tx = pos[b] - pos[a], ty = pos[b + 1] - pos[a + 1], tz = pos[b + 2] - pos[a + 2]; const l = hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l; const nx = nor[q], ny = nor[q + 1], nz = nor[q + 2], bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx;
      for (let k = 0; k < HR; k++) { const s = sin(k / HR * TAU), e = cos(k / HR * TAU), o = (i * HR + k) * 3; for (let c = 0; c < 3; c++) { const B = [bx, by, bz][c], N = [nx, ny, nz][c]; hp[o + c] = pos[q + c] + B * e * 0.0030 + N * s * 0.0022; hn[o + c] = B * e + N * s; } } }
  };
  return { pos, nor, uv, idx, n, hem: { pos: hp, nor: hn, idx: hi, n: W * HR }, run };
}

/* ───────────── 15. 미리 계산한 움직임 풀기 ───────────── */
function unpack(D) {
  const raw = (b) => { const s = atob(b), u = new Uint8Array(s.length); for (let i = 0; i < u.length; i++) u[i] = s.charCodeAt(i); return new Int16Array(u.buffer); };
  return { fps: D.fps, n: D.n, ch: D.ch, a: raw(D.a), sk: D.sk ? raw(D.sk) : null, sfps: D.sfps, sn: D.sn, way: D.way ? raw(D.way) : null };
}
/** 네 장면을 부드럽게 이어 읽기 */
function reader(arr, n, ch, fps) { const o = new Float32Array(ch); return (t) => { const x = clamp(t * fps, 0, n - 1), i = min(floor(x), n - 2), f = x - i, a = max(i - 1, 0) * ch, b = i * ch, c = b + ch, d = min(i + 2, n - 1) * ch, f2 = f * f, f3 = f2 * f, w0 = 0.5 * (-f + 2 * f2 - f3), w1 = 0.5 * (2 - 5 * f2 + 3 * f3), w2 = 0.5 * (f + 4 * f2 - 3 * f3), w3 = 0.5 * (f3 - f2); for (let k = 0; k < ch; k++) o[k] = arr[a + k] * w0 + arr[b + k] * w1 + arr[c + k] * w2 + arr[d + k] * w3; return o; }; }
const QP = 1 / 20000, QQ = 1 / 32000, QA = 1 / 8000, CH = 3 + MAIN.length * 4 + 10;
/** 숫자 줄 → 큰 자세 */
function toMain(o, M) { M.pos[0] = o[0] * QP; M.pos[1] = o[1] * QP; M.pos[2] = o[2] * QP; let k = 3; for (const m of MAIN) { M.q[m].set(o[k] * QQ, o[k + 1] * QQ, o[k + 2] * QQ, o[k + 3] * QQ).normalize(); k += 4; } for (const e of EXTRA) M[e] = o[k++] * QA; return M; }
const EXTRA = ['toeR', 'toeL', 'fingR', 'fingL', 'wRx', 'wRz', 'wLx', 'wLz', 'bux', 'buz'];
const newMain = () => ({ pos: [0, 0, 0], q: Object.fromEntries(MAIN.map((m) => [m, new THREE.Quaternion()])), ...Object.fromEntries(EXTRA.map((e) => [e, 0])) });
/** 눈 깜빡임: 돌기 시작할 때, 착지 뒤, 멈춘 뒤 */
const BLINKS = [0.62, 1.86, 3.22, 4.30], lidAt = (t, D) => { for (const b of D.blinks || BLINKS) { const x = t - b; if (x > 0 && x < 0.22) return x < 0.035 || x > 0.15 ? 3 : 4; } return -1; };
/** 눈길: 고개보다 조금 먼저 도는 쪽을 봄 */
const GAZE = [[0, 0], [0.30, 1], [1.30, 0], [1.95, 1], [2.62, 0], [3.40, 1], [3.95, 0]], gazeAt = (t, D) => { let g = 0; for (const [a, b] of D.gaze || GAZE) if (t >= a) g = b; return g; };

/** move: 다른 동작의 숫자(json). 없으면 왈츠 점프 */
export function build(move) {
  const D = DIMS, root = new THREE.Group(), body = new THREE.Group(), H = new THREE.Group(), hs = D.hs, dt = unpack(move); root.name = 'waltz'; root.add(body); body.scale.setScalar(SCALE);
  const seed = { value: 0 }, inks = {}, inkM = (w, k1) => inks[w + '_' + k1] || (inks[w + '_' + k1] = (() => { const m = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide }), f = (x) => x.toFixed(6); m.onBeforeCompile = (q) => { q.uniforms.uSeed = seed; q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nuniform float uSeed;').replace('#include <begin_vertex>', `vec3 ip = position * ${f(k1)};\nvec3 transformed = position + normal * (${f(w)} * (1.0 + 0.45 * sin(ip.x * 23.0 + ip.y * 31.0) * cos(ip.z * 27.0 + ip.y * 13.0)) + ${f(0.0007 / k1)} * sin(dot(ip, vec3(38.0, 57.0, 47.0)) + uSeed * 2.4));`).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>'); }; m.customProgramCacheKey = () => 'ink' + w + '_' + k1; return m; })());
  const MT = { paper: paperMat(1), hair: paperMat(hs, { map: hairLines(5, '#7d6a68', '#b9a5a0') }), headCloth: paperMat(hs) };
  // 뼈대
  toeAxes(bindPose(D)); let J = null; const bones = BONES.map((b) => { const q = new THREE.Bone(); q.name = b; body.add(q); return q; }), skins = [];
  const attach = (g, name, op, mat, k1, grp) => {
    const G = geom(g), skinned = !!g.si; if (skinned) { G.setAttribute('skinIndex', new THREE.BufferAttribute(g.si, 4)); G.setAttribute('skinWeight', new THREE.BufferAttribute(g.sw, 4)); }
    const mk = (m) => { const o = skinned ? new THREE.SkinnedMesh(G, m) : new THREE.Mesh(G, m); o.frustumCulled = false; if (skinned) skins.push(o); return o; }, q = mk(mat); q.name = name; q.castShadow = true; grp.add(q);
    const ink = op.ink ?? 1; if (ink) { const i = mk(inkM(0.0031 * ink / k1, k1)); i.name = 'ink'; grp.add(i); } return q;
  };
  J = buildBody((g, name, op = {}) => attach(g, name, op, MT.paper, 1, body), D);
  const piv = PIV(J); BONES.forEach((b, i) => bones[i].position.set(...piv[b])); body.updateMatrixWorld(true);
  const skel = new THREE.Skeleton(bones); for (const m of skins) { m.updateMatrixWorld(true); m.bind(skel, m.matrixWorld); }
  // 머리
  const hb = bones[BI.head]; hb.add(H); H.position.set(...sub(J.headC, J.skullBase)); H.scale.setScalar(hs); const swing = {};
  const group = (p, k) => { const a = new THREE.Group(), b = new THREE.Group(); a.position.set(...p); b.position.set(-p[0], -p[1], -p[2]); a.add(b); H.add(a); swing[k] = a; return b; };
  const F = buildHead(H, J, D, FACE_SPEC, { ...HAIR_SPEC, style: (kit) => HAIR_SPEC.style({ ...kit, group }) }, (g, name, op = {}) => { if (!g.col) g.col = new Float32Array(g.n * 3).fill(1); return attach(g, name, op, op.mat === 'face' ? paperMat(hs, { map: op.tex }, 0.8) : MT[op.mat || 'headCloth'], hs, op.g || H); });
  // 치마
  const S = liveSkirt(), ringP = waistRing(J, SK.nu), ringW = ringP.map((p) => [...J.W(p[0], p[1], p[2], 'top')]), X = new Float32Array((SK.nv + 1) * SK.nu * 3), v = new THREE.Vector3(), u = new THREE.Vector3();
  const tex = skirtTex((c, w, h, r) => { grad(c, w, h, [[0, BLUE], [0.35, '#9dd0f2'], [0.75, '#e6f4fd'], [1, '#ffffff']]); pleats(c, w, h, 34, 'rgba(70,130,190,.38)', r, 2.5); dots(c, w, h, 90, ['#fff', '#fff', '#d9f0ff'], r, 0.03, 0.5, 1.5, 4); });
  S.col = new Float32Array(S.n * 3).fill(1); setCol(S.hem, '#ffffff'); { const rs = []; for (let j = 0; j <= SK.nv; j++) for (let i = 0; i < SK.nu; i++) { const th = i / SK.nu * TAU, q = j / SK.nv * SK.len(th); rs.push(ringP[i][0] + sin(th) * q * 0.42, ringP[i][1] - q * 0.9, ringP[i][2] + cos(th) * q * 0.42); } S.run(Float32Array.from(rs)); }
  const sm = attach(S, 'skirt', { ink: 1 }, paperMat(1, { side: THREE.DoubleSide, map: tex }, 1, 0.86, true), 1, body), hm = attach(S.hem, 'hem', { ink: 0.6 }, MT.paper, 1, body); sm.geometry.setAttribute('rest', new THREE.BufferAttribute(S.pos.slice(), 3)); sm.geometry.setAttribute('restN', new THREE.BufferAttribute(S.nor.slice(), 3));
  const dyn = [sm.geometry, hm.geometry].flatMap((g) => [g.attributes.position, g.attributes.normal]); for (const a of dyn) a.setUsage(THREE.DynamicDrawUsage);
  // 움직이기
  const rig = makeRig(J), M = newMain(), rA = reader(dt.a, dt.n, CH, dt.fps), rS = dt.sk ? reader(dt.sk, dt.sn, SK.nu * SK.nv * 3, dt.sfps) : null, duration = (dt.n - 1) / dt.fps, P0 = BONES.map((b) => new THREE.Vector3(...piv[b]));
  const update = (sec = 0) => {
    const t = clamp(sec, 0, duration); if (dt.way) { const x = t * dt.fps, i = min(floor(x), dt.n - 2) * 2, f = x - i / 2, w = dt.way; root.position.set((w[i] * (1 - f) + w[i + 2] * f) / 1000, 0, (w[i + 1] * (1 - f) + w[i + 3] * f) / 1000); } // 얼음 위를 미끄러진 자리
    toMain(rA(t), M); const o = rig(M); for (let i = 0; i < bones.length; i++) { bones[i].position.copy(o[i].p); bones[i].quaternion.copy(o[i].q); }
    const lp = move.loop, bi = move.breath, bp = bi ? t % (bi[0] + bi[1]) : 0, br = bi ? (bp < bi[0] ? sstep(0, bi[0], bp) : 1 - sstep(bi[0], bi[0] + bi[1], bp)) * 4 : (lp ? sin(TAU * max(1, Math.round((lp[1] - lp[0]) / 2.6)) * (t - lp[0]) / (lp[1] - lp[0])) : sin(t * 2.4)) * 0.5 + 0.5; bones[BI.chest].scale.set(1 + 0.008 * br, 1, 1 + 0.018 * br); // 숨쉬기
    swing.wR.rotation.set(M.wRx, 0, M.wRz); swing.wL.rotation.set(M.wLx, 0, M.wLz); swing.bun.rotation.set(M.bux, 0, M.buz);
    if (rS) {
      const q = M.q.pel, s = rS(t), nu = SK.nu; for (let i = 0; i < nu; i++) { u.set(0, 0, 0); let ws = 0; for (const [b, w] of ringW[i]) { v.set(...ringP[i]).sub(P0[b]).applyQuaternion(o[b].q).add(o[b].p); u.addScaledVector(v, w); ws += w; } X[i * 3] = u.x / ws; X[i * 3 + 1] = u.y / ws; X[i * 3 + 2] = u.z / ws; }
      for (let i = 0; i < nu * SK.nv; i++) { v.set(s[i * 3] * QP, s[i * 3 + 1] * QP, s[i * 3 + 2] * QP).applyQuaternion(q); X[(nu + i) * 3] = v.x + M.pos[0]; X[(nu + i) * 3 + 1] = v.y + M.pos[1]; X[(nu + i) * 3 + 2] = v.z + M.pos[2]; }
      S.run(X); for (const a of dyn) a.needsUpdate = true;
    }
    const lid = lidAt(t, move), T = F.TX[lid < 0 ? gazeAt(t, move) : lid]; if (F.fm.material.map !== T) F.fm.material.map = T;
  };
  update(0);
  return { root, duration, update };
}
