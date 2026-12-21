import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useAnimations, useGLTF } from "@react-three/drei";
import type { Group, Vector3 } from "three";
import { useKeyboard } from "../hooks/useKeyboard";
import { useController } from "../hooks/useController";
import { PLAYER } from "../constants/player.constant";

const MODEL = "/models/visitor.glb";
const FLOOR_SIT = 0.12; // 바닥에 앉을 때 몸을 올리는 높이 (sit 동작은 의자 기준이라 그대로면 바닥에 묻힘)

export function Player() {
  const ref = useRef<Group>(null);
  const body = useRef<Group>(null); // 앉을 때 몸만 살짝 올리는 안쪽 그룹
  const keys = useKeyboard();
  const control = useController(); // 이동 + 점프 + 앉기

  // .glb 불러오기: scene = 캐릭터 모양, animations = 동작 목록
  const { scene, animations } = useGLTF(MODEL);
  const { actions } = useAnimations(animations, ref);
  const current = useRef("idle");

  // 처음엔 서 있기
  useEffect(() => {
    actions.idle?.play();
  }, [actions]);

  useFrame((state, delta) => {
    if (!ref.current) return;
    const p = ref.current.position;
    // 움직이기 전 위치를 기억해 둔다
    const oldX = p.x;
    const oldZ = p.z;

    // 1~4. 이동 + 점프 + 앉기 (hooks/useController.ts)
    const sitting = control(p, keys.current, state.camera, delta);

    // 4-2. 움직였으면 움직인 방향을 바라본다
    const moveX = p.x - oldX;
    const moveZ = p.z - oldZ;
    const moved = moveX !== 0 || moveZ !== 0;
    if (moved) {
      ref.current.rotation.y = Math.atan2(moveX, moveZ);
    }

    // 4-3. 상황에 맞는 동작 고르기: 공중이면 jump, 앉았으면 sit, 움직이면 walk, 아니면 idle
    const next =
      p.y > PLAYER.GROUND ? "jump" : sitting ? "sit" : moved ? "walk" : "idle";
    if (next !== current.current) {
      actions[current.current]?.fadeOut(0.15); // 하던 동작은 0.15초 동안 서서히 끄고
      actions[next]?.reset().fadeIn(0.15).play(); // 새 동작은 서서히 켠다
      current.current = next;
    }

    // 4-4. 바닥에 앉으면 몸을 살짝 올린다
    if (body.current) body.current.position.y = sitting ? FLOOR_SIT : 0;

    // 5. 캐릭터가 움직인 만큼 카메라도 같이 옮긴다 (돌려 놓은 각도는 유지)
    state.camera.position.x += moveX;
    state.camera.position.z += moveZ;

    // 6. 회전 중심을 캐릭터 가슴 높이로
    const controls = state.controls as unknown as { target: Vector3 } | null;
    controls?.target.set(p.x, p.y + 0.9, p.z);
  });

  return (
    <group ref={ref}>
      <group ref={body}>
        <primitive object={scene} />
      </group>
    </group>
  );
}

// 페이지 열릴 때 미리 받아 두기
useGLTF.preload(MODEL);
