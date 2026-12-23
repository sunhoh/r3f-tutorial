"use client";

import { useEffect, useState } from "react";
import { CHANNELS } from "@/constants/server.constant";
import { fetchChannels, type ChannelInfo } from "@/net/loungeClient";
import { useNetStore } from "@/net/useNetStore";

const POLL_MS = 3000; // 창이 열려 있는 동안 인원을 다시 받아 오는 간격

// 채널 동그라미 (층마다 다른 그라데이션)
function Dot({ colors, size = 44 }: { colors: readonly string[]; size?: number }) {
  return (
    <span
      className="shrink-0 rounded-full"
      style={{ width: size, height: size, background: `linear-gradient(180deg, ${colors[0]}, ${colors[1]})` }}
    />
  );
}

// 오른쪽 위 "3층 · 2명" 버튼 + 누르면 뜨는 채널 고르기 창
export function ChannelPicker() {
  const status = useNetStore((s) => s.status);
  const channel = useNetStore((s) => s.channel);
  const count = useNetStore((s) => s.count);
  const error = useNetStore((s) => s.error);
  const switchChannel = useNetStore((s) => s.switchChannel);

  const [open, setOpen] = useState(false);
  const [infos, setInfos] = useState<ChannelInfo[]>([]);

  const current = CHANNELS.find((c) => c.id === channel);

  // 1. 창이 열려 있는 동안 채널별 인원을 주기적으로 받아 온다
  useEffect(() => {
    if (!open) return;
    let alive = true;
    const load = () =>
      fetchChannels()
        .then((list) => alive && setInfos(list))
        .catch(() => alive && setInfos([]));
    load();
    const timer = setInterval(load, POLL_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [open]);

  // 2. Esc로 닫기
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  // 3. 실패 안내는 3초 뒤에 지운다
  useEffect(() => {
    if (!error) return;
    const timer = setTimeout(() => useNetStore.setState({ error: null }), 3000);
    return () => clearTimeout(timer);
  }, [error]);

  // 4. 채널을 고르면 옮기고 창을 닫는다
  const pick = async (id: string) => {
    if (id === channel) return setOpen(false);
    setOpen(false);
    await switchChannel(id);
  };

  const busy = status === "connecting" || status === "switching";
  const label = busy
    ? "연결 중…"
    : current
      ? `${current.name} · ${count}명`
      : "혼자 보기";

  return (
    <>
      {/* 오른쪽 위 버튼 */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="absolute right-4 top-4 z-20 flex items-center gap-2 rounded-full border-2 border-stone-800/80 bg-white/90 py-1.5 pl-1.5 pr-3 text-sm font-semibold text-stone-900 shadow-sm backdrop-blur transition hover:bg-white"
      >
        {current ? <Dot colors={current.colors} size={26} /> : <span className="h-[26px] w-[26px] rounded-full bg-stone-300" />}
        <span>{label}</span>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden>
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {/* 실패 안내 (채널을 못 옮겼을 때) */}
      {error && !open && (
        <div className="absolute right-4 top-16 z-20 rounded-xl bg-stone-900/85 px-3 py-2 text-xs text-white">{error}</div>
      )}

      {/* 채널 고르기 창 */}
      {open && (
        <div
          className="absolute inset-0 z-30 flex items-center justify-center bg-black/20 p-4"
          onClick={() => setOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="channel-title"
            className="relative w-full max-w-[520px] rounded-[28px] bg-white p-8 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="닫기"
              className="absolute right-6 top-6 rounded-full p-1.5 text-stone-700 transition hover:bg-stone-100"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden>
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>

            <p className="text-xs font-semibold tracking-[0.2em] text-stone-500">CHANNEL</p>
            <h2 id="channel-title" className="mt-2 text-2xl font-bold text-stone-900">
              채널 고르기
            </h2>
            <p className="mt-3 text-sm text-stone-500">층마다 다른 사람들이 모여 있어요. 원하는 층으로 옮겨 보세요.</p>

            <ul className="mt-6 flex flex-col gap-3">
              {CHANNELS.map((ch) => {
                const info = infos.find((i) => i.id === ch.id);
                const here = ch.id === channel;
                // 지금 채널은 실시간 인원, 다른 채널은 받아 온 인원
                const people = here ? count : info?.clients;
                const full = !here && info ? info.clients >= info.maxClients : false;
                return (
                  <li key={ch.id}>
                    <button
                      type="button"
                      disabled={full}
                      onClick={() => pick(ch.id)}
                      className={`flex w-full items-center gap-4 rounded-2xl px-5 py-4 text-left transition ${
                        here
                          ? "border-2 border-stone-900 bg-white"
                          : "border-2 border-transparent bg-stone-100/80 hover:bg-stone-100"
                      } ${full ? "cursor-not-allowed opacity-50" : ""}`}
                    >
                      <Dot colors={ch.colors} />
                      <span className="min-w-0 flex-1">
                        <span className="block text-base font-bold text-stone-900">{ch.name}</span>
                        {ch.desc && <span className="mt-0.5 block truncate text-sm text-stone-500">{ch.desc}</span>}
                      </span>
                      {here && (
                        <span className="rounded-full bg-stone-900 px-2.5 py-1 text-xs font-semibold text-white">지금 여기</span>
                      )}
                      {full && <span className="text-xs font-semibold text-stone-500">꽉 참</span>}
                      <span className="w-10 text-right text-base font-bold text-stone-900">
                        {people === undefined ? "–" : `${people}명`}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      )}
    </>
  );
}
