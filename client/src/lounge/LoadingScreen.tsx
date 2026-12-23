// 로딩 화면 모양 (서버 fallback과 라운지 안 로딩 화면이 똑같이 그려서 바뀌는 순간이 안 보이게)
// progress: 0 ~ 100 / hidden: true면 서서히 사라진다
export function LoadingScreen({ progress = 0, hidden = false }: { progress?: number; hidden?: boolean }) {
  return (
    <div
      aria-hidden={hidden}
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#e9e1da] transition-opacity duration-700 ${
        hidden ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      <p className="text-2xl font-bold tracking-[0.15em] text-stone-800">GU CLINIC</p>
      <p className="mt-1 text-xs font-semibold tracking-[0.3em] text-stone-600">ONLINE LOUNGE</p>

      {/* 진행 막대 */}
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progress)}
        aria-label="라운지 불러오는 중"
        className="mt-8 h-1 w-48 overflow-hidden rounded-full bg-stone-300/70"
      >
        <div className="h-full rounded-full bg-stone-800 transition-[width] duration-300" style={{ width: `${progress}%` }} />
      </div>
      <p className="mt-3 text-xs text-stone-500">라운지를 준비하고 있어요</p>
    </div>
  );
}
