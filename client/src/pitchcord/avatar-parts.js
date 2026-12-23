// 참고용: records.pitchcord.com/src/avatar-parts.js 원본 그대로 (2026-12-21 받음, 수정하지 않음)
// 캐릭터 (2~2.5등신: 머리 크고 몸 작게, 팔다리 있음) + 꾸미기 파츠
// look = { body, skin, pants, shoes, hair, hairColor, hat, hatColor, glasses, ears, shirt, accessory, headphones }
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const m = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: o.rough ?? 0.75, metalness: o.metal ?? 0 });

export const HEAD_R = 0.44;     // 머리 반지름 (키의 절반쯤, 몸보다 넓게)
export const HEAD_Y = 1.06;     // 머리 중심 높이
const HIP_Y = 0.3, SHOULDER_Y = 0.62;

// 팔·다리: 관절(어깨·엉덩이)을 축으로 돌릴 수 있게 그룹으로 만든다
function limb(len, r, mat, endMat, endR) {
  const pivot = new THREE.Group();
  const seg = new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 8, 16), mat);
  seg.position.y = -len / 2 - r * 0.3;
  pivot.add(seg);
  if (endMat) {
    const end = new THREE.Mesh(new THREE.SphereGeometry(endR, 20, 16), endMat);
    end.position.y = -len - r * 0.6;
    pivot.add(end);
    pivot.userData.end = end;
  }
  return pivot;
}

function softWave(geo, amp, freq) {
  const p = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = v.clone().normalize();
    const w = Math.sin(v.x * freq) * Math.sin(v.y * freq * 0.9 + 1.3) * Math.sin(v.z * freq * 1.1 + 2.1);
    v.addScaledVector(n, w * amp);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

// 머리카락 한 덩어리: 앞(얼굴)은 frontEnd까지, 옆·뒤는 backEnd까지 내려오고 끝선에 물결을 준다.
// theta: 정수리에서 아래로 내려오는 각도(0~π), phi: 머리 둘레 각도 (π/2가 얼굴 앞)
// 가는 머리 가닥: 구면 위의 좁은 띠 (아래로 갈수록 가늘어진다). phi π/2 = 얼굴 정면
function hairStrip(radius, { phiC, phiW, th0, th1, taper = 0.7, bend = 0, lift = 0, wave = 0 }, mat) {
  const geo = new THREE.SphereGeometry(radius, 6, 16, phiC - phiW / 2, phiW, th0, th1 - th0);
  const p = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const th = Math.acos(THREE.MathUtils.clamp(v.y / radius, -1, 1));
    const ph = Math.atan2(v.z, -v.x);
    const t = (th - th0) / (th1 - th0);
    const ph2 = phiC + (ph - phiC) * (1 - taper * t) + bend * t * t + wave * Math.sin(t * Math.PI * 1.5); // 끝으로 갈수록 가늘게, S자로 휘게
    const sn = Math.sin(th);
    const rr = radius + lift * t * t; // 아래로 갈수록 얼굴에서 살짝 떨어진다
    p.setXYZ(i, -rr * Math.cos(ph2) * sn, rr * Math.cos(th), rr * Math.sin(ph2) * sn);
  }
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, mat);
}

// 묶은 머리 다발: 묶은 곳은 가늘고, 아래로 부풀었다가 끝이 뾰족해지는 매끈한 한 덩어리 (bend: 끝으로 갈수록 +z로 휜다)
function tailGeo(L, R0, bend = 0) {
  const pts = [];
  const N = 28;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const r = R0 * (0.45 + 0.55 * Math.sin((Math.PI / 2) * Math.min(t / 0.32, 1))) * Math.sqrt(Math.max(0, 1 - t ** 3)); // 끝은 둥글게
    pts.push(new THREE.Vector2(Math.max(r, 0.0005), -t * L));
  }
  const geo = new THREE.LatheGeometry(pts, 28);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = -p.getY(i) / L;
    p.setZ(i, p.getZ(i) + bend * L * t * t);
  }
  geo.computeVertexNormals();
  return geo;
}

// 반짝이(스팽글) 소재
function glitterMat(base, sparkle = '#ffffff') {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, 128, 128);
  let seed = 3;
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  for (let i = 0; i < 520; i++) {
    const b = new THREE.Color(base).lerp(new THREE.Color(sparkle), 0.25 + rnd() * 0.75);
    g.fillStyle = `#${b.getHexString()}`;
    g.beginPath(); g.arc(rnd() * 128, rnd() * 128, 1 + rnd() * 1.6, 0, Math.PI * 2); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 2);
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.3, metalness: 0.55, side: THREE.DoubleSide });
}
// 트위드: 여러 색 실이 섞인 짧은 결 + 군데군데 반짝이
function tweedMat(base, threads = ['#ffffff', '#f7c6d6', '#d98aa6', '#fff2b0']) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, 128, 128);
  let seed = 11;
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  g.lineWidth = 1.6;
  for (let i = 0; i < 420; i++) {
    g.strokeStyle = threads[i % threads.length];
    const x = rnd() * 128, y = rnd() * 128, a = rnd() < 0.5 ? 0.6 : -0.6;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 4, y + Math.sin(a) * 4); g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 2);
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.75, metalness: 0.08, side: THREE.DoubleSide });
}
const fabricMat = (kind, color) => kind === 'glitter' ? glitterMat(color) : kind === 'tweed' ? tweedMat(color) : null;

// 굵은 웨이브 다발: 위는 통통, 끝은 둥글게 가늘어지며 옆으로 S자로 굽이친다 (local -y 아래, +z 바깥)
function waveLockGeo(L, R0, amp, phase = 0) {
  const pts = [];
  const N = 30;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const r = R0 * (0.75 + 0.25 * Math.sin(Math.PI * Math.min(1, t * 1.4))) * Math.sqrt(Math.max(0, 1 - t ** 3));
    pts.push(new THREE.Vector2(Math.max(r, 0.0005), -t * L));
  }
  const geo = new THREE.LatheGeometry(pts, 24);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = -p.getY(i) / L;
    p.setX(i, p.getX(i) + amp * Math.sin(t * Math.PI * 2.4 + phase) * Math.min(1, t * 3)); // S자
    p.setZ(i, p.getZ(i) + 0.06 * L * t * t);                                                  // 끝이 살짝 바깥으로
  }
  geo.computeVertexNormals();
  return geo;
}

// ---------- 기타 ----------
// 일렉기타: 양쪽 뿔처럼 파인 몸통 + 흰 픽가드 + 픽업 2개 + 노브 + 메이플 넥 + 검정 헤드 (앞면 = +z)
function makeElectricGuitar(color) {
  const G = new THREE.Group();
  const sh = new THREE.Shape();
  sh.moveTo(0, -0.2);
  sh.bezierCurveTo(0.12, -0.2, 0.17, -0.15, 0.16, -0.05);
  sh.bezierCurveTo(0.155, 0.02, 0.1, 0.03, 0.11, 0.08);
  sh.bezierCurveTo(0.12, 0.13, 0.14, 0.18, 0.115, 0.2);
  sh.bezierCurveTo(0.085, 0.22, 0.06, 0.14, 0.03, 0.12);
  sh.lineTo(-0.03, 0.12);
  sh.bezierCurveTo(-0.055, 0.13, -0.07, 0.17, -0.095, 0.17);
  sh.bezierCurveTo(-0.13, 0.17, -0.13, 0.1, -0.11, 0.07);
  sh.bezierCurveTo(-0.095, 0.03, -0.155, 0.02, -0.16, -0.05);
  sh.bezierCurveTo(-0.17, -0.15, -0.12, -0.2, 0, -0.2);
  const D = 0.045;
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: D, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 3, curveSegments: 24 }),
    new THREE.MeshStandardMaterial({ color, roughness: 0.25, metalness: 0.05 }));
  G.add(body);
  const top = D + 0.009;
  // 픽가드
  const pg = new THREE.Shape();
  pg.moveTo(-0.02, 0.11);
  pg.bezierCurveTo(-0.06, 0.1, -0.1, 0.04, -0.12, -0.04);
  pg.bezierCurveTo(-0.12, -0.11, -0.06, -0.13, 0.0, -0.12);
  pg.bezierCurveTo(0.05, -0.11, 0.08, -0.05, 0.075, 0.0);
  pg.bezierCurveTo(0.07, 0.05, 0.03, 0.1, -0.02, 0.11);
  const pick = new THREE.Mesh(new THREE.ShapeGeometry(pg, 20), m('#f4f1ea', { rough: 0.4 }));
  pick.position.z = top + 0.001;
  G.add(pick);
  const dark = m('#1a1a1a', { rough: 0.4 });
  for (const y of [0.06, -0.02]) {
    const pu = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.022, 0.01), dark);
    pu.position.set(0, y, top + 0.005);
    G.add(pu);
  }
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.02, 0.012), m('#c9c9cf', { metal: 0.8, rough: 0.3 }));
  bridge.position.set(0, -0.09, top + 0.006);
  G.add(bridge);
  for (const [x, y] of [[0.07, -0.08], [0.085, -0.12], [0.06, -0.14]]) {
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.015, 12), m('#f4f1ea'));
    knob.rotation.x = Math.PI / 2;
    knob.position.set(x, y, top + 0.007);
    G.add(knob);
  }
  addNeck(G, 0.12, 0.4, D / 2 + 0.004, '#e3c58f', '#3a2216', '#1a1a1a');
  return G;
}
// 어쿠스틱 기타: 허리가 잘록한 8자 몸통 + 울림구멍 + 테두리 + 브리지 + 넥 + 헤드 (앞면 = +z)
function makeAcousticGuitar() {
  const G = new THREE.Group();
  const sh = new THREE.Shape();
  sh.moveTo(0, -0.24);
  sh.bezierCurveTo(0.14, -0.24, 0.19, -0.14, 0.18, -0.04);
  sh.bezierCurveTo(0.175, 0.03, 0.1, 0.05, 0.105, 0.11);
  sh.bezierCurveTo(0.11, 0.18, 0.15, 0.22, 0.12, 0.27);
  sh.bezierCurveTo(0.09, 0.31, 0.04, 0.3, 0, 0.3);
  sh.bezierCurveTo(-0.04, 0.3, -0.09, 0.31, -0.12, 0.27);
  sh.bezierCurveTo(-0.15, 0.22, -0.11, 0.18, -0.105, 0.11);
  sh.bezierCurveTo(-0.1, 0.05, -0.175, 0.03, -0.18, -0.04);
  sh.bezierCurveTo(-0.19, -0.14, -0.14, -0.24, 0, -0.24);
  const D = 0.08;
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: D, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 3, curveSegments: 24 }),
    [m('#e0b27a', { rough: 0.45 }), m('#8a5a2e', { rough: 0.5 })]); // 앞판은 밝은 나무, 옆판은 짙은 나무
  G.add(body);
  const top = D + 0.009;
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.05, 28), m('#1e130b'));
  hole.position.set(0, 0.11, top + 0.001);
  G.add(hole);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.058, 0.07, 32), m('#5a3a22'));
  ring.position.set(0, 0.11, top + 0.001);
  G.add(ring);
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.025, 0.012), m('#3a2216'));
  bridge.position.set(0, -0.11, top + 0.006);
  G.add(bridge);
  addNeck(G, 0.3, 0.36, D / 2 + 0.004, '#6b4428', '#2a1a10', '#4a2e1a');
  return G;
}
// 넥(지판 포함) + 헤드 + 줄감개
function addNeck(G, y0, len, z, neckCol, boardCol, headCol) {
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.045, len, 0.028), m(neckCol, { rough: 0.5 }));
  neck.position.set(0, y0 + len / 2, z);
  G.add(neck);
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.04, len, 0.006), m(boardCol, { rough: 0.6 }));
  board.position.set(0, y0 + len / 2, z + 0.017);
  G.add(board);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.12, 0.022), m(headCol, { rough: 0.4 }));
  head.position.set(0, y0 + len + 0.06, z);
  G.add(head);
  for (let k = 0; k < 3; k++) for (const sx of [-1, 1]) {
    const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.03, 8), m('#c9c9cf', { metal: 0.8, rough: 0.3 }));
    peg.rotation.z = Math.PI / 2;
    peg.position.set(sx * 0.045, y0 + len + 0.025 + k * 0.035, z);
    G.add(peg);
  }
}

// 징: 원통 둘레에 바깥을 향한 작은 피라미드 징을 줄지어 박는다
function studRing(parent, { r, y, count, size = 0.013, mat }) {
  for (let k = 0; k < count; k++) {
    const a = (k / count) * Math.PI * 2;
    const st = new THREE.Mesh(new THREE.ConeGeometry(size, size * 1.1, 4), mat);
    st.position.set(Math.sin(a) * r, y, Math.cos(a) * r);
    st.lookAt(Math.sin(a) * r * 2, y, Math.cos(a) * r * 2);
    st.rotateX(Math.PI / 2); // 뾰족한 끝이 바깥으로
    parent.add(st);
  }
}

// 떼어 낸 부품(아바타·에어팟·케이스 등)을 그래픽 메모리에서 치운다.
// 여럿이 같이 쓰는 재질·그림(userData.shared)은 건드리지 않는다 (치우면 다음 화면에서 다시 올리느라 멈칫한다)
export function disposeParts(root) {
  const mats = new Set(), texs = new Set();
  root.traverse((o) => {
    if (o.geometry && !o.isSprite && !o.geometry.userData?.shared) o.geometry.dispose();
    for (const m of [o.material, o.userData.fadeMats, o.userData.fadeOrig].flat()) {
      if (!m || m.userData?.shared) continue;
      mats.add(m);
      if (m.map && !m.map.userData?.shared) texs.add(m.map);
    }
  });
  mats.forEach((m) => m.dispose());
  texs.forEach((t) => t.dispose());
}

// 머리카락 격자 촘촘함 (1 = 원래대로). withHairLod로 잠깐 낮춰 '멀리서 보이는 가벼운 머리'를 만든다
let HAIR_LOD = 1;
export function withHairLod(k, fn) {
  const prev = HAIR_LOD;
  HAIR_LOD = k;
  try { return fn(); } finally { HAIR_LOD = prev; }
}
// 머리 격자 크기: hairShell과 solidShell(끝단 잇는 면)이 반드시 같은 값을 써야 한다 (다르면 없는 꼭짓점을 가리켜 머리가 깨진다)
function hairSegs(segs) {
  const [w, h] = segs || [72, 64];
  return HAIR_LOD >= 1 ? [w, h] : [Math.max(24, Math.round(w * HAIR_LOD / 4) * 4), Math.max(16, Math.round(h * HAIR_LOD / 2) * 2)];
}

