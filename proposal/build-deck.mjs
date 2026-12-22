// 인테리어 업체 전달용 시안 PPT 생성: node proposal/build-deck.mjs
// 도면은 src/plan.js 데이터로 PPT 도형(편집 가능)으로 그린다.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ZONES, WALLS, PILLARS, EXP_AFTER, EXP_BEFORE, zoneRoom } from '../src/plan.js';
const require = createRequire(import.meta.url);
const G = process.env.PPTX_SKILL; // apply_theme.js 가 있는 폴더(없으면 테마 색 적용 생략)
const pptxgen = require(process.env.PPTXGEN || 'pptxgenjs');
const DIR = fileURLToPath(new URL('./img/', import.meta.url));
const OUT = fileURLToPath(new URL('./예당마을82_인테리어시안.pptx', import.meta.url));

const THEME = { name: 'Yedang', headFontFace: '맑은 고딕', bodyFontFace: '맑은 고딕', colors: { dk1: '1D2822', lt1: 'FFFFFF', dk2: '5F6B63', lt2: 'EEF1EA', accent1: '2C5341', accent2: 'C8432F', accent3: '9BA58A', accent4: 'B8862F', accent5: 'DDE3D6', accent6: '7FB3C8', hlink: '2C5341', folHlink: '5F6B63' } };
const pres = new pptxgen();
pres.layout = 'LAYOUT_WIDE'; pres.title = '예당마을 푸르지오 82㎡ 인테리어 시안';
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
const C = pres.SchemeColor;
const foot = { text: { text: '예당마을 푸르지오 82㎡ 타워형(좌우반전)  ·  인테리어 시안', options: { x: 0.5, y: 7.05, w: 8, h: 0.25, fontSize: 10, color: C.text2, margin: 0 } } };
pres.defineSlideMaster({ title: 'COVER', background: { color: C.accent1 }, objects: [
  { placeholder: { options: { name: 'title', type: 'title', x: 0.6, y: 2.0, w: 5.0, h: 1.9, fontSize: 38, bold: true, color: C.background1, align: 'left', valign: 'top', margin: 0 }, text: '' } },
  { placeholder: { options: { name: 'body', type: 'body', x: 0.6, y: 4.1, w: 4.8, h: 1.9, fontSize: 15, color: C.accent5, align: 'left', valign: 'top', margin: 0 }, text: '' } }] });
pres.defineSlideMaster({ title: 'TITLE_ONLY', background: { color: C.background1 }, slideNumber: { x: 12.33, y: 7.05, w: 0.5, h: 0.25, fontSize: 10, color: C.text2, align: 'right' }, objects: [foot,
  { placeholder: { options: { name: 'title', type: 'title', x: 0.5, y: 0.38, w: 9.6, h: 0.6, fontSize: 28, bold: true, color: C.text1, align: 'left', valign: 'middle', margin: 0 }, text: '' } }] });

const T = (s, t, x, y, w, h, o = {}) => s.addText(t, { x, y, w, h, margin: 0, fontSize: 14, color: C.text1, valign: 'top', isTextBox: true, ...o });
const TAG = { 확정: C.accent1, 시안: C.accent4, 협의: C.accent2 };

