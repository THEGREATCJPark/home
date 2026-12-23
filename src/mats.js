// 소재 카탈로그와 공유 머티리얼
// 바닥·벽·무늬목·패브릭은 Poly Haven(CC0) 실사 PBR 텍스처(색·노멀·거칠기, 실측 스케일)를 쓴다.
// 벽·패브릭 텍스처는 무채색 디테일 맵이라 카탈로그 색으로 정확히 물들일 수 있다.
import * as THREE from 'three';
import { woodFloor, tileFloor, wallpaper, weave, quartz, flutes } from './tex.js';

const TEX_BASE = 'textures/';
// 텍스처 한 장이 덮는 실제 크기(m)
const PH = {
  laminate_floor_02: 1.7, laminate_floor_03: 2.08, herringbone_parquet: 3.4, wood_floor: 1.7, rectangular_parquet: 2.25,
  laminate_floor: 2.0, marble_01: 1.5, floor_tiles_04: 4.0, beige_wall_001: 3.0, white_plaster_02: 1.0,
  rough_linen: 0.271, hessian_230: 0.268, walnut_veneer_02: 1.0, oak_veneer_01: 1.83, teak_veneer: 1.0,
  white_oak_veneer: 0.5, smoked_walnut_veneer: 1.0, velour_velvet: 0.28, brown_leather: 0.4, ribbed_corduroy: 0.267,
};
// 디테일 맵 평균 밝기(232/255)만큼 색을 보정
const DETAIL_GAIN = 255 / 232;

export const texEvents = new EventTarget();
const loader = new THREE.TextureLoader();
const texCache = new Map();
function tex(url, srgb) {
  if (!texCache.has(url)) {
    texCache.set(url, new Promise((res) => loader.load(url, (t) => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 16;
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      res(t);
    }, undefined, () => res(null))));
  }
  return texCache.get(url);
}
export function ph(id) {
  return Promise.all([tex(TEX_BASE + id + '_d.webp', true), tex(TEX_BASE + id + '_n.webp'), tex(TEX_BASE + id + '_r.webp')])
    .then(([map, normalMap, roughnessMap]) => {
      for (const t of [map, normalMap, roughnessMap]) if (t) t.repeat.set(1 / PH[id], 1 / PH[id]);
      return { map, normalMap, roughnessMap };
    });
}
function done(mat) { mat.needsUpdate = true; texEvents.dispatchEvent(new Event('load')); }

export const FLOORS = [
  // 장판(시트 바닥재): 무늬는 살리고 요철은 약하게
  { id: 'vinyl_oak', cat: '장판', name: '내추럴 오크', ph: 'laminate_floor_02', normal: 0.25, sw: '#b99a74' },
  { id: 'vinyl_white', cat: '장판', name: '화이트 오크', gen: () => woodFloor({ base: [36, 18, 76], vary: 3, s: 31, darkness: 0.4, plankW: 180 }), normal: 0.15, sw: '#d3c7b2' },
  { id: 'vinyl_greige', cat: '장판', name: '그레이지 오크', gen: () => woodFloor({ base: [32, 11, 60], vary: 3, s: 12, darkness: 0.45, plankW: 180 }), normal: 0.15, sw: '#a59a8b' },
  { id: 'vinyl_honey', cat: '장판', name: '허니 오크', gen: () => woodFloor({ base: [33, 44, 58], vary: 4, s: 41, darkness: 0.55, plankW: 180 }), normal: 0.15, sw: '#c79c63' },
  { id: 'vinyl_marble', cat: '장판', name: '크림 스톤', ph: 'marble_01', normal: 0.2, sw: '#d6c6a2' },
  { id: 'vinyl_plain', cat: '장판', name: '웜 베이지 무지', ph: 'beige_wall_001', tint: '#d8c9b0', normal: 0.4, sw: '#d8c9b0' },
  { id: 'herring', cat: '원목마루', name: '헤링본 파케이', ph: 'herringbone_parquet', sw: '#a8703f' },
  { id: 'rect_parquet', cat: '원목마루', name: '빈티지 블록 파케이', ph: 'rectangular_parquet', sw: '#8a6332' },
  { id: 'wide_plank', cat: '원목마루', name: '와이드 플랭크 브라운', ph: 'wood_floor', sw: '#6e4a2c' },
  { id: 'oak_light', cat: '강마루', name: '내추럴 라이트 오크', ph: 'laminate_floor_02', sw: '#b99a74' },
  { id: 'oak_honey2', cat: '강마루', name: '허니 오크', ph: 'laminate_floor_03', sw: '#b47b42' },
  { id: 'oak_mid', cat: '강마루', name: '미디엄 오크', ph: 'laminate_floor', sw: '#9a7240' },
  { id: 'marble', cat: '타일', name: '베이지 스톤 600각', ph: 'marble_01', sw: '#d6c6a2' },
  { id: 'sandstone', cat: '타일', name: '샌드스톤 대형 타일', ph: 'floor_tiles_04', sw: '#d9b98a' },
  { id: 'walnut', cat: '절차적', name: '아메리칸 월넛', gen: () => woodFloor({ base: [22, 34, 28], s: 19, darkness: 1.2 }), sw: '#5c3f2b' },
  { id: 'oak_greige', cat: '절차적', name: '그레이지 오크', gen: () => woodFloor({ base: [32, 14, 60], vary: 5, s: 12, darkness: 0.7 }), sw: '#a99a86' },
  { id: 'cement', cat: '미마감', name: '시멘트 미장', ph: 'white_plaster_02', tint: '#a9a7a1', sw: '#a9a7a1' },
];