function hairShell(radius, { softTop = 0, frontEnd = 0.38, backEnd = 0.62, wave = 0, waves = 7, bump = 0, bumpFreq = 20, endFn = null, symmetric = false, drop = 0, curtainWave = 0, noBlend = false, flare = 0.06, puff = 0, curl = 0, curlFreq = 34, curlTop = 1, lumps = 0, edgeWave = 0, curlSize = 0.09, segs = null, locks = 0, curlJitter = 0, forward = 0, volume = 0, hug = 0, cCurl = 0, cCurlMax = 0.85, cCurlFade = null, tuck = 0, tuckD = Math.PI * 0.3, bulge = 0, grooves = 0, insetFn = null, taper = 0, edgeLean = 0, edgeTuck = null, edgeWrap = null, waveEdge = null, flowEdge = false, softTips = 0 } = {}) {
  // drop > 0이면 긴 머리: 옆·뒤는 머리 적도(가장 넓은 곳)에서 아래로 drop만큼 곧게 떨어진다 (한 덩어리)
  const longEnd = drop ? 0.5 + drop / (Math.PI * radius) : backEnd;   // π 단위 '길이 각도'
  const maxEnd = Math.max(longEnd, backEnd) + Math.abs(wave) + (flowEdge ? 0.07 : 0.02);
  // 멀리 있는 방문자용 가벼운 머리(HAIR_LOD < 1): 같은 모양을 더 성긴 격자로 만든다 (가로는 4의 배수: 아래 얼굴 옆 열 계산이 width/4를 쓴다)
  const [width, height] = hairSegs(segs);
  const geo = new THREE.SphereGeometry(radius, width, height);
  const p = geo.attributes.position;
  const v = new THREE.Vector3();
  // flowEdge: 앞머리 끝(0.42π)에 한 행을 맞추고, 그 아래 격자의 양 끝을 얼굴 옆 윤곽에 맞춘다.
  // 좁은 0.27~0.31π 구간에 긴 삼각형을 늘어뜨리는 대신 세로로 충분히 분할된 열린 면을 만든다.
  const bangRow = Math.round(height * 0.42 / maxEnd);
  const edgeCol = Math.round(width * 0.27 / 2);
  const leftCol = width / 4 - edgeCol, rightCol = width / 4 + edgeCol;
  const rootD = edgeCol * Math.PI * 2 / width;
  // 컬 격자: 머리 둘레를 정수 개로 나눠 이음새 없이 동그란 컬을 엇갈려 깐다
  const curlN = Math.round((2 * Math.PI * radius) / curlSize);
  const hash = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
  const curlAt = (theta, phi) => {
    const t = (theta * radius) / curlSize;
    const row = Math.floor(t);
    const u = (phi / (2 * Math.PI)) * curlN + (row % 2) * 0.5;
    let fu = u - Math.floor(u) - 0.5, ft = t - row - 0.5;
    let rad = 0.5, amp = 1;
    if (curlJitter) {
      // 컬마다 위치·크기·높이를 조금씩 다르게 (줄 맞춘 바둑판 → 자연스러운 곱슬)
      const col = ((Math.floor(u) % curlN) + curlN) % curlN;
      // 위치는 살짝만 흔들고 크기는 거의 그대로, 높이만 조금씩 다르게 → 뾰족하게 솟지 않는다
      const jx = (hash(row, col) - 0.5) * 0.16 * curlJitter, jy = (hash(col, row + 7) - 0.5) * 0.16 * curlJitter;
      fu -= jx; ft -= jy;
      rad = 0.5 - Math.max(Math.abs(jx), Math.abs(jy));
      amp = (1 + (hash(row + 11, col + 2) - 0.5) * 0.4 * curlJitter) * (rad / 0.5) ** 1.5;
    }
    return { b: amp * Math.sqrt(Math.max(0, 1 - (Math.hypot(fu, ft) / rad) ** 2)), sc: Math.sqrt(Math.max(0, 1 - (2 * ft) ** 2)) };
  };
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const r = flowEdge ? radius : v.length();
    // 격자의 위아래 각도를 0~maxEnd로 다시 펼친다 (아래쪽 격자를 긴 머리에 쓴다)
    let theta = Math.acos(THREE.MathUtils.clamp(v.y / r, -1, 1)) * maxEnd;
    let phi = Math.atan2(v.z, -v.x); // SphereGeometry와 같은 기준 (π/2 = 앞)
    let d = Math.abs(Math.atan2(Math.sin(phi - Math.PI / 2), Math.cos(phi - Math.PI / 2)));
    const iy = Math.floor(i / (width + 1)), ix = i % (width + 1);
    const inFace = flowEdge && ix > leftCol && ix < rightCol;
    let flowEnd;
    if (flowEdge) {
      phi = ix * Math.PI * 2 / width;
      flowEnd = inFace ? 0.42 : endFn(phi);
      // 가로 컬 줄이 비틀리지 않게 모든 열의 높이 간격을 유지하고 끝에서만 자른다.
      theta = iy <= bangRow ? Math.PI * 0.42 * iy / bangRow
        : Math.PI * (0.42 + (maxEnd - 0.42) * (iy - bangRow) / (height - bangRow));
      theta = Math.min(theta, Math.PI * flowEnd);
      const signedD = Math.atan2(Math.sin(phi - Math.PI / 2), Math.cos(phi - Math.PI / 2));
      d = Math.abs(signedD);
      if (theta > Math.PI * 0.42 && !inFace) {
        const t = THREE.MathUtils.clamp((theta / Math.PI - 0.42) / (longEnd - 0.42), 0, 1);
        const bend = 0.5 - Math.sin(Math.asin(1 - 2 * t) / 3); // smoothstep의 역함수: 관자놀이에서 부드럽게 돌아 내려온다
        d += (Math.PI * 0.31 - rootD) * bend * (1 - THREE.MathUtils.smoothstep(d, rootD, Math.PI * 0.45));
        phi = Math.PI / 2 + Math.sign(signedD) * d;
      }
    }
    const faceW = THREE.MathUtils.smoothstep(d, Math.PI * 0.2, Math.PI * 0.45); // 0: 얼굴 정면, 1: 옆·뒤
    const front = flowEdge ? flowEnd : endFn ? endFn(phi) : frontEnd;
    // noBlend: endFn 값을 그대로 쓴다 (앞머리 끝이 옆으로 가며 휘어 내려가지 않게 — 일자 앞머리 + 일자 옆머리)
    let end = noBlend ? Math.PI * front : Math.PI * (front + ((drop ? longEnd : backEnd) - front) * faceW);
    if (inFace) end = Math.PI * 0.42;
    if (symmetric) {
      const backW = THREE.MathUtils.smoothstep(d, Math.PI * 0.62, Math.PI * 0.82);
      end += Math.PI * wave * Math.cos(d * waves) * backW;
    } else {
      end += Math.PI * wave * Math.sin(phi * waves) * faceW;
    }
    if (theta > end) theta = end;
    let rr = r;
    if (insetFn) rr -= insetFn(d, theta); // 안쪽 머리: 위치마다 안으로 들어가는 정도가 다르다
    // volume: 머리선(끝) 근처는 두피에 붙어 있고, 거기서 멀어질수록 부푼다 → 머리가 떠 보이지 않는다
    if (volume) rr += volume * THREE.MathUtils.smoothstep(end - theta, 0, Math.PI * 0.14);
    // hug: 반대로, 이미 부푼 머리의 끝(머리선·옆·목덜미)만 두피 쪽으로 당겨 붙인다 → 붕 떠 보이지 않는다
    if (hug) rr -= hug * (1 - THREE.MathUtils.smoothstep(end - theta, 0, Math.PI * 0.16));
    if (bump) rr += bump * Math.sin(theta * bumpFreq) * (symmetric ? Math.cos(d * bumpFreq * 0.8) : Math.sin(phi * bumpFreq * 0.8));
    // edgeWrap {d0, d1, r}: 얼굴 옆 테두리(d0~d1)에서 머리 표면이 두피(반지름 r) 쪽으로 둥글게 감겨 들어간다 → 잘린 면·각진 판 없이 말린 듯 끝난다
    const wrapS = edgeWrap ? THREE.MathUtils.smoothstep(d, edgeWrap.d0, edgeWrap.d1) : 1;
    if (theta <= Math.PI / 2) {
      if (edgeWrap) rr = edgeWrap.r + (rr - edgeWrap.r) * wrapS;
      const sinT = Math.sin(theta);
      v.set(-rr * Math.cos(phi) * sinT, rr * Math.cos(theta), rr * Math.sin(phi) * sinT);
    } else {
      // 적도 아래: 곧게 떨어지는 머리 (아래로 갈수록 아주 살짝 벌어진다)
      let down = (theta - Math.PI / 2) * radius;
      let curlIn = 0;
      if (cCurl && end > Math.PI / 2) {
        // C컬: 끝부분이 안쪽(머리 쪽)으로 둥글게 말려 들어가 두께가 보인다
        const Dend = (end - Math.PI / 2) * radius;
        const [f0, f1] = cCurlFade || [0.4, 0.55];
        const c = Math.min(cCurl, Dend * 0.5) * THREE.MathUtils.smoothstep(d, Math.PI * f0, Math.PI * f1); // 얼굴 옆 가장자리는 말지 않는다 (톱니 방지)
        if (down > Dend - c) {
          const a = ((down - (Dend - c)) / c) * Math.PI * cCurlMax;
          down = Dend - c + c * Math.sin(a);
          curlIn = c * (1 - Math.cos(a));
        }
      }
      // softTop: 적도 바로 아래에서 벌어짐·부풂이 0에서 서서히 시작한다 (둥근 정수리에서 내려오는 머리로 꺾이는 줄 없이 이어지게)
      const soft = softTop ? THREE.MathUtils.smoothstep(down, 0, softTop) : 1;
      let rad = rr * (1 + flare * down * soft) + (curtainWave ? curtainWave * Math.sin(down * 26) * Math.min(1, down * 6) : 0);
      // puff: 귀 아래에서 부풀었다가 끝에서 살짝 모이는 볼륨 (히피펌)
      if (puff && drop) rad *= 1 + puff * Math.sin(Math.min(1, down / drop) * Math.PI * 0.75) * THREE.MathUtils.smoothstep(d, Math.PI * 0.15, Math.PI * 0.4) * THREE.MathUtils.smoothstep(down, 0.03, 0.16); // 모자 테두리 바로 아래는 부풀지 않게
      if (locks) {
        // 웨이브펌: 머리 다발마다 물결의 위상이 엇갈려, 가닥가닥 굽이치는 느낌 (끝으로 갈수록 조금 더 크게)
        rad += locks * 0.35 * Math.sin(down * 17 + 1.6 * Math.cos(phi * 8)) * Math.min(1, down * 5) * (0.7 + 0.6 * Math.min(1, down / Math.max(drop, 0.01)));
      }
      let ph = phi;
      if (locks) ph += locks * 2.6 * Math.sin(down * 13 + 0.4) * Math.min(1, down * 5); // 다발 전체가 S자로 흔들리며 내려온다
      if (lumps) {
        // 굽이치는 윤곽: 아래로 내려가며 컬 덩어리가 층층이 부풀었다 들어갔다 한다
        rad *= 1 + lumps * Math.sin(down * 15 + phi * 3 + 0.8) * Math.min(1, down * 8);
      }
      if (edgeWave) {
        // 옆머리 앞쪽 테두리: 컬 줄마다 반원이 앞으로 볼록 → 동글동글한 컬이 줄지어 내려온다
        const edgeW = 1 - THREE.MathUtils.smoothstep(d, Math.PI * 0.3, Math.PI * 0.5);
        const side = Math.sign(Math.cos(phi)) || 1;
        ph = phi + side * edgeWave * edgeW * (curlAt(theta, phi).sc - 0.4);
        // edgeLean: 앞쪽 테두리가 아래로 갈수록 얼굴 쪽으로 조금씩 나온다 (수직으로 뚝 떨어지는 선 → 볼을 감싸는 선)
        if (edgeLean) ph += side * edgeLean * edgeW * THREE.MathUtils.smoothstep(down, 0.02, Math.max(drop, 0.1));
        // 앞쪽 끝은 머리 쪽으로 둥글게 말아 넣는다 (앞머리와 이어지는 경계면이 판처럼 보이지 않게)
        // 위쪽(관자놀이·볼 높이)은 얼굴보다 바깥에 있어야 하므로, 얼굴이 좁아지는 아래쪽에서만 말아 넣는다
        // edgeTuck: [말아 넣는 양, 말림이 끝나는 각도(π 단위), 시작 높이, 다 말린 높이]. 폭이 좁으면 접힌 것처럼 각이 진다
        const [tkA, tkW, tkY0, tkY1] = edgeTuck || [0.16, 0.4, 0.12, 0.32];
        rad *= 1 - tkA * (1 - THREE.MathUtils.smoothstep(d, Math.PI * 0.3, Math.PI * tkW)) * THREE.MathUtils.smoothstep(down, tkY0, tkY1);
      }
      if (bulge && drop) rad *= 1 + soft * bulge * Math.sin(Math.PI * Math.min(1, down / drop)) * THREE.MathUtils.smoothstep(d, Math.PI * 0.3, Math.PI * 0.5); // 머리숱: 가운데가 살짝 둥글게 부푼다
      if (grooves) rad += grooves * Math.cos(phi * 13) * Math.min(1, down * 6) * THREE.MathUtils.smoothstep(d, Math.PI * 0.4, Math.PI * 0.6); // 세로 결 (얼굴 옆 가장자리는 매끈하게)
      // taper: 아래 끝으로 갈수록 머리 쪽으로 둥글게 모인다 (곧게 떨어지되 끝이 통처럼 벌어지지 않게. 앞뒤 어느 쪽으로도 쏠리지 않는다)
      if (taper && end > Math.PI / 2) rad *= 1 - taper * THREE.MathUtils.smoothstep(down / ((end - Math.PI / 2) * radius), 0.35, 1) ** 1.6;
      rad -= curlIn;
      if (edgeWrap) { const skin = Math.sqrt(Math.max(0.01, edgeWrap.r * edgeWrap.r - down * down)); rad = skin + (rad - skin) * wrapS; }
      if (tuck) {
        // 옆머리 앞쪽 끝을 안으로 둥글게 말아 두께가 보이게 (얼굴 옆 높이에서는 말지 않는다)
        rad *= 1 - tuck * (1 - THREE.MathUtils.smoothstep(d, tuckD, tuckD + Math.PI * 0.1)) * THREE.MathUtils.smoothstep(down, 0.1, 0.3);
      }
      v.set(-rad * Math.cos(ph), -down, rad * Math.sin(ph));
      // forward: 옆머리 끝을 어깨 앞으로 내려오게 (아래로 갈수록 앞으로). 뒷머리는 그대로라 등에 박히지 않는다
      if (forward) v.z += forward * down * (1 - THREE.MathUtils.smoothstep(d, Math.PI * 0.5, Math.PI * 0.9));
    }
    if (curl) {
      // 동그란 컬 볼록이 (반구 모양)를 표면 바깥으로 밀어낸다
      // curlTop < 1: 모자에 덮이는 윗부분은 컬을 줄여 모자를 뚫지 않게
      const topW = curlTop + (1 - curlTop) * THREE.MathUtils.smoothstep(theta, Math.PI * 0.53, Math.PI * 0.66);
      const amt = curl * topW * curlAt(theta, phi).b * wrapS;
      const h = Math.hypot(v.x, v.z) || 1;
      if (theta <= Math.PI / 2) { const n = v.clone().normalize(); v.addScaledVector(n, amt); }
      else { v.x += (v.x / h) * amt; v.z += (v.z / h) * amt; }
    }
    if (waveEdge) {
      // 연속된 S자 경계: 컬 격자/행은 그대로 두고 좁은 테두리만 뒤로 물린다.
      // 양수 회전만 사용하므로 눈·볼 쪽으로 머리 면적이 늘어나지 않는다.
      const [amount, period] = waveEdge;
      const down = Math.max(0, -v.y);
      const edgeW = THREE.MathUtils.smoothstep(d, Math.PI * 0.24, Math.PI * 0.27) * (1 - THREE.MathUtils.smoothstep(d, Math.PI * 0.29, Math.PI * 0.43));
      const fade = THREE.MathUtils.smoothstep(theta, Math.PI * 0.42, Math.PI * 0.54);
      // flowEdge에서는 컬 행과 같은 높이 좌표로 시작해 관자놀이부터 끝까지 작은 S자가 이어진다.
      const phase = (flowEdge ? theta * radius : down) * Math.PI * 2 / period;
      const shift = amount * edgeW * fade * (0.55 + 0.35 * Math.sin(phase) + 0.1 * Math.sin(phase * 2 + 0.6));
      const ph = Math.atan2(v.z, -v.x) + Math.sign(Math.sin(phi - Math.PI / 2)) * shift;
      const rad = Math.hypot(v.x, v.z);
      v.x = -rad * Math.cos(ph); v.z = rad * Math.sin(ph);
    }
    p.setXYZ(i, v.x, v.y, v.z);
  }
  if (flowEdge) {
    const source = geo.index.array, indices = [];
    for (let i = 0; i < source.length; i += 3) {
      const tri = [source[i], source[i + 1], source[i + 2]];
      const belowBang = tri.some(k => Math.floor(k / (width + 1)) > bangRow);
      const crossesFace = tri.some(k => { const x = k % (width + 1); return x > leftCol && x < rightCol; });
      if (!(belowBang && crossesFace)) indices.push(...tri);
    }
    geo.setIndex(indices);
    // 한 줄로 이어진 실제 경계: 앞머리 → 옆 → 아래 → 반대편 옆. solidShell도 같은 경계를 사용한다.
    const rim = [], vi = (y, x) => y * (width + 1) + x;
    for (let x = leftCol; x <= rightCol; x++) rim.push(vi(bangRow, x));
    for (let y = bangRow + 1; y <= height; y++) rim.push(vi(y, rightCol));
    for (let x = rightCol + 1; x <= width; x++) rim.push(vi(height, x));
    for (let x = 1; x <= leftCol; x++) rim.push(vi(height, x));
    for (let y = height - 1; y >= bangRow; y--) rim.push(vi(y, leftCol));
    geo.userData.flowRim = rim;
    if (softTips > 0) {
      // hSoftTips: 끝선·얼굴 옆 경계만 한 번 살짝 완화한다. 겹친 끝 행도 함께 옮겨 틈을 막는다.
      const key = i => `${Math.round(p.getX(i) * 1e6)},${Math.round(p.getY(i) * 1e6)},${Math.round(p.getZ(i) * 1e6)}`;
      const unique = new Map(), softened = new Map();
      for (const k of rim) if (!unique.has(key(k))) unique.set(key(k), { k, point: new THREE.Vector3().fromBufferAttribute(p, k) });
      const points = [...unique.values()], amount = THREE.MathUtils.clamp(softTips, 0, 1);
      for (let i = 0; i < points.length; i++) {
        const { k, point } = points[i];
        if (Math.floor(k / (width + 1)) <= bangRow) continue; // 앞머리는 그대로
        const prev = points[(i + points.length - 1) % points.length].point, next = points[(i + 1) % points.length].point;
        const a = point.distanceTo(prev), b = point.distanceTo(next);
        // 이웃 간격으로 가중해 직선 구간·컬 행 간격은 유지하고 모서리만 누그러뜨린다.
        const target = point.clone().lerp(prev.clone().lerp(next, a / (a + b)), amount);
        const x = k % (width + 1);
        if (x === leftCol || x === rightCol) {
          target.y = point.y;
          target.x = Math.sign(point.x) * Math.max(Math.abs(point.x), Math.abs(target.x));
          target.z = Math.min(point.z, target.z); // 얼굴 쪽으로 더 들어오지 않는다
        }
        const delta = target.sub(point).clampLength(0, radius * 0.003);
        softened.set(key(k), point.clone().add(delta));
      }
      for (let i = 0; i < p.count; i++) {
        const point = softened.get(key(i));
        if (point) p.setXYZ(i, point.x, point.y, point.z);
      }
    }
  }
  geo.computeVertexNormals();
  if (flowEdge) {
    // 잘린 끝의 겹친 행도 마지막 유효 행의 법선을 공유한다 (둥근 림의 검은 이음선 방지).
    const normals = geo.attributes.normal, sums = new Map();
    const key = i => `${Math.round(p.getX(i) * 1e6)},${Math.round(p.getY(i) * 1e6)},${Math.round(p.getZ(i) * 1e6)}`;
    for (let i = 0; i < p.count; i++) {
      const k = key(i), sum = sums.get(k) || new THREE.Vector3();
      sum.addScaledVector(v.fromBufferAttribute(normals, i), 1);
      sums.set(k, sum);
    }
    for (const sum of sums.values()) sum.normalize();
    for (let i = 0; i < p.count; i++) { const n = sums.get(key(i)); normals.setXYZ(i, n.x, n.y, n.z); }
  }
  return geo;
}

// 잔꽃무늬 (원피스): 바탕색 위에 작은 다섯잎 꽃을 흩뿌린다
function floralTexture(base, petals = ['#f4efe6', '#e7b9b0', '#d98a7a'], leaf = '#6f7d4e') {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = base;
  g.fillRect(0, 0, 256, 128);
  let seed = 7;
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  for (let i = 0; i < 46; i++) {
    const x = rnd() * 256, y = rnd() * 128, r = 3 + rnd() * 3;
    g.fillStyle = leaf;
    g.beginPath(); g.ellipse(x + r * 1.3, y + r * 0.6, r * 0.9, r * 0.4, 0.5, 0, Math.PI * 2); g.fill();
    g.fillStyle = petals[i % petals.length];
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      g.beginPath(); g.arc(x + Math.cos(a) * r * 0.75, y + Math.sin(a) * r * 0.75, r * 0.55, 0, Math.PI * 2); g.fill();
    }
    g.fillStyle = '#e8c35a';
    g.beginPath(); g.arc(x, y, r * 0.35, 0, Math.PI * 2); g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2, 1);
  return t;
}

// 두께 있는 머리: 바깥 머리 + 안쪽 머리 + 끝단을 잇는 평평한 바닥면 → 말지 않고 일자로 떨어져도 막힌 덩어리로 보인다
function solidShell(radius, opts, T, mat) {
  const [w, h] = hairSegs(opts.segs);
  const go = hairShell(radius, opts);
  // 안쪽 머리: 뒤쪽·끝단은 T만큼 두껍게, 얼굴 옆 가장자리로 갈수록 바깥 머리에 붙어 얇아진다 (단면이 판처럼 보이지 않게)
  const ss = THREE.MathUtils.smoothstep;
  const gi = hairShell(radius, { ...opts, grooves: 0, insetFn: (d, th) => T * (1 - 0.88 * (1 - ss(d, Math.PI * 0.3, Math.PI * 0.46)) * ss(th, Math.PI * 0.4, Math.PI * 0.5)) }); // 적도 근처에서 두께가 서서히 바뀌어 턱이 지지 않게
  const po = go.attributes.position, pi = gi.attributes.position;
  const vi = (iy, ix) => iy * (w + 1) + ix;
  const pos = [], idx = [], rimNormals = [];
  const pair = (k) => { const n = pos.length / 3; pos.push(po.getX(k), po.getY(k), po.getZ(k), pi.getX(k), pi.getY(k), pi.getZ(k)); return n; };
  const strip = (ks) => { // ks: 바깥/안쪽을 이을 꼭짓점 번호 목록 → 두께 면
    if (opts.roundRim) {
      // 실제 경계의 접선에 수직으로 말아 닫는다. 관자놀이·옆·끝단에서 같은 면이 이어진다.
      // 겹친 끝 꼭짓점은 빼고, 바깥/안쪽 법선을 끝점에 그대로 써 밝게 꺾이는 이음선을 없앤다.
      const outer = k => new THREE.Vector3().fromBufferAttribute(po, k);
      const clean = ks.filter((k, i) => !i || outer(k).distanceToSquared(outer(ks[i - 1])) > 1e-12);
      if (clean.length < 2) return;
      const closed = outer(clean[0]).distanceToSquared(outer(clean[clean.length - 1])) < 1e-12;
      const steps = 8, start = pos.length / 3;
      for (let i = 0; i < clean.length; i++) {
        const k = clean[i], out = outer(k), inn = new THREE.Vector3().fromBufferAttribute(pi, k);
        const no = new THREE.Vector3().fromBufferAttribute(go.attributes.normal, k);
        const ni = new THREE.Vector3().fromBufferAttribute(gi.attributes.normal, k);
        const prev = clean[i ? i - 1 : closed ? clean.length - 2 : 0];
        const next = clean[i + 1 < clean.length ? i + 1 : closed ? 1 : i];
        const tangent = outer(next).sub(outer(prev)).normalize();
        const across = tangent.cross(no).normalize();
        // 아주 얇은 옆 경계에서 림만 굵은 줄로 부풀지 않도록 실제 두께에 맞춘다.
        const half = out.distanceTo(inn) / 2;
        const bulge = Math.min(opts.roundRim, half * 1.5);
        for (let j = 0; j <= steps; j++) {
          const t = j / steps, a = Math.PI * t;
          const mix = (1 - Math.cos(a)) / 2;
          const point = out.clone().lerp(inn, mix).addScaledVector(across, bulge * Math.sin(a));
          const normal = no.clone().lerp(ni, mix).multiplyScalar(Math.cos(a))
            .addScaledVector(across, Math.sin(a) * half / Math.max(bulge, 1e-6)).normalize();
          pos.push(point.x, point.y, point.z);
          rimNormals.push(normal.x, normal.y, normal.z);
        }
      }
      for (let i = 1; i < clean.length; i++) for (let j = 0; j < steps; j++) {
        const a = start + (i - 1) * (steps + 1) + j, b = a + steps + 1;
        idx.push(a, a + 1, b, a + 1, b + 1, b);
      }
      return;
    }
    let prev = pair(ks[0]);
    for (let i = 1; i < ks.length; i++) {
      const cur = pair(ks[i]);
      idx.push(prev, cur, prev + 1, prev + 1, cur, cur + 1);
      prev = cur;
    }
  };
  if (go.userData.flowRim) strip(go.userData.flowRim);
  else {
    // 끝단(바닥면): 각 기둥의 맨 아래 꼭짓점을 잇되, 앞머리↔옆머리처럼 높이가 확 다른 곳에서는 끊는다
    const bottomY = (ix) => po.getY(vi(h, ix));
    let run = [vi(h, 0)];
    for (let ix = 1; ix <= w; ix++) {
      if (Math.abs(bottomY(ix) - bottomY(ix - 1)) > (opts.capGap || 0.03)) {
        if (run.length > 1) strip(run);
        // 경계: 긴 쪽 기둥의 세로 가장자리도 막는다 (옆머리 앞쪽 단면)
        const longIx = bottomY(ix) < bottomY(ix - 1) ? ix : ix - 1;
        const col = [];
        for (let iy = 0; iy <= h; iy++) col.push(vi(iy, longIx));
        strip(col);
        run = [];
      }
      run.push(vi(h, ix));
    }
    if (run.length > 1) strip(run);
  }
  const cap = new THREE.BufferGeometry();
  cap.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  cap.setIndex(idx);
  if (opts.roundRim) cap.setAttribute('normal', new THREE.Float32BufferAttribute(rimNormals, 3));
  else cap.computeVertexNormals();
  const grp = new THREE.Group();
  const outM = mat.clone();
  outM.side = THREE.DoubleSide;
  // 머리 안쪽과 단면은 그늘진 색으로 (밝게 접힌 판처럼 보이지 않게)
  const inM = mat.clone();
  inM.side = THREE.DoubleSide;
  inM.color = mat.color.clone().multiplyScalar(opts.innerShade || 0.58); // 채도는 그대로 두고 어둡게만 (형광처럼 진해지지 않게)
  grp.add(new THREE.Mesh(go, outM));
  grp.add(new THREE.Mesh(gi, inM));
  grp.add(new THREE.Mesh(cap, opts.roundRim ? outM : inM));
  return grp;
}

// 니트 골지 무늬 (몸통에 감기는 세로 줄무늬 텍스처)
function ribTexture(color) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 16;
  const g = c.getContext('2d');
  const base = new THREE.Color(color);
  for (let x = 0; x < 128; x += 8) {
    g.fillStyle = `#${base.clone().offsetHSL(0, 0, -0.06).getHexString()}`;
    g.fillRect(x, 0, 3, 16);
    g.fillStyle = `#${base.getHexString()}`;
    g.fillRect(x + 3, 0, 5, 16);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 1);
  return t;
}

