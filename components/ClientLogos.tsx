// 도입사 로고 마퀴 — 홈·AI 면접·AI 활용 역량평가 페이지 공용(SSOT, AI 활용 역량평가는 11/26 추가). 문구가 회사 단위라 두 제품 페이지 모두에 맞다. 스타일은 app/landing.css(.herostrip·.marquee-track).
// 로고별 시각 크기 보정 — 기준은 NEXON. 보정값 산출 근거는 app/globals.css의 --logo-* 주석 참고
// w·h = 파일 원본 크기(SVG는 viewBox). 이미지가 오기 전에도 가로 폭이 정해지게 width·height로 넘긴다 —
// 크기 없이 시작하면 아이폰이 로고 폭 0으로 마퀴 이동 거리를 잡아 첫 방문 때 로고 줄이 비었다(12/9)
const LOGOS: { src: string; alt: string; w: number; h: number; className?: string }[] = [
  { src: "/logos/nexon.svg", alt: "NEXON", w: 238, h: 76 },
  { src: "/logos/neople.webp", alt: "Neople", w: 515, h: 280, className: "logo-neople" },
  { src: "/logos/hyundai-autoever.svg", alt: "Hyundai AutoEver", w: 971, h: 285, className: "logo-autoever" },
  { src: "/logos/woongjin.webp", alt: "Woongjin", w: 225, h: 128, className: "logo-woongjin" },
  { src: "/logos/skonec.webp", alt: "SKONEC entertainment", w: 284, h: 88, className: "logo-skonec" },
  { src: "/logos/markany.webp", alt: "MarkAny", w: 216, h: 78, className: "logo-markany" },
  { src: "/logos/paymint.webp", alt: "paymint", w: 480, h: 106, className: "logo-paymint" },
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
          {/* 세트마다 따로 움직인다(.marquee-set) — 긴 띠 하나를 통째로 움직이면 아이폰(WebKit)이 띠를 조각(타일)으로
              나눠 그리다 일부를 빠뜨려 로고 줄이 비었다(12/9, 도입 문의 마퀴). 모바일 한 세트(약 870px)는 조각으로 나뉘지 않는 크기.
              3세트 — 데스크톱 한 세트(1,450px)×2가 넓은 화면(2,900px)까지 덮는다 */}
          {Array.from({ length: 3 }).map((_, block) => (
            // 반복 블록 로고에도 alt를 채운다(SEO 진단 alt 누락 대응) — 중복 낭독은 aria-hidden으로 차단
            <div key={block} className="marquee-set" aria-hidden={block === 0 ? undefined : true}>
              {LOGOS.map((l, i) => (
                <img key={i} src={l.src} alt={l.alt} width={l.w} height={l.h} className={l.className} />
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
