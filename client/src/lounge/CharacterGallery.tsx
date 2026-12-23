"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, useAnimations, useGLTF } from "@react-three/drei";
import type { Group } from "three";
// 피치코드 캐릭터 (참고용 원본 그대로): 도형을 조립해 만들고, 동작도 코드로 매 프레임 자세를 잡는다
import { buildAvatar, poseAvatar } from "../pitchcord/avatar-parts.js";
import { GENRES, lookFor } from "../pitchcord/characters.js";
import { avatarToGlb } from "../pitchcord/toGlb";

// poseAvatar가 아는 동작 (그 밖의 이름은 가만히 서 있기)
const MODES = ["idle", "walk", "wave", "dance", "sit"];
const SEXES = [
  { id: "m", label: "남" },
  { id: "f", label: "여" },
];
const GAP = 1.5; // 캐릭터 사이 간격
const IDS: string[] = SEXES.flatMap((s) => GENRES.map((g: { id: string }) => `${s.id}-${g.id}`));

function Avatar({ id, mode }: { id: string; mode: string }) {
  const ref = useRef<Group>(null);
  // 캐릭터 하나 조립 (처음 한 번만)
  const avatar = useMemo(() => buildAvatar(lookFor(id)), [id]);

  // 매 프레임 동작에 맞게 팔다리 자세를 잡는다
  useFrame((state) => poseAvatar(avatar, mode, state.clock.elapsedTime));

  return (
    <group ref={ref}>
      <primitive object={avatar} />
    </group>
  );
}

// 구운 .glb로 띄우기: 동작은 파일 안의 애니메이션 클립을 재생한다 (우리 Player와 같은 방식)
function GlbAvatar({ id, mode, version }: { id: string; mode: string; version: number }) {
  const ref = useRef<Group>(null);
  // 다시 구우면 주소 끝 ?v= 를 바꿔 새 파일을 받는다
  const { scene, animations } = useGLTF(`/models/pitchcord/${id}.glb?v=${version}`);
  const { actions } = useAnimations(animations, ref);

  useEffect(() => {
    const action = actions[mode];
    action?.reset().fadeIn(0.2).play();
    return () => {
      action?.fadeOut(0.2);
    };
  }, [actions, mode]);

  return (
    <group ref={ref}>
      <primitive object={scene} />
    </group>
  );
}

export function CharacterGallery() {
  const [mode, setMode] = useState("idle");
  const [source, setSource] = useState<"code" | "glb">("code");
  const [version, setVersion] = useState(0); // 0 = 아직 안 구움
  const [status, setStatus] = useState("");

  // 12종을 하나씩 glb로 구워 public/models/pitchcord/에 저장
  const bake = async () => {
    for (const [i, id] of IDS.entries()) {
      setStatus(`굽는 중 ${i + 1}/${IDS.length} (${id})`);
      const glb = await avatarToGlb(id);
      const res = await fetch(`/api/pitchcord-glb?id=${id}`, { method: "POST", body: glb });
      if (!res.ok) {
        setStatus(`${id} 저장 실패: ${await res.text()}`);
        return;
      }
    }
    setStatus(`${IDS.length}개 저장 완료 → public/models/pitchcord/`);
    setVersion(Date.now());
    setSource("glb");
  };

  return (
    <div className="fixed inset-0 bg-[#faf7f2]">
      <Canvas camera={{ position: [0, 2.6, 10], fov: 40 }}>
        <hemisphereLight args={["#ffffff", "#c9a77c", 1.4]} />
        <directionalLight position={[4, 8, 6]} intensity={1.4} />
        <mesh rotation-x={-Math.PI / 2}>
          <planeGeometry args={[12, 6]} />
          <meshStandardMaterial color="#e6d6bd" />
        </mesh>
        {/* 앞줄 남자, 뒷줄 여자 × 장르 6 */}
        <Suspense fallback={null}>
          {IDS.map((id, i) => (
            <group key={id} position={[((i % 6) - 2.5) * GAP, 0, Math.floor(i / 6) * -2]}>
              {source === "glb" && version ? (
                <GlbAvatar id={id} mode={mode} version={version} />
              ) : (
                <Avatar id={id} mode={mode} />
              )}
            </group>
          ))}
        </Suspense>
        <OrbitControls makeDefault target={[0, 0.8, -1]} />
      </Canvas>
      <div className="absolute inset-x-0 top-4 px-4 text-center text-sm text-stone-600">
        앞줄 남 · 뒷줄 여 / 왼쪽부터 {GENRES.map((g: { label: string }) => g.label).join(" · ")}
        <div className="mt-2 flex items-center justify-center gap-2">
          {(["code", "glb"] as const).map((src) => (
            <button
              key={src}
              disabled={src === "glb" && !version}
              onClick={() => setSource(src)}
              className={`rounded px-3 py-1 disabled:opacity-40 ${
                src === source ? "bg-stone-800 text-white" : "bg-white text-stone-700"
              }`}
            >
              {src === "code" ? "코드로 그린 것" : "구운 glb"}
            </button>
          ))}
          <button onClick={bake} className="rounded bg-amber-600 px-3 py-1 text-white">
            glb로 굽기
          </button>
        </div>
        {status && <div className="mt-1 text-xs">{status}</div>}
      </div>
      <div className="absolute inset-x-0 bottom-4 flex flex-wrap justify-center gap-2 px-4">
        {MODES.map((name) => (
          <button
            key={name}
            onClick={() => setMode(name)}
            className={`rounded px-3 py-1 text-sm ${
              name === mode ? "bg-stone-800 text-white" : "bg-white text-stone-700"
            }`}
          >
            {name}
          </button>
        ))}
      </div>
    </div>
  );
}
