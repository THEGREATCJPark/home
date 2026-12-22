// 절차적(procedural) 텍스처: 마루·벽지·패브릭·러그를 캔버스로 그려 PBR 맵(색·노멀·거칠기)으로 쓴다.
import * as THREE from 'three';

let seed = 1;
export function srand(s) { seed = s >>> 0 || 1; }
export function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
const rr = (a, b) => a + (b - a) * rnd();

function canvas(n, m = n) {
  const c = document.createElement('canvas');
  c.width = n; c.height = m;
  c.getContext('2d', { willReadFrequently: true });
  return c;
}

const hsl = (h, s, l, a = 1) => `hsla(${h},${s}%,${l}%,${a})`;
function hslRgb(h, s, l) {
  s /= 100; l /= 100;
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0) * 255, f(8) * 255, f(4) * 255];
}

// 값 노이즈(타일링): 주기 p 격자
function vnoise(p) {
  const g = new Float32Array(p * p);
  for (let i = 0; i < g.length; i++) g[i] = rnd();
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const x0 = ((xi % p) + p) % p, y0 = ((yi % p) + p) % p, x1 = (x0 + 1) % p, y1 = (y0 + 1) % p;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = g[y0 * p + x0], b = g[y0 * p + x1], c = g[y1 * p + x0], d = g[y1 * p + x1];
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}

