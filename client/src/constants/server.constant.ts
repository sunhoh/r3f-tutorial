// 멀티플레이 서버 (server/ 폴더의 Colyseus)
const URL = process.env.NEXT_PUBLIC_LOUNGE_SERVER ?? "ws://localhost:8000";

export const SERVER = {
  // 로컬: ws://localhost:8000 / 배포: wss://(EC2 도메인) — .env.local의 NEXT_PUBLIC_LOUNGE_SERVER로 바꾼다
  URL,
  // 같은 서버의 일반 HTTP 주소 (ws → http, wss → https)
  HTTP: URL.replace(/^ws/, "http"),
};

// 채널: 서버의 방 id(ch1~ch4)와 화면에 보일 이름 (server/src/constants.ts의 CHANNEL_COUNT와 같은 수)
export const CHANNELS = [
  { id: "ch1", name: "3층", desc: "", colors: ["#f6d7c3", "#e8a98f"] },
  { id: "ch2", name: "4층", desc: "", colors: ["#f3d3da", "#d4a093"] },
  { id: "ch3", name: "15층", desc: "", colors: ["#dfe8dc", "#9db5a0"] },
  { id: "ch4", name: "16층", desc: "", colors: ["#dfe8dc", "#9db5a0"] },
] as const;
// desc: 층 설명 (비워 두면 안 보인다) / colors: 동그라미 그라데이션 [위, 아래]

export type ChannelId = (typeof CHANNELS)[number]["id"];
