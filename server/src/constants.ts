// 채널: 서버가 켜질 때 미리 만들어 두는 라운지 방 (ch1 ~ ch4)
export const CHANNEL_COUNT = 4;
export const MAX_PER_CHANNEL = 30; // 채널 하나에 들어갈 수 있는 사람 수 (동시 접속을 보고 조정)
export const channelId = (n: number) => `ch${n}`;

// 걸을 수 있는 바닥 범위 (gu_lounge_space.glb의 walkable을 감싸는 상자)
export const BOUNDS = { minX: -20, maxX: 20, minZ: -15, maxZ: 15 };
// 한 번 보낸 위치에서 다음 위치까지 허용하는 거리 (이보다 멀면 순간이동으로 보고 무시)
export const MAX_STEP = 3;

// 닉네임 길이
export const NAME_MAX = 12;
