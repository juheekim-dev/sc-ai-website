import type { Metadata } from "next";
import "./brochure.css";
import BrochureForm from "./BrochureForm";
import BrochurePreview from "./BrochurePreview";
import { buildPageMetadata } from "@/lib/pageSeo";

export const revalidate = 3600; // ISR 1시간 — FAQ·SEO 등 어드민 저장은 /api/revalidate 가 즉시 반영. 2분이던 주기가 ISR Writes 무료 한도를 넘긴 원인 중 하나(2026-11-18)

// ⚠️ title 에는 사이트명을 넣지 않는다 — layout.tsx 의 template("%s · AI면접")이 자동으로 붙인다.
//    넣으면 "… · AI 면접 · AI면접" 처럼 두 번 붙는다(2026-08-27 수정).
const FALLBACK_METADATA: Metadata = {
  title: "AI 면접·AI 활용 역량평가 소개서 — 리포트·부정행위 감지·ROI",
  description:
    "AI 면접의 설계·진행·리포트, AI 활용 역량평가의 과제·평가·리포트, 응시 환경 확인과 측정 가능한 ROI를 PDF로 정리했습니다. 회사 메일로 즉시 발송.",
  alternates: { canonical: "/brochure" },
  openGraph: {
    title: "AI 면접·AI 활용 역량평가 서비스 소개서 신청",
    description: "정보를 남기면 회사 이메일로 AI 면접·AI 활용 역량평가 서비스 소개서를 바로 받아보실 수 있습니다.",
    url: "/brochure",
    images: [{ url: "/og-home.png", width: 1200, height: 630 }],
  },
};
export function generateMetadata() {
  return buildPageMetadata("/brochure", FALLBACK_METADATA);
}

export default function BrochurePage() {
  return (
    <section className="brochure">
      <div className="wrap">
        <div className="brochure-top">
          <h1>AI 면접 · AI 활용 역량평가<br />서비스 소개서 받기</h1>
          <p className="brochure-sub">AI 면접의 설계·진행·리포트부터 AI 활용 역량평가의 과제·평가·리포트, 응시 환경 확인과 측정 가능한 ROI까지 한 부에 담았습니다. 정보를 남기면 입력하신 <b>회사 이메일</b>로 바로 보내드립니다.</p>
        </div>
        <div className="brochure-grid">
          {/* 좌: 소개서를 감싼 박스 + 미리보기 캐러셀 (우측 폼 높이에 맞춰 등높이) */}
          <div className="brochure-previewcol">
            <BrochurePreview />
          </div>
          {/* 우: 신청 폼 */}
          <div className="brochure-formcol">
            <BrochureForm />
          </div>
        </div>
      </div>
    </section>
  );
}
