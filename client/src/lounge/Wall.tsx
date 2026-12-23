import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  Box3,
  MathUtils,
  Ray,
  Vector3,
  type Mesh,
  type MeshStandardMaterial,
} from "three";

type WallProps = {
  position: [number, number, number];
  size: [number, number, number];
  color?: string;
};

const FADED = 0.2; // 가릴 때 투명도 (0 = 안 보임, 1 = 불투명)

// 매 프레임 새로 만들지 않도록 계산용 그릇은 밖에 하나만 둔다
const ray = new Ray();
const target = new Vector3();
const hit = new Vector3();

export function Wall({ position, size, color = "#d9d4cc" }: WallProps) {
  const ref = useRef<Mesh>(null);

  // 벽이 차지하는 상자 영역. 벽은 안 움직이니 한 번만 계산한다
  const box = useMemo(() => {
    const center = new Vector3(...position);
    return new Box3().setFromCenterAndSize(center, new Vector3(...size));
  }, [position, size]);

  useFrame((state, delta) => {
    if (!ref.current) return;
    const controls = state.controls as unknown as { target: Vector3 } | null;
    if (!controls) return;

    // 1. 카메라에서 회전 중심(캐릭터)으로 선(ray)을 쏜다
    target.copy(controls.target);
    ray.origin.copy(state.camera.position);
    ray.direction.subVectors(target, ray.origin).normalize();

    // 2. 그 선이 이 벽을 지나고, 그 지점이 캐릭터보다 카메라 쪽이면 = 가리는 벽
    const toTarget = ray.origin.distanceTo(target);
    const blocking =
      ray.intersectBox(box, hit) !== null &&
      ray.origin.distanceTo(hit) < toTarget;

    // 3. 가리면 반투명으로, 아니면 불투명으로 부드럽게 바꾼다
    const material = ref.current.material as MeshStandardMaterial;
    material.opacity = MathUtils.damp(
      material.opacity,
      blocking ? FADED : 1,
      10,
      delta,
    );
    // 반투명일 때는 뒤에 있는 캐릭터가 가려지지 않게 깊이 기록을 끈다
    material.depthWrite = material.opacity > 0.99;
  });

  return (
    <mesh ref={ref} position={position}>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} transparent />
    </mesh>
  );
}
