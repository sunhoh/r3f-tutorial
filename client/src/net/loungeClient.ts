import { Client, type Room } from "@colyseus/sdk";
import { CHANNELS, SERVER } from "@/constants/server.constant";

const client = new Client(SERVER.URL);

// 채널 하나에 들어간다 (꽉 찼거나 서버가 꺼져 있으면 에러)
export function joinChannel(id: string, name: string): Promise<Room> {
  return client.joinById(id, { name });
}

// 채널 1번부터 차례로 들어가 본다. 꽉 찼으면 다음 채널로.
// 4개 모두 꽉 찼거나 서버가 꺼져 있으면 null → 혼자 보기
export async function joinLounge(name: string): Promise<Room | null> {
  for (const ch of CHANNELS) {
    try {
      return await joinChannel(ch.id, name);
    } catch (e) {
      console.warn(`[lounge] ${ch.id} 입장 실패`, e);
    }
  }
  return null;
}

// 채널별 인원 (서버의 GET /channels)
export type ChannelInfo = { id: string; clients: number; maxClients: number };
export async function fetchChannels(): Promise<ChannelInfo[]> {
  const res = await fetch(`${SERVER.HTTP}/channels`);
  if (!res.ok) throw new Error(`채널 목록 실패 (${res.status})`);
  return res.json();
}
