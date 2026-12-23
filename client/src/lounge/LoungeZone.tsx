import { useMemo } from "react";
import { RoundedBox } from "@react-three/drei";
import { CanvasTexture, DoubleSide, PlaneGeometry, SRGBColorSpace } from "three";
import { CLINIC, LOUNGE } from "../constants/clinic.constant";

const { H, MAX_Z } = CLINIC;
const FABRIC = "#6f6b68"; // 회색 패브릭
const FABRIC_DARK = "#615d5a";
const TABLE_TOP = "#e6d3bc";
const METAL = "#1f1d1c";
const BLUE = "#6f7cff"; // 유리띠 빛

// 나무 결: 세로로 흐르는 옅은 줄무늬
function woodGrain() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 1024;
  const g = c.getContext("2d")!;
  g.fillStyle = "#c8a983";
  g.fillRect(0, 0, 256, 1024);
  for (let i = 0; i < 90; i++) {
    const x = (i * 37.7) % 256;
    g.strokeStyle = `rgba(120,85,50,${0.05 + ((i * 13) % 7) * 0.012})`;
    g.lineWidth = 1 + (i % 3);
    g.beginPath();
    g.moveTo(x, 0);
    g.bezierCurveTo(x + 6, 300, x - 6, 700, x + 3, 1024);
    g.stroke();
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

// 주름 유리: 가로로 잘게 나눈 판을 앞뒤로 접는다
function flutedGeometry(width: number, height: number) {
  const geo = new PlaneGeometry(width, height, Math.round(width * 30), 1);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    pos.setZ(i, Math.abs(Math.sin((pos.getX(i) / 0.12) * Math.PI)) * 0.04);
  }
  geo.computeVertexNormals();
  return geo;
}

// 나무 원기둥 (앞쪽에 세로 LED 슬릿, 천장에 둥근 홈) + 둘레를 감싼 원형 소파
function ColumnBanquette() {
  const grain = useMemo(() => woodGrain(), []);
  const { x, z, r } = LOUNGE.column;
  const seats = 10;
  return (
    <group position={[x, 0, z]}>
      {/* 기둥 */}
      <mesh position-y={H / 2} castShadow>
        <cylinderGeometry args={[r, r, H, 48]} />
        <meshStandardMaterial map={grain} roughness={0.7} />
      </mesh>
      {/* 세로 LED 슬릿 (홀 쪽) */}
      <mesh position={[0, H / 2 + 0.5, r + 0.005]}>
        <boxGeometry args={[0.04, H - 1, 0.02]} />
        <meshBasicMaterial color="#fff6e6" />
      </mesh>
      <pointLight position={[0, 1.5, r + 0.3]} color="#ffe9cf" intensity={1.5} distance={3} decay={2} />
      {/* 천장의 둥근 홈 */}
      <mesh position-y={H - 0.01} rotation-x={Math.PI / 2}>
        <ringGeometry args={[r, r + 0.35, 48]} />
        <meshBasicMaterial color="#d8cfc6" side={DoubleSide} />
      </mesh>
      {/* 둘레 소파: 기둥에 기댄 등받이 + 바깥으로 둘러앉는 쿠션 */}
      <mesh position-y={0.55}>
        <cylinderGeometry args={[r + 0.28, r + 0.28, 1.1, 48]} />
        <meshStandardMaterial color={FABRIC} roughness={1} />
      </mesh>
      {Array.from({ length: seats }, (_, i) => {
        const a = (i / seats) * Math.PI * 2;
        const rr = (r + 0.28 + LOUNGE.sofaR) / 2;
        return (
          <RoundedBox
            key={i}
            args={[((Math.PI * 2 * rr) / seats) - 0.05, 0.42, LOUNGE.sofaR - r - 0.3]}
            radius={0.08}
            position={[Math.sin(a) * rr, 0.21, Math.cos(a) * rr]}
            rotation-y={a}
            castShadow
          >
            <meshStandardMaterial color={FABRIC} roughness={1} />
          </RoundedBox>
        );
      })}
    </group>
  );
}

// 통 의자: 둥근 방석 + 뒤를 감싸는 둥근 등받이 (테이블 쪽을 바라본다)
function TubChair({ x, z, face }: { x: number; z: number; face: number }) {
  const back = Math.PI * 1.15; // 등받이가 감싸는 각도
  return (
    <group position={[x, 0, z]} rotation-y={face}>
      <mesh position-y={0.21}>
        <cylinderGeometry args={[0.44, 0.44, 0.42, 32]} />
        <meshStandardMaterial color={FABRIC} roughness={1} />
      </mesh>
      {/* 등받이: 바깥 면·안쪽 면·윗면 (뒤쪽 -z를 가운데로 감싼다. 원기둥 각도 0 = +z) */}
      <mesh position-y={0.4}>
        <cylinderGeometry args={[0.46, 0.46, 0.8, 32, 1, true, Math.PI - back / 2, back]} />
        <meshStandardMaterial color={FABRIC_DARK} roughness={1} side={DoubleSide} />
      </mesh>
      <mesh position-y={0.45}>
        <cylinderGeometry args={[0.36, 0.36, 0.7, 32, 1, true, Math.PI - back / 2, back]} />
        <meshStandardMaterial color={FABRIC} roughness={1} side={DoubleSide} />
      </mesh>
      {/* 윗면 고리 (눕히면 고리 각도 90° = -z) */}
      <mesh position-y={0.8} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[0.36, 0.46, 32, 1, Math.PI / 2 - back / 2, back]} />
        <meshStandardMaterial color={FABRIC_DARK} roughness={1} side={DoubleSide} />
      </mesh>
    </group>
  );
}