// 높이 배열 → 탄젠트 공간 노멀맵 캔버스
function normalFromArr(h, n, m, strength) {
  const out = canvas(n, m);
  const ctx = out.getContext('2d');
  const img = ctx.createImageData(n, m);
  const d = img.data;
  for (let y = 0; y < m; y++) {
    const ym = ((y - 1 + m) % m) * n, yp = ((y + 1) % m) * n, yc = y * n;
    for (let x = 0; x < n; x++) {
      const xm = (x - 1 + n) % n, xp = (x + 1) % n;
      const dx = (h[yc + xp] - h[yc + xm]) * strength;
      const dy = (h[yp + x] - h[ym + x]) * strength;
      const inv = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      const i = (yc + x) * 4;
      d[i] = (-dx * inv * 0.5 + 0.5) * 255;
      d[i + 1] = (dy * inv * 0.5 + 0.5) * 255;
      d[i + 2] = (inv * 0.5 + 0.5) * 255;
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return out;
}

// 그려진 캔버스의 밝기 → 높이
function normalFromHeight(hc, strength) {
  const n = hc.width, m = hc.height;
  const src = hc.getContext('2d').getImageData(0, 0, n, m).data;
  const h = new Float32Array(n * m);
  for (let i = 0; i < h.length; i++) h[i] = src[i * 4] / 255;
  return normalFromArr(h, n, m, strength);
}

// 픽셀 단위 노이즈(빠름)
function noise(ctx, n, amt, alpha = 0.06) {
  const m = ctx.canvas.height;
  const img = ctx.getImageData(0, 0, n, m);
  const d = img.data;
  const a = Math.min(1, amt / (n * m)) * alpha * 255 * 2;
  for (let i = 0; i < d.length; i += 4) {
    const v = (rnd() - 0.5) * a;
    d[i] += v; d[i + 1] += v; d[i + 2] += v;
  }
  ctx.putImageData(img, 0, 0);
}

function grayCanvas(h, n, m, lo = 0, hi = 255) {
  const c = canvas(n, m), ctx = c.getContext('2d');
  const img = ctx.createImageData(n, m), d = img.data;
  for (let i = 0; i < h.length; i++) { const v = lo + (hi - lo) * h[i]; d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255; }
  ctx.putImageData(img, 0, 0);
  return c;
}

function toTex(c, srgb) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

// 판재 하나의 나뭇결 파라미터
function plankParams(base, vary, figure) {
  return {
    rgb: hslRgb(base[0] + rr(-3, 3), Math.max(0, base[1] + rr(-vary, vary) * 0.6), base[2] + rr(-vary, vary)),
    spacing: rr(3.2, 6.5), phase: rnd() * 1000, warpA: rr(3, 9), cath: rnd() < figure, cathK: rr(0.6, 1.4),
    knot: rnd() < 0.3 ? [rr(0.2, 0.8), rr(0.1, 0.9), rr(4, 9)] : null, rough: rr(-0.07, 0.07), off: rnd() * 1000,
  };
}

// 나뭇결 값(0=밝음, 1=진한 결) — 픽셀 단위
function grainAt(P, u, v, cw, l, n1, n2) {
  const warp = (n1((v + P.off) * 0.012, P.phase) - 0.5) * P.warpA * 2 + (n1((v + P.off) * 0.06, P.phase + 7) - 0.5) * 2;
  let r;
  if (P.cath) {
    const c = cw / 2, dd = u - c + warp * 0.6;
    const arch = Math.sin((v / l) * Math.PI * P.cathK + P.phase) * cw * 0.9;
    r = Math.sqrt(dd * dd * 4 + 1) + Math.abs(arch) * 0.6 + v * 0.0;
  } else r = u + warp;
  const spac = P.spacing * (0.8 + 0.4 * n1(r * 0.05, P.phase + 3));
  const g = (r / spac) % 1;
  const t = 1 - Math.abs(2 * g - 1);
  let line = Math.pow(t, 6) * (0.55 + 0.45 * n1(r * 0.13, P.phase + 11));
  const fiber = n2(u * 0.9, (v + P.off) * 0.04);
  line = line * 0.85 + fiber * 0.25;
  if (P.knot) {
    const kx = P.knot[0] * cw, ky = P.knot[1] * l, kr = P.knot[2];
    const ex = (u - kx) / (kr * 1.2), ey = (v - ky) / (kr * 2.4);
    const kd = ex * ex + ey * ey;
    if (kd < 6) line = Math.min(1, line + Math.max(0, 1 - kd / 6) * 0.9 + (kd < 1 ? 0.6 : 0));
  }
  return line;
}

// 마루: 판재 폭·길이(mm), 기준색 hsl, 판재간 색편차, 한 타일 크기(m)
export function woodFloor({ base, vary = 6, plankW = 190, plankL = 1200, size = 1.2, gloss = 0.45, darkness = 1, figure = 0.35, s = 7 }) {
  srand(s);
  const n = 1024;
  const pxPerMm = n / (size * 1000);
  const cols = Math.max(1, Math.round(n / (plankW * pxPerMm)));
  const cw = n / cols;
  const pl = plankL * pxPerMm;
  const n1 = vnoise(256), n2 = vnoise(256);
  // 열마다 판재 이음 위치(엇갈림)
  const colOff = [], colPlanks = [];
  const perCol = Math.max(1, Math.round(n / pl));
  const plL = n / perCol;
  for (let ci = 0; ci < cols; ci++) {
    colOff.push(rnd() * plL);
    const arr = [];
    for (let k = 0; k < perCol; k++) arr.push(plankParams(base, vary, figure));
    colPlanks.push(arr);
  }
  const c = canvas(n), rc = canvas(n);
  const ctx = c.getContext('2d'), rctx = rc.getContext('2d');
  const img = ctx.createImageData(n, n), d = img.data;
  const rimg = rctx.createImageData(n, n), rd = rimg.data;
  const hgt = new Float32Array(n * n);
  const nlow = vnoise(32);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const ci = Math.min(cols - 1, Math.floor(x / cw));
      const u = x - ci * cw;
      const vv = (y - colOff[ci] + n) % n;
      const k = Math.floor(vv / plL) % perCol;
      const v = vv - k * plL;
      const P = colPlanks[ci][k];
      const line = grainAt(P, u, v, cw, plL, n1, n2);
      const shade = 1 - darkness * 0.32 * line + (nlow(x / 64, y / 64) - 0.5) * 0.08;
      const i = y * n + x, j = i * 4;
      let R = P.rgb[0] * shade, G = P.rgb[1] * shade, B = P.rgb[2] * shade;
      let hh = 0.6 - line * 0.18;
      const gap = Math.min(u, cw - u, v, plL - v);
      if (gap < 1.4) { R *= 0.45; G *= 0.42; B *= 0.4; hh = 0.05; } else if (gap < 2.6) { R *= 1.04; G *= 1.04; B *= 1.03; hh = 0.45; }
      d[j] = R; d[j + 1] = G; d[j + 2] = B; d[j + 3] = 255;
      const rv = 255 * Math.min(1, Math.max(0, gloss + P.rough + line * 0.12));
      rd[j] = rd[j + 1] = rd[j + 2] = rv; rd[j + 3] = 255;
      hgt[i] = hh;
    }
  }
  ctx.putImageData(img, 0, 0);
  rctx.putImageData(rimg, 0, 0);
  return { map: toTex(c, true), normalMap: toTex(normalFromArr(hgt, n, n, 3.0), false), roughnessMap: toTex(rc, false), size };
}