// base: 실사 디테일 맵 · color: 벽지 색 · pattern: 무늬 벽지(색 맵은 절차적, 질감은 실사)
export const WALLS = [
  { id: 'silk_ivory', cat: '실크', name: '아이보리', base: 'beige_wall_001', color: '#efe7d8', rough: 0.75 },
  { id: 'silk_butter', cat: '실크', name: '버터 크림', base: 'beige_wall_001', color: '#f0e0b8', rough: 0.75 },
  { id: 'silk_warmgray', cat: '실크', name: '웜 그레이', base: 'beige_wall_001', color: '#d4cbbd', rough: 0.75 },
  { id: 'silk_sage', cat: '실크', name: '세이지 그린', base: 'beige_wall_001', color: '#b9c0a1', rough: 0.75 },
  { id: 'linen_cream', cat: '합지', name: '크림 리넨', base: 'rough_linen', color: '#eadfc8', rough: 1 },
  { id: 'linen_oat', cat: '합지', name: '오트밀', base: 'rough_linen', color: '#d9c9ab', rough: 1 },
  { id: 'floral', cat: '합지', name: '빈티지 잔꽃', base: 'rough_linen', color: '#ede2c9', pattern: () => wallpaper({ kind: 'floral', color: '#ede2c9', accent: ['#c07a62', '#d9b25c', '#7c8a5a'] }), rough: 1 },
  { id: 'stripe', cat: '합지', name: '크림 스트라이프', base: 'rough_linen', color: '#efe5cf', pattern: () => wallpaper({ kind: 'stripe', color: '#efe5cf', accent: '#b9a77f' }), rough: 1 },
  { id: 'lime_white', cat: '도장', name: '라임워시 화이트', base: 'white_plaster_02', color: '#ece5d8', rough: 0.95 },
  { id: 'lime_terra', cat: '도장', name: '테라코타 라임워시', base: 'white_plaster_02', color: '#c98a69', rough: 0.95 },
  { id: 'paint_olive', cat: '도장', name: '딥 올리브', base: 'white_plaster_02', color: '#6f7552', rough: 0.9 },
  { id: 'paint_blue', cat: '도장', name: '더스티 블루', base: 'white_plaster_02', color: '#8c9ea6', rough: 0.9 },
  { id: 'felt_olive', cat: '흡음', name: '올리브 흡음 패브릭', base: 'hessian_230', color: '#5b6046', rough: 1 },
  { id: 'felt_charcoal', cat: '흡음', name: '차콜 흡음 패브릭', base: 'hessian_230', color: '#4a4744', rough: 1 },
  { id: 'felt_oat', cat: '흡음', name: '오트 흡음 패브릭', base: 'hessian_230', color: '#b9ab90', rough: 1 },
  { id: 'gypsum', cat: '미마감', name: '석고보드·초배', base: 'beige_wall_001', color: '#e9e7e1', rough: 1 },
];