// ── 도면(PPT 도형)
const W = 11500, H = 12700;
const FILL = { living: 'EAD9BE', kitchen: 'EFDDB9', master: 'E5D2B2', music: 'D5DCC4', studio: 'C9CFBB', closet: 'E8D8B8', entry: 'DDD8CE', bath: 'CFDDE0', balcony: 'F0F0EC', utility: 'DFE5DE', none: '6A6A6A' };
function plan(s, ox, oy, k, exp, { walls = true, labels = true, hi = null, before = false } = {}) {
  const X = (x) => ox + (W - x) * k, Y = (y) => oy + y * k;
  for (const z of ZONES) {
    const room = zoneRoom(z, exp);
    for (const r of z.rects) s.addShape('rect', { x: X(r[2]), y: Y(r[1]), w: (r[2] - r[0]) * k, h: (r[3] - r[1]) * k, objectName: '도면 ' + z.name,
      fill: { color: hi ? (hi.includes(z.id) ? C.accent1 : C.accent5) : FILL[room] }, line: hi ? { color: C.background1, width: 0.5 } : { color: FILL[room], width: 0.25 } });
  }
  if (!walls) return { X, Y };
  for (const p of PILLARS) s.addShape('rect', { x: X(p[2]), y: Y(p[1]), w: (p[2] - p[0]) * k, h: (p[3] - p[1]) * k, fill: { color: C.text1 }, objectName: '철거 불가 구조체' });
  for (const wd of WALLS) {
    const on = !wd.show || wd.show(exp);
    if (!on && (wd.kind !== 'demo' || before)) continue;
    const hz = wd.a[1] === wd.b[1], a0 = hz ? wd.a[0] : wd.a[1], b0 = hz ? wd.b[0] : wd.b[1], c = hz ? wd.a[1] : wd.a[0];
    const seg = (a, b, t, fill) => { const e = t / 2; s.addShape('rect', hz ? { x: X(b), y: Y(c - e), w: (b - a) * k, h: t * k, fill: { color: fill } } : { x: X(c + e), y: Y(a), w: t * k, h: (b - a) * k, fill: { color: fill } }); };
    if (!on) { s.addShape('line', hz ? { x: X(b0), y: Y(c), w: (b0 - a0) * k, h: 0, line: { color: C.accent2, width: 1.5, dashType: 'dash' } } : { x: X(c), y: Y(a0), w: 0, h: (b0 - a0) * k, line: { color: C.accent2, width: 1.5, dashType: 'dash' } }); continue; }
    const col = wd.kind === 'new' ? C.accent2 : wd.kind === 'part' ? C.text2 : C.text1;
    let u = a0 - (wd.kind === 'new' ? 0 : wd.t / 2);
    for (const o of [...(wd.ops || [])].sort((p, q) => p.s - q.s)) { if (o.s > u) seg(u, o.s, wd.t, col); if (o.type !== 'door' && o.type !== 'front') seg(o.s, o.e, 90, o.type === 'glass' ? C.text2 : C.accent6); u = o.e; }
    seg(u, b0 + (wd.kind === 'new' ? 0 : wd.t / 2), wd.t, col);
  }
  if (labels) for (const [t, x, y] of labels) T(s, t, X(x) - 0.75, Y(y) - 0.2, 1.5, 0.4, { fontSize: 10.5, bold: true, align: 'center', valign: 'middle' });
  return { X, Y };
}
const area = (ids) => ZONES.filter((z) => ids.includes(z.id)).reduce((s, z) => s + z.rects.reduce((q, r) => q + (r[2] - r[0]) * (r[3] - r[1]) / 1e6, 0), 0).toFixed(1);

// ── 방 시안: 큰 렌더 + 번호 핀 + 시공 항목
function room(section, title, view, zones, items, { inset, note } = {}) {
  const s = pres.addSlide({ masterName: 'TITLE_ONLY', sectionTitle: section });
  s.addText(title, { placeholder: 'title' });
  T(s, `약 ${area(zones)}㎡ (벽 중심선 기준)`, 0.5, 0.98, 7, 0.28, { fontSize: 12, color: C.text2 });
  plan(s, 11.75, 0.32, 0.0000935, EXP_AFTER, { walls: false, hi: zones });
  const ix = 0.5, iy = 1.5, iw = 7.35, ih = 5.25;
  s.addImage({ path: DIR + view + '.jpg', x: ix, y: iy, w: iw, h: ih, altText: title + ' 3D 시안', objectName: title + ' 시안' });
  if (inset) s.addImage({ path: DIR + inset + '.jpg', x: 10.35, y: 5.02, w: 2.48, h: 1.77, altText: title + ' 다른 각도', objectName: title + ' 다른 각도' });
  const pins = JSON.parse(readFileSync(DIR + view + '.json'));
  const top = 1.62, room2 = (inset ? 4.95 : 6.8) - top, step = Math.min(0.92, room2 / items.length);
  items.forEach(([pin, tag, head, sub], i) => {
    const y = top + i * step, n = String(i + 1), dot = (x, yy, d, fs) => s.addText(n, { shape: 'ellipse', x, y: yy, w: d, h: d, fill: { color: TAG[tag] }, line: { color: C.background1, width: 1 }, color: C.background1, bold: true, fontSize: fs, align: 'center', valign: 'middle', margin: 0, objectName: `번호 ${n}` });
    if (pin) { const p = Array.isArray(pin) ? pin : pins[pin - 1]; const px = Math.min(0.97, Math.max(0.03, p[0])), py = Math.min(0.96, Math.max(0.04, p[1])); dot(ix + px * iw - 0.17, iy + py * ih - 0.17, 0.34, 12); }
    dot(8.15, y, 0.34, 12);
    T(s, [{ text: head, options: { bold: true, fontSize: 14, paraSpaceAfter: 3 } }, { text: `   ${tag}`, options: { bold: true, fontSize: 10.5, color: TAG[tag] } }, ...(sub ? [{ text: '', options: { breakLine: true } }, { text: sub, options: { fontSize: 11.5, color: C.text2 } }] : [])].map((r, j, a) => (j === 1 && sub ? { ...r, options: { ...r.options, breakLine: true } } : r)).filter((r) => r.text !== ''), 8.62, y + 0.02, 4.21, step - 0.06, { objectName: `항목 ${n}` });
  });
  if (note) T(s, note, 8.15, 6.42, inset ? 2.05 : 4.68, 0.4, { fontSize: 11, color: C.accent2, bold: true, valign: 'bottom' });
  return s;
}

