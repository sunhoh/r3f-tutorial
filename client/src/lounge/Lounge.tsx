"use client";

import { Suspense, use, useState } from "react";
import { browser } from "react-dom";
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { PCFSoftShadowMap } from "three";
import { GuLoungeSpace } from "./GuLoungeSpace";
import { Player } from "./Player";
import { useLoungeRoom } from "@/hooks/useLoungeRoom";
import { ChannelPicker } from "./ChannelPicker";
import { NicknameGate } from "./NicknameGate";
import { LoungeLoader, SceneReady } from "./LoungeLoader";

export function Lounge() {
  // 브라우저에서만 그린다: 3D 장면·localStorage·웹소켓 모두 브라우저 전용이라 서버에서 미리 그릴 이유가 없다
  use(browser("3D 라운지는 브라우저에서만 그린다"));

  // 별명을 정하면 그 이름으로 서버에 접속한다 (정하기 전에는 null)
  const [name, setName] = useState<string | null>(null);
  useLoungeRoom(name);

  return (
    <div className="fixed inset-0 bg-[#e9e1da]">
      {/* 3D 장면이 다 그려질 때까지 덮어 두는 로딩 화면 */}
      <LoungeLoader />
      {/* 입장 전: 별명 정하기 / 입장 후: 오른쪽 위 채널 버튼 + 채널 고르기 창 */}
      {name ? <ChannelPicker /> : <NicknameGate onEnter={setName} />}
      <Canvas
        shadows={{ type: PCFSoftShadowMap }}
        camera={{ position: [0, 2.5, 5], fov: 55 }}
      >
        {/* 공간·캐릭터를 한 Suspense로 묶는다: 둘 다 준비돼야 같이 보이고, 그때 SceneReady가 로딩 화면을 걷는다 */}
        <Suspense fallback={null}>
          <GuLoungeSpace />
          <Player />
          <SceneReady />
        </Suspense>
        <OrbitControls
          makeDefault
          enablePan={false} // 평행 이동 없음
          minDistance={1.5} // 가까이 확대 허용
          maxDistance={10} // 넓은 방을 둘러볼 만큼
          minPolarAngle={0.2} // 거의 바로 위까지
          maxPolarAngle={Math.PI / 2.05} // 거의 수평까지 (바닥 아래 X)
        />
      </Canvas>
    </div>
  );
}
