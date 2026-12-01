import type { Metadata } from "next";
// 목록 레이아웃(히어로·필터·카드 그리드)은 블로그 목록을 그대로 쓴다.
// 스타일을 복사하지 않고 원본을 import — blog.css를 고치면 두 목록이 함께 바뀐다.
import "../blog/blog.css";
import "./event.css";
import EventClient from "./EventClient";
import { EVENTS, statusOf } from "@/lib/events";
import { buildPageMetadata } from "@/lib/pageSeo";

// 모집 상태(모집 예정 → 모집 중 → 모집 마감)가 날짜에 따라 바뀌므로 요청 시 계산한다
export const revalidate = 3600; // ISR 1시간 — 어드민 저장은 /api/revalidate 가 즉시 반영. 모집 상태(예정→중→마감)는 날짜 단위라 1시간이면 충분하고 마감은 /api/event-apply 가 서버에서 다시 막는다. 2분이던 주기가 ISR Writes 무료 한도를 넘긴 원인 중 하나(2026-11-18)

const FALLBACK_METADATA: Metadata = {
  title: "이벤트 · AI 면접을 직접 해보는 자리",
  description:
    "슈퍼코더가 여는 AI 면접 이벤트를 모았습니다. 취업 전에 AI 면접을 실전처럼 겪어 볼 수 있습니다.",
  alternates: { canonical: "/event" },
  openGraph: {
    title: "이벤트 · AI면접 | AI 면접을 직접 해보는 자리",
    description: "슈퍼코더가 여는 AI 면접 이벤트를 모았습니다.",
    url: "/event",
    images: [{ url: "/og-home.png", width: 1200, height: 630 }],
  },
};
export function generateMetadata() {
  return buildPageMetadata("/event", FALLBACK_METADATA);
}

export default function EventIndexPage() {
  // 2026-12-01 목록형으로 전환 — 행사가 한 건이어도 목록을 보여준다(예전엔 상세로 redirect).
  // 행사를 해마다 열 계획이라, 지난 행사와 '다음 행사 준비 중' 안내를 한 화면에서 보여준다.

  const rows = EVENTS.map((e) => ({ ...e, status: statusOf(e) }));
  // 모집 중 → 모집 예정 → 모집 마감 순
  const order = { open: 0, upcoming: 1, closed: 2 } as const;
  rows.sort((a, b) => order[a.status] - order[b.status] || b.applyStart.localeCompare(a.applyStart));

  const JSON_LD = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: "슈퍼코더 이벤트",
    itemListElement: rows.map((e, i) => ({
      "@type": "ListItem",
      position: i + 1,
      url: `https://www.supercoder.co/event/${e.slug}`,
      name: e.title,
    })),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD) }} />
      <EventClient events={rows} />
    </>
  );
}
