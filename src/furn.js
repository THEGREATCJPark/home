// 절차적 가구 라이브러리. 모든 가구는 바닥 중심이 원점, 정면이 로컬 +z.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { M, texEvents as texReady } from './mats.js';
import { rug as rugTex, artwork, bookSpines, srand, rnd } from './tex.js';

// 박스 면마다 실제 치수(m)로 UV를 맞춰 결이 늘어나지 않게
export function scaleBoxUV(g, w, h, d) {
  const uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  if (g.groups.length === 6) {
    const idx = g.index;
    const seen = new Set();
    g.groups.forEach((gr, i) => {
      const [su, sv] = dims[i];
      for (let k = gr.start; k < gr.start + gr.count; k++) {
        const vi = idx ? idx.getX(k) : k;
        if (seen.has(vi)) continue; seen.add(vi);
        uv.setXY(vi, uv.getX(vi) * su, uv.getY(vi) * sv);
      }
    });
  } else {
    const s = Math.max(w, h, d);
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * s, uv.getY(i) * s);
  }
  uv.needsUpdate = true;
}

export function B(p, w, h, d, mat, x = 0, y = 0, z = 0, r = 0) {
  let g;
  if (r > 0) { g = new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2, h / 2, d / 2) * 0.999); scaleBoxUV(g, w, h, d); }
  else { g = new THREE.BoxGeometry(w, h, d); scaleBoxUV(g, w, h, d); }
  const m = new THREE.Mesh(g, mat);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  p.add(m);
  return m;
}
// y 는 바닥면 기준(박스 아래가 y)
const Bf = (p, w, h, d, mat, x, y, z, r) => B(p, w, h, d, mat, x, y + h / 2, z, r);

export function C(p, rt, rb, h, mat, x = 0, y = 0, z = 0, seg = 24) {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg);
  const uv = g.attributes.uv; const circ = Math.PI * (rt + rb);
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * circ, uv.getY(i) * h);
  const m = new THREE.Mesh(g, mat);
  m.position.set(x, y + h / 2, z);
  m.castShadow = true; m.receiveShadow = true;
  p.add(m);
  return m;
}

function legs(p, w, d, h, mat, inset = 0.05, r = 0.018, taper = 0.7) {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const l = C(p, r * taper, r, h, mat, sx * (w / 2 - inset), 0, sz * (d / 2 - inset), 10);
    l.rotation.z = sx * 0.06; l.rotation.x = -sz * 0.06;
  }
}

function lampLight(p, x, y, z, intensity = 1, dist = 4.5, color = '#ffe0c0') {
  const l = new THREE.PointLight(color, intensity, dist, 2);
  l.position.set(x, y, z);
  l.userData.lamp = true; l.userData.base = intensity;
  p.add(l);
  return l;
}

// ── 침실
export function bed({ w = 1.8, l = 2.0, fabric = 'rust' } = {}) {
  const g = new THREE.Group();
  const fw = w + 0.1, fl = l + 0.1;
  Bf(g, fw, 0.22, fl, M.walnut, 0, 0.1, 0, 0.02);
  legs(g, fw, fl, 0.12, M.walnut, 0.08, 0.025);
  // 헤드보드: 채널 터프팅 벨벳
  const hb = M.fabric[fabric];
  Bf(g, fw + 0.1, 1.15, 0.08, M.walnut, 0, 0, -fl / 2 - 0.02, 0.02);
  const n = 7;
  for (let i = 0; i < n; i++) {
    const cw = (fw + 0.02) / n;
    Bf(g, cw - 0.006, 0.78, 0.09, hb, -fw / 2 + cw / 2 + i * cw + 0.01, 0.38, -fl / 2 + 0.04, 0.04);
  }
  // 매트리스 + 이불
  Bf(g, w, 0.24, l, M.sheet, 0, 0.3, 0.02, 0.06);
  const duvet = Bf(g, w + 0.06, 0.1, l * 0.72, M.fabric.linen, 0, 0.5, l * 0.14, 0.05);
  duvet.scale.y = 1;
  Bf(g, w + 0.08, 0.06, 0.55, M.fabric.mustard, 0, 0.56, l / 2 - 0.35, 0.03); // 풋 스로우
  for (const sx of [-0.45, 0.45]) {
    const pl = Bf(g, 0.68, 0.16, 0.45, M.sheet, sx * w, 0.52, -l / 2 + 0.3, 0.07); pl.rotation.x = -0.25;
    const pl2 = Bf(g, 0.55, 0.14, 0.4, M.fabric.oat, sx * w * 0.95, 0.58, -l / 2 + 0.48, 0.06); pl2.rotation.x = -0.35;
  }
  Bf(g, 0.45, 0.12, 0.3, M.fabric.olive, 0, 0.6, -l / 2 + 0.62, 0.05).rotation.x = -0.3;
  return g;
}

export function nightstand({ lamp = true, w = 0.45 } = {}) {
  const g = new THREE.Group();
  Bf(g, w, 0.42, 0.4, M.walnut, 0, 0.14, 0, 0.012);
  legs(g, w, 0.4, 0.15, M.walnut, 0.04, 0.015);
  B(g, w - 0.04, 0.003, 0.002, M.darkwood, 0, 0.36, 0.201);
  B(g, 0.06, 0.012, 0.015, M.brass, 0, 0.45, 0.205);
  B(g, 0.06, 0.012, 0.015, M.brass, 0, 0.27, 0.205);
  if (lamp) tableLamp(g, 0, 0.56, -0.03, true);
  // 책 한 권
  Bf(g, 0.16, 0.03, 0.22, M.fabric.rust, 0.1, 0.56, 0.06).rotation.y = 0.3;
  return g;
}

export function tableLamp(p, x, y, z, light) {
  const base = C(p, 0.05, 0.075, 0.24, M.terracotta, x, y, z, 20);
  void base;
  C(p, 0.008, 0.008, 0.08, M.brass, x, y + 0.24, z, 8);
  const sh = C(p, 0.09, 0.15, 0.2, M.shade, x, y + 0.3, z, 24);
  sh.material = M.shade; sh.castShadow = false;
  if (light) lampLight(p, x, y + 0.38, z, 0.9, 3.5);
}

export function dresser({ w = 1.2, d = 0.45, h = 0.8, mirror = true } = {}) {
  const g = new THREE.Group();
  Bf(g, w, h - 0.15, d, M.walnut, 0, 0.15, 0, 0.012);
  legs(g, w, d, 0.16, M.walnut, 0.05, 0.016);
  const rows = 3;
  for (let r = 0; r < rows; r++) for (let c = 0; c < 2; c++) {
    const dw = w / 2 - 0.03, dh = (h - 0.2) / rows - 0.02;
    const x = (c - 0.5) * w / 2, y = 0.18 + r * (dh + 0.02) + dh / 2;
    B(g, dw, dh, 0.012, M.walnut, x, y, d / 2 + 0.004);
    B(g, 0.08, 0.012, 0.02, M.brass, x, y, d / 2 + 0.016);
  }
  if (mirror) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.02, 48), M.brass);
    m.rotation.x = Math.PI / 2; m.position.set(0, h + 0.55, -d / 2 + 0.02); g.add(m);
    const mm = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.022, 48), M.mirror);
    mm.rotation.x = Math.PI / 2; mm.position.set(0, h + 0.55, -d / 2 + 0.025); g.add(mm);
  }
  // 소품
  C(g, 0.05, 0.04, 0.18, M.ceramic, -w / 3, h, 0, 16);
  plantSmall(g, w / 3, h, 0);
  return g;
}

export function rug({ w = 2.4, d = 1.7, kind = 'persian', s = 21 } = {}) {
  const g = new THREE.Group();
  const t = rugTex({ kind, s });
  const mat = new THREE.MeshStandardMaterial({ map: t, roughness: 1 });
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.012, d), [M.paper, M.paper, mat, M.paper, M.paper, M.paper]);
  m.position.y = 0.006; m.receiveShadow = true;
  g.add(m);
  g.userData.flat = true;
  return g;
}

// ── 거실
export function sofa({ w = 2.4, d = 0.95, fabric = 'olive' } = {}) {
  const g = new THREE.Group();
  const f = M.fabric[fabric];
  Bf(g, w, 0.24, d, f, 0, 0.12, 0, 0.06);
  for (const sx of [-1, 1]) Bf(g, 0.2, 0.62, d, f, sx * (w / 2 - 0.1), 0.1, 0, 0.09);
  Bf(g, w - 0.04, 0.5, 0.22, f, 0, 0.32, -d / 2 + 0.11, 0.08);
  const n = 3, cw = (w - 0.4) / n;
  for (let i = 0; i < n; i++) {
    Bf(g, cw - 0.01, 0.16, d - 0.28, f, -w / 2 + 0.2 + cw / 2 + i * cw, 0.36, 0.1, 0.07);
    const bc = Bf(g, cw - 0.02, 0.48, 0.18, f, -w / 2 + 0.2 + cw / 2 + i * cw, 0.48, -d / 2 + 0.28, 0.08);
    bc.rotation.x = -0.12;
  }
  for (const sx of [-1, 1]) {
    const p = Bf(g, 0.45, 0.42, 0.13, sx < 0 ? M.fabric.mustard : M.fabric.rust, sx * (w / 2 - 0.42), 0.5, -d / 2 + 0.42, 0.06);
    p.rotation.set(-0.2, sx * 0.25, sx * 0.08);
  }
  legs(g, w - 0.1, d - 0.1, 0.12, M.walnut, 0.04, 0.02);
  // 니트 블랭킷
  Bf(g, 0.5, 0.03, d - 0.1, M.fabric.oat, -w / 2 + 0.25, 0.62, 0.02, 0.01);
  return g;
}