// 문·걸레받이·몰딩 필름
export const FILMS = [
  { id: 'walnut', cat: '우드', name: '월넛', color: '#ae9b82', ph: 'walnut_veneer_02' },
  { id: 'smoked', cat: '우드', name: '스모크 월넛', color: '#ffffff', ph: 'smoked_walnut_veneer' },
  { id: 'oak', cat: '우드', name: '오크', color: '#ffffff', ph: 'oak_veneer_01' },
  { id: 'whiteoak', cat: '우드', name: '화이트 오크', color: '#ffffff', ph: 'white_oak_veneer' },
  { id: 'teak', cat: '우드', name: '티크', color: '#ffffff', ph: 'teak_veneer' },
  { id: 'cream', cat: '단색', name: '크림', color: '#e9e0cc' },
  { id: 'white', cat: '단색', name: '화이트', color: '#f2f0ea' },
  { id: 'green', cat: '단색', name: '딥 그린', color: '#3f4a3a' },
  { id: 'black', cat: '단색', name: '블랙', color: '#2a2724' },
];

export const CABINETS = [
  { id: 'cream', name: '크림 무광', color: '#e6dcc5' },
  { id: 'sage', name: '세이지', color: '#9ba58a' },
  { id: 'walnut', name: '월넛', color: '#ae9b82', ph: 'walnut_veneer_02' },
  { id: 'whiteoak', name: '화이트 오크', color: '#ffffff', ph: 'white_oak_veneer' },
  { id: 'navy', name: '네이비', color: '#2f3b4c' },
  { id: 'white', name: '화이트', color: '#f1efe9' },
];

export const FABRICS = {
  olive: { name: '올리브 벨벳', color: '#6a6f52', base: 'velour_velvet', sheen: 0.9 },
  rust: { name: '러스트 벨벳', color: '#9a4a2c', base: 'velour_velvet', sheen: 0.9 },
  mustard: { name: '머스타드 코듀로이', color: '#c4963a', base: 'ribbed_corduroy', sheen: 0.5 },
  linen: { name: '내추럴 리넨', color: '#e6dccb', base: 'rough_linen', sheen: 0.2 },
  oat: { name: '오트밀 리넨', color: '#cdbfa6', base: 'rough_linen', sheen: 0.3 },
  navy: { name: '네이비 벨벳', color: '#2b3550', base: 'velour_velvet', sheen: 0.9 },
  camel: { name: '카멜 울', color: '#a88a64', base: 'rough_linen', sheen: 0.3 },
  stone: { name: '스톤 그레이', color: '#948f86', base: 'rough_linen', sheen: 0.3 },
  charcoal: { name: '차콜 펠트', color: '#3d3b39', base: 'hessian_230', sheen: 0.2 },
  cognac: { name: '코냑 가죽', color: '#ffffff', base: 'brown_leather', leather: true },
  brown: { name: '다크 브라운 가죽', color: '#6b5a50', base: 'brown_leather', leather: true },
};

const cache = new Map();
function once(key, fn) { if (!cache.has(key)) cache.set(key, fn()); return cache.get(key); }
export function weaveTex() { return once('weave', () => weave({})); }
function setRepeat(t, size) { if (t) t.repeat.set(1 / size, 1 / size); }

let floorToken = 0;
export function applyFloor(mat, id) {
  const f = FLOORS.find((x) => x.id === id) || FLOORS[0];
  const tk = ++floorToken;
  if (f.gen) {
    const t = once('f:' + f.id, f.gen);
    for (const k of ['map', 'normalMap', 'roughnessMap']) { mat[k] = t[k]; setRepeat(t[k], t.size); }
    mat.roughness = 1; mat.color.set('#ffffff'); mat.normalScale.setScalar(f.normal ?? 0.6);
    done(mat);
    return;
  }
  ph(f.ph).then((t) => {
    if (tk !== floorToken) return;
    Object.assign(mat, t);
    mat.roughness = 1.15; mat.color.set(f.tint || '#ffffff'); if (f.tint) mat.color.multiplyScalar(DETAIL_GAIN);
    mat.normalScale.setScalar(f.normal ?? 1);
    done(mat);
  });
}

