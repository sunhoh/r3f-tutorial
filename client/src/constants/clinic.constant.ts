// 클리닉 방 크기·색·가구 자리 (가운데가 0,0 / 안쪽이 -z)

// 방 크기: 피치코드 매장과 같은 크기 (가로 36m, 깊이 26m, 천장 11m) — 높은 천장이 공간감을 만든다
const MIN_X = -18;
const MAX_X = 18;
const BACK_Z = -13; // 상담실 뒷벽
const GLASS_Z = -7; // 상담실 유리벽 (이보다 안쪽은 커튼 친 상담실, 깊이 6m)
const MAX_Z = 13; // 앞벽

export const CLINIC = {
  MIN_X,
  MAX_X,
  GLASS_Z,
  BACK_Z,
  MAX_Z,
  H: 11, // 천장 높이
  SOFFIT_H: 4.2, // 데스크 위 내려온 천장 높이 (높은 천장 아래 아늑한 데스크 구역)
  SOFFIT_X: MIN_X + 3.4, // 내려온 천장이 끝나는 x
};

// 가구 자리: 방 크기를 기준으로 잡아 두어 방을 키우거나 줄여도 같이 따라간다
export const LAYOUT = {
  DESK: { x: MIN_X + 2.4, z0: GLASS_Z + 0.6, z1: GLASS_Z + 5.6 }, // 안내 데스크 (왼쪽, 길게)
  CABINET: { x: MIN_X + 0.33, z0: GLASS_Z, z1: GLASS_Z + 6 }, // 데스크 뒤 벽장
  DOWNLIGHT_X: MIN_X + 2.1, // 데스크 위 매입등
  COVE: { x: 2, z: (GLASS_Z + MAX_Z) / 2, w: 16, d: 10 }, // 천장 가운데 간접조명 판

  SPAWN: { x: 0, z: MAX_Z - 6 }, // 입장 자리 (앞쪽, 안쪽을 바라봄)
};

export const CLINIC_COLORS = {
  WALL: "#efe6df", // 웜화이트 (살짝 분홍기)
  CEILING: "#f4eee9",
  FLOOR: "#b8a38e", // 밝은 그레이지 나무
  CURTAIN: "#fbf8f4",
  FRAME: "#f2ece6",
  HANDLE: "#1c1a19",
  TERRAZZO: "#a9a6a2",
  SOFA: "#d4a093", // 더스티 핑크
  RUG: "#e6c3b8",
  GLOW: "#ffe9cf", // 간접조명 빛
  BACKGROUND: "#e9e1da",
};

// 상담실 4칸 (유리벽 가로 범위): 데스크 쪽 끝부터 오른쪽 벽까지 똑같이 나눈다
export const ROOMS_FROM = MIN_X + 3.8;
const ROOM_COUNT = 4;
const ROOM_W = 6; // 상담실 한 칸 폭
export const ROOMS_X: [number, number][] = Array.from({ length: ROOM_COUNT }, (_, i) => [
  ROOMS_FROM + i * ROOM_W,
  ROOMS_FROM + (i + 1) * ROOM_W,
]);
export const ROOMS_TO = ROOMS_FROM + ROOM_COUNT * ROOM_W; // 상담실이 끝나는 x (그 오른쪽은 막힌 벽)
// 문이 열려 있어 들어갈 수 있는 상담실 (ROOMS_X 번호, 0부터)
export const OPEN_ROOMS = [1, 2];
// 상담실 유리벽 높이 (위는 천장까지 흰 벽)
export const CONSULT_GLASS_H = 5;
const DOOR_W = 1.4;
// 상담실 문 자리 (오른쪽 끝, 손잡이 있던 쪽)
export const doorOf = (x1: number): [number, number] => [x1 - 0.25 - DOOR_W, x1 - 0.25];

const T = 0.1; // 벽 두께 절반 (부딪히는 두께)