export function armchair({ fabric = 'cognac' } = {}) {
  const g = new THREE.Group();
  const f = M.fabric[fabric];
  // 우드 프레임 라운지 체어
  for (const sx of [-1, 1]) {
    Bf(g, 0.05, 0.55, 0.78, M.walnut, sx * 0.36, 0.05, 0, 0.02);
    Bf(g, 0.08, 0.04, 0.7, M.walnut, sx * 0.36, 0.58, 0.02, 0.02);
  }
  Bf(g, 0.68, 0.14, 0.68, f, 0, 0.24, 0.04, 0.05);
  const back = Bf(g, 0.66, 0.6, 0.14, f, 0, 0.36, -0.3, 0.05); back.rotation.x = -0.25;
  Bf(g, 0.66, 0.04, 0.05, M.walnut, 0, 0.18, 0.36, 0.01);
  Bf(g, 0.66, 0.04, 0.05, M.walnut, 0, 0.18, -0.36, 0.01);
  return g;
}

export function coffeeTable({ r = 0.45 } = {}) {
  const g = new THREE.Group();
  const top = C(g, r, r, 0.04, M.walnut, 0, 0.38, 0, 48);
  void top;
  C(g, r * 0.9, r * 0.9, 0.02, M.walnut, 0, 0.12, 0, 48);
  for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3; C(g, 0.022, 0.022, 0.38, M.walnut, Math.cos(a) * r * 0.75, 0, Math.sin(a) * r * 0.75, 10); }
  // 책·캔들·트레이
  Bf(g, 0.26, 0.04, 0.2, M.fabric.navy, -0.12, 0.42, 0.05).rotation.y = 0.2;
  Bf(g, 0.22, 0.03, 0.17, M.fabric.mustard, -0.12, 0.46, 0.05).rotation.y = -0.1;
  C(g, 0.1, 0.1, 0.015, M.brass, 0.15, 0.42, -0.08, 24);
  C(g, 0.035, 0.035, 0.08, M.ceramic, 0.15, 0.435, -0.08, 16);
  return g;
}

export function sideTable() {
  const g = new THREE.Group();
  C(g, 0.22, 0.22, 0.03, M.walnut, 0, 0.52, 0, 32);
  C(g, 0.03, 0.05, 0.52, M.brass, 0, 0, 0, 12);
  C(g, 0.16, 0.18, 0.02, M.brass, 0, 0, 0, 24);
  C(g, 0.04, 0.035, 0.1, M.ceramic, 0.05, 0.55, 0, 16);
  return g;
}

export function tvConsole({ w = 1.8 } = {}) {
  const g = new THREE.Group();
  Bf(g, w, 0.42, 0.42, M.walnut, 0, 0.14, 0, 0.01);
  legs(g, w, 0.42, 0.15, M.walnut, 0.06, 0.018);
  // 슬랫(립) 도어
  const n = Math.floor(w / 0.025);
  for (let i = 0; i < n; i++) B(g, 0.014, 0.36, 0.012, M.walnut, -w / 2 + 0.02 + i * (w - 0.04) / n, 0.35, 0.212);
  // TV 65"
  const tv = new THREE.Group(); tv.position.set(0, 0.56, -0.08); g.add(tv);
  Bf(tv, 1.45, 0.84, 0.03, M.black, 0, 0.08, 0, 0.005);
  B(tv, 1.43, 0.82, 0.002, M.screen, 0, 0.5, 0.016);
  Bf(tv, 0.4, 0.02, 0.2, M.black, 0, 0, 0.02);
  Bf(tv, 0.05, 0.08, 0.05, M.black, 0, 0, 0);
  // 소품
  plantSmall(g, w / 2 - 0.15, 0.56, 0.02);
  Bf(g, 0.3, 0.05, 0.22, M.fabric.rust, -w / 2 + 0.25, 0.56, 0.02);
  C(g, 0.06, 0.07, 0.22, M.terracotta, -w / 2 + 0.25, 0.61, 0.02, 16);
  return g;
}

export function bookshelf({ w = 0.8, h = 1.9, d = 0.32, s = 3 } = {}) {
  const g = new THREE.Group();
  const t = 0.022;
  for (const sx of [-1, 1]) Bf(g, t, h, d, M.walnut, sx * (w / 2 - t / 2), 0, 0);
  Bf(g, w, t, d, M.walnut, 0, h - t, 0);
  B(g, w - 2 * t, h - t, 0.008, M.darkwood, 0, (h - t) / 2, -d / 2 + 0.004);
  const shelves = 5;
  srand(s);
  for (let i = 0; i < shelves; i++) {
    const y = 0.05 + i * (h - 0.1) / shelves;
    Bf(g, w - 2 * t, t, d - 0.01, M.walnut, 0, y, 0);
    if (i === 4 && rnd() < 2) { plantSmall(g, w * 0.2, y + t, 0); }
    const bw = (w - 2 * t) * (i === 4 ? 0.5 : 0.82);
    const bh = 0.22 + rnd() * 0.06;
    const tex = bookSpines(s * 10 + i);
    tex.repeat.set(bw / 0.6, 1);
    const bm = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 });
    const mats = [M.paper, M.paper, M.paper, M.paper, bm, M.paper];
    const bk = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, d * 0.75), mats);
    bk.position.set(-w / 2 + t + bw / 2 + 0.01, y + t + bh / 2, 0.01);
    bk.castShadow = bk.receiveShadow = true;
    g.add(bk);
  }
  return g;
}

export function floorLamp({ light = true } = {}) {
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const a = i * Math.PI * 2 / 3;
    const l = C(g, 0.012, 0.014, 1.45, M.walnut, Math.cos(a) * 0.12, 0, Math.sin(a) * 0.12, 8);
    l.rotation.set(Math.sin(a) * 0.09, 0, -Math.cos(a) * 0.09);
  }
  const sh = C(g, 0.16, 0.24, 0.32, M.shade, 0, 1.38, 0, 28); sh.castShadow = false;
  if (light) lampLight(g, 0, 1.5, 0, 1.3, 5);
  return g;
}

export function plantSmall(p, x, y, z) {
  C(p, 0.06, 0.045, 0.1, M.terracotta, x, y, z, 14);
  for (let i = 0; i < 5; i++) {
    const lf = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), i % 2 ? M.leaf : M.leaf2);
    lf.scale.set(1, 0.5, 0.6); lf.position.set(x + Math.cos(i * 1.3) * 0.04, y + 0.13 + i * 0.012, z + Math.sin(i * 1.3) * 0.04);
    lf.rotation.y = i; lf.castShadow = true; p.add(lf);
  }
}

// 잎 하나: 잎맥 방향으로 휘고 가장자리가 둥근 잎 형상
let leafGeoCache = null;
function leafGeo() {
  if (leafGeoCache) return leafGeoCache;
  const g = new THREE.PlaneGeometry(1, 1, 6, 10);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i) + 0.5; // y: 0(잎자루)~1(끝)
    const wdt = Math.sin(Math.PI * Math.pow(y, 0.8)) * (1 - 0.15 * y);
    pos.setXYZ(i, x * wdt, y, -0.18 * y * y + Math.abs(x) * 0.12 * wdt);
  }
  g.computeVertexNormals();
  leafGeoCache = g;
  return g;
}

export function plant({ h = 1.4, s = 1 } = {}) {
  // 떡갈고무나무(피들리프) 느낌: 줄기 + 휘어진 큰 잎 다수, 잎마다 색 편차
  const g = new THREE.Group();
  srand(s);
  C(g, 0.2, 0.15, 0.36, M.terracotta, 0, 0, 0, 28);
  C(g, 0.205, 0.205, 0.025, M.terracotta, 0, 0.34, 0, 28);
  C(g, 0.19, 0.19, 0.01, new THREE.MeshStandardMaterial({ color: '#3a2b1e', roughness: 1 }), 0, 0.35, 0, 24);
  const stems = 3;
  const greens = ['#3f5e2c', '#4d6b35', '#567a3a', '#36522a', '#5f7f3f'].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, side: THREE.DoubleSide }));
  for (let k = 0; k < stems; k++) {
    const lean = (k - 1) * 0.12 + (rnd() - 0.5) * 0.08;
    const sh = h * (0.75 + rnd() * 0.25) - 0.36;
    const st = C(g, 0.006, 0.011, sh, greens[0], 0, 0.35, 0, 6);
    st.rotation.z = lean; st.position.x = Math.sin(lean) * -sh / 2;
    const leaves = 9 + Math.floor(rnd() * 4);
    for (let i = 0; i < leaves; i++) {
      const t = 0.25 + (i / leaves) * 0.75;
      const y = 0.35 + t * sh * Math.cos(lean), x = -Math.sin(lean) * t * sh;
      const a = i * 2.4 + k;
      const size = 0.16 + 0.12 * (1 - Math.abs(t - 0.6)) + rnd() * 0.05;
      const lf = new THREE.Mesh(leafGeo(), greens[Math.floor(rnd() * greens.length)]);
      lf.scale.set(size * 0.75, size * 1.15, size);
      lf.position.set(x, y, 0);
      lf.rotation.set(0, a, 0);
      lf.rotateX(-0.9 - rnd() * 0.5);
      lf.castShadow = true; lf.receiveShadow = true;
      g.add(lf);
    }
  }
  return g;
}

