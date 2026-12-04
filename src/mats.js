// 소재 카탈로그와 공유 머티리얼
import * as THREE from 'three';
import { woodFloor, tileFloor, wallpaper, veneer, weave } from './tex.js';

export const FLOORS = [
  { id: 'oak_honey', cat: '강마루', name: '허니 오크', gen: () => woodFloor({ base: [32, 48, 52], s: 4 }) },
  { id: 'oak_natural', cat: '강마루', name: '내추럴 오크', gen: () => woodFloor({ base: [34, 38, 62], s: 8, darkness: 0.8 }) },
  { id: 'oak_greige', cat: '강마루', name: '그레이지 오크', gen: () => woodFloor({ base: [32, 14, 60], vary: 5, s: 12, darkness: 0.7 }) },
  { id: 'teak', cat: '원목마루', name: '빈티지 티크', gen: () => woodFloor({ base: [24, 50, 38], s: 15, plankW: 150, plankL: 900 }) },
  { id: 'walnut', cat: '원목마루', name: '아메리칸 월넛', gen: () => woodFloor({ base: [22, 34, 28], s: 19, darkness: 1.2 }) },
  { id: 'wide_smoke', cat: '원목마루', name: '와이드 스모크 오크', gen: () => woodFloor({ base: [28, 26, 44], s: 23, plankW: 240, plankL: 1800, size: 1.44, figure: 0.6 }) },
  { id: 'tile_sand', cat: '타일', name: '샌드 베이지 600각', gen: () => tileFloor({ color: [38, 22, 78], tile: 600 }) },
  { id: 'terrazzo', cat: '타일', name: '웜 테라조', gen: () => tileFloor({ color: [36, 20, 84], tile: 600, terrazzo: true, joint: '#d6cfc3' }) },
];

export const WALLS = [
  { id: 'silk_ivory', cat: '실크', name: '아이보리', gen: () => wallpaper({ kind: 'silk', color: '#efe7d8' }) },
  { id: 'silk_butter', cat: '실크', name: '버터 크림', gen: () => wallpaper({ kind: 'silk', color: '#f0e0b8' }) },
  { id: 'silk_warmgray', cat: '실크', name: '웜 그레이', gen: () => wallpaper({ kind: 'silk', color: '#d4cbbd' }) },
  { id: 'silk_sage', cat: '실크', name: '세이지 그린', gen: () => wallpaper({ kind: 'silk', color: '#b9c0a1' }) },
  { id: 'linen_cream', cat: '합지', name: '크림 리넨', gen: () => wallpaper({ kind: 'linen', color: '#eadfc8' }) },
  { id: 'linen_oat', cat: '합지', name: '오트밀', gen: () => wallpaper({ kind: 'linen', color: '#d9c9ab' }) },
  { id: 'floral', cat: '합지', name: '빈티지 잔꽃', gen: () => wallpaper({ kind: 'floral', color: '#ede2c9', accent: ['#c07a62', '#d9b25c', '#7c8a5a'] }) },
  { id: 'stripe', cat: '합지', name: '크림 스트라이프', gen: () => wallpaper({ kind: 'stripe', color: '#efe5cf', accent: '#b9a77f' }) },
  { id: 'lime_white', cat: '도장', name: '라임워시 화이트', gen: () => wallpaper({ kind: 'lime', color: '#ece5d8', size: 1.6 }) },
  { id: 'lime_terra', cat: '도장', name: '테라코타 라임워시', gen: () => wallpaper({ kind: 'lime', color: '#c98a69', size: 1.6 }) },
  { id: 'paint_olive', cat: '도장', name: '딥 올리브', gen: () => wallpaper({ kind: 'paint', color: '#6f7552', size: 1.2 }) },
  { id: 'paint_blue', cat: '도장', name: '더스티 블루', gen: () => wallpaper({ kind: 'paint', color: '#8c9ea6', size: 1.2 }) },
  { id: 'felt_olive', cat: '흡음', name: '올리브 흡음 패브릭', gen: () => wallpaper({ kind: 'linen', color: '#5b6046', size: 0.4 }) },
  { id: 'felt_charcoal', cat: '흡음', name: '차콜 흡음 패브릭', gen: () => wallpaper({ kind: 'linen', color: '#4a4744', size: 0.4 }) },
  { id: 'felt_oat', cat: '흡음', name: '오트 흡음 패브릭', gen: () => wallpaper({ kind: 'linen', color: '#b9ab90', size: 0.4 }) },
];

// 문·걸레받이·몰딩 필름
export const FILMS = [
  { id: 'walnut', cat: '우드', name: '월넛', color: '#ffffff', veneer: [22, 38, 30] },
  { id: 'oak', cat: '우드', name: '오크', color: '#ffffff', veneer: [32, 40, 55] },
  { id: 'teak', cat: '우드', name: '티크', color: '#ffffff', veneer: [24, 48, 38] },
  { id: 'cream', cat: '단색', name: '크림', color: '#e9e0cc' },
  { id: 'white', cat: '단색', name: '화이트', color: '#f2f0ea' },
  { id: 'green', cat: '단색', name: '딥 그린', color: '#3f4a3a' },
  { id: 'black', cat: '단색', name: '블랙', color: '#2a2724' },
];

