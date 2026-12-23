// 물방울 캐릭터(분홍 → 하늘색, 손 흔드는 아이)를 코드로 만들어 .glb로 굽는다
// 실행: node scripts/droplet-glb.mjs  →  public/models/droplet.glb
// - 모양: 회전체(lathe)로 물방울 몸통을 만들고 끝을 살짝 오른쪽으로 휘게 한다. 색은 정점색 그라데이션
// - 동작: Player/갤러리와 같은 이름의 클립(idle, walk, wave, dance, sit, jump)을 넣는다
import { writeFileSync } from "node:fs";
import * as THREE from "three";
import { GLTFExporter } from "three/examples/jsm/exporters/GLTFExporter.js";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// node에는 FileReader가 없어서 GLTFExporter가 쓰는 만큼만 채운다
globalThis.FileReader ??= class {
  readAsArrayBuffer(blob) {
    blob.arrayBuffer().then((b) => {
      this.result = b;
      this.onloadend?.();
    });
  }
  readAsDataURL(blob) {
    blob.arrayBuffer().then((b) => {
      this.result = `data:${blob.type || "application/octet-stream"};base64,${Buffer.from(b).toString("base64")}`;
      this.onloadend?.();
    });
  }
};

const OUT = new URL("../public/models/droplet.glb", import.meta.url);

// ── 치수 (m) ──
const H = 1.05; // 몸통 높이
const R = 0.43; // 몸통 가장 넓은 반지름
const C = 0.36; // 가장 넓은 곳의 높이
const BEND = 0.26; // 꼭지가 옆으로 휘는 정도
const BODY_Y = 0.13; // 몸통 바닥 높이 (다리가 아래를 받친다)
const LEG_Y = 0.18;

const PINK = new THREE.Color("#f6b2c0");
const BLUE = new THREE.Color("#8fd0ec");

// 높이 y에서 몸통 반지름: 아래는 타원, 위는 cos^1.5로 뾰족하게
function radiusAt(y) {
  if (y <= C) return R * Math.sqrt(Math.max(0, 1 - ((C - y) / C) ** 2));
  const u = (y - C) / (H - C);
  return R * Math.cos((u * Math.PI) / 2) ** 1.5;
}
const bendAt = (y) => (y <= C ? 0 : BEND * ((y - C) / (H - C)) ** 2.5);

function bodyGeometry() {
  const pts = [];
  const N = 64;
  for (let i = 0; i <= N; i++) {
    const y = (i / N) * H;
    pts.push(new THREE.Vector2(Math.max(radiusAt(y), i === 0 || i === N ? 0 : 1e-4), y));
  }
  let g = new THREE.LatheGeometry(pts, 64);
  g.deleteAttribute("uv");
  g.deleteAttribute("normal");
  g = mergeVertices(g); // 이음새 없애서 매끈하게

  const pos = g.attributes.position;
  const colors = [];
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    pos.setX(i, pos.getX(i) + bendAt(y));
    const t = THREE.MathUtils.smoothstep(y / H, 0.55, 0.8);
    c.lerpColors(PINK, BLUE, t);
    colors.push(c.r, c.g, c.b);
  }
  g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}

const glossy = (color, extra = {}) =>
  new THREE.MeshPhysicalMaterial({ color, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.08, ...extra });

const M = {
  body: glossy("#ffffff", { vertexColors: true, name: "body" }),
  limb: glossy(PINK.clone(), { name: "limb" }),
  eye: glossy("#121214", { roughness: 0.1, name: "eye" }),
  shine: new THREE.MeshBasicMaterial({ color: "#ffffff", name: "shine" }),
  mouth: new THREE.MeshStandardMaterial({ color: "#151515", roughness: 0.4, name: "mouth" }),
  cheek: new THREE.MeshStandardMaterial({ color: "#f4a3ae", roughness: 0.7, name: "cheek" }),
};