export function artFrame({ w = 0.5, h = 0.65, kind = 'botanical', s = 1 } = {}) {
  const g = new THREE.Group();
  B(g, w, h, 0.025, M.walnut, 0, 0, 0);
  const art = new THREE.MeshStandardMaterial({ map: artwork(kind, s), roughness: 0.85 });
  B(g, w - 0.06, h - 0.06, 0.004, art, 0, 0, 0.014);
  return g;
}

export function curtain({ w = 2, h = 2.285, color = '#d8cbb2', velvet = false } = {}) {
  // 천장 레일 커튼: 창 전체를 덮는 쉬어 + 양옆에 모은 암막(velvet 이면 전체를 덮는 방음 커튼)
  const g = new THREE.Group();
  const mat = new THREE.MeshPhysicalMaterial({ color, roughness: 0.95, sheen: 0.35, sheenColor: new THREE.Color('#fff'), side: THREE.DoubleSide });
  const cloth = (pw, pleat, amp, m, x, z, seed) => {
    const seg = Math.max(24, Math.round(pw / pleat * 8));
    const geo = new THREE.PlaneGeometry(pw, h, seg, 6);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i), t = 0.5 - pos.getY(i) / h; // 0 위 → 1 아래
      const k = px / pleat * Math.PI * 2;
      pos.setZ(i, (Math.sin(k + Math.sin(px * 5 + seed) * 0.7) + 0.25 * Math.sin(k * 0.37 + seed)) * amp * (0.65 + 0.5 * t));
      pos.setX(i, px + Math.cos(k) * amp * 0.25);
    }
    geo.computeVertexNormals();
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, h / 2 + 0.006, z);
    o.castShadow = m !== M.sheer; o.receiveShadow = true;
    g.add(o);
  };
  if (velvet) cloth(w, 0.13, 0.035, mat, 0, 0, 1);
  else {
    cloth(w, 0.09, 0.016, M.sheer, 0, -0.035, 2);
    const pw = Math.min(0.42, w * 0.17);
    for (const sx of [-1, 1]) cloth(pw, 0.085, 0.036, mat, sx * (w / 2 - pw / 2), 0.045, sx);
  }
  Bf(g, w + 0.06, 0.014, 0.12, M.trim, 0, h, 0);
  return g;
}

// 템바보드(세로 살) 아트월: 뒤판 + 오크 살 + 양옆 간접조명
export function slatWall({ w = 2.2, h = 2.22 } = {}) {
  const g = new THREE.Group();
  Bf(g, w, h, 0.012, M.fabric.charcoal, 0, 0, 0.006);
  const n = Math.round(w / 0.036);
  for (let i = 0; i < n; i++) Bf(g, 0.024, h, 0.02, M.oak, -w / 2 + (i + 0.5) * w / n, 0, 0.022);
  for (const sx of [-1, 1]) { const l = Bf(g, 0.008, h, 0.01, M.led, sx * (w / 2 + 0.005), 0, 0.006); l.castShadow = false; }
  lampLight(g, 0, 1.75, 0.35, 0.45, 3);
  return g;
}

// 3연동 중문: 슬림 브론즈 프레임 + 모루유리
export function midDoor({ w = 1.65, h = 2.28 } = {}) {
  const g = new THREE.Group();
  const f = M.bronze;
  Bf(g, w, 0.05, 0.12, f, 0, h - 0.05, 0);
  for (const sx of [-1, 1]) Bf(g, 0.03, h, 0.12, f, sx * (w / 2 - 0.015), 0, 0);
  Bf(g, w, 0.006, 0.1, f, 0, 0, 0);
  const pw = (w - 0.06) / 3 + 0.03, ph = h - 0.06;
  [[-1, -0.036], [-0.62, 0], [-0.24, 0.036]].forEach(([k, z]) => {
    const p = new THREE.Group(); p.position.set(k * (w / 2 - 0.03 - pw / 2), 0.008, z); g.add(p);
    const b = 0.028, mid = 0.72;
    for (const sx of [-1, 1]) Bf(p, b, ph, 0.026, f, sx * (pw - b) / 2, 0, 0);
    for (const y of [0, mid, ph - b]) Bf(p, pw, b, 0.026, f, 0, y, 0);
    for (const [y0, y1] of [[b, mid], [mid + b, ph - b]]) {
      const gl = Bf(p, pw - 2 * b, y1 - y0, 0.006, M.fluted, 0, y0, 0);
      gl.userData.glass = true; gl.castShadow = false;
    }
  });
  return g;
}

// 두툼한 리넨 이불: 매트리스를 덮고 양옆·발치로 흘러내린다
export function duvet({ w = 1.86, l = 1.45, drop = 0.24 } = {}) {
  const g = new THREE.Group();
  const nx = 90, nz = 80, W2 = w + drop * 2, L2 = l + drop;
  const geo = new THREE.PlaneGeometry(W2, L2, nx, nz);
  const pos = geo.attributes.position;
  const over = (d) => { // 모서리를 둥글게 넘기는 단면: [수평, 낙차]
    const R = 0.05, q = R * Math.PI / 2;
    if (d <= 0) return [d, 0];
    if (d < q) return [R * Math.sin(d / R), R * (1 - Math.cos(d / R))];
    return [R, R + d - q];
  };
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i), pz = -pos.getY(i) + L2 / 2; // pz: 0(머리)~L2(발치)
    const [ox, dx] = over(Math.abs(px) - w / 2), [oz, dz] = over(pz - l);
    const x = Math.sign(px) * (w / 2 + ox), z = l + oz;
    const down = Math.max(dx, dz);
    const puff = 0.05 * Math.min(1, pz / 0.12) * (down > 0 ? Math.max(0, 1 - down * 6) : 1);
    const wr = 0.011 * Math.sin(px * 7 + Math.sin(pz * 5) * 1.7) * Math.sin(pz * 4.3 + px * 2)
      + 0.006 * Math.sin(px * 17 + pz * 11 + Math.sin(px * 6)) + 0.004 * Math.sin(pz * 26 - px * 9);
    const wave = down > 0.05 ? 0.014 * Math.sin((dx > dz ? pz : px) * 21) * Math.min(1, (down - 0.05) * 6) : 0;
    pos.setXYZ(i, x + (dx > dz ? Math.sign(px) * (wave + 0.012) : 0), puff + wr - down, z + (dz >= dx && dz > 0 ? wave + 0.012 : 0));
  }
  geo.computeVertexNormals();
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * W2, uv.getY(i) * L2);
  const mat = M.fabric.linen.clone(); mat.side = THREE.DoubleSide;
  // clone 시점에 텍스처가 아직 없을 수 있어 원본과 맵을 맞춘다
  const m = new THREE.Mesh(geo, mat);
  if (!mat.map) texReady.addEventListener('load', () => { if (!mat.map && M.fabric.linen.map) { for (const k of ['map', 'normalMap', 'roughnessMap']) mat[k] = M.fabric.linen[k]; mat.needsUpdate = true; } });
  m.castShadow = m.receiveShadow = true; m.position.z = -l / 2; g.add(m);
  // 접어 넘긴 윗단
  Bf(g, w + 0.03, 0.06, 0.3, M.fabric.oat, 0, 0.022, -l / 2 + 0.14, 0.028);
  return g;
}

// ── 작업방
export function desk({ w = 1.6, d = 0.7, dual = true, lamp = true, studio = false, gearOnly = false } = {}) {
  const g = new THREE.Group();
  if (gearOnly) {
    // 실사 책상 위에 올릴 장비만: 상판 높이(0.74)를 0으로 내린다
    const gear = desk({ w, d, dual, lamp, studio });
    gear.position.y = -0.74;
    for (const c of [...gear.children]) if (c.position.y < 0.73 && !c.isLight && !c.isGroup) gear.remove(c);
    g.add(gear);
    return g;
  }
  Bf(g, w, 0.035, d, M.walnut, 0, 0.705, 0, 0.008);
  for (const sx of [-1, 1]) {
    Bf(g, 0.05, 0.705, 0.05, M.walnut, sx * (w / 2 - 0.06), 0, d / 2 - 0.08);
    Bf(g, 0.05, 0.705, 0.05, M.walnut, sx * (w / 2 - 0.06), 0, -d / 2 + 0.08);
  }
  Bf(g, w - 0.15, 0.1, 0.02, M.walnut, 0, 0.6, -d / 2 + 0.08);
  const monitor = (x, ry, mw, mh) => {
    const mon = new THREE.Group(); mon.position.set(x, 0.74, -d / 2 + 0.2); mon.rotation.y = ry; g.add(mon);
    Bf(mon, mw + 0.02, mh + 0.02, 0.025, M.black, 0, 0.12, 0, 0.004);
    B(mon, mw, mh, 0.002, M.screen, 0, 0.13 + mh / 2, 0.013);
    Bf(mon, 0.04, 0.14, 0.03, M.blackMetal, 0, 0, -0.03);
    Bf(mon, 0.22, 0.012, 0.16, M.blackMetal, 0, 0, -0.02);
  };
  if (studio) monitor(0, 0, 0.86, 0.37);
  else if (dual) { monitor(-0.32, 0.18, 0.6, 0.35); monitor(0.32, -0.18, 0.6, 0.35); }
  else monitor(0, 0, 0.62, 0.36);
  if (studio) {
    // 스튜디오 모니터 스피커 + 49건반 MIDI 컨트롤러 + 오디오 인터페이스
    for (const sx of [-1, 1]) {
      const sp = speaker(); sp.position.set(sx * (w / 2 - 0.16), 0.74, -d / 2 + 0.2); sp.rotation.y = -sx * 0.35; g.add(sp);
    }
    Bf(g, 0.8, 0.04, 0.24, M.black, 0, 0.74, 0.12, 0.008);
    for (let i = 0; i < 29; i++) B(g, 0.024, 0.006, 0.12, M.ceramic, -0.35 + i * 0.025, 0.783, 0.16);
    Bf(g, 0.2, 0.05, 0.13, M.blackMetal, 0.55, 0.74, -0.05, 0.01);
    for (let i = 0; i < 2; i++) C(g, 0.012, 0.012, 0.01, M.brass, 0.5 + i * 0.06, 0.79, 0.015, 12);
  } else {
    Bf(g, 0.44, 0.02, 0.14, M.black, 0, 0.74, 0.08, 0.005);
    Bf(g, 0.06, 0.025, 0.1, M.black, 0.32, 0.743, 0.1, 0.01);
  }
  Bf(g, 0.9, 0.003, 0.38, new THREE.MeshStandardMaterial({ color: '#4b4038', roughness: 1 }), 0, 0.74, 0.06);
  if (lamp && studio) {
    B(g, 0.5, 0.018, 0.03, M.blackMetal, 0, 1.262, -d / 2 + 0.235);
    const l = B(g, 0.47, 0.004, 0.02, M.led, 0, 1.251, -d / 2 + 0.237); l.castShadow = false;
    lampLight(g, 0, 1.2, -d / 2 + 0.4, 0.6, 3);
  } else if (lamp) {
    const lx = studio ? -w / 2 + 0.12 : w / 2 - 0.15;
    C(g, 0.07, 0.07, 0.015, M.brass, lx, 0.74, -d / 2 + 0.15, 20);
    const arm = C(g, 0.008, 0.008, 0.45, M.brass, lx, 0.755, -d / 2 + 0.15, 8); arm.rotation.x = 0.35;
    const head = C(g, 0.03, 0.08, 0.12, M.brass, lx, 1.12, -d / 2 + 0.25, 16); head.rotation.x = 0.5;
    lampLight(g, lx, 1.05, -d / 2 + 0.3, 0.9, 3.5);
  }
  Bf(g, 0.22, 0.46, 0.45, M.black, -w / 2 + 0.2, 0, -d / 2 + 0.3, 0.01);
  return g;
}

