// EC2에서 pm2로 띄울 때 쓰는 설정 (pm2 start ecosystem.config.cjs)
// 채널 4개가 한 프로세스 안에 있으므로 instances는 1로 둔다.
// (2 이상이면 프로세스마다 채널 4개를 따로 만들어 같은 채널이 둘로 갈라진다)
module.exports = {
  apps: [{
    name: "gu-lounge-server",
    script: "build/index.js",
    time: true,
    watch: false,
    instances: 1,
    exec_mode: "fork",
    wait_ready: true,
    max_memory_restart: "512M",
    env: { NODE_ENV: "production", PORT: 8000 },
  }],
};