// 원형 테이블: 연한 나무 상판 + 검은 다리·받침
function RoundTable({ x, z, tall }: { x: number; z: number; tall: boolean }) {
  const h = tall ? 1.0 : 0.58;
  return (
    <group position={[x, 0, z]}>
      <mesh position-y={h}>
        <cylinderGeometry args={[0.3, 0.3, 0.035, 32]} />
        <meshStandardMaterial color={TABLE_TOP} roughness={0.6} />
      </mesh>
      <mesh position-y={h / 2}>
        <cylinderGeometry args={[0.022, 0.022, h, 12]} />
        <meshStandardMaterial color={METAL} />
      </mesh>
      <mesh position-y={0.01}>
        <cylinderGeometry args={[0.2, 0.2, 0.02, 24]} />
        <meshStandardMaterial color={METAL} />
      </mesh>
    </group>
  );
}

// 앞벽: 긴 회색 벤치 + 작은 큐브 조명 + 위쪽 푸른 주름 유리띠
function WallStrip() {
  const { bench, strip } = LOUNGE;
  const len = strip.x1 - strip.x0;
  const flutes = useMemo(() => flutedGeometry(len, strip.y1 - strip.y0), [len, strip.y1, strip.y0]);
  const bz = MAX_Z - bench.depth / 2; // 벤치 가운데 z
  const blen = bench.x1 - bench.x0;
  return (
    <group>
      {/* 유리띠: 빛나는 바탕 + 주름 유리 + 위아래 테두리 */}
      <mesh position={[(strip.x0 + strip.x1) / 2, (strip.y0 + strip.y1) / 2, MAX_Z - 0.02]} rotation-y={Math.PI}>
        <planeGeometry args={[len, strip.y1 - strip.y0]} />
        {/* 톤 매핑을 끄면 화면 밝기 보정에 묻히지 않고 선명한 푸른빛 그대로 */}
        <meshBasicMaterial color={BLUE} toneMapped={false} />
      </mesh>
      <mesh geometry={flutes} position={[(strip.x0 + strip.x1) / 2, (strip.y0 + strip.y1) / 2, MAX_Z - 0.06]} rotation-y={Math.PI}>
        <meshStandardMaterial color="#c3c9ff" emissive={BLUE} emissiveIntensity={0.9} transparent opacity={0.45} roughness={0.2} side={DoubleSide} />
      </mesh>
      {[strip.y0, strip.y1].map((y) => (
        <mesh key={y} position={[(strip.x0 + strip.x1) / 2, y, MAX_Z - 0.06]}>
          <boxGeometry args={[len + 0.05, 0.03, 0.12]} />
          <meshStandardMaterial color="#efe6df" />
        </mesh>
      ))}
      <rectAreaLight
        position={[(strip.x0 + strip.x1) / 2, (strip.y0 + strip.y1) / 2, MAX_Z - 0.1]}
        width={len}
        height={strip.y1 - strip.y0}
        intensity={2.5}
        color={BLUE}
      />
      {/* 벤치: 앉는 곳 + 벽에 기댄 등받이 (4m마다 이음매) */}
      {Array.from({ length: Math.round(blen / 2) }, (_, i) => {
        const w = blen / Math.round(blen / 2);
        const cx = bench.x0 + w * (i + 0.5);
        return (
          <group key={i} position={[cx, 0, bz]}>
            <RoundedBox args={[w - 0.04, 0.42, bench.depth]} radius={0.08} position-y={0.21} castShadow>
              <meshStandardMaterial color={FABRIC} roughness={1} />
            </RoundedBox>
            <RoundedBox args={[w - 0.04, 0.55, 0.2]} radius={0.08} position={[0, 0.66, bench.depth / 2 - 0.1]}>
              <meshStandardMaterial color={FABRIC} roughness={1} />
            </RoundedBox>
          </group>
        );
      })}
      {/* 벤치 양끝 사이드 테이블 + 큐브 조명 */}
      {[bench.x0 - 0.45, bench.x1 + 0.45].map((x) => (
        <group key={x} position={[x, 0, bz]}>
          <mesh position-y={0.28}>
            <boxGeometry args={[0.7, 0.56, 0.6]} />
            <meshStandardMaterial color="#2e2b29" />
          </mesh>
          <mesh position-y={0.67}>
            <boxGeometry args={[0.18, 0.22, 0.18]} />
            <meshBasicMaterial color="#fff1d8" />
          </mesh>
          <pointLight position={[0, 0.8, -0.2]} color="#ffe2b8" intensity={1.2} distance={3} decay={2} />
        </group>
      ))}
    </group>
  );
}

// 홀 가운데 라운지 존 (자리·크기는 constants/clinic.constant.ts의 LOUNGE)
export function LoungeZone() {
  return (
    <group>
      <ColumnBanquette />
      {LOUNGE.tables.map(([x, z, a, tall], i) => {
        const dx = Math.cos(a) * LOUNGE.chairGap;
        const dz = Math.sin(a) * LOUNGE.chairGap;
        // 의자는 테이블을 바라본다 (의자 → 테이블 방향)
        const faceA = Math.atan2(-dx, -dz);
        const faceB = Math.atan2(dx, dz);
        return (
          <group key={i}>
            <RoundTable x={x} z={z} tall={tall} />
            <TubChair x={x + dx} z={z + dz} face={faceA} />
            <TubChair x={x - dx} z={z - dz} face={faceB} />
          </group>
        );
      })}
      <WallStrip />
    </group>
  );
}