// 1 표지
pres.addSection({ title: '개요' });
{
  const s = pres.addSlide({ masterName: 'COVER', sectionTitle: '개요' });
  s.addImage({ path: DIR + 'cover.jpg', x: 5.83, y: 0, w: 7.5, h: 7.5, altText: '확장 후 전체 3D 시안', objectName: '전체 시안' });
  s.addText('예당마을 푸르지오\n82㎡ 인테리어 시안', { placeholder: 'title' });
  s.addText([{ text: '타워형 · 좌우반전(현관 오른쪽)', options: { breakLine: true } }, { text: '빈티지 코지 · 주방·거실·옷방·음악작업방 확장', options: { breakLine: true } }, { text: '견적·시공 상담용', options: {} }], { placeholder: 'body' });
  T(s, '2026. 12.', 0.6, 6.6, 3, 0.3, { fontSize: 12, color: C.accent5 });
}
// 2 요약
{
  const s = pres.addSlide({ masterName: 'TITLE_ONLY', sectionTitle: '개요' });
  s.addText('한눈에 보는 공사 범위', { placeholder: 'title' });
  const hd = (t) => ({ text: t, options: { bold: true, color: C.background1, fill: { color: C.accent1 } } });
  const rows = [
    ['현관', '육각 타일', '실크 아이보리', '3연동 중문, 신발장 1200, 맞은편 발코니 창 가벽'],
    ['거실·복도', '헤링본 마루', '실크 아이보리', '발코니 확장, 템바보드 아트월, 벽걸이 TV 배선, 커튼 매립'],
    ['주방', '헤링본 마루', '실크 + 100각 타일', '발코니 일부 확장, ㄱ자 싱크대, 냉장고장, 식세기·로청장, 홈카페장'],
    ['다용도실', '타일', '도장', '신설 벽 + 유리 미닫이문, 세탁건조기 급배수'],
    ['안방', '헤링본 마루', '아이보리 + 잔꽃(침대벽)', '비확장, 발코니 창 유지'],
    ['옷방', '헤링본 마루', '합지 크림 리넨', '측면·전면 발코니 확장, 오픈 행거장 2면'],
    ['음악작업방', '헤링본 마루', '실크 세이지', '측면 발코니 확장, 녹음실로 가는 방음문'],
    ['녹음실', '헤링본 마루', '흡음 패브릭', '현관 옆 발코니를 방음 부스로'],
    ['욕실 2곳', '기존/협의', '기존/협의', '범위 미정, 업체 제안 요청'],
  ];
  s.addTable([['공간', '바닥', '벽', '주요 공사'].map(hd), ...rows.map((r, i) => r.map((t, j) => ({ text: t, options: { bold: j === 0, fill: { color: i % 2 ? C.background2 : C.background1 } } })))], { x: 0.5, y: 1.3, w: 12.33, colW: [1.75, 1.9, 2.75, 5.93], rowH: 0.45, fontSize: 14, color: C.text1, valign: 'middle', margin: [0.03, 0.12, 0.03, 0.12], border: { type: 'solid', pt: 0.5, color: C.accent5 }, objectName: '공사 범위 표' });
  T(s, '항목 구분', 0.5, 6.22, 1.2, 0.3, { bold: true });
  [['확정', '의뢰인이 정한 내용'], ['시안', '디자인 제안. 대체품·변경 가능'], ['협의', '실측이나 업체 의견이 필요']].forEach(([t, d], i) => {
    const x = 1.8 + i * 3.7;
    s.addText(t, { shape: 'roundRect', rectRadius: 0.05, x, y: 6.2, w: 0.62, h: 0.32, fill: { color: TAG[t] }, color: C.background1, bold: true, fontSize: 12, align: 'center', valign: 'middle', margin: 0 });
    T(s, d, x + 0.74, 6.2, 2.9, 0.32, { fontSize: 13, valign: 'middle' });
  });
}
// 3 철거·신설
{
  const s = pres.addSlide({ masterName: 'TITLE_ONLY', sectionTitle: '개요' });
  s.addText('확장·철거·신설 벽', { placeholder: 'title' });
  const k = 0.000415;
  T(s, '확장 전 (현재)', 0.5, 1.12, 4, 0.3, { bold: true, fontSize: 13 });
  T(s, '확장 후 (계획)', 5.75, 1.12, 4, 0.3, { bold: true, fontSize: 13 });
  const base = [['안방', 1920, 8500], ['거실', 5850, 8800], ['주방', 6650, 5900], ['욕실', 2970, 5800], ['현관', 3150, 3650]];
  plan(s, 0.55, 1.5, k, EXP_BEFORE, { before: true, labels: [...base, ['침실', 5460, 1400], ['침실', 9200, 8450], ['발코니', 6620, 3650], ['발코니', 9650, 6200], ['발코니', 5850, 11450], ['발코니', 2300, 11200], ['발코니', 9000, 10600]] });
  plan(s, 5.75, 1.5, k, EXP_AFTER, { labels: [...base, ['음악\n작업방', 5460, 1400], ['녹음실', 6620, 3650], ['옷방', 9350, 9000], ['다용\n도실', 10850, 6250], ['발코니', 2300, 11200]] });
  const L = [['1D', C.text1, '구조벽·구조체', '철거하지 않습니다. 주방·다용도실의 검은 기둥 2개 포함'], ['x', C.accent2, '철거 (점선)', '거실·주방·옷방·음악작업방의 발코니 창과 날개벽'], ['n', C.accent2, '신설 (실선)', '다용도실 2면, 현관 맞은편 가벽, 녹음실 방음벽']];
  L.forEach(([m, c, h, d], i) => {
    const y = 1.6 + i * 1.22;
    if (m === 'x') s.addShape('line', { x: 10.85, y: y + 0.13, w: 0.4, h: 0, line: { color: c, width: 2, dashType: 'dash' } }); else s.addShape('rect', { x: 10.85, y: y + 0.07, w: 0.4, h: 0.12, fill: { color: c } });
    T(s, h, 11.37, y, 1.6, 0.28, { bold: true, fontSize: 13 });
    T(s, d, 10.85, y + 0.33, 2.1, 0.8, { fontSize: 11.5, color: C.text2 });
  });
  T(s, '안방 발코니는 확장하지 않습니다', 10.85, 5.3, 2.05, 0.6, { bold: true, fontSize: 13, color: C.accent1 });
  T(s, '분양 도면을 읽어 그린 근사 도면입니다. 치수는 현장 실측이 우선입니다.', 10.85, 6.05, 2.05, 0.75, { fontSize: 11, color: C.text2 });
}
// 4 마감재
{
  const s = pres.addSlide({ masterName: 'TITLE_ONLY', sectionTitle: '개요' });
  s.addText('마감재: 바닥, 벽지, 필름, 타일', { placeholder: 'title' });
  T(s, '모두 색·질감 방향을 보여 주는 시안입니다. 제품과 등급은 견적에 맞춰 제안해 주세요.', 0.5, 0.98, 10, 0.28, { fontSize: 12, color: C.text2 });
  const m = [['sw_floor', '바닥', '오크 헤링본 마루', '다용도실·욕실·현관 제외 전체'], ['sw_ivory', '벽지', '실크 아이보리', '거실·복도·주방·안방·현관'], ['sw_floral', '벽지 포인트', '빈티지 잔꽃', '안방 침대 헤드 벽 1면'], ['sw_sage', '벽지', '실크 세이지 그린', '음악작업방'],
    ['sw_linen', '벽지', '합지 크림 리넨', '옷방'], ['#E9E0CC', '필름', '크림 무광', '문·문선·걸레받이·신발장'], ['#9BA58A', '주방 하부', '세이지 무광 셰이커', '싱크대 하부장·홈카페장'], ['#E6DCC5', '주방 상부', '크림 무광 셰이커', '상부장·냉장고장·키큰장'],
    ['sw_tile', '타일', '100각 유광 웜화이트', '주방 미드웨이·홈카페 벽'], ['#E9E3D7', '상판', '미색 엔지니어드 스톤', '싱크대 상판'], ['sw_hex', '타일', '육각 웜화이트', '현관 바닥'], ['sw_slat', '우드', '오크 템바보드', '거실 TV 아트월 폭 2,200']];
  m.forEach(([img, k, n, w], i) => {
    const x = 0.5 + (i % 4) * 3.12, y = 1.45 + Math.floor(i / 4) * 1.86, box = { x, y, w: 1.3, h: 1.56 };
    if (img[0] === '#') s.addShape('rect', { ...box, fill: { color: img.slice(1) }, objectName: n + ' 색' }); else s.addImage({ path: DIR + img + '.jpg', ...box, altText: n, objectName: n + ' 견본' });
    T(s, k, x + 1.42, y + 0.02, 1.58, 0.24, { fontSize: 11, color: C.accent4, bold: true });
    T(s, n, x + 1.42, y + 0.28, 1.58, 0.56, { fontSize: 14, bold: true });
    T(s, w, x + 1.42, y + 0.88, 1.58, 0.62, { fontSize: 11.5, color: C.text2 });
  });
}
// 방별
pres.addSection({ title: '공간별 시안' });
const R = '공간별 시안';
room(R, '현관', 'entry', ['entry'], [
  [1, '시안', '3연동 슬라이딩 중문', '슬림 프레임(브론즈), 모루유리, 폭 약 1,650'],
  [[0.62, 0.62], '확정', '신발장은 욕실 쪽 벽에 배치', '현관문 앞 통로를 막지 않게. 폭 1,200 × 깊이 380'],
  [null, '시안', '신발장 중간 오픈 니치 + 간접조명', '도어는 크림 무광, 문과 같은 필름'],
  [3, '시안', '현관문 안쪽 필름', '무광 블랙 계열'],
  [4, '시안', '바닥 타일 교체', '웜화이트 육각 타일'],
  [null, '확정', '맞은편 발코니 창은 가벽으로 막음', '벽 뒤가 녹음실이라 차음 벽체로 시공'],
]);
room(R, '거실', 'living', ['hall', 'living', 'livingBal'], [
  [[0.75, 0.62], '확정', '발코니 확장, 날개벽까지 철거', '바닥 높이와 난방을 거실과 이어지게'],
  [[0.24, 0.25], '시안', '오크 템바보드 아트월', '폭 2,200, 양옆 간접조명'],
  [2, '시안', '65인치 벽걸이 TV', '벽 보강, 전원·랜·HDMI 매립'],
  [4, '시안', '천장 매립 커튼레일', '쉬어 + 암막 이중'],
  [6, '시안', '3인치 매입 다운라이트', '전구색~주백색, 메인등 없이 구성'],
  [null, '확정', '시스템에어컨 1대', '58㎡급. 거실 중앙 천장'],
], { inset: 'living2' });
room(R, '주방 ① 싱크대', 'kitchen', ['kitchen', 'kitExt'], [
  [1, '시안', 'ㄱ자 싱크대 + 사각 싱크볼', '하부 세이지, 상부 크림 셰이커 도어'],
  [2, '확정', '싱크볼 옆 식기세척기 600 한 칸', '14인용 트루빌트인 대응. 급수·배수·전원 선시공'],
  [[0.77, 0.92], '확정', '식세기 옆 로봇청소기장', '내부 W500 × H400 × D600, 바닥 문턱 없음, 직배수'],
  [4, '시안', '3구 인덕션 + 매립형 후드', '후드는 상부장 라인에 맞춤'],
  [6, '시안', '미드웨이 100각 타일', '상부장 아래 LED 조명 포함'],
  [7, '확정', '냉장고장은 확장부에', '다음 장 참고'],
]);
room(R, '주방 ② 냉장고장·홈카페', 'cafe', ['kitExt'], [
  [null, '확정', '냉장고장: 주방과 구조체 사이', '내부 W925~930 × H1,880~1,900 × D720'],
  [null, '확정', '냉장고 콘센트는 상부 또는 측면', '점검 가능한 위치. 정후면은 피함'],
  [1, '시안', '홈카페장 1,900 × 450', '하부장 + 우드 상판, 콘센트 2구 이상'],
  [2, '시안', '우드 오픈 선반 2단', '뒷벽은 싱크대와 같은 타일'],
  [3, '시안', '다용도실 유리 미닫이문', '블랙 슬림 프레임, 폭 750'],
  [null, '시안', '냉장고 옆 키큰장 400', '남는 폭을 팬트리로 사용'],
]);
room(R, '다용도실', 'utility', ['utility'], [
  [null, '확정', '신설 벽 2면으로 독립', '주방 쪽 벽과 옷방 쪽 벽'],
  [1, '확정', '세탁건조기는 외벽에, 정면은 안쪽', '삼성 WD80H25BHS, W686 × H1,110 × D875'],
  [null, '확정', '납작수전 또는 수전 위치 변경', '완성 후 깊이 925 확보'],
  [null, '시안', '제품 위 상부장', '제품 높이 1,110 위 공간 활용'],
  [null, '협의', '제품 앞 여유 약 25cm', '도면상 실내 폭이 약 1.14m입니다. 문이 열리는지 실측 후 문 방향과 배치를 정해 주세요'],
]);
room(R, '안방', 'master', ['master'], [
  [null, '확정', '발코니 확장 안 함', '발코니 창과 벽 유지'],
  [1, '확정', '킹 침대 (1,800 × 2,000)', '좌우 협탁 폭 약 450'],
  [3, '시안', '침대 양옆 콘센트·스위치', '조명 스위치는 침대에서 닿게'],
  [2, '시안', '침대 벽 1면만 잔꽃 벽지', '나머지 벽은 실크 아이보리'],
  [4, '시안', '천장 매립 커튼레일', '쉬어 + 암막 이중'],
  [null, '확정', '시스템에어컨 1대', '18㎡급'],
]);
room(R, '옷방', 'closet', ['closet', 'closetStrip', 'closetBal'], [
  [null, '확정', '측면·전면 발코니 모두 확장', '날개벽까지 철거'],
  [1, '확정', '오픈 행거장 2,400 + 2,000', '문 없음. 상부 선반, 하부 서랍'],
  [3, '시안', '서랍 아일랜드 1,200 × 600', '가구로 구매해도 됨'],
  [null, '확정', '창가에 화장대', '콘센트 2구, 거울 조명용 전원'],
  [null, '확정', '남향 창 앞은 비움', '햇빛이 들게. UV 차단 필름 검토'],
], { inset: 'closet2' });
room(R, '음악작업방', 'music', ['music', 'musicStrip'], [
  [null, '확정', '측면 발코니까지 확장', '기존 창과 벽 철거'],
  [1, '시안', '책상 자리 콘센트 6구 이상 + 랜', '모니터, 스피커, 오디오 장비용'],
  [2, '확정', '피아노 자리 (88건반 기준)', '폭 약 1,420. 전원 1구'],
  [3, '시안', '흡음 패널', '책상 뒤와 피아노 위 벽'],
  [null, '확정', '녹음실은 이 방으로만 출입', '확장부 끝에 방음문 1개'],
  [null, '확정', '시스템에어컨 1대', '18㎡급. 저소음 운전 고려'],
]);
room(R, '녹음실', 'studio', ['alcove'], [
  [null, '확정', '현관 옆 발코니를 방음 부스로', '복도 쪽 창은 가벽으로 막음'],
  [null, '확정', '음악작업방 쪽 방음문 1개', '문 폭 약 840. 문틀 가스켓과 하부 밀폐'],
  [2, '확정', '벽 전체 흡음 마감', '흡음 패널 + 모서리 베이스트랩'],
  [null, '시안', '바깥 창 이중 방음창', '안쪽에 방음 커튼 추가'],
  [null, '시안', '마이크 배선 관통구', '음악작업방 책상까지 오디오 배관'],
  [null, '협의', '환기와 냉방 방법', '에어컨 4대에 녹음실은 없습니다. 소음이 적은 환기 방법을 제안해 주세요'],
]);
{
  const s = pres.addSlide({ masterName: 'TITLE_ONLY', sectionTitle: R });
  s.addText('욕실 2곳', { placeholder: 'title' });
  T(s, `공용욕실 약 ${area(['bath1'])}㎡, 안방욕실 약 ${area(['bath2'])}㎡ (벽 중심선 기준)`, 0.5, 0.98, 8, 0.28, { fontSize: 12, color: C.text2 });
  plan(s, 11.75, 0.32, 0.0000935, EXP_AFTER, { walls: false, hi: ['bath1', 'bath2'] });
  [['bath1', '공용욕실'], ['bath2', '안방욕실']].forEach(([v, t], i) => { const x = 0.5 + i * 3.95; s.addImage({ path: DIR + v + '.jpg', x, y: 1.5, w: 3.75, h: 2.68, altText: t + ' 참고 시안', objectName: t }); T(s, t + ' (분위기 참고)', x, 4.26, 3.75, 0.28, { fontSize: 12, bold: true }); });
  s.addShape('rect', { x: 0.5, y: 4.85, w: 7.7, h: 1.4, fill: { color: C.background2 } });
  T(s, [{ text: '아직 정하지 않았습니다', options: { bold: true, fontSize: 18, color: C.accent2, breakLine: true } }, { text: '전체 교체와 부분 교체(도기·수전·거울장) 두 가지로 견적을 나눠 주세요. 위 이미지는 색감만 맞춘 참고용입니다.', options: { fontSize: 14 } }], 0.75, 5.0, 7.2, 1.15);
  T(s, '견적에 함께 적어 주세요', 8.6, 1.5, 4.2, 0.35, { bold: true, fontSize: 16 });
  T(s, ['방수 공사 포함 여부와 보증 기간', '타일 덧방 또는 철거 후 시공', '욕조 유지 또는 샤워부스 전환 (공용욕실)', '샤워 파티션 방식 (안방욕실)', '환풍기 교체, 젠다이, 매입등', '배관 상태 점검 결과'].map((t, i, a) => ({ text: t, options: { bullet: true, breakLine: i < a.length - 1, paraSpaceAfter: 9 } })), 8.6, 2.0, 4.23, 3.4, { fontSize: 14 });
}
pres.addSection({ title: '설비·협의' });
const Q = '설비·협의';
{
  const s = pres.addSlide({ masterName: 'TITLE_ONLY', sectionTitle: Q });
  s.addText('가전 사양과 설치 치수', { placeholder: 'title' });
  const hd = (t) => ({ text: t, options: { bold: true, color: C.background1, fill: { color: C.accent1 } } });
  const rows = [
    ['시스템에어컨', '삼성 AJ30CSS4P36SSY\n4실 세트', '거실 58㎡급 1대, 방 18㎡급 3대', '안방·옷방·음악작업방. 배관 경로와 실외기 위치 협의', '확정'],
    ['세탁건조기', '삼성 WD80H25BHS', '686 × 1,110 × 875', 'W730+ × H1,120+ × D925+, 납작수전 권장', '확정'],
    ['냉장고', '삼성 비스포크 AI 키친핏 Max\nRM70F64Q1A (623L)', '912 × 1,853 × 697', '장 내부 W925~930 × H1,880~1,900 × D720', '확정'],
    ['식기세척기', '삼성 14인용 600\n트루빌트인 대응', 'W595 × D570~600 × H815~900', '600 한 칸, 급수·배수·전원', '모델 미정'],
    ['로봇청소기', '직배수·직급수\n올인원 스테이션', '장 내부 500 × 400 × 600', '220V, 냉수 급수, 오수 배수, 문턱 없음', '모델 미정'],
  ];
  s.addTable([['가전', '모델', '크기 (W×H×D, mm)', '설치 조건', '상태'].map(hd), ...rows.map((r, i) => r.map((t, j) => ({ text: t, options: { bold: j === 0 || j === 4, color: j === 4 ? (t === '확정' ? C.accent1 : C.accent2) : C.text1, fill: { color: i % 2 ? C.background2 : C.background1 } } })))], { x: 0.5, y: 1.35, w: 12.33, colW: [1.6, 3.15, 3.0, 3.48, 1.1], rowH: [0.45, 0.88, 0.88, 0.88, 0.88, 0.88], fontSize: 14, color: C.text1, valign: 'middle', margin: [0.04, 0.12, 0.04, 0.12], border: { type: 'solid', pt: 0.5, color: C.accent5 }, objectName: '가전 사양 표' });
  T(s, '제품은 의뢰인이 직접 구매할 예정입니다. 업체는 장 제작과 전기·급배수·타공을 견적에 넣어 주세요.', 0.5, 6.42, 12.3, 0.35, { fontSize: 14, bold: true, color: C.accent1 });
}
{
  const s = pres.addSlide({ masterName: 'TITLE_ONLY', sectionTitle: Q });
  s.addText('전기·급배수·조명 체크리스트', { placeholder: 'title' });
  const col = [['전기·통신', ['거실 TV벽: 전원, 랜, HDMI 매립', '냉장고: 상부 또는 측면 단독 콘센트', '식세기장·로청장: 장 안쪽 콘센트', '홈카페장: 상판 위 2구 이상', '음악작업방: 책상 6구 이상, 랜', '녹음실: 전원 2구, 오디오 배관', '안방 침대 양옆, 화장대: 각 2구']],
    ['급수·배수', ['식세기: 급수, 배수, 누수 센서 자리', '로봇청소기장: 냉수 급수, 오수 배수', '세탁건조기: 납작수전, 배수 위치 조정', '싱크볼 배수에서 식세기·로청장까지 연결', '에어컨 드레인 4대 경로', '확장부 난방 배관 연장']],
    ['조명·스위치', ['거실·복도·방: 3인치 매입등', '아트월 양옆, 신발장 니치: 간접등', '상부장 하부: LED 바', '식탁 위: 펜던트 1구', '거실 조명은 2회로 이상으로 분리', '안방은 침대에서 끌 수 있게']]];
  col.forEach(([h, l], i) => {
    const x = 0.5 + i * 4.18;
    s.addShape('rect', { x, y: 1.4, w: 3.97, h: 5.2, fill: { color: C.background2 }, objectName: h + ' 배경' });
    T(s, h, x + 0.25, 1.6, 3.4, 0.4, { bold: true, fontSize: 18, color: C.accent1 });
    T(s, l.map((t, j) => ({ text: t, options: { bullet: { characterCode: '25A1' }, breakLine: j < l.length - 1, paraSpaceAfter: 12 } })), x + 0.25, 2.2, 3.55, 4.3, { fontSize: 14.5 });
  });
}
{
  const s = pres.addSlide({ masterName: 'TITLE_ONLY', sectionTitle: Q });
  s.addText('견적 전에 확인하고 싶은 것', { placeholder: 'title' });
  const q = [['철거할 벽이 비내력벽이 맞나요?', '관리사무소 구조도면과 대조해 주세요.'], ['발코니 확장 신고와 대피공간 기준은?', '행위허가 필요 여부와 대행 가능 여부를 알려 주세요.'], ['확장부 단열·난방·창호 사양은?', '단열재 두께, 난방 연장, 이중창 등급을 견적에 적어 주세요.'],
    ['세탁건조기 문이 열리나요?', '앞 여유가 약 25cm입니다. 벽 위치를 옮기거나 방향을 바꾸는 안이 필요합니다.'], ['로봇청소기 직배수가 가능한가요?', '싱크대 배수에서 장까지의 경로와 구배를 확인해 주세요.'], ['녹음실 방음은 어느 수준까지?', '벽체 구성, 방음문·창 등급, 환기 방법을 제안해 주세요.'],
    ['에어컨 배관은 어디로 지나가나요?', '천장 단내림이 생기는 곳과 실외기 위치를 표시해 주세요.'], ['욕실은 어디까지 하는 게 좋을까요?', '전체·부분 두 가지 견적을 부탁드립니다.']];
  q.forEach(([h, d], i) => {
    const x = 0.5 + (i % 2) * 6.27, y = 1.35 + Math.floor(i / 2) * 1.36;
    s.addShape('rect', { x, y, w: 6.06, h: 1.18, fill: { color: C.background2 }, objectName: `질문 ${i + 1} 배경` });
    s.addText(String(i + 1), { shape: 'ellipse', x: x + 0.2, y: y + 0.38, w: 0.42, h: 0.42, fill: { color: C.accent2 }, color: C.background1, bold: true, fontSize: 14, align: 'center', valign: 'middle', margin: 0 });
    T(s, [{ text: h, options: { bold: true, fontSize: 16, breakLine: true } }, { text: d, options: { fontSize: 13, color: C.text2 } }], x + 0.8, y + 0.1, 5.05, 0.98, { valign: 'middle' });
  });
  T(s, '3D 시안: https://thegreatcjpark.github.io/home/   |   가구 모델 © Amazon.com, Amazon Berkeley Objects (CC BY 4.0), 텍스처 Poly Haven (CC0)', 0.5, 6.78, 12.3, 0.24, { fontSize: 10, color: C.text2 });
}
await pres.writeFile({ fileName: OUT });
if (G) await require(G + '/scripts/apply_theme.js').applyTheme(OUT, THEME);
console.log(OUT);
