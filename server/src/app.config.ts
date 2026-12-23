import {
  defineServer,
  defineRoom,
  matchMaker,
  monitor,
  playground,
} from "colyseus";
import { LoungeRoom } from "./rooms/LoungeRoom.js";

const server = defineServer({
  rooms: {
    lounge: defineRoom(LoungeRoom),
  },

  express: (app) => {
    // 살아 있는지 확인용 (EC2 로드밸런서·모니터링이 찌르는 곳)
    app.get("/health", (_req, res) => {
      res.send("ok");
    });

    // 채널 목록과 인원 (채널 고르기 화면에서 쓴다)
    app.get("/channels", async (_req, res) => {
      const rooms = await matchMaker.query({ name: "lounge" });
      res.json(
        rooms
          .map((r) => ({
            id: r.roomId,
            clients: r.clients,
            maxClients: Number(r.maxClients),
          }))
          .sort((a, b) => a.id.localeCompare(b.id)),
      );
    });

    // 개발할 때만: 방 상태 보기(/monitor), 테스트 접속(/)
    if (process.env.NODE_ENV !== "production") {
      app.use("/monitor", monitor());
      app.use("/", playground());
    }
  },
});

export default server;
