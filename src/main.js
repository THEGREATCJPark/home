import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { EXP_KEYS, EXP_AFTER, EXP_BEFORE, CEIL, ZONES, zoneRoom } from './plan.js';
import { M, initShared, FLOORS, WALLS as WALL_MATS, FILMS, CABINETS, FABRICS, applyFloor, applyWall, applyFilm, texEvents } from './mats.js';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { buildArch, toW, toPlan } from './arch.js';
import * as F from './furn.js';
import { ITEMS, APPLIANCES, VIEWS } from './layout.js';
import { drawPlan } from './plan2d.js';
import { applyABO } from './abo.js';
import { WebGLPathTracer, GradientEquirectTexture } from 'three-gpu-pathtracer';

const $ = (s) => document.querySelector(s);
const STORE = 'yedang82-interior-v6';
const isMobile = matchMedia('(max-width: 820px)').matches || /Mobi|Android/i.test(navigator.userAgent);

// ── 상태
const DEFAULT_MATS = {
  floor: 'herring', door: 'cream', base: 'cream', cabinet: 'sage', cabinetUp: 'cream',
  wall: { living: 'silk_ivory', kitchen: 'silk_ivory', master: 'silk_ivory', masterAccent: 'floral', music: 'silk_sage', studio: 'felt_oat', closet: 'linen_cream', entry: 'silk_ivory' },
};
let state = { exp: { ...EXP_AFTER }, mats: structuredClone(DEFAULT_MATS), items: {}, time: 'golden', cutaway: false, quality: !isMobile, decor: false };
try {
  const saved = JSON.parse(localStorage.getItem(STORE) || 'null');
  if (saved) state = { ...state, ...saved, mats: { ...state.mats, ...saved.mats, wall: { ...state.mats.wall, ...(saved.mats?.wall || {}) } } };
} catch { /* 저장소 사용 불가 */ }
const save = () => { try { localStorage.setItem(STORE, JSON.stringify(state)); } catch { /* noop */ } };

// ── 렌더러
const canvas = $('#view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, isMobile ? 1.5 : 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const MODEL_BG = '#dcddd5'; // 모형 보기 배경
const scene = new THREE.Scene();
scene.background = new THREE.Color(MODEL_BG);
const pmrem = new THREE.PMREMGenerator(renderer);
const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environment = envTex;

const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 200);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.maxPolarAngle = Math.PI * 0.495;
controls.screenSpacePanning = false;

const hemi = new THREE.HemisphereLight('#fff6ea', '#a08c74', 0.4);
scene.add(hemi);
const sun = new THREE.DirectionalLight('#ffd9a8', 3);
sun.castShadow = true;
sun.shadow.mapSize.set(isMobile ? 1536 : 3072, isMobile ? 1536 : 3072);
const sc = sun.shadow.camera; sc.left = sc.bottom = -9; sc.right = sc.top = 9; sc.near = 1; sc.far = 40;
sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.025; sun.shadow.radius = 4;
scene.add(sun, sun.target);

initShared();
texEvents.addEventListener('load', () => { ptDirty = true; });

function applyMats() {
  const m = state.mats;
  applyFloor(M.floor, m.floor);
  for (const r of Object.keys(M.wall)) applyWall(M.wall[r], m.wall[r] || 'silk_ivory');
  applyFilm(M.door, FILMS.find((f) => f.id === m.door), true);
  applyFilm(M.base, FILMS.find((f) => f.id === m.base));
  applyFilm(M.cabinet, CABINETS.find((f) => f.id === m.cabinet), true);
  applyFilm(M.cabinetUp, CABINETS.find((f) => f.id === m.cabinetUp), true);
}
applyMats();

// ── 장면 구성
let arch = null;
const furn = new THREE.Group(); furn.name = 'furniture';
scene.add(furn);
const itemObjs = new Map();

function itemState(it) { return { ...it, ...(state.items[it.id] || {}) }; }

let aboTotal = 0, aboDone = 0;
function aboBadge() {
  const el = $('#aboBadge');
  if (!el) return;
  if (window.__NO_ABO) { el.textContent = '실사 가구 모델 버전: thegreatcjpark.github.io/home'; return; }
  el.textContent = aboDone < aboTotal ? `실사 가구 모델 불러오는 중 ${aboDone}/${aboTotal}` : '가구 모델 © Amazon.com · ABO · CC BY 4.0';
}

function buildItem(it) {
  const s = itemState(it);
  const args = { ...(it.args || {}) };
  if (s.fabric && typeof s.fabric === 'string') args.fabric = s.fabric;
  const g = F[it.fn](args);
  g.userData.itemId = it.id;
  g.traverse((o) => { o.userData.itemId = it.id; });
  if (it.abo && !s.proc && !window.__NO_ABO) {
    aboTotal++; aboBadge();
    applyABO(g, it.abo).then((r) => {
      g.traverse((o) => { o.userData.itemId = it.id; });
      if (itemObjs.get(it.id) !== g) return;
      it.fp = r.fp; it.topH = r.h;
      for (const x of ITEMS) if (x.stackOn === it.id && itemObjs.has(x.id)) placeItem(x);
      applyTime();
      if (selected === it.id) selBox?.update();
      if (planOpen) renderPlan();
      ptDirty = true;
    }).catch((e) => console.warn('ABO 모델 로드 실패, 기본 모델 사용:', it.abo.m, e)).finally(() => { aboDone++; aboBadge(); });
  }
  return g;
}

function placeItem(it) {
  const s = itemState(it);
  const g = itemObjs.get(it.id);
  const p = toW(s.x, s.y);
  let elev = s.elev || 0;
  if (it.stackOn) { const t = ITEMS.find((x) => x.id === it.stackOn); elev = (itemState(t).elev || 0) + (t.topH || 0); }
  g.position.set(p.x, elev, p.y);
  g.rotation.y = -s.rot;
  const hidden = s.hidden || (it.exp && !state.exp[it.exp]) || (it.ceiling && !showAC && !interior) || (it.decor && !state.decor && !s.shown);
  g.visible = !hidden;
}

