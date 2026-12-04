// 동탄 예당마을 푸르지오 82㎡ 타워형 — 도면 치수(mm) 기반 근사 모델.
// 좌표는 "원본 도면" 기준(x 오른쪽, y 아래)으로 적고, 화면에는 좌우반전해서 그린다
// (우리 집은 현관이 오른쪽에서 들어오는 반전형).

export const W = 11500;
export const H = 12700;
export const CEIL = 2300;

export const EXP_KEYS = {
  living: '거실 발코니',
  kitchen: '주방 확장 (냉장고·홈카페)',
  closet: '옷방 (측면+전면)',
  music: '음악작업방 측면',
  studio: '녹음실 (현관 옆 발코니)',
  master: '안방 발코니',
};
export const EXP_AFTER = { living: true, kitchen: true, closet: true, music: true, studio: true, master: false };
export const EXP_BEFORE = { living: false, kitchen: false, closet: false, music: false, studio: false, master: false };

export const ROOMS = {
  living: '거실·복도',
  kitchen: '주방',
  master: '안방',
  music: '음악작업방',
  studio: '녹음실',
  closet: '옷방',
  entry: '현관',
  bath: '욕실',
  balcony: '발코니',
  utility: '다용도실',
};

// 바닥 구역. exp 가 켜지면 room 으로 편입되고 바닥이 마루·실내 레벨로 바뀐다.
export const ZONES = [
  { id: 'music', name: '음악작업방', room: 'music', floor: 'wood', rects: [[4070, 0, 6850, 2740]] },
  { id: 'musicStrip', name: '음악작업방 측면 발코니', room: 'balcony', floor: 'bal', exp: 'music', expRoom: 'music', rects: [[6850, 0, 7860, 2740]] },
  { id: 'alcove', name: '녹음실 부스(현관 옆 발코니)', room: 'balcony', floor: 'bal', exp: 'studio', expRoom: 'studio', rects: [[5380, 2740, 7860, 4560]] },
  { id: 'entry', name: '현관', room: 'entry', floor: 'hex', level: -120, rects: [[2460, 2740, 3840, 4560]] },
  { id: 'hall', name: '복도', room: 'living', floor: 'wood', rects: [[3840, 2740, 5380, 7000]] },
  { id: 'bath1', name: '공용욕실', room: 'bath', floor: 'bath', level: -30, rects: [[2100, 4560, 3840, 7000]] },
  { id: 'bath2', name: '안방욕실', room: 'bath', floor: 'bath', level: -30, rects: [[640, 5000, 2100, 7000]] },
  { id: 'shaft', name: 'PD', room: 'none', floor: 'none', rects: [[0, 5000, 640, 7000]] },
  { id: 'master', name: '안방', room: 'master', floor: 'wood', rects: [[0, 7000, 3840, 10000]] },
  { id: 'masterBal', name: '안방 발코니', room: 'balcony', floor: 'bal', exp: 'master', expRoom: 'master', rects: [[0, 10000, 3840, 11300], [960, 11300, 3840, 12600]] },
  { id: 'kitchen', name: '주방', room: 'kitchen', floor: 'wood', rects: [[5380, 4560, 7860, 7000]] },
  { id: 'living', name: '거실', room: 'living', floor: 'wood', rects: [[3840, 7000, 7860, 10600]] },
  { id: 'livingBal', name: '거실 발코니', room: 'balcony', floor: 'bal', exp: 'living', expRoom: 'living', rects: [[3840, 10600, 7860, 12300]] },
  { id: 'kitExt', name: '주방 확장부', room: 'balcony', floor: 'bal', exp: 'kitchen', expRoom: 'kitchen', rects: [[7860, 4560, 10200, 7000]] },
  { id: 'utility', name: '다용도실', room: 'utility', floor: 'bal', rects: [[10200, 4560, 11500, 7000]] },
  { id: 'closet', name: '옷방', room: 'closet', floor: 'wood', rects: [[7860, 7000, 10520, 9940]] },
  { id: 'closetStrip', name: '옷방 측면 발코니', room: 'balcony', floor: 'bal', exp: 'closet', expRoom: 'closet', rects: [[10520, 7000, 11500, 9940]] },
  { id: 'closetBal', name: '옷방 전면 발코니', room: 'balcony', floor: 'bal', exp: 'closet', expRoom: 'closet', rects: [[7860, 9940, 10520, 11300], [7860, 11300, 9400, 11600]] },
];

