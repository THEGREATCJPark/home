// 도면 데이터 → 3D 건축(바닥·벽·창·문·천장)
import * as THREE from 'three';
import { W, H, CEIL, ZONES, WALLS, PILLARS, zoneAt, zoneRoom, zoneExpanded } from './plan.js';
import { M } from './mats.js';
import { scaleBoxUV } from './furn.js';

export const CX = W / 2000, CZ = H / 2000;
// 원본 도면(mm) → 월드(m), 좌우반전
export const toW = (x, y) => new THREE.Vector2((W - x) / 1000 - CX, y / 1000 - CZ);
export const toPlan = (X, Z) => [W - (X + CX) * 1000, (Z + CZ) * 1000];

// 월드 좌표 기반 UV: 이어지는 벽·바닥에서 무늬가 끊기지 않게
export function worldUV(mesh) {
  mesh.updateMatrixWorld(true);
  const g = mesh.geometry;
  const pos = g.attributes.position, nor = g.attributes.normal;
  const uv = g.attributes.uv;
  const v = new THREE.Vector3(), n = new THREE.Vector3();
  const nm = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
    n.fromBufferAttribute(nor, i).applyMatrix3(nm);
    const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);
    if (ay >= ax && ay >= az) uv.setXY(i, v.x, -v.z);
    else if (ax >= az) uv.setXY(i, v.z * Math.sign(n.x || 1) * -1, v.y);
    else uv.setXY(i, v.x * Math.sign(n.z || 1), v.y);
  }
  uv.needsUpdate = true;
}

function zoneInfo(x, y, exp) {
  const z = zoneAt(x, y);
  if (!z) return { room: 'outside' };
  return { z, room: zoneRoom(z, exp), expanded: zoneExpanded(z, exp) };
}

let shell = false; // 골격 보기: 욕실·현관 타일, 몰딩, 매입등 없이 구조만
function wallFaceMat(info) {
  switch (info.room) {
    case 'outside': return M.exterior;
    case 'balcony': case 'utility': return M.balconyWall;
    case 'bath': return shell ? M.balconyWall : M.bathWall;
    case 'none': return M.cap;
    default: return M.wall[info.room] || M.balconyWall;
  }
}

const isInterior = (info) => !['outside', 'none', 'bath'].includes(info.room);

export function buildArch(exp, opts = {}) {
  const wallH = (opts.cutaway ? 1100 : CEIL) / 1000;
  const shown = WALLS.filter((w) => !w.show || w.show(exp));
  shell = !!opts.shell;
  const root = new THREE.Group();
  root.name = 'arch';
  const ceilings = new THREE.Group(); ceilings.name = 'ceilings';
  const glass = [];
  const lights = [];

  // ── 바닥
  for (const z of ZONES) {
    if (z.floor === 'none') continue;
    const expd = zoneExpanded(z, exp);
    let mat, level = (z.level ?? 0) / 1000;
    if (z.floor === 'wood' || expd) { mat = M.floor; level = expd ? 0 : level; }
    else if (z.floor === 'bal') { mat = M.balFloor; level = -0.09; }
    else if (z.floor === 'hex') mat = M.hexFloor;
    else mat = M.bathFloor;
    if (shell && mat !== M.floor) mat = M.cement;
    for (const r of z.rects) {
      const a = toW(r[0], r[1]), b = toW(r[2], r[3]);
      const w = Math.abs(a.x - b.x), d = Math.abs(a.y - b.y);
      const th = 0.06;
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, th, d), mat);
      m.position.set((a.x + b.x) / 2, level - th / 2, (a.y + b.y) / 2);
      m.receiveShadow = true;
      worldUV(m);
      m.userData.zone = z.id;
      root.add(m);
      // 천장(아래만 보이는 단면 평면)
      const c = new THREE.Mesh(new THREE.PlaneGeometry(w, d), M.ceiling);
      c.rotation.x = Math.PI / 2;
      c.position.set((a.x + b.x) / 2, CEIL / 1000, (a.y + b.y) / 2);
      ceilings.add(c);
    }
  }
  // 슬래브 바닥(구조체 아래 어두운 판) — 빈틈 가림
  {
    // 배경과 이어지는 바닥에 그림자만 떨어뜨린다(모형 사진 느낌)
    const s = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ opacity: 0.22, color: '#3a2f22' }));
    s.rotation.x = -Math.PI / 2; s.position.y = -0.17; s.receiveShadow = true; s.userData.ground = true; root.add(s);
  }

  // ── 구조 기둥(검은 사각형)
  for (const p of PILLARS) {
    const a = toW(p[0], p[1]), b = toW(p[2], p[3]);
    const m = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(a.x - b.x), wallH, Math.abs(a.y - b.y)), null);
    m.position.set((a.x + b.x) / 2, wallH / 2, (a.y + b.y) / 2);
    // 옆면은 그 방 벽지로 마감, 윗면만 어둡게 남겨 철거 불가 구조체임을 표시
    const face = wallFaceMat(zoneInfo((p[0] + p[2]) / 2, (p[1] + p[3]) / 2, exp));
    m.material = shell ? M.pillar : [face, face, M.pillar, M.pillar, face, face];
    worldUV(m);
    m.castShadow = m.receiveShadow = true;
    m.userData.label = '철거 불가 구조체';
    root.add(m);
  }

  // ── 벽
  for (const wd of shown) buildWall(root, wd, exp, wallH, glass, shown, ceilings);

  // ── 매입 다운라이트(실내 시점에서만)
  for (const [x, y, lit] of DOWNLIGHTS) {
    const p = toW(x, y), yc = CEIL / 1000;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.007, 8, 28), M.frame);
    ring.rotation.x = Math.PI / 2; ring.position.set(p.x, yc - 0.002, p.y);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.038, 24), M.downlight);
    disc.rotation.x = Math.PI / 2; disc.position.set(p.x, yc - 0.003, p.y);
    if (!shell) ceilings.add(ring, disc);
    if (lit) {
      const l = new THREE.PointLight('#fff0df', lit, 5.5, 2);
      l.position.set(p.x, yc - 0.35, p.y);
      l.userData.lamp = true; l.userData.base = lit; l.userData.down = true;
      ceilings.add(l);
    }
  }

  root.add(ceilings);
  return { root, ceilings, glass, lights };
}