export function tileFloor({ color, joint = '#bdb6aa', tile = 600, size = 1.2, hex = false, terrazzo = false, gloss = 0.35, s = 3, vary = 3 }) {
  srand(s);
  const n = 1024;
  const c = canvas(n), hc = canvas(n), rc = canvas(n);
  const ctx = c.getContext('2d'), hctx = hc.getContext('2d'), rctx = rc.getContext('2d');
  const k = n / (size * 1000);
  ctx.fillStyle = joint; ctx.fillRect(0, 0, n, n);
  hctx.fillStyle = '#303030'; hctx.fillRect(0, 0, n, n);
  rctx.fillStyle = '#e0e0e0'; rctx.fillRect(0, 0, n, n);
  const g = 3;
  const paint = (path, col) => {
    ctx.fillStyle = col; path(ctx); ctx.fill();
    hctx.fillStyle = '#a0a0a0'; path(hctx); hctx.fill();
    const r = Math.round(255 * gloss + rr(-10, 10));
    rctx.fillStyle = `rgb(${r},${r},${r})`; path(rctx); rctx.fill();
  };
  if (hex) {
    const R = (tile / 2) * k, hw = Math.sqrt(3) * R;
    const rows = Math.round(n / (1.5 * R)), cols = Math.round(n / hw);
    const rr2 = n / rows / 1.5, hw2 = n / cols;
    for (let j = -1; j <= rows + 1; j++) for (let i = -1; i <= cols + 1; i++) {
      const cx = i * hw2 + (j % 2 ? hw2 / 2 : 0), cy = j * rr2 * 1.5;
      const col = Array.isArray(color) ? color[Math.floor(rnd() * color.length)] : color;
      paint((cx2) => { cx2.beginPath(); for (let a = 0; a < 6; a++) { const t = Math.PI / 6 + a * Math.PI / 3; const p = rr2 - g; cx2.lineTo(cx + Math.cos(t) * p, cy + Math.sin(t) * p); } cx2.closePath(); }, col);
    }
  } else {
    const tp = tile * k, cnt = Math.round(n / tp), tp2 = n / cnt;
    for (let j = 0; j < cnt; j++) for (let i = 0; i < cnt; i++) {
      const v = rr(-vary, vary);
      paint((cx2) => { cx2.beginPath(); cx2.rect(i * tp2 + g / 2, j * tp2 + g / 2, tp2 - g, tp2 - g); }, typeof color === 'string' ? color : hsl(color[0], color[1], color[2] + v));
    }
  }
  if (terrazzo) {
    for (let i = 0; i < 2600; i++) {
      const cols = ['#8c8478', '#b9a48a', '#6f6a63', '#d8cfc0', '#a9583a', '#e7e1d6'];
      ctx.fillStyle = cols[Math.floor(rnd() * cols.length)];
      ctx.beginPath(); const x = rnd() * n, y = rnd() * n, r = rr(1.5, 7);
      ctx.moveTo(x + r, y); for (let a = 1; a < 6; a++) ctx.lineTo(x + Math.cos(a * 1.1) * r * rr(0.6, 1.2), y + Math.sin(a * 1.1) * r * rr(0.6, 1.2)); ctx.fill();
    }
  }
  noise(ctx, n, 40000, 0.05);
  return { map: toTex(c, true), normalMap: toTex(normalFromHeight(hc, 1.6), false), roughnessMap: toTex(rc, false), size };
}

