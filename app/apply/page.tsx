import type { Metadata } from "next";
import "./apply.css";
import ApplyForm from "./ApplyForm";
import { buildPageMetadata } from "@/lib/pageSeo";

// 어드민 SEO 초안(page_seo)이 바뀌면 주기적으로 반영(정적 생성 → ISR).
export const revalidate = 3600; // ISR 1시간 — FAQ·SEO 등 어드민 저장은 /api/revalidate 가 즉시 반영. 2분이던 주기가 ISR Writes 무료 한도를 넘긴 원인 중 하나(2026-11-18)

// ⚠️ title 에는 사이트명을 넣지 않는다 — layout.tsx 의 template("%s · AI면접")이 자동으로 붙인다.
//    (openGraph.title 은 template 이 적용되지 않으므로 그대로 둬도 된다.)
const FALLBACK_METADATA: Metadata = {
  title: "AI 면접 도입 — 비용·기간·리포트 예시",
  description:
    "우리 채용 규모에 AI 면접이 맞는지 무료 상담으로 확인하세요. 도입 비용과 준비 기간, 실제 검증 리포트 예시까지 함께 안내드립니다.",
  alternates: { canonical: "/apply" },
  openGraph: {
    title: "무료 신청 · AI면접 | AI 면접 채용 검증",
    description: "AI 면접으로 지원자를 자동 검증하고, 채용팀에 검증된 핵심 인재 리포트를 전달받으세요.",
    url: "/apply",
    images: [{ url: "/og-home.png", width: 1200, height: 630 }],
  },
};
export function generateMetadata() {
  return buildPageMetadata("/apply", FALLBACK_METADATA);
}

// 로고별 시각 크기 보정 — 기준은 NEXON. 보정 배수는 app/globals.css의 --logo-* 주석 참고
// nexon.svg·hyundai-autoever.svg·paymint.webp는 배경이 투명해 랜딩(흰 배경)·이 페이지(-t 세트) 양쪽에 같은 파일을 쓴다
// w·h = 파일 원본 크기(SVG는 viewBox). 이미지가 오기 전에도 가로 폭이 정해지게 width·height로 넘긴다 —
// 크기 없이 시작하면 아이폰이 로고 폭 0으로 마퀴 이동 거리를 잡아 첫 방문 때 로고 줄이 비었다(12/9)
const APPLY_LOGOS: { src: string; alt: string; w: number; h: number; className?: string }[] = [
  { src: "/logos/nexon.svg", alt: "NEXON", w: 238, h: 76 },
  { src: "/logos/neople.webp", alt: "Neople", w: 743, h: 200, className: "logo-neople" },
  { src: "/logos/hyundai-autoever.svg", alt: "Hyundai AutoEver", w: 971, h: 285, className: "logo-autoever" },
  { src: "/logos/woongjin-t.webp", alt: "Woongjin", w: 225, h: 128, className: "logo-woongjin" },
  { src: "/logos/skonec-t.webp", alt: "SKONEC entertainment", w: 284, h: 88, className: "logo-skonec" },
  { src: "/logos/markany-t.webp", alt: "MarkAny", w: 216, h: 78, className: "logo-markany" },
  { src: "/logos/paymint.webp", alt: "paymint", w: 480, h: 106, className: "logo-paymint" },
];

// 신뢰 로고 마퀴 — 데스크톱(인트로 안)·모바일(폼 아래) 두 곳에서 재사용
function ApplyPartners() {
  return (
    <>
      <p className="apply-partners-label">이미 500개 이상의 기업이 Supercoder와 함께하고 있습니다</p>
      <div className="apply-marquee">
        <div className="apply-marquee-track">
          {/* 세트마다 따로 움직인다(.apply-marquee-set) — 긴 띠 하나를 통째로 움직이면 아이폰(WebKit)이 띠를 조각(타일)으로
              나눠 그리다 일부를 빠뜨려 로고 줄이 비었다(12/9). 한 세트(약 1,045px)는 조각으로 나뉘지 않는 크기.
              2세트 — 한 세트가 마퀴 칸(최대 540px)보다 넓어 2세트면 이음매 없이 돈다 */}
          {Array.from({ length: 2 }).map((_, b) => (
            <div key={b} className="apply-marquee-set" aria-hidden={b === 0 ? undefined : true}>
              {APPLY_LOGOS.map((l, i) => (
                <img key={i} src={l.src} alt={b === 0 ? l.alt : ""} width={l.w} height={l.h} className={l.className} />
              ))}
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

export default function ApplyPage() {
  return (
    <section className="apply">
      <div className="wrap">
        <div className="apply-grid">
          <div className="apply-intro">
            {/* 제목: 데스크톱은 긴 문구, 모바일은 짧게 */}
            <h1>
              <span className="apply-h1-d">AI 면접 도입,<br />우리 회사에 맞게 시작하세요</span>
              <span className="apply-h1-m">AI 면접 도입 문의</span>
            </h1>
            <p>채용 규모와 프로세스에 맞는 AI 면접 활용 방안을 안내해드립니다.</p>
            {/* 체크 포인트 6개(2단) — 서비스덱 p8~11 근거. 모바일에선 숨김 */}
            <ul className="apply-points">
              <li><i className="fa-solid fa-circle-check"></i> 역량 모델 기반 질문 자동 설계</li>
              <li><i className="fa-solid fa-circle-check"></i> 24시간 화상·음성 AI 인터뷰</li>
              <li><i className="fa-solid fa-circle-check"></i> 역량별 점수·근거 분석 리포트</li>
              <li><i className="fa-solid fa-circle-check"></i> 지원자 역량 레이더 비교</li>
              <li><i className="fa-solid fa-circle-check"></i> 이력서·1차 면접 자동화</li>
              <li><i className="fa-solid fa-circle-check"></i> 검증된 핵심 후보만 선별</li>
            </ul>
            {/* 데스크톱: 로고를 인트로 안에 유지 */}
            <div className="apply-partners apply-partners--desktop">
              <ApplyPartners />
            </div>
          </div>
          <div className="apply-formcol">
            <ApplyForm />
          </div>
          {/* 모바일: 로고를 폼 아래로 */}
          <div className="apply-partners apply-partners--mobile">
            <ApplyPartners />
          </div>
        </div>
      </div>
    </section>
  );
}
