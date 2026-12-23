// 2D 평면도(좌우반전 적용) — 확장 상태·철거벽·신설벽·가구 배치를 한눈에
import { W, H, ZONES, WALLS, PILLARS, zoneRoom } from './plan.js';

const ROOM_FILL = {
  living: '#e9d6b9', kitchen: '#efdcb8', master: '#e3cfae', closet: '#e6d3b0', music: '#e8d7bb', studio: '#cfc6b2',
  entry: '#d9d4cb', bath: '#cfdde0', balcony: '#ece9e2', utility: '#e3e6e1', none: '#555',
};
const ROOM_LABEL = { living: '거실', kitchen: '주방', master: '안방', music: '음악작업방', studio: '녹음실', closet: '옷방', entry: '현관', utility: '다용도실' };

export function drawPlan(cv, exp, items, opts = {}) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cw = cv.clientWidth, ch = cv.clientHeight;
  cv.width = cw * dpr; cv.height = ch * dpr;
  const ctx = cv.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = getComputedStyle(cv).getPropertyValue('--plan-bg') || '#f6f2ea';
  ctx.fillRect(0, 0, cw, ch);
  const pad = 36;
  const s = Math.min((cw - pad * 2) / W, (ch - pad * 2 - (opts.bottomPad || 0)) / H);
  const ox = (cw - W * s) / 2, oy = pad;
  const X = (x) => ox + (W - x) * s; // 좌우반전
  const Y = (y) => oy + y * s;

  for (const z of ZONES) {
    const room = zoneRoom(z, exp);
    ctx.fillStyle = ROOM_FILL[room] || '#eee';
    for (const r of z.rects) ctx.fillRect(X(r[2]), Y(r[1]), (r[2] - r[0]) * s, (r[3] - r[1]) * s);
    if (room === 'balcony' || room === 'utility') {
      ctx.save(); ctx.strokeStyle = 'rgba(0,0,0,0.06)'; ctx.lineWidth = 1;
      for (const r of z.rects) for (let gx = r[0]; gx < r[2]; gx += 300) { ctx.beginPath(); ctx.moveTo(X(gx), Y(r[1])); ctx.lineTo(X(gx), Y(r[3])); ctx.stroke(); }
      ctx.restore();
    }
  }
  for (const p of PILLARS) { ctx.fillStyle = '#222'; ctx.fillRect(X(p[2]), Y(p[1]), (p[2] - p[0]) * s, (p[3] - p[1]) * s); }

  // 가구 footprint
  for (const it of items) {
    if (!it.visible || !it.fp) continue;
    const [w, d] = it.fp;
    ctx.save();
    ctx.translate(X(it.x), Y(it.y));
    ctx.rotate(it.rot); // 도면 회전(반전 후 시계/반시계 고려)
    ctx.fillStyle = it.ceiling ? 'rgba(80,140,200,0.18)' : it.flat ? 'rgba(160,80,60,0.12)' : 'rgba(90,58,36,0.22)';
    ctx.strokeStyle = it.ceiling ? 'rgba(60,110,170,0.7)' : 'rgba(90,58,36,0.7)';
    ctx.setLineDash(it.ceiling ? [3, 3] : []);
    ctx.lineWidth = 1;
    ctx.fillRect(-w * 500 * s, -d * 500 * s, w * 1000 * s, d * 1000 * s);
    ctx.strokeRect(-w * 500 * s, -d * 500 * s, w * 1000 * s, d * 1000 * s);
    if (it.sel) { ctx.strokeStyle = '#e8892b'; ctx.lineWidth = 2.5; ctx.setLineDash([]); ctx.strokeRect(-w * 500 * s, -d * 500 * s, w * 1000 * s, d * 1000 * s); }
    ctx.restore();
  }

  // 벽
  for (const wd of WALLS) {
    const shown = !wd.show || wd.show(exp);
    if (!shown && wd.kind !== 'demo') continue;
    const horiz = wd.a[1] === wd.b[1];
    const t = Math.max(wd.t * s, 2);
    const segs = [];
    let u = horiz ? wd.a[0] : wd.a[1];
    const end = horiz ? wd.b[0] : wd.b[1];
    for (const o of [...(wd.ops || [])].sort((a, b) => a.s - b.s)) { segs.push([u, o.s, null]); segs.push([o.s, o.e, o]); u = o.e; }
    segs.push([u, end, null]);
    const doorArc = (a, b, o) => {
        // 문 스윙 호
        const len = (b - a) * s;
        const hx = o.hinge === 'e' ? b : a;
        const hpX = X(horiz ? hx : wd.a[0]), hpY = Y(horiz ? wd.a[1] : hx);
        const along = horiz ? (o.hinge === 'e' ? 1 : -1) : (o.hinge === 'e' ? -1 : 1); // 반전 고려 화면방향
        const nx = horiz ? 0 : -o.side, ny = horiz ? o.side : 0;
        ctx.save(); ctx.strokeStyle = '#8a6a4a'; ctx.lineWidth = 1;
        const dx = horiz ? along : 0, dy = horiz ? 0 : along;
        ctx.beginPath(); ctx.moveTo(hpX, hpY); ctx.lineTo(hpX + nx * len, hpY + ny * len); ctx.stroke();
        const a0 = Math.atan2(dy, dx), a1 = Math.atan2(ny, nx);
        let da = a1 - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
        ctx.setLineDash([2, 2]); ctx.beginPath(); ctx.arc(hpX, hpY, len, a0, a1, da < 0); ctx.stroke();
        ctx.restore();
      };
    for (const [a, b, o] of segs) {
      const x1 = horiz ? a : wd.a[0], x2 = horiz ? b : wd.a[0];
      const y1 = horiz ? wd.a[1] : a, y2 = horiz ? wd.a[1] : b;
      ctx.beginPath(); ctx.moveTo(X(x1), Y(y1)); ctx.lineTo(X(x2), Y(y2));
      ctx.setLineDash([]); ctx.lineCap = 'square';
      if (!shown) {
        ctx.strokeStyle = 'rgba(214,64,52,0.75)'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 3]);
      } else if (o) {
        if (o.type === 'door' || o.type === 'front') { doorArc(a, b, o); continue; }
        ctx.strokeStyle = o.type === 'glass' ? '#333' : '#7fb3c8'; ctx.lineWidth = Math.max(2, t * 0.4);
      } else {
        ctx.strokeStyle = wd.kind === 'new' ? '#d64034' : wd.kind === 'part' ? '#555' : '#1d1d1d';
        ctx.lineWidth = t;
      }
      ctx.stroke();
    }
  }

  // 라벨
  ctx.font = '600 12px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const labeled = new Set();
  for (const z of ZONES) {
    const room = zoneRoom(z, exp);
    const r = z.rects[0];
    let label = ROOM_LABEL[room];
    if (room === 'balcony') label = '발코니';
    if (z.room === 'bath') label = '욕실';
    if (!label || (labeled.has(room) && room !== 'balcony' && z.room !== 'bath')) continue;
    if (z.exp && exp[z.exp] && (labeled.has(room) || z.id === 'studioStrip')) continue;
    labeled.add(room);
    ctx.fillStyle = '#4a3b2c';
    const lx = X((r[0] + r[2]) / 2), ly = Y((r[1] + r[3]) / 2);
    ctx.fillText(label, lx, ly - (opts.areas ? 7 : 0));
    if (opts.areas) {
      // 골격 도면: 면적(벽 중심선 기준). 욕실·발코니는 구역별, 나머지는 방 전체
      const same = ZONES.filter((q) => (room === 'balcony' || z.room === 'bath' ? q.id === z.id : zoneRoom(q, exp) === room));
      const m2 = same.reduce((t, q) => t + q.rects.reduce((u, c) => u + (c[2] - c[0]) * (c[3] - c[1]) / 1e6, 0), 0);
      ctx.save(); ctx.font = '11px system-ui, sans-serif'; ctx.fillStyle = '#7a6a58'; ctx.fillText(`${m2.toFixed(1)}㎡`, lx, ly + 8); ctx.restore();
    }
  }
  // 치수
  ctx.font = '11px system-ui, sans-serif'; ctx.fillStyle = '#7a6a58';
  ctx.fillText('11,470', X(W / 2), Y(H) + 18);
  ctx.save(); ctx.translate(X(0) + 20, Y(H / 2)); ctx.rotate(Math.PI / 2); ctx.fillText('12,700', 0, 0); ctx.restore();
  ctx.textAlign = 'left'; ctx.fillText('← 현관문', X(2460) + 8, Y(3650));
  return { X, Y, s };
}
