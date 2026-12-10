import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { type Mesh, Vector3 } from "three";
import { useKeyboard } from "../hooks/useKeyboard";
import { useController } from "../hooks/useController";

export function Player() {
  const ref = useRef<Mesh>(null);
  const keys = useKeyboard();
  const control = useController();

  useFrame((state, delta) => {
    if (!ref.current) return;
    const p = ref.current.position;
    // 움직이기 전 위치를 기억해 둔다
    const oldX = p.x;
    const oldZ = p.z;

    // 1~4. 이동 + 점프 (hooks/useController.ts)
    control(p, keys.current, state.camera, delta);

    // 4-2. 움직였으면 움직인 방향을 바라본다
    const moveX = p.x - oldX;
    const moveZ = p.z - oldZ;
    if (moveX !== 0 || moveZ !== 0) {
      ref.current.rotation.y = Math.atan2(moveX, moveZ);
    }

    // 5. 상자가 움직인 만큼 카메라도 같이 옮긴다 (돌려 놓은 각도는 유지)
    state.camera.position.x += p.x - oldX;
    state.camera.position.z += p.z - oldZ;

    // 6. 회전 중심을 상자로
    const controls = state.controls as unknown as { target: Vector3 } | null;
    controls?.target.set(p.x, p.y, p.z);
  });

  return (
    <mesh ref={ref} position={[0, 0.5, 0]}>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial color="#e8a0b0" />

      {/* 코: 상자의 앞쪽(+z)을 표시 */}
      <mesh position={[0, 0.2, 0.5]}>
        <sphereGeometry args={[0.1]} />
        <meshStandardMaterial color="#333" />
      </mesh>
    </mesh>
  );
}