export function buildAvatar(look) {
  const root = new THREE.Group(); // 위치·회전·점프
  const g = new THREE.Group();    // 몸 전체 (걷기·춤 들썩임, 앉을 때 높이)
  root.add(g);
  const bodyM = look.fabric
    ? fabricMat(look.fabric, look.body)
    : look.satin
    ? new THREE.MeshStandardMaterial({ color: look.body, roughness: 0.32, metalness: 0.12, side: THREE.DoubleSide })
    : look.floral
    ? new THREE.MeshStandardMaterial({ map: floralTexture(look.body), roughness: 0.85, side: THREE.DoubleSide })
    : m(look.shirt?.color || look.body);
  const skinM = m(look.skin);
  const pantsM = m(look.pants || '#3a3a44');
  const shoeM = m(look.shoes || '#1f1f1f');

  // 다리 + 신발
  const legs = [-1, 1].map((s) => {
    const leg = new THREE.Group();
    let thigh;
    if (look.fit === 'wide') {
      // 통 큰 바지: 아래로 넓어지며 신발 위를 덮는다
      // 밑단은 신발(가로 반지름 0.16)보다 좁게, 끝은 신발 가운데 높이에서 → 신발 밖으로 삐져나오지 않는다
      // 윗단은 상의(몸통) 안쪽에 들어가게 좁힌다: 0.115면 허리 옆에서 상의보다 0.5cm 넓어, 팔이 움직일 때 바지가 상의 밖으로 삐져나와 보였다
      thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.135, 0.24, 24), pantsM);
      thigh.position.y = -0.09;
    } else if (look.fit === 'skinny') {
      thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.082, 0.12, 8, 16), pantsM);
      thigh.position.y = -0.08;
    } else {
      thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.1, 8, 16), pantsM);
      thigh.position.y = -0.08;
    }
    leg.add(thigh);
    leg.userData.thigh = thigh;
    thigh.userData.baseMat = thigh.material; // 앉을 때 치마 천으로 바꿨다가 돌려놓을 원래 재질
    leg.position.set(s * 0.12, HIP_Y, 0);
    const shoe = new THREE.Mesh(new THREE.SphereGeometry(0.16, 24, 16), shoeM); // 큼직한 발
    shoe.scale.set(1, 0.6, 1.35);
    shoe.position.set(0, -0.204, 0.05); // 신발 바닥 = 땅
    leg.add(shoe);
    g.add(leg);
    return leg;
  });

  // 몸통 (짧고 통통하게)
  // 상의 길이: 몸통 아래를 CUT만큼 잘라 내고 상체(몸통·팔·머리)를 그만큼 내린다 → 모든 캐릭터 키가 같이 줄어든다
  // (원피스는 여기에 더해 치마 허리선을 올린다)
  const CUT = 0.035;
  let torso = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.27 - 0.11 * (CUT / 0.44), 0.44 - CUT, 32), bodyM); // 어깨 좁게
  torso.position.y = 0.48 + CUT / 2;
  g.add(torso);
  const torsoRad = (y) => 0.27 + (0.16 - 0.27) * ((y - 0.26) / 0.44);
  // 크롭: 허리(배) 부분이 드러난다
  if (look.crop) {
    const y0 = 0.335, y1 = typeof look.crop === 'number' ? look.crop : 0.43;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(torsoRad(y1) + 0.002, torsoRad(y0) + 0.002, y1 - y0, 40), skinM);
    band.position.y = (y0 + y1) / 2;
    g.add(band);
    const hem = new THREE.Mesh(new THREE.TorusGeometry(torsoRad(y1) + 0.005, 0.012, 8, 48), bodyM);
    hem.rotation.x = Math.PI / 2;
    hem.position.y = y1;
    g.add(hem);
  }
  // 각진 어깨 (무대 재킷)
  if (look.shoulders) {
    for (const sgn of [-1, 1]) {
      const pad = new THREE.Mesh(new THREE.SphereGeometry(0.085, 20, 14), bodyM);
      pad.scale.set(1.25, 0.6, 1.05);
      pad.position.set(sgn * 0.17, SHOULDER_Y + 0.045, 0);
      g.add(pad);
    }
  }
  // 세일러 칼라: 어깨를 덮고 앞이 V로 트인 넓은 깃 + 흰 줄
  if (look.sailor) {
    const yTop = 0.71, yBot = 0.55, H = yTop - yBot;
    const geo = new THREE.CylinderGeometry(torsoRad(yTop) + 0.02, torsoRad(yBot) + 0.02, H, 48, 6, true);
    const p = geo.attributes.position;
    const TAU = Math.PI * 2;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const r = Math.hypot(x, z);
      let th = Math.atan2(x, z); if (th < 0) th += TAU;
      const t = (H / 2 - y) / H;
      const gap = 0.3 + 1.1 * t; // 아래로 갈수록 V가 벌어진다
      p.setXYZ(i, r * Math.sin(gap / 2 + (th / TAU) * (TAU - gap)), y, r * Math.cos(gap / 2 + (th / TAU) * (TAU - gap)));
    }
    geo.computeVertexNormals();
    const col = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: look.sailor, roughness: 0.7, side: THREE.DoubleSide }));
    col.position.y = yBot + H / 2;
    g.add(col);
    const line = new THREE.Mesh(new THREE.TorusGeometry(torsoRad(yBot + 0.02) + 0.024, 0.006, 6, 60, Math.PI * 1.55), m('#f4f1ea'));
    line.rotation.set(Math.PI / 2, 0, Math.PI / 2 + Math.PI * 0.225);
    line.position.y = yBot + 0.02;
    g.add(line);
  }
  // 진주 목걸이
  if (look.pearls) {
    const pm = new THREE.MeshStandardMaterial({ color: '#f6f1e7', roughness: 0.25, metalness: 0.2 });
    const y = 0.6, r = torsoRad(y) + 0.02;
    for (let k = 0; k < 22; k++) {
      const a = (k / 22) * Math.PI * 2;
      const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 8), pm);
      pearl.position.set(Math.sin(a) * r, y - 0.03 * Math.max(0, Math.cos(a)), Math.cos(a) * r); // 앞쪽이 살짝 처진다
      g.add(pearl);
    }
  }
  // 피치코드 P 로고: 가슴에 몸통 곡면을 따라 붙인다 (chestP: 'black' | 'white')
  if (look.chestP) {
    const tex = new THREE.TextureLoader().load(look.chestP === 'white' ? '/assets/pitchcord-p-white.png' : '/assets/pitchcord-p.png');
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const H = look.chestPSize || 0.1, W = H * (182 / 333);
    const cy = look.chestPY ?? 0.5, ca = look.chestPAngle ?? 0.38; // 기본: 왼쪽 가슴
    const geo = new THREE.PlaneGeometry(W, H, 8, 8);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = cy + p.getY(i);
      const r = torsoRad(y) + 0.004, a = ca + x / r;
      p.setXYZ(i, Math.sin(a) * r, y, Math.cos(a) * r);
    }
    geo.computeVertexNormals();
    g.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.8, alphaTest: 0.3 })));
  }
  // 튜브톱: 가슴 위로 어깨와 쇄골이 드러난다 (가로로 곧은 윗단)
  if (look.neckline === 'tube') {
    const torsoR = (y) => 0.27 + (0.16 - 0.27) * ((y - 0.26) / 0.44);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(torsoR(0.71) + 0.003, torsoR(0.585) + 0.003, 0.125, 40), skinM);
    band.position.y = 0.6475;
    g.add(band);
    const hem = new THREE.Mesh(new THREE.TorusGeometry(torsoR(0.585) + 0.004, 0.012, 8, 48), bodyM);
    hem.rotation.x = Math.PI / 2;
    hem.position.y = 0.585;
    g.add(hem);
  }
  // 리본
  if (look.bow) {
    const bm = new THREE.MeshStandardMaterial({ color: look.bow, roughness: 0.4, metalness: 0.05 });
    const bow = new THREE.Group();
    for (const sgn of [-1, 1]) {
      const loop = new THREE.Mesh(new THREE.SphereGeometry(0.05, 18, 12), bm);
      loop.scale.set(1.25, 0.8, 0.45);
      loop.position.set(sgn * 0.058, 0, 0);
      loop.rotation.z = sgn * -0.25;
      bow.add(loop);
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.09, 0.012), bm);
      tail.position.set(sgn * 0.025, -0.06, 0);
      tail.rotation.z = sgn * 0.3;
      bow.add(tail);
    }
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 10), bm);
    bow.add(knot);
    const by = look.bowY ?? 0.56;
    const tr = 0.27 + (0.16 - 0.27) * ((by - 0.26) / 0.44);
    bow.position.set(0, by, tr + 0.02);
    bow.rotation.x = -0.24;
    g.add(bow);
  }
  // 파인 목선 (U넥): 몸통 앞면 곡면을 따라 붙는 살색 U자 패치
  if (look.neckline === 'scoop' || look.neckline === 'v') {
    const yTop = 0.69, D = look.neckDepth || 0.2, W = look.neckWidth || 0.11;
    const torsoR = (y) => 0.27 + (0.16 - 0.27) * ((y - 0.26) / 0.44); // 몸통 원뿔 반지름
    const geo = new THREE.PlaneGeometry(2, 1, 24, 24);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) / 2 * 2, v = p.getY(i) + 0.5;        // u: -1~1, v: 0(아래)~1(위)
      const y = yTop - (1 - v) * D;
      const k = (yTop - y) / D;
      const hw = look.neckline === 'v' ? W * Math.max(0, 1 - k) : W * Math.sqrt(Math.max(0, 1 - k ** 2)); // v: 곧게 좁아지는 V, scoop: 둥글게
      const r = torsoR(y) + 0.003;
      const a = (u * hw) / r;
      p.setXYZ(i, r * Math.sin(a), y, r * Math.cos(a));
    }
    geo.computeVertexNormals();
    g.add(new THREE.Mesh(geo, look.vInner ? m(look.vInner) : skinM)); // vInner: V넥 안쪽에 받쳐 입은 옷 색
    if (look.vInner && look.collar) {
      // 받쳐 입은 셔츠 깃: V넥 양쪽 위로 살짝 펼쳐진다
      for (const sx of [-1, 1]) {
        // 셔츠 깃: 목둘레를 따라 붙은 윗변에서 아래로 뾰족하게 내려오는 삼각형, V넥 가장자리 위로 나온다
        const sh = new THREE.Shape();
        sh.moveTo(-sx * 0.012, 0);          // 목 가운데 쪽 윗점
        sh.lineTo(sx * 0.07, 0.006);        // 바깥쪽 윗점 (목둘레를 따라)
        sh.lineTo(sx * 0.035, -0.075);      // 아래로 뾰족한 깃 끝
        sh.closePath();
        const cg = new THREE.ExtrudeGeometry(sh, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 2 });
        const collar = new THREE.Mesh(cg, m(look.vInner));
        const cy = yTop - 0.032;
        collar.position.set(0, cy, torsoR(cy) + 0.012);
        collar.rotation.x = -0.245; // 몸통 기울기에 맞춰 눕힌다
        g.add(collar);
      }
    }
    if (look.neckline === 'v' && look.vTrim) {
      // V넥 테두리 (니트 고무단): 피부색과 옷 색이 비슷해도 V가 또렷하게 보이게
      const trimM = m(new THREE.Color(look.shirt?.color || look.body).offsetHSL(0, 0, -0.14), { rough: 0.95 });
      for (const sgn of [-1, 1]) {
        const pts = [];
        for (let i = 0; i <= 12; i++) {
          const k = i / 12, y = yTop - k * D, r = torsoR(y) + 0.008, a = (sgn * W * (1 - k)) / r;
          pts.push(new THREE.Vector3(r * Math.sin(a), y, r * Math.cos(a)));
        }
        g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.011, 8, false), trimM));
      }
    }
  }
  if (look.shirt?.stripe) {
    for (const [y, r] of [[0.36, 0.245], [0.48, 0.215], [0.6, 0.185]]) {
      const st = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.004, r + 0.008, 0.04, 32), m(look.shirt.stripe));
      st.position.y = y;
      g.add(st);
    }
  }
  if (look.shirt?.logo) {
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.075, 12), m('#151515'));
    disc.position.set(0, 0.5, 0.214);
    disc.rotation.x = -0.245;
    g.add(disc);
    const lab = new THREE.Mesh(new THREE.CircleGeometry(0.026, 10), m(look.shirt.logo));
    lab.position.set(0, 0.5, 0.216);
    lab.rotation.x = -0.245;
    g.add(lab);
  }

  // 볼레로 가디건: 가슴 위까지만 오는 짧은 니트, 앞은 둥글게 트여 있다
  const boleroM = look.bolero ? new THREE.MeshStandardMaterial({ map: ribTexture(look.bolero), roughness: 0.9, side: THREE.DoubleSide }) : null;
  if (look.bolero) {
    const yTop = 0.7, yBot = 0.5, H = yTop - yBot;
    const torsoR = (y) => 0.27 + (0.16 - 0.27) * ((y - 0.26) / 0.44);
    const geo = new THREE.CylinderGeometry(torsoR(yTop) + 0.016, torsoR(yBot) + 0.016, H, 48, 8, true);
    const p = geo.attributes.position;
    const TAU = Math.PI * 2, gap0 = 0.5, gap1 = 1.5; // 앞 트임: 위는 좁고 아래로 갈수록 둥글게 벌어진다
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const r = Math.hypot(x, z);
      let th = Math.atan2(x, z); if (th < 0) th += TAU;                 // 0 = 정면
      const t = (H / 2 - y) / H;                                         // 0 위 ~ 1 아래
      const gap = gap0 + gap1 * t * t;
      const th2 = gap / 2 + (th / TAU) * (TAU - gap);
      p.setXYZ(i, r * Math.sin(th2), y, r * Math.cos(th2));
    }
    geo.computeVertexNormals();
    const body = new THREE.Mesh(geo, boleroM);
    body.position.y = yBot + H / 2;
    g.add(body);
  }

  // 팔 + 손
  const arms = [-1, 1].map((s) => {
    const short = look.sleeves === 'short' || look.sleeves === 'none'; // none: 나시 (어깨부터 맨팔)
    // 일자 팔(어깨에서 매끈하게 이어짐) + 끝에 크고 동그란 손
    const AR = 0.088, AL = 0.16;
    const arm = new THREE.Group();
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(AR, AR, AL, 20), short ? skinM : bodyM);
    seg.position.y = -AL / 2;
    arm.add(seg);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.11, 24, 18), skinM); // 크고 동그란 손
    hand.position.y = -AL - 0.04;
    arm.add(hand);
    const top = new THREE.Mesh(new THREE.SphereGeometry(AR, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2), short ? skinM : bodyM); // 위쪽 반구 (몸통 안에 묻힌다)
    arm.add(top);
    arm.userData.end = hand;
    if (look.shoulderStuds) {
      // 가죽 재킷 어깨에 박힌 은색 피라미드 징
      const sm = new THREE.MeshStandardMaterial({ color: '#d9d9de', metalness: 0.85, roughness: 0.25 });
      for (const tilt of [0.75, 1.1, 1.45]) { // 어깨 꼭대기는 머리에 가려서, 팔 위쪽 옆면에 박는다
        const n = 10;
        for (let k = 0; k < n; k++) {
          const az = (k / n) * Math.PI * 2;
          const dir = new THREE.Vector3(Math.sin(tilt) * Math.cos(az), Math.cos(tilt), Math.sin(tilt) * Math.sin(az));
          if (dir.x * s < 0) continue; // 몸 쪽(안쪽)은 비운다
          const st = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.024, 4), sm);
          st.position.copy(dir.clone().multiplyScalar(AR + 0.008)).add(new THREE.Vector3(0, -0.03, 0));
          st.lookAt(dir.clone().multiplyScalar(2));
          st.rotateX(Math.PI / 2);
          arm.add(st);
        }
      }
    }
    if (look.watch && (look.watchSide ?? 1) === s) {
      // 손목시계: 금속 줄 + 앞쪽으로 보이는 둥근 시계판
      const metal = new THREE.MeshStandardMaterial({ color: look.watch, metalness: 0.85, roughness: 0.25 });
      const wy = -AL + 0.04;
      const band = new THREE.Mesh(new THREE.CylinderGeometry(AR + 0.012, AR + 0.012, 0.04, 24), metal);
      band.position.y = wy;
      arm.add(band);
      // 시계판은 정면이 아니라 손목 바깥쪽(몸에서 먼 쪽)으로 비스듬히 향한다
      const wa = 1.15, dir = new THREE.Vector3(s * Math.sin(wa), 0, Math.cos(wa));
      const watchG = new THREE.Group();
      watchG.position.set(0, wy, 0);
      watchG.lookAt(dir.clone().add(watchG.position));
      arm.add(watchG);
      const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.02, 24), metal);
      bezel.rotation.x = Math.PI / 2;
      bezel.position.z = AR + 0.018;
      watchG.add(bezel);
      const face = new THREE.Mesh(new THREE.CircleGeometry(0.032, 24), m(look.watchFace || '#151515', { rough: 0.3 }));
      face.position.z = AR + 0.029;
      watchG.add(face);
    }
    if (look.wristband && (look.wristbandSide == null || look.wristbandSide === s)) { // wristbandSide: 1 또는 -1이면 한쪽만
      // 징 박힌 가죽 팔찌 (손목)
      const band = new THREE.Mesh(new THREE.CylinderGeometry(AR + 0.014, AR + 0.014, 0.05, 24), m(look.wristband));
      band.position.y = -AL + 0.035;
      arm.add(band);
      studRing(arm, { r: AR + 0.016, y: -AL + 0.035, count: 9, size: 0.011, mat: m('#d9d9de') });
    }
    if (look.sleeves === 'short') {
      const pf = look.puff ? 0.035 : 0; // 퍼프 소매: 둥글게 부푼다
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(AR + 0.012 + pf, AR + 0.016 + pf * 0.6, 0.08, 20), bodyM);
      sleeve.position.y = -0.02;
      arm.add(sleeve);
      const sleeveTop = new THREE.Mesh(new THREE.SphereGeometry(AR + 0.012 + pf, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2), bodyM);
      sleeveTop.position.y = 0.02;
      arm.add(sleeveTop);
    }
    if (look.bolero) {
      // 볼레로 소매: 긴팔(기본) 또는 반팔
      const len = look.boleroSleeve === 'short' ? 0.08 : AL - 0.01;
      const sl = new THREE.Mesh(new THREE.CylinderGeometry(AR + 0.012, AR + 0.016, len, 20, 1, true), boleroM);
      sl.position.y = 0.02 - len / 2;
      arm.add(sl);
      const slTop = new THREE.Mesh(new THREE.SphereGeometry(AR + 0.012, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2), boleroM);
      slTop.position.y = 0.02;
      arm.add(slTop);
      if (look.boleroSleeve !== 'short') {
        const cuff = new THREE.Mesh(new THREE.CylinderGeometry(AR + 0.02, AR + 0.02, 0.035, 20), boleroM);
        cuff.position.y = 0.02 - len + 0.012;
        arm.add(cuff);
      }
    }
    arm.position.set(s * 0.17, SHOULDER_Y + 0.03, 0); // 팔 윗부분이 몸통 안으로 살짝 들어가 매끈하게 이어진다
    arm.rotation.z = s * 0.35; // 몸에서 살짝 벌림
    g.add(arm);
    return arm;
  });

  // 머리 (큰 공) — 머리 위 파츠는 headG 안에서 머리 크기 기준으로
  const headG = new THREE.Group();
  headG.position.y = HEAD_Y;
  g.add(headG);
  const R = HEAD_R;
  const skull = new THREE.Mesh(new THREE.SphereGeometry(R, 40, 30), skinM);
  headG.scale.set(1.12, 0.95, 1); // 머리 전체(머리카락·모자 포함)를 옆으로 넓게
  headG.add(skull);
  // 얼굴: 동그란 콩눈 두 개 + 가운데 아주 작은 점 (단순하게)
  const ink = m('#1a1a1a', { rough: 0.4 });
  for (const ex of [-0.19, 0.19]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.055, 20, 16), ink);
    eye.scale.set(1, 1.12, 0.45);
    eye.position.set(ex, -0.04, Math.sqrt(R * R - ex * ex - 0.0016) - 0.01);
    eye.lookAt(eye.position.clone().multiplyScalar(2));
    headG.add(eye);
  }
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 8), ink);
  dot.position.set(0, -0.085, R - 0.006);
  headG.add(dot);
  if (look.blush !== false) for (const ex of [-0.28, 0.28]) { // blush: false면 볼터치 없음
    const ck = new THREE.Mesh(new THREE.CircleGeometry(0.05, 24), new THREE.MeshStandardMaterial({ color: '#f2a39a', transparent: true, opacity: 0.55 }));
    ck.position.set(ex, -0.13, Math.sqrt(R * R - ex * ex - 0.017) + 0.003);
    ck.lookAt(ck.position.clone().multiplyScalar(2));
    headG.add(ck);
  }

  // 머리카락 (hairOuter: 머리카락 바깥 반지름 — 헤드폰이 그 위에 오도록)
  const hm = m(look.hairColor || '#2a1a12');
  const HAIR_R = { mballad: 1.09, midol: 1.1, mcurl: 1.16, mrock: 1.09, mbasic: 1.07, sidepart: 1.08, longc: 1.12, bigwave: 1.1, wavy: 1.1, topbun: 1.06, wolf: 1.1, pixie: 1.06, twotone: 1.08, hippie: 1.12, blunt: 1.08, bob: 1.06, bun: 1.04, curly: 1.2, spiky: 1.05, slick: 1.03, idol: 1.1, shaggy: 1.08, perm: 1.13, idolsoft: 1.1, shortbangs: 1.05, bangs: 1.03 };
  const hairOuter = R * ((HAIR_R[look.hair || 'bangs'] || 1.03) + (look.volume ? 0.06 : 0)); // 볼륨 있는 머리는 헤드폰도 그만큼 바깥으로
  // 긴 머리: 머리 적도 아래로 떨어지는 길이 (true면 기본 0.42)
  const drop = look.long ? (look.long === true ? 0.55 : look.long) : 0;
  const curtainWave = look.wavy ? 0.018 : 0;
  // 긴 머리인데 아래 머리 모양이 한 덩어리 방식이 아니면, 같은 방식의 긴 머리로 그린다
  if (drop && (!look.hair || look.hair === 'bangs' || look.hair === 'shortbangs')) {
    const shell = new THREE.Mesh(hairShell(R * 1.07, { frontEnd: look.hat ? 0.42 : 0.4, drop, curtainWave }), hm);
    shell.position.y = 0.02;
    headG.add(shell);
  }
  if (look.hair === 'bob') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(R * 1.05, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.52), hm);
    cap.position.y = 0.02;
    headG.add(cap);
    // 얼굴 쪽(앞)은 비우고 옆·뒤만 감싼다
    const back = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.03, R * 1.06, 0.32, 28, 1, true, Math.PI * 0.28, Math.PI * 1.44), hm);
    back.position.y = -0.12;
    headG.add(back);
  } else if (look.hair === 'bun') {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(R * 1.04, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.45), hm);
    headG.add(cap);
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), hm);
    bun.position.set(0, R + 0.08, -0.12);
    headG.add(bun);
  } else if (look.hair === 'spiky') {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.24, 8), hm);
      spike.position.set(Math.cos(a) * 0.22, R - 0.02, Math.sin(a) * 0.22 - 0.05);
      spike.rotation.set(Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6);
      headG.add(spike);
    }
  } else if (look.hair === 'curly') {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      if (a > Math.PI * 0.2 && a < Math.PI * 0.8) continue; // 얼굴 앞은 비운다
      const c = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), hm);
      c.position.set(Math.cos(a) * 0.32, 0.2 + Math.sin(i * 1.7) * 0.05, Math.sin(a) * 0.3 - 0.06);
      headG.add(c);
    }
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 12), hm);
    top.position.set(0, 0.28, -0.05);
    headG.add(top);
  } else if (look.hair === 'slick') {
    // 뒤로 넘긴 머리: 매끈한 반구 + 앞쪽 살짝 솟은 볼륨
    const cap = new THREE.Mesh(new THREE.SphereGeometry(R * 1.03, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.4), hm);
    cap.position.set(0, 0.05, -0.02);
    headG.add(cap);
    const quiff = new THREE.Mesh(new THREE.SphereGeometry(0.2, 18, 12), hm);
    quiff.scale.set(1.4, 0.55, 0.9);
    quiff.position.set(0, R - 0.02, 0.12);
    headG.add(quiff);
  } else if (look.hair === 'idol') {
    // 뭉게뭉게한 볼륨 머리 + 앞머리
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      if (a > Math.PI * 0.25 && a < Math.PI * 0.75) continue;
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.16, 18, 12), hm);
      puff.position.set(Math.cos(a) * 0.3, 0.16 + Math.sin(i) * 0.04, Math.sin(a) * 0.28 - 0.04);
      headG.add(puff);
    }
    const top = new THREE.Mesh(new THREE.SphereGeometry(R * 1.04, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.45), hm);
    top.position.y = 0.06;
    headG.add(top);
    const bang = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), hm);
    bang.scale.set(1.6, 0.6, 0.6);
    bang.position.set(0.05, 0.2, R - 0.1);
    bang.rotation.z = -0.2;
    headG.add(bang);
  } else if (look.hair === 'shaggy') {
    // 한쪽 가르마 단발: 가르마에서 한쪽은 짧게, 반대쪽은 사선으로 길게 흘러내려 눈을 살짝 덮고,
    // 옆머리는 턱 아래까지 매끈하게 떨어진다 (한 덩어리)
    const PART = Math.PI / 2 + Math.PI * 0.1; // 가르마 위치 (얼굴 정면에서 살짝 옆)
    const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    const ss = THREE.MathUtils.smoothstep;
    const endFn = (phi) => {
      const d = wrap(phi - PART);
      return d >= 0
        ? 0.31 + 0.17 * ss(d, 0, Math.PI * 0.32)                                // 짧은 쪽: 이마 위 → 옆에서 눈썹 높이
        : 0.31 + 0.3 * Math.min(1, -d / (Math.PI * 0.55));                      // 긴 쪽: 완만한 직선 사선 (눈은 가리지 않는다)
    };
    const shell = new THREE.Mesh(hairShell(R * 1.08, { backEnd: 0.76, endFn, drop, curtainWave }), hm);
    shell.position.y = 0.02;
    headG.add(shell);
  } else if (look.hair === 'perm') {
    // 뽀글머리: 머리에 붙은 한 덩어리 + 잔잔한 굴곡, 끝선은 물결 따라
    const shell = new THREE.Mesh(hairShell(R * 1.1, { frontEnd: 0.53, backEnd: 0.62, wave: drop ? 0 : 0.05, waves: 8, bump: 0.018, bumpFreq: 18, symmetric: true, drop, curtainWave }), hm); // 앞머리가 눈을 덮을 만큼, 좌우 대칭
    shell.position.y = 0.02;
    headG.add(shell);
  } else if (look.hair === 'idolsoft') {
    // 아이돌 머리: 매끈한 한 덩어리 + 정수리 볼륨 + 끝이 뾰족뾰족한 앞머리 (뿔을 따로 붙이지 않고 머리선 모양으로)
    const tri = (x) => 1 - Math.abs(((x % 1) + 1) % 1 * 2 - 1); // 0→1→0 삼각파
    const endFn = (phi) => {
      const d = phi - Math.PI / 2;
      return 0.41 + 0.06 * tri(d / (Math.PI * 0.075) + 0.5); // 앞머리 끝이 지그재그 (눈썹 바로 위까지)
    };
    const shell = new THREE.Mesh(hairShell(R * 1.07, { backEnd: 0.6, endFn, wave: drop ? 0 : 0.02, waves: 10, drop, curtainWave }), hm);
    shell.scale.set(1, 1.06, 1); // 정수리 볼륨
    shell.position.y = 0.03;
    headG.add(shell);
    const tieM = m(look.tieColor || '#f4f1ea');
    if (look.tails === 'twin') {
      // 트윈테일: 양옆 위쪽에서 묶어 바깥으로 살짝 벌어지며 내려온다
      for (const sgn of [-1, 1]) {
        const at = new THREE.Group();
        at.position.set(sgn * 0.37, 0.27, -0.2);
        at.rotation.z = sgn * 0.32;
        const tail = new THREE.Mesh(tailGeo(0.78, 0.15, 0.12), hm);
        tail.rotation.y = sgn * Math.PI / 2; // 휘는 방향(+z)을 바깥으로
        at.add(tail);
        const tie = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 12), tieM);
        at.add(tie);
        headG.add(at);
      }
    } else if (look.tails === 'pony') {
      // 하이 포니테일: 뒤통수 위에서 묶어 뒤로 둥글게 흘러내린다
      const at = new THREE.Group();
      at.position.set(0, 0.33, -0.33);
      at.rotation.x = 1.25; // 처음엔 뒤로 뻗었다가
      const tail = new THREE.Mesh(tailGeo(0.8, 0.15, 0.6), hm); // 아래로 둥글게 떨어진다
      at.add(tail);
      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.025, 10, 24), tieM);
      tie.rotation.x = Math.PI / 2;
      tie.position.y = -0.02;
      at.add(tie);
      headG.add(at);
    }
  } else if (look.hair === 'mrock' && ['shagbob', 'moptop', 'messylong'].includes(look.rockStyle)) {
    // 락커 머리: 헝클어진 볼륨 + 굵은 덩어리로 나뉜 끝 (깃털처럼 잘게 쪼개지 않는다)
    const ss = THREE.MathUtils.smoothstep;
    const st = look.rockStyle;
    const tri = (x) => 1 - Math.abs((((x % 1) + 1) % 1) * 2 - 1);
    const HR = R * (st === 'moptop' ? 1.12 : 1.09);
    const rDrop = st === 'messylong' ? 0.36 : st === 'shagbob' ? 0.24 : 0.16;
    const lowEnd = 0.5 + rDrop / (Math.PI * HR);
    const PART = Math.PI / 2 + Math.PI * (st === 'messylong' ? 0 : 0.1);
    const sm = (x) => 0.5 - 0.5 * Math.cos(Math.PI * 2 * x); // 뾰족한 지그재그 대신 둥근 물결
    const chunk = (phi, amp, per) => amp * (sm(phi / (Math.PI * per)) * 0.75 + sm(phi / (Math.PI * per * 0.6) + 0.3) * 0.25);
    const endFn = (phi) => {
      const d = Math.abs(Math.atan2(Math.sin(phi - Math.PI / 2), Math.cos(phi - Math.PI / 2)));
      const a = Math.atan2(Math.sin(phi - PART), Math.cos(phi - PART));
      if (st === 'moptop') {
        // 눈썹을 덮는 무거운 앞머리 → 귀를 덮는 옆 → 목덜미
        // mopBang: 앞머리 끝 높이 (0.46 눈썹 · 0.56쯤이면 눈을 덮는 더벅머리). mopChunk: 끝이 덩어리로 들쭉날쭉한 정도
        const bang = look.mopBang ?? 0.46;
        const e = d < Math.PI * 0.3 ? bang : Math.max(bang, 0.6) + (lowEnd - Math.max(bang, 0.6)) * ss(d, Math.PI * 0.5, Math.PI * 0.85);
        return e + chunk(phi, look.mopChunk ?? 0.025, 0.07);
      }
      if (st === 'messylong') {
        // 가운데 가르마: 앞은 양옆으로 갈라져 흘러내리고 옆·뒤는 어깨까지
        if (d < Math.PI * 0.3) return 0.3 + 0.22 * ss(d, 0, Math.PI * 0.28);
        return lowEnd - chunk(phi, 0.06, 0.16); // 굵고 둥근 덩어리
      }
      // shagbob: 사선 앞머리가 눈가로 흘러내리고, 옆·뒤는 턱 길이로 층져서 끝이 덩어리로 갈라진다
      if (d < Math.PI * 0.3) return (a >= 0 ? 0.33 + 0.15 * ss(a, 0, Math.PI * 0.3) : 0.33 + 0.24 * Math.min(1, -a / (Math.PI * 0.5))) + chunk(phi, 0.03, 0.06);
      return lowEnd - chunk(phi, 0.07, 0.1);
    };
    const shell = solidShell(HR, { endFn, drop: rDrop + 0.02, noBlend: true, flare: st === 'moptop' ? 0.1 : 0.32, bulge: 0.04, softTop: st === 'messylong' ? 0.2 : 0, segs: [124, 96], capGap: 0.09 }, 0.04, hm);
    shell.scale.set(1, st === 'moptop' ? 1.06 : 1.08, 1); // 정수리 볼륨
    shell.position.y = 0.03;
    headG.add(shell);
  } else if (look.hair === 'mrock') {
    // 남자 락커: 한쪽 가르마 앞머리 + 스타일별 옆·뒷머리 (두께 있는 덩어리)
    const ss = THREE.MathUtils.smoothstep;
    const style = look.rockStyle || 'shag';
    const HR = R * 1.07;
    const PART = Math.PI / 2 + Math.PI * 0.1;
    const rDrop = style === 'long' ? 0.32 : style === 'mullet' ? 0.36 : 0.14;
    const lowEnd = 0.5 + rDrop / (Math.PI * HR);
    const endFn = (phi) => {
      const a = Math.atan2(Math.sin(phi - PART), Math.cos(phi - PART));
      const d = Math.abs(Math.atan2(Math.sin(phi - Math.PI / 2), Math.cos(phi - Math.PI / 2)));
      if (d < Math.PI * 0.3) return a >= 0 ? 0.31 + 0.17 * ss(a, 0, Math.PI * 0.32) : 0.31 + 0.3 * Math.min(1, -a / (Math.PI * 0.55));
      if (style === 'long') return lowEnd;
      if (style === 'mullet') return 0.5 + (lowEnd - 0.5) * ss(d, Math.PI * 0.6, Math.PI * 0.85); // 옆은 귀 높이, 뒤만 목 아래까지 길게
      return 0.6 + (lowEnd - 0.6) * ss(d, Math.PI * 0.5, Math.PI * 0.85);                            // 옆은 귀를 덮고 뒤는 목덜미
    };
    const shell = solidShell(HR, { endFn, drop: rDrop, noBlend: true, flare: style === 'shag' ? -0.22 : 0, bulge: style === 'long' ? 0.03 : 0, segs: [124, 96] }, 0.04, hm);
    shell.scale.set(1, 1.05, 1);
    shell.position.y = 0.03;
    headG.add(shell);
  } else if (look.hair === 'mballad') {
    // 남자 발라더: 앞머리와 머리가 한 덩어리 (이마 위에 턱이 지지 않게), 귀 위를 덮고 목덜미까지 단정하게
    const ss = THREE.MathUtils.smoothstep;
    const part = look.balladStyle === 'part';
    const PART = Math.PI / 2 + Math.PI * (look.partPos ?? 0.15); // partPos: 가르마 위치 (0 = 5:5, 0.06 ≈ 6:4, 0.15 ≈ 2:8)
    const endFn = (phi) => {
      const d = Math.abs(Math.atan2(Math.sin(phi - Math.PI / 2), Math.cos(phi - Math.PI / 2)));
      let bang;
      if (part) {
        // 가르마펌: 한쪽으로 넘겨 이마가 살짝 보인다
        const a = Math.atan2(Math.sin(phi - PART), Math.cos(phi - PART));
        const p0 = look.partLow ? 0.37 : 0.3; // partLow: 가르마가 시작하는 높이를 내려 이마를 덜 드러낸다
        bang = a >= 0 ? p0 + (0.5 - p0) * ss(a, 0, Math.PI * 0.25) : p0 + (0.46 - p0) * ss(-a, 0, Math.PI * 0.4);
      } else {
        bang = 0.44; // 덮머: 이마를 덮는 반듯한 앞머리
      }
      const side = 0.55 + 0.09 * ss(d, Math.PI * 0.55, Math.PI * 0.9);
      const t = ss(d, Math.PI * 0.24, Math.PI * 0.36);
      return bang * (1 - t) + side * t;
    };
    const shell = new THREE.Mesh(hairShell(R * 1.06, { endFn, noBlend: true, drop: 0.2, flare: -0.2, segs: [124, 96] }), hm);
    shell.scale.set(1, part ? 1.1 : 1.05, 1); // 가르마펌은 정수리 볼륨을 더
    shell.position.y = 0.03;
    headG.add(shell);
  } else if (look.hair === 'midol') {
    // 남자 아이돌: 지그재그 앞머리 → 볼 쪽으로 흘러내리는 옆머리 → 귀를 덮고 → 목덜미까지 감싸는 뒷머리 (끝은 작고 둥근 물결)
    const ss = THREE.MathUtils.smoothstep;
    const tri = (x) => 1 - Math.abs((((x % 1) + 1) % 1) * 2 - 1);
    const sm = (x) => 0.5 - 0.5 * Math.cos(Math.PI * 2 * x);
    const longer = look.hairLen === 'long';
    const endFn = (phi) => {
      const d = Math.abs(Math.atan2(Math.sin(phi - Math.PI / 2), Math.cos(phi - Math.PI / 2)));
      const bang = 0.41 + 0.06 * tri((phi - Math.PI / 2) / (Math.PI * 0.075) + 0.5);          // 지그재그 앞머리 (그대로)
      const sb = look.sideBack ? 0.1 : 0; // sideBack: 옆머리 시작점을 뒤로 → 얼굴이 넓게 보인다
      const side = (longer ? 0.6 : 0.56) + 0.035 * Math.exp(-(((d - Math.PI * (0.34 + sb)) / (Math.PI * 0.06)) ** 2)) // 볼 쪽으로 흘러내리는 옆머리
        + (longer ? 0.1 : 0.08) * ss(d, Math.PI * 0.55, Math.PI * 0.9)                        // 목덜미까지
        + 0.012 * sm(phi / (Math.PI * 0.14));                                                  // 둥근 물결 끝 (넓은 간격 → 찢어진 것처럼 보이지 않게)
      const t = ss(d, Math.PI * (0.2 + sb), Math.PI * (0.3 + sb));
      return bang * (1 - t) + side * t;
    };
    const shell = new THREE.Mesh(hairShell(R * 1.07, { endFn, noBlend: true, drop: 0.24, flare: -0.18, segs: [124, 96], hug: look.hug ? R * 0.06 : 0 }), hm);
    shell.scale.set(1, 1.06, 1); // 정수리 볼륨
    shell.position.y = 0.03;
    headG.add(shell);
  } else if (look.hair === 'mcurl') {
    // 남자 컬 펌: 동그란 컬이 머리 전체를 덮는 한 덩어리 (히피펌과 같은 컬 방식), 앞머리 끝도 컬 모양으로 동글동글
    const ss = THREE.MathUtils.smoothstep;
    const huge = look.curlVol === 'huge';
    const big = look.curlVol === 'big' || huge;
    const endFn = (phi) => {
      const d = Math.abs(Math.atan2(Math.sin(phi - Math.PI / 2), Math.cos(phi - Math.PI / 2)));
      const sb = look.sideBack ? 0.07 : 0; // sideBack: 옆머리가 내려오기 시작하는 곳을 뒤로
      let e = 0.44 + (big ? 0.14 : 0.11) * ss(d, Math.PI * (0.25 + sb), Math.PI * (0.42 + sb)) + (big ? 0.12 : 0.08) * ss(d, Math.PI * 0.55, Math.PI * 0.9);
      e += look.fineEdge === 'mid' ? 0.023 * Math.abs(Math.sin(phi * 16)) : look.fineEdge ? 0.016 * Math.abs(Math.sin(phi * 21)) : 0.03 * Math.abs(Math.sin(phi * 11)); // 끝선이 동그란 컬로 이어진다 (fineEdge: 작고 촘촘한 물결)
      return e;
    };
    const shell = new THREE.Mesh(hairShell(R * (huge ? 1.16 : big ? 1.1 : 1.06), { endFn, noBlend: true, drop: 0.22, flare: huge ? 0.38 : big ? 0.2 : -0.15, curl: look.curlAmt ?? (huge ? 0.05 : big ? 0.045 : 0.036), curlSize: big ? 0.09 : 0.075, curlJitter: look.curlJitter || 0, segs: [160, 128], hug: look.hug ? R * (huge ? 0.12 : big ? 0.08 : 0.05) : 0 }), hm);
    shell.scale.set(huge ? 1.04 : 1, huge ? 1.13 : big ? 1.08 : 1.04, huge ? 1.04 : 1);
    shell.position.y = 0.03;
    headG.add(shell);
  } else if (look.hair === 'mbasic') {
    // 남자 기본 짧은 머리: 일자 앞머리 → (끊김 없이) 귀 앞 짧은 구레나룻 → 귀 위를 덮는 옆머리 → 목덜미까지 감싸는 뒷머리
    const ss = THREE.MathUtils.smoothstep;
    const full = look.hairLen === 'full'; // full: 옆·뒤가 조금 더 길고 덥수룩하게
    const endFn = (phi) => {
      const d = Math.abs(Math.atan2(Math.sin(phi - Math.PI / 2), Math.cos(phi - Math.PI / 2)));
      let e = 0.42;                                                          // 일자 앞머리
      if (look.hairLen === 'even') return 0.455;                             // 앞·옆·뒤 모두 같은 높이의 일자 (조금 내린 머리선)
      if (look.hairLen === 'round') {
        // 앞·옆은 지금 기본 머리처럼 같은 높이의 동그란 선, 귀 뒤부터 뒤통수만 목덜미까지 덮는다
        return e + 0.22 * ss(d, Math.PI * 0.58, Math.PI * 0.9);
      }
      e += (full ? 0.13 : 0.1) * ss(d, Math.PI * 0.26, Math.PI * 0.36);      // 옆으로 내려와
      e += 0.035 * Math.exp(-(((d - Math.PI * 0.4) / (Math.PI * 0.06)) ** 2)); // 귀 앞 구레나룻 (넓고 완만하게)
      e += (full ? 0.14 : 0.1) * ss(d, Math.PI * 0.6, Math.PI * 0.92);      // 뒤통수 → 목덜미
      return e;
    };
    const shell = new THREE.Mesh(hairShell(R * 1.06, { endFn, noBlend: true, drop: 0.2, flare: -0.28, segs: [96, 72] }), hm); // 목덜미 쪽은 머리 곡면을 따라 안으로
    shell.scale.set(1, 1.04, 1);
    shell.position.y = 0.03;
    headG.add(shell);
  } else if (look.hair === 'sidepart') {
    // 옆 가르마, 앞머리 없이 이마를 드러내고 양옆으로 넘긴 머리 (long: 길이 — 단발이면 턱선)
    const PART = Math.PI / 2 + Math.PI * 0.13;
    const ss = THREE.MathUtils.smoothstep;
    const sDrop = drop || 0.22;
    const vol = look.volume || 0; // 머리숱: 1 = 정수리·옆을 살짝 부풀림, 2 = 아래쪽도 둥글게
    const HR = R * (1.07 + 0.025 * Math.min(vol, 1));
    const sEnd = 0.5 + sDrop / (Math.PI * HR);
    const center = look.part === 'center'; // 가운데 가르마 (여자 인디 똥머리와 같은 머리선)
    // partShift: 가르마를 옆으로 옮긴다 (π 단위, 0.06 ≈ 6:4)
    const PC = Math.PI / 2 + Math.PI * (look.partShift || 0);
    // hem: 끝선을 일자 대신 얼굴 옆은 조금 짧고 뒤로 갈수록 길게
    const hemAt = (d) => (look.hem
      ? sEnd - 0.05 * (1 - ss(d, Math.PI * 0.32, Math.PI * 0.7))
        - 0.07 * (1 - Math.sqrt(Math.max(0, 1 - (1 - THREE.MathUtils.clamp((d - Math.PI * 0.34) / (Math.PI * 0.14), 0, 1)) ** 2))) // 얼굴 쪽 아래 모서리를 둥글게 (직각으로 꺾이지 않게)
      : sEnd);
    const endFn = (phi) => {
      const a = Math.atan2(Math.sin(phi - PART), Math.cos(phi - PART));
      const d = Math.abs(Math.atan2(Math.sin(phi - Math.PI / 2), Math.cos(phi - Math.PI / 2)));
      if (center) {
        // 머리선이 관자놀이에서 꺾이지 않고 옆머리로 부드럽게 이어져 내려가게 (계단 모양 턱이 안 생기게)
        if (d >= Math.PI * 0.34) return hemAt(d);
        // 가르마 자리가 가장 높고(뾰족한 꼭짓점), 양옆으로 자연스럽게 둥글게 내려간다 (ㅅ자를 둥글린 모양).
        // 가르마가 옆으로 옮겨지면 넓은 쪽은 완만하게, 좁은 쪽은 조금 빨리 내려간다.
        const ap = Math.atan2(Math.sin(phi - PC), Math.cos(phi - PC));            // 가르마 기준 부호 있는 각도
        const span = Math.PI * 0.3 - Math.sign(ap) * (PC - Math.PI / 2);         // 가르마에서 그쪽 관자놀이까지
        const t = Math.min(1, Math.abs(ap) / Math.max(span, Math.PI * 0.15));
        const e = 0.12;                                                            // 꼭짓점을 살짝 둥글게 (뾰족한 M자 이마가 되지 않게)
        const tr = (Math.hypot(t, e) - e) / (Math.hypot(1, e) - e);
        const line = 0.27 + 0.15 * Math.sin(tr * Math.PI / 2);                     // 위에서 빨리, 옆에서 완만하게 내려간다
        return THREE.MathUtils.lerp(line, hemAt(Math.PI * 0.34), ss(d, Math.PI * 0.22, Math.PI * 0.34));
      }
      if (d >= Math.PI * 0.3) return sEnd;                           // 얼굴 옆부터는 수직으로 곧게 떨어진다 (에펠탑처럼 벌어지지 않게)
      return a >= 0 ? 0.27 + 0.2 * ss(a, 0, Math.PI * 0.22)        // 짧은 쪽: 가르마에서 바로 옆으로
                    : 0.27 + 0.2 * ss(-a, 0, Math.PI * 0.45);       // 긴 쪽: 이마를 비스듬히 지나 넘어간다
    };
    // softEdge: 얼굴 둘레 단면을 얇고 연하게 (후드 구멍처럼 검은 테두리가 두껍게 보이지 않게)
    const shell = solidShell(HR, { endFn, drop: sDrop, noBlend: true, flare: sDrop > 0.3 ? -0.12 : 0, segs: [124, 96], capGap: center ? 1 : undefined, forward: look.forward || 0, bulge: vol >= 2 ? 0.06 : 0, cCurl: look.hem ? 0.07 : 0, cCurlMax: 0.38, cCurlFade: [0.3, 0.75], innerShade: look.softEdge ? 0.82 : undefined }, look.softEdge ? 0.022 : 0.045, hm); // 가운데 가르마는 끝단을 끊지 않고 한 줄로 이어 계단이 안 생기게
    shell.scale.set(1 + 0.03 * Math.min(vol, 1), 1.05 + 0.02 * Math.min(vol, 1), 1 + 0.03 * Math.min(vol, 1)); // 볼륨: 머리통에 딱 붙지 않게 살짝 크게
    shell.position.y = 0.03;
    headG.add(shell);
    if (center) {
      // 가운데 가르마 선
      // partLine 'soft': 짧고 어둡게 (금이 간 것처럼 보이지 않게). 끝은 머리선 꼭짓점(0.27π)보다 위에서 멈춰 이마로 벗어나지 않는다
      const soft = look.partLine === 'soft';
      const line = hairStrip(HR + 0.002, { phiC: PC, phiW: Math.PI * (soft ? 0.005 : 0.007), th0: Math.PI * (soft ? 0.19 : 0.17), th1: Math.PI * 0.262, taper: 0.5 }, m(soft ? new THREE.Color(look.hairColor).offsetHSL(0, 0, 0.1) : new THREE.Color(look.skin).offsetHSL(0, 0, -0.12)));
      line.scale.copy(shell.scale);
      line.position.copy(shell.position);
      headG.add(line);
    }
  } else if (look.hair === 'longc') {
    // 긴 생머리 + C컬: 정수리 볼륨, 일자 앞머리, 곧게 떨어지다 끝이 안으로 둥글게 말린다 (두께가 보인다)
    const HR = R * 1.1;
    const lDrop = drop || 0.62;
    const lEnd = 0.5 + lDrop / (Math.PI * HR);
    const endFn = (phi) => {
      const d = Math.abs(Math.atan2(Math.sin(phi - Math.PI / 2), Math.cos(phi - Math.PI / 2)));
      return d < Math.PI * 0.28 ? 0.43 : lEnd;
    };
    const shell = new THREE.Mesh(hairShell(HR, { endFn, drop: lDrop, noBlend: true, flare: 0.05, cCurl: 0.11, segs: [80, 96] }), hm);
    shell.scale.set(1, 1.06, 1);
    shell.position.y = 0.03;
    headG.add(shell);
  } else if (look.hair === 'bigwave') {
    // 굵은 웨이브: 커튼뱅 + 어깨까지 오는 바탕 머리 위에, 통통한 S자 다발들이 옆·뒤로 늘어진다
    const ss = THREE.MathUtils.smoothstep;
    const HR = R * 1.08;
    const endFn = (phi) => {
      const d = Math.abs(Math.atan2(Math.sin(phi - Math.PI / 2), Math.cos(phi - Math.PI / 2)));
      return 0.37 + 0.13 * ss(d, Math.PI * 0.02, Math.PI * 0.26);
    };
    const shell = new THREE.Mesh(hairShell(HR, { endFn, drop: 0.16, flare: 0.25 }), hm);
    shell.scale.set(1, 1.05, 1);
    shell.position.y = 0.03;
    headG.add(shell);
    const offs = [0.33, 0.45, 0.57, 0.69, 0.81, 0.93];
    const list = [];
    for (const o of offs) { list.push(Math.PI / 2 + o * Math.PI); list.push(Math.PI / 2 - o * Math.PI); }
    list.push(-Math.PI / 2);
    list.forEach((phi, i) => {
      const r = HR * 1.0;
      const lock = new THREE.Mesh(waveLockGeo(0.58 + 0.06 * Math.sin(i * 2.1), 0.085, 0.045, i * 1.3), hm);
      lock.position.set(-r * Math.cos(phi), 0.0, r * Math.sin(phi));
      lock.rotation.y = Math.atan2(-Math.cos(phi), Math.sin(phi)); // local +z → 바깥(머리 중심에서 먼 쪽)
      headG.add(lock);
    });
  } else if (look.hair === 'wavy') {
    // 긴 웨이브펌 + 커튼뱅: 가운데서 갈라진 앞머리가 양옆 광대 쪽으로 흘러내려 옆머리와 이어진다
    const ss = THREE.MathUtils.smoothstep;
    const endFn = (phi) => {
      const d = Math.abs(Math.atan2(Math.sin(phi - Math.PI / 2), Math.cos(phi - Math.PI / 2)));
      return 0.37 + 0.13 * ss(d, Math.PI * 0.02, Math.PI * 0.26);
    };
    const shell = new THREE.Mesh(hairShell(R * 1.08, { endFn, drop: drop || 0.6, flare: 0.12, locks: 0.04, segs: [96, 96] }), hm);
    shell.scale.set(1, 1.04, 1);
    shell.position.y = 0.03;
    headG.add(shell);
  } else if (look.hair === 'topbun') {
    // 똥머리: 이마를 드러내고 뒤로 넘겨 묶은 머리 + 정수리 뒤쪽에 동그랗게 말아 올린 번
    const HR = R * 1.04;
    const vol = (look.volume || 0) * R * 0.045; // volume: 머리선은 두피에 붙인 채 정수리·뒤쪽만 살짝 부풀린다 (번 크기는 그대로)
    const ss = THREE.MathUtils.smoothstep;
    const bangs = look.bangs || 'none';
    // 앞머리 종류에 따라 머리선: 가르마는 가운데가 높고 옆으로 내려온다
    const endFn = bangs === 'part'
      ? (phi) => { const d = Math.abs(Math.atan2(Math.sin(phi - Math.PI / 2), Math.cos(phi - Math.PI / 2))); return 0.29 + 0.13 * ss(d, Math.PI * 0.03, Math.PI * 0.3); }
      : null;
    const shell = new THREE.Mesh(hairShell(HR, { frontEnd: bangs === 'none' ? 0.34 : 0.3, backEnd: 0.6, symmetric: !endFn, endFn, volume: vol }), hm);
    shell.position.y = 0.02;
    headG.add(shell);
    const strips = new THREE.Group();
    strips.position.y = 0.02;
    headG.add(strips);
    const PI = Math.PI;
    if (bangs === 'seethrough') {
      // 시스루뱅: 가는 가닥이 사이사이 이마가 비치게 내려온다
      // 넓은 가닥이 위에서는 서로 겹쳐 이어지고, 끝으로 갈수록 뾰족하게 모여 그 사이로 이마가 비친다
      for (let k = -3; k <= 3; k++) {
        strips.add(hairStrip(HR + 0.006 + (k % 2 ? 0.002 : 0), { phiC: PI / 2 + k * PI * 0.06, phiW: PI * 0.085, th0: PI * 0.2, th1: PI * (0.41 + 0.02 * ((k + 7) % 3)), taper: 0.9, bend: k * 0.01 }, hm));
      }
    } else if (bangs === 'blunt') {
      // 일자 앞머리
      strips.add(hairStrip(HR + 0.006, { phiC: PI / 2, phiW: PI * 0.56, th0: PI * 0.2, th1: PI * 0.43, taper: 0 }, hm));
    }
    if ((bangs === 'seethrough' || bangs === 'part') && look.strands !== false) {
      // 귀 앞으로 내려오는 잔머리 (양쪽)
      for (const sgn of [-1, 1]) {
        // 머리선 안쪽에서 시작해, 위는 도톰하고 끝은 뾰족하게, 볼에서 살짝 떠서 S자로
        strips.add(hairStrip(HR + 0.003, { phiC: PI / 2 + sgn * PI * 0.3, phiW: PI * 0.075, th0: PI * 0.34, th1: PI * 0.64, taper: 0.92, bend: sgn * 0.06, lift: 0.05, wave: -sgn * 0.035 }, hm));
      }
    }
    if (bangs === 'part') {
      // 가운데 가르마 선
      strips.add(hairStrip(HR + 0.002, { phiC: PI / 2, phiW: PI * 0.007, th0: PI * 0.17, th1: PI * 0.29, taper: 0.5 }, m(new THREE.Color(look.skin).offsetHSL(0, 0, -0.12))));
    }
    // 헤드폰 머리띠를 피해서 정수리에서 살짝 뒤로
    const A = look.bunPos === 'low' ? 1.75 : 0.45; // low: 뒤통수 아래 낮게 묶은 머리
    const dir = new THREE.Vector3(0, Math.cos(A), -Math.sin(A));
    const bunGeo = softWave(new THREE.SphereGeometry(0.22, 40, 30), 0.013, 30); // 살짝 부스스하게
    const bun = new THREE.Mesh(bunGeo, hm);
    bun.scale.set(1.05, 0.88, 1);
    bun.position.copy(dir).multiplyScalar(HR + vol + 0.13).add(new THREE.Vector3(0, 0.02, 0));
    bun.lookAt(bun.position.clone().add(dir));
    bun.rotateX(Math.PI / 2);
    headG.add(bun);
    // 묶은 끈
    const tie = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.024, 10, 28), m(look.hairTie || '#c9a24a'));
    tie.position.copy(dir).multiplyScalar(HR + vol - 0.005).add(new THREE.Vector3(0, 0.02, 0));
    tie.lookAt(tie.position.clone().add(dir));
    headG.add(tie);
  } else if (look.hair === 'wolf') {
    // 울프컷: 정수리 볼륨 + 눈썹까지 오는 들쭉날쭉한 앞머리 + 귀 높이의 짧은 옆머리 + 목덜미로 삐죽삐죽 내려오는 뒷머리
    const HR = R * 1.07;
    const ss = THREE.MathUtils.smoothstep;
    const tri = (x) => 1 - Math.abs((((x % 1) + 1) % 1) * 2 - 1);
    const wDrop = drop || 0.45;
    const backEndV = 0.5 + wDrop / (Math.PI * HR) - 0.03;
    const endFn = (phi) => {
      const d = Math.abs(Math.atan2(Math.sin(phi - Math.PI / 2), Math.cos(phi - Math.PI / 2)));
      if (d < Math.PI * 0.27) return 0.44 + 0.045 * tri(phi / (Math.PI * 0.07));          // 앞머리: 눈썹 위 지그재그
      const sideT = ss(d, Math.PI * 0.27, Math.PI * 0.4);                                // 옆: 광대~귀 높이
      const backT = ss(d, Math.PI * 0.5, Math.PI * 0.8);                                 // 뒤: 목덜미까지 길게
      const base = 0.55 + 0.13 * sideT + (backEndV - 0.68) * backT; // 옆: 볼~턱, 뒤: 목덜미
      return base + (0.035 + 0.04 * backT) * tri(phi / (Math.PI * 0.085) + 0.3);         // 층을 낸 뾰족한 끝
    };
    const shell = new THREE.Mesh(hairShell(HR, { endFn, drop: wDrop, noBlend: true, flare: 0.35 }), hm);
    shell.scale.set(1, 1.07, 1); // 정수리 볼륨
    shell.position.y = 0.03;
    headG.add(shell);
  } else if (look.hair === 'pixie') {
    if (look.pixieStyle === 'textured') {
      // 비교용 opt-in. 미지정/'classic'은 아래의 기존 픽시를 그대로 사용한다.
      // lift: 정수리 높이(월드 단위), sweep: 가닥의 옆 흐름(rad), fringe/crop: 끝 각도(π 단위).
      // chop: 불규칙한 층·끝선의 강도(0~1). 모든 표면을 한 메시로 이어 붙여 두피 틈을 막는다.
      const clamp = THREE.MathUtils.clamp, ss = THREE.MathUtils.smoothstep;
      const lift = clamp(look.pixieLift ?? 0.065, 0.025, 0.11);
      const sweep = clamp(look.pixieSweep ?? 0.35, 0, 0.6);
      const fringe = clamp(look.pixieFringe ?? 0.405, 0.34, 0.45);
      const crop = clamp(look.pixieCrop ?? 0.45, 0.41, 0.49);
      const chop = clamp(look.pixieChop ?? 0.75, 0, 1);
      const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
      const bump = (a, width) => Math.max(0, 1 - (a / width) ** 2) ** 2;
      // 폭·길이·간격이 다른 앞머리 끝. 비대칭 사선 사이를 짧게 쳐 넓은 조각만 남긴다.
      const cuts = [
        [-1.12, 0.012], [-0.92, 0], [-0.75, 0.025], [-0.51, 0],
        [-0.35, 0.045], [-0.10, 0], [0.10, 0.032], [0.34, 0],
        [0.49, 0.052], [0.75, 0], [0.91, 0.025], [1.10, 0],
      ];
      const cutAt = a => {
        for (let k = 1; k < cuts.length; k++) {
          if (a > cuts[k][0]) continue;
          const [x0, y0] = cuts[k - 1], [x1, y1] = cuts[k];
          return THREE.MathUtils.lerp(y0, y1, clamp((a - x0) / (x1 - x0), 0, 1));
        }
        return 0;
      };
      const endAt = phi => {
        const a = wrap(phi - Math.PI / 2), d = Math.abs(a);
        let bang = fringe - (0.055 + sweep * 0.12) * clamp(a / 0.9, -1, 1);
        // 눈 위는 짧게 제한하고, 긴 쪽 끝은 관자놀이에서만 더 내려간다.
        const limit = 0.465 + 0.035 * ss(d, 0.53, 0.95);
        bang = (bang + limit - Math.hypot(bang - limit, 0.012)) / 2;
        const cut = a + sweep * 0.12;
        // 조각 끝의 아주 작은 모서리만 둥글게 한다. 물결/톱니가 반복되는 끝선은 피한다.
        bang -= chop * (cutAt(cut - 0.018) + 2 * cutAt(cut) + cutAt(cut + 0.018)) / 4;
        let side = crop + 0.10 * ss(d, 1.85, 2.9);
        side -= 0.026 * bump(d - Math.PI / 2, 0.32); // 귀 둘레는 바짝 짧게
        side += 0.033 * bump(d - 1.19, 0.18); // 작은 구레나룻
        side += chop * 0.009 * (Math.sin(phi * 7 + 0.8) + 0.45 * Math.sin(phi * 11));
        return Math.PI * THREE.MathUtils.lerp(bang, side, ss(d, 0.82, 1.28));
      };
      // [방향, 시작/끝 위도, 폭, 높이]: 엇갈린 넓은 층을 같은 표면에서 솟게 한다.
      // 별도 공/띠를 덧붙이지 않고, 뿌리·양옆·끝의 높이를 0으로 이어 붙인다.
      const layers = [
        [0.18, -0.10, 0.78, 1.00, 1.20],
        [2.45, 0.18, 1.05, 0.91, 0.88],
        [4.30, 0.06, 1.26, 1.12, 0.74],
      ];
      const radiusAt = (theta, phi, end) => {
        const top = Math.max(0, Math.cos(theta));
        // 기본 볼륨은 끝선과 무관하게 정수리에서 옆으로 서서히 줄인다.
        // 조각마다 두께를 급히 줄이면 앞머리에 판 같은 벽/반복 능선이 생긴다.
        let r = R + 0.012 + 0.009 * top * top + lift * top ** 3.5
          * (1 + 0.32 * Math.sin(theta) * Math.cos(phi - 0.4));
        let texture = 0;
        for (const [center, start, finish, width, height] of layers) {
          const t = clamp((theta - start) / (finish - start), 0, 1);
          const across = wrap(phi - center + sweep * t * t);
          // 넓은 뿌리에서 가늘게 모이고, 층마다 높이가 다른 부드러운 쐐기 모양.
          texture += height * bump(across, width * (1 - 0.35 * t))
            * Math.sin(Math.PI * t) ** 1.5;
        }
        r += chop * (0.035 + lift * 0.30) * texture
          * ss(end - theta, 0, 0.35) * ss(theta, 0, 0.2);
        // 앞쪽은 넓은 한 다발만 비스듬히 흐르게 한다 (여러 평행 띠를 새기지 않는다).
        const flow = wrap(phi - Math.PI / 2 - 0.3 + sweep * ss(theta, 0.45, 1.35));
        r += chop * 0.018 * bump(flow, 0.68) * ss(theta, 0.35, 0.65)
          * (1 - ss(theta, 1.15, 1.5)) * ss(end - theta, 0, 0.2);
        return r;
      };
      const w = 160, h = 64, rimSteps = 6, innerR = R + 0.006;
      const positions = [], indices = [];
      const point = (r, theta, phi) => {
        positions.push(-r * Math.cos(phi) * Math.sin(theta), r * Math.cos(theta), r * Math.sin(phi) * Math.sin(theta));
      };
      point(radiusAt(0, 0, endAt(0)), 0, 0); // 정수리 꼭짓점은 하나만 공유
      let previous = null;
      const ring = sample => {
        const start = positions.length / 3;
        for (let x = 0; x < w; x++) sample(x * Math.PI * 2 / w);
        for (let x = 0; x < w; x++) {
          const a = start + x, b = start + (x + 1) % w;
          if (previous === null) indices.push(0, a, b);
          else {
            const c = previous + x, d = previous + (x + 1) % w;
            indices.push(c, a, d, d, a, b);
          }
        }
        previous = start;
      };
      for (let y = 1; y <= h; y++) ring(phi => {
        const end = endAt(phi), theta = end * y / h;
        point(radiusAt(theta, phi, end), theta, phi);
      });
      // 얇은 반원 림으로 안쪽까지 말아 닫는다. 평평한 절단면·벌어진 끝단이 없다.
      for (let y = 1; y <= rimSteps; y++) ring(phi => {
        const a = Math.PI * y / rimSteps, end = endAt(phi);
        const outerR = radiusAt(end, phi, end), half = (outerR - innerR) / 2;
        point(innerR + half * (1 + Math.cos(a)), end + half / innerR * Math.sin(a), phi);
      });
      for (let y = h - 1; y > 0; y--) ring(phi => point(innerR, endAt(phi) * y / h, phi));
      const pole = positions.length / 3;
      point(innerR, 0, 0);
      for (let x = 0; x < w; x++) indices.push(previous + x, pole, previous + (x + 1) % w);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      headG.add(new THREE.Mesh(geo, hm));
    } else {
      // 픽시컷: 귀가 드러나는 짧은 머리 + 한쪽으로 길게 넘긴 앞머리
      const HR = R * 1.05;
      const PART = Math.PI / 2 + Math.PI * 0.12;
      const ss = THREE.MathUtils.smoothstep;
      // 매끈한 끝선 하나로 이어지는 함수: 사선 앞머리 → (끊김 없이) 귀 앞 뾰족한 구레나룻 → 귀를 덮는 옆머리 → 목덜미
      const endFn = (phi) => {
        const a = Math.atan2(Math.sin(phi - PART), Math.cos(phi - PART)); // 가르마 기준 각도 (부호 = 짧은 쪽/긴 쪽)
        const d = Math.abs(Math.atan2(Math.sin(phi - Math.PI / 2), Math.cos(phi - Math.PI / 2)));
        const bang = 0.4 - 0.1 * THREE.MathUtils.clamp(a / (Math.PI * 0.3), -1, 1);    // 짧은 쪽 0.30 ~ 긴 쪽 0.50
        const side = 0.5 + 0.07 * ss(d, Math.PI * 0.55, Math.PI * 0.95);               // 귀 덮고 → 목덜미로 살짝 길게
        const t = ss(d, Math.PI * 0.22, Math.PI * 0.42);
        let end = bang * (1 - t) + side * t;
        end += 0.07 * Math.exp(-(((d - Math.PI * 0.42) / (Math.PI * 0.035)) ** 2));  // 귀 앞 구레나룻 끝
        return end;
      };
      const shell = new THREE.Mesh(hairShell(HR, { endFn, noBlend: true }), hm);
      shell.scale.set(1, 1.05, 1);
      shell.position.y = 0.03;
      headG.add(shell);
    }
  } else if (look.hair === 'twotone') {
    // 턱선 단발 + 안쪽 탈색: 바깥 머리(어두운 색) 아래로 안쪽 머리(밝은 색)가 살짝 더 길게 비친다
    const PART = Math.PI / 2 + Math.PI * 0.1;
    const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    const ss = THREE.MathUtils.smoothstep;
    const endFn = (phi) => {
      const d = wrap(phi - PART);
      return d >= 0 ? 0.31 + 0.17 * ss(d, 0, Math.PI * 0.32) : 0.31 + 0.3 * Math.min(1, -d / (Math.PI * 0.55));
    };
    const tDrop = drop || 0.2;
    const outer = new THREE.Mesh(hairShell(R * 1.08, { backEnd: 0.76, endFn, drop: tDrop, flare: 0.12 }), hm);
    outer.position.y = 0.02;
    headG.add(outer);
    // 안쪽 머리: 얼굴 앞쪽은 바깥 머리 속에 숨기고, 옆·뒤에서만 바깥 머리 아래로 비친다
    const iR = R * 1.045, iDrop = tDrop + 0.13, iEnd = 0.5 + iDrop / (Math.PI * iR);
    const innerEnd = (phi) => {
      const d = Math.abs(wrap(phi - Math.PI / 2));
      return d < Math.PI * 0.45 ? 0.3 : 0.3 + (iEnd - 0.3) * ss(d, Math.PI * 0.45, Math.PI * 0.55);
    };
    const inner = new THREE.Mesh(hairShell(iR, { endFn: innerEnd, drop: iDrop, noBlend: true, flare: 0.12 }), m(look.innerHair || '#c9302c'));
    inner.position.y = 0.02;
    headG.add(inner);
  } else if (look.hair === 'hippie') {
    // 히피펌: 뽀글뽀글한 컬이 온통 덮인 한 덩어리. 일자 단발과 같은 구조(앞머리 + 곧게 떨어지는 옆·뒷머리)에
    // 귀 아래로 부푸는 볼륨, 들쭉날쭉한 끝선
    const HR = R * (look.hat ? 1.03 : 1.06);
    const hFull = drop || 0.3, hBlobR = look.hBlob ? (look.hBlob === true ? 0.092 : look.hBlob) : 0;
    const hDrop = hFull - hBlobR * 0.9;   // 구름 덩이를 쓸 땐 속머리를 짧게 (덩이 아래로 곧은 자락이 삐져나오지 않게)
    const hEnd = 0.5 + hDrop / (Math.PI * HR);
    const endFn = (phi) => {
      const d = Math.abs(Math.atan2(Math.sin(phi - Math.PI / 2), Math.cos(phi - Math.PI / 2)));
      // hFlowEdge는 앞머리 연결부를 열린 격자로 만든다. 끝선은 작은 두 물결로 풀어 뾰족한 꼬리를 줄인다.
      if (look.hFlowEdge) return hEnd + 0.018 * Math.sin(phi * 11) + 0.008 * Math.sin(phi * 27 + 1);
      if (look.soft) {
        // soft: 앞머리 → 옆머리가 판처럼 끊기지 않고 둥글게 이어지고, 끝선은 잔잔하게
        const ss = THREE.MathUtils.smoothstep;
        const bang = 0.42 + 0.015 * Math.sin(phi * 23);
        const side = hEnd + 0.02 * Math.sin(phi * 11);                                  // 얼굴 옆 머리도 짧게 깎지 않는다
        return THREE.MathUtils.lerp(bang, side, ss(d, Math.PI * 0.27, Math.PI * 0.31)); // 옆머리 시작점은 그대로 (뒤로 물러나지 않게), 모서리만 살짝 둥글게
      }
      // 앞머리 → 옆머리를 계단 없이 짧게 이어 준다 (옆머리 시작점은 그대로 0.3π 근처)
      // hStep: 앞머리와 옆머리 사이를 비스듬한 판으로 잇지 않고 바로 끊는다 (그 사이 판이 얼굴 옆에서 각져 보였다)
      const t = look.hWrap ? (d < Math.PI * look.hWrap[0] ? 0 : 1) : look.hStep ? (d < Math.PI * 0.29 ? 0 : 1) : THREE.MathUtils.smoothstep(d, Math.PI * (look.hBridge ? look.hBridge[0] : 0.27), Math.PI * (look.hBridge ? look.hBridge[1] : 0.31));   // hBridge: 앞머리→옆머리로 넘어가는 구간 (넓히면 각진 판 대신 완만한 곡선)
      const bang = 0.42 + 0.02 * Math.sin(phi * 23);
      const side = hEnd + 0.035 * Math.sin(phi * 11) + 0.02 * Math.sin(phi * 27 + 1);
      return bang + (side - bang) * t;
    };
    const soft = !!look.soft; // 가로줄 층층 덩어리 대신 컬이 엇갈려 뭉친 질감
    if (look.hRoughness != null) hm.roughness = look.hRoughness;
    // 두께 있는 덩어리 (다른 긴 머리처럼 옆에서 보면 안쪽 머리가 보인다)
    const shell = solidShell(HR, { flowEdge: !!look.hFlowEdge, waveEdge: look.hWaveEdge || null, roundRim: look.hRoundRim || 0, softTips: look.hSoftTips ?? 0, endFn, drop: hDrop, noBlend: true, flare: 0, puff: look.hPuff ?? (soft ? 0.3 : 0.38), curl: look.hCurl ?? 0.04, curlSize: look.hCurlSize ?? 0.085, locks: look.hLocks || 0, grooves: look.hGrooves || 0, curlTop: look.hat ? 0 : 1, curlJitter: look.hJitter ?? (soft ? 1 : 0), lumps: look.hLumps ?? (soft ? 0.01 : 0.03), edgeWave: look.hEdge ?? (soft ? 0.07 : 0.16), edgeLean: look.hLean || 0, edgeTuck: look.hTuck || (look.hWrap ? [0, 0.4, 0.1, 0.3] : null), taper: look.hTaper || 0, edgeWrap: look.hWrap ? { d0: Math.PI * look.hWrap[0], d1: Math.PI * look.hWrap[1], r: R * 0.985 } : null, forward: look.hForward ?? (soft ? 0.25 : 0),   /* hPuff·hLumps·hEdge·hForward: 캐릭터별 미세 조정 */ segs: [160, 128], capGap: 1, innerShade: look.hFlowEdge ? 0.9 : 0.75 }, 0.03, hm); // forward: 끝이 뒤로 빠지지 않고 어깨 위로 곧게
    shell.position.y = 0.03;
    headG.add(shell);
    if (look.hBlob) {
      // 구름 머리: 줄무늬·알갱이 표면 대신, 큼직한 둥근 덩이 수십 개를 겹쳐 한 덩어리 구름처럼. 속은 매끈한 머리(위 shell)가 메운다
      const cg = new THREE.SphereGeometry(1, 20, 16), B = hBlobR;
      // 줄 수는 머리 길이에 맞춘다. 맨 윗줄은 작고 얼굴에서 멀리(모자 챙 옆에 덩이가 튀어나오지 않게), 아래로 갈수록 부풀다가 끝에서 살짝 모인다
      const nR = Math.max(3, Math.round((hFull - 0.035 - B * 0.55) / (B * 0.9)) + 1), rows = [];
      for (let q = 0; q < nR; q++) { const u = q / (nR - 1), bell = Math.sin(Math.PI * Math.min(1, u * 1.25) * 0.5);
        rows.push([0.035 + u * (hFull - 0.035 - B * 0.55), q === 0 ? 0.74 : 0.94 + 0.12 * bell - (q === nR - 1 ? 0.06 : 0), q === 0 ? 0.36 : 0.33 + (q === nR - 1 ? 0.015 : 0), 0.96 + 0.11 * bell - (q === nR - 1 ? 0.04 : 0)]); }   // [아래로, 덩이 크기 배율, 얼굴 쪽 시작 각(π), 바깥 반지름 배율]
      rows.forEach(([down, k, d0, rk], ri) => {
        const rad = HR * rk, r = B * k, n = Math.max(3, Math.round((Math.PI * (1 - d0) * rad) / (r * 1.25)));
        for (const side of [-1, 1]) for (let i = 0; i <= n; i++) {
          if (side > 0 && i === n) continue;   // 뒤통수 가운데 덩이는 한 번만
          const dd = Math.PI * (d0 + (1 - d0) * (i + (ri % 2 ? 0.5 : 0)) / (n + (ri % 2 ? 0.5 : 0))), phi = Math.PI / 2 + side * dd;
          const c = new THREE.Mesh(cg, hm); c.scale.set(r, r * 0.94, r); c.position.set(-rad * Math.cos(phi), 0.03 - down, rad * Math.sin(phi)); c.castShadow = true;
          headG.add(c);
        }
      });
    }
    if (look.hCloud) {
      // 구름 윤곽: 얼굴 옆 테두리와 아래 끝단을 따라 큼직한 둥근 덩이를 반쯤 묻어 겹쳐 놓는다 → 잘린 면·일자 끝 대신 구름처럼 올록볼록한 선
      // (덩이끼리 많이 겹쳐서 낱알이 아니라 한 덩어리의 굴곡으로 보인다)
      const cg = new THREE.SphereGeometry(1, 18, 14), [er, br] = look.hCloud === true ? [0.066, 0.072] : look.hCloud;
      const puffAt = (down) => 1 + (look.hPuff ?? 0.38) * Math.sin(Math.min(1, down / hDrop) * Math.PI * 0.75);
      const blob = (phi, down, rad, r) => { const c = new THREE.Mesh(cg, hm); c.scale.set(r, r * 0.95, r); c.position.set(-rad * Math.cos(phi), 0.03 - down, rad * Math.sin(phi)); c.castShadow = true; headG.add(c); };
      for (const side of [-1, 1]) {
        // 얼굴 옆: 모자 챙 아래에서 끝까지 한 줄 (위는 작게 시작해 아래로 갈수록 조금 커진다)
        const n = 6;
        for (let k = 0; k < n; k++) { const t = k / (n - 1), down = 0.03 + t * (hDrop - 0.07); blob(Math.PI / 2 + side * Math.PI * 0.315, down, HR * puffAt(down) * (0.9 + 0.06 * t), er * (0.78 + 0.3 * t)); }
        // 아래 끝단: 얼굴 옆에서 뒤통수 가운데까지 빙 둘러
        const m = 9;
        for (let k = 0; k < m; k++) { const dd = Math.PI * (0.36 + 0.64 * k / (m - 1)), down = hDrop - 0.045 + (k % 2) * 0.012; blob(Math.PI / 2 + side * dd, down, HR * puffAt(down) * 0.97, br * (0.95 + (k % 3) * 0.05)); }
      }
    }
    if (look.hEdgeCurls) {
      // 얼굴 옆 테두리를 따라 동글동글한 컬을 한 줄 덧붙인다 (칼로 자른 듯 수직으로 떨어지는 단면을 가린다)
      const cg = new THREE.SphereGeometry(1, 14, 10), n = look.hEdgeCurls === true ? 7 : look.hEdgeCurls;
      for (const side of [-1, 1]) for (let k = 0; k < n; k++) {
        const t = k / (n - 1), th0 = Math.PI * (look.hat ? 0.515 : 0.45), th = th0 + t * (hEnd * Math.PI - 0.02 - th0);   // 모자 챙 아래(모자가 없으면 앞머리 끝) → 머리 끝
        const lean = (look.hLean || 0) * t, dEdge = Math.PI * (0.3 - (k % 2) * 0.012) - lean;      // 한 줄이 살짝 엇갈린다
        const phi = Math.PI / 2 + side * dEdge, rr = 0.046 + (k % 3) * 0.005 + t * 0.01;
        let x, y, z;
        if (th <= Math.PI / 2) { const R1 = HR * 1.0; x = -R1 * Math.cos(phi) * Math.sin(th); y = R1 * Math.cos(th); z = R1 * Math.sin(phi) * Math.sin(th); }
        else { const down = (th - Math.PI / 2) * HR, R1 = HR * (1 + 0.2 * Math.sin(Math.min(1, down / hDrop) * Math.PI * 0.75)); x = -R1 * Math.cos(phi); y = -down; z = R1 * Math.sin(phi); }
        const c = new THREE.Mesh(cg, hm); c.scale.set(rr, rr * 0.92, rr); c.position.set(x, y + 0.03, z); c.castShadow = true;
        headG.add(c);
      }
    }
  } else if (look.hair === 'blunt') {
    // 일자 앞머리 + 일자 단발: 남자 기본 머리처럼 이마 위 앞머리 끝은 같은 높이로 일자,
    // 앞머리가 끝나는 곳에서 바로 수직으로 꺾여 옆·뒷머리가 턱선까지 곧게 떨어지고 끝은 수평으로 자른다.
    const HR = R * (look.thick ? 1.07 : 1.05); // thick: 발라더 단발과 같은 폭 (얼굴 옆으로 머리가 보이게)
    const bobDrop = drop || 0.22;
    const bobEnd = 0.5 + bobDrop / (Math.PI * HR);
    const endFn = (phi) => {
      const d = Math.abs(Math.atan2(Math.sin(phi - Math.PI / 2), Math.cos(phi - Math.PI / 2)));
      const bang = look.bangEnd ?? 0.42; // bangEnd: 앞머리 길이 (발라더 남자 앞머리 ≈ 0.44)
      // bangRound: 앞머리와 옆머리가 만나는 모서리를 둥글게 (기본은 직각으로 꺾인다)
      if (look.bangRound) return bang + (bobEnd - bang) * THREE.MathUtils.smoothstep(d, Math.PI * 0.3 - look.bangRound, Math.PI * 0.3 + look.bangRound);
      return d < Math.PI * 0.3 ? bang : bobEnd;
    };
    const thick = !!look.thick;
    const shell = thick
      ? solidShell(HR, { endFn, drop: bobDrop, noBlend: true, flare: look.taper || look.straight ? 0 : -0.12, taper: look.taper || 0, cCurl: look.cCurl || 0, bulge: look.bulge || 0, capGap: look.bangRound ? 0.2 : undefined, segs: [124, 96], innerShade: look.softEdge ? 0.85 : undefined }, look.softEdge ? 0.025 : 0.045, hm) /* softEdge: 옆머리 안쪽 면이 다른 색 판처럼 보이지 않게 얇고 같은 톤으로 */ // 아래로 갈수록 등에 붙게 살짝 좁힌다 (넓은 원통 → 유령처럼 보이지 않게) // 말지 않고 일자로, 두께 있는 덩어리
      : new THREE.Mesh(hairShell(HR, { endFn, drop: bobDrop, curtainWave, noBlend: true, flare: 0 }), hm); // 벌어지지 않고 수직으로
    shell.position.y = 0.03;
    headG.add(shell);
  } else if (look.hair === 'shortbangs' && !drop) {
    // 앞머리가 이마를 덮는 적당히 짧은 머리
    const cap = new THREE.Mesh(new THREE.SphereGeometry(R * 1.04, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.5), hm);
    cap.position.y = 0.03;
    headG.add(cap);
    const fringe = new THREE.Mesh(new THREE.SphereGeometry(R * 1.05, 32, 12, -Math.PI * 0.32, Math.PI * 0.64, Math.PI * 0.28, Math.PI * 0.16), hm);
    fringe.rotation.y = Math.PI / 2; // 앞(+z)을 덮도록
    fringe.position.y = 0.02;
    headG.add(fringe);
  } else if (drop) {
    // 긴 머리는 위에서 이미 그렸다
  } else if (look.hair === 'bangs' || !look.hair) {
    // 기본: 짧은 머리 + 앞머리
    const cap = new THREE.Mesh(new THREE.SphereGeometry(R * 1.03, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.42), hm);
    cap.position.y = 0.03;
    headG.add(cap);
  }


  // 모자
  const hc = m(look.hatColor || '#1f1f1f');
  if (look.hat === 'beanie' && look.knit) {
    // 니트 비니: 세로 골지 + 살짝 여유 있게 솟은 정수리 + 위아래가 둥글게 말린 두툼한 접힌 단
    const knitM = new THREE.MeshStandardMaterial({ map: ribTexture(look.hatColor || '#1f1f1f'), roughness: 0.95 });
    knitM.map.repeat.set(6, 1);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(R * 1.09, 48, 24, 0, Math.PI * 2, 0, Math.PI * 0.5), knitM);
    dome.scale.set(1, 1.1, 1);
    dome.position.y = 0.06;
    headG.add(dome);
    // 접힌 단: 둥근 모서리 사각형 단면을 돌려 만든다
    const r0 = R * 1.075, t = 0.04, H = 0.13, c = 0.02, pts = [];
    const arc = (cx, cy, a0, a1) => { for (let i = 0; i <= 6; i++) { const a = a0 + (a1 - a0) * (i / 6); pts.push(new THREE.Vector2(cx + Math.cos(a) * c, cy + Math.sin(a) * c)); } };
    arc(r0 + c, -H / 2 + c, Math.PI, Math.PI * 1.5);        // 안쪽 아래
    arc(r0 + t - c, -H / 2 + c, -Math.PI / 2, 0);          // 바깥 아래
    arc(r0 + t - c, H / 2 - c, 0, Math.PI / 2);            // 바깥 위
    arc(r0 + c, H / 2 - c, Math.PI / 2, Math.PI);          // 안쪽 위
    pts.push(pts[0].clone());
    const cuff = new THREE.Mesh(new THREE.LatheGeometry(pts, 48), knitM);
    cuff.position.y = 0.1;
    headG.add(cuff);
  } else if (look.hat === 'beanie') {
    const b = new THREE.Mesh(new THREE.SphereGeometry(R * 1.08, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.5), hc);
    b.position.y = 0.06;
    headG.add(b);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.09, R * 1.09, 0.12, 28), hc);
    cuff.position.y = 0.1;
    headG.add(cuff);
    if (look.pom !== false) {
      const pom = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), m('#f4ede1'));
      pom.position.y = R + 0.12;
      headG.add(pom);
    }
  } else if (look.hat === 'cap') {
    const crown = new THREE.Mesh(new THREE.SphereGeometry(R * 1.06, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.5), hc);
    crown.position.y = 0.06;
    headG.add(crown);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.03, 20, 1, false, -Math.PI / 2, Math.PI), hc);
    brim.position.set(0, 0.08, R - 0.04);
    headG.add(brim);
  } else if (look.hat === 'snapback') {
    // 뒤로 쓴 캡: 챙은 뒤로, 앞(이마 위)에는 사이즈 조절 구멍 + 스냅 끈이 보인다
    const CR = R * 1.06, CY = 0.06;
    const crown = new THREE.Mesh(new THREE.SphereGeometry(CR, 40, 24, 0, Math.PI * 2, 0, Math.PI * 0.5), hc);
    crown.position.y = CY;
    headG.add(crown);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.03, 24, 1, false, -Math.PI / 2, Math.PI), hc);
    brim.position.set(0, 0.1, -(R - 0.04));
    brim.rotation.y = Math.PI; // 챙이 뒤로
    headG.add(brim);
    // 평면 도형을 모자 구면에 붙인다 (z를 구면 위로 투영)
    const onCap = (geo, r) => {
      const p = geo.attributes.position;
      for (let k = 0; k < p.count; k++) {
        const x = p.getX(k), y = p.getY(k);
        p.setZ(k, Math.sqrt(Math.max(0, r * r - x * x - y * y)));
      }
      geo.computeVertexNormals();
      return geo;
    };
    // 조절 구멍: 모자 앞 아래쪽의 아치 (안쪽 머리카락 색이 보인다)
    const hole = new THREE.Mesh(onCap(new THREE.RingGeometry(0, 0.19, 32, 10, 0, Math.PI), CR + 0.006), m(look.hairColor || '#1a1210'));
    hole.scale.y = 1.15;
    hole.position.y = CY;
    headG.add(hole);
    // 스냅 끈: 구멍 아래쪽을 가로지르는 띠 + 똑딱이 단추
    const strapGeo = onCap(new THREE.PlaneGeometry(0.42, 0.05, 16, 1), CR + 0.008);
    const strap = new THREE.Mesh(strapGeo, hc);
    strap.position.y = CY + 0.024;
    headG.add(strap);
    for (const x of [-0.08, 0.0, 0.08]) {
      const snap = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.008, 12), m('#f4f1ea'));
      snap.rotation.x = Math.PI / 2;
      snap.position.set(x, CY + 0.024, Math.sqrt((CR + 0.012) ** 2 - x * x - 0.024 * 0.024));
      snap.lookAt(0, CY + 0.024, 0);
      snap.rotateX(Math.PI / 2);
      headG.add(snap);
    }
    // 정수리 단추 + 박음질 선
    const button = new THREE.Mesh(new THREE.SphereGeometry(0.035, 14, 10), hc);
    button.position.y = CY + CR;
    headG.add(button);
    const seamM = m(new THREE.Color(look.hatColor || '#1f1f1f').offsetHSL(0, 0, -0.12).getHexString().replace(/^/, '#'));
    for (let k = 0; k < 6; k++) {
      const seam = new THREE.Mesh(new THREE.TorusGeometry(CR + 0.003, 0.004, 4, 40, Math.PI / 2), seamM);
      seam.position.y = CY;
      seam.rotation.set(0, (k / 6) * Math.PI * 2, Math.PI / 2); // 정수리에서 아래로 내려오는 선
      headG.add(seam);
    }
  } else if (look.hat === 'santa') {
    // 산타 모자: 빨간 원뿔이 뒤쪽 옆으로 축 처지고, 끝에 흰 방울, 아래는 두툼한 흰 털 띠. 머리 위에 얹는다
    const red = m(look.hatColor || '#c0262d'), fur = new THREE.MeshStandardMaterial({ color: '#f6f1e8', roughness: 1 });
    // 정수리 쪽에 얹는다: 띠는 머리(머리카락 포함)가 좁아지는 높이에 꼭 맞게, 원뿔은 머리 위로 솟았다가 처진다
    const BY = look.santaY ?? 0.22, RB = look.santaR ?? 0.49, HGT = 0.9;   // 털 띠 높이·반지름, 모자 길이 (깊게 눌러 써서 더벅머리를 덮는다)
    const hatG = new THREE.Group();
    hatG.rotation.x = -0.18;                                          // 살짝 뒤로 젖혀 쓴다
    headG.add(hatG);
    // 곧은 원뿔이 아니라 아래쪽이 불룩한 자루 모양 (머리카락이 천을 뚫고 나오지 않게)
    const prof = [];
    for (let k = 0; k <= 16; k++) { const t = k / 16; prof.push(new THREE.Vector2(Math.max(0.004, RB * 0.97 * Math.pow(1 - t, 0.85)), t * HGT)); }
    const geo = new THREE.LatheGeometry(prof, 40);
    const pos = geo.attributes.position;
    const BEND = [0.3, -0.2, 0.34];                                 // 끝이 옆(x)·뒤(-z)로 휘고 아래로 처진다
    for (let i = 0; i < pos.count; i++) {
      const t = pos.getY(i) / HGT;
      pos.setXYZ(i, pos.getX(i) + BEND[0] * t * t, pos.getY(i) - BEND[2] * t * t * t, pos.getZ(i) + BEND[1] * t * t);
    }
    geo.computeVertexNormals();
    const cone = new THREE.Mesh(geo, red);
    cone.position.y = BY;
    hatG.add(cone);
    const band = new THREE.Mesh(new THREE.TorusGeometry(RB, 0.06, 14, 48), fur);
    band.rotation.x = Math.PI / 2;
    band.position.y = BY + 0.02;
    hatG.add(band);
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 12), fur);
    pom.position.set(BEND[0], BY + HGT - BEND[2], BEND[1]);
    hatG.add(pom);
  } else if (look.hat === 'bucket') {
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 0.26, 28), hc);
    crown.position.y = 0.3;
    headG.add(crown);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.03, 32), hc);
    brim.position.y = 0.17;
    headG.add(brim);
  }

  // 동물 귀
  if (look.ears === 'cat') {
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.24, 4), m(look.hairColor || look.skin));
      e.position.set(s * 0.25, R - 0.02, 0);
      e.rotation.z = -s * 0.35;
      headG.add(e);
    }
  } else if (look.ears === 'bear') {
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), m(look.hairColor || look.skin));
      e.position.set(s * 0.3, R - 0.08, 0);
      headG.add(e);
    }
  }

  // 안경
  if (look.glasses === 'sun') {
    // 얼굴 곡면에 붙은 둥근 렌즈
    const lens = m('#111111', { rough: 0.15, metal: 0.4 });
    for (const ex of [-0.19, 0.19]) {
      const l = new THREE.Mesh(new THREE.SphereGeometry(0.1, 24, 16), lens);
      l.scale.set(1, 0.78, 0.3);
      l.position.set(ex, -0.04, Math.sqrt(R * R - ex * ex - 0.0016) + 0.005);
      l.lookAt(l.position.clone().multiplyScalar(2));
      headG.add(l);
    }
    // 코걸이: 얼굴 곡면을 따라 휘어 두 알 안쪽까지 이어진다 (곧은 막대는 가운데가 얼굴에 묻혀 알 사이가 끊겨 보였다)
    const RB = R + 0.012, bpts = [-0.14, -0.07, 0, 0.07, 0.14].map((x) => new THREE.Vector3(x, -0.03, Math.sqrt(RB * RB - x * x - 0.0009)));
    headG.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(bpts), 16, 0.015, 8), lens));
  } else if (look.glasses) {
    // 콩눈을 감싸는 동그란 안경 (얼굴 곡면에 붙인다)
    const gm = m(look.glasses, { metal: 0.5, rough: 0.3 });
    for (const ex of [-0.19, 0.19]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.012, 10, 28), gm);
      ring.position.set(ex, -0.04, Math.sqrt(R * R - ex * ex - 0.0016) + 0.012);
      ring.lookAt(ring.position.clone().multiplyScalar(2));
      headG.add(ring);
    }
    const bridge = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.22, 8), gm);
    bridge.rotation.z = Math.PI / 2;
    bridge.position.set(0, -0.02, R - 0.005);
    headG.add(bridge);
  }

  // ---------- 장르별 옷 ----------
  // 몸통(아래로 퍼지는 원뿔대) 앞면에 붙이는 판: y높이에서의 반지름과 기울기에 맞춘다
  const torsoR = (y) => 0.27 - ((y - 0.26) / 0.44) * 0.11;
  const front = (w, h, y, color, o = {}) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.012), m(color, o));
    p.position.set(o.x || 0, y, torsoR(y) + 0.008);
    p.rotation.x = -0.245;
    g.add(p);
    return p;
  };
  const makeTie = (color, y, x = 0, tilt = 0) => {
    const tieM = m(color);
    const shape = new THREE.Shape();
    shape.moveTo(-0.022, 0); shape.lineTo(0.022, 0); shape.lineTo(0.035, -0.2); shape.lineTo(0, -0.24); shape.lineTo(-0.035, -0.2); shape.closePath();
    const tieG = new THREE.Group();
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.03, 14, 10), tieM);
    knot.scale.set(1, 0.9, 0.5);
    tieG.add(knot);
    const blade = new THREE.Mesh(new THREE.ShapeGeometry(shape), tieM);
    blade.position.y = -0.02;
    tieG.add(blade);
    tieG.position.set(x, y, torsoR(y) + 0.012);
    tieG.rotation.set(-0.245, 0, tilt);
    g.add(tieG);
  };
  const outfit = look.outfit;
  if (outfit === 'zipup') {
    // 통 큰 후드집업을 열어 입고 안에 흰 반팔티
    torso.scale.set(1.08, 1, 1.08);
    front(0.12, 0.42, 0.5, look.inner || '#f4f1ea');
    for (const sx of [-1, 1]) front(0.008, 0.42, 0.5, '#c8c8c8', { metal: 0.8, rough: 0.3, x: sx * 0.065 });
    const hood = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.085, 12, 24), bodyM);
    hood.position.set(0, 0.74, -0.1);
    hood.rotation.x = Math.PI / 2.4;
    g.add(hood);
    for (const x of [-0.09, 0.09]) {
      const str = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.14, 6), m('#f4ede1'));
      str.position.set(x, 0.6, torsoR(0.6) + 0.02);
      g.add(str);
    }
  } else if (outfit === 'shirt') {
    // 셔츠 + 느슨하게 맨 넥타이
    for (const sx of [-1, 1]) {
      const collar = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 0.015), m(look.shirt?.color || look.body));
      collar.position.set(sx * 0.055, 0.69, torsoR(0.69) + 0.01);
      collar.rotation.set(-0.3, 0, sx * -0.6);
      g.add(collar);
    }
    // 셔츠 앞이 세모로 열려 있으면 넥타이 매듭은 그 세모 끝에 온다
    const knotY = look.neckline === 'v' ? 0.69 - (look.neckDepth || 0.2) : 0.6;
    if (!look.noTie) makeTie(look.tie || '#6b2a2a', knotY, 0.012, 0.08); // 매듭을 살짝 내려 느슨하게
  } else if (outfit === 'knit') {
    // 니트: 목둘레 고무단 + 세로 골지
    const neckRib = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.025, 10, 24), bodyM);
    neckRib.rotation.x = Math.PI / 2;
    neckRib.position.y = 0.7;
    g.add(neckRib);
    const hemRib = new THREE.Mesh(new THREE.CylinderGeometry(0.272, 0.275, 0.05, 32), m(look.shirt?.color || look.body, { rough: 0.95 }));
    hemRib.position.y = 0.285;
    g.add(hemRib);
    torso.material = new THREE.MeshStandardMaterial({ map: ribTexture(look.shirt?.color || look.body), roughness: 0.95 });
  } else if (outfit === 'hoodie') {
    const hood = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.08, 12, 24), bodyM);
    hood.position.set(0, 0.76, -0.08);
    hood.rotation.x = Math.PI / 2.4;
    g.add(hood);
    front(0.24, 0.1, 0.42, look.shirt?.color || look.body, { x: 0 }).scale.set(1, 1, 3); // 앞주머니
    for (const x of [-0.04, 0.04]) {
      const str = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.14, 6), m('#f4ede1'));
      str.position.set(x, 0.6, torsoR(0.6) + 0.012);
      g.add(str);
    }
  } else if (outfit === 'leather') {
    // 라이더 가죽 재킷: 광택 있는 가죽 + 목 아래 작은 V로 보이는 흰 티 + 넓은 카라 + 사선 지퍼
    torso.material = m(look.body, { rough: 0.35, metal: 0.15 });
    const v = new THREE.Mesh(new THREE.CircleGeometry(0.07, 3), m('#f4f1ea'));
    v.position.set(0, 0.64, torsoR(0.64) + 0.006);
    v.rotation.set(-0.245, 0, -Math.PI / 2); // 아래로 뾰족한 삼각형
    g.add(v);
    for (const sx of [-1, 1]) {
      const collar = new THREE.Mesh(new THREE.CircleGeometry(0.09, 3), torso.material);
      collar.position.set(sx * 0.08, 0.63, torsoR(0.63) + 0.012);
      collar.rotation.set(-0.245, 0, sx > 0 ? -0.5 : Math.PI + 0.5);
      g.add(collar);
    }
    const zip = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.32, 0.01), m('#d0d0d0', { metal: 0.9, rough: 0.2 }));
    zip.position.set(0.05, 0.45, torsoR(0.45) + 0.012);
    zip.rotation.set(-0.245, 0, 0.28); // 사선 지퍼
    g.add(zip);
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.272, 0.276, 0.04, 32), torso.material);
    belt.position.y = 0.3;
    g.add(belt);
  } else if (outfit === 'suit') {
    // 정장: 목 아래 V로 보이는 셔츠 + 넥타이 + 몸에 붙은 삼각 카라 + 단추
    const v = new THREE.Mesh(new THREE.CircleGeometry(0.1, 3), m(look.inner || '#f4f1ea'));
    v.position.set(0, 0.62, torsoR(0.62) + 0.006);
    v.rotation.set(-0.245, 0, -Math.PI / 2);
    g.add(v);
    if (look.tie) makeTie(look.tie, 0.66);
    for (const sx of [-1, 1]) {
      const lapel = new THREE.Mesh(new THREE.CircleGeometry(0.08, 3), m(look.lapel || look.body, { rough: 0.5 }));
      lapel.position.set(sx * 0.085, 0.6, torsoR(0.6) + 0.012);
      lapel.rotation.set(-0.245, 0, sx > 0 ? -0.45 : Math.PI + 0.45);
      g.add(lapel);
    }
    for (const y of [0.42, 0.34]) front(0.022, 0.022, y, '#111111');
  } else if (outfit === 'cardigan') {
    front(0.09, 0.42, 0.5, look.inner || '#f4f1ea');
    for (const y of [0.36, 0.46, 0.56]) front(0.025, 0.025, y, '#6b3a22', { x: 0.06 });
  } else if (outfit === 'stage') {
    // 반짝이는 무대 재킷: 금속 느낌 + 어깨 장식
    torso.material = m(look.shirt?.color || look.body, { metal: 0.7, rough: 0.25 });
    for (const sx of [-1, 1]) {
      const pad = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), m('#e9d36b', { metal: 0.8, rough: 0.2 }));
      pad.scale.set(1.2, 0.6, 1);
      pad.position.set(sx * 0.17, 0.7, 0);
      g.add(pad);
    }
    const neckBot = look.neckline === 'scoop' ? 0.69 - (look.neckDepth || 0.2) - 0.02 : 1; // 파인 목선 위에는 장식을 달지 않는다
    for (let i = 0; i < 5; i++) if (0.36 + i * 0.07 < neckBot) front(0.03, 0.03, 0.36 + i * 0.07, '#ffffff', { metal: 0.9, rough: 0.1, x: (i % 2 ? 0.04 : -0.04) });
  }
  let skirtPivot = null;
  if (look.skirt) {
    // 몸통 아래로 퍼지는 치마 (주름치마면 세로 줄무늬)
    const gown = look.skirt === 'gown'; // 롱드레스: 발목까지 내려온다
    const dress = look.skirt === 'dress' || gown; // 원피스: 상의와 같은 천으로 길게 퍼지는 치마
    const longSk = gown || !!look.skirtLong; // 발목까지 오는 긴 치마
    const WAIST_UP = dress ? 0.035 : 0;   // 원피스: 허리선을 올려 윗부분을 짧게 (치마 끝은 그대로)
    const HEM_UP = dress ? CUT : 0;      // 상체를 CUT만큼 내린 만큼 원피스 치마 끝을 올려 예전 길이로
    const sk = new THREE.Mesh(new THREE.CylinderGeometry(0.255 - WAIST_UP * 0.28, longSk ? 0.4 : dress ? 0.36 : 0.33, (longSk ? 0.31 : dress ? 0.22 : 0.17) + WAIST_UP - HEM_UP, 48, 1, true), dress ? bodyM : look.skirtFabric ? fabricMat(look.skirtFabric, look.skirt) : look.pleats
      ? new THREE.MeshStandardMaterial({ map: ribTexture(look.skirt), roughness: 0.8, side: THREE.DoubleSide })
      : m(look.skirt));
    sk.material.side = THREE.DoubleSide;
    // 허리(치마 윗단) 기준 묶음. 앉을 때는 다리가 시작되는 높이까지만 오는 짧은 치마로 바꿔 끼운다
    // (서 있을 때 치마를 그대로 두면 앞으로 뻗은 다리·신발을 뚫고 보인다)
    const skH = sk.geometry.parameters.height;
    const skY = (longSk ? 0.18 : dress ? 0.225 : 0.25) + HEM_UP;
    skirtPivot = new THREE.Group();
    skirtPivot.position.y = skY + skH / 2;
    sk.position.y = -skH / 2;
    skirtPivot.add(sk);
    g.add(skirtPivot);
    const SIT_HEM = 0.27;                                   // 앉았을 때 치마 끝 높이 (엉덩이 = 다리 시작 0.3 바로 아래)
    const cutH = Math.min(skH, skirtPivot.position.y - (SIT_HEM + CUT));   // 상체를 CUT만큼 내리므로 앉은 치마 끝도 그만큼 위에서 자른다 (다리·신발을 뚫지 않게)
    const rTop = sk.geometry.parameters.radiusTop, rBot = sk.geometry.parameters.radiusBottom;
    const sitSk = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rTop + (rBot - rTop) * (cutH / skH), cutH, 48, 1, true), sk.material);
    sitSk.position.y = -cutH / 2;
    sitSk.visible = false;
    skirtPivot.add(sitSk);
    skirtPivot.userData.sit = sitSk;
    skirtPivot.userData.lapMat = sk.material; // 앉으면 허벅지를 치마 천으로 덮는다 (다리가 드러나지 않게)
    if (look.ruffles) {
      // 프릴 단: 물결치는 고리를 치마 위에 겹친다
      const frM = sk.material;
      for (const [y, r0, r1] of [[0.13, 0.35, 0.385], [0.22, 0.3, 0.33]]) {
        const geo = new THREE.CylinderGeometry(r0, r1, 0.055, 64, 1, true);
        const p = geo.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i), z = p.getZ(i), a = Math.atan2(x, z), k = 1 + 0.035 * Math.sin(a * 18) * (p.getY(i) < 0 ? 1 : 0.3);
          p.setX(i, x * k); p.setZ(i, z * k);
        }
        geo.computeVertexNormals();
        const fr = new THREE.Mesh(geo, frM);
        fr.position.y = y - skirtPivot.position.y;
        skirtPivot.add(fr);
      }
    }
  }
  if (look.belt) {
    // 징 박힌 허리띠 + 은색 버클
    const BY = 0.355, BR = 0.257;
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(BR - 0.004, BR + 0.002, 0.05, 40), m(look.belt));
    belt.position.y = BY;
    g.add(belt);
    const silver = new THREE.MeshStandardMaterial({ color: '#d9d9de', metalness: 0.8, roughness: 0.3 });
    studRing(g, { r: BR + 0.002, y: BY, count: 22, size: 0.014, mat: silver });
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.06, 0.016), silver);
    buckle.position.set(0, BY, BR + 0.006);
    buckle.rotation.x = -0.24; // 몸통 기울기에 맞춤
    g.add(buckle);
  }
  if (outfit === 'turtleneck' || look.turtle) {
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.1, 20), m(look.inner || '#1a1a1a'));
    neck.position.y = 0.74;
    g.add(neck);
  }
  if (look.necklace === 'chain') {
    // 굵은 금체인이 가슴 앞으로 U자로 늘어진다
    const gold = m(look.necklaceColor || '#d4af37', { metal: 0.9, rough: 0.2 });
    // 몸통 곡면을 따라 붙어서 늘어지는 체인 (공중에 뜨지 않게)
    const pts = [];
    for (let i = 0; i <= 24; i++) {
      const u = i / 12 - 1;                                   // -1 ~ 1 (왼쪽 목 → 가슴 가운데 → 오른쪽 목)
      const y = 0.53 + 0.15 * u * u;
      const r = torsoR(y) + 0.013;
      const a = u * 0.62;
      pts.push(new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r));
    }
    const chain = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.014, 8, false), gold);
    g.add(chain);
  }

  // 체인 지갑 줄: 허리 옆에서 뒷주머니 쪽으로 U자로 늘어진다
  if (look.walletChain) {
    const silver = new THREE.MeshStandardMaterial({ color: '#d0d0d6', metalness: 0.9, roughness: 0.25 });
    const sx = look.walletChain === -1 ? -1 : 1;
    const pts = [];
    for (let i = 0; i <= 20; i++) {
      const t = i / 20, a = (0.25 + 0.55 * t) * Math.PI; // 옆 앞쪽 → 뒤쪽
      const r = 0.27 + 0.012;
      pts.push(new THREE.Vector3(sx * Math.sin(a) * r, 0.33 - 0.12 * Math.sin(Math.PI * t), Math.cos(a) * r));
    }
    for (let i = 0; i < pts.length; i += 1) {
      const link = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.005, 6, 10), silver);
      link.position.copy(pts[i]);
      link.rotation.set(i % 2 ? Math.PI / 2 : 0, i * 0.4, 0);
      g.add(link);
    }
  }

  // ---------- 소품 ----------
  if (look.prop === 'electric' || look.prop === 'acoustic') {
    // 등에 멘 기타: 진짜 기타 실루엣(돌출 몸통) + 넥 + 헤드. 넥이 머리 옆 어깨 위로 삐져나오게 비스듬히 멘다
    const elec = look.prop === 'electric';
    const gt = elec ? makeElectricGuitar(look.guitarColor || '#b5231f') : makeAcousticGuitar();
    const holder = new THREE.Group();
    holder.add(gt);
    gt.rotation.y = Math.PI;               // 기타 앞면이 등 뒤(바깥)를 향하게
    gt.scale.setScalar(1.18);
    holder.position.set(0.02, 0.5, -(torsoR(0.5) + (elec ? 0.045 : 0.065)));
    holder.rotation.z = -0.8;              // 넥이 머리 옆 어깨 위로 나오게 기울인다
    g.add(holder);
    // 기타 끈: 몸통 둘레를 따라 감기며 한쪽 어깨 → 반대쪽 허리로 사선 (몸에 붙어 떠 보이지 않게)
    const pts = [];
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const y = 0.49 + 0.17 * Math.sin(a);
      const r = torsoR(y) + 0.014;
      pts.push(new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r));
    }
    const strap = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 96, 0.016, 8, true), m(elec ? '#1a1a1a' : '#6b3a22'));
    g.add(strap);
  }
  if (look.prop === 'headset') {
    // 오른쪽 귀에서 입가까지 이어지는 가는 마이크
    const from = new THREE.Vector3(R + 0.03, -0.06, 0.02);
    const to = new THREE.Vector3(0.2, -0.2, R - 0.06);
    const len = from.distanceTo(to);
    const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, len, 8), m('#d8dce6', { metal: 0.6, rough: 0.3 }));
    boom.position.copy(from).add(to).multiplyScalar(0.5);
    boom.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize());
    headG.add(boom);
    const mic = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 10), m('#d8dce6', { metal: 0.6, rough: 0.3 }));
    mic.position.copy(to);
    headG.add(mic);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.04, 18), m('#d8dce6', { metal: 0.6, rough: 0.3 }));
    pad.rotation.z = Math.PI / 2;
    pad.position.set(R + 0.02, -0.03, 0);
    headG.add(pad);
  }
  if (look.prop === 'mic') {
    // 왼손에 든 마이크
    const micG = new THREE.Group();
    // 마이크: 검정 손잡이 → 은색 띠 → 그물망 무늬 은색 머리. 내린 손에 쥐고 머리가 앞쪽 위로 비스듬히 선다
    const meshC = document.createElement('canvas');
    meshC.width = meshC.height = 64;
    const mg = meshC.getContext('2d');
    mg.fillStyle = '#e8e8ec'; mg.fillRect(0, 0, 64, 64);
    mg.strokeStyle = '#8a8a92'; mg.lineWidth = 2;
    for (let k = 0; k <= 64; k += 8) { mg.beginPath(); mg.moveTo(k, 0); mg.lineTo(k, 64); mg.stroke(); mg.beginPath(); mg.moveTo(0, k); mg.lineTo(64, k); mg.stroke(); }
    const meshT = new THREE.CanvasTexture(meshC);
    meshT.colorSpace = THREE.SRGBColorSpace;
    meshT.wrapS = meshT.wrapT = THREE.RepeatWrapping;
    meshT.repeat.set(4, 2);
    const handleM = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.02, 0.24, 14), m('#1a1a1a', { metal: 0.4 }));
    micG.add(handleM);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.034, 0.05, 18), m('#d4d5da', { metal: 0.2, rough: 0.35 }));
    ring.position.y = 0.14;
    micG.add(ring);
    const grille = new THREE.Mesh(new THREE.SphereGeometry(0.072, 24, 16), new THREE.MeshStandardMaterial({ map: meshT, metalness: 0.15, roughness: 0.45 })); // 반사할 주변이 없어서 금속감을 낮춰야 밝은 은색으로 보인다
    grille.scale.set(1, 1.12, 1);
    grille.position.y = 0.21;
    micG.add(grille);
    const MA = 0.85; // 내린 팔 기준: 앞쪽 위로 비스듬히
    const axis = new THREE.Vector3(0, Math.cos(MA), Math.sin(MA));
    micG.position.copy(arms[0].userData.end.position).addScaledVector(axis, 0.02);
    micG.rotation.x = MA;
    arms[0].add(micG); // 왼손 (오른손은 커피잔용으로 비워 둔다)
    micG.userData.rest = { pos: micG.position.clone(), rx: micG.rotation.x };
    micG.userData.hand = arms[0].userData.end.position.clone();
    arms[0].userData.mic = micG;
  }

  // 헤드폰 (레코드샵 캐릭터의 기본 소품)
  // 헤드폰은 한 묶음으로 둔다 → 굿즈 '착용하기' 때 통째로 숨기고 그 자리(귀)에 에어팟 케이스를 꽂는다
  const phonesG = new THREE.Group();
  phonesG.userData.earX = (look.hat ? R * 1.1 : hairOuter) + 0.03;
  headG.add(phonesG);
  if (look.headphones !== false) {
    const dark = m(look.headphones || '#1f1f1f');
    const hr = look.hat ? R * 1.1 : hairOuter;
    if (look.hat !== 'bucket') { // 비니·캡 위로도 머리띠를 쓴다 (버킷햇만 챙 때문에 생략)
      const band = new THREE.Mesh(new THREE.TorusGeometry(hr + 0.03, 0.04, 10, 32, Math.PI), dark);
      band.position.y = 0.02;
      if (look.hat === 'beanie' && look.knit) band.scale.y = 1.08; // 니트 비니는 정수리가 높아서 머리띠도 위로
      if (look.hair === 'mcurl' && look.curlVol === 'huge' && !look.hat) { band.scale.set(1.04, 1.2, 1); } // 크게 부푼 펌 위로
      phonesG.add(band);
    }
    // 귀덮개: 바깥 면은 그대로 두고, 안쪽을 머리(피부) 표면까지 두껍게 채운다.
    // 머리카락이 귀를 안 덮는 캐릭터는 헤드폰(머리카락 바깥 기준)과 머리 사이가 떠 보이기 때문
    const outer = hr + 0.03 + 0.045;              // 귀덮개 바깥 면 (예전과 같다)
    const inner = Math.min(hr + 0.03 - 0.045, R * 0.97); // 안쪽 면: 머리 표면 살짝 안까지
    const T = outer - inner;
    // 바깥쪽 모서리를 둥글게 굴린 귀덮개 (옆에서 본 단면을 돌려 만든다: 바깥 면 가장자리가 부드럽게 넘어간다)
    const CR = 0.12, RR = Math.min(0.04, T * 0.6), prof = [new THREE.Vector2(0, -T / 2), new THREE.Vector2(CR, -T / 2), new THREE.Vector2(CR, T / 2 - RR)];
    for (let k = 1; k <= 8; k++) { const a = (k / 8) * Math.PI / 2; prof.push(new THREE.Vector2(CR - RR + Math.cos(a) * RR, T / 2 - RR + Math.sin(a) * RR)); }
    prof.push(new THREE.Vector2(0, T / 2));
    const cupGeo = new THREE.LatheGeometry(prof, 28);
    for (const s of [-1, 1]) {
      const cup = new THREE.Mesh(cupGeo, dark);
      cup.rotation.z = -s * Math.PI / 2;   // 둥근 쪽(위)이 바깥을 보게
      cup.position.set(s * (inner + T / 2), -0.02, 0);
      phonesG.add(cup);
    }
  }

  // 소품
  if (look.accessory === 'lpbag') {
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.34, 0.34), m('#d8cdb8'));
    bag.position.set(0.27, 0.5, 0);
    g.add(bag);
    const lp = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.01, 24), m('#111'));
    lp.rotation.z = Math.PI / 2;
    lp.position.set(0.3, 0.64, 0);
    g.add(lp);
  } else if (look.accessory === 'scarf') {
    const sc = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.06, 12, 28), m('#8a2b20'));
    sc.rotation.x = Math.PI / 2;
    sc.position.y = 0.86;
    g.add(sc);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.26, 0.04), m('#8a2b20'));
    tail.position.set(0.1, 0.72, 0.2);
    g.add(tail);
  }

  // 상체(몸통·팔·옷·소품)만 살짝 줄인다: 엉덩이 높이를 기준으로 세로 88%, 가로 95%. 머리는 그만큼 내린다.
  const UK = 0.88, UX = 0.95;
  for (const c of [...g.children]) {
    if (c === headG || legs.includes(c)) continue;
    c.position.set(c.position.x * UX, HIP_Y + (c.position.y - HIP_Y) * UK - CUT * UK, c.position.z * UX);
    c.scale.set(c.scale.x * UX, c.scale.y * UK, c.scale.z * UX);
  }
  headG.position.y -= (1 - UK) * (0.7 - HIP_Y) + CUT * UK;
  root.userData.upperDrop = CUT * UK;   // 나중에 몸에 붙이는 소품(크로스 끈·앞치마)도 이만큼 내린다

  root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  root.userData.rig = { legs, arms, head: headG, body: g, skirt: skirtPivot, phones: phonesG };
  root.userData.look = look;
  return root;
}

