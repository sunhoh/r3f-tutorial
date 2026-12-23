import type { Vector3 } from "three";

// 앉을 수 있는 자리: 엉덩이가 놓일 바닥 위치(x, z), 앉으면 바라보는 방향(face, 캐릭터 rotation.y), 방석 윗면 높이(y)
export type Seat = { x: number; z: number; face: number; y: number };

// 지금 라운지에 깔린 공간(피치코드 매장, 클리닉 방 등)이 캐릭터·카메라에 알려 주는 것
export type Room = {
  colliders: { minX: number; maxX: number; minZ: number; maxZ: number; off?: boolean }[]; // 못 지나가는 바닥 영역
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number }; // 캐릭터가 다닐 수 있는 범위
  spawn: Vector3; // 입장 자리
  wallHit: (from: Vector3, to: Vector3) => number; // 0~1: from→to 선이 벽에 닿는 비율 (1 = 안 닿음)
  update: (dt: number) => void; // 매 프레임 (움직이는 장식 등)
  updateLights: (pos: Vector3) => void; // 매 프레임 (가까운 조명 켜기 등)
  seats?: Seat[]; // 앉을 수 있는 자리 (Z로 앉기)
};

// 다른 컴포넌트(Player·useController·useWallCamera)가 읽어 가는 자리. 공간이 준비되기 전엔 null
export const activeRoom: { current: Room | null } = { current: null };