export function speaker() {
  const g = new THREE.Group();
  Bf(g, 0.03, 0.03, 0.2, M.fabric.charcoal, 0, 0, 0); // 아이솔레이션 패드
  Bf(g, 0.19, 0.3, 0.24, M.walnut, 0, 0.03, 0, 0.012);
  const wf = new THREE.Mesh(new THREE.CircleGeometry(0.065, 32), M.black); wf.position.set(0, 0.13, 0.121); g.add(wf);
  const tw = new THREE.Mesh(new THREE.CircleGeometry(0.025, 24), M.blackMetal); tw.position.set(0, 0.26, 0.121); g.add(tw);
  return g;
}

// ── 녹음실 흡음재
export function acousticWall({ w = 1.2, h = 1.2, cols = 2, rows = 2, colors = ['oat', 'olive', 'oat', 'stone'], s = 0 } = {}) {
  const g = new THREE.Group();
  const gap = 0.03, pw = (w - gap * (cols - 1)) / cols, ph = (h - gap * (rows - 1)) / rows;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const k = colors[(r * 3 + c + s) % colors.length];
    Bf(g, pw, ph, 0.05, M.fabric[k], -w / 2 + pw / 2 + c * (pw + gap), r * (ph + gap), 0, 0.012);
  }
  return g;
}

export function diffuser({ w = 0.6, h = 0.6, n = 8, s = 3 } = {}) {
  // 스카이라인 디퓨저(오크 블록 깊이 랜덤)
  const g = new THREE.Group();
  srand(s);
  Bf(g, w, h, 0.02, M.walnut, 0, 0, -0.06);
  const c = w / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const dz = 0.02 + Math.floor(rnd() * 5) * 0.022;
    B(g, c - 0.004, c - 0.004, dz, M.oak, -w / 2 + c / 2 + i * c, c / 2 + j * c, -0.05 + dz / 2);
  }
  return g;
}

export function bassTrap({ h = 2.2, s = 0.4 } = {}) {
  // 모서리용 삼각 베이스트랩(로컬 +x, +z 방향으로 벽에 붙음)
  const shape = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(s, 0), new THREE.Vector2(0, s)]);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false });
  geo.rotateX(Math.PI / 2); geo.translate(0, h, 0);
  const m = new THREE.Mesh(geo, M.fabric.charcoal);
  m.castShadow = m.receiveShadow = true;
  const g = new THREE.Group(); g.add(m);
  return g;
}

export function acousticCloud({ w = 1.2, d = 0.8 } = {}) {
  const g = new THREE.Group();
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) C(g, 0.003, 0.003, 0.25, M.blackMetal, sx * (w / 2 - 0.05), 2.05, sz * (d / 2 - 0.05), 4);
  Bf(g, w, 0.08, d, M.fabric.oat, 0, 1.97, 0, 0.02);
  g.userData.ceilingItem = true;
  return g;
}

export function micStand() {
  // 콘덴서 마이크 + 팝필터 + 리플렉션 필터 + 헤드폰
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3; const l = Bf(g, 0.32, 0.015, 0.02, M.blackMetal, Math.cos(a) * 0.14, 0.02, Math.sin(a) * 0.14); l.rotation.y = -a; }
  C(g, 0.012, 0.012, 1.42, M.blackMetal, 0, 0.03, 0, 10);
  C(g, 0.03, 0.028, 0.17, M.chrome, 0, 1.42, 0.02, 24);
  const grill = new THREE.Mesh(new THREE.SphereGeometry(0.03, 20, 12), new THREE.MeshStandardMaterial({ color: '#c9c3b8', metalness: 0.9, roughness: 0.45 }));
  grill.position.set(0, 1.6, 0.02); grill.castShadow = true; g.add(grill);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.006, 8, 32), M.blackMetal); ring.position.set(0, 1.55, 0.15); g.add(ring);
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(0.072, 32), new THREE.MeshStandardMaterial({ color: '#111', transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
  mesh.position.set(0, 1.55, 0.15); g.add(mesh);
  const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.32, 28, 1, true, Math.PI / 2, Math.PI), new THREE.MeshStandardMaterial({ color: '#232321', roughness: 1, side: THREE.DoubleSide }));
  shield.position.set(0, 1.52, 0.02); shield.castShadow = true; g.add(shield);
  const hp = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.012, 8, 24, Math.PI), M.black); hp.position.set(0.05, 1.25, -0.02); hp.rotation.y = Math.PI / 2; g.add(hp);
  return g;
}

export function musicStand() {
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3; const l = Bf(g, 0.26, 0.012, 0.016, M.blackMetal, Math.cos(a) * 0.11, 0.02, Math.sin(a) * 0.11); l.rotation.y = -a; }
  C(g, 0.008, 0.008, 1.15, M.blackMetal, 0, 0.02, 0, 8);
  const p = Bf(g, 0.48, 0.32, 0.01, M.blackMetal, 0, 1.12, 0); p.rotation.x = -0.35;
  const sh = Bf(g, 0.42, 0.28, 0.003, M.paper, 0, 1.15, 0.012); sh.rotation.x = -0.35;
  return g;
}

export function guitar() {
  // 어쿠스틱 기타 + A형 스탠드
  const g = new THREE.Group();
  for (const sx of [-1, 1]) { const l = C(g, 0.008, 0.008, 0.45, M.blackMetal, sx * 0.12, 0, -0.08, 6); l.rotation.z = sx * 0.2; }
  const body = new THREE.Group(); body.position.set(0, 0.08, 0); body.rotation.x = -0.22; g.add(body);
  const top = new THREE.MeshPhysicalMaterial({ color: '#c08a4a', roughness: 0.3, clearcoat: 1 });
  for (const [y, r] of [[0.28, 0.19], [0.53, 0.145]]) { const c = C(body, r, r, 0.1, top, 0, y, 0, 40); c.rotation.x = Math.PI / 2; c.position.set(0, y, 0); }
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.045, 24), M.black); hole.position.set(0, 0.47, 0.051); body.add(hole);
  B(body, 0.05, 0.48, 0.025, M.walnut, 0, 0.9, 0.03);
  B(body, 0.08, 0.17, 0.02, M.walnut, 0, 1.2, 0.02);
  B(body, 0.11, 0.025, 0.02, M.darkwood, 0, 0.2, 0.06);
  return g;
}

export function officeChair({ fabric = 'cognac' } = {}) {
  const g = new THREE.Group();
  for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5; const l = Bf(g, 0.3, 0.025, 0.04, M.blackMetal, Math.cos(a) * 0.15, 0.04, Math.sin(a) * 0.15); l.rotation.y = -a; }
  C(g, 0.025, 0.025, 0.38, M.chrome, 0, 0.05, 0, 10);
  Bf(g, 0.5, 0.08, 0.48, M.fabric[fabric], 0, 0.43, 0, 0.03);
  const back = Bf(g, 0.46, 0.55, 0.06, M.fabric[fabric], 0, 0.55, -0.24, 0.03); back.rotation.x = -0.12;
  for (const sx of [-1, 1]) Bf(g, 0.04, 0.2, 0.3, M.blackMetal, sx * 0.25, 0.5, 0, 0.01);
  return g;
}