// 몸통 앞면(+z) 위의 점과 바깥 방향
function onFront(x, y, inset = 0) {
  const r = radiusAt(y);
  const z = Math.sqrt(Math.max(0, r * r - x * x));
  const n = new THREE.Vector3(x, (C - y) * -0.35, z).normalize();
  return { p: new THREE.Vector3(x, y, z).addScaledVector(n, -inset), n };
}
function stick(mesh, x, y, inset) {
  const { p, n } = onFront(x, y, inset);
  mesh.position.copy(p);
  mesh.lookAt(p.clone().add(n));
  return mesh;
}

function buildDroplet() {
  const root = new THREE.Group();
  root.name = "droplet";

  const body = new THREE.Group();
  body.name = "body";
  body.position.y = BODY_Y;
  root.add(body);

  const shell = new THREE.Mesh(bodyGeometry(), M.body);
  shell.name = "shell";
  body.add(shell);

  // 눈: 납작한 검은 알 + 하얀 반짝이 두 개
  for (const side of [-1, 1]) {
    const eye = new THREE.Group();
    eye.name = side < 0 ? "eye_r" : "eye_l";
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.056, 32, 16), M.eye);
    ball.scale.set(1, 1.18, 0.55);
    eye.add(ball);
    const big = new THREE.Mesh(new THREE.SphereGeometry(0.016, 16, 8), M.shine);
    big.position.set(0.018, 0.028, 0.026);
    big.scale.z = 0.4;
    const small = new THREE.Mesh(new THREE.SphereGeometry(0.008, 12, 6), M.shine);
    small.position.set(-0.02, -0.026, 0.026);
    small.scale.z = 0.4;
    eye.add(big, small);
    body.add(stick(eye, side * 0.175, 0.38, 0.012));

    // 볼터치
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.05, 24, 12), M.cheek);
    cheek.name = side < 0 ? "cheek_r" : "cheek_l";
    cheek.scale.set(1.15, 0.85, 0.12);
    body.add(stick(cheek, side * 0.27, 0.3, 0.002));
  }

  // 입: 아래로 휜 짧은 호
  const arc = 0.75 * Math.PI;
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.009, 10, 32, arc), M.mouth);
  mouth.geometry.rotateZ(-Math.PI / 2 - arc / 2);
  mouth.geometry.translate(0, 0.045, 0);
  mouth.name = "mouth";
  body.add(stick(mouth, 0, 0.31, 0.004));

  // 팔: 어깨를 축으로 매달린 짧은 캡슐 (몸통 안에 붙어서 같이 움직인다)
  const arms = [-1, 1].map((side) => {
    const g = new THREE.CapsuleGeometry(0.07, 0.13, 8, 16);
    g.translate(0, -0.065, 0);
    const pivot = new THREE.Group();
    pivot.name = side < 0 ? "arm_r" : "arm_l";
    pivot.position.set(side * (radiusAt(0.33) - 0.03), 0.33, 0.02);
    const mesh = new THREE.Mesh(g, M.limb);
    mesh.name = `${pivot.name}_mesh`;
    pivot.add(mesh);
    body.add(pivot);
    return pivot;
  });

  // 다리: 몸통 밑에 짧고 통통하게
  const legs = [-1, 1].map((side) => {
    const g = new THREE.CapsuleGeometry(0.085, 0.1, 8, 16);
    g.translate(0, -0.05, 0);
    const pivot = new THREE.Group();
    pivot.name = side < 0 ? "leg_r" : "leg_l";
    pivot.position.set(side * 0.13, LEG_Y, 0);
    const mesh = new THREE.Mesh(g, M.limb);
    mesh.name = `${pivot.name}_mesh`;
    pivot.add(mesh);
    root.add(pivot);
    return pivot;
  });

  return { root, body, arms, legs };
}