function buildAllFurniture() {
  for (const g of itemObjs.values()) furn.remove(g);
  itemObjs.clear();
  for (const it of ITEMS) {
    const g = buildItem(it);
    itemObjs.set(it.id, g);
    furn.add(g);
    // 2D 도면용 footprint(로컬)
    g.rotation.set(0, 0, 0); g.position.set(0, 0, 0); g.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(g, true);
    if (!g.userData.abo) { it.fp = [b.max.x - b.min.x, b.max.z - b.min.z]; it.topH = b.max.y; }
    it.flat = !!g.userData.flat;
  }
  for (const it of ITEMS) placeItem(it);
}

let showAC = false;
function rebuildArch() {
  if (arch) { scene.remove(arch.root); arch.root.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
  arch = buildArch(state.exp, { cutaway: state.cutaway });
  scene.add(arch.root);
  for (const it of ITEMS) if (itemObjs.has(it.id)) placeItem(it);
  updateCeilings(true);
  applyTime();
  if (planOpen) renderPlan();
  ptDirty = true;
}

let interior = false;
// 창밖 하늘: 화면에는 고해상도 이미지, 실사 렌더 조명에는 HDR(필요할 때만 내려받음)
const SKY_HDR = { day: 'canary_wharf', golden: 'kloppenheim_06_puresky' };
const hdr = {}, skyImg = {};
for (const k of ['day', 'golden']) {
  new THREE.TextureLoader().load(`env/sky_${k}.webp`, (t) => { t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; skyImg[k] = t; updateCeilings(true); }, undefined, () => {});
}
async function loadHDR(k) {
  if (hdr[k] || !SKY_HDR[k] || window.__NO_ABO) return;
  try { const t = await new HDRLoader().loadAsync('env/' + SKY_HDR[k] + '.hdr'); t.mapping = THREE.EquirectangularReflectionMapping; hdr[k] = t; } catch { /* 그라데이션 하늘로 대체 */ }
}
function updateCeilings(force) {
  const inside = camera.position.y < CEIL / 1000 - 0.05 && !state.cutaway;
  if (inside === interior && !force) return;
  interior = inside;
  if (arch) arch.ceilings.visible = inside;
  for (const c of arch?.ceilings.children || []) c.castShadow = inside && c.geometry?.type === 'PlaneGeometry';
  const night = state.time === 'night';
  if (inside && skyImg[state.time]) { scene.background = skyImg[state.time]; scene.backgroundIntensity = state.time === 'day' ? 1.1 : 0.95; }
  else { scene.background = new THREE.Color(night ? (inside ? '#141a26' : '#3b413f') : MODEL_BG); scene.backgroundIntensity = 1; }
  // 모형 보기에선 톤매핑된 배경과 바닥이 어긋나지 않게 배경만 살짝 밝힌다
  scene.environmentIntensity = TIMES[state.time].env * (inside ? 1 : 1.25);
  for (const it of ITEMS) if (it.ceiling && itemObjs.has(it.id)) placeItem(it);
}

// ── 시간대·조명
const TIMES = {
  day: { name: '한낮', sun: 4.2, sunColor: '#fff4e4', sunPos: [-3, 9, 7], hemi: 0.75, env: 0.7, lamps: 0.15, exp: 0.92 },
  golden: { name: '늦은 오후', sun: 4.4, sunColor: '#ffecd8', sunPos: [-6.5, 5, 8], hemi: 0.42, env: 0.46, lamps: 0.6, exp: 0.95 },
  night: { name: '밤', sun: 0, sunColor: '#8aa0c8', sunPos: [4, 8, 6], hemi: 0.07, env: 0.09, lamps: 0.95, exp: 1.05 },
};
// 켜 두는 조명 수를 일정하게 제한(가까운 순). 개수가 바뀌지 않아 셰이더를 다시 만들지 않는다
let lamps = [], lampAt = 0;
const MAX_LAMPS = isMobile ? 5 : 8;
const _wp = new THREE.Vector3();
function cullLamps(force) {
  const now = performance.now();
  if (!force && now - lampAt < 350) return;
  lampAt = now;
  const live = lamps.filter((l) => { for (let p = l.parent; p; p = p.parent) if (!p.visible) return false; return true; });
  live.sort((a, b) => a.getWorldPosition(_wp).distanceToSquared(controls.target) - b.getWorldPosition(_wp).distanceToSquared(controls.target));
  for (const l of lamps) l.visible = false;
  live.slice(0, MAX_LAMPS).forEach((l) => { l.visible = true; });
}
function applyTime() {
  const t = TIMES[state.time];
  sun.intensity = t.sun; sun.color.set(t.sunColor);
  sun.position.set(...t.sunPos).multiplyScalar(1.6);
  sun.target.position.set(0, 0, 0);
  hemi.intensity = t.hemi;
  renderer.toneMappingExposure = t.exp;
  M.shade.emissiveIntensity = 0.25 + t.lamps * 1.4;
  M.bulb.emissiveIntensity = 0.5 + t.lamps * 3;
  M.led.emissiveIntensity = 0.5 + t.lamps * 1.6;
  M.downlight.emissiveIntensity = 0.4 + t.lamps * 2;
  lamps = [];
  for (const root of [furn, arch?.ceilings]) root?.traverse((o) => {
    if (o.isPointLight && o.userData.lamp) { o.intensity = o.userData.base * t.lamps * (o.userData.down ? 5 : 6); lamps.push(o); }
    if (o.isMesh && o.material.userData?.glow) o.material.emissiveIntensity = o.material.userData.glow * t.lamps;
  });
  cullLamps(true);
  if (arch) updateCeilings(true);
  ptDirty = true;
}

// ── 후처리
let composer, gtao;
function setupComposer() {
  composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  gtao = new GTAOPass(scene, camera, 1, 1);
  gtao.output = GTAOPass.OUTPUT.Default;
  gtao.blendIntensity = 0.85;
  gtao.updateGtaoMaterial({ radius: 0.35, distanceExponent: 1.5, thickness: 1.2, scale: 1 });
  composer.addPass(gtao);
  composer.addPass(new OutputPass());
}
setupComposer();

function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  renderer.setSize(w, h, false);
  composer.setSize(w, h);
  camera.aspect = w / h; fitFov();
  if (pt) pt.reset();
  if (planOpen) renderPlan();
}
new ResizeObserver(resize).observe(canvas);