export function piano({ w = 1.42 } = {}) {
  const g = new THREE.Group();
  const d = 0.42;
  // 업라이트형 디지털 피아노(88건반)
  for (const sx of [-1, 1]) Bf(g, 0.04, 0.78, d, M.walnut, sx * (w / 2 - 0.02), 0, 0);
  Bf(g, w, 0.32, 0.26, M.walnut, 0, 0.78, -d / 2 + 0.13, 0.01);
  Bf(g, w - 0.08, 0.66, 0.02, M.walnut, 0, 0.06, -d / 2 + 0.03);
  Bf(g, w, 0.035, d, M.walnut, 0, 0.71, 0, 0.005);
  Bf(g, w - 0.08, 0.04, 0.12, M.walnut, 0, 0.02, 0.05); // 페달 박스
  for (let i = 0; i < 3; i++) Bf(g, 0.03, 0.01, 0.08, M.brass, (i - 1) * 0.07, 0.06, 0.13);
  // 건반
  const kw = (w - 0.12) / 52;
  const wkGeo = new THREE.BoxGeometry(kw * 0.94, 0.02, 0.15);
  for (let i = 0; i < 52; i++) { const k = new THREE.Mesh(wkGeo, M.ceramic); k.position.set(-w / 2 + 0.06 + kw / 2 + i * kw, 0.755, 0.1); k.receiveShadow = true; g.add(k); }
  const pat = [1, 1, 0, 1, 1, 1, 0];
  const bkGeo = new THREE.BoxGeometry(kw * 0.55, 0.022, 0.09);
  for (let i = 0; i < 51; i++) if (pat[(i + 5) % 7]) { const k = new THREE.Mesh(bkGeo, M.black); k.position.set(-w / 2 + 0.06 + (i + 1) * kw, 0.775, 0.065); k.castShadow = true; g.add(k); }
  // 보면대 + 악보
  const mr = Bf(g, w * 0.6, 0.22, 0.012, M.walnut, 0, 1.1, -0.08); mr.rotation.x = -0.25;
  const sh = Bf(g, 0.42, 0.28, 0.003, M.paper, 0, 1.12, -0.07); sh.rotation.x = -0.25;
  // 벤치
  const bench = new THREE.Group(); bench.position.z = 0.62; g.add(bench);
  Bf(bench, 0.75, 0.06, 0.34, M.fabric.brown, 0, 0.46, 0, 0.02);
  Bf(bench, 0.77, 0.05, 0.36, M.walnut, 0, 0.41, 0);
  legs(bench, 0.75, 0.34, 0.41, M.walnut, 0.04, 0.02, 0.8);
  return g;
}

// ── 옷방
const garmentCache = new Map();
// 옷걸이에 걸린 상의·코트 실루엣(옆에서 본 어깨 경사와 소매)
function garmentGeo(len) {
  const key = Math.round(len * 10);
  if (garmentCache.has(key)) return garmentCache.get(key);
  const L = key / 10, sh = new THREE.Shape();
  sh.moveTo(-0.05, 0); sh.quadraticCurveTo(0, -0.035, 0.05, 0);
  sh.lineTo(0.18, -0.055); sh.quadraticCurveTo(0.215, -0.075, 0.225, -0.13);
  sh.lineTo(0.25, -0.5); sh.lineTo(0.185, -0.51); sh.lineTo(0.178, -0.3);
  sh.lineTo(0.19, -L); sh.lineTo(-0.19, -L);
  sh.lineTo(-0.178, -0.3); sh.lineTo(-0.185, -0.51); sh.lineTo(-0.25, -0.5);
  sh.lineTo(-0.225, -0.13); sh.quadraticCurveTo(-0.215, -0.075, -0.18, -0.055); sh.lineTo(-0.05, 0);
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.011, bevelSize: 0.008, bevelSegments: 2, curveSegments: 5 });
  g.translate(0, 0, -0.006); g.rotateY(Math.PI / 2);
  garmentCache.set(key, g);
  return g;
}

export function wardrobe({ w = 2.4, d = 0.6, h = 2.25, open = false, s = 2 } = {}) {
  const g = new THREE.Group();
  const t = 0.02;
  for (let i = 0; i <= Math.round(w / 0.8); i++) Bf(g, t, h, d, M.walnut, -w / 2 + t / 2 + i * (w - t) / Math.round(w / 0.8), 0, 0);
  Bf(g, w, t, d, M.walnut, 0, h - t, 0);
  Bf(g, w, 0.08, d, M.darkwood, 0, 0, 0);
  B(g, w, h, 0.008, M.walnut, 0, h / 2, -d / 2 + 0.004);
  if (open) {
    // 오픈 행거 + 상부 선반 + 하부 서랍
    srand(s);
    Bf(g, w - 0.04, t, d - 0.02, M.walnut, 0, 1.85, 0);
    Bf(g, w - 0.04, 0.32, d - 0.02, M.walnut, 0, 0.08, 0);
    const units = Math.round(w / 0.8);
    for (let u = 0; u < units; u++) {
      const uw = (w - t) / units;
      const x0 = -w / 2 + t + u * uw;
      B(g, uw - 0.03, 0.12, 0.01, M.walnut, x0 + uw / 2 - 0.01, 0.25, d / 2 - 0.005);
      B(g, 0.1, 0.012, 0.02, M.brass, x0 + uw / 2 - 0.01, 0.25, d / 2 + 0.006);
      const rod = C(g, 0.012, 0.012, uw - 0.04, M.brass, x0 + uw / 2, 0, 0, 8);
      rod.rotation.z = Math.PI / 2; rod.position.y = 1.78;
      // 밝은 색 → 어두운 색으로 정돈해 건다
      const order = ['linen', 'linen', 'oat', 'oat', 'camel', 'stone', 'olive', 'navy', 'charcoal'];
      const n = Math.floor((uw - 0.14) / 0.052), long = u % 2 === (s % 2);
      for (let i = 0; i < n; i++) {
        const x = x0 + 0.06 + (i + 0.5) * (uw - 0.14) / n + (rnd() - 0.5) * 0.01;
        const k = order[Math.min(order.length - 1, Math.floor((i / n) * order.length + rnd() * 0.9))];
        const m = new THREE.Mesh(garmentGeo((long ? 0.95 : 0.7) + rnd() * 0.25), M.fabric[k]);
        m.position.set(x, 1.705, 0); m.rotation.y = (rnd() - 0.5) * 0.16;
        m.castShadow = m.receiveShadow = true; g.add(m);
        const hook = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.0022, 5, 12, Math.PI * 1.3), M.brass);
        hook.position.set(x, 1.778, 0); hook.rotation.y = Math.PI / 2; g.add(hook);
        C(g, 0.0022, 0.0022, 0.06, M.brass, x, 1.7, 0, 5);
      }
      // 상부 수납 상자 2개
      for (const q of [-1, 1]) {
        const bx = x0 + uw / 2 + q * uw * 0.22;
        Bf(g, uw * 0.38, 0.22, d * 0.72, M.fabric.oat, bx, 1.87, 0.02, 0.014);
        B(g, 0.07, 0.03, 0.004, M.brass, bx, 1.98, 0.02 + d * 0.36 + 0.002);
      }
    }
  } else {
    // 루버(살) 도어
    const doors = Math.round(w / 0.45);
    const dw = w / doors;
    for (let i = 0; i < doors; i++) {
      const x = -w / 2 + dw / 2 + i * dw;
      B(g, dw - 0.006, h - 0.1, 0.02, M.walnut, x, h / 2 + 0.04, d / 2 + 0.01);
      for (let k = 0; k < 18; k++) B(g, dw - 0.1, 0.012, 0.012, M.darkwood, x, 1.0 + k * 0.06, d / 2 + 0.026);
      for (let k = 0; k < 8; k++) B(g, dw - 0.1, 0.012, 0.012, M.darkwood, x, 0.2 + k * 0.08, d / 2 + 0.026);
      B(g, 0.015, 0.22, 0.02, M.brass, x + (i % 2 ? -1 : 1) * (dw / 2 - 0.05), 1.0, d / 2 + 0.035);
    }
  }
  return g;
}

export function drawerIsland({ w = 1.2, d = 0.6 } = {}) {
  const g = new THREE.Group();
  Bf(g, w, 0.82, d, M.walnut, 0, 0.08, 0, 0.01);
  Bf(g, w - 0.04, 0.08, d - 0.04, M.darkwood, 0, 0, 0);
  Bf(g, w + 0.02, 0.02, d + 0.02, M.stone, 0, 0.9, 0, 0.004);
  for (const sz of [1, -1]) for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) {
    const x = (c - 0.5) * w / 2, y = 0.12 + r * 0.26 + 0.12;
    B(g, w / 2 - 0.03, 0.23, 0.01, M.walnut, x, y, sz * (d / 2 + 0.004));
    B(g, 0.1, 0.012, 0.02, M.brass, x, y + 0.06, sz * (d / 2 + 0.016));
  }
  return g;
}

export function bedDressing({ w = 1.9, l = 2.0 } = {}) {
  // 실사 침대 위에 얹는 머스타드 스로우 + 쿠션(빈티지 포인트)
  const g = new THREE.Group();
  Bf(g, w + 0.04, 0.035, 0.55, M.fabric.mustard, 0, 0, l / 2 - 0.45, 0.015);
  for (const sx of [-1, 1]) {
    const c = Bf(g, 0.48, 0.36, 0.12, sx < 0 ? M.fabric.rust : M.fabric.olive, sx * 0.28, 0.02, -l / 2 + 0.55, 0.05);
    c.rotation.x = -0.35;
  }
  Bf(g, 0.42, 0.26, 0.11, M.fabric.oat, 0, 0.02, -l / 2 + 0.68, 0.05).rotation.x = -0.3;
  return g;
}

