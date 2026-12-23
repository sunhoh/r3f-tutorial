import { Room, Client, CloseCode } from "colyseus";
import { LoungeState, Player } from "./schema/LoungeState.js";
import {
  BOUNDS,
  MAX_PER_CHANNEL,
  MAX_STEP,
  NAME_MAX,
  channelId,
} from "../constants.js";

type CreateOptions = { channel: number };
type JoinOptions = { name?: string };
type MoveMessage = { x: number; z: number; ry: number; anim: string };

const clamp = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v));
const ANIMS = new Set(["idle", "walk", "sit", "jump", "wave"]);

// 라운지 채널 하나. 위치는 클라이언트가 정하고, 서버는 범위·순간이동만 확인한다.
export class LoungeRoom extends Room<{ state: LoungeState }> {
  maxClients = MAX_PER_CHANNEL;
  autoDispose = false; // 아무도 없어도 채널을 지우지 않는다 (ch1~ch4 항상 있음)
  state = new LoungeState();

  messages = {
    // 1. 내 위치·동작을 받는다 (초당 10번 정도)
    move: (client: Client, m: MoveMessage) => {
      const p = this.state.players.get(client.sessionId);
      // (NaN·Infinity도 typeof는 "number"라서 isFinite로 거른다)
      if (!p || !Number.isFinite(m?.x) || !Number.isFinite(m?.z)) return;
      // 2. 너무 멀리 뛰면 순간이동으로 보고 무시
      if (Math.hypot(m.x - p.x, m.z - p.z) > MAX_STEP) return;
      // 3. 바닥 밖으로는 못 나가게
      p.x = clamp(m.x, BOUNDS.minX, BOUNDS.maxX);
      p.z = clamp(m.z, BOUNDS.minZ, BOUNDS.maxZ);
      if (Number.isFinite(m.ry)) p.ry = m.ry;
      if (ANIMS.has(m.anim)) p.anim = m.anim;
    },
  };

  onCreate(options: CreateOptions) {
    // 채널 번호로 방 id를 고정한다 → 클라이언트가 joinById("ch1")로 들어온다
    this.roomId = channelId(options.channel);
    this.setMetadata({ channel: options.channel });
  }

  onJoin(client: Client, options: JoinOptions) {
    const name = (options?.name ?? "").trim().slice(0, NAME_MAX) || "손님";
    const p = new Player();
    p.name = name;
    p.x = 0; // 입장 자리 (glb의 spawn과 맞춘다)
    p.z = 13;
    this.state.players.set(client.sessionId, p);
    console.log(
      `[${this.roomId}] ${name} 입장 (${this.clients.length}/${this.maxClients})`,
    );
  }

  onLeave(client: Client, code: CloseCode) {
    this.state.players.delete(client.sessionId);
    console.log(`[${this.roomId}] ${client.sessionId} 퇴장 (${code})`);
  }
}
