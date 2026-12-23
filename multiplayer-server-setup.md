# 3D 웹 라운지에 멀티플레이 서버 붙이기 (Colyseus 세팅 편)

> Next.js + React Three Fiber로 만든 3D 라운지에, 여러 사람이 같은 공간에 들어올 수 있도록 Colyseus 서버를 세팅한 기록이에요.
> 이번 편은 **서버를 띄우고 채널에 입장하는 데까지**예요. 실제로 위치를 주고받는 건 다음 편에서 해요.

---

## 0. 먼저 정한 것

| 항목 | 결정 |
|---|---|
| 서버 | Colyseus 0.18 (Node.js 웹소켓 서버) |
| 폴더 구조 | 한 저장소 안에 `client/`와 `server/`를 나란히 |
| 동기화 방식 | 위치는 클라이언트가 계산하고, 서버는 확인만 |
| 입장 | 익명 닉네임 (로그인과 DB 없이 시작) |
| 채널 | 고정 4개 (`ch1`~`ch4`), 채널당 최대 30명 |
| 꽉 찼을 때 | 다음 채널로. 4개 모두 꽉 차면 "혼자 보기" |
| 채팅 | 채널 전체 + 머리 위 말풍선 (다음 단계) |
| 배포 | 페이지는 Vercel, 서버는 AWS EC2 |

---

## 1. 왜 서버를 따로 띄우나요? (Vercel에 못 올리는 이유)

- Vercel의 서버 함수는 **요청 하나를 처리하면 바로 꺼져요.**
- 멀티플레이는 접속한 동안 연결을 **계속 열어 두는** 웹소켓이 필요해요.
- 그래서 역할을 나눠요.
  - **페이지와 3D 모델(glb):** Vercel
  - **사람과 사람을 잇는 웹소켓 서버:** EC2처럼 계속 켜져 있는 서버

---

## 2. 폴더 구조: 클라이언트와 서버를 나란히

처음에는 Next 앱 안에 `server/` 폴더를 넣었어요. 그랬더니 이런 문제가 있었어요.
- 루트의 `tsconfig`, `eslint`가 서버 폴더까지 신경 써야 했어요.
- Vercel이 서버 폴더까지 빌드 대상으로 봤어요.
- EC2에 서버만 올리고 싶어도 클라이언트 전체를 받아야 했어요.

그래서 이렇게 바꿨어요.

```
gu-lounge/            ← git 저장소 (맨 위에는 설정만)
├─ client/            ← Next.js 앱 (src, public, package.json …)
├─ server/            ← Colyseus 서버 (src, package.json …)
└─ .gitignore
```

- 설치와 빌드는 **각자 폴더에서 따로** 해요.
- Vercel은 Root Directory를 `client`로 지정하고, EC2에서는 `server`만 빌드해요.
- 같은 저장소라서 메시지 모양을 같이 바꾸기 쉽고, 나중에 `shared/` 폴더도 둘 수 있어요.

실행은 터미널 두 개로 해요.
```bash
cd client && npm run dev    # http://localhost:3000
cd server && npm run dev    # ws://localhost:8000 (방 상태 보기: http://localhost:8000/monitor)
```

---

## 3. 서버 파일 구조

```
server/
├─ package.json
├─ tsconfig.json
├─ ecosystem.config.cjs        ← EC2에서 pm2로 띄울 때 쓰는 설정
└─ src/
   ├─ index.ts                 ← 시작점 (서버 켜기)
   ├─ app.config.ts            ← 서버 설정표 (방 종류, HTTP 주소)
   ├─ constants.ts             ← 채널 수, 정원, 바닥 범위
   └─ rooms/
      ├─ LoungeRoom.ts         ← 채널 하나의 동작
      └─ schema/LoungeState.ts ← 채널이 공유하는 데이터의 모양
```

공식 템플릿(`npx create-colyseus-app`)을 받아 구조를 확인한 뒤, 필요한 것만 남겼어요.

---

## 4. 시작점: `app.ts`가 아니라 `index.ts`

Express로 직접 만들 때는 보통 `app.ts`에서 앱을 만들고 `app.listen()`까지 해요. Colyseus 템플릿은 이걸 **두 파일로 나눠요.**

| 파일 | 하는 일 | Express에 비유하면 |
|---|---|---|
| `index.ts` | 서버를 **켠다** | `app.listen(8000)` |
| `app.config.ts` | 서버가 **무엇을 가질지** 적는다 | `const app = express(); app.get(...)` |