// ── 카메라 이동
function viewTo(v, instant = false) {
  const cp = toW(v.cam[0], v.cam[2]), tp = toW(v.target[0], v.target[2]);
  const toPos = new THREE.Vector3(cp.x, v.cam[1], cp.y);
  const toTgt = new THREE.Vector3(tp.x, v.target[1], tp.y);
  // 세로 화면에서는 모형을 멀리서, 실내는 더 넓은 화각으로 본다
  if (v.dollhouse) toPos.sub(toTgt).multiplyScalar(1.32 * Math.max(1, 1.05 / camera.aspect)).add(toTgt);
  if (v.name) setRoom(v);
  if (v.dollhouse === false || !v.dollhouse) { controls.minDistance = 0.1; controls.maxDistance = 6; } else { controls.minDistance = 2; controls.maxDistance = 70; }
  baseFov = v.dollhouse ? 32 : 54; fitFov();
  camera.updateProjectionMatrix();
  if (instant) { camera.position.copy(toPos); controls.target.copy(toTgt); return; }
  const fromPos = camera.position.clone(), fromTgt = controls.target.clone();
  const t0 = performance.now();
  const dur = 900;
  anim = (now) => {
    const k = Math.min(1, (now - t0) / dur);
    const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    camera.position.lerpVectors(fromPos, toPos, e);
    controls.target.lerpVectors(fromTgt, toTgt, e);
    if (k >= 1) anim = null;
  };
}
let anim = null;
let baseFov = 40;
function fitFov() {
  const hMin = THREE.MathUtils.degToRad(56);
  const v = baseFov > 45 ? Math.max(baseFov, Math.min(78, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(hMin / 2) / camera.aspect)))) : baseFov;
  camera.fov = v; camera.updateProjectionMatrix();
}

// ── 방 표제(이름·면적)
const VIEW_ROOM = { living: 'living', living2: 'living', kitchen: 'kitchen', cafe: 'kitchen', utility: 'utility', bath1: 'bath', bath2: 'bath', master: 'master', closet: 'closet', closet2: 'closet', music: 'music', studio: 'studio', entry: 'entry' };
const ROOM_NOTE = {
  living: '템바보드 아트월 · 벽걸이 65″', kitchen: '세이지 셰이커 · 식탁 4인', master: '킹 침대 · 발코니 비확장', closet: '오픈 행거 · 창가 화장대',
  utility: '세탁건조기 · 유리문 출입', bath: '공용·안방욕실 합계', 
  music: '88건반 · 스튜디오 데스크', studio: '방음문 출입 · 흡음 마감', entry: '3연동 중문 · 신발장 1200',
};
let curView = null;
function setRoom(v) {
  curView = v.id;
  const room = VIEW_ROOM[v.id];
  let area = 0;
  for (const z of ZONES) if (!room || zoneRoom(z, state.exp) === room) for (const q of z.rects) area += (q[2] - q[0]) * (q[3] - q[1]) / 1e6;
  $('#roomName').textContent = room ? v.name : '우리 집 전체';
  $('#roomSub').textContent = room ? `약 ${area.toFixed(1)}㎡ · ${ROOM_NOTE[room]}` : '예당마을 푸르지오 82㎡ 타워형 · 좌우반전';
  document.querySelectorAll('#rooms button').forEach((b) => { const on = b.dataset.v === v.id; b.classList.toggle('on', on); if (on) b.scrollIntoView({ block: 'nearest', inline: 'center' }); });
}
$('#rooms').innerHTML = VIEWS.map((v) => `<button data-v="${v.id}">${v.name}</button>`).join('');
document.querySelectorAll('#rooms button').forEach((b) => b.addEventListener('click', () => {
  if (planOpen) document.querySelector('.mode [data-mode="3d"]').click();
  select(null);
  viewTo(VIEWS.find((v) => v.id === b.dataset.v));
}));
function markTime() { document.querySelectorAll('#times button').forEach((b) => { b.classList.toggle('on', b.dataset.t === state.time); b.setAttribute('aria-pressed', b.dataset.t === state.time); }); }
document.querySelectorAll('#times button').forEach((b) => b.addEventListener('click', () => { state.time = b.dataset.t; save(); applyTime(); markTime(); }));
markTime();

// ── 선택·이동
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
let selected = null;
let selBox = null;
let dragging = null;

function pick(ev) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hits = ray.intersectObjects(furn.children, true).filter((h) => h.object.visible && isVisibleChain(h.object) && !h.object.isPointLight);
  return hits[0];
}
function isVisibleChain(o) { while (o) { if (!o.visible) return false; o = o.parent; } return true; }

function select(id) {
  selected = id;
  if (selBox) { scene.remove(selBox); selBox = null; }
  if (id) {
    selBox = new THREE.BoxHelper(itemObjs.get(id), 0x3f7d5c);
    scene.add(selBox);
  }
  renderItemPanel();
  if (planOpen) renderPlan();
}

