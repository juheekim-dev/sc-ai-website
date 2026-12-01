// 모바일 모션 속도 — 단일 출처(2026-12-01 "리뉴얼을 모바일에서 볼 때 모션 때문에 느리다" 피드백).
// 데스크톱은 11/26 "천천히" 피드백으로 맞춘 속도를 그대로 두고, 모바일(폭 760px 이하)에서만 빠르게 한다.
// CSS 쪽(등장 모션 지연·길이)은 app/landing.css 의 같은 폭 미디어쿼리(@media(max-width:760px))가 맡는다.

export const MOBILE_MOTION_MQ = "(max-width: 760px)";

/** 모바일 폭인지(클라이언트에서만 의미 있음 — 서버에서는 false) */
export function isMobileMotion(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia(MOBILE_MOTION_MQ).matches;
}

/**
 * 데모 타이밍(ms). 모바일이면 글자 써지는 간격·단계 사이 쉼을 절반으로 줄인다.
 * 다 써진 뒤 읽으라고 멈춰 두는 시간(2초 이상)은 그대로 둔다 — 줄이면 읽기 전에 사라진다.
 */
export function fastMs(ms: number): number {
  return isMobileMotion() && ms < 2000 ? Math.max(8, Math.round(ms * 0.5)) : ms;
}

/**
 * 화면 진입 판정 비율. 모바일은 화면이 좁아 그림·카드 목록이 세로로 길어지는데,
 * 30~40%가 들어와야 시작하면 그동안 빈 칸(첫 장면)을 보며 스크롤하게 된다. 조금만 보여도 바로 시작한다.
 */
export function inViewThreshold(t: number): number {
  return isMobileMotion() ? Math.min(t, 0.12) : t;
}
