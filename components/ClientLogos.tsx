// 도입사 로고 마퀴 — 홈·AI 면접·AI 활용 역량평가 페이지 공용(SSOT, AI 활용 역량평가는 11/26 추가). 문구가 회사 단위라 두 제품 페이지 모두에 맞다. 스타일은 app/landing.css(.herostrip·.marquee-track).
// 로고별 시각 크기 보정 — 기준은 NEXON. 보정값 산출 근거는 app/globals.css의 --logo-* 주석 참고
const LOGOS: { src: string; alt: string; className?: string }[] = [
  { src: "/logos/nexon.svg", alt: "NEXON" },
  { src: "/logos/hyundai-autoever.svg", alt: "Hyundai AutoEver", className: "logo-autoever" },
  { src: "/logos/woongjin.webp", alt: "Woongjin", className: "logo-woongjin" },
  { src: "/logos/skonec.webp", alt: "SKONEC entertainment", className: "logo-skonec" },
  { src: "/logos/markany.webp", alt: "MarkAny", className: "logo-markany" },
  { src: "/logos/paymint.webp", alt: "paymint", className: "logo-paymint" },
];

export default function ClientLogos() {
  return (
    <div className="herostrip" id="clients">
      {/* 라벨만 .wrap으로 감싼다 — 마퀴는 화면 끝까지 흘러야 하므로 밖에 둔다 */}
      <div className="wrap">
        <p className="hs-label">이미 500개 이상의 기업이 Supercoder와 함께하고 있습니다</p>
      </div>
      <div className="marquee">
        <div className="marquee-track">
          {/* 4세트 — 데스크톱 한 세트(1,310px)×2가 넓은 화면(2,620px)까지 덮는다. 6세트(모바일 약 5,200px)는
              아이폰(WebKit)이 너무 긴 움직이는 띠를 그리지 못할 수 있어 줄였다(12/9, 도입 문의 마퀴에서 로고 줄이 통째로 빔) */}
          {Array.from({ length: 4 }).map((_, block) =>
            // 반복 블록 로고에도 alt를 채운다(SEO 진단 alt 누락 대응) — 중복 낭독은 aria-hidden으로 차단
            LOGOS.map((l, i) => (
              <img
                key={`${block}-${i}`}
                src={l.src}
                alt={l.alt}
                className={l.className}
                aria-hidden={block === 0 ? undefined : true}
              />
            ))
          )}
        </div>
      </div>
    </div>
  );
}