// 벽지·도장. kind: silk 실크 · linen 합지 · lime 석회/라임워시 · floral · stripe · paint · tile(욕실)
export function wallpaper({ kind, color, accent, size = 0.6, s = 11 }) {
  srand(s);
  const n = 512;
  const c = canvas(n), hc = canvas(n);
  const ctx = c.getContext('2d'), hctx = hc.getContext('2d');
  ctx.fillStyle = color; ctx.fillRect(0, 0, n, n);
  hctx.fillStyle = '#808080'; hctx.fillRect(0, 0, n, n);
  let strength = 1.5, rough = 0.85;
  if (['silk', 'linen', 'lime', 'paint'].includes(kind)) {
    // 픽셀 단위로 질감 생성
    const img = ctx.getImageData(0, 0, n, n), d = img.data;
    const hgt = new Float32Array(n * n);
    const nA = vnoise(128), nB = vnoise(64), nC = vnoise(16);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = y * n + x, j = i * 4;
      let v = 0, hh = 0.5;
      if (kind === 'silk') {
        // 실크: 가로로 늘어진 미세 엠보 + 은은한 광택 얼룩
        const streak = nA(x * 0.06, y * 0.9);
        const emb = nB(x * 0.35, y * 0.35);
        v = (streak - 0.5) * 0.06 + (emb - 0.5) * 0.05 + (nC(x / 32, y / 32) - 0.5) * 0.04;
        hh = streak * 0.5 + emb * 0.5;
      } else if (kind === 'linen') {
        const wx = Math.sin(x * Math.PI) * 0.5 + 0.5, wy = Math.sin(y * Math.PI * 0.92) * 0.5 + 0.5;
        const slub = nA(x * 0.02, y * 0.7) * nB(x * 0.7, y * 0.02);
        v = (wx - 0.5) * 0.04 + (wy - 0.5) * 0.05 + (slub - 0.25) * 0.12 + (rnd() - 0.5) * 0.05;
        hh = (wx + wy) * 0.35 + slub * 0.4;
      } else if (kind === 'lime') {
        // 라임워시: 다층 구름 얼룩 + 붓결
        const f = nC(x / 40, y / 40) * 0.5 + nB(x / 14, y / 14) * 0.3 + nA(x / 5, y / 5) * 0.2;
        const brush = nA(x * 0.05 + y * 0.03, y * 0.4 - x * 0.1);
        v = (f - 0.5) * 0.22 + (brush - 0.5) * 0.06;
        hh = f * 0.6 + brush * 0.4;
      } else {
        const roller = nA(x * 0.4, y * 0.4) * 0.6 + nC(x / 20, y / 20) * 0.4;
        v = (roller - 0.5) * 0.05;
        hh = roller;
      }
      const k = 1 + v;
      d[j] *= k; d[j + 1] *= k; d[j + 2] *= k;
      hgt[i] = hh;
    }
    ctx.putImageData(img, 0, 0);
    const conf = { silk: [1.6, 0.55], linen: [2.4, 0.9], lime: [1.2, 0.95], paint: [0.8, 0.8] }[kind];
    return { map: toTex(c, true), normalMap: toTex(normalFromArr(hgt, n, n, conf[0]), false), roughness: conf[1], size };
  } else if (kind === 'floral') {
    // 빈티지 잔꽃 패턴
    const step = n / 4;
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
      const cx = i * step + (j % 2 ? step / 2 : 0) + step / 4, cy = j * step + step / 4;
      for (const ox of [0, n, -n]) {
        const x = cx + ox, y = cy;
        ctx.strokeStyle = accent[2]; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(x, y + 6); ctx.quadraticCurveTo(x - 10, y + 26, x - 4, y + 44); ctx.stroke();
        ctx.fillStyle = accent[2];
        for (const [lx, ly, a] of [[-8, 26, -0.8], [2, 36, 0.7]]) { ctx.beginPath(); ctx.ellipse(x + lx, y + ly, 3.5, 8, a, 0, Math.PI * 2); ctx.fill(); }
        ctx.fillStyle = accent[0];
        for (let p = 0; p < 5; p++) { const t = p * Math.PI * 2 / 5; ctx.beginPath(); ctx.ellipse(x + Math.cos(t) * 7, y + Math.sin(t) * 7, 6, 4, t, 0, Math.PI * 2); ctx.fill(); }
        ctx.fillStyle = accent[1]; ctx.beginPath(); ctx.arc(x, y, 3.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = accent[0]; ctx.globalAlpha = 0.5;
        ctx.beginPath(); ctx.arc(x + step / 2 + rr(-4, 4), y + step / 2.4, 2.5, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
      }
    }
    for (let y = 0; y < n; y += 3) { hctx.fillStyle = `rgba(0,0,0,${rr(0.02, 0.12)})`; hctx.fillRect(0, y, n, 1); }
    strength = 1.4; rough = 0.8;
  } else if (kind === 'stripe') {
    const k = 8;
    for (let i = 0; i < k; i++) {
      ctx.fillStyle = accent; ctx.globalAlpha = 0.55; ctx.fillRect(i * n / k, 0, n / k / 3, n);
      ctx.globalAlpha = 0.25; ctx.fillRect(i * n / k + n / k / 3 + 4, 0, 3, n); ctx.globalAlpha = 1;
      hctx.fillStyle = 'rgba(255,255,255,0.15)'; hctx.fillRect(i * n / k, 0, n / k / 3, n);
    }
    noise(ctx, n, 8000, 0.04);
    strength = 1; rough = 0.75;
  } else if (kind === 'tile') {
    const tw = n / 2, th = n / 4;
    ctx.fillStyle = '#c9c4ba'; ctx.fillRect(0, 0, n, n);
    hctx.fillStyle = '#202020'; hctx.fillRect(0, 0, n, n);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 2; i++) {
      ctx.fillStyle = hsl(40, 12, 92 + rr(-2, 2)); ctx.fillRect(i * tw + 2, j * th + 2, tw - 4, th - 4);
      hctx.fillStyle = '#b0b0b0'; hctx.fillRect(i * tw + 2, j * th + 2, tw - 4, th - 4);
    }
    strength = 2; rough = 0.2;
  }
  noise(ctx, n, 12000, 0.035);
  noise(hctx, n, 30000, 0.12);
  return { map: toTex(c, true), normalMap: toTex(normalFromHeight(hc, strength), false), roughness: rough, size };
}