어떤 파일이 먼저 실행되는지는 `package.json`에서 알 수 있어요.
```json
"dev":   "tsx watch src/index.ts",
"start": "node build/index.js"
```

### `index.ts`
```ts
import { listen } from "@colyseus/tools";
import { matchMaker } from "colyseus";
import app from "./app.config.js";
import { CHANNEL_COUNT } from "./constants.js";

// 1. 8000번 포트 (또는 PORT 환경 변수)에서 듣는다
//    (listen의 기본값은 2567이라 직접 넘겨 준다)
await listen(app, Number(process.env.PORT || 8000));

// 2. 서버가 다 뜬 뒤에 채널 4개를 미리 만든다 (ch1 ~ ch4)
for (let n = 1; n <= CHANNEL_COUNT; n++) {
  await matchMaker.createRoom("lounge", { channel: n });
}
```

1. `listen`이 포트 **하나**를 열어요. 이 포트가 일반 HTTP 요청과 웹소켓 연결을 같이 받아요.
2. 포트가 열린 뒤에 채널 4개를 만들어요.

> 💥 **삽질 기록:** 처음에는 `defineServer`의 `beforeListen`(포트 열기 전 훅)에서 방을 만들었어요.
> 그랬더니 `no processId available to create room lounge` 에러가 났어요.
> 방을 배정하는 **매치메이커가 아직 준비 전**이었던 거예요. 그래서 `listen` 뒤로 옮겼어요.

### 포트는 8000번으로
- `listen`의 기본 포트는 2567이에요. Colyseus의 관례일 뿐이라 바꿔도 괜찮아요.
- 바꾼 곳은 세 군데예요: `server/src/index.ts`, `server/ecosystem.config.cjs`(EC2용), `client`의 접속 주소.
- 배포하면 사용자는 443번(wss)으로 들어오고, 8000번은 서버 안쪽에서만 써요.

---

## 5. 설정표: `app.config.ts`

```ts
import { defineServer, defineRoom, monitor, playground } from "colyseus";
import { LoungeRoom } from "./rooms/LoungeRoom.js";

const server = defineServer({
  // ① 방 "종류" 등록
  rooms: {
    lounge: defineRoom(LoungeRoom),
  },

  // ② 일반 HTTP 주소
  express: (app) => {
    app.get("/health", (_req, res) => {
      res.send("ok");
    });

    if (process.env.NODE_ENV !== "production") {
      app.use("/monitor", monitor());
      app.use("/", playground());
    }
  },
});

export default server;
```

### ① `rooms`: 붕어빵 틀 등록
| 개념 | 비유 | 코드 |
|---|---|---|
| 방 종류 | 붕어빵 틀 | `lounge` (`LoungeRoom` 클래스) |
| 방 (인스턴스) | 구워진 붕어빵 | `ch1`, `ch2`, `ch3`, `ch4` |

여기서는 **등록만 하고, 방은 아직 하나도 없어요.** 실제 방은 `index.ts`의 `createRoom("lounge", …)`이 찍어 내요.

### ② `express`: 같은 포트에 HTTP 주소 붙이기
- `/health`: 서버가 살아 있는지 확인하는 주소예요. AWS 로드밸런서가 주기적으로 찔러 봐요.
- `/monitor`: 지금 떠 있는 방 목록과 인원, 방 안의 상태를 보여 줘요.
- `/`(playground): 브라우저에서 가짜 손님으로 들어가 테스트할 수 있어요.
- 둘 다 **배포 환경(`NODE_ENV=production`)에서는 꺼요.** 열어 두면 아무나 방 상태를 볼 수 있어서예요.

---

## 6. "express가 내장돼 있으면 설치 안 해도 되나요?"

**아니요, 설치해야 해요.** Colyseus 패키지를 열어 보면 이래요.
- `@colyseus/ws-transport`가 코드 안에서 `import express from "express"`를 해요.
- 그런데 express를 직접 갖고 있지 않고 **peerDependency**로만 적어 둬요.

> **peerDependency** = "내가 쓰긴 하는데, 프로젝트에 깔려 있는 걸 빌려 쓸게."
> Express가 두 벌 깔려서 서로 다른 앱이 되는 걸 막기 위한 방식이에요.

```json
"dependencies":    { "express": "^5.2.1" },       // 지우면 서버가 켜질 때 죽어요
"devDependencies": { "@types/express": "^5.0.6" } // 지우면 타입을 잃어요
```

---

## 7. 미들웨어는 왜 안 보이나요? (`cors()`, `express.json()`)

