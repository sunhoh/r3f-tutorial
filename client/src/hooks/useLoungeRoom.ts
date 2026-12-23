import { useEffect } from "react";
import { useNetStore } from "@/net/useNetStore";

// 별명을 정한 뒤부터 서버에 접속해 둔다 (상태는 useNetStore에서 꺼내 쓴다)
// name이 null이면 아직 입장 전 → 접속하지 않는다
export function useLoungeRoom(name: string | null) {
  const connect = useNetStore((s) => s.connect);
  const disconnect = useNetStore((s) => s.disconnect);

  useEffect(() => {
    if (!name) return;
    connect(name);
    return () => disconnect();
  }, [name, connect, disconnect]);
}
