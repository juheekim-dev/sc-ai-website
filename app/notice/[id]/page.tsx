import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
import "../notice.css";
import { supabase, type Notice } from "@/lib/supabase";
import { isMissingTable } from "@/lib/notice";
import NoticeArticle from "../NoticeArticle";

export const revalidate = 86400; // ISR 1일 — 내용은 어드민 저장 시 /api/revalidate 로만 바뀐다. 주기가 짧으면 봇 요청마다 재생성돼 Vercel ISR Writes 무료 한도(월 20만)를 넘긴다(2026-11-18). force-dynamic 금지(CPU 한도, 2026-10-19)

// 빈 배열 — 빌드 때는 굽지 않고 첫 요청 때 렌더한 결과를 revalidate 주기로 캐시한다(on-demand ISR). blog/[id] 와 같음
export function generateStaticParams() { return []; }

// 공개한 공고 한 건. 메타데이터와 본문이 같은 조회를 한 번만 하도록 cache.
// 일시 오류는 던진다 — notFound 로 답하면 그 404가 하루 동안 캐시돼 공고가 사라진 것처럼 보인다(lib/notice.ts 참고).
const getNotice = cache(async (id: string): Promise<Notice | null> => {
  if (!/^\d{1,12}$/.test(id)) return null;
  const res = await supabase.from("notices").select("*").eq("id", Number(id)).eq("published", true).maybeSingle();
  if (res.error) {
    if (isMissingTable(res.error)) return null;
    throw res.error;
  }
  return (res.data as Notice | null) ?? null;
});

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const n = await getNotice(id);
  if (!n) return { title: "공고를 찾을 수 없습니다", robots: { index: false, follow: false } };
  const description = `주식회사 세컨드팀 ${n.notice_name || "전자공고"}`;
  return {
    title: `${n.title} · 전자공고`,
    description,
    robots: { index: false, follow: false },
    alternates: { canonical: `/notice/${n.id}` },
    openGraph: { title: n.title, description, url: `/notice/${n.id}` },
  };
}

export default async function NoticeDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const n = await getNotice(id);
  if (!n) notFound();
  return (
    <main className="legal notice">
      <NoticeArticle notice={n} />
    </main>
  );
}