export const CABINETS = [
  { id: 'cream', name: '크림 무광', color: '#e6dcc5' },
  { id: 'sage', name: '세이지', color: '#9ba58a' },
  { id: 'walnut', name: '월넛', color: '#ffffff', veneer: [22, 38, 30] },
  { id: 'navy', name: '네이비', color: '#2f3b4c' },
  { id: 'white', name: '화이트', color: '#f1efe9' },
];

export const FABRICS = {
  olive: { name: '올리브 벨벳', color: '#5d6a3a', sheen: 0.8 },
  rust: { name: '러스트 벨벳', color: '#9a4a2c', sheen: 0.8 },
  mustard: { name: '머스타드', color: '#c4963a', sheen: 0.5 },
  linen: { name: '내추럴 리넨', color: '#e6dccb', sheen: 0.2 },
  oat: { name: '오트밀 부클', color: '#cdbfa6', sheen: 0.3 },
  navy: { name: '네이비 벨벳', color: '#2b3550', sheen: 0.8 },
  charcoal: { name: '차콜 펠트', color: '#3d3b39', sheen: 0.2 },
  cognac: { name: '코냑 가죽', color: '#8d4a22', leather: true },
  brown: { name: '다크 브라운 가죽', color: '#4a2c1a', leather: true },
};

const cache = new Map();
function once(key, fn) { if (!cache.has(key)) cache.set(key, fn()); return cache.get(key); }

export function floorTex(id) { return once('f:' + id, () => FLOORS.find((f) => f.id === id).gen()); }
export function wallTex(id) { return once('w:' + id, () => WALLS.find((f) => f.id === id).gen()); }
export function veneerTex(base) { return once('v:' + base.join(','), () => veneer({ base })); }
export function weaveTex() { return once('weave', () => weave({})); }

// 월드 좌표 UV(m) 기준이므로 반복 = 1/타일크기
function setRepeat(t, size) { if (t) { t.repeat.set(1 / size, 1 / size); } }

export function applyFloor(mat, id) {
  const t = floorTex(id);
  for (const k of ['map', 'normalMap', 'roughnessMap']) { mat[k] = t[k]; setRepeat(t[k], t.size); }
  mat.roughness = 1; mat.color.set('#ffffff');
  mat.normalScale.set(0.6, 0.6);
  mat.needsUpdate = true;
}

export function applyWall(mat, id) {
  const t = wallTex(id);
  mat.map = t.map; mat.normalMap = t.normalMap;
  setRepeat(t.map, t.size); setRepeat(t.normalMap, t.size);
  mat.roughness = t.roughness; mat.color.set('#ffffff');
  mat.normalScale.set(0.5, 0.5);
  mat.needsUpdate = true;
}

// 가구는 로컬 UV(박스 면 실제 치수 m)에 맞춘 반복
export function applyFilm(mat, item) {
  if (item.veneer) {
    const t = veneerTex(item.veneer);
    mat.map = t.map; mat.normalMap = t.normalMap;
    mat.map.repeat.set(1 / t.size, 1 / t.size); mat.normalMap.repeat.copy(mat.map.repeat);
    mat.roughness = 0.5;
  } else { mat.map = null; mat.normalMap = null; mat.roughness = 0.6; }
  mat.color.set(item.color);
  mat.needsUpdate = true;
}

export function woodMat(base, rough = 0.55) {
  const m = new THREE.MeshStandardMaterial({ roughness: rough });
  applyFilm(m, { veneer: base, color: '#ffffff' });
  return m;
}

export function fabricMat(key) {
  const f = FABRICS[key];
  const w = weaveTex();
  if (f.leather) return new THREE.MeshPhysicalMaterial({ color: f.color, roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.5 });
  const m = new THREE.MeshPhysicalMaterial({ color: f.color, roughness: 0.92, sheen: f.sheen, sheenRoughness: 0.5, sheenColor: new THREE.Color(f.color).lerp(new THREE.Color('#ffffff'), 0.35), map: w.map, normalMap: w.normalMap });
  m.map = w.map.clone(); m.map.repeat.set(12, 12); m.map.needsUpdate = true;
  m.normalMap = w.normalMap.clone(); m.normalMap.repeat.set(12, 12); m.normalMap.needsUpdate = true;
  return m;
}