// 매입등 위치 [x, y, 광원 세기(없으면 기구만)]
const DOWNLIGHTS = [
  [4700, 7900], [6900, 7900], [4700, 9900], [6900, 9900], [5850, 10900, 0.8], [5850, 7600, 0.7],
  [4610, 3500], [4610, 4900, 0.7], [4610, 6200], [3150, 3400, 0.5],
  [6750, 5450, 0.5], [7450, 5450], [8400, 5900, 0.7], [9600, 6200],
  [1000, 7450], [2900, 8300, 0.6], [2900, 9500],
  [9300, 7950], [10300, 8900, 0.8], [9000, 10500, 0.7],
  [4900, 2200], [7300, 1500, 0.5],
  [3000, 5700, 0.7], [1300, 6000, 0.6], [10700, 6500, 0.6], [6500, 3300, 0.4],
];

// 벽 끝 연장 길이: 만나는 벽 안쪽에서 끝나게 해 이음새가 튀어나오거나 겹쳐 보이지 않게 한다
function endExt(wd, pt, shown) {
  const horiz = wd.a[1] === wd.b[1];
  let best = null;
  for (const o of shown) {
    if (o === wd || (o.a[1] === o.b[1]) === horiz) continue;
    const [k, c] = horiz ? [1, 0] : [0, 1];
    if (Math.abs(o.a[c] - pt[c]) > 5 || pt[k] < o.a[k] - 5 || pt[k] > o.b[k] + 5) continue;
    best = Math.max(best ?? 0, o.t / 2000 - 0.003);
  }
  return best ?? 0.04;
}

