"use client";

import { useEffect, useRef, useState } from "react";
import { create } from "zustand";
import { useFrame, useThree } from "@react-three/fiber";
import { useProgress } from "@react-three/drei";
import { LoadingScreen } from "./LoadingScreen";

const FADE_MS = 700; // LoadingScreen의 duration-700과 같은 값
const SETTLE_FRAMES = 30; // 처음 그린 뒤 기다릴 프레임 수 (약 0.5초: 카메라가 캐릭터 뒤로 자리 잡는 시간)

// 3D 장면이 "실제로 다 그려졌는지" (Canvas 안의 SceneReady가 켠다)
const useSceneReady = create<{ ready: boolean }>(() => ({ ready: false }));

// Canvas 안, 공간·캐릭터와 같은 Suspense 안에 둔다.
// 이 컴포넌트가 화면에 올라왔다 = 같은 Suspense의 glb가 전부 장면에 올라왔다
export function SceneReady() {
  const { gl, scene, camera } = useThree();
  const compiled = useRef(false);
  const frames = useRef(0);

  // 1. 재질(셰이더)을 미리 컴파일해 둔다 (처음 그릴 때 멈칫하지 않게)
  useEffect(() => {
    let alive = true;
    gl.compileAsync(scene, camera)
      .catch(() => {})
      .then(() => {
        if (alive) compiled.current = true;
      });
    return () => {
      alive = false;
      useSceneReady.setState({ ready: false });
    };
  }, [gl, scene, camera]);

  // 2. 컴파일이 끝난 뒤 몇 프레임 더 그리고 나서 준비 완료
  useFrame(() => {
    if (!compiled.current || useSceneReady.getState().ready) return;
    frames.current += 1;
    if (frames.current >= SETTLE_FRAMES) useSceneReady.setState({ ready: true });
  });

  return null;
}

// 라운지를 덮고 있다가, 장면이 다 그려지면 서서히 걷힌다
export function LoungeLoader() {
  const { progress, errors } = useProgress();
  const ready = useSceneReady((s) => s.ready);
  // 못 받은 파일이 있으면 그 Suspense는 안 풀리므로, 갇히지 않게 끝낸다
  const done = ready || errors.length > 0;

  // 다 사라진 뒤에는 화면에서 뺀다
  const [gone, setGone] = useState(false);
  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(() => setGone(true), FADE_MS);
    return () => clearTimeout(timer);
  }, [done]);

  if (gone) return null;
  // 다운로드가 100%여도 장면이 준비될 때까지는 95%에서 기다린다
  return <LoadingScreen progress={done ? 100 : Math.min(progress, 95)} hidden={done} />;
}