// 가구용 무늬목: 연속된 결(타일 크기 size m)
export function veneer({ base, size = 0.8, darkness = 1, s = 5 }) {
  srand(s);
  const n = 512;
  const n1 = vnoise(256), n2 = vnoise(256);
  const cols = 3, cw = n / cols;
  const planks = [0, 1, 2].map(() => plankParams(base, 2, 0.7));
  const c = canvas(n), ctx = c.getContext('2d');
  const img = ctx.createImageData(n, n), d = img.data;
  const hgt = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const ci = Math.min(cols - 1, Math.floor(x / cw));
    const P = planks[ci];
    const line = grainAt(P, x - ci * cw, y, cw, n, n1, n2);
    const sh = 1 - darkness * 0.35 * line;
    const i = y * n + x, j = i * 4;
    d[j] = P.rgb[0] * sh; d[j + 1] = P.rgb[1] * sh; d[j + 2] = P.rgb[2] * sh; d[j + 3] = 255;
    hgt[i] = 0.5 - line * 0.15;
  }
  ctx.putImageData(img, 0, 0);
  return { map: toTex(c, true), normalMap: toTex(normalFromArr(hgt, n, n, 1.5), false), size };
}

// 패브릭 직조 노멀
export function weave({ fine = 2, s = 9 }) {
  srand(s);
  const n = 256;
  const hc = canvas(n), c = canvas(n);
  const hctx = hc.getContext('2d'), ctx = c.getContext('2d');
  hctx.fillStyle = '#808080'; hctx.fillRect(0, 0, n, n);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, n, n);
  const st = 4 * fine;
  for (let y = 0; y < n; y += st) for (let x = 0; x < n; x += st) {
    const over = ((x / st) + (y / st)) % 2 === 0;
    const g = hctx.createLinearGradient(x, y, over ? x + st : x, over ? y : y + st);
    g.addColorStop(0, '#606060'); g.addColorStop(0.5, '#c0c0c0'); g.addColorStop(1, '#606060');
    hctx.fillStyle = g; hctx.fillRect(x, y, st, st);
    const v = Math.round(rr(225, 255)); ctx.fillStyle = `rgb(${v},${v},${v})`; ctx.fillRect(x, y, st, st);
  }
  noise(hctx, n, 6000, 0.2);
  noise(ctx, n, 6000, 0.08);
  return { map: toTex(c, true), normalMap: toTex(normalFromHeight(hc, 2.5), false) };
}

