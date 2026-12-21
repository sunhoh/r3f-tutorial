"use client";

import { Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { Wall } from "./Wall";
import { Player } from "./Player";

export function Lounge() {
  return (
    <div className="fixed inset-0 bg-[#faf7f2]">
      <Canvas camera={{ position: [0, 2.5, 5] }}>
        {/* 조명: 없으면 다 까맣게 보임 */}
        <ambientLight intensity={0.6} />
        <directionalLight position={[5, 10, 5]} intensity={1.2} />
        {/* 바닥: 10m x 10m 판을 눕힘 */}
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[10, 10]} />
          <meshStandardMaterial color="#c9a77c" />
        </mesh>
        <Wall position={[0, 1.5, -5]} size={[10, 3, 0.2]} />
        <Wall position={[-5, 1.5, 0]} size={[0.2, 3, 10]} />
        <Wall position={[5, 1.5, 0]} size={[0.2, 3, 10]} />
        <Wall position={[0, 1.5, 5]} size={[10, 3, 0.2]} />
        {/* .glb를 불러오는 동안 기다리기 */}
        <Suspense fallback={null}>
          <Player />
        </Suspense>
        {/* 마우스로 화면 돌리기·확대 */}
        <OrbitControls
          makeDefault
          enablePan={false} // 평행 이동 없음
          minDistance={1.5} // 가까이 확대 허용
          maxDistance={7} // 축소는 조금만
          minPolarAngle={0.2} // 거의 바로 위까지
          maxPolarAngle={Math.PI / 2.05} // 거의 수평까지 (바닥 아래 X)
        />
      </Canvas>
    </div>
  );
}
