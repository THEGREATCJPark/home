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

function wallFaceMat(info) {
  switch (info.room) {
    case 'outside': return M.exterior;
    case 'balcony': case 'utility': return M.balconyWall;
    case 'bath': return M.bathWall;
    case 'none': return M.cap;
    default: return M.wall[info.room] || M.balconyWall;
  }
}

const isInterior = (info) => !['outside', 'none', 'bath'].includes(info.room);

export function buildArch(exp, opts = {}) {
  const wallH = (opts.cutaway ? 1100 : CEIL) / 1000;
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
    const s = new THREE.Mesh(new THREE.BoxGeometry(W / 1000 + 0.4, 0.2, H / 1000 + 0.4), new THREE.MeshStandardMaterial({ color: '#cfc8bb', roughness: 1 }));
    s.position.set(0, -0.26, 0); s.receiveShadow = true; root.add(s);
  }

  // ── 구조 기둥(검은 사각형)
  for (const p of PILLARS) {
    const a = toW(p[0], p[1]), b = toW(p[2], p[3]);
    const m = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(a.x - b.x), wallH, Math.abs(a.y - b.y)), M.pillar);
    m.position.set((a.x + b.x) / 2, wallH / 2, (a.y + b.y) / 2);
    m.castShadow = m.receiveShadow = true;
    m.userData.label = '철거 불가 구조체';
    root.add(m);
  }

  // ── 벽
  for (const wd of WALLS) {
    if (wd.show && !wd.show(exp)) continue;
    buildWall(root, wd, exp, wallH, glass);
  }

  root.add(ceilings);
  return { root, ceilings, glass, lights };
}

function buildWall(root, wd, exp, wallH, glass) {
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
  const ext = t / 2;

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
    const top = y1 < wallH - 0.01 ? M.sill : M.cap;
    const bottom = y0 > 0.01 ? M.reveal : M.cap;
    const mats = [M.reveal, M.reveal, top, bottom, wallFaceMat(infoP), wallFaceMat(infoN)];
    const m = new THREE.Mesh(g, mats);
    const c = p0.clone().addScaledVector(dir, um);
    m.position.set(c.x, (y0 + y1) / 2, c.y);
    m.rotation.y = theta;
    m.castShadow = m.receiveShadow = true;
    m.userData.wall = wd.kind;
    worldUV(m);
    root.add(m);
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

  let u = -ext;
  const Lx = L + ext;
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
    const jw = 0.05, jd = t + 0.03;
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
        addBox(leaf, lw * 0.7, ph, 0.006, fm, -hingeSign * lw / 2, py + 0.05, sz * (lt / 2 + 0.003), false);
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