export function tv() {
  // 65" 벽걸이 TV (아래 모서리가 0)
  const g = new THREE.Group();
  Bf(g, 1.45, 0.832, 0.028, M.black, 0, 0, 0, 0.004);
  B(g, 1.436, 0.818, 0.002, M.screen, 0, 0.416, 0.0145);
  Bf(g, 0.6, 0.4, 0.03, M.blackMetal, 0, 0.2, -0.028);
  return g;
}

export function tableLampItem({ light = true } = {}) {
  const g = new THREE.Group();
  tableLamp(g, 0, 0, 0, light);
  return g;
}

export function vanityTop({ d = 0.38 } = {}) {
  // 화장대 위: 탁상 틸팅 거울 + 화장품·향수 트레이 (상판 위 0 기준)
  const g = new THREE.Group();
  for (const sx of [-1, 1]) C(g, 0.008, 0.008, 0.36, M.brass, sx * 0.2, 0, -d / 2 + 0.1, 8);
  C(g, 0.12, 0.14, 0.015, M.brass, 0, 0, -d / 2 + 0.1, 24);
  const fr = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.012, 8, 48), M.brass);
  fr.scale.set(1, 1.25, 1); fr.position.set(0, 0.28, -d / 2 + 0.1); fr.rotation.x = -0.08; g.add(fr);
  const mm = new THREE.Mesh(new THREE.CircleGeometry(0.19, 48), M.mirror);
  mm.scale.set(1, 1.25, 1); mm.position.set(0, 0.28, -d / 2 + 0.105); mm.rotation.x = -0.08; g.add(mm);
  C(g, 0.11, 0.11, 0.01, M.brass, -0.38, 0, 0.02, 24);
  for (let i = 0; i < 3; i++) C(g, 0.022, 0.028, 0.09 + i * 0.02, i === 1 ? M.glass : M.ceramic, -0.43 + i * 0.05, 0.01, 0.02, 12);
  return g;
}

export function dressingTable({ w = 1.1, d = 0.45 } = {}) {
  // 빈티지 화장대: 양쪽 서랍 + 탁상 틸팅 거울(창을 가리지 않는 높이)
  const g = new THREE.Group();
  Bf(g, w, 0.03, d, M.walnut, 0, 0.72, 0, 0.01);
  for (const sx of [-1, 1]) {
    Bf(g, 0.32, 0.2, d - 0.02, M.walnut, sx * (w / 2 - 0.17), 0.52, 0, 0.008);
    B(g, 0.28, 0.16, 0.01, M.walnut, sx * (w / 2 - 0.17), 0.62, d / 2 - 0.004);
    B(g, 0.07, 0.012, 0.02, M.brass, sx * (w / 2 - 0.17), 0.62, d / 2 + 0.008);
  }
  B(g, w - 0.7, 0.08, 0.01, M.walnut, 0, 0.67, d / 2 - 0.004);
  legs(g, w, d, 0.52, M.walnut, 0.04, 0.018, 0.7);
  // 탁상 거울
  for (const sx of [-1, 1]) C(g, 0.008, 0.008, 0.36, M.brass, sx * 0.2, 0.75, -d / 2 + 0.12, 8);
  C(g, 0.12, 0.14, 0.015, M.brass, 0, 0.75, -d / 2 + 0.12, 24);
  const fr = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.012, 8, 48), M.brass);
  fr.scale.set(1, 1.25, 1); fr.position.set(0, 1.03, -d / 2 + 0.12); fr.rotation.x = -0.08; g.add(fr);
  const mm = new THREE.Mesh(new THREE.CircleGeometry(0.19, 48), M.mirror);
  mm.scale.set(1, 1.25, 1); mm.position.set(0, 1.03, -d / 2 + 0.125); mm.rotation.x = -0.08; g.add(mm);
  // 화장품·향수·트레이
  C(g, 0.11, 0.11, 0.01, M.brass, -0.33, 0.75, 0.02, 24);
  for (let i = 0; i < 3; i++) C(g, 0.022, 0.028, 0.09 + i * 0.02, i === 1 ? M.glass : M.ceramic, -0.38 + i * 0.05, 0.76, 0.02, 12);
  C(g, 0.045, 0.035, 0.14, M.terracotta, 0.36, 0.75, -0.08, 14);
  plantSmall(g, 0.36, 0.89, -0.08);
  return g;
}

export function floorMirror({ w = 0.6, h = 1.7 } = {}) {
  const g = new THREE.Group();
  Bf(g, w, h, 0.04, M.brass, 0, 0.03, 0, 0.01);
  B(g, w - 0.05, h - 0.05, 0.005, M.mirror, 0, h / 2 + 0.03, 0.021);
  g.rotation.x = -0.06;
  return g;
}

export function stool() {
  const g = new THREE.Group();
  C(g, 0.2, 0.2, 0.08, M.fabric.oat, 0, 0.38, 0, 32);
  legs(g, 0.26, 0.26, 0.38, M.walnut, 0.02, 0.015);
  return g;
}

// ── 주방
// 셰이커 도어: 평판 + 도드라진 테두리
export function shaker(p, w, h, mat, x, y, z, rail = 0.055) {
  const r = Math.min(rail, h * 0.22, w * 0.22), f = 0.007;
  B(p, w, h, 0.016, mat, x, y, z);
  for (const q of [1, -1]) {
    B(p, w, r, f, mat, x, y + q * (h - r) / 2, z + 0.008 + f / 2);
    B(p, r, h - 2 * r, f, mat, x + q * (w - r) / 2, y, z + 0.008 + f / 2);
  }
}
function knob(p, x, y, z) {
  const k = new THREE.Mesh(new THREE.SphereGeometry(0.013, 16, 12), M.brass);
  k.position.set(x, y, z + 0.022); k.castShadow = true; p.add(k);
  C(p, 0.006, 0.006, 0.018, M.brass, 0, 0, 0, 8).rotation.x = Math.PI / 2;
  p.children[p.children.length - 1].position.set(x, y, z + 0.009);
}

const KH = 0.86, KD = 0.6;
export function kitchenRun({ w, kind = 'drawer', upper = false, upperH = 0.75 } = {}) {
  const g = new THREE.Group();
  Bf(g, w, 0.1, KD - 0.06, M.darkwood, 0, 0, -0.03); // 걸레받이(토킥)
  if (kind !== 'robot') Bf(g, w, KH - 0.14, KD - 0.02, M.cabinet, 0, 0.1, -0.01);
  const doorH = KH - 0.16;
  const front = (x, dw, n = 1, handle = true) => {
    for (let i = 0; i < n; i++) {
      const hh = doorH / n;
      shaker(g, dw - 0.006, hh - 0.006, M.cabinet, x, 0.1 + hh * i + hh / 2, KD / 2 - 0.02);
      if (handle && n > 1) B(g, Math.min(0.14, dw * 0.4), 0.012, 0.022, M.brass, x, 0.1 + hh * i + hh / 2, KD / 2 + 0.006);
      else if (handle) knob(g, x + (x < 0 ? 1 : -1) * (dw / 2 - 0.035), 0.1 + hh - 0.09, KD / 2 - 0.005);
    }
  };
  if (kind === 'drawer') front(0, w, 3);
  else if (kind === 'door') { front(-w / 4, w / 2); front(w / 4, w / 2); }
  else if (kind === 'sink') {
    front(-w / 4, w / 2); front(w / 4, w / 2);
  } else if (kind === 'cook') { front(0, w, 2); }
  else if (kind === 'dw') {
    // 식기세척기 600 (트루빌트인, 도어 패널 일체)
    shaker(g, w - 0.006, doorH - 0.03, M.cabinet, 0, 0.1 + (doorH - 0.03) / 2, KD / 2 - 0.02);
    B(g, w * 0.5, 0.012, 0.022, M.brass, 0, 0.1 + doorH - 0.058, KD / 2 + 0.006);
    B(g, w - 0.04, 0.025, 0.004, M.applianceDark, 0, KH - 0.06, KD / 2 - 0.009);
  } else if (kind === 'robot') {
    // 로봇청소기장: 하단 문턱 없음(바닥까지 개방) + 상부 수납
    Bf(g, w, 0.02, KD - 0.02, M.cabinet, 0, 0.42, -0.01);
    for (const sx of [-1, 1]) Bf(g, 0.02, KH - 0.035, KD - 0.02, M.cabinet, sx * (w / 2 - 0.01), 0, -0.01);
    Bf(g, w, KH - 0.475, KD - 0.02, M.cabinet, 0, 0.44, -0.01);
    shaker(g, w - 0.006, KH - 0.48, M.cabinet, 0, 0.44 + (KH - 0.48) / 2, KD / 2 - 0.02);
    B(g, 0.14, 0.012, 0.022, M.brass, 0, 0.63, KD / 2 + 0.006);
    // 스테이션 + 로봇
    Bf(g, 0.4, 0.4, 0.42, M.applianceWhite, 0, 0, -0.08, 0.02);
    C(g, 0.17, 0.17, 0.1, M.applianceWhite, 0, 0, 0.18, 32);
    C(g, 0.04, 0.04, 0.02, M.applianceDark, 0, 0.1, 0.18, 16);
    B(g, 0.004, 0.004, KD, new THREE.MeshStandardMaterial({ color: '#4aa3ff', emissive: '#4aa3ff', emissiveIntensity: 1 }), -w / 2 + 0.03, 0.005, 0);
  }
  // 상판
  Bf(g, w + 0.002, 0.03, KD + 0.02, M.counter, 0, KH - 0.03, 0, 0.003);
  // 미드웨이 타일
  Bf(g, w, kind === 'cook' ? 0.84 : 0.64, 0.01, M.zellige, 0, KH, -KD / 2 + 0.005);
  if (kind === 'sink') {
    const sinkW = Math.min(0.75, w - 0.1);
    B(g, sinkW, 0.002, 0.42, M.steel, 0, KH + 0.0005, 0.02);
    Bf(g, sinkW - 0.04, 0.001, 0.38, new THREE.MeshStandardMaterial({ color: '#7a7a78', metalness: 0.9, roughness: 0.4 }), 0, KH + 0.0012, 0.02);
    C(g, 0.018, 0.022, 0.32, M.brass, 0, KH, -0.22, 12);
    const sp = C(g, 0.014, 0.014, 0.22, M.brass, 0, KH + 0.32, -0.12, 10); sp.rotation.x = Math.PI / 2; sp.position.set(0, KH + 0.31, -0.12);
  }
  if (kind === 'cook') {
    B(g, 0.58, 0.006, 0.5, M.black, 0, KH + 0.003, 0.02);
    for (const [x, z, r] of [[-0.15, -0.08, 0.1], [0.15, -0.08, 0.08], [0, 0.13, 0.09]]) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.005, r, 40), new THREE.MeshStandardMaterial({ color: '#666', roughness: 0.4 }));
      ring.rotation.x = -Math.PI / 2; ring.position.set(x, KH + 0.0065, z + 0.02); g.add(ring);
    }
  }
  if (upper) {
    const uy = 1.5;
    Bf(g, w, upperH, 0.34, M.cabinetUp, 0, uy, -KD / 2 + 0.17);
    const doors = Math.max(1, Math.round(w / 0.45));
    for (let i = 0; i < doors; i++) {
      const dw = w / doors, x = -w / 2 + dw / 2 + i * dw;
      shaker(g, dw - 0.006, upperH - 0.006, M.cabinetUp, x, uy + upperH / 2, -KD / 2 + 0.35);
      knob(g, x + (i % 2 ? -1 : 1) * (dw / 2 - 0.03), uy + 0.07, -KD / 2 + 0.365);
    }
    // 하부 간접조명 라인
    const led = B(g, w - 0.04, 0.008, 0.02, M.led, 0, uy - 0.005, -KD / 2 + 0.3);
    led.castShadow = false;
  }
  return g;
}

