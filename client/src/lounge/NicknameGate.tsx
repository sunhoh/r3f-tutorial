"use client";

import { useState, type FormEvent } from "react";

export const NAME_MAX = 12; // server/src/constants.ts의 NAME_MAX와 같은 수
const STORAGE_KEY = "gu-lounge:name"; // 다음에 왔을 때 별명을 채워 두려고 이 브라우저에만 기억한다

// 앞뒤 공백을 지우고, 가운데 공백은 하나로
const clean = (s: string) => s.trim().replace(/\s+/g, " ");

// 전에 쓴 별명 읽기 (localStorage는 막혀 있을 수도 있어서 try)
const readSaved = () => {
  try {
    return localStorage.getItem(STORAGE_KEY)?.slice(0, NAME_MAX) || null;
  } catch {
    return null;
  }
};

// 입장 전에 별명을 정하는 창
export function NicknameGate({ onEnter }: { onEnter: (name: string) => void }) {
  // 1. 전에 쓴 별명이 있으면 채워 둔다 (라운지는 브라우저에서만 그려서 바로 localStorage를 읽어도 된다)
  const [saved] = useState(readSaved);
  const [name, setName] = useState(saved ?? "");
  const returning = saved !== null; // 전에 와 본 적 있는지

  const value = clean(name);
  const ok = value.length > 0;

  // 2. 입장: 별명을 기억해 두고 라운지로
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!ok) return;
    try {
      localStorage.setItem(STORAGE_KEY, value);
    } catch {}
    onEnter(value);
  };

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/35 p-4">
      <form
        onSubmit={submit}
        className="w-full max-w-[400px] overflow-hidden rounded-[28px] bg-white shadow-2xl"
        aria-labelledby="gate-title"
      >
        {/* 위쪽 그림 자리 (나중에 라운지 이미지로 바꾼다) */}
        <div className="relative flex h-44 items-end bg-gradient-to-br from-[#f4eee9] via-[#efd9cf] to-[#d4a093] p-6">
          <div>
            <p className="text-2xl font-bold tracking-[0.15em] text-stone-800">
              GU CLINIC
            </p>
            <p className="mt-1 text-xs font-semibold tracking-[0.3em] text-stone-600">
              ONLINE LOUNGE
            </p>
          </div>
        </div>

        <div className="p-7">
          <h1
            id="gate-title"
            className="text-2xl font-bold leading-snug text-stone-900"
          >
            지유클리닉
            <br />
            온라인 라운지
          </h1>
          <p className="mt-3 text-sm text-stone-500">
            {returning
              ? "다시 오셨네요! 별명을 확인하고 들어가요."
              : "라운지에서 쓸 별명을 정하고 들어가요."}
          </p>

          {/* 별명 입력 */}
          <label className="mt-6 flex items-center rounded-full border-2 border-stone-900 px-5 py-3.5 focus-within:ring-4 focus-within:ring-stone-200">
            <span className="sr-only">별명</span>
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value.slice(0, NAME_MAX))}
              maxLength={NAME_MAX}
              placeholder="별명"
              className="min-w-0 flex-1 bg-transparent text-base text-stone-900 outline-none placeholder:text-stone-400"
            />
            <span className="ml-3 text-sm text-stone-500">
              {name.length}/{NAME_MAX}
            </span>
          </label>

          <button
            type="submit"
            disabled={!ok}
            className="mt-4 w-full rounded-full bg-stone-900 py-4 text-base font-bold text-white transition hover:bg-stone-800 disabled:cursor-not-allowed disabled:bg-stone-300"
          >
            입장하기
          </button>
        </div>
      </form>
    </div>
  );
}