let downAt = null;
canvas.addEventListener('pointerdown', (ev) => {
  if (ptActive) return;
  downAt = { x: ev.clientX, y: ev.clientY, t: performance.now() };
  if (selected) {
    const h = pick(ev);
    if (h && h.object.userData.itemId === selected) {
      const g = itemObjs.get(selected);
      const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -g.position.y);
      const pt0 = new THREE.Vector3(); ray.ray.intersectPlane(plane, pt0);
      dragging = { plane, off: g.position.clone().sub(pt0), moved: false };
      controls.enabled = false;
      canvas.setPointerCapture(ev.pointerId);
    }
  }
});
canvas.addEventListener('pointermove', (ev) => {
  if (!dragging) return;
  const r = canvas.getBoundingClientRect();
  ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const p = new THREE.Vector3();
  if (ray.ray.intersectPlane(dragging.plane, p)) {
    p.add(dragging.off);
    const g = itemObjs.get(selected);
    g.position.x = p.x; g.position.z = p.z;
    dragging.moved = true;
    selBox?.update();
  }
});
canvas.addEventListener('pointerup', (ev) => {
  if (dragging) {
    if (dragging.moved) {
      const g = itemObjs.get(selected);
      const [x, y] = toPlan(g.position.x, g.position.z);
      setItem(selected, { x: Math.round(x), y: Math.round(y) });
    }
    dragging = null; controls.enabled = true;
    return;
  }
  if (!downAt) return;
  const moved = Math.hypot(ev.clientX - downAt.x, ev.clientY - downAt.y);
  if (moved < 6 && performance.now() - downAt.t < 500) {
    const h = pick(ev);
    select(h ? h.object.userData.itemId : null);
    if (h) openPanel('furn');
  }
  downAt = null;
});

function setItem(id, patch) {
  state.items[id] = { ...(state.items[id] || {}), ...patch };
  for (const x of ITEMS) if (x.stackOn === id) {
    const pp = {}; for (const k of ['x', 'y', 'rot']) if (k in patch) pp[k] = patch[k];
    if (Object.keys(pp).length) { state.items[x.id] = { ...(state.items[x.id] || {}), ...pp }; placeItem(x); }
  }
  save();
  const it = ITEMS.find((i) => i.id === id);
  placeItem(it);
  selBox?.update();
  ptDirty = true;
  if (planOpen) renderPlan();
}

