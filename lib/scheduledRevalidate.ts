import { unstable_cache } from "next/cache";
import { supabase } from "@/lib/supabase";

// 예약 발행(publish_at) 글이 예약 시각에 바로 보이게 하는 장치 (2026-12-31).
//
// 배경: 블로그 상세는 ISR 1일(86400)이라, 예약 시각 전에 누가(사람이든 검색봇이든) 주소를 열면
// "글 없음" 404가 그대로 하루 동안 캐시된다. 2026-12-31 09:30 예약 글(hiring-trends-2027)이
// 공개 뒤에도 404(x-vercel-cache HIT, age 약 14시간)였고 어드민 저장(/api/revalidate)으로만 풀렸다.
// 12/23 neoplayer-2027-ai-interview 글도 같은 증상이었다.
//
// 해결: 예약 글이 걸린 렌더에서만 unstable_cache 주기를 "공개까지 남은 초"로 낮춘다.
// unstable_cache 주기는 그 페이지 ISR 주기의 상한이 되므로(lib/siteTags.ts 주석 참고),
// 해당 페이지만 공개 시각이 지나면 다시 만들어진다. 예약 글이 없는 평소 렌더에서는 아무 일도 하지 않아
// ISR Writes가 늘지 않는다(주기를 전역으로 줄이지 않는다 — CLAUDE.md '렌더링·캐시').
//
// 한계: ISR은 stale-while-revalidate라, 공개 시각 뒤 첫 요청 한 번은 이전(404) 응답을 받고
// 그 요청이 재생성을 시작한다. 그다음 요청부터 새 페이지가 나간다.

const MIN_SEC = 60;

// publishAt 이 미래면, 이 렌더(페이지)의 ISR 주기를 publishAt 까지 남은 시간으로 낮춘다.
export async function capRevalidateUntil(publishAt: string | null | undefined, key: string): Promise<void> {
  if (!publishAt) return;
  const ms = new Date(publishAt).getTime() - Date.now();
  if (!(ms > 0)) return;
  const sec = Math.max(MIN_SEC, Math.ceil(ms / 1000));
  try {
    await unstable_cache(async () => publishAt, ["publish-at-cap", key, publishAt], { revalidate: sec })();
  } catch (err) {
    console.error("publish-at cap failed:", err);
  }
}

// 목록 페이지용: 다음 예약 글의 공개 시각까지로 주기를 낮춘다.
// 페이지 기본 주기(예: 3600)보다 먼 예약이면 기본 주기가 그대로 이긴다.
export async function capRevalidateToNextScheduled(key: string): Promise<void> {
  try {
    const { data, error } = await supabase
      .from("posts")
      .select("publish_at")
      .eq("published", true)
      .gt("publish_at", new Date().toISOString())
      .order("publish_at", { ascending: true })
      .limit(1);
    if (error) return;
    const next = (data?.[0] as { publish_at?: string | null } | undefined)?.publish_at;
    await capRevalidateUntil(next, key);
  } catch {
    // 목록 렌더를 막지 않는다
  }
}