function buildWall(root, wd, exp, wallH, glass, shown, ceilings) {
  const horiz = wd.a[1] === wd.b[1];
  const p0 = toW(...wd.a), p1 = toW(...wd.b);
  const dir = new THREE.Vector2().subVectors(p1, p0);
  const L = dir.length(); dir.normalize();
  const t = wd.t / 1000;
  const theta = Math.atan2(-dir.y, dir.x);
  // 로컬 +z(벽 면 법선) 의 월드 방향
  const nrm = new THREE.Vector2(Math.sin(theta), Math.cos(theta));
  const start = horiz ? wd.a[0] : wd.a[1];
  const ops = (wd.ops || []).map((o) => ({ ...o, u0: (o.s - start) / 1000, u1: (o.e - start) / 1000 })).sort((a, b) => a.u0 - b.u0);
  const ext0 = endExt(wd, wd.a, shown), ext1 = endExt(wd, wd.b, shown);

  // 양쪽 면이 어느 방인지
  const sideInfo = (sgn, u) => {
    const q = p0.clone().addScaledVector(dir, u).addScaledVector(nrm, sgn * (t / 2 + 0.08));
    const [x, y] = toPlan(q.x, q.y);
    return zoneInfo(x, y, exp);
  };

  // 벽 한쪽 면이 여러 구역에 걸치면 구역 경계에서 나눠 면마다 맞는 벽지를 쓴다
  const piece = (u0, u1, y0, y1) => {
    if (u1 - u0 < 0.005 || y1 - y0 < 0.005) return;
    const key = (u) => wallFaceMat(sideInfo(1, u)).uuid + wallFaceMat(sideInfo(-1, u)).uuid;
    let a = u0, k0 = key(Math.min(u1, u0 + 0.03));
    for (let u = u0 + 0.05; u < u1 - 0.03; u += 0.05) {
      const k = key(u);
      if (k !== k0) { solid(a, u - 0.025, y0, y1); a = u - 0.025; k0 = k; }
    }
    solid(a, u1, y0, y1);
  };
  const solid = (u0, u1, y0, y1) => {
    if (u1 - u0 < 0.005) return;
    const len = u1 - u0, hh = y1 - y0;
    const g = new THREE.BoxGeometry(len, hh, t);
    const um = (u0 + u1) / 2;
    const infoP = sideInfo(1, um), infoN = sideInfo(-1, um);
    const top = y1 < wallH - 0.01 ? M.sill : shell ? (wd.kind === 'demo' && wd.a[0] === 0 ? M.shellCap.part : M.shellCap[wd.kind] || M.shellCap.str) /* 안방 창 벽은 확장하지 않아 철거 대상이 아님 */ : M.cap;
    const bottom = y0 > 0.01 ? M.reveal : M.cap;
    // 벽 끝단·창 옆면도 방 벽지로 감싼다
    const inner = [infoP, infoN].find((i) => isInterior(i) && !['balcony', 'utility'].includes(i.room));
    const side = inner ? wallFaceMat(inner) : M.reveal;
    const face = (i) => (i.room === 'master' && wd.a[0] === 0 && wd.b[0] === 0 ? M.wall.masterAccent : wallFaceMat(i));
    const mats = [side, side, top, bottom, face(infoP), face(infoN)];
    const m = new THREE.Mesh(g, mats);
    const c = p0.clone().addScaledVector(dir, um);
    m.position.set(c.x, (y0 + y1) / 2, c.y);
    m.rotation.y = theta;
    m.castShadow = m.receiveShadow = true;
    m.userData.wall = wd.kind;
    worldUV(m);
    root.add(m);
    // 천장 몰딩(2단) — 천장과 함께 실내 시점에서만 보인다
    if (!shell && y1 > wallH - 0.01 && wallH > 2) {
      for (const [sgn, info] of [[1, infoP], [-1, infoN]]) {
        if (!isInterior(info) || ['balcony', 'utility', 'studio'].includes(info.room)) continue;
        for (const [mh, md] of [[0.055, 0.016], [0.022, 0.04]]) {
          const b = new THREE.Mesh(new THREE.BoxGeometry(len, mh, md), M.trim);
          const bc = c.clone().addScaledVector(nrm, sgn * (t / 2 + md / 2));
          b.position.set(bc.x, wallH - mh / 2, bc.y); b.rotation.y = theta; b.receiveShadow = true;
          ceilings.add(b);
        }
      }
    }
    // 걸레받이(실내 쪽 면만)
    if (y0 < 0.01) {
      for (const [sgn, info] of [[1, infoP], [-1, infoN]]) {
        if (!isInterior(info) || info.room === 'balcony' || info.room === 'utility') continue;
        const b = new THREE.Mesh(new THREE.BoxGeometry(len, 0.075, 0.012), M.base);
        const bc = c.clone().addScaledVector(nrm, sgn * (t / 2 + 0.006));
        b.position.set(bc.x, 0.0375, bc.y); b.rotation.y = theta;
        b.receiveShadow = true;
        root.add(b);
      }
    }
  };

  let u = -ext0;
  const Lx = L + ext1;
  for (const o of ops) {
    piece(u, o.u0, 0, wallH);
    const sill = o.sill / 1000, head = Math.min(o.head / 1000, wallH);
    piece(o.u0, o.u1, 0, Math.min(sill, wallH));
    if (head < wallH) piece(o.u0, o.u1, head, wallH);
    if (sill < wallH) buildOpening(root, o, p0, dir, nrm, theta, t, sill, head, glass, wd);
    u = o.u1;
  }
  piece(u, Lx, 0, wallH);
}

