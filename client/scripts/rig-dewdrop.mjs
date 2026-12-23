// Dewdrop.glb에 리깅(부품 계층 + 애니메이션 클립)을 붙여 Dewdrop_rigged.glb로 저장한다
// 실행: node scripts/rig-dewdrop.mjs
// - 원본은 부품 9개가 루트 아래 나란히 있고 애니메이션이 없다
// - 몸통 그룹(body)을 만들어 몸·팔·눈·입을 그 아래로 옮기고, 발은 루트에 둔다
// - 텍스처/재질을 건드리지 않으려고 glTF JSON과 바이너리를 직접 고친다 (애니메이션 데이터는 바이너리 뒤에 덧붙임)
// - 동작 이름은 Player/갤러리와 같다: idle, walk, wave, dance, jump, sit
import { readFileSync, writeFileSync } from "node:fs";
import { Euler, Quaternion } from "three";

const SRC = new URL("../public/models/Dewdrop.glb", import.meta.url);
const OUT = new URL("../public/models/Dewdrop_rigged.glb", import.meta.url);

// ── glb 읽기 ──
const file = readFileSync(SRC);
const jsonLen = file.readUInt32LE(12);
const gltf = JSON.parse(file.subarray(20, 20 + jsonLen).toString());
const binStart = 20 + jsonLen;
const binLen = file.readUInt32LE(binStart);
const chunks = [file.subarray(binStart + 8, binStart + 8 + binLen)];
let binSize = binLen;

// 원본 노드 번호 → 알아보기 쉬운 이름 (left/right는 원본처럼 화면 기준: left = -x)
const NAMES = ["Dewdrop", "shell", "arm_left", "arm_right", "foot_left", "foot_right", "eye_left", "eye_right", "smile"];
const expected = ["Dewdrop", "Dewdrop", "Arm | relaxed", "Arm | wave", "Foot | left", "Foot | right", "Eye | left", "Eye | right", "Smile"];
gltf.nodes.forEach((n, i) => {
  if (!n.name.includes(expected[i])) throw new Error(`노드 ${i} 이름이 예상과 다름: ${n.name}`);
  n.name = NAMES[i];
});
const node = Object.fromEntries(gltf.nodes.map((n, i) => [n.name, i]));

// ── 계층: 루트 → body(몸통 바닥이 축) → 몸·팔·눈·입 / 루트 → 발 ──
const BODY_PIVOT = [0, 0.1, 0];
const bodyIdx = gltf.nodes.length;
const bodyChildren = ["shell", "arm_left", "arm_right", "eye_left", "eye_right", "smile"].map((k) => node[k]);
for (const i of bodyChildren) {
  const t = gltf.nodes[i].translation ?? [0, 0, 0];
  gltf.nodes[i].translation = t.map((v, k) => v - BODY_PIVOT[k]);
}
gltf.nodes.push({ name: "body", translation: BODY_PIVOT, children: bodyChildren });
node.body = bodyIdx;
gltf.nodes[0].children = [bodyIdx, node.foot_left, node.foot_right];

// 원본 자리 (애니메이션의 기준값)
const base = Object.fromEntries(
  Object.entries(node).map(([k, i]) => [k, [...(gltf.nodes[i].translation ?? [0, 0, 0])]]),
);

// 오른팔은 원본이 '손 흔드는' 모양이라, 왼팔(내린 팔)을 거울로 비춘 방향까지 돌려 내린 자세를 만든다
const meshBox = (name) => gltf.accessors[gltf.meshes[gltf.nodes[node[name]].mesh].primitives[0].attributes.POSITION];
const center = (a) => [0, 1].map((k) => (a.min[k] + a.max[k]) / 2);
const [lx, ly] = center(meshBox("arm_left"));
const [wx, wy] = center(meshBox("arm_right"));
const ARM_DOWN = Math.atan2(ly, -lx) - Math.atan2(wy, wx); // 오른팔을 내리는 z 회전

const quat = (x, y, z) => new Quaternion().setFromEuler(new Euler(x, y, z, "XYZ")).toArray();
// 팔: 먼저 z로 벌리고(옆), 그다음 x로 앞뒤 흔들기
const armQuat = (z, swing = 0) =>
  new Quaternion().setFromEuler(new Euler(swing, 0, 0)).multiply(new Quaternion().setFromEuler(new Euler(0, 0, z))).toArray();