보통 Express 서버라면 이런 줄이 먼저 보여요.
```ts
app.use(cors());
app.use(express.json());
app.listen(8000);
```
Colyseus 코드를 확인해 보니 이건 **기본값으로 대부분 처리**돼 있었어요.

| 항목 | Colyseus 기본 동작 | 할 일 |
|---|---|---|
| 포트 | `PORT` 환경 변수, 없으면 2567 | 우리는 8000으로 직접 넘김 |
| CORS | **모든 요청에** CORS 헤더를 붙임 (요청한 origin 허용, OPTIONS 204 응답) | 배포할 때 우리 도메인만 허용하도록 좁히기 |
| JSON 파싱 | Colyseus 자신의 요청(입장 등)만 파싱 | 직접 만든 POST 주소가 생기면 `express.json()` 추가 |

그리고 이 서버의 주된 일은 HTTP가 아니라 **웹소켓 방 안**에서 일어나요. 그래서 "검사하는 단계"도 방 쪽에 있어요.

| 보통 Express | Colyseus |
|---|---|
| 인증 미들웨어 | 방의 `onAuth` (입장 전에 막기) |
| 요청 검증 | 방의 메시지 처리 안에서 직접 확인 |
| 라우터 `app.post("/move")` | 방의 `messages = { move: ... }` |

---

## 8. 방 하나: `LoungeRoom.ts`

방 하나 = 채널 하나예요. 방은 이 순서로 살아요.
```
onCreate (서버 켤 때 1번)
   ↓
onJoin (누가 들어올 때)  ⇄  messages.move (위치를 보낼 때)
   ↓
onLeave (누가 나갈 때)
```

```ts
export class LoungeRoom extends Room<{ state: LoungeState }> {
  maxClients = MAX_PER_CHANNEL; // 30명. 31번째는 Colyseus가 알아서 거절
  autoDispose = false;          // 비어도 지우지 않음 (ch1~ch4 항상 있음)
  state = new LoungeState();    // 이 채널이 공유하는 데이터

  messages = {
    move: (client, m) => {
      const p = this.state.players.get(client.sessionId);
      // ① 모양 검사 (NaN·Infinity도 typeof는 "number"라서 isFinite로 거른다)
      if (!p || !Number.isFinite(m?.x) || !Number.isFinite(m?.z)) return;
      // ② 순간이동 검사: 한 번에 3m 넘게 움직이면 무시
      if (Math.hypot(m.x - p.x, m.z - p.z) > MAX_STEP) return;
      // ③ 바닥 밖으로는 못 나가게
      p.x = clamp(m.x, BOUNDS.minX, BOUNDS.maxX);
      p.z = clamp(m.z, BOUNDS.minZ, BOUNDS.maxZ);
      // ④ 방향과 동작은 정상 값일 때만
      if (Number.isFinite(m.ry)) p.ry = m.ry;
      if (ANIMS.has(m.anim)) p.anim = m.anim;
    },
  };

  onCreate(options) {
    this.roomId = channelId(options.channel); // 무작위 id 대신 "ch1"로 고정
  }

  onJoin(client, options) {
    const name = (options?.name ?? "").trim().slice(0, NAME_MAX) || "손님";
    const p = new Player();
    p.name = name;
    p.x = 0; // 입장 자리 (공간 glb의 spawn과 맞춤)
    p.z = 13;
    this.state.players.set(client.sessionId, p);
  }

  onLeave(client) {
    this.state.players.delete(client.sessionId);
  }
}
```

### 포인트
- **`autoDispose = false`:** Colyseus는 마지막 사람이 나가면 방을 지워요. 그러면 `ch1`이 사라져서 다음 사람이 못 들어와요.
- **방 id 고정:** 클라이언트가 `joinById("ch1")`로 바로 찾아 들어올 수 있어요.
- **클라이언트가 보낸 값은 그대로 믿지 않아요.** 닉네임은 자르고, 좌표는 검사해요.
- **보내는 코드가 없어요.** `p.x = …`로 state만 바꾸면 Colyseus가 모두에게 퍼뜨려요. (다음 절)

> 💥 **삽질 기록:** 처음에는 `typeof m.x !== "number"`로 검사했어요.
> 그런데 `typeof NaN`도 `"number"`이고, `NaN > 3`은 `false`라서 순간이동 검사도 통과했어요.
> 그대로 두면 한 사람의 위치가 모두에게 `NaN`으로 퍼져요. `Number.isFinite`로 바꿨어요.

---

## 9. "서버에서 모양을 정해 둔다"는 것: schema