// 철거 불가 구조체(도면의 검은 사각형)
export const PILLARS = [
  [9300, 4620, 9770, 5550],
  [10880, 4620, 11420, 5450],
];

const BAL_WIN = { sill: 400, head: 2200 };
const ROOM_WIN = { sill: 900, head: 2100 };
const DOOR = { sill: 0, head: 2100 };

// 벽: a→b 중심선, t 두께. ops: 개구부 [시작, 끝] (벽 진행축 좌표).
// show(exp) 가 false 면 그 상태에선 벽이 없다(확장 시 날개벽까지 모두 철거).
// kind: ext 외벽 · str 구조벽(철거 불가) · part 칸막이 · new 확장 후 새로 세우는 벽 · demo 확장 시 철거되는 벽
export const WALLS = [
  { a: [4070, 0], b: [7860, 0], t: 200, kind: 'ext' },
  { a: [4070, 0], b: [4070, 2740], t: 200, kind: 'ext' },
  { a: [7860, 0], b: [7860, 2740], t: 200, kind: 'ext', ops: [{ s: 400, e: 2400, type: 'win', ...BAL_WIN }] },
  { a: [7860, 2740], b: [7860, 4560], t: 200, kind: 'ext', ops: [{ s: 2950, e: 4350, type: 'win', ...BAL_WIN }] },
  { a: [7860, 4560], b: [11500, 4560], t: 200, kind: 'ext' },
  { a: [11500, 4560], b: [11500, 9940], t: 200, kind: 'ext', ops: [{ s: 5450, e: 6900, type: 'win', ...ROOM_WIN }, { s: 7200, e: 9750, type: 'win', ...BAL_WIN }] },
  { a: [10520, 9940], b: [11500, 9940], t: 200, kind: 'ext' },
  { a: [10520, 9940], b: [10520, 11300], t: 200, kind: 'ext', ops: [{ s: 10100, e: 11150, type: 'win', ...BAL_WIN }] },
  { a: [9400, 11300], b: [10520, 11300], t: 200, kind: 'ext' },
  { a: [9400, 11300], b: [9400, 11600], t: 200, kind: 'ext' },
  { a: [7860, 11600], b: [9400, 11600], t: 200, kind: 'ext', ops: [{ s: 8000, e: 9250, type: 'win', ...BAL_WIN }] },
  { a: [7860, 7000], b: [7860, 12300], t: 180, kind: 'str', ops: [{ s: 7150, e: 8050, type: 'door', side: 1, hinge: 's', ...DOOR }] },
  { a: [3840, 12300], b: [7860, 12300], t: 200, kind: 'ext', ops: [{ s: 4000, e: 7700, type: 'win', ...BAL_WIN }] },
  { a: [3840, 7000], b: [3840, 12600], t: 180, kind: 'str', ops: [{ s: 7150, e: 8000, type: 'door', side: -1, hinge: 's', ...DOOR }] },
  { a: [960, 12600], b: [3840, 12600], t: 200, kind: 'ext', ops: [{ s: 1100, e: 3700, type: 'win', ...BAL_WIN }] },
  { a: [960, 11300], b: [960, 12600], t: 200, kind: 'ext' },
  { a: [0, 11300], b: [960, 11300], t: 200, kind: 'ext' },
  { a: [0, 5000], b: [0, 11300], t: 200, kind: 'ext', ops: [{ s: 10150, e: 11150, type: 'win', ...BAL_WIN }] },
  { a: [0, 5000], b: [2100, 5000], t: 200, kind: 'ext' },
  { a: [2100, 4560], b: [2100, 7000], t: 120, kind: 'part' },
  { a: [2100, 4560], b: [3840, 4560], t: 150, kind: 'part' },
  { a: [640, 5000], b: [640, 7000], t: 120, kind: 'part' },
  { a: [0, 7000], b: [3840, 7000], t: 150, kind: 'str', ops: [{ s: 1300, e: 2000, type: 'door', side: -1, hinge: 'e', ...DOOR }] },
  { a: [3840, 4560], b: [3840, 7000], t: 150, kind: 'part', ops: [{ s: 4800, e: 5550, type: 'door', side: -1, hinge: 's', ...DOOR }] },
  { a: [2460, 2740], b: [2460, 4560], t: 200, kind: 'ext', ops: [{ s: 3150, e: 4100, type: 'front', side: -1, hinge: 's', sill: 0, head: 2150 }] },
  { a: [2460, 2740], b: [6850, 2740], t: 180, kind: 'str', ops: [{ s: 4350, e: 5150, type: 'door', side: -1, hinge: 's', ...DOOR }] },
  // 현관 맞은편 발코니 창: 녹음실로 쓰면 가벽으로 메운다(녹음실은 음악작업방으로만 출입)
  { a: [5380, 2740], b: [5380, 4560], t: 150, kind: 'demo', show: (e) => !e.studio, ops: [{ s: 2950, e: 4350, type: 'slide', sill: 0, head: 2100 }] },
  { a: [5380, 2740], b: [5380, 4560], t: 150, kind: 'new', show: (e) => e.studio },
  { a: [5380, 4560], b: [5380, 7000], t: 150, kind: 'str' },
  { a: [5380, 4560], b: [7860, 4560], t: 150, kind: 'str' },
  // 확장 후 새로 세우는 벽(빨간선)
  { a: [10200, 4560], b: [10200, 7000], t: 120, kind: 'new', show: (e) => e.kitchen, ops: [{ s: 5700, e: 6450, type: 'glass', sill: 0, head: 2100 }] },
  { a: [10520, 7000], b: [11500, 7000], t: 120, kind: 'new', show: (e) => e.closet },
  // 확장하면 철거되는 벽(창 포함, 날개벽 남지 않음)
  { a: [6850, 0], b: [6850, 2740], t: 180, kind: 'demo', show: (e) => !e.music, ops: [{ s: 400, e: 2400, type: 'win', ...ROOM_WIN }] },
  // 음악작업방(확장된 측면) ↔ 녹음실: 가벽 자리에 방음문 하나(녹음실은 여기로만 출입)
  { a: [6850, 2740], b: [7860, 2740], t: 150, kind: 'new', show: (e) => e.studio, ops: [{ s: 6920, e: 7760, type: 'door', side: 1, hinge: 'e', soundproof: true, ...DOOR }] },
  { a: [7860, 4560], b: [7860, 7000], t: 180, kind: 'demo', show: (e) => !e.kitchen, ops: [{ s: 5200, e: 6600, type: 'win', ...ROOM_WIN }] },
  { a: [7860, 7000], b: [10520, 7000], t: 180, kind: 'str' },
  { a: [10520, 7000], b: [10520, 9940], t: 180, kind: 'demo', show: (e) => !e.closet, ops: [{ s: 7300, e: 9700, type: 'win', sill: 600, head: 2100 }] },
  { a: [7860, 9940], b: [10520, 9940], t: 180, kind: 'demo', show: (e) => !e.closet, ops: [{ s: 8200, e: 10100, type: 'win', sill: 600, head: 2100 }] },
  { a: [3840, 10600], b: [7860, 10600], t: 180, kind: 'demo', show: (e) => !e.living, ops: [{ s: 4100, e: 7600, type: 'slide', sill: 0, head: 2150 }] },
  { a: [0, 10000], b: [3840, 10000], t: 180, kind: 'demo', show: (e) => !e.master, ops: [{ s: 300, e: 3500, type: 'slide', sill: 0, head: 2150 }] },
];

export function zoneRoom(z, exp) {
  if (z.exp && exp[z.exp]) return z.expRoom;
  return z.room;
}
export function zoneExpanded(z, exp) {
  return !!(z.exp && exp[z.exp]);
}
export function zoneAt(x, y) {
  for (const z of ZONES) for (const r of z.rects) if (x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3]) return z;
  return null;
}