// ---------- 캐릭터 부품 묶어 그리기 (다른 손님용) ----------
// 캐릭터 한 명은 부품 30~50개를 각각 따로 그린다 (귀걸이 6개, 눈·눈썹, 팔 마디…). 손님이 여럿 모이면 그리는 횟수가 수백 번 늘어 느려졌다.
// 같이 움직이는 덩어리(머리 · 팔 · 다리 · 몸통) 안에서, 색·질감이 같은 부품끼리 한 덩어리로 합친다. 겉모습과 움직임은 그대로다.
// 따로 남기는 것: 켜고 끄는 것(헤드폰·치마·마이크·커피잔·폰), 재질이 바뀌는 허벅지, 손(손에 드는 물건의 기준점), 그림이 입혀진 부품, 반투명 부품
const MAT_KEYS = ['type', 'roughness', 'metalness', 'emissiveIntensity', 'side', 'flatShading', 'transparent', 'opacity', 'vertexColors', 'depthWrite', 'depthTest', 'wireframe', 'envMapIntensity'];
const TEX_KEYS = ['map', 'normalMap', 'bumpMap', 'roughnessMap', 'metalnessMap', 'alphaMap', 'emissiveMap', 'aoMap', 'lightMap', 'envMap'];
function matSignature(m) {
  if (!m.isMeshStandardMaterial || m.isMeshPhysicalMaterial || m.transparent || TEX_KEYS.some((k) => m[k])) return null;
  if (m.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile) return null;
  return `${m.color.getHexString()}|${m.emissive.getHexString()}|${MAT_KEYS.map((k) => m[k]).join('|')}`;
}
export function compactAvatar(avatar) {
  const rig = avatar.userData.rig;
  if (!rig) return;
  const roots = [rig.head, ...rig.arms, ...rig.legs, rig.body].filter(Boolean);
  const stop = new Set([...roots, rig.skirt, rig.phones, ...rig.arms.map((a) => a.userData.mic), avatar.userData.cupG, avatar.userData.phoneG].filter(Boolean));
  const keep = new Set([...rig.legs.map((l) => l.userData.thigh), ...rig.arms.map((a) => a.userData.end)].filter(Boolean));
  avatar.updateMatrixWorld(true);
  for (const R of roots) {
    const by = new Map();
    const walk = (o) => {
      for (const c of o.children) {
        if (stop.has(c) || !c.visible) continue;
        if (c.isMesh && !keep.has(c) && !c.children.length && !Array.isArray(c.material) && !c.renderOrder && !c.isSkinnedMesh) {
          const g = c.geometry, sig = matSignature(c.material);
          const whole = g.drawRange.start === 0 && g.drawRange.count === Infinity && !Object.keys(g.morphAttributes).length;
          if (sig && whole && g.attributes.position && g.attributes.normal) {
            const key = `${sig}|${c.castShadow ? 1 : 0}${c.receiveShadow ? 1 : 0}`;
            (by.get(key) || by.set(key, []).get(key)).push(c);
          }
        }
        walk(c);
      }
    };
    walk(R);
    const inv = R.matrixWorld.clone().invert();
    for (const list of by.values()) {
      if (list.length < 2) continue;
      const geos = list.map((o) => {
        const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
        for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
        g.clearGroups();
        const mtx = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
        g.applyMatrix4(mtx);
        if (mtx.determinant() < 0) {
          // 좌우를 뒤집어 놓은 부품은 합치면 면이 뒤집힌다 → 삼각형마다 두 꼭짓점 순서를 바꿔 바로잡는다
          for (const at of [g.attributes.position, g.attributes.normal]) {
            const arr = at.array;
            for (let i = 0; i < arr.length; i += 9) for (let k = 0; k < 3; k++) { const t = arr[i + 3 + k]; arr[i + 3 + k] = arr[i + 6 + k]; arr[i + 6 + k] = t; }
          }
        }
        return g;
      });
      const geo = mergeGeometries(geos, false);
      geos.forEach((g) => g.dispose());
      if (!geo) continue;
      const one = new THREE.Mesh(geo, list[0].material);
      one.castShadow = list[0].castShadow;
      one.receiveShadow = list[0].receiveShadow;
      for (const o of list) {
        o.parent.remove(o);
        if (!o.geometry.userData?.shared) o.geometry.dispose();
        if (o.material !== one.material && !o.material.userData?.shared) o.material.dispose();
      }
      R.add(one);
    }
  }
}

