const JUMP = 5; // 뛰어오르는 힘
const GRAVITY = 15; // 중력 (클수록 빠르게 떨어짐)
const GROUND = 0.5; // 바닥에 서 있을 때 높이 (상자 높이 ÷ 2)

export const PLAYER = {
  SPEED: 4, // 1초에 4m
  JUMP,
  GRAVITY,
  GROUND,
  LIMIT: 4.4, // 상자 가운데가 갈 수 있는 끝 (벽 안쪽 4.9 - 상자 절반 0.5)
};
