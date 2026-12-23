// 확인용: 코드로 그린 피치코드 캐릭터를 .glb 파일로 굽는다
// - 모양: buildAvatar가 만든 도형들을 그대로 내보낸다
// - 동작: poseAvatar를 시간마다 돌려 팔·다리·머리·몸의 위치/회전을 기록해 애니메이션 클립으로 만든다
// - 앉을 때 보였다 숨는 치마는 glb에 '보이기'가 없어서 크기 0/1로 대신한다
import {
  AnimationClip,
  QuaternionKeyframeTrack,
  Vector3,
  VectorKeyframeTrack,
  type KeyframeTrack,
  type Object3D,
} from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { buildAvatar, poseAvatar } from "./avatar-parts.js";
import { lookFor } from "./characters.js";

const FPS = 30;
// 동작마다 한 바퀴 도는 시간 (poseAvatar 안의 sin 주기에 맞춰 끊김 없이 반복되게)
const CLIPS = [
  { mode: "idle", duration: (2 * Math.PI) / 0.8 }, // sin(t * 0.8)
  { mode: "walk", duration: (2 * Math.PI) / 8 }, // sin(t * 8)
  { mode: "wave", duration: (2 * Math.PI) / 3 }, // sin(t * 9), sin(t * 3)
  { mode: "dance", duration: 0.5 }, // sin(t * 4π)
  { mode: "sit", duration: 1 }, // 가만히
];

type Rig = {
  legs: Object3D[];
  arms: Object3D[];
  head: Object3D;
  body: Object3D;
  skirt?: Object3D;
};

export async function avatarToGlb(id: string): Promise<ArrayBuffer> {
  const avatar: Object3D = buildAvatar(lookFor(id));
  avatar.name = id;
  const rig = avatar.userData.rig as Rig;

  // 애니메이션은 이름으로 부품을 찾으니 모든 부품에 겹치지 않는 이름을 붙인다
  let n = 0;
  avatar.traverse((o) => {
    if (o !== avatar) o.name = `${o.name || "part"}_${n++}`;
  });

  // 움직이는 부품, 보였다 숨는 부품
  const moving = [...rig.legs, ...rig.arms, rig.head, rig.body];
  const mic = rig.arms[0].userData.mic as Object3D | undefined;
  if (mic) moving.push(mic);
  const toggled = rig.skirt ? [...rig.skirt.children] : [];
  const baseScale = new Map(toggled.map((o) => [o, o.scale.clone()]));

  // 동작마다 프레임을 돌며 기록
  const clips = CLIPS.map(({ mode, duration }) => {
    const frames = Math.max(1, Math.round(duration * FPS));
    const times: number[] = [];
    const pos = moving.map(() => [] as number[]);
    const rot = moving.map(() => [] as number[]);
    const scl = toggled.map(() => [] as number[]);

    for (let i = 0; i <= frames; i++) {
      const t = (i / frames) * duration;
      poseAvatar(avatar, mode, t);
      times.push(t);
      moving.forEach((o, k) => {
        pos[k].push(o.position.x, o.position.y, o.position.z);
        rot[k].push(o.quaternion.x, o.quaternion.y, o.quaternion.z, o.quaternion.w);
      });
      toggled.forEach((o, k) => {
        const s = o.visible ? baseScale.get(o)! : new Vector3();
        scl[k].push(s.x, s.y, s.z);
      });
    }

    const tracks: KeyframeTrack[] = [];
    moving.forEach((o, k) => {
      tracks.push(new VectorKeyframeTrack(`${o.name}.position`, times, pos[k]));
      tracks.push(new QuaternionKeyframeTrack(`${o.name}.quaternion`, times, rot[k]));
    });
    toggled.forEach((o, k) => {
      tracks.push(new VectorKeyframeTrack(`${o.name}.scale`, times, scl[k]));
    });
    return new AnimationClip(mode, duration, tracks);
  });

  // 파일에 저장될 기본 자세: 서 있기. 숨은 치마는 '보이지만 크기 0'으로 바꿔 둔다
  poseAvatar(avatar, "idle", 0);
  for (const o of toggled) {
    if (!o.visible) o.scale.set(0, 0, 0);
    o.visible = true;
  }

  // 부품끼리 서로를 가리키는 메모(userData)는 파일에 못 담으니 비운다
  avatar.traverse((o) => {
    o.userData = {};
  });

  const glb = await new GLTFExporter().parseAsync(avatar, { binary: true, animations: clips });
  return glb as ArrayBuffer;
}