// ── 자세: 동작과 시간을 받아 노드별 {t, r, s} ──
function pose(mode, t) {
  const p = {};
  for (const k of ["body", "arm_left", "arm_right", "foot_left", "foot_right", "eye_left", "eye_right"]) {
    p[k] = { t: [...base[k]], r: [0, 0, 0, 1], s: [1, 1, 1] };
  }
  p.arm_right.r = armQuat(ARM_DOWN);
  const { body, arm_left: aL, arm_right: aR, foot_left: fL, foot_right: fR } = p;

  if (mode === "idle") {
    const s = Math.sin(t * 1.6);
    body.s = [1 - 0.012 * s, 1 + 0.02 * s, 1 - 0.012 * s];
    aL.r = armQuat(-0.06 * s);
    aR.r = armQuat(ARM_DOWN + 0.06 * s);
    // 한 번 깜빡이기
    const blink = Math.max(0, 1 - Math.abs(t - 2.1) / 0.08);
    p.eye_left.s = p.eye_right.s = [1, 1 - 0.9 * blink, 1];
  } else if (mode === "walk") {
    const s = Math.sin(t * 8);
    fL.r = quat(0.6 * s, 0, 0);
    fR.r = quat(-0.6 * s, 0, 0);
    aL.r = armQuat(0, -0.6 * s);
    aR.r = armQuat(ARM_DOWN, 0.6 * s);
    body.t[1] += 0.025 * Math.abs(s);
    body.r = quat(0, 0, 0.05 * s);
  } else if (mode === "wave") {
    aR.r = armQuat(0.35 * Math.sin(t * 9)); // 0 = 원본의 손 든 자세
    body.r = quat(0, 0, -0.06 + 0.02 * Math.sin(t * 3));
  } else if (mode === "dance") {
    const w = t * 4 * Math.PI;
    const s = Math.sin(w);
    body.r = quat(0, 0, 0.15 * s);
    body.t[1] += 0.04 * Math.abs(Math.cos(w));
    body.s = [1 + 0.03 * Math.abs(s), 1 - 0.03 * Math.abs(s), 1];
    aL.r = armQuat(-1.4 - 0.5 * s);
    aR.r = armQuat(0.2 - 0.5 * s);
    fL.r = quat(0, 0, 0.15 * Math.max(0, s));
    fR.r = quat(0, 0, 0.15 * Math.min(0, s));
  } else if (mode === "jump") {
    aL.r = armQuat(-1.3);
    aR.r = armQuat(0.1);
    fL.r = quat(0.35, 0, 0);
    fR.r = quat(-0.25, 0, 0);
    body.s = [0.97, 1.04, 0.97];
  } else if (mode === "sit") {
    const drop = -0.12;
    body.t[1] += drop;
    body.s = [1.02, 0.97, 1.02];
    for (const f of [fL, fR]) {
      f.t[1] += drop;
      f.t[2] += 0.05;
      f.r = quat(-1.4, 0, 0);
    }
    aL.r = armQuat(0.15);
    aR.r = armQuat(ARM_DOWN - 0.15);
  }
  return p;
}

// ── 바이너리에 float 배열 덧붙이기 ──
function addAccessor(values, type, minMax = false) {
  const data = Buffer.from(new Float32Array(values).buffer);
  gltf.bufferViews.push({ buffer: 0, byteOffset: binSize, byteLength: data.length });
  chunks.push(data);
  binSize += data.length;
  const size = { SCALAR: 1, VEC3: 3, VEC4: 4 }[type];
  const acc = { bufferView: gltf.bufferViews.length - 1, componentType: 5126, count: values.length / size, type };
  if (minMax) {
    acc.min = [Math.min(...values)];
    acc.max = [Math.max(...values)];
  }
  gltf.accessors.push(acc);
  return gltf.accessors.length - 1;
}
// 원래 바이너리 끝을 4바이트에 맞춘다
if (binSize % 4) {
  const pad = 4 - (binSize % 4);
  chunks.push(Buffer.alloc(pad));
  binSize += pad;
}

const FPS = 30;
const CLIPS = [
  { mode: "idle", duration: Math.PI / 0.8 },
  { mode: "walk", duration: (2 * Math.PI) / 8 },
  { mode: "wave", duration: (2 * Math.PI) / 3 },
  { mode: "dance", duration: 0.5 },
  { mode: "jump", duration: 1 },
  { mode: "sit", duration: 1 },
];
const ANIMATED = ["body", "arm_left", "arm_right", "foot_left", "foot_right", "eye_left", "eye_right"];

gltf.animations = CLIPS.map(({ mode, duration }) => {
  const frames = Math.max(1, Math.round(duration * FPS));
  const times = [];
  const data = Object.fromEntries(ANIMATED.map((k) => [k, { t: [], r: [], s: [] }]));
  for (let i = 0; i <= frames; i++) {
    const t = (i / frames) * duration;
    times.push(t);
    const p = pose(mode, t);
    for (const k of ANIMATED) for (const c of ["t", "r", "s"]) data[k][c].push(...p[k][c]);
  }
  const input = addAccessor(times, "SCALAR", true);
  const samplers = [];
  const channels = [];
  for (const k of ANIMATED) {
    for (const [c, path, type] of [["t", "translation", "VEC3"], ["r", "rotation", "VEC4"], ["s", "scale", "VEC3"]]) {
      samplers.push({ input, output: addAccessor(data[k][c], type), interpolation: "LINEAR" });
      channels.push({ sampler: samplers.length - 1, target: { node: node[k], path } });
    }
  }
  return { name: mode, samplers, channels };
});

// 파일에 저장되는 기본 자세 = idle 첫 프레임 (오른팔 내린 상태)
const rest = pose("idle", 0);
for (const k of ANIMATED) {
  Object.assign(gltf.nodes[node[k]], { translation: rest[k].t, rotation: rest[k].r, scale: rest[k].s });
}

// ── glb 쓰기 ──
gltf.buffers[0].byteLength = binSize;
gltf.asset.generator += " + gu-lounge rig";
let json = Buffer.from(JSON.stringify(gltf));
if (json.length % 4) json = Buffer.concat([json, Buffer.alloc(4 - (json.length % 4), 0x20)]);
const bin = Buffer.concat(chunks);
const header = Buffer.alloc(12);
header.writeUInt32LE(0x46546c67, 0);
header.writeUInt32LE(2, 4);
header.writeUInt32LE(12 + 8 + json.length + 8 + bin.length, 8);
const chunkHead = (len, type) => {
  const b = Buffer.alloc(8);
  b.writeUInt32LE(len, 0);
  b.writeUInt32LE(type, 4);
  return b;
};
writeFileSync(OUT, Buffer.concat([header, chunkHead(json.length, 0x4e4f534a), json, chunkHead(bin.length, 0x004e4942), bin]));
console.log(`wrote ${OUT.pathname} (${(binSize / 1024).toFixed(0)} KB bin, clips: ${CLIPS.map((c) => c.mode).join(", ")})`);
