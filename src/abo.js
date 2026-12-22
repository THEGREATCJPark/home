// Amazon Berkeley Objects(ABO, CC BY 4.0) 실제 제품 3D 모델 로더.
// 모델은 Y-up, 미터 단위, 정면 +Z. 바닥 중심 기준으로 정규화해서 절차적 가구 대신 끼워 넣는다.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);
const cache = new Map();

export const ABO_BASE = 'models/';

export function loadModel(name) {
  if (!cache.has(name)) {
    cache.set(name, loader.loadAsync(ABO_BASE + name + '.glb').then((g) => {
      g.scene.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = o.receiveShadow = true;
        const m = o.material;
        if (m && m.map) m.map.anisotropy = 8;
      });
      g.scene.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(g.scene);
      return { scene: g.scene, box };
    }));
  }
  return cache.get(name);
}

// spec: { m: 파일명, size: [w,h,d](선택, null 은 비례 유지), anchor: 'bottom'|'top'|'center' }
// 반환: { pivot, fp: [w,d], h }
export async function applyABO(group, spec) {
  const { scene, box } = await loadModel(spec.m);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  let sx = 1, sy = 1, sz = 1;
  if (spec.size) {
    const [w, h, d] = spec.size;
    const fx = w ? w / size.x : null, fy = h ? h / size.y : null, fz = d ? d / size.z : null;
    const known = [fx, fy, fz].filter((v) => v != null);
    const avg = known.reduce((a, b) => a + b, 0) / known.length;
    sx = fx ?? avg; sy = fy ?? avg; sz = fz ?? avg;
  }
  const inner = scene.clone(true);
  inner.traverse((o) => {
    if (!o.isMesh) return;
    o.material = o.material.clone();
    if (spec.tint) o.material.color.set(spec.tint);
    // 조명 모델: 밝은 갓 부분만 은은하게 빛나게(색 맵을 발광 맵으로)
    if (spec.glow && o.material.map) { o.material.emissive.set('#ffb765'); o.material.emissiveMap = o.material.map; o.material.userData.glow = spec.glow; }
  });
  inner.scale.set(sx, sy, sz);
  const anchorY = spec.anchor === 'top' ? box.max.y : spec.anchor === 'center' ? center.y : box.min.y;
  inner.position.set(-center.x * sx, -anchorY * sy, -center.z * sz);
  const pivot = new THREE.Group();
  pivot.name = 'abo:' + spec.m;
  pivot.add(inner);
  // 절차적 메시는 지우고 조명(PointLight)만 남긴다
  group.updateMatrixWorld(true);
  for (const c of [...group.children]) {
    let keep = c.isLight;
    if (!keep) c.traverse((o) => { if (o.isLight) keep = true; });
    if (c.isLight) continue;
    if (keep) { const lights = []; c.traverse((o) => { if (o.isLight) lights.push(o); }); for (const l of lights) { const wp = l.getWorldPosition(new THREE.Vector3()); group.worldToLocal(wp); l.position.copy(wp); group.add(l); } }
    group.remove(c);
  }
  group.add(pivot);
  group.userData.abo = spec.m;
  return { pivot, fp: [size.x * sx, size.z * sz], h: size.y * sy };
}