// 동작: mode = 'idle' | 'walk' | 'wave' | 'dance' | 'sit'
export function poseAvatar(avatar, mode, t) {
  const { legs, arms, head, body, skirt } = avatar.userData.rig;
  const reset = () => {
    // 치마: 평소엔 원래 치마, 앉으면 짧게 자른 치마만
    if (skirt) {
      for (const c of skirt.children) c.visible = mode === 'sit' ? c === skirt.userData.sit : c !== skirt.userData.sit;
      // 허벅지 재질은 앉기/일어서기가 바뀔 때만 바꾼다. 바꿀 때 반투명용 복사본을 버려서
      // 가림 처리(fade.js)가 다음 프레임에 새 재질로 다시 만들게 한다
      const want = mode === 'sit' ? 'lap' : 'base';
      for (const l of legs) {
        const th = l.userData.thigh;
        if ((th.userData.matKind || 'base') === want) continue;
        th.userData.matKind = want;
        for (const c of th.userData.fadeMats || []) c.dispose();
        delete th.userData.fadeMats;
        delete th.userData.fadeOrig;
        th.material = want === 'lap' ? skirt.userData.lapMat : th.userData.baseMat;
      }
    }
    legs.forEach((l) => l.rotation.set(0, 0, 0));
    arms.forEach((a, i) => {
      if (!a.userData.basePos) a.userData.basePos = a.position.clone();
      a.position.copy(a.userData.basePos);
      a.rotation.set(0, 0, (i ? 1 : -1) * 0.35);
    });
    head.rotation.set(0, 0, 0);
    body.position.y = 0;
  };
  reset();
  if (mode === 'walk') {
    const s = Math.sin(t * 8);
    // 치마: 뒤로 가는 다리는 덜 젖힌다 (0.6이면 신발 뒤꿈치가 치마 뒤쪽을 뚫고 나온다. 0.5부터 뚫려서 0.45까지만)
    const back = skirt ? 0.45 : 0.6;
    legs[0].rotation.x = s * (s > 0 ? back : 0.6);
    legs[1].rotation.x = -s * (s < 0 ? back : 0.6);
    arms[0].rotation.x = -s * 0.7;
    arms[1].rotation.x = s * 0.7;
    body.position.y = Math.abs(Math.cos(t * 8)) * 0.04;
  } else if (mode === 'wave') {
    arms[1].rotation.z = 2.6;
    arms[1].rotation.x = Math.sin(t * 9) * 0.35;
    head.rotation.z = Math.sin(t * 3) * 0.08;
  } else if (mode === 'dance') {
    const b = Math.sin(t * Math.PI * 4);
    // 팔은 어깨보다 조금 낮은 곳에서, 대각선 위로 V자로 든다 (머리 옆으로 수직이면 몸이 길어 보인다)
    arms.forEach((a) => { a.position.y -= 0.06; });
    arms[0].rotation.z = -1.95 - b * 0.25;
    arms[1].rotation.z = 1.95 - b * 0.25;
    legs[0].rotation.z = 0.1 * b;
    legs[1].rotation.z = 0.1 * b;
    head.rotation.z = b * 0.12;
    body.position.y = Math.abs(b) * 0.06;
  } else if (mode === 'sit') {
    legs.forEach((l) => { l.rotation.x = -1.45; });
    arms.forEach((a) => { a.rotation.x = -0.5; });
    body.position.y = 0.14; // 소파 높이에 엉덩이가 오게
    head.rotation.x = -0.04; // 고개를 아주 살짝 든다: 긴 뒷머리 끝이 의자 등받이를 뚫지 않게 (0이면 발라드 여자 머리끝이 점처럼 비쳤다)
  } else {
    head.rotation.y = Math.sin(t * 0.8) * 0.15; // 가볍게 두리번
  }
  // 마이크: 춤출 때는 든 팔 방향 그대로 바깥으로 쭉 뻗는다, 평소엔 손에 쥔 채 앞쪽 위로
  const mic = avatar.userData.rig.arms[0].userData.mic;
  if (mic) {
    if (mode === 'dance') {
      mic.rotation.x = Math.PI;                                   // 팔 끝 방향(손 너머)으로
      mic.position.copy(mic.userData.hand).add(new THREE.Vector3(0, -0.05, 0));
    } else {
      mic.rotation.x = mic.userData.rest.rx;
      mic.position.copy(mic.userData.rest.pos);
    }
  }
}