export const M = {};
export function initShared() {
  M.walnut = woodMat([22, 38, 30]);
  M.oak = woodMat([32, 42, 56]);
  M.teak = woodMat([24, 48, 38]);
  M.darkwood = woodMat([20, 30, 20], 0.5);
  M.brass = new THREE.MeshStandardMaterial({ color: '#b48a4f', metalness: 1, roughness: 0.32 });
  M.chrome = new THREE.MeshStandardMaterial({ color: '#d8d8d8', metalness: 1, roughness: 0.15 });
  M.steel = new THREE.MeshStandardMaterial({ color: '#b9b9b6', metalness: 0.9, roughness: 0.35 });
  M.blackMetal = new THREE.MeshStandardMaterial({ color: '#242322', metalness: 0.6, roughness: 0.5 });
  M.black = new THREE.MeshStandardMaterial({ color: '#141414', roughness: 0.35 });
  M.screen = new THREE.MeshStandardMaterial({ color: '#0b0d10', roughness: 0.08, metalness: 0.2 });
  M.white = new THREE.MeshStandardMaterial({ color: '#f1efe9', roughness: 0.5 });
  M.ceramic = new THREE.MeshPhysicalMaterial({ color: '#f4f2ee', roughness: 0.12, clearcoat: 1 });
  M.stone = new THREE.MeshPhysicalMaterial({ color: '#e7e1d6', roughness: 0.25, clearcoat: 0.4 });
  M.counter = new THREE.MeshPhysicalMaterial({ color: '#ddd5c6', roughness: 0.3, clearcoat: 0.3 });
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
  M.cap = new THREE.MeshStandardMaterial({ color: '#3a3836', roughness: 0.95 });
  M.reveal = new THREE.MeshStandardMaterial({ color: '#efebe3', roughness: 0.8 });
  M.sill = new THREE.MeshPhysicalMaterial({ color: '#e4dccd', roughness: 0.3, clearcoat: 0.3 });
  M.exterior = new THREE.MeshStandardMaterial({ color: '#d8d3c9', roughness: 0.95 });
  M.balconyWall = new THREE.MeshStandardMaterial({ color: '#e9e5dc', roughness: 0.9 });
  M.ceiling = new THREE.MeshStandardMaterial({ color: '#f3efe7', roughness: 0.95 });
  M.frame = new THREE.MeshStandardMaterial({ color: '#efede8', roughness: 0.45 });
  M.frontDoor = new THREE.MeshStandardMaterial({ color: '#4b4a47', metalness: 0.5, roughness: 0.45 });
  M.ac = new THREE.MeshStandardMaterial({ color: '#f5f5f2', roughness: 0.35 });
  M.acVent = new THREE.MeshStandardMaterial({ color: '#9aa0a3', roughness: 0.5 });
  M.highlight = new THREE.MeshBasicMaterial({ color: '#ffb547', transparent: true, opacity: 0.35, depthWrite: false });
  M.sheet = new THREE.MeshPhysicalMaterial({ color: '#efe9de', roughness: 0.95, sheen: 0.3, sheenColor: new THREE.Color('#ffffff') });
  M.balFloor = null; // arch 에서 생성
  M.fabric = {};
  for (const k of Object.keys(FABRICS)) M.fabric[k] = fabricMat(k);
  M.door = new THREE.MeshStandardMaterial(); // 문 필름(사용자 변경)
  M.base = new THREE.MeshStandardMaterial(); // 걸레받이
  M.cabinet = new THREE.MeshStandardMaterial(); // 주방 가구 도어
  M.floor = new THREE.MeshStandardMaterial();
  M.wall = {};
  for (const r of ['living', 'kitchen', 'master', 'music', 'studio', 'closet', 'entry']) M.wall[r] = new THREE.MeshStandardMaterial();
  M.bathWall = new THREE.MeshPhysicalMaterial({ clearcoat: 0.6 });
  applyWall(M.bathWall, null || 'silk_ivory');
  const tile = wallpaper({ kind: 'tile', color: '#eee', size: 0.6 });
  M.bathWall.map = tile.map; M.bathWall.normalMap = tile.normalMap; M.bathWall.roughness = 0.2;
  tile.map.repeat.set(1 / 0.6, 1 / 0.6); tile.normalMap.repeat.set(1 / 0.6, 1 / 0.6);
  M.balFloor = new THREE.MeshStandardMaterial();
  const bt = tileFloor({ color: [30, 8, 70], tile: 300, size: 0.9, joint: '#a49c90' });
  for (const k of ['map', 'normalMap', 'roughnessMap']) { M.balFloor[k] = bt[k]; bt[k].repeat.set(1 / 0.9, 1 / 0.9); }
  M.hexFloor = new THREE.MeshStandardMaterial();
  const ht = tileFloor({ hex: true, tile: 220, size: 0.66, color: ['#e9e4da', '#dcd6ca', '#8f8a82'], joint: '#b8b0a2' });
  for (const k of ['map', 'normalMap', 'roughnessMap']) { M.hexFloor[k] = ht[k]; ht[k].repeat.set(1 / 0.66, 1 / 0.66); }
  M.bathFloor = new THREE.MeshStandardMaterial();
  const bf = tileFloor({ color: [30, 6, 62], tile: 300, size: 0.9, joint: '#8f887e' });
  for (const k of ['map', 'normalMap', 'roughnessMap']) { M.bathFloor[k] = bf[k]; bf[k].repeat.set(1 / 0.9, 1 / 0.9); }
}
