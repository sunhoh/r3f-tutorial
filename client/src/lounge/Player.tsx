import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useAnimations, useGLTF } from "@react-three/drei";
import type { Group, Material, Mesh, Vector3 } from "three";
import { useKeyboard } from "../hooks/useKeyboard";
import { useController } from "../hooks/useController";
import { useWallCamera } from "../hooks/useWallCamera";
import { activeRoom } from "./room";
import { PLAYER } from "../constants/player.constant";

const MODEL = "/models/kooby.glb";

const CLIP = {
  idle: "Idle",
  walk: "Walk",
  jump: "Jump",
  sit: "SitIdle",
} as const;
type Mode = keyof typeof CLIP;

export function Player() {
  const ref = useRef<Group>(null);
  const keys = useKeyboard();
  const control = useController(); // 이동 + 점프 + 앉기
  const wallCamera = useWallCamera(); // 카메라가 벽을 뚫지 않게
  const spawnedIn = useRef<object | null>(null); // 어느 공간의 입장 자리로 옮겼는지 (공간이 바뀌면 다시 옮긴다)

  // .glb 불러오기: scene = 캐릭터 모양, animations = 동작 목록
  const { scene, animations } = useGLTF(MODEL);

  // 카메라와의 거리에 따라 캐릭터 투명도를 바꾼다 (1.6m 이상이면 그대로, 0.7m면 가장 흐리게)
  const opacity = useRef(1);
  const fadeSelf = (d: number) => {
    const want = Math.min(1, Math.max(0.25, (d - 0.7) / 0.9));
    const next = opacity.current + (want - opacity.current) * 0.25;
    const o = Math.abs(next - 1) < 0.01 ? 1 : next;
    if (o === opacity.current) return;
    opacity.current = o;
    scene.traverse((m) => {
      const mesh = m as Mesh;
      if (!mesh.isMesh) return;
      for (const mat of ([] as Material[]).concat(mesh.material)) {
        if (mat.transparent !== o < 1) {
          mat.transparent = o < 1;
          mat.needsUpdate = true;
        }
        mat.opacity = o;
        mat.depthWrite = o >= 1;
      }
    });
  };
  const { actions } = useAnimations(animations, ref);
  const current = useRef<Mode>("idle");

  // 캐릭터의 모든 조각이 바닥에 그림자를 드리우게 (그림자 계산은 해(directionalLight)가 한다)
  useEffect(() => {
    scene.traverse((m) => {
      if ((m as Mesh).isMesh) m.castShadow = true;
    });
  }, [scene]);

  // 처음엔 서 있기
  useEffect(() => {
    actions[CLIP.idle]?.play();
  }, [actions]);

  useFrame((state, delta) => {
    if (!ref.current) return;
    const p = ref.current.position;

    // 0. 공간이 준비되면(바뀌면) 입장 자리로 옮기고 안쪽(-z)을 바라본다
    const world = activeRoom.current;
    if (world && spawnedIn.current !== world) {
      spawnedIn.current = world;
      state.camera.position.x += world.spawn.x - p.x;
      state.camera.position.z += world.spawn.z - p.z;
      p.set(world.spawn.x, 0, world.spawn.z);
      ref.current.rotation.y = Math.PI;
    }
    // 움직이기 전 위치를 기억해 둔다
    const oldX = p.x;
    const oldZ = p.z;

    // 1~4. 이동 + 점프 + 앉기 (hooks/useController.ts)
    const seat = control(p, keys.current, state.camera, delta);
    const sitting = seat !== null;

    // 4-2. 앉았으면 자리 방향을, 움직였으면 움직인 방향을 바라본다
    const moveX = p.x - oldX;
    const moveZ = p.z - oldZ;
    const moved = moveX !== 0 || moveZ !== 0;
    if (seat) {
      ref.current.rotation.y = seat.face;
    } else if (moved) {
      ref.current.rotation.y = Math.atan2(moveX, moveZ);
    }

    // 4-3. 상황에 맞는 동작 고르기: 앉았으면 sit, 공중이면 jump, 움직이면 walk, 아니면 idle
    //   (앉으면 방석 높이만큼 떠 있으니 jump보다 sit을 먼저 본다)
    const next: Mode = sitting
      ? "sit"
      : p.y > PLAYER.GROUND
        ? "jump"
        : moved
          ? "walk"
          : "idle";
    if (next !== current.current) {
      actions[CLIP[current.current]]?.fadeOut(0.15); // 하던 동작은 0.15초 동안 서서히 끄고
      actions[CLIP[next]]?.reset().fadeIn(0.15).play(); // 새 동작은 서서히 켠다
      current.current = next;
    }

    // 5. 캐릭터가 움직인 만큼 카메라도 같이 옮긴다 (돌려 놓은 각도는 유지)
    state.camera.position.x += moveX;
    state.camera.position.z += moveZ;

    // 6. 회전 중심을 캐릭터 가슴 높이로
    const controls = state.controls as unknown as { target: Vector3 } | null;
    controls?.target.set(p.x, p.y + 0.9, p.z);

    // 7. 카메라가 벽 밖으로 나가면 벽 앞으로 당긴다
    const camDist = controls
      ? wallCamera(state.camera, controls.target)
      : Infinity;

    // 8. 카메라가 몸에 바짝 붙으면 캐릭터를 반투명하게 (화면을 큰 머리가 가리지 않게)
    fadeSelf(camDist);
  });

  return (
    <group ref={ref}>
      <primitive object={scene} />
    </group>
  );
}

// 페이지 열릴 때 미리 받아 두기
useGLTF.preload(MODEL);