// ── 동작 ──
const REST = 0.35; // 팔이 몸에서 벌어진 각도
function pose(rig, mode, t) {
  const { body, arms, legs } = rig;
  const [armR, armL] = arms; // armR = -x(화면 왼쪽), armL = +x(화면 오른쪽)
  body.position.set(0, BODY_Y, 0);
  body.rotation.set(0, 0, 0);
  body.scale.set(1, 1, 1);
  armR.rotation.set(0, 0, -REST);
  armL.rotation.set(0, 0, REST);
  legs.forEach((l, i) => {
    l.position.set((i ? 1 : -1) * 0.13, LEG_Y, 0);
    l.rotation.set(0, 0, 0);
  });

  if (mode === "idle") {
    const s = Math.sin(t * 0.8 * 2);
    body.scale.set(1 - 0.012 * s, 1 + 0.02 * s, 1 - 0.012 * s);
    armR.rotation.z = -REST - 0.06 * s;
    armL.rotation.z = REST + 0.06 * s;
  } else if (mode === "walk") {
    const s = Math.sin(t * 8);
    legs[0].rotation.x = 0.6 * s;
    legs[1].rotation.x = -0.6 * s;
    armR.rotation.x = -0.6 * s;
    armL.rotation.x = 0.6 * s;
    body.position.y += 0.03 * Math.abs(Math.sin(t * 8));
    body.rotation.z = 0.05 * s;
  } else if (mode === "wave") {
    armL.rotation.z = 2.5 + 0.4 * Math.sin(t * 9);
    body.rotation.z = -0.06 + 0.02 * Math.sin(t * 3);
  } else if (mode === "dance") {
    const w = t * 4 * Math.PI;
    const s = Math.sin(w);
    body.rotation.z = 0.15 * s;
    body.position.y += 0.05 * Math.abs(Math.cos(w));
    body.scale.set(1 + 0.03 * Math.abs(s), 1 - 0.03 * Math.abs(s), 1);
    armR.rotation.z = -1.6 - 0.6 * s;
    armL.rotation.z = 1.6 - 0.6 * s;
    legs[0].rotation.z = 0.15 * Math.max(0, s);
    legs[1].rotation.z = 0.15 * Math.min(0, s);
  } else if (mode === "jump") {
    armR.rotation.z = -1.3;
    armL.rotation.z = 1.3;
    legs[0].rotation.x = 0.35;
    legs[1].rotation.x = -0.25;
    body.scale.set(0.97, 1.04, 0.97);
  } else if (mode === "sit") {
    const drop = -0.12;
    body.position.y += drop;
    body.scale.set(1.02, 0.97, 1.02);
    legs.forEach((l) => {
      l.position.y += drop;
      l.position.z = 0.05;
      l.rotation.x = -1.4;
    });
    armR.rotation.z = -0.2;
    armL.rotation.z = 0.2;
  }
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

const rig = buildDroplet();
const moving = [rig.body, ...rig.arms, ...rig.legs];

const clips = CLIPS.map(({ mode, duration }) => {
  const frames = Math.max(1, Math.round(duration * FPS));
  const times = [];
  const pos = moving.map(() => []);
  const rot = moving.map(() => []);
  const scl = moving.map(() => []);
  for (let i = 0; i <= frames; i++) {
    const t = (i / frames) * duration;
    pose(rig, mode, t);
    times.push(t);
    moving.forEach((o, k) => {
      pos[k].push(...o.position.toArray());
      rot[k].push(...o.quaternion.toArray());
      scl[k].push(...o.scale.toArray());
    });
  }
  const tracks = moving.flatMap((o, k) => [
    new THREE.VectorKeyframeTrack(`${o.name}.position`, times, pos[k]),
    new THREE.QuaternionKeyframeTrack(`${o.name}.quaternion`, times, rot[k]),
    new THREE.VectorKeyframeTrack(`${o.name}.scale`, times, scl[k]),
  ]);
  return new THREE.AnimationClip(mode, duration, tracks);
});

pose(rig, "idle", 0);
const glb = await new GLTFExporter().parseAsync(rig.root, { binary: true, animations: clips });
writeFileSync(OUT, Buffer.from(glb));
console.log(`wrote ${OUT.pathname} (${(glb.byteLength / 1024).toFixed(0)} KB)`);
