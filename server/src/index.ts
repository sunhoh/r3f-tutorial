import { listen } from "@colyseus/tools";
import { matchMaker } from "colyseus";
import app from "./app.config.js";
import { CHANNEL_COUNT } from "./constants.js";

// 1. 8000번 포트 (또는 PORT 환경 변수)에서 듣는다
//    (listen의 기본값은 2567이라 직접 넘겨 준다)
await listen(app, Number(process.env.PORT || 8000));

// 2. 서버가 다 뜬 뒤에 채널 4개를 미리 만든다 (ch1 ~ ch4)
//    (beforeListen 때는 매치메이커가 아직 준비 전이라 방을 만들 수 없다)
for (let n = 1; n <= CHANNEL_COUNT; n++) {
  await matchMaker.createRoom("lounge", { channel: n });
}
console.log(`채널 ${CHANNEL_COUNT}개 준비 완료`);