function addBox(parent, w, h, d, mat, x, y, z, cast = true) {
  const g = new THREE.BoxGeometry(w, h, d);
  scaleBoxUV(g, w, h, d);
  const m = new THREE.Mesh(g, mat);
  m.position.set(x, y, z);
  m.castShadow = cast; m.receiveShadow = true;
  parent.add(m);
  return m;
}

function buildOpening(root, o, p0, dir, nrm, theta, t, sill, head, glass, wd) {
  const w = o.u1 - o.u0;
  const g = new THREE.Group();
  const c = p0.clone().addScaledVector(dir, (o.u0 + o.u1) / 2);
  g.position.set(c.x, 0, c.y);
  g.rotation.y = theta;
  root.add(g);
  const h = head - sill;
  const f = 0.05;
  if (o.type === 'win' || o.type === 'slide') {
    // 이중 미서기 창: 외곽 프레임 + 2짝 새시
    const fm = M.frame;
    addBox(g, w, f, t * 0.7, fm, 0, head - f / 2, 0);
    addBox(g, w, f, t * 0.7, fm, 0, sill + f / 2, 0);
    addBox(g, f, h, t * 0.7, fm, -w / 2 + f / 2, sill + h / 2, 0);
    addBox(g, f, h, t * 0.7, fm, w / 2 - f / 2, sill + h / 2, 0);
    const n = o.fixed ? 1 : w > 2.6 ? 4 : 2;
    const sw = o.fixed ? w - 2 * f : (w - 2 * f) / n + 0.03;
    for (let i = 0; i < n; i++) {
      const x = n === 1 ? 0 : -w / 2 + f + sw / 2 + i * (w - 2 * f - sw) / (n - 1);
      const z = n === 1 ? 0 : (i % 2 ? 1 : -1) * 0.025;
      const sg = new THREE.Group(); sg.position.set(x, sill + h / 2, z); g.add(sg);
      const sf = 0.045;
      addBox(sg, sw, sf, 0.04, fm, 0, h / 2 - f - sf / 2, 0);
      addBox(sg, sw, sf, 0.04, fm, 0, -h / 2 + f + sf / 2, 0);
      addBox(sg, sf, h - 2 * f, 0.04, fm, -sw / 2 + sf / 2, 0, 0);
      addBox(sg, sf, h - 2 * f, 0.04, fm, sw / 2 - sf / 2, 0, 0);
      const gl = new THREE.Mesh(new THREE.BoxGeometry(sw - 2 * sf, h - 2 * f - 2 * sf, 0.008), M.glass);
      gl.userData.glass = true;
      sg.add(gl); glass.push(gl);
      if (o.fixed) {
        // 녹음실 모니터링 창: 이중 유리(간격을 둔 두 장)
        const g2 = gl.clone(); g2.position.z = t * 0.6; sg.add(g2); glass.push(g2);
        const g3 = gl.clone(); g3.position.z = -t * 0.6; sg.add(g3); glass.push(g3);
        gl.visible = false;
      }
    }
  } else if (o.type === 'door' || o.type === 'front') {
    const fm = o.type === 'front' ? M.frontDoor : M.door;
    const jw = 0.05, jd = t + 0.012;
    // 문선(케이싱)
    if (o.type === 'door') for (const sz of [1, -1]) {
      const z = sz * (t / 2 + 0.009), cw = 0.065;
      for (const sx of [1, -1]) addBox(g, cw, h + 0.03, 0.018, fm, sx * (w / 2 + 0.012), (h + 0.03) / 2, z, false);
      addBox(g, w + 0.024 + cw, cw, 0.022, fm, 0, h + 0.012, z, false);
    }
    addBox(g, jw, h, jd, fm, -w / 2 + jw / 2, h / 2, 0);
    addBox(g, jw, h, jd, fm, w / 2 - jw / 2, h / 2, 0);
    addBox(g, w, jw, jd, fm, 0, h - jw / 2, 0);
    const lw = w - 2 * jw - 0.004, lh = h - jw - 0.01;
    // 경첩 위치: 반전 후의 로컬 x 방향 고려
    const hingeSign = o.hinge === 'e' ? 1 : -1;
    const pivot = new THREE.Group();
    pivot.position.set(hingeSign * (w / 2 - jw), 0, 0);
    g.add(pivot);
    const leaf = new THREE.Group();
    pivot.add(leaf);
    const lt = o.soundproof ? 0.075 : 0.04;
    addBox(leaf, lw, lh, lt, fm, -hingeSign * lw / 2, lh / 2 + 0.005, 0);
    if (o.soundproof) {
      // 방음문: 두꺼운 문짝 + 작은 관찰창
      const vw = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.5, lt + 0.004), M.glass);
      vw.position.set(-hingeSign * lw / 2, 1.45, 0); vw.userData.glass = true; leaf.add(vw); glass.push(vw);
      for (const sz of [1, -1]) addBox(leaf, 0.28, 0.56, 0.008, M.blackMetal, -hingeSign * lw / 2, 1.45, sz * (lt / 2 + 0.002), false);
    } else if (o.type === 'door') {
      // 판넬 몰딩(빈티지 4판 도어)
      for (const sz of [1, -1]) for (const [py, ph] of [[0.55, 0.75], [1.45, 0.85]]) {
        // 얇은 몰딩으로 두른 클래식 패널
        const pw = lw * 0.68, mx = -hingeSign * lw / 2, my = py + 0.05, mz = sz * (lt / 2 + 0.005), b = 0.02;
        for (const q of [1, -1]) {
          addBox(leaf, pw, b, 0.01, fm, mx, my + q * (ph / 2 - b / 2), mz, false);
          addBox(leaf, b, ph - 2 * b, 0.01, fm, mx + q * (pw / 2 - b / 2), my, mz, false);
        }
      }
    }
    // 손잡이
    for (const sz of [1, -1]) {
      const hx = -hingeSign * (lw - 0.07);
      addBox(leaf, 0.12, 0.02, 0.02, M.brass, hx + hingeSign * 0.04, 1.0, sz * (lt / 2 + 0.035), false);
      addBox(leaf, 0.02, 0.02, 0.05, M.brass, hx, 1.0, sz * (lt / 2 + 0.02), false);
    }
    // 열림 각도: side 는 원본 도면 법선(+x 또는 +y) 기준 → 월드 법선과 비교
    const horiz = wd.a[1] === wd.b[1];
    const planN = horiz ? new THREE.Vector2(0, 1) : new THREE.Vector2(-1, 0); // 반전 후 원본 +x → 월드 -x
    const want = planN.multiplyScalar(o.side);
    const sameAsLocal = want.dot(nrm) > 0;
    const ang = o.type === 'front' ? 0 : THREE.MathUtils.degToRad(72);
    // pivot 회전: 잎이 로컬 +z 쪽으로 열리도록 부호 결정
    pivot.rotation.y = (sameAsLocal ? 1 : -1) * hingeSign * ang;
    if (o.type === 'front') {
      addBox(leaf, 0.04, 0.3, 0.05, M.blackMetal, -hingeSign * (lw - 0.09), 1.0, -(lt / 2 + 0.03), false);
    }
  } else if (o.type === 'glass') {
    // 다용도실 유리 슬라이딩 도어(블랙 프레임)
    const fm = M.blackMetal;
    addBox(g, w, 0.04, t * 0.8, fm, 0, head - 0.02, 0);
    const sw = w * 0.95;
    const sg = new THREE.Group(); sg.position.set(-w * 0.3, h / 2, 0); g.add(sg);
    addBox(sg, sw, 0.04, 0.035, fm, 0, h / 2 - 0.06, 0);
    addBox(sg, sw, 0.04, 0.035, fm, 0, -h / 2 + 0.03, 0);
    addBox(sg, 0.04, h - 0.08, 0.035, fm, -sw / 2, -0.015, 0);
    addBox(sg, 0.04, h - 0.08, 0.035, fm, sw / 2, -0.015, 0);
    addBox(sg, sw, 0.025, 0.035, fm, 0, 0.1, 0);
    const gl = new THREE.Mesh(new THREE.BoxGeometry(sw - 0.04, h - 0.12, 0.006), M.glass);
    gl.position.y = -0.015; gl.userData.glass = true; sg.add(gl); glass.push(gl);
  }
}
