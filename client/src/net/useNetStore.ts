import { create } from "zustand";
import type { Room } from "@colyseus/sdk";
import { joinChannel, joinLounge } from "./loungeClient";

type Status = "idle" | "connecting" | "online" | "switching" | "solo";

type NetState = {
  status: Status;
  room: Room | null; // 지금 들어가 있는 채널 (다른 컴포넌트가 send할 때 꺼내 쓴다)
  channel: string | null; // 지금 채널 id (ch1 ~ ch4)
  count: number; // 지금 채널 인원
  error: string | null; // 채널 옮기기 실패 안내
  connect: (name: string) => Promise<void>;
  switchChannel: (id: string) => Promise<void>;
  disconnect: () => void;
};

let ticket = 0; // 접속 요청 번호: 늦게 끝난 예전 요청은 버린다 (개발 모드에서는 effect가 두 번 돈다)
let myName = "손님";

export const useNetStore = create<NetState>()((set, get) => {
  // 방에 들어간 뒤 공통 처리: 인원 세기, 끊기면 혼자 보기
  const attach = (room: Room) => {
    set({ status: "online", room, channel: room.roomId, count: 0, error: null });
    room.onStateChange((state) => {
      if (get().room === room) set({ count: state.players.size });
    });
    room.onLeave(() => {
      // 채널을 옮기려고 직접 나간 경우는 room을 먼저 비워 두므로 여기 안 걸린다
      if (get().room === room) set({ status: "solo", room: null, channel: null, count: 0 });
    });
  };

  return {
    status: "idle",
    room: null,
    channel: null,
    count: 0,
    error: null,

    // 1. 처음 접속: 빈 채널을 찾아 들어간다
    connect: async (name) => {
      myName = name;
      const my = ++ticket;
      set({ status: "connecting", error: null });
      const room = await joinLounge(name);
      if (my !== ticket) {
        room?.leave();
        return;
      }
      if (room) attach(room);
      else set({ status: "solo" });
    },

    // 2. 채널 옮기기: 지금 방을 나가고 고른 방으로 들어간다
    switchChannel: async (id) => {
      const { room, channel } = get();
      if (channel === id) return;
      const my = ++ticket;
      set({ status: "switching", room: null, error: null });
      await room?.leave();
      try {
        const next = await joinChannel(id, myName);
        if (my !== ticket) {
          next.leave();
          return;
        }
        attach(next);
      } catch {
        if (my !== ticket) return;
        // 꽉 찼거나 서버 문제 → 원래 채널로 돌아간다
        const back = channel ? await joinChannel(channel, myName).catch(() => null) : null;
        if (my !== ticket) {
          back?.leave();
          return;
        }
        if (back) attach(back);
        else set({ status: "solo", channel: null, count: 0 });
        set({ error: "그 층은 지금 들어갈 수 없어요. 잠시 후 다시 해 보세요." });
      }
    },

    // 3. 화면을 떠날 때
    disconnect: () => {
      ticket++;
      get().room?.leave();
      set({ status: "idle", room: null, channel: null, count: 0 });
    },
  };
});
