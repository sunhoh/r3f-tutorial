// 확인용 (개발 서버 전용): 브라우저에서 구운 캐릭터 .glb를 public/models/pitchcord/에 저장한다
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type { NextRequest } from "next/server";

const DIR = path.join(process.cwd(), "public", "models", "pitchcord");

export async function POST(request: NextRequest) {
  if (process.env.NODE_ENV !== "development") {
    return new Response("개발 서버에서만 쓸 수 있어요", { status: 404 });
  }
  // 파일 이름은 캐릭터 ID('m-basic' 같은 모양)만 허용한다
  const id = request.nextUrl.searchParams.get("id") ?? "";
  if (!/^[mf]-[a-z]+$/.test(id)) {
    return new Response("잘못된 id", { status: 400 });
  }
  const data = Buffer.from(await request.arrayBuffer());
  await mkdir(DIR, { recursive: true });
  await writeFile(path.join(DIR, `${id}.glb`), data);
  return Response.json({ id, bytes: data.length });
}