```ts
// schema/LoungeState.ts
export const Player = schema({
  name: t.string(),
  x: t.number(),
  z: t.number(),
  ry: t.number(),                   // 바라보는 방향 (라디안)
  anim: t.string().default("idle"), // idle / walk / sit / jump ...
});

export const LoungeState = schema({
  players: t.map(Player),           // sessionId → Player
});
```

TypeScript 타입처럼 보이지만 차이가 있어요. **TS 타입은 컴파일하면 사라지지만, schema는 실행 중에도 남아서 Colyseus가 써요.** 하는 일은 세 가지예요.

1. **바뀐 칸을 알아채요.** `new Player()`의 각 칸에는 감시 장치(setter)가 붙어 있어요. `p.x = 1`을 하면 "x가 바뀌었다"고 기록돼요.
2. **작게 압축해서 보내요.** 50ms마다 바뀐 칸만, 칸 이름 대신 **칸 번호**로 보내요. JSON보다 훨씬 짧아요.
3. **클라이언트가 같은 설계도로 풀어요.** 입장할 때 서버가 설계도를 먼저 보내 줘요. 그래서 클라이언트에 schema 파일이 없어도 읽을 수 있어요.

### 그래서 생기는 규칙
- **schema에 없는 칸은 안 퍼져요.** 새 정보를 공유하려면 칸부터 추가해요.
- **종류가 맞아야 해요.** 숫자 칸에 문자를 넣으면 에러가 나요.
- **목록은 schema 목록(`MapSchema`)을 써요.** `set`, `delete`를 해야 감지돼요.

### schema ≠ glb
처음에 헷갈렸던 부분이에요. 설계도는 glb 파일이 아니에요.

| | schema | glb |
|---|---|---|
| 무엇 | 데이터의 모양 (칸 이름 + 종류) | 3D 모델 (생김새, 애니메이션) |
| 누가 쓰나 | 서버와 클라이언트 | **클라이언트만** |

**서버는 glb를 전혀 몰라요.** "이 사람은 (1, 12)에서 walk 중" 같은 숫자와 글자만 들고 있어요. 그 자리에 캐릭터 glb를 그리는 건 각자의 브라우저예요.

대신 **사람이 직접 맞춰야 하는 값**이 있어요.
- `anim` 값 ↔ 캐릭터 glb의 애니메이션 이름 (서버의 허용 목록 `ANIMS`)
- 서버의 바닥 범위와 입장 자리 ↔ 공간 glb의 walkable과 spawn
- `move` 메시지 모양 `{ x, z, ry, anim }` ↔ 서버의 `MoveMessage`

---

## 10. 동기화 구조: 계산은 브라우저, 서버는 우체국

| 할 일 | 누가 |
|---|---|
| 키 입력 → 이동 계산, 벽·가구 충돌, 점프·앉기 | **내 브라우저** |
| 계산 끝난 위치를 보내기 (0.1초마다, 바뀌었을 때만) | **내 브라우저** |
| 이상한 값 거르고 모두에게 나눠 주기 | **서버** |
| 받은 위치로 다른 사람 캐릭터 그리기 (부드럽게 따라가기) | **다른 사람 브라우저** |

```
내 브라우저                         서버                     다른 사람 브라우저
키 입력 → 이동 → 벽 충돌 → (x,z) ──▶ 범위·순간이동 확인 ──▶ 그 자리에 캐릭터를 그림
```

**이렇게 하는 이유**
- 이미 만든 이동·충돌 코드를 그대로 써요.
- 서버 응답을 기다리지 않아서 내 캐릭터가 바로 움직여요.
- 서버는 확인만 해서 가벼워요. 작은 EC2로 충분해요.

**감수하는 것**
- 브라우저 코드를 고치면 벽을 뚫을 수 있어요. 경쟁 게임이 아니라서 피해가 작아요.
- 나중에 필요하면 서버가 충돌 상자로 "벽 안인지"만 추가로 확인하면 돼요.

---

## 11. 클라이언트: 채널에 입장하기

```ts
// client/src/constants/server.constant.ts
export const SERVER = {
  URL: process.env.NEXT_PUBLIC_LOUNGE_SERVER ?? "ws://localhost:8000",
  CHANNEL_COUNT: 4,
};
```

```ts
// client/src/net/loungeClient.ts
const client = new Client(SERVER.URL);

// 채널 1번부터 차례로 들어가 본다. 꽉 찼으면 다음 채널로.
// 4개 모두 꽉 찼거나 서버가 꺼져 있으면 null → 혼자 보기
export async function joinLounge(name: string): Promise<Room | null> {
  for (let n = 1; n <= SERVER.CHANNEL_COUNT; n++) {
    try {
      return await client.joinById(`ch${n}`, { name });
    } catch (e) {
      console.warn(`[lounge] ch${n} 입장 실패`, e);
    }
  }
  return null;
}
```