// 굿즈 착용: 헤드폰을 숨기고 양쪽 귀에 흰 에어팟(이어폰)을 꽂는다. build = 케이스 3D 모형 함수, null이면 헤드폰으로 되돌린다.
// hold: true면 오른손에 그 케이스를 든다
const podWhite = new THREE.MeshStandardMaterial({ color: '#f7f7f5', roughness: 0.25 });
podWhite.userData.shared = true;   // 모든 에어팟이 같이 쓴다 (한 사람 것을 정리할 때 건드리지 않게)
// 에어팟 한 쪽 (side: -1 왼쪽 귀, 1 오른쪽 귀). 사진 기준 'ㄱ/P' 모양:
// 기둥은 머리 가운데가 아니라 바깥쪽 끝에 붙어 바깥 면이 한 선으로 매끈하게 이어지고, 머리는 귀 안쪽(-side)으로 튀어나온다.
function makeAirPod(side) {
  const p = new THREE.Group();
  const HR = 0.05, SR = 0.019;                       // 머리 반지름, 기둥 반지름
  const SX = 1.18;                                   // 머리를 귀 안쪽 방향으로 조금 길쭉하게
  const headX = -side * (HR * SX - SR);             // 머리 바깥 끝 = 기둥 바깥 끝이 되도록 안쪽으로 민다
  const bud = new THREE.Mesh(new THREE.SphereGeometry(HR, 24, 18), podWhite);
  bud.scale.set(SX, 0.92, 1);
  bud.position.x = headX;
  p.add(bud);
  // 귀 안쪽 끝: 검은 스피커 망 (귀 속을 향한다)
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(0.02, 18), new THREE.MeshStandardMaterial({ color: '#1c1c1c', roughness: 0.7 }));
  mesh.scale.set(0.8, 1.3, 1);
  mesh.position.set(headX - side * (HR * SX - 0.004), 0, 0);
  mesh.rotation.y = -side * Math.PI / 2;
  p.add(mesh);
  // 기둥: 바깥쪽 끝에서 곧게 아래로. 윗부분은 머리 속에 묻혀 매끈하게 이어진다
  const STEM = 0.095;                                // 기둥 길이 (예전 0.13 → 조금 짧게)
  const stem = new THREE.Mesh(new THREE.CapsuleGeometry(SR, STEM, 6, 16), podWhite);
  stem.position.set(0, -STEM / 2 - 0.005, 0);
  p.add(stem);
  const tip = new THREE.Mesh(new THREE.CylinderGeometry(SR * 0.92, SR * 0.92, 0.012, 16), new THREE.MeshStandardMaterial({ color: '#b9b9b9', metalness: 0.7, roughness: 0.25 }));
  tip.position.y = -STEM - 0.005 - SR + 0.004;      // 기둥 끝 은색 마개
  p.add(tip);
  return p;
}
// style: 'hand' 오른손에 든다 · 'cross' 크로스 끈으로 몸에 건다 · 'none' 에어팟만 (hold는 예전 이름: true면 'hand')
export function setAirPods(avatar, build, { hold = false, style = hold ? 'hand' : 'none' } = {}) {
  const { head, phones, arms } = avatar.userData.rig;
  for (const o of avatar.userData.podParts || []) { o.parent?.remove(o); disposeParts(o); }   // 뗀 에어팟·끈·케이스는 그래픽 메모리에서도 치운다
  avatar.userData.podParts = null;
  phones.visible = !build;
  if (!build) return;
  const ex = phones.userData.earX - 0.01;          // 기둥이 귀(머리 옆면) 바로 바깥에 오고, 머리는 안쪽으로 묻힌다
  const parts = [-1, 1].map((s) => {
    const pod = makeAirPod(s);
    pod.scale.setScalar(1.5);                    // 큰 머리 캐릭터에서도 잘 보이게 크게
    pod.position.set(s * ex, -0.04, 0.01);
    head.add(pod);
    return pod;
  });
  if (style === 'cross') {
    // 크로스 끈: 왼쪽 어깨 → 몸통 둘레를 따라 → 오른쪽 앞 허리에서 가장 낮다. 케이스는 그 낮은 곳에 매달린다
    // (기타 끈과 반대 방향 사선이라 인디가수의 기타 끈과 겹쳐도 X자로 보인다)
    const g = avatar.userData.rig.body;
    const UK = 0.88, UX = 0.95;                                   // buildAvatar가 상체를 줄인 비율과 같게
    const torsoR = (y) => 0.27 - ((y - 0.26) / 0.44) * 0.11;
    const drop = avatar.userData.upperDrop || 0;
    const shrink = (v) => v.set(v.x * UX, HIP_Y + (v.y - HIP_Y) * UK - drop, v.z * UX);
    const LOW = Math.PI / 4;                                      // 끈이 가장 낮은 곳 (오른쪽 앞) = 케이스 자리
    // 끈은 몸통 둘레를 한 바퀴 감되 옷에 바싹 붙인다 → 오른쪽 옆구리에서는 팔과 몸통 사이로 지나가 팔에 가려진다
    // (각도 a: 0 앞, π/2 오른쪽 옆, π 등, -π/2 왼쪽 옆)
    const pts = [];
    for (let i = 0; i < 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      const y = 0.6 - 0.19 * Math.cos(a - LOW);                  // 높은 곳(왼쪽 어깨 위) 0.79 · 낮은 곳(오른쪽 허리) 0.41
      const r = torsoR(y) + 0.014 + 0.006 * (1 - Math.cos(a)) / 2; // 옷 바로 위 (등 쪽만 아주 살짝 더)
      pts.push(shrink(new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r)));
    }
    const strap = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 128, 0.012, 8, true), new THREE.MeshStandardMaterial({ color: '#1c1c1e', roughness: 0.6 }));
    g.add(strap);
    parts.push(strap);
    const yL = 0.6 - 0.19, rL = torsoR(yL) + 0.05;
    const c = build();
    c.scale.setScalar(0.26);
    c.position.copy(shrink(new THREE.Vector3(Math.sin(LOW) * rL, yL - 0.05, Math.cos(LOW) * rL)));
    c.rotation.y = 0.3;                                           // 앞면이 거의 정면을 본다 (앞에서 디자인이 보이게)
    c.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    g.add(c);
    parts.push(c);
    avatar.userData.podParts = parts;
    avatar.userData.podCase = null;                               // 손에 든 게 아니라 커피와 부딪히지 않는다
    return;
  }
  if (style === 'hand') {
    const c = build();
    c.scale.setScalar(0.28);
    const hand = arms[1].userData.end;
    c.position.copy(hand.position).add(new THREE.Vector3(0, -0.02, 0.1));
    c.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    arms[1].add(c);
    parts.push(c);
  }
  avatar.userData.podParts = parts;
  avatar.userData.podCase = style === 'hand' ? parts[parts.length - 1] : null; // 손에 든 케이스 (커피를 오른손에 들면 잠깐 넣어 둔다)
}