export function hood({ w = 0.6 } = {}) {
  const g = new THREE.Group();
  Bf(g, w, 0.52, 0.34, M.cabinetUp, 0, 1.73, -KD / 2 + 0.17);
  shaker(g, w - 0.006, 0.514, M.cabinetUp, 0, 1.99, -KD / 2 + 0.35);
  Bf(g, w, 0.06, 0.45, M.steel, 0, 1.69, -KD / 2 + 0.225);
  return g;
}

export function fridgeCabinet() {
  // 냉장고장(유효 W930×H1900×D720) + 삼성 비스포크 키친핏 Max 623L (912×1853×697)
  const g = new THREE.Group();
  const iw = 0.93, ih = 1.9, d = 0.72, t = 0.025;
  const ow = iw + 2 * t;
  for (const sx of [-1, 1]) Bf(g, t, 2.28, d, M.cabinetUp, sx * (ow / 2 - t / 2), 0, 0);
  Bf(g, ow, 2.28 - ih, d, M.cabinetUp, 0, ih, 0);
  for (const sx of [-1, 1]) shaker(g, ow / 2 - 0.006, 2.28 - ih - 0.01, M.cabinetUp, sx * ow / 4, ih + (2.28 - ih) / 2, d / 2 + 0.009);
  const f = new THREE.Group(); f.position.z = -d / 2 + 0.697 / 2 + 0.01; g.add(f);
  Bf(f, 0.912, 1.853, 0.6, M.bespoke, 0, 0, -0.05, 0.01);
  // 4도어
  const fd = 0.697 - 0.6;
  for (const sx of [-1, 1]) {
    B(f, 0.452, 1.05, fd, M.bespoke, sx * 0.229, 0.8 + 0.525, 0.3 - fd / 2 + 0.05, 0.008);
    B(f, 0.452, 0.74, fd, M.bespoke, sx * 0.229, 0.02 + 0.37, 0.3 - fd / 2 + 0.05, 0.008);
    B(f, 0.012, 0.45, 0.02, M.steel, sx * 0.012, 1.25, 0.36);
    B(f, 0.012, 0.3, 0.02, M.steel, sx * 0.012, 0.6, 0.36);
  }
  return g;
}

export function pantry({ w = 0.4, d = 0.6 } = {}) {
  const g = new THREE.Group();
  Bf(g, w, 2.28, d, M.cabinetUp, 0, 0, 0);
  shaker(g, w - 0.006, 1.3, M.cabinetUp, 0, 1.61, d / 2 + 0.009);
  shaker(g, w - 0.006, 0.84, M.cabinetUp, 0, 0.53, d / 2 + 0.009);
  B(g, 0.012, 0.25, 0.02, M.brass, -w / 2 + 0.05, 1.0, d / 2 + 0.025);
  return g;
}

export function diningTable({ w = 1.2, d = 0.8 } = {}) {
  const g = new THREE.Group();
  Bf(g, w, 0.035, d, M.walnut, 0, 0.715, 0, 0.012);
  Bf(g, w - 0.12, 0.08, d - 0.12, M.walnut, 0, 0.64, 0);
  legs(g, w, d, 0.64, M.walnut, 0.07, 0.03, 0.65);
  C(g, 0.08, 0.06, 0.2, M.ceramic, 0, 0.75, 0, 20);
  for (let i = 0; i < 4; i++) {
    const lf = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), M.leaf); lf.scale.set(1, 0.4, 0.6);
    lf.position.set(Math.cos(i * 1.6) * 0.06, 0.98 + i * 0.03, Math.sin(i * 1.6) * 0.06); lf.rotation.z = i; g.add(lf);
  }
  C(g, 0.15, 0.15, 0.01, M.brass, 0.3, 0.75, 0.1, 24);
  return g;
}

export function chair({ fabric = 'mustard' } = {}) {
  // 벤트우드 + 라탄(케인) 등받이 빈티지 체어
  const g = new THREE.Group();
  legs(g, 0.42, 0.42, 0.44, M.walnut, 0.03, 0.016, 0.85);
  C(g, 0.22, 0.22, 0.05, M.fabric[fabric], 0, 0.44, 0, 28);
  const cane = new THREE.MeshStandardMaterial({ color: '#c8a46a', roughness: 0.8 });
  for (const sx of [-1, 1]) { const p = C(g, 0.014, 0.014, 0.48, M.walnut, sx * 0.18, 0.46, -0.18, 8); p.rotation.x = -0.1; }
  const back = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.016, 8, 24, Math.PI), M.walnut);
  back.position.set(0, 0.78, -0.21); back.rotation.x = -0.1; back.castShadow = true; g.add(back);
  const pan = new THREE.Mesh(new THREE.CircleGeometry(0.17, 24, 0, Math.PI), cane);
  pan.position.set(0, 0.79, -0.205); pan.rotation.x = -0.1; pan.material.side = THREE.DoubleSide; g.add(pan);
  return g;
}

export function pendant({ drop = 0.8, light = true } = {}) {
  const g = new THREE.Group();
  const ceil = 2.3;
  C(g, 0.005, 0.005, drop, M.blackMetal, 0, ceil - drop, 0, 6);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.22, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.brass);
  dome.material = M.brass; dome.position.y = ceil - drop - 0.18; dome.castShadow = true;
  dome.geometry.scale(1, 0.85, 1);
  g.add(dome);
  const inner = new THREE.Mesh(new THREE.SphereGeometry(0.215, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.shade);
  inner.position.y = ceil - drop - 0.18; inner.geometry.scale(1, 0.84, 1); g.add(inner);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), M.bulb); bulb.position.y = ceil - drop - 0.12; g.add(bulb);
  if (light) lampLight(g, 0, ceil - drop - 0.25, 0, 1.4, 5);
  g.userData.ceilingItem = true;
  return g;
}

export function cafeCounter({ w = 1.9, d = 0.45 } = {}) {
  const g = new THREE.Group();
  Bf(g, w, 0.1, d - 0.05, M.darkwood, 0, 0, -0.025);
  Bf(g, w, 0.74, d - 0.02, M.cabinet, 0, 0.1, -0.01);
  const n = Math.round(w / 0.45);
  for (let i = 0; i < n; i++) {
    const dw = w / n, x = -w / 2 + dw / 2 + i * dw;
    shaker(g, dw - 0.006, 0.72, M.cabinet, x, 0.46, d / 2 - 0.01);
    knob(g, x + (i % 2 ? -1 : 1) * (dw / 2 - 0.03), 0.74, d / 2 + 0.005);
  }
  Bf(g, w + 0.01, 0.03, d + 0.02, M.walnut, 0, 0.84, 0, 0.004);
  Bf(g, w, 1.41, 0.01, M.zellige, 0, 0.87, -d / 2 + 0.005);
  // 오픈 선반 2단
  for (const y of [1.35, 1.75]) {
    Bf(g, w * 0.9, 0.03, 0.25, M.walnut, 0, y, -d / 2 + 0.125);
    for (let i = 0; i < 4; i++) C(g, 0.04, 0.035, 0.09, M.ceramic, -w * 0.4 + i * w * 0.16, y + 0.03, -d / 2 + 0.12, 14);
  }
  // 커피 머신·그라인더
  Bf(g, 0.32, 0.38, 0.36, M.steel, -w / 2 + 0.35, 0.87, 0, 0.02);
  C(g, 0.06, 0.07, 0.32, M.black, -w / 2 + 0.65, 0.87, -0.05, 16);
  C(g, 0.12, 0.12, 0.012, M.walnut, 0.2, 0.87, 0.02, 24);
  for (let i = 0; i < 3; i++) C(g, 0.04, 0.035, 0.08, M.ceramic, 0.12 + i * 0.09, 0.882, 0.02, 14);
  return g;
}

