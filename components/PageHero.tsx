import Link from "next/link";
import type { ReactNode } from "react";
import ChevronBandsBg from "@/components/ChevronBandsBg";

// 히어로 h1의 강조어(흰색 볼드). 입자 수렴 모션의 목표점이었으나 11/26 홈 히어로에서 입자를 뺐다 — id는 남겨 둔다.
export function HeroWord({ children }: { children: ReactNode }) {
  return <span className="hl" id="real-word">{children}</span>;
}

/**
 * 다크 히어로 — 홈 전용(제품 상세 페이지는 밝은 ProductHero, 2026-11-25). 스타일은 app/landing.css(.hero-bg·.decl).
 * 다크 배경 래퍼(.hero-bg: 그라데이션·그레인·입자 캔버스)까지 포함한다.
 * data-nav="dark" → 이 위에서는 GNB가 반전된다(SiteHeader.syncHeader).
 * 바탕은 로고의 '<>' 모양 가로 띠(ChevronBandsBg, 11/30 시안 4-B — 띠 물결). 그 전 유리 물결(FlutedGlassBg, 11/26)은 git ae7235b까지. 버튼은 흰색(btn-white).
 * 위 GNB 자리(약 100px)는 남색을 살짝 덮어 흰 로고·메뉴가 밝은 띠에 묻히지 않게 한다(scrim).
 */
export default function PageHero({ title, lead }: { title: ReactNode; lead: ReactNode }) {
  return (
    <div className="hero-bg" data-nav="dark">
      <ChevronBandsBg canvasId="hero-glass" scrim={100} />
      <section className="decl" id="hero">
        <div className="wrap">
          <div>
            <h1>{title}</h1>
            <p>{lead}</p>
            <div className="decl-cta">
              <Link href="/apply" className="btn btn-white">무료 상담 신청 <i className="fa-solid fa-arrow-right"></i></Link>
              <Link href="/brochure" className="btn decl-sub">서비스소개서 받기</Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