// 러그
export function rug({ kind = 'persian', s = 21 }) {
  srand(s);
  const W2 = 1024, H2 = 704;
  const c = canvas(W2, H2);
  const ctx = c.getContext('2d');
  if (kind === 'persian') {
    const red = '#8e2f25', navy = '#1f2b45', cream = '#e8d9b8', gold = '#c08a3e', rose = '#b8564a';
    ctx.fillStyle = red; ctx.fillRect(0, 0, W2, H2);
    const band = (m, col, w) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.strokeRect(m, m, W2 - 2 * m, H2 - 2 * m); };
    ctx.fillStyle = navy; ctx.fillRect(30, 30, W2 - 60, H2 - 60);
    ctx.fillStyle = red; ctx.fillRect(90, 90, W2 - 180, H2 - 180);
    band(30, cream, 6); band(90, cream, 6); band(60, gold, 3);
    for (let i = 0; i < 46; i++) { const t = i / 46; for (const [x, y] of [[40 + t * (W2 - 80), 60], [40 + t * (W2 - 80), H2 - 60]]) { ctx.fillStyle = i % 2 ? rose : gold; ctx.beginPath(); ctx.arc(x, y, 9, 0, 7); ctx.fill(); } }
    for (let i = 0; i < 30; i++) { const t = i / 30; for (const [x, y] of [[60, 40 + t * (H2 - 80)], [W2 - 60, 40 + t * (H2 - 80)]]) { ctx.fillStyle = i % 2 ? rose : gold; ctx.beginPath(); ctx.arc(x, y, 9, 0, 7); ctx.fill(); } }
    // 메달리온
    const cx = W2 / 2, cy = H2 / 2;
    for (let r = 230, k = 0; r > 20; r -= 26, k++) {
      ctx.fillStyle = [navy, cream, rose, gold, red, navy, cream, rose, gold][k % 9];
      ctx.beginPath();
      for (let a = 0; a <= 64; a++) { const t = a / 64 * Math.PI * 2; const rad = r * (1 + 0.12 * Math.cos(t * 8)); ctx.lineTo(cx + Math.cos(t) * rad * 1.35, cy + Math.sin(t) * rad * 0.82); }
      ctx.fill();
    }
    for (const [x, y] of [[170, 170], [W2 - 170, 170], [170, H2 - 170], [W2 - 170, H2 - 170]]) {
      for (let r = 70, k = 0; r > 10; r -= 15, k++) { ctx.fillStyle = [navy, gold, cream, rose][k % 4]; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }
    }
    for (let i = 0; i < 200; i++) { ctx.fillStyle = [gold, cream, navy][i % 3]; ctx.globalAlpha = 0.6; const x = rr(110, W2 - 110), y = rr(110, H2 - 110); if (Math.hypot((x - cx) / 1.35, (y - cy) / 0.82) < 280) continue; ctx.beginPath(); ctx.ellipse(x, y, 5, 10, rnd() * 3, 0, 7); ctx.fill(); }
    ctx.globalAlpha = 1;
    // 빛바램(빈티지 워싱)
    for (let i = 0; i < 90; i++) { const x = rnd() * W2, y = rnd() * H2, r = rr(40, 160); const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(240,225,200,0.12)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, 2 * r, 2 * r); }
  } else if (kind === 'kilim') {
    const cols = ['#b5562f', '#e3d3b1', '#2f3f4a', '#c9973f', '#6b7a4b'];
    ctx.fillStyle = cols[1]; ctx.fillRect(0, 0, W2, H2);
    for (let row = 0; row < 8; row++) {
      const y = row * H2 / 8, col = cols[row % cols.length];
      for (let i = 0; i < 12; i++) { const x = i * W2 / 12; ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x, y + H2 / 16); ctx.lineTo(x + W2 / 24, y); ctx.lineTo(x + W2 / 12, y + H2 / 16); ctx.lineTo(x + W2 / 24, y + H2 / 8); ctx.fill(); ctx.fillStyle = cols[(row + 2) % 5]; ctx.fillRect(x + W2 / 24 - 6, y + H2 / 16 - 6, 12, 12); }
    }
  } else {
    // 황마
    const img = ctx.createImageData(W2, H2), d = img.data;
    for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) {
      const cell = ((x >> 3) + (y >> 3)) & 1, bx = x & 7, by = y & 7;
      const ridge = cell ? Math.sin(bx / 8 * Math.PI) : Math.sin(by / 8 * Math.PI);
      const k = 0.72 + ridge * 0.28 + (rnd() - 0.5) * 0.1;
      const j = (y * W2 + x) * 4; d[j] = 181 * k; d[j + 1] = 155 * k; d[j + 2] = 114 * k; d[j + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }
  // 파일(털) 느낌
  noise(ctx, W2, W2 * H2, 0.09);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

// 액자 그림(빈티지 보태니컬·추상)
export function artwork(kind, s) {
  srand(s);
  const c = canvas(512); const ctx = c.getContext('2d');
  const paper = ['#efe6d2', '#e9dcc0', '#f1e9da'][s % 3];
  ctx.fillStyle = paper; ctx.fillRect(0, 0, 512, 512);
  if (kind === 'botanical') {
    ctx.strokeStyle = '#4f5a35'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(256, 470); ctx.bezierCurveTo(240, 340, 290, 220, 250, 70); ctx.stroke();
    for (let i = 0; i < 9; i++) {
      const y = 430 - i * 40, side = i % 2 ? 1 : -1;
      ctx.fillStyle = ['#6a7a44', '#56653a', '#7d8a55'][i % 3];
      ctx.beginPath(); ctx.ellipse(256 + side * 45, y, 48, 16, side * -0.5, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(40,50,25,.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(256, y + 8); ctx.lineTo(256 + side * 90, y - side * 10); ctx.stroke();
    }
    ctx.fillStyle = '#b8563d'; ctx.beginPath(); ctx.arc(252, 70, 22, 0, 7); ctx.fill();
    ctx.fillStyle = '#5b4a36'; ctx.font = 'italic 22px serif'; ctx.textAlign = 'center'; ctx.fillText('Olea europaea', 256, 500);
  } else if (kind === 'sun') {
    ctx.fillStyle = '#c9773f'; ctx.beginPath(); ctx.arc(256, 230, 120, 0, 7); ctx.fill();
    ctx.fillStyle = '#6f7a4a'; ctx.fillRect(0, 300, 512, 212);
    ctx.fillStyle = '#2f3f4a'; ctx.beginPath(); ctx.moveTo(0, 360); ctx.quadraticCurveTo(256, 280, 512, 380); ctx.lineTo(512, 512); ctx.lineTo(0, 512); ctx.fill();
  } else if (kind === 'music') {
    ctx.strokeStyle = '#3b3128'; ctx.lineWidth = 1.5;
    for (let st = 0; st < 6; st++) for (let l = 0; l < 5; l++) { const y = 60 + st * 72 + l * 8; ctx.beginPath(); ctx.moveTo(40, y); ctx.lineTo(472, y); ctx.stroke(); }
    ctx.fillStyle = '#3b3128';
    for (let st = 0; st < 6; st++) for (let i = 0; i < 14; i++) { const x = 70 + i * 29, y = 60 + st * 72 + Math.floor(rnd() * 9) * 4; ctx.beginPath(); ctx.ellipse(x, y, 5, 3.6, -0.4, 0, 7); ctx.fill(); ctx.fillRect(x + 4, y - 24, 1.5, 24); }
  } else {
    const cols = ['#b5562f', '#2f3f4a', '#c9973f', '#6b7a4b', '#e3d3b1'];
    for (let i = 0; i < 7; i++) { ctx.fillStyle = cols[i % 5]; ctx.beginPath(); ctx.arc(rr(80, 430), rr(80, 430), rr(40, 120), rr(0, 3), rr(3, 6.3)); ctx.fill(); }
  }
  noise(ctx, 512, 512 * 512, 0.05);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// 책등
export function bookSpines(s) {
  srand(s);
  const c = canvas(256); const ctx = c.getContext('2d');
  let x = 0;
  const cols = ['#7b2d26', '#2f3f4a', '#c9973f', '#4f5a35', '#e3d3b1', '#5a3a24', '#8b5e3c', '#3d3d3d', '#a6532f'];
  while (x < 256) { const w = rr(8, 22); ctx.fillStyle = cols[Math.floor(rnd() * cols.length)]; ctx.fillRect(x, 0, w, 256); ctx.fillStyle = 'rgba(255,230,180,.5)'; ctx.fillRect(x + 2, 40, w - 4, 3); ctx.fillRect(x + 2, 200, w - 4, 3); ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(x + w - 1, 0, 1, 256); x += w; }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping;
  return t;
}

// 엔지니어드 스톤 상판: 미색 바탕 + 미세 입자
export function quartz() {
  srand(77);
  const n = 512, c = canvas(n), ctx = c.getContext('2d');
  ctx.fillStyle = '#e9e3d7'; ctx.fillRect(0, 0, n, n);
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = ['rgba(150,138,120,.35)', 'rgba(255,255,255,.6)', 'rgba(112,100,84,.3)', 'rgba(196,180,152,.45)'][Math.floor(rnd() * 4)];
    ctx.beginPath(); ctx.arc(rnd() * n, rnd() * n, rr(0.6, 2.2), 0, 7); ctx.fill();
  }
  const t = toTex(c, true); t.repeat.set(1 / 0.6, 1 / 0.6); return t;
}

// 세로 골(모루) 유리 노멀맵
export function flutes() {
  const n = 128, h = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) h[y * n + x] = Math.abs(Math.sin(x / n * Math.PI * 8));
  const t = toTex(normalFromArr(h, n, n, 6), false); t.repeat.set(8, 8); return t;
}
