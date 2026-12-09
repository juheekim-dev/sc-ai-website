import type { Metadata } from "next";
import "./globals.css";
import "./pretendard.css"; // Pretendard Variable dynamic subset — CSS는 번들, woff2 청크만 jsdelivr
import "./fontawesome.css"; // Font Awesome 6 Free 서브셋 — 사용 아이콘만, 폰트는 /fonts 자체 호스팅
import SiteHeader from "@/components/SiteHeader";
import EventBanner from "@/components/EventBanner";
import EventPopup from "@/components/EventPopup";
import SiteFooter from "@/components/SiteFooter";
import Analytics from "@/components/Analytics";
import UtmCapture from "@/components/UtmCapture";
import PageViewCounter from "@/components/PageViewCounter";
import { Analytics as VercelAnalytics } from "@vercel/analytics/next";
import { getSiteTags, gtmBootstrapJs, gtagConfigJs } from "@/lib/siteTags";
import { CONSENT_DEFAULT_JS } from "@/lib/consent";

const SITE_URL = "https://www.supercoder.co";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    // 사이트 이름은 'AI면접' 그대로 둔다(11/30 결정 — 검색으로 들어오는 사람은 'AI 면접'으로 찾는다. 브랜드 슈퍼코더는 아직 덜 알려짐). 2제품 개편으로 설명만 AI 활용 역량평가까지.
    default: "AI면접 · AI 면접·AI 활용 역량평가로 검증된 인재만 | 채용 검증 솔루션",
    template: "%s · AI면접",
  },
  description:
    "AI 면접이 1차 면접을 대신하고, AI 활용 역량평가가 실제 과제로 실무 역량을 확인합니다. 채용팀은 검증된 핵심 후보만 만납니다. 가짜 이력서·과장 스펙을 걸러내는 채용 검증 솔루션 AI면접.",
  applicationName: "AI면접",
  verification: {
    google: "cENYN-zUA2ecZGbCMZ8HIaWgnx5AfBaN2-XPVHJhaaQ",
    other: {
      "naver-site-verification": "1e951223dfcb033f79a5a7857b56709cf990c5f7",
    },
  },
  icons: {
    icon: [
      { url: "/favicon.ico?v=2", sizes: "any" },
      { url: "/favicon.svg?v=2", type: "image/svg+xml" },
    ],
    apple: "/apple-touch-icon.png",
  },
  openGraph: {
    type: "website",
    siteName: "AI면접",
    locale: "ko_KR",
    url: SITE_URL,
    title: "AI 면접·AI 활용 역량평가로 검증된 인재만 만나세요 · AI면접",
    description: "AI 면접과 AI 활용 역량평가로 지원자를 먼저 검증하고, 채용팀은 핵심 후보만 만납니다.",
    images: [{ url: "/og-home.png", width: 1200, height: 630 }], // 공유 썸네일 — 원본 _docs/홈페이지 개편/OG이미지(og.html·make.sh)
  },
  // twitter는 카드 종류만 둔다 — 제목·설명·이미지를 여기 고정하면 twitter를 따로 정하지 않은 페이지(블로그 글 등 54곳)가
  // 전부 이 사이트 기본 문구를 물려받아, twitter:title을 쓰는 검색엔진에 모든 글이 같은 제목으로 보였다(2026-12-09).
  // 비워 두면 Next.js가 각 페이지의 openGraph 제목·설명·이미지로 채운다.
  twitter: {
    card: "summary_large_image",
  },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Google 태그는 서버에서 <head>에 직접 심는다 — 하이드레이션·Supabase 왕복을 기다리면
  // GA4 첫 히트가 4초 뒤에나 나가 조기 이탈 방문자가 통째로 누락된다(lib/siteTags.ts 주석 참고).
  const tags = await getSiteTags();
  const useGoogleTags = !!(tags.gaId || tags.gtmId);

  return (
    <html lang="ko" translate="no">
      <head>
        {/* 한국어 전용 사이트 — 브라우저 자동번역이 원문을 오역(예: '비용 절감'→'미안해요')하는 것을 방지 */}
        <meta name="google" content="notranslate" />
        {/* Pretendard woff2 청크는 2026-08-27부터 자체 호스팅(public/fonts/pretendard/) —
            같은 오리진이라 페이지 연결을 그대로 쓰고, jsdelivr preconnect는 더 이상 필요 없다. */}
        {useGoogleTags && (
          <>
            {/* 태그 호스트에 미리 붙어 gtag.js 다운로드 지연을 줄인다 */}
            <link rel="preconnect" href="https://www.googletagmanager.com" />
            {/* 동의 기본값은 gtm.js·gtag('config')보다 반드시 먼저 dataLayer에 들어가야 한다 */}
            <script dangerouslySetInnerHTML={{ __html: CONSENT_DEFAULT_JS }} />
          </>
        )}
        {tags.gtmId && (
          <script dangerouslySetInnerHTML={{ __html: gtmBootstrapJs(tags.gtmId) }} />
        )}
        {tags.gaId && (
          <>
            <script async src={`https://www.googletagmanager.com/gtag/js?id=${tags.gaId}`} />
            <script dangerouslySetInnerHTML={{ __html: gtagConfigJs(tags.gaId) }} />
          </>
        )}
      </head>
      <body>
        {/* 이벤트 공지 스트립 — 헤더(sticky) 위 문서 흐름. 모집 마감 시 스스로 사라진다 */}
        <EventBanner />
        <SiteHeader />
        {children}
        <SiteFooter />
        {/* 이벤트 센터 팝업 — 홈("/") 첫 진입 시 1회. 모집 마감 시 스스로 사라진다 */}
        <EventPopup />
        {/* FAQ 챗봇(오른쪽 아래 말풍선)은 11/26 사이트 전체에서 내렸다 — 다시 켜려면 components/Chatbot.tsx를 여기 마운트 */}
        {/* 어드민이 ID 대신 전체 스니펫을 붙여넣은 경우에만 클라이언트에서 주입한다 */}
        <Analytics gaRaw={tags.gaRaw} gtmRaw={tags.gtmRaw} consentInjected={useGoogleTags} />
        <VercelAnalytics />
        <UtmCapture />
        <PageViewCounter />
      </body>
    </html>
  );
}