export function washer() {
  // 삼성 WD80H25BHS 세탁건조 올인원 686(W)×1110(H)×875(D)
  const g = new THREE.Group();
  const w = 0.686, h = 1.11, d = 0.875;
  Bf(g, w, h, d - 0.05, M.applianceWhite, 0, 0, -0.025, 0.02);
  B(g, w - 0.01, 0.16, 0.05, M.applianceDark, 0, h - 0.09, d / 2 - 0.03, 0.01);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.03, 12, 40), M.steel);
  ring.position.set(0, 0.55, d / 2 + 0.005); ring.castShadow = true; g.add(ring);
  const door = new THREE.Mesh(new THREE.CircleGeometry(0.2, 40), new THREE.MeshPhysicalMaterial({ color: '#2a3238', roughness: 0.05, metalness: 0.3, clearcoat: 1 }));
  door.position.set(0, 0.55, d / 2 + 0.01); g.add(door);
  B(g, 0.2, 0.05, 0.004, new THREE.MeshStandardMaterial({ color: '#5fb0ff', emissive: '#5fb0ff', emissiveIntensity: 1 }), 0.12, h - 0.09, d / 2 + 0.0);
  // 상부장
  Bf(g, 0.9, 0.6, 0.4, M.white, 0, 1.6, -d / 2 + 0.2 - 0.03);
  return g;
}

export function shoeCabinet({ w = 1.2, d = 0.38 } = {}) {
  const g = new THREE.Group();
  const h = 2.28;
  Bf(g, w, 0.9, d, M.door, 0, 0.1, 0);
  Bf(g, w, 1.0, d, M.door, 0, 1.28, 0);
  Bf(g, w, 0.02, d, M.walnut, 0, 1.0, 0);
  for (const sx of [-1, 1]) Bf(g, 0.02, h, d, M.door, sx * (w / 2 - 0.01), 0, 0);
  const n = Math.round(w / 0.4);
  for (let i = 0; i < n; i++) {
    const dw = w / n, x = -w / 2 + dw / 2 + i * dw;
    shaker(g, dw - 0.006, 0.88, M.door, x, 0.55, d / 2 + 0.009);
    shaker(g, dw - 0.006, 0.98, M.door, x, 1.78, d / 2 + 0.009);
  }
  // 오픈 니치: 간접조명 + 소품
  const led = B(g, w - 0.06, 0.008, 0.02, M.led, 0, 1.27, d / 2 - 0.05); led.castShadow = false;
  C(g, 0.08, 0.08, 0.01, M.brass, 0.2, 1.02, 0, 20);
  return g;
}

export function toilet() {
  const g = new THREE.Group();
  Bf(g, 0.38, 0.38, 0.18, M.ceramic, 0, 0.42, -0.25, 0.04);
  C(g, 0.17, 0.13, 0.4, M.ceramic, 0, 0, 0.05, 24).scale.set(1, 1, 1.25);
  C(g, 0.19, 0.19, 0.03, M.ceramic, 0, 0.4, 0.06, 28).scale.set(1, 1, 1.2);
  return g;
}

export function vanity({ w = 0.8 } = {}) {
  const g = new THREE.Group();
  Bf(g, w, 0.45, 0.48, M.walnut, 0, 0.4, 0, 0.01);
  Bf(g, w + 0.02, 0.03, 0.5, M.stone, 0, 0.85, 0, 0.004);
  C(g, 0.2, 0.17, 0.1, M.ceramic, 0, 0.88, 0.02, 32);
  C(g, 0.012, 0.012, 0.22, M.brass, 0, 0.88, -0.17, 10);
  const mm = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.02, 40), M.mirror);
  mm.rotation.x = Math.PI / 2; mm.position.set(0, 1.5, -0.235); g.add(mm);
  const fr = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.012, 8, 48), M.brass); fr.position.set(0, 1.5, -0.225); g.add(fr);
  return g;
}

export function bathtub({ w = 1.5, d = 0.72 } = {}) {
  const g = new THREE.Group();
  Bf(g, w, 0.55, d, M.ceramic, 0, 0, 0, 0.03);
  Bf(g, w - 0.12, 0.02, d - 0.12, new THREE.MeshPhysicalMaterial({ color: '#cfe0e4', roughness: 0.05, transmission: 0, clearcoat: 1 }), 0, 0.42, 0, 0.02);
  return g;
}

export function showerGlass({ w = 0.9 } = {}) {
  const g = new THREE.Group();
  const gl = B(g, w, 1.9, 0.008, M.glass, 0, 0.98, 0); gl.userData.glass = true; gl.castShadow = false;
  B(g, 0.02, 1.95, 0.03, M.brass, -w / 2, 0.975, 0);
  return g;
}

export function acCassette({ kind = '1way' } = {}) {
  const g = new THREE.Group();
  const y = 2.3;
  if (kind === '4way') {
    Bf(g, 0.95, 0.03, 0.95, M.ac, 0, y - 0.03, 0, 0.008);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; const v = B(g, 0.6, 0.004, 0.028, M.acSlot, Math.sin(a) * 0.36, y - 0.032, Math.cos(a) * 0.36); v.rotation.y = a; }
    B(g, 0.47, 0.003, 0.47, M.acVent, 0, y - 0.031, 0);
    for (let i = 0; i < 11; i++) B(g, 0.43, 0.003, 0.008, M.acSlot, 0, y - 0.033, -0.2 + i * 0.04);
  } else {
    Bf(g, 1.1, 0.03, 0.4, M.ac, 0, y - 0.03, 0, 0.008);
    B(g, 0.95, 0.004, 0.035, M.acSlot, 0, y - 0.032, 0.12);
    B(g, 0.95, 0.003, 0.14, M.acVent, 0, y - 0.031, -0.06);
  }
  g.userData.ceilingItem = true;
  return g;
}

export function storageRack({ w = 1.8, d = 0.45 } = {}) {
  const g = new THREE.Group();
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) Bf(g, 0.025, 1.8, 0.025, M.blackMetal, sx * (w / 2 - 0.02), 0, sz * (d / 2 - 0.02));
  srand(7);
  for (const y of [0.15, 0.6, 1.05, 1.5]) {
    Bf(g, w, 0.02, d, M.oak, 0, y, 0);
    for (let i = 0; i < 4; i++) if (rnd() < 0.8) Bf(g, 0.3 + rnd() * 0.1, 0.22 + rnd() * 0.1, d * 0.8, i % 2 ? M.fabric.oat : new THREE.MeshStandardMaterial({ color: '#c4a77d', roughness: 0.9 }), -w / 2 + 0.25 + i * 0.43, y + 0.02, 0, 0.01);
  }
  return g;
}

export function bistroSet() {
  const g = new THREE.Group();
  C(g, 0.3, 0.3, 0.025, M.oak, 0, 0.7, 0, 28);
  C(g, 0.02, 0.02, 0.7, M.blackMetal, 0, 0, 0, 8);
  C(g, 0.18, 0.2, 0.02, M.blackMetal, 0, 0, 0, 20);
  for (const sx of [-1, 1]) {
    const c = new THREE.Group(); c.position.set(sx * 0.55, 0, 0); c.rotation.y = -sx * Math.PI / 2; g.add(c);
    C(c, 0.19, 0.19, 0.03, M.oak, 0, 0.44, 0, 20);
    legs(c, 0.34, 0.34, 0.44, M.blackMetal, 0.03, 0.01, 1);
    Bf(c, 0.36, 0.25, 0.02, M.oak, 0, 0.6, -0.17, 0.005);
  }
  C(g, 0.04, 0.035, 0.09, M.ceramic, 0.08, 0.725, 0, 14);
  return g;
}

export function dryingRack() {
  const g = new THREE.Group();
  for (const sx of [-1, 1]) { const l = C(g, 0.01, 0.01, 1.1, M.chrome, sx * 0.35, 0, 0, 8); l.rotation.x = 0.35 * sx; }
  for (let i = 0; i < 6; i++) { const r = C(g, 0.006, 0.006, 0.7, M.chrome, 0, 0, -0.2 + i * 0.08, 6); r.rotation.z = Math.PI / 2; r.position.y = 1.0; }
  return g;
}

export function utilityShelf({ w = 0.55, d = 0.35 } = {}) {
  const g = new THREE.Group();
  for (const sx of [-1, 1]) Bf(g, 0.02, 2.0, d, M.white, sx * (w / 2 - 0.01), 0, 0);
  for (const y of [0.05, 0.5, 0.95, 1.4, 1.98]) Bf(g, w, 0.02, d, M.white, 0, y, 0);
  srand(4);
  for (const y of [0.07, 0.52, 0.97, 1.42]) for (let i = 0; i < 3; i++) C(g, 0.05, 0.05, 0.2 + rnd() * 0.1, i % 2 ? M.applianceWhite : M.fabric.navy, -0.16 + i * 0.16, y, 0, 12);
  return g;
}