export function applyWall(mat, id) {
  const w = WALLS.find((x) => x.id === id) || WALLS[0];
  mat.userData.tk = (mat.userData.tk || 0) + 1;
  const tk = mat.userData.tk;
  mat.color.set(w.color).multiplyScalar(DETAIL_GAIN);
  ph(w.base).then((t) => {
    if (tk !== mat.userData.tk) return;
    if (w.pattern) {
      const p = once('w:' + w.id, w.pattern);
      mat.map = p.map; setRepeat(p.map, p.size); mat.color.set('#ffffff');
    } else mat.map = t.map;
    mat.normalMap = t.normalMap; mat.roughnessMap = t.roughnessMap;
    mat.roughness = w.rough; mat.normalScale.set(0.8, 0.8);
    done(mat);
  });
}

// 문·걸레받이·주방가구·가구 무늬목
export function applyFilm(mat, item, vertical = false) {
  mat.userData.tk = (mat.userData.tk || 0) + 1;
  const tk = mat.userData.tk;
  mat.color.set(item.color);
  if (item.ph) {
    ph(item.ph).then((t) => {
      if (tk !== mat.userData.tk) return;
      if (vertical) {
        for (const k of Object.keys(t)) { if (!t[k]) continue; const c = t[k].clone(); c.rotation = Math.PI / 2; c.needsUpdate = true; t[k] = c; }
      }
      Object.assign(mat, t);
      mat.roughness = 0.85; mat.normalScale.set(0.7, 0.7);
      done(mat);
    });
  } else {
    mat.map = null; mat.normalMap = null; mat.roughnessMap = null; mat.roughness = 0.6;
    mat.needsUpdate = true;
  }
}

export function woodMat(phId, tint = '#ffffff') {
  const m = new THREE.MeshPhysicalMaterial({ roughness: 0.6, clearcoat: 0.15, clearcoatRoughness: 0.45 });
  applyFilm(m, { ph: phId, color: tint });
  return m;
}

export function fabricMat(key) {
  const f = FABRICS[key];
  const m = f.leather
    ? new THREE.MeshPhysicalMaterial({ color: f.color, roughness: 0.6, clearcoat: 0.3, clearcoatRoughness: 0.45 })
    : new THREE.MeshPhysicalMaterial({ color: new THREE.Color(f.color).multiplyScalar(DETAIL_GAIN), roughness: 1, sheen: f.sheen, sheenRoughness: 0.45, sheenColor: new THREE.Color(f.color).lerp(new THREE.Color('#ffffff'), 0.35) });
  ph(f.base).then((t) => {
    // 가구 UV 는 m 단위, 패브릭은 확대해 보면 결이 보이도록 실측 그대로
    m.map = t.map; m.normalMap = t.normalMap; m.roughnessMap = t.roughnessMap;
    m.normalScale.set(1, 1);
    done(m);
  });
  return m;
}

