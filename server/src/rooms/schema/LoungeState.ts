import { schema, t, type SchemaType } from "@colyseus/schema";

// 한 사람: 닉네임 + 위치 + 바라보는 방향 + 지금 동작
export const Player = schema({
  name: t.string(),
  x: t.number(),
  z: t.number(),
  ry: t.number(), // 바라보는 방향 (라디안)
  anim: t.string().default("idle"), // idle / walk / sit / jump ...
});
export type Player = SchemaType<typeof Player>;

// 채널 하나의 상태: sessionId → 사람
export const LoungeState = schema({
  players: t.map(Player),
});
export type LoungeState = SchemaType<typeof LoungeState>;
