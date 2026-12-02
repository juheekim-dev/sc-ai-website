"use client";

import { useState } from "react";

// 소개서 미리보기 캐러셀 — 에이치닷 '소개서 받기'처럼 좌측에 표지·주요 페이지를 넘겨보게.
// 이미지는 서비스덱(2026-12 AI 면접·AI 활용 역량평가 소개서, 27장)에서 뽑은 public/brochure-preview/*.webp.
const SLIDES = [
  { src: "/brochure-preview/deck-01-cover.webp", alt: "AI 면접 · AI 활용 역량평가 서비스 소개서 표지" },
  { src: "/brochure-preview/deck-02-products.webp", alt: "검증 단계에 맞춘 두 가지 AI 제품" },
  { src: "/brochure-preview/deck-03-flow.webp", alt: "두 제품을 함께 쓰면 대면 면접에는 핵심 후보만 남는 흐름" },
  { src: "/brochure-preview/deck-04-interview-report.webp", alt: "AI 면접 리포트 예시" },
  { src: "/brochure-preview/deck-05-assessment-report.webp", alt: "AI 활용 역량평가 리포트와 검토 예시" },
  { src: "/brochure-preview/deck-06-integrity.webp", alt: "두 제품 공통 응시 환경 확인과 기록" },
];

export default function BrochurePreview() {
  const [i, setI] = useState(0);
  const n = SLIDES.length;
  const go = (d: number) => setI((p) => (p + d + n) % n);

  return (
    <div className="bpreview">
      <div className="bpreview-stage">
        {SLIDES.map((s, d) => (
          <img key={s.src} src={s.src} alt={d === i ? s.alt : ""} className={`bpreview-img${d === i ? " on" : ""}`} loading={d === 0 ? "eager" : "lazy"} aria-hidden={d === i ? undefined : true} />
        ))}
      </div>
      {/* 화살표는 그림 밖(점 줄 양옆) — 그림 위에 두면 표지 제목 등 슬라이드 글자를 가린다(2026-12-01) */}
      <div className="bpreview-nav">
        <button type="button" className="bpreview-arrow" onClick={() => go(-1)} aria-label="이전 페이지">
          <i className="fa-solid fa-chevron-left"></i>
        </button>
        <div className="bpreview-dots" role="tablist" aria-label="소개서 페이지">
          {SLIDES.map((_, d) => (
            <button key={d} type="button" className={`bpreview-dot${d === i ? " on" : ""}`} onClick={() => setI(d)} aria-label={`${d + 1}페이지 보기`} aria-selected={d === i} role="tab" />
          ))}
        </div>
        <button type="button" className="bpreview-arrow" onClick={() => go(1)} aria-label="다음 페이지">
          <i className="fa-solid fa-chevron-right"></i>
        </button>
      </div>
    </div>
  );
}