export const M = {};
export function initShared() {
  M.walnut = woodMat('walnut_veneer_02', '#a3917a');
  M.oak = woodMat('oak_veneer_01', '#e2d2bd');
  M.teak = woodMat('teak_veneer');
  M.darkwood = woodMat('smoked_walnut_veneer');
  M.brass = new THREE.MeshStandardMaterial({ color: '#b48a4f', metalness: 1, roughness: 0.32 });
  M.chrome = new THREE.MeshStandardMaterial({ color: '#d8d8d8', metalness: 1, roughness: 0.15 });
  M.steel = new THREE.MeshStandardMaterial({ color: '#b9b9b6', metalness: 0.9, roughness: 0.35 });
  M.blackMetal = new THREE.MeshStandardMaterial({ color: '#242322', metalness: 0.6, roughness: 0.5 });
  M.bronze = new THREE.MeshStandardMaterial({ color: '#4a3d31', metalness: 0.7, roughness: 0.42 });
  M.black = new THREE.MeshStandardMaterial({ color: '#141414', roughness: 0.35 });
  M.screen = new THREE.MeshStandardMaterial({ color: '#0b0d10', roughness: 0.08, metalness: 0.2 });
  M.white = new THREE.MeshStandardMaterial({ color: '#f1efe9', roughness: 0.5 });
  M.ceramic = new THREE.MeshPhysicalMaterial({ color: '#f4f2ee', roughness: 0.12, clearcoat: 1 });
  M.stone = new THREE.MeshPhysicalMaterial({ color: '#e7e1d6', roughness: 0.25, clearcoat: 0.4 });
  M.counter = new THREE.MeshPhysicalMaterial({ map: quartz(), roughness: 0.35, clearcoat: 0.25 });
  M.terracotta = new THREE.MeshStandardMaterial({ color: '#a8583a', roughness: 0.85 });
  M.leaf = new THREE.MeshStandardMaterial({ color: '#4d6b35', roughness: 0.65, side: THREE.DoubleSide });
  M.leaf2 = new THREE.MeshStandardMaterial({ color: '#3e5a2c', roughness: 0.65, side: THREE.DoubleSide });
  M.paper = new THREE.MeshStandardMaterial({ color: '#efe6d2', roughness: 0.9 });
  M.glass = new THREE.MeshPhysicalMaterial({ color: '#dfeef0', roughness: 0.02, metalness: 0, transparent: true, opacity: 0.16, depthWrite: false, envMapIntensity: 1.2 });
  M.mirror = new THREE.MeshStandardMaterial({ color: '#cfd6d8', metalness: 1, roughness: 0.03 });
  M.shade = new THREE.MeshStandardMaterial({ color: '#f1e3c4', emissive: '#ffc87a', emissiveIntensity: 0.6, roughness: 0.9, side: THREE.DoubleSide });
  M.bulb = new THREE.MeshStandardMaterial({ color: '#fff3dc', emissive: '#ffd59a', emissiveIntensity: 2 });
  M.applianceWhite = new THREE.MeshPhysicalMaterial({ color: '#ecebe7', roughness: 0.3, clearcoat: 0.6 });
  M.bespoke = new THREE.MeshPhysicalMaterial({ color: '#d9cdb8', roughness: 0.35, clearcoat: 0.5 });
  M.applianceDark = new THREE.MeshStandardMaterial({ color: '#3c3d40', metalness: 0.4, roughness: 0.4 });
  M.pillar = new THREE.MeshStandardMaterial({ color: '#2b2a28', roughness: 0.9 });
  M.cap = new THREE.MeshStandardMaterial({ color: '#fbf8f2', roughness: 0.95 });
  // 골격 보기: 벽 윗면 색으로 벽 종류를 구분
  M.shellCap = Object.fromEntries(Object.entries({ str: '#262b28', part: '#a7aca4', new: '#c8432f', demo: '#d99a4e' }).map(([k, c]) => [k, new THREE.MeshStandardMaterial({ color: c, roughness: 0.95 })]));
  M.cement = new THREE.MeshStandardMaterial({ color: '#b3b1ab', roughness: 1 });
  M.trim = new THREE.MeshStandardMaterial({ color: '#f6f2ea', roughness: 0.8 });
  M.downlight = new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#ffe2bd', emissiveIntensity: 1 });
  M.led = new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#ffdcae', emissiveIntensity: 1.4 });
  M.acSlot = new THREE.MeshStandardMaterial({ color: '#5b5f60', roughness: 0.6 });
  M.fluted = new THREE.MeshPhysicalMaterial({ color: '#e9efe9', roughness: 0.12, transparent: true, opacity: 0.42, normalMap: flutes(), depthWrite: false });
  M.sheer = new THREE.MeshStandardMaterial({ color: '#fbf7ee', roughness: 1, side: THREE.DoubleSide, transparent: true, opacity: 0.5, depthWrite: false });
  M.reveal = new THREE.MeshStandardMaterial({ color: '#efebe3', roughness: 0.8 });
  M.sill = new THREE.MeshPhysicalMaterial({ color: '#e4dccd', roughness: 0.3, clearcoat: 0.3 });
  M.exterior = new THREE.MeshStandardMaterial({ color: '#d8d3c9', roughness: 0.95 });
  M.balconyWall = new THREE.MeshStandardMaterial({ color: '#e9e5dc', roughness: 0.9 });
  M.ceiling = new THREE.MeshStandardMaterial({ color: '#f3efe7', roughness: 0.95 });
  M.frame = new THREE.MeshStandardMaterial({ color: '#efede8', roughness: 0.45 });
  M.frontDoor = new THREE.MeshStandardMaterial({ color: '#4b4a47', metalness: 0.5, roughness: 0.45 });
  M.ac = new THREE.MeshStandardMaterial({ color: '#f5f5f2', roughness: 0.35 });
  M.acVent = new THREE.MeshStandardMaterial({ color: '#dcdcd8', roughness: 0.5 });
  M.highlight = new THREE.MeshBasicMaterial({ color: '#ffb547', transparent: true, opacity: 0.35, depthWrite: false });
  M.sheet = new THREE.MeshPhysicalMaterial({ color: '#efe9de', roughness: 0.95, sheen: 0.3, sheenColor: new THREE.Color('#ffffff') });
  M.balFloor = null; // arch 에서 생성
  M.fabric = {};
  for (const k of Object.keys(FABRICS)) M.fabric[k] = fabricMat(k);
  M.door = new THREE.MeshStandardMaterial(); // 문 필름(사용자 변경)
  M.base = new THREE.MeshStandardMaterial(); // 걸레받이
  M.cabinet = new THREE.MeshStandardMaterial(); // 주방 하부장
  M.cabinetUp = new THREE.MeshStandardMaterial(); // 주방 상부장·키큰장
  M.floor = new THREE.MeshPhysicalMaterial({ specularIntensity: 0.5, envMapIntensity: 0.5 });
  M.wall = {};
  for (const r of ['living', 'kitchen', 'master', 'masterAccent', 'music', 'studio', 'closet', 'entry']) M.wall[r] = new THREE.MeshStandardMaterial({ roughness: 0.9 });
  M.bathWall = new THREE.MeshPhysicalMaterial({ clearcoat: 0.6 });
  const tile = wallpaper({ kind: 'tile', color: '#eee', size: 0.6 });
  M.bathWall.map = tile.map; M.bathWall.normalMap = tile.normalMap; M.bathWall.roughness = 0.2;
  tile.map.repeat.set(1 / 0.6, 1 / 0.6); tile.normalMap.repeat.set(1 / 0.6, 1 / 0.6);
  // 주방 미드웨이: 손맛 나는 정사각 유광 타일
  M.zellige = new THREE.MeshPhysicalMaterial({ clearcoat: 0.5, clearcoatRoughness: 0.2 });
  const zt = tileFloor({ color: [42, 26, 88], tile: 100, size: 0.8, gloss: 0.22, joint: '#d8d0c0', s: 17, vary: 5 });
  for (const k of ['map', 'normalMap', 'roughnessMap']) { M.zellige[k] = zt[k]; zt[k].repeat.set(1 / 0.8, 1 / 0.8); }
  M.balFloor = new THREE.MeshStandardMaterial({ color: '#efe6d6' });
  ph('floor_tiles_04').then((t) => { Object.assign(M.balFloor, t); M.balFloor.roughness = 1; done(M.balFloor); });
  M.hexFloor = new THREE.MeshStandardMaterial();
  const ht = tileFloor({ hex: true, tile: 220, size: 0.66, color: ['#ece6da', '#e6dfd1', '#ded5c4', '#c9bda8'], joint: '#cfc6b6' });
  for (const k of ['map', 'normalMap', 'roughnessMap']) { M.hexFloor[k] = ht[k]; ht[k].repeat.set(1 / 0.66, 1 / 0.66); }
  M.bathFloor = new THREE.MeshStandardMaterial();
  const bf = tileFloor({ color: [36, 10, 70], tile: 300, size: 0.9, joint: '#8f887e' });
  for (const k of ['map', 'normalMap', 'roughnessMap']) { M.bathFloor[k] = bf[k]; bf[k].repeat.set(1 / 0.9, 1 / 0.9); }
}