// 오른쪽 벽을 따라 놓인 1인 소파 세트 3곳 (소파 둘 + 테이블 + 러그 + 펜던트 조명)
export const NOOKS = {
  zs: [GLASS_Z + 3.65, GLASS_Z + 8.95, GLASS_Z + 14.25], // 세트마다 가운데 z
};
const nookColliders: [number, number, number, number][] = NOOKS.zs.flatMap((zc): [number, number, number, number][] => [
  [MAX_X - 1.7, MAX_X, zc - 1.35, zc - 0.25], // 소파 (앞)
  [MAX_X - 1.7, MAX_X, zc + 0.25, zc + 1.35], // 소파 (뒤)
  [MAX_X - 2.8, MAX_X - 2.0, zc - 0.4, zc + 0.4], // 테이블
]);

// 상담실 앞 유리벽(열린 문 자리만 뚫림) + 상담실 사이 벽 + 열린 방 안 가구
const consultColliders: [number, number, number, number][] = [
  [MIN_X, ROOMS_FROM, GLASS_Z - T, GLASS_Z + T], // 데스크 뒤 막힌 벽
  [ROOMS_TO, MAX_X, GLASS_Z - T, GLASS_Z + T], // 상담실 오른쪽 막힌 벽
  ...ROOMS_X.flatMap(([x0, x1], i): [number, number, number, number][] => {
    if (!OPEN_ROOMS.includes(i)) return [[x0, x1, GLASS_Z - T, GLASS_Z + T]];
    const [d0, d1] = doorOf(x1);
    const cx = (x0 + x1) / 2;
    const cz = (BACK_Z + GLASS_Z) / 2;
    return [
      [x0, d0, GLASS_Z - T, GLASS_Z + T],
      [d1, x1, GLASS_Z - T, GLASS_Z + T],
      [cx - 1.0, cx + 1.0, cz - 0.5, cz + 0.5], // 상담 테이블
      [cx - 1.8, cx - 1.1, cz - 0.35, cz + 0.35], // 의자 (왼쪽)
      [cx + 1.1, cx + 1.8, cz - 0.35, cz + 0.35], // 의자 (오른쪽)
    ];
  }),
  ...[ROOMS_FROM, ...ROOMS_X.map(([, x1]) => x1)].map((x): [number, number, number, number] => [x - T, x + T, BACK_Z, GLASS_Z]),
];

// 홀 가운데 라운지 존: 나무 원기둥 + 둘레 소파, 통 의자·원형 테이블 세트, 앞벽 긴 벤치 + 푸른 유리띠
const AISLE = 4; // 상담실 유리벽 앞 통로 폭 (일부러 비워 두는 간격)
const CHAIR_GAP = 0.95; // 테이블 가운데에서 의자 가운데까지
const CHAIR_R = 0.45; // 의자 반지름

// 테이블 [x, z, 의자 놓는 방향(라디안), 높은 테이블인지]
const TABLES: [number, number, number, boolean][] = [
  [1.5, -2.2, 0.3, false],
  [5.5, -0.5, -0.4, false],
  [8.5, -1.6, 0.9, true],
  [2, 2.5, 1.2, false],
  [6, 4, 0.2, true],
  [-4, 7.5, -0.6, false],
  [4.5, 9, 0.7, false],
];

export const LOUNGE = {
  aisle: AISLE,
  column: { x: -5, z: 1, r: 1.1 }, // 나무 원기둥 (둘레 소파 바깥 반지름 2.05)
  sofaR: 2.05,
  // 통로 지키기: 의자 끝이 유리벽에서 AISLE보다 가까우면 그만큼 홀 쪽(+z)으로 민다 (테이블을 새로 넣어도 자동으로)
  tables: TABLES.map(([x, z, a, tall]): [number, number, number, boolean] => {
    const minZ = GLASS_Z + AISLE + Math.abs(Math.sin(a)) * CHAIR_GAP + CHAIR_R;
    return [x, Math.max(z, minZ), a, tall];
  }),
  chairGap: CHAIR_GAP,
  bench: { x0: -4, x1: 16, depth: 0.75 }, // 앞벽 긴 벤치 (오른쪽 벽 쪽으로 붙임)
  strip: { x0: -4, x1: 16, y0: 1.5, y1: 2.7 }, // 앞벽 푸른 유리띠 (벤치 위)
};
const L = LOUNGE;
const loungeColliders: [number, number, number, number][] = [
  [L.column.x - L.sofaR, L.column.x + L.sofaR, L.column.z - L.sofaR, L.column.z + L.sofaR],
  [L.bench.x0, L.bench.x1, MAX_Z - L.bench.depth - 0.05, MAX_Z],
  ...L.tables.flatMap(([x, z, a]): [number, number, number, number][] => {
    const dx = Math.cos(a) * L.chairGap;
    const dz = Math.sin(a) * L.chairGap;
    const box = (cx: number, cz: number, r: number): [number, number, number, number] => [cx - r, cx + r, cz - r, cz + r];
    return [box(x, z, 0.3), box(x + dx, z + dz, 0.42), box(x - dx, z - dz, 0.42)];
  }),
];

