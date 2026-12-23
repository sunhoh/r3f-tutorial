import { Suspense } from "react";
import { Lounge } from "@/lounge/Lounge";
import { LoadingScreen } from "@/lounge/LoadingScreen";

export default function Home() {
  return (
    // 라운지는 브라우저에서만 그린다 (Lounge 안의 use(browser())). 그동안은 로딩 화면을 보여 준다
    <Suspense fallback={<LoadingScreen />}>
      <Lounge />
    </Suspense>
  );
}
