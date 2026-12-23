import { useRef } from "react";
import type { Camera, Vector3 } from "three";
import { PLAYER } from "../constants/player.constant";
import { COLLIDERS } from "../constants/lounge.constant";
import { activeRoom, type Room, type Seat } from "../lounge/room";
import type { useKeyboard } from "./useKeyboard";

const { SPEED, JUMP, GRAVITY, GROUND, LIMIT } = PLAYER;
const RADIUS = 0.35; // 가구에 부딪히는 몸 반지름
const SIT_REACH = 1.6; // 이 거리 안의 자리에만 앉는다
const SIT_DROP = 0.36; // 앉기 자세에서 발바닥(캐릭터 기준점)이 방석 윗면보다 낮은 정도
const STAND_OUT = 0.6; // 일어설 때 자리 앞으로 나와 서는 거리

// 가장 가까운 앉을 자리 (닿는 거리 안에서)
function nearestSeat(world: Room, x: number, z: number) {
  let best: Seat | null = null;
  let bestD = SIT_REACH;
  for (const seat of world.seats ?? []) {
    const d = Math.hypot(seat.x - x, seat.z - z);
    if (d < bestD) {
      bestD = d;
      best = seat;
    }
  }
  return best;
}

// 공간의 벽·가구에 몸(원)이 닿는지
function hits(world: Room, x: number, z: number) {
  return world.colliders.some((c) => {
    if (c.off) return false;
    const cx = Math.max(c.minX, Math.min(x, c.maxX));
    const cz = Math.max(c.minZ, Math.min(z, c.maxZ));
    return (x - cx) ** 2 + (z - cz) ** 2 < RADIUS * RADIUS;
  });
}

// 가구 영역에 몸(원)이 겹치면 가장 가까운 바깥쪽으로 밀어낸다
function pushOut(p: Vector3) {
  for (const [x0, x1, z0, z1] of COLLIDERS) {
    const cx = Math.max(x0, Math.min(p.x, x1));
    const cz = Math.max(z0, Math.min(p.z, z1));
    const dx = p.x - cx;
    const dz = p.z - cz;
    const d = Math.hypot(dx, dz);
    if (d >= RADIUS) continue;
    if (d > 1e-6) {
      p.x = cx + (dx / d) * RADIUS;
      p.z = cz + (dz / d) * RADIUS;
    } else {
      // 영역 안에 들어가 있으면 가장 가까운 면 밖으로
      const sides = [
        { gap: p.x - x0, set: () => (p.x = x0 - RADIUS) },
        { gap: x1 - p.x, set: () => (p.x = x1 + RADIUS) },
        { gap: p.z - z0, set: () => (p.z = z0 - RADIUS) },
        { gap: z1 - p.z, set: () => (p.z = z1 + RADIUS) },
      ];
      sides.sort((a, b) => a.gap - b.gap)[0].set();
    }
  }
}

// useKeyboard가 돌려주는 키 상태 모양 { w, a, s, d, space, z }
type Keys = ReturnType<typeof useKeyboard>["current"];

// 내 캐릭터 조종: 이동 + 점프 + 앉기 (나중에 눕기도 여기에)
export function useController() {
  const vy = useRef(0); // 위아래 속도 (+면 올라가는 중, -면 떨어지는 중)
  const seat = useRef<Seat | null>(null); // 앉아 있는 자리 (null = 서 있음)

  // useFrame 안에서 매 프레임 부를 함수. 앉아 있으면 그 자리를 돌려준다
  return (p: Vector3, k: Keys, camera: Camera, delta: number): Seat | null => {
    // Z를 누른 적이 있으면 한 번 처리하고 지운다 (useKeyboard에서 누른 순간 true로 기록)
    const zPressed = k.z;
    k.z = false;
    const wantsMove = k.w || k.a || k.s || k.d || k.space;

    // 앉아 있을 때: Z를 다시 누르거나 움직이려 하면 자리 앞으로 나와 일어선다. 아니면 자리에 그대로
    if (seat.current) {
      const s = seat.current;
      if (zPressed || wantsMove) {
        p.set(s.x + Math.sin(s.face) * STAND_OUT, GROUND, s.z + Math.cos(s.face) * STAND_OUT);
        seat.current = null;
        vy.current = 0;
        return null;
      }
      p.set(s.x, s.y - SIT_DROP, s.z);
      return s;
    }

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
    const world = activeRoom.current;
    if (len > 0 && world) {
      // 공간이 있으면: x·z를 따로 움직여 보고 부딪히지 않는 쪽만 간다 (벽을 따라 미끄러진다)
      const b = world.bounds;
      const nx = Math.min(Math.max(p.x + (mx / len) * SPEED * delta, b.minX), b.maxX);
      const nz = Math.min(Math.max(p.z + (mz / len) * SPEED * delta, b.minZ), b.maxZ);
      // 이미 겹쳐 서 있으면 막지 않는다 (안 그러면 어느 쪽으로도 못 나가고 갇힌다)
      const stuck = hits(world, p.x, p.z);
      if (stuck || !hits(world, nx, p.z)) p.x = nx;
      if (stuck || !hits(world, p.x, nz)) p.z = nz;
    } else if (len > 0) {
      p.x += (mx / len) * SPEED * delta;
      p.z += (mz / len) * SPEED * delta;
      p.x = Math.min(Math.max(p.x, -LIMIT), LIMIT);
      p.z = Math.min(Math.max(p.z, -LIMIT), LIMIT);
      pushOut(p); // 가구는 못 지나간다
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

    // 앉기: 바닥에 서 있을 때 Z를 누르면 가까운 소파·의자에 앉는다 (근처에 자리가 없으면 그대로)
    if (zPressed && onGround && world) {
      const near = nearestSeat(world, p.x, p.z);
      if (near) {
        seat.current = near;
        vy.current = 0;
        p.set(near.x, near.y - SIT_DROP, near.z);
        return near;
      }
    }
    return null;
  };
}