// ---------- 앉을 수 있는 자리 ----------
// face: 앉아서 바라보는 방향 (캐릭터 rotation.y, 0 = +z를 봄) / y: 방석 윗면 높이
type SeatSpot = { x: number; z: number; face: number; y: number };
const SEAT_Y = 0.42; // 소파·의자 방석 높이
const faceTo = (fx: number, fz: number) => Math.atan2(fx, fz);
export const SEATS: SeatSpot[] = [
  // 통 의자: 테이블을 바라본다 (엉덩이는 의자 가운데에서 살짝 뒤)
  ...L.tables.flatMap(([x, z, a]): SeatSpot[] => {
    const ux = Math.cos(a);
    const uz = Math.sin(a);
    const at = (side: number): SeatSpot => ({
      x: x + side * ux * (L.chairGap + 0.06),
      z: z + side * uz * (L.chairGap + 0.06),
      face: faceTo(-side * ux, -side * uz),
      y: SEAT_Y,
    });
    return [at(1), at(-1)];
  }),
  // 기둥 둘레 소파 10자리: 바깥을 바라본다
  ...Array.from({ length: 10 }, (_, i): SeatSpot => {
    const a = (i / 10) * Math.PI * 2;
    const rr = L.column.r + 0.5;
    return { x: L.column.x + Math.sin(a) * rr, z: L.column.z + Math.cos(a) * rr, face: a, y: SEAT_Y };
  }),
  // 앞벽 긴 벤치: 1m마다 한 자리, 홀(-z)을 바라본다
  ...Array.from({ length: Math.floor(L.bench.x1 - L.bench.x0) }, (_, i): SeatSpot => ({
    x: L.bench.x0 + 0.5 + i,
    z: MAX_Z - L.bench.depth / 2 - 0.08,
    face: Math.PI,
    y: SEAT_Y,
  })),
  // 오른쪽 벽 1인 소파: 홀(-x)을 바라본다
  ...NOOKS.zs.flatMap((zc): SeatSpot[] =>
    [-0.8, 0.8].map((dz) => ({ x: MAX_X - 0.95, z: zc + dz, face: -Math.PI / 2, y: SEAT_Y })),
  ),
  // 열린 상담실 의자: 상담 테이블을 바라본다
  ...ROOMS_X.flatMap(([x0, x1], i): SeatSpot[] => {
    if (!OPEN_ROOMS.includes(i)) return [];
    const cx = (x0 + x1) / 2;
    const cz = (BACK_Z + GLASS_Z) / 2;
    return [-1, 1].map((side) => ({ x: cx + side * 1.5, z: cz, face: faceTo(-side, 0), y: 0.45 }));
  }),
];

// 못 지나가는 바닥 영역 [minX, maxX, minZ, maxZ]
const { DESK, CABINET } = LAYOUT;
export const CLINIC_COLLIDERS: [number, number, number, number][] = [
  [DESK.x - 0.65, DESK.x + 0.65, DESK.z0, DESK.z1], // 안내 데스크
  [MIN_X, CABINET.x + 0.35, CABINET.z0, CABINET.z1], // 벽장
  ...consultColliders, // 상담실
  ...nookColliders, // 오른쪽 벽 1인 소파 세트
  ...loungeColliders, // 라운지 존
];
