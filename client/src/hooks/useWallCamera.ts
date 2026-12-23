import { useRef } from "react";
import { Vector3, type Camera } from "three";
import { activeRoom } from "../lounge/room";

const MIN = 0.3; // 벽에 바짝 붙어도 이만큼은 떨어진다
const GAP = 0.1; // 벽면에서 이만큼 앞에서 멈춘다
const SAFE = 2.0; // 이보다 가까이 당겨지면 그만큼 카메라를 위로 올려 머리 너머로 본다 (몸속으로 들어가지 않게)
const LIFT = 1.2; // 모자란 거리 1m당 올리는 높이
const AHEAD = 1.6; // 모자란 거리 1m당 캐릭터 너머 앞쪽을 보는 거리 (정수리만 내려다보지 않게)
const dir = new Vector3();
const ideal = new Vector3();
const look = new Vector3();

// 카메라가 벽을 뚫지 않게: 캐릭터 → 카메라 선이 벽에 닿으면 벽 앞으로 당긴다.
// 원래 거리는 기억해 두었다가 벽에서 벗어나면 돌아간다
export function useWallCamera() {
  const want = useRef(0); // 사용자가 정한 거리 (휠로 바꾼 거리)
  const pulled = useRef(false); // 지난 프레임에 당겼는지
  const lifted = useRef(0); // 지난 프레임에 위로 올린 높이 (다음 프레임에 빼고 계산한다)

  // useFrame 안에서 회전 중심(target)을 캐릭터로 옮긴 뒤 부른다. 카메라와 캐릭터 사이 거리를 돌려준다
  return (camera: Camera, target: Vector3) => {
    const world = activeRoom.current;
    if (!world) return Infinity;
    // 지난번에 올린 만큼 내려 놓고 계산한다 (안 그러면 올린 높이가 각도에 쌓여 카메라가 점점 위로 간다)
    camera.position.y -= lifted.current;
    lifted.current = 0;
    dir.subVectors(camera.position, target);
    const dist = dir.length();
    if (dist < 1e-6) return 0;
    dir.divideScalar(dist);

    // 당기지 않은 프레임의 거리만 '원하는 거리'로 기억한다 (당긴 거리를 원하는 거리로 착각하지 않게)
    if (!pulled.current || !want.current) want.current = dist;

    ideal.copy(target).addScaledVector(dir, want.current);
    const t = world.wallHit(target, ideal);
    pulled.current = t < 0.999;
    const d = pulled.current ? Math.max(MIN, want.current * t - GAP) : want.current;
    camera.position.copy(target).addScaledVector(dir, d);

    // 너무 가까이 당겨졌으면 위로 올려 머리 너머로 내려다본다 (천장은 넘지 않게)
    if (d < SAFE) {
      const up = Math.min((SAFE - d) * LIFT, world.wallHit(camera.position, ideal.copy(camera.position).setY(camera.position.y + 3)) * 3 - GAP);
      if (up > 0) {
        camera.position.y += up;
        lifted.current = up;
      }
    }
    // 바라보는 곳: 평소엔 캐릭터, 당겨졌으면 캐릭터 너머 앞쪽 (카메라 반대 방향)
    look.copy(target);
    if (d < SAFE) {
      const short = (SAFE - d) * AHEAD;
      const hl = Math.hypot(dir.x, dir.z) || 1; // 바닥 방향만 (위에서 내려다보는 각도여도 앞쪽을 보게)
      look.x -= (dir.x / hl) * short;
      look.z -= (dir.z / hl) * short;
    }
    camera.lookAt(look);
    return camera.position.distanceTo(target);
  };
}
