export const COLORS = {
  FLOOR: "#e9dfd0", // 밝은 나무 바닥
  WALL: "#f2eee7", // 따뜻한 흰 벽
  SAGE: "#9db5a0", // 포인트 색 (세이지 그린)
  SAGE_LIGHT: "#cbd8c8",
  WOOD: "#c9a77c",
  WHITE: "#fbfaf7",
  POT: "#e3d9cb",
  LEAF: "#6f9a72",
};

// 가구 자리 [x, z]
export const SPOTS = {
  DESK: [2.6, -4.0], // 안내 데스크 (안쪽 벽 오른쪽)
  SOFA: [-4.35, 0], // 소파 (왼쪽 벽, 오른쪽을 바라봄)
  TABLE: [-3.1, 0], // 소파 앞 낮은 테이블
  CHAIRS: [4.4, 1.3], // 대기 의자 3개 (오른쪽 벽, 왼쪽을 바라봄) 가운데 자리
  PLANTS: [
    [-4.3, -4.3],
    [4.3, -4.3],
    [-4.3, 4.3],
    [4.3, 4.3],
  ],
} as const;

// 캐릭터가 못 들어가는 바닥 영역 [minX, maxX, minZ, maxZ]
export const COLLIDERS: [number, number, number, number][] = [
  [1.4, 3.8, -4.4, -3.6], // 데스크
  [-4.9, -3.9, -1.2, 1.2], // 소파
  [-3.55, -2.65, -0.45, 0.45], // 테이블
  [3.95, 4.9, 0.1, 2.5], // 대기 의자
  ...SPOTS.PLANTS.map(([x, z]): [number, number, number, number] => [
    x - 0.35,
    x + 0.35,
    z - 0.35,
    z + 0.35,
  ]),
];
