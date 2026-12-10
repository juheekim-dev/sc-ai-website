import type { Metadata } from "next";
import "./notice.css";
import { supabase, NOTICE_LIST_COLUMNS, type NoticeListItem } from "@/lib/supabase";
import { isMissingTable } from "@/lib/notice";
import NoticeTable from "./NoticeTable";

export const revalidate = 3600; // ISR 1시간 — 어드민 저장 시 /api/revalidate 가 즉시 갱신. 주기가 짧으면 봇 요청마다 재생성돼 Vercel ISR Writes 무료 한도(월 20만)를 넘긴다(2026-11-18). force-dynamic 금지(CPU 한도, 2026-10-19)

// 전자공고 — 회사 공고(상법 제289조 제3항 단서)를 싣는 게시판. 고객용이 아니라 GNB엔 없고 푸터 '약관·정책'에서만 들어온다.
// 검색엔진에는 내보내지 않는다(업데이트 노트와 같은 설정). 시안: _docs/전자공고/전자공고_게시판_시안.html
export const metadata: Metadata = {
  // 사이트명은 layout.tsx template("%s · AI면접")이 붙인다
  title: "전자공고",
  description: "주식회사 세컨드팀이 상법과 정관에 따라 알리는 공고입니다.",
  robots: { index: false, follow: false },
  alternates: { canonical: "/notice" },
  openGraph: { title: "전자공고 · 주식회사 세컨드팀", description: "주식회사 세컨드팀이 상법과 정관에 따라 알리는 공고입니다.", url: "/notice" },
};

export default async function NoticeListPage() {
  const res = await supabase
    .from("notices")
    .select(NOTICE_LIST_COLUMNS)
    .eq("published", true)
    .order("published_at", { ascending: false });
  // 일시 오류는 던져서 이전 화면을 유지한다(lib/notice.ts isMissingTable 주석). 테이블이 아직 없을 때만 빈 목록.
  if (res.error && !isMissingTable(res.error)) throw res.error;
  const items = (res.error ? [] : (res.data as NoticeListItem[] | null)) ?? [];

  return (
    <main className="legal notice">
      <div className="legal-head">
        <h1>전자공고</h1>
        <p className="legal-meta">주식회사 세컨드팀이 상법과 정관에 따라 알리는 공고를 게시합니다.</p>
      </div>

      {items.length === 0 ? (
        <p className="nt-empty">등록된 공고가 없습니다.</p>
      ) : (
        <NoticeTable items={items} />
      )}
    </main>
  );
}
