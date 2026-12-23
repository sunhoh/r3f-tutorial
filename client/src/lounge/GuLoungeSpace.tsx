import { useEffect, useMemo } from "react";
import { useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import { Mesh, Raycaster, Vector3, type Object3D } from "three";
import { activeRoom, type Room, type Seat } from "./room";

const MODEL = "/models/gu_lounge_space.glb";

// glb 안 맨 위 노드(gu_lounge_space)의 extras에 들어 있는 공간 정보
type SpaceInfo = {
  walkable: [number, number, number, number][]; // 걸을 수 있는 구역 [minX, maxX, minZ, maxZ]
  colliders: [number, number, number, number][]; // 못 지나가는 바닥 영역 [minX, maxX, minZ, maxZ]
  lights: {
    hemisphere: { sky: string; ground: string; day: number };
    sun: { position: [number, number, number]; color: string; day: number };
    exposure: number;
  };
  background: { day: string };
};

// 카메라용: 캐릭터 → 카메라 선이 벽에 닿는 비율 (벽 메시에만 쏜다. 화분·가구에 걸려 카메라가 당겨지지 않게)
const ray = new Raycaster();
const dir = new Vector3();
function makeWallHit(walls: Object3D[]) {
  return (a: Vector3, b: Vector3) => {
    dir.subVectors(b, a);
    const len = dir.length();
    if (len < 1e-6) return 1;
    ray.set(a, dir.divideScalar(len));
    ray.far = len;
    const hit = ray.intersectObjects(walls, false)[0];
    return hit ? hit.distance / len : 1;
  };
}

// GU 클리닉 라운지 공간 (glb 한 파일: 로비·시술실 2개·상담실·파우더룸)
export function GuLoungeSpace() {
  const { scene } = useGLTF(MODEL);
  const get = useThree((s) => s.get);
  const info = scene.getObjectByName("gu_lounge_space")?.userData as SpaceInfo;

  // glb의 정보로 캐릭터·카메라에 알려 줄 공간을 만든다
  const room = useMemo<Room>(() => {
    const walls: Object3D[] = [];
    const seats: Seat[] = [];
    const spawn = new Vector3(0, 0, 13);
    scene.traverse((o) => {
      const mesh = o as Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        // 이름이 wall_로 시작하는 노드 아래 메시 = 벽
        let p: Object3D | null = mesh;
        while (p && !p.name.startsWith("wall_")) p = p.parent;
        if (p) walls.push(mesh);
      }
      // 앵커: 자리 표시용 빈 노드 (extras에 종류·방향·높이)
      const a = o.userData;
      if (!a.anchor) return;
      if (a.type === "seat") seats.push({ x: a.position[0], z: a.position[2], face: a.ry, y: a.h });
      if (a.type === "spawn") spawn.set(a.position[0], 0, a.position[2]);
    });
    const xs = info.walkable.flatMap(([x0, x1]) => [x0, x1]);
    const zs = info.walkable.flatMap(([, , z0, z1]) => [z0, z1]);
    return {
      colliders: info.colliders.map(([minX, maxX, minZ, maxZ]) => ({ minX, maxX, minZ, maxZ })),
      bounds: {
        minX: Math.min(...xs) + 0.4,
        maxX: Math.max(...xs) - 0.4,
        minZ: Math.min(...zs) + 0.4,
        maxZ: Math.max(...zs) - 0.4,
      },
      spawn,
      wallHit: makeWallHit(walls),
      seats,
      update: () => {},
      updateLights: () => {},
    };
  }, [scene, info]);

  // 캐릭터·카메라에 이 공간을 알린다
  useEffect(() => {
    activeRoom.current = room;
    return () => {
      if (activeRoom.current === room) activeRoom.current = null;
    };
  }, [room]);

  // 화면 밝기: glb가 정해 둔 노출값
  useEffect(() => {
    const { gl } = get();
    const before = gl.toneMappingExposure;
    gl.toneMappingExposure = info.lights.exposure;
    return () => {
      gl.toneMappingExposure = before;
    };
  }, [get, info]);

  const { hemisphere, sun } = info.lights;
  return (
    <>
      <color attach="background" args={[info.background.day]} />
      <hemisphereLight args={[hemisphere.sky, hemisphere.ground, hemisphere.day * Math.PI]} />
      <directionalLight
        position={sun.position}
        color={sun.color}
        intensity={sun.day * Math.PI}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-24}
        shadow-camera-right={24}
        shadow-camera-top={20}
        shadow-camera-bottom={-20}
        shadow-camera-far={80}
        shadow-bias={-0.0005}
      />
      {/* glb가 정한 대로 원점에 그대로 둔다 (옮기거나 키우지 않는다) */}
      <primitive object={scene} />
    </>
  );
}

useGLTF.preload(MODEL);