// ── UI
const panel = $('#panel');
let openTab = null;
function openPanel(tab) {
  openTab = tab;
  document.querySelectorAll('.tabbar button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
  panel.classList.toggle('open', !!tab);
  if (!tab) return;
  ({ view: renderViewPanel, exp: renderExpPanel, mat: renderMatPanel, furn: renderItemPanel, appl: renderApplPanel, render: renderRenderPanel })[tab]();
}
document.querySelectorAll('.tabbar button').forEach((b) => b.addEventListener('click', () => openPanel(openTab === b.dataset.tab ? null : b.dataset.tab)));
$('#panelClose').addEventListener('click', () => openPanel(null));

const body = $('#panelBody');
const h = (html) => { body.innerHTML = html; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function renderViewPanel() {
  h(`<h3>보기 옵션</h3>
  <label class="row"><input type="checkbox" id="optCut" ${state.cutaway ? 'checked' : ''}> 벽 낮추기 (컷어웨이)</label>
  <label class="row"><input type="checkbox" id="optAC" ${showAC ? 'checked' : ''}> 전체 보기에서도 천장 에어컨 표시</label>
  <label class="row"><input type="checkbox" id="optDecor" ${state.decor ? 'checked' : ''}> 러그·화분·액자 등 장식품 보이기</label>
  <label class="row"><input type="checkbox" id="optQ" ${state.quality ? 'checked' : ''}> 고품질(앰비언트 오클루전)</label>
  <p class="hint" id="credits">가구 모델 © Amazon.com, Amazon Berkeley Objects (CC BY 4.0) · 텍스처·하늘 Poly Haven (CC0)</p>
  <p class="hint">한 손가락 회전 · 두 손가락 확대/이동. 가구를 탭하면 선택되고, 선택한 가구를 끌면 옮겨집니다.</p>`);
  $('#optCut').onchange = (e) => { state.cutaway = e.target.checked; save(); rebuildArch(); };
  $('#optAC').onchange = (e) => { showAC = e.target.checked; for (const it of ITEMS) placeItem(it); ptDirty = true; };
  $('#optQ').onchange = (e) => { state.quality = e.target.checked; save(); };
  $('#optDecor').onchange = (e) => { state.decor = e.target.checked; save(); for (const it of ITEMS) placeItem(it); ptDirty = true; if (planOpen) renderPlan(); };
}

function renderExpPanel() {
  const isAfter = Object.keys(EXP_AFTER).every((k) => state.exp[k] === EXP_AFTER[k]);
  const isBefore = Object.keys(EXP_BEFORE).every((k) => state.exp[k] === EXP_BEFORE[k]);
  h(`<h3>발코니 확장 전·후</h3>
  <div class="seg"><button data-p="before" class="${isBefore ? 'on' : ''}">확장 전</button><button data-p="after" class="${isAfter ? 'on' : ''}">확장 후 (우리 집)</button></div>
  <div class="list">${Object.entries(EXP_KEYS).map(([k, n]) => `<label class="row"><input type="checkbox" data-k="${k}" ${state.exp[k] ? 'checked' : ''}> ${n}${EXP_AFTER[k] ? '' : ' <span class="tag">계획: 비확장</span>'}</label>`).join('')}</div>
  <div class="legend"><span><i style="background:#1d1d1d"></i>구조벽(철거 불가)</span><span><i style="background:#d64034"></i>확장 후 신설 벽</span><span><i class="dash"></i>철거되는 벽</span></div>
  <p class="hint">확장하면 기존 창·날개벽이 모두 철거되고 바닥이 마루로 이어집니다. 다용도실은 구조벽 때문에 옆 방과 연결하지 않고, 주방 확장부에서 유리문으로 드나듭니다. 음악작업방은 측면 발코니까지 모두 확장하고, 녹음실(현관 옆 발코니)은 음악작업방 측면 끝의 방음문으로만 들어갑니다. 현관 맞은편 발코니 창은 가벽으로 메웁니다. 냉장고는 주방과 구조체(검은 사각형) 사이 확장부에 둡니다.</p>`);
  body.querySelectorAll('[data-p]').forEach((b) => b.onclick = () => { state.exp = { ...(b.dataset.p === 'after' ? EXP_AFTER : EXP_BEFORE) }; save(); rebuildArch(); renderExpPanel(); });
  body.querySelectorAll('[data-k]').forEach((c) => c.onchange = () => { state.exp[c.dataset.k] = c.checked; save(); rebuildArch(); renderExpPanel(); });
}

let matTab = 'floor';
function renderMatPanel() {
  const tabs = { floor: '바닥', wall: '벽지', door: '문·걸레받이', cabinet: '주방가구' };
  const sw = (cat, it, on, extra = '') => `<button class="sw ${on ? 'on' : ''}" data-cat="${cat}" data-id="${it.id}" ${extra}><span class="chip" style="${swatchStyle(cat, it)}"></span><b>${esc(it.name)}</b><small>${esc(it.cat || '')}</small></button>`;
  let inner = '';
  if (matTab === 'floor') {
    inner = groupBy(FLOORS).map(([c, list]) => `<h4>${c}</h4><div class="swatches">${list.map((f) => sw('floor', f, state.mats.floor === f.id)).join('')}</div>`).join('');
  } else if (matTab === 'wall') {
    const rooms = { living: '거실·복도', kitchen: '주방', master: '안방', masterAccent: '안방 침대벽', music: '음악작업방', studio: '녹음실', closet: '옷방', entry: '현관' };
    inner = `<div class="seg small">${Object.entries(rooms).map(([k, n]) => `<button data-room="${k}" class="${wallRoom === k ? 'on' : ''}">${n}</button>`).join('')}</div>` +
      groupBy(WALL_MATS).map(([c, list]) => `<h4>${c}</h4><div class="swatches">${list.map((f) => sw('wall', f, state.mats.wall[wallRoom] === f.id)).join('')}</div>`).join('') +
      `<button class="ghost" id="wallAll">이 벽지를 모든 방에 적용</button>`;
  } else if (matTab === 'door') {
    inner = `<h4>문·신발장 필름</h4><div class="swatches">${FILMS.map((f) => sw('door', f, state.mats.door === f.id)).join('')}</div>
      <h4>걸레받이</h4><div class="swatches">${FILMS.map((f) => sw('base', f, state.mats.base === f.id)).join('')}</div>`;
  } else {
    inner = `<h4>하부장·홈카페장</h4><div class="swatches">${CABINETS.map((f) => sw('cabinet', f, state.mats.cabinet === f.id)).join('')}</div>
      <h4>상부장·키큰장·냉장고장</h4><div class="swatches">${CABINETS.map((f) => sw('cabinetUp', f, state.mats.cabinetUp === f.id)).join('')}</div>`;
  }
  h(`<h3>소재 바꾸기</h3><div class="seg">${Object.entries(tabs).map(([k, n]) => `<button data-mt="${k}" class="${matTab === k ? 'on' : ''}">${n}</button>`).join('')}</div>${inner}
  <button class="ghost" id="matReset">기본 소재로</button>
  <p class="hint">바닥·벽지 질감·무늬목·패브릭은 Poly Haven의 실사 PBR 스캔 텍스처(CC0)를 실측 크기로 입혔습니다. 색은 근사치이니 시공 전 실물 샘플로 확인하세요.</p>`);
  body.querySelectorAll('[data-mt]').forEach((b) => b.onclick = () => { matTab = b.dataset.mt; renderMatPanel(); });
  body.querySelectorAll('[data-room]').forEach((b) => b.onclick = () => { wallRoom = b.dataset.room; renderMatPanel(); });
  body.querySelectorAll('.sw').forEach((b) => b.onclick = () => {
    const { cat, id } = b.dataset;
    if (cat === 'wall') state.mats.wall[wallRoom] = id; else state.mats[cat] = id;
    save(); applyMats(); ptDirty = true; renderMatPanel();
  });
  const wa = $('#wallAll'); if (wa) wa.onclick = () => { for (const r of Object.keys(state.mats.wall)) state.mats.wall[r] = state.mats.wall[wallRoom]; save(); applyMats(); ptDirty = true; };
  $('#matReset').onclick = () => { state.mats = structuredClone(DEFAULT_MATS); save(); applyMats(); ptDirty = true; renderMatPanel(); };
}
let wallRoom = 'living';
function groupBy(list) { const m = new Map(); for (const it of list) { if (!m.has(it.cat)) m.set(it.cat, []); m.get(it.cat).push(it); } return [...m.entries()]; }
function swatchStyle(cat, it) {
  if (cat === 'floor') return `background:repeating-linear-gradient(90deg, ${it.sw} 0 9px, rgba(0,0,0,.18) 9px 10px)`;
  if (cat === 'wall') {
    const c = it.color;
    if (it.id === 'floral') return `background:radial-gradient(circle at 30% 30%, #c07a62 0 3px, transparent 4px), radial-gradient(circle at 70% 70%, #7c8a5a 0 2px, transparent 3px), ${c}`;
    if (it.id === 'stripe') return `background:repeating-linear-gradient(90deg, #b9a77f 0 4px, ${c} 4px 12px)`;
    return `background:${c}`;
  }
  if (it.ph) { const c = { walnut_veneer_02: '#6f5640', smoked_walnut_veneer: '#4f3a2b', oak_veneer_01: '#b48c5c', white_oak_veneer: '#cdb38c', teak_veneer: '#9c6b3c' }[it.ph]; return `background:repeating-linear-gradient(90deg, ${c} 0 3px, rgba(0,0,0,.12) 3px 5px)`; }
  return `background:${it.color}`;
}

function renderItemPanel() {
  if (openTab !== 'furn') return;
  if (!selected) {
    const byRoom = {};
    for (const it of ITEMS) { if (it.ceiling) continue; (byRoom[it.room] ||= []).push(it); }
    const names = { living: '거실', kitchen: '주방', utility: '다용도실', music: '음악작업방', studio: '녹음실', closet: '옷방', master: '안방', balcony: '발코니', entry: '현관', bath: '욕실' };
    h(`<h3>가구</h3><p class="hint">3D 화면에서 가구를 탭해 선택하세요. 선택한 가구를 끌면 옮겨지고, 아래에서 회전·색상·숨기기를 할 수 있습니다.</p>
    ${Object.entries(byRoom).map(([r, list]) => `<h4>${names[r] || r}</h4><div class="chips">${list.map((it) => `<button data-sel="${it.id}" class="${itemState(it).hidden ? 'off' : ''}">${esc(it.name)}</button>`).join('')}</div>`).join('')}
    <button class="ghost" id="furnReset">가구 배치 초기화</button>`);
    body.querySelectorAll('[data-sel]').forEach((b) => b.onclick = () => { select(b.dataset.sel); focusItem(b.dataset.sel); });
    $('#furnReset').onclick = (e) => {
      if (e.target.dataset.armed !== '1') { e.target.dataset.armed = '1'; e.target.textContent = '한 번 더 누르면 기본 배치로 되돌립니다'; return; }
      state.items = {}; save(); buildAllFurniture(); applyTime(); select(null);
    };
    return;
  }
  const it = ITEMS.find((i) => i.id === selected);
  const s = itemState(it);
  const fabricBtns = it.fabric ? `<h4>패브릭·가죽</h4><div class="swatches">${Object.entries(FABRICS).map(([k, f]) => `<button class="sw ${((s.fabric && typeof s.fabric === 'string') ? s.fabric : it.args?.fabric) === k ? 'on' : ''}" data-fab="${k}"><span class="chip" style="background:${f.color}"></span><b>${f.name}</b></button>`).join('')}</div>` : '';
  const fp = it.fp ? `${Math.round(it.fp[0] * 1000)} × ${Math.round(it.fp[1] * 1000)}mm` : '';
  const modelBtns = it.abo && !window.__NO_ABO ? `<h4>모델</h4><div class="seg"><button data-model="abo" class="${s.proc ? '' : 'on'}">실사 제품 모델 (ABO)</button><button data-model="proc" class="${s.proc ? 'on' : ''}">단순 모델 (색 변경 가능)</button></div>` : '';
  h(`<h3>${esc(it.name)}</h3><p class="hint">${fp}${it.exp && !state.exp[it.exp] ? ' · 현재 확장 상태에선 숨김' : ''}</p>
  <div class="seg"><button data-r="-90">⟲ 90°</button><button data-r="-15">⟲ 15°</button><button data-r="15">15° ⟳</button><button data-r="90">90° ⟳</button></div>
  <div class="seg"><button data-n="0,-100">↑</button><button data-n="0,100">↓</button><button data-n="100,0">←</button><button data-n="-100,0">→</button></div>
  ${modelBtns}
  ${fabricBtns}
  <div class="seg"><button id="itHide">${(s.hidden || (it.decor && !state.decor && !s.shown)) ? '보이기' : '숨기기'}</button><button id="itReset">이 가구 원위치</button><button id="itDone">선택 해제</button></div>`);
  body.querySelectorAll('[data-r]').forEach((b) => b.onclick = () => setItem(it.id, { rot: (itemState(it).rot) + (+b.dataset.r) * Math.PI / 180 * -1 }));
  body.querySelectorAll('[data-n]').forEach((b) => b.onclick = () => { const [dx, dy] = b.dataset.n.split(',').map(Number); const c = itemState(it); setItem(it.id, { x: c.x + dx, y: c.y + dy }); });
  body.querySelectorAll('[data-fab]').forEach((b) => b.onclick = () => {
    state.items[it.id] = { ...(state.items[it.id] || {}), fabric: b.dataset.fab, proc: true }; save();
    const old = itemObjs.get(it.id); furn.remove(old);
    const g = buildItem(it); itemObjs.set(it.id, g); furn.add(g); placeItem(it); applyTime(); select(it.id);
  });
  body.querySelectorAll('[data-model]').forEach((b) => b.onclick = () => {
    state.items[it.id] = { ...(state.items[it.id] || {}), proc: b.dataset.model === 'proc' }; save();
    const old = itemObjs.get(it.id); furn.remove(old);
    const g = buildItem(it); itemObjs.set(it.id, g); furn.add(g); placeItem(it); applyTime(); select(it.id);
  });
  $('#itHide').onclick = () => {
    if (it.decor && !state.decor) setItem(it.id, { shown: !s.shown, hidden: false });
    else setItem(it.id, { hidden: !s.hidden });
    renderItemPanel();
  };
  $('#itReset').onclick = () => { delete state.items[it.id]; save(); const old = itemObjs.get(it.id); furn.remove(old); const g = buildItem(it); itemObjs.set(it.id, g); furn.add(g); placeItem(it); applyTime(); select(it.id); };
  $('#itDone').onclick = () => select(null);
}

function focusItem(id) {
  const it = ITEMS.find((i) => i.id === id);
  const s = itemState(it);
  const g = itemObjs.get(id);
  if (!g.visible) return;
  const p = toW(s.x, s.y);
  const target = new THREE.Vector3(p.x, it.ceiling ? 1.6 : 0.6, p.y);
  const dir = camera.position.clone().sub(controls.target).setY(0).normalize();
  if (!isFinite(dir.x)) dir.set(0, 0, 1);
  const pos = target.clone().addScaledVector(dir, 3.2).setY(it.ceiling ? 0.9 : 2.6);
  const fromPos = camera.position.clone(), fromTgt = controls.target.clone();
  controls.minDistance = 0.1; controls.maxDistance = 12;
  const t0 = performance.now();
  anim = (now) => {
    const k = Math.min(1, (now - t0) / 800), e = 1 - Math.pow(1 - k, 3);
    camera.position.lerpVectors(fromPos, pos, e); controls.target.lerpVectors(fromTgt, target, e);
    if (k >= 1) anim = null;
  };
}

function renderApplPanel() {
  const won = (n) => n == null ? '추후 결정' : n.toLocaleString('ko-KR') + '원';
  const total = APPLIANCES.reduce((a, b) => a + (b.price || 0), 0);
  h(`<h3>예정 가전</h3>
  <div class="appl">${APPLIANCES.map((a) => `<div class="card"><div><b>${a.name}</b><small>${esc(a.model)}</small><p>${esc(a.spec)}</p></div><div class="right"><span>${won(a.price)}</span><button data-a="${a.key}">위치 보기</button></div></div>`).join('')}</div>
  <div class="total">확정가 합계 <b>${won(total)}</b><small>시스템에어컨 + 세탁건조기 + 냉장고 · 식세기·로봇청소기 별도</small></div>
  <h4>업체 전달 체크</h4>
  <ul class="checks">
    <li>세탁실: 제품 폭 686mm · 완성 후 깊이 925mm 확보 · 납작수전 또는 수전 이동 · 상부 수납장 가능</li>
    <li>냉장고장: 장 내부 W925~930 × H1,880~1,900 × D720 · 콘센트는 상부/측면 점검 가능한 위치</li>
    <li>식세기: 싱크볼 옆 600mm 칸 · 급수·배수·전원 선시공</li>
    <li>로봇청소기장: 내부 W500 × H400 × D600 · 220V + 냉수 급수 + 오수 배수 + 바닥 문턱 없음</li>
  </ul>
  <p class="warn">이 모델 기준 세탁건조기(외벽 쪽 배치, 전면 안쪽) 앞 여유는 약 <b id="washGap">-</b>입니다. 도어(지름 약 50cm) 열림과 정비 공간이 빠듯하니 실측 확인이 필요합니다.</p>`);
  body.querySelectorAll('[data-a]').forEach((b) => b.onclick = () => {
    const a = APPLIANCES.find((x) => x.key === b.dataset.a);
    const id = a.items[0];
    const it = ITEMS.find((i) => i.id === id);
    if (it.exp && !state.exp[it.exp]) { state.exp[it.exp] = true; save(); rebuildArch(); }
    if (it.ceiling && !showAC) { showAC = true; for (const x of ITEMS) placeItem(x); }
    select(id); focusItem(id);
  });
  // 세탁기 앞 여유: 다용도실 문벽(x=10200, 두께120) 내측면 ~ 세탁기 전면
  const w = itemState(ITEMS.find((i) => i.id === 'washer'));
  const front = w.x - 875 / 2;
  $('#washGap').textContent = `${Math.round((front - (10200 + 60)) / 10)}cm`;
}

// ── 실사 렌더(경로 추적)
let pt = null, ptActive = false, ptDirty = true, ptTarget = 400;
async function startPT() {
  const statusEl = $('#ptStatus');
  statusEl.textContent = '경로 추적 준비 중… (장면 BVH 생성)';
  $('#ptOverlay').classList.add('show');
  await new Promise((r) => setTimeout(r, 50));
  try {
    if (!pt) {
      pt = new WebGLPathTracer(renderer);
      pt.textureSize.set(512, 512);
      pt.tiles.set(isMobile ? 3 : 2, isMobile ? 3 : 2);
      pt.bounces = isMobile ? 4 : 6;
      pt.filterGlossyFactor = 0.5;
      pt.minSamples = 1;
      pt.renderDelay = 0;
      pt.fadeDuration = 300;
      pt.renderScale = isMobile ? 0.6 : 1;
      const sky = new GradientEquirectTexture();
      sky.topColor.set(state.time === 'night' ? '#0d1424' : '#bcd3ea');
      sky.bottomColor.set(state.time === 'night' ? '#0a0a0c' : '#efe2cf');
      sky.update();
      pt._sky = sky;
    }
    await loadHDR(state.time);
    pt._sky.topColor.set(state.time === 'night' ? '#0d1424' : state.time === 'golden' ? '#f2c7a0' : '#bcd3ea');
    pt._sky.bottomColor.set(state.time === 'night' ? '#0a0a0c' : '#efe2cf');
    pt._sky.update();
    ptActive = true;
    for (const g of arch.glass) g.visible = false;
    for (const it of ITEMS) { const g = itemObjs.get(it.id); g.traverse((o) => { if (o.userData.glass) o.visible = false; }); }
    if (selBox) selBox.visible = false;
    arch.root.traverse((o) => { if (o.userData.ground) o.visible = false; });
    M.ceiling.side = interior ? THREE.DoubleSide : THREE.FrontSide;
    scene.environment = hdr[state.time] || pt._sky;
    scene.environmentIntensity = state.time === 'night' ? 0.15 : hdr[state.time] ? 0.8 : 0.9;
    pt.setScene(scene, camera);
    ptDirty = false;
    statusEl.textContent = '렌더링 중…';
    $('#ptBar').classList.add('show');
  } catch (e) {
    console.error(e);
    statusEl.textContent = '이 기기에서는 실사 렌더를 시작하지 못했습니다: ' + (e.message || e);
    ptActive = false;
    restoreRaster();
    $('#ptOverlay').onclick = () => { $('#ptOverlay').classList.remove('show'); $('#ptOverlay').onclick = null; };
    return;
  }
  $('#ptOverlay').classList.remove('show');
}
function restoreRaster() {
  M.ceiling.side = THREE.FrontSide;
  arch.root.traverse((o) => { if (o.userData.ground) o.visible = true; });
  for (const g of arch.glass) g.visible = true;
  furn.traverse((o) => { if (o.userData.glass) o.visible = true; });
  if (selBox) selBox.visible = true;
  scene.environment = envTex;
  applyTime();
}
function stopPT() {
  ptActive = false;
  $('#ptBar').classList.remove('show');
  restoreRaster();
}
controls.addEventListener('change', () => { if (ptActive && pt) pt.updateCamera(); });

function renderRenderPanel() {
  h(`<h3>실사 렌더 (경로 추적)</h3>
  <p class="hint">Blender Cycles와 같은 방식(GPU 경로 추적)으로 빛의 반사·간접광·부드러운 그림자를 브라우저에서 직접 계산합니다. 원하는 시점을 잡은 뒤 시작하면 몇 초~몇 분에 걸쳐 노이즈가 걷히며 선명해집니다. 휴대폰에서는 더 오래 걸립니다.</p>
  <div class="seg"><button data-s="200">빠르게 (200)</button><button data-s="600" class="on">보통 (600)</button><button data-s="1500">고품질 (1500)</button></div>
  <button class="primary" id="ptGo">현재 시점으로 실사 렌더 시작</button>
  <h3>내보내기</h3>
  <div class="seg"><button id="pngBtn">PNG 저장</button><button id="glbBtn">GLB 저장 (Blender·Unity·Unreal)</button></div>
  <p class="hint">가구 3D 모델 일부는 Amazon Berkeley Objects 데이터셋(© Amazon.com, CC BY 4.0)의 실제 제품 모델을 텍스처 축소·압축해 사용했습니다.</p>
  <p class="hint">GLB 파일은 Blender(File → Import → glTF)·Unity·Unreal에서 바로 열립니다. 재질·텍스처가 포함되어, 거기서 조명만 다시 잡고 고해상도 렌더를 걸 수 있습니다. 앱 안 미리보기에서 저장이 안 되면 GitHub의 yedang82.html 파일을 브라우저로 직접 열어 주세요.</p>`);
  body.querySelectorAll('[data-s]').forEach((b) => b.onclick = () => { ptTarget = +b.dataset.s; body.querySelectorAll('[data-s]').forEach((x) => x.classList.toggle('on', x === b)); });
  ptTarget = 600;
  $('#ptGo').onclick = () => { openPanel(null); startPT(); };
  $('#pngBtn').onclick = savePNG;
  $('#glbBtn').onclick = saveGLB;
}

function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
function savePNG() {
  if (!ptActive) renderFrame();
  const url = canvas.toDataURL('image/png');
  canvas.toBlob((b) => download(b, `yedang82-${Date.now()}.png`), 'image/png');
  // 앱 안 뷰어에선 다운로드가 막힐 수 있어 이미지를 띄워 길게 눌러 저장하게 한다
  $('#shotImg').src = url; $('#shotView').hidden = false;
}
function saveGLB() {
  const ex = new GLTFExporter();
  const root = new THREE.Group();
  root.add(arch.root.clone(), furn.clone());
  root.traverse((o) => { if (o.isLight) o.visible = false; });
  ex.parse(root, (res) => download(new Blob([res], { type: 'model/gltf-binary' }), 'yedang82-interior.glb'), (e) => alert('GLB 내보내기 실패: ' + e), { binary: true, onlyVisible: true, maxTextureSize: 1024 });
}
$('#ptStop').addEventListener('click', stopPT);
$('#shotClose').addEventListener('click', () => { $('#shotView').hidden = true; });
$('#ptSave').addEventListener('click', savePNG);

// ── 2D 도면
let planOpen = false;
const planCv = $('#plan');
function renderPlan() {
  const items = ITEMS.map((it) => {
    const s = itemState(it);
    const g = itemObjs.get(it.id);
    return { ...s, fp: it.fp, flat: it.flat, ceiling: it.ceiling, visible: !!g && !(s.hidden || (it.exp && !state.exp[it.exp]) || (it.decor && !state.decor && !s.shown)), sel: it.id === selected };
  });
  drawPlan(planCv, state.exp, items, { bottomPad: 0 });
}
document.querySelectorAll('.mode button').forEach((b) => b.addEventListener('click', () => {
  planOpen = b.dataset.mode === 'plan';
  document.querySelectorAll('.mode button').forEach((x) => x.classList.toggle('on', x === b));
  document.body.classList.toggle('plan-open', planOpen);
  if (planOpen) requestAnimationFrame(renderPlan);
}));

// ── 루프
function renderFrame() {
  if (state.quality) composer.render(); else renderer.render(scene, camera);
}
let lastSampleUI = 0;
function loop(now) {
  requestAnimationFrame(loop);
  if (anim) anim(now);
  controls.update();
  updateCeilings();
  if (ptActive && pt) {
    if (ptDirty) { ptDirty = false; pt.setScene(scene, camera); }
    if (pt.samples < ptTarget) pt.renderSample();
    if (now - lastSampleUI > 250) {
      lastSampleUI = now;
      const smp = Math.floor(pt.samples);
      $('#ptCount').textContent = smp >= ptTarget ? `완료 · ${ptTarget} 샘플` : `${smp} / ${ptTarget} 샘플`;
      $('#ptProg').style.width = Math.min(100, smp / ptTarget * 100) + '%';
    }
    return;
  }
  if (planOpen) return;
  cullLamps();
  renderFrame();
}

// ── 시작
buildAllFurniture();
aboBadge();
rebuildArch();
applyTime();
resize();
viewTo(VIEWS.find((v) => v.id === location.hash.slice(1)) || VIEWS[1], true);
setTimeout(() => $('.badge').classList.add('gone'), 7000);
requestAnimationFrame(loop);
$('#loading').classList.add('done');
window.__app = { scene, camera, controls, renderer, state, viewTo, VIEWS, rebuildArch, select, openPanel, startPT, get pt() { return pt; } };