- 화면 왼쪽 위에 `ch1 · 2명` 같은 접속 표시를 띄워서 확인해요.
- React 개발 모드에서는 effect가 두 번 실행돼요. 그래서 접속이 끝나기 전에 화면을 떠나면 바로 `leave()`하도록 처리했어요.

---

## 12. 배포 구조 (AWS)

### ws와 wss
- **ws://** = 웹소켓, **wss://** = 웹소켓 + TLS 암호화 (http와 https의 관계)
- Vercel 페이지는 `https://`라서, 브라우저가 암호화 안 된 `ws://` 연결을 막아요(mixed content). 그래서 배포하면 **wss가 필수**예요.
- 서버 코드는 `ws`만 말해요. **암호화는 서버 앞에 세운 문지기가 맡아요.**

```
[로컬]  브라우저 ──ws://localhost:8000──▶ Colyseus
[배포]  브라우저 ──wss://lounge-api.example.com──▶ ALB (인증서) ──▶ EC2 :8000 Colyseus
```

### 문지기 후보
| 방법 | 특징 |
|---|---|
| Nginx + Let's Encrypt | 무료. 직접 설정하고 관리해야 해요. 웹소켓 `Upgrade` 헤더 설정이 필요해요. |
| Caddy | 무료. 인증서를 자동으로 받고 갱신해요. 설정이 가장 간단해요. |
| **AWS ALB + ACM** | ALB는 유료. EC2 안에 아무것도 안 깔아도 되고, 웹소켓을 기본 지원해요. |

### ALB는 EC2마다 하나씩이 아니에요
회사가 이미 ALB를 쓰고 있다면 **기존 ALB에 규칙 하나만 추가**하면 돼요.

```
기존 ALB
└─ 리스너 :443
   ├─ Host = projectA.example.com    → 대상 그룹 A → EC2 A
   ├─ Host = projectB.example.com    → 대상 그룹 B → EC2 B
   └─ Host = lounge-api.example.com  → 대상 그룹 lounge → 새 EC2 :8000   ← 추가
```
늘어나는 건 **규칙 하나, 대상 그룹 하나, EC2 하나**예요. ALB는 그대로라서 추가 비용은 사용량 요금 정도예요.

### 기존 EC2에 얹을까, 새로 만들까?
**작은 EC2를 새로 만드는 쪽**으로 정했어요.
- 기존 EC2 용량을 늘리려면 중지했다 켜야 해서 **다른 프로젝트까지 멈춰요.**
- 실시간 서버는 지연에 민감해서, 다른 프로젝트가 CPU를 쓰면 캐릭터가 끊겨요.
- 120명 규모라 t4g.small이나 t3.small 정도면 충분할 것으로 보고 있어요.

### EC2를 만들 때 맞출 것
1. **VPC:** 기존 ALB와 같은 VPC에 만들어요.
2. **서브넷:** ALB가 켜져 있는 가용 영역 중 하나로 골라요.
3. **보안 그룹:** 8000번은 ALB 보안 그룹에서 오는 요청만 허용해요.
4. **대상 그룹:** HTTP 8000, 헬스 체크 경로는 `/health`예요.
5. **인증서:** 와일드카드 인증서가 있으면 그대로 쓰고, 없으면 ACM에서 받아요.
6. **pm2 프로세스는 1개:** 채널 4개가 한 프로세스 안에 있어요. 2개 이상 띄우면 프로세스마다 채널을 따로 만들어서 같은 채널이 둘로 갈라져요.

---

## 13. 지금 상태와 다음 할 일

| 단계 | 상태 |
|---|---|
| 서버 켜기, 채널 4개 만들기 | ✅ |
| 클라이언트가 채널에 입장 | ✅ |
| 서버가 `move`를 받아 검사하고 state에 반영 | ✅ (테스트 스크립트로 확인) |
| 클라이언트가 내 위치를 0.1초마다 보내기 | ⏭ 다음 |
| 다른 사람 캐릭터 그리기 (보간) | ⏭ |
| 채팅 + 말풍선 | ⏭ |
| 잠깐 끊겼을 때 기다려 주기 (`allowReconnection`) | ⏭ |
| EC2 + ALB 배포 | ⏭ |

다음 편에서는 실제로 위치를 주고받아서, **브라우저 탭 두 개에서 서로의 캐릭터가 보이게** 만들 거예요.
