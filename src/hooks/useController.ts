import { useRef } from "react";
import type { Camera, Vector3 } from "three";
import { PLAYER } from "../constants/player.constant";
import type { useKeyboard } from "./useKeyboard";

const { SPEED, JUMP, GRAVITY, GROUND, LIMIT } = PLAYER;

// useKeyboard가 돌려주는 키 상태 모양 { w, a, s, d, space, z }
type Keys = ReturnType<typeof useKeyboard>["current"];

// 내 캐릭터 조종: 이동 + 점프 + 앉기 (나중에 눕기도 여기에)
export function useController() {
  const vy = useRef(0); // 위아래 속도 (+면 올라가는 중, -면 떨어지는 중)
  const sitting = useRef(false); // 앉아 있는지

  // useFrame 안에서 매 프레임 부를 함수. 앉아 있으면 true를 돌려준다
  return (p: Vector3, k: Keys, camera: Camera, delta: number) => {
    let dx = 0;
    let dz = 0;
    if (k.w) dz -= 1;
    if (k.s) dz += 1;
    if (k.a) dx -= 1;
    if (k.d) dx += 1;

    const camYaw = Math.atan2(camera.position.x - p.x, camera.position.z - p.z);
    //   입력 방향(dx, dz)을 그 각도만큼 돌린다
    const cos = Math.cos(camYaw);
    const sin = Math.sin(camYaw);
    const mx = dx * cos + dz * sin;
    const mz = -dx * sin + dz * cos;

    // 2~4. 키가 눌렸을 때만 이동하고 벽에서 막는다
    const len = Math.hypot(dx, dz);
    if (len > 0) {
      p.x += (mx / len) * SPEED * delta;
      p.z += (mz / len) * SPEED * delta;
      p.x = Math.min(Math.max(p.x, -LIMIT), LIMIT);
      p.z = Math.min(Math.max(p.z, -LIMIT), LIMIT);
    }

    // 점프
    const onGround = p.y <= GROUND;
    if (k.space && onGround) vy.current = JUMP; // 바닥에 있을 때만 뛸 수 있음

    vy.current -= GRAVITY * delta; // 중력이 속도를 깎는다
    p.y += vy.current * delta; // 속도만큼 높이가 바뀐다

    if (p.y < GROUND) {
      // 바닥 아래로 내려가면
      p.y = GROUND; // 바닥에 세우고
      vy.current = 0; // 멈춘다
    }

    // 앉기
    //   Z를 누른 적이 있으면 한 번 처리하고 지운다 (useKeyboard에서 누른 순간 true로 기록)
    const zPressed = k.z;
    k.z = false;
    //   바닥에 있을 때 Z를 누르면 앉기 ↔ 일어나기
    if (zPressed && onGround) sitting.current = !sitting.current;
    //   움직이거나 점프하면 자동으로 일어난다
    if (len > 0 || k.space) sitting.current = false;

    return sitting.current;
  };
}
