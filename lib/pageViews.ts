import { createClient } from "@supabase/supabase-js";

// 서버 전용: 전 페이지 서버측 조회수(page_views) 집계.
// 쿠키 동의와 무관하게 경로별 카운터만 올린 값이라, GA4가 놓치는 방문자도 포함된다.
// ⚠️ 이 값을 GA4 조회수로 나눠 "포착률"로 쓰지 말 것 — 세는 규칙이 달라 그날 탐색 패턴에 따라
// 널뛴다(2026-08-25 점검: 8/22 96% ↔ 8/24 39%인데 둘 다 태그는 정상이었다).
// 포착률 판정은 사람 수 기준(lib/vercelViews.ts)으로 한다. 이 값은 '실제 방문 규모'로만 읽는다.
// 테이블(add-page-views.sql)이 없으면 조용히 비활성 처리한다 — 리포트는 계속 발송된다.
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

// label: 메일에 보여줄 사람이 읽는 이름(홈, 블로그 · 글 제목 등). 경로를 못 알아보면 경로 그대로.
export type PathCount = { name: string; count: number; label?: string };
export type DayCount = { date: string; count: number };
// 쿠키 동의 상태별 조회수 — 미클릭(none)과 거부(denied)는 GA4에서 똑같이 사라지므로 여기서만 구분된다.
export type ConsentSplit = { none: number; denied: number; granted: number; unknown: number };
export type ServerPageViews = {
  available: boolean;   // page_views 조회 성공 여부
  total: number;        // 어제(KST) 전체 조회수
  paths: number;        // 조회된 서로 다른 경로 수
  top: PathCount[];     // 상위 경로
  prevTotal: number | null; // 그제 전체 조회수(전일 대비용)
  consent: ConsentSplit;    // 동의 상태별 분해
  hasConsentDim: boolean;   // consent 차원 사용 가능 여부(마이그레이션 적용 후 true)
  series: DayCount[];       // 어제까지 최근 14일 일별 조회수(오래된 날 → 어제). 메일 추이 그래프·7일 평균용
};

const EMPTY: ServerPageViews = {
  available: false, total: 0, paths: 0, top: [], prevTotal: null,
  consent: { none: 0, denied: 0, granted: 0, unknown: 0 }, hasConsentDim: false, series: [],
};

const SERIES_DAYS = 14;

// 경로 → 메일에 보여줄 이름. 블로그 글은 제목을 붙인다(titles: slug·id → 제목).
const STATIC_NAMES: Record<string, string> = {
  "/": "홈",
  "/ai-interview": "AI 면접",
  "/ai-assessment": "AI 활용 역량평가",
  "/apply": "도입 문의",
  "/brochure": "서비스소개서",
  "/blog": "블로그 목록",
  "/event": "이벤트 목록",
  "/update": "업데이트",
  "/privacy": "개인정보처리방침",
  "/terms": "이용약관(기업)",
  "/terms-applicant": "이용약관(지원자)",
};
function pathLabel(path: string, titles: Map<string, string>): string {
  if (STATIC_NAMES[path]) return STATIC_NAMES[path];
  const blog = path.match(/^\/blog\/([^/]+)$/);
  if (blog) return `블로그 · ${titles.get(decodeURIComponent(blog[1])) ?? decodeURIComponent(blog[1])}`;
  if (path.startsWith("/event/")) return path.includes("/apply") ? "이벤트 · 지원서" : path.includes("/jobs/") ? "이벤트 · 직무 상세" : "이벤트 상세";
  if (path.startsWith("/update/")) return "업데이트 글";
  return path;
}

// KST 기준 n일 전 날짜(YYYY-MM-DD)
function kstDate(daysAgo: number): string {
  const d = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Seoul" }));
  d.setDate(d.getDate() - daysAgo);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export async function getServerPageViewsYesterday(limit = 5): Promise<ServerPageViews> {
  if (!SUPABASE_URL || !SERVICE_KEY) return EMPTY;
  const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

  const yday = kstDate(1);
  const dby = kstDate(2);

  // consent 차원은 마이그레이션(add-page-views-consent.sql) 적용 후에만 존재 → 실패 시 경로만으로 재조회
  let rows: { path: string; count: number; consent?: string }[] = [];
  let hasConsentDim = true;
  const withConsent = await admin.from("page_views").select("path,count,consent").eq("view_date", yday);
  if (withConsent.error) {
    hasConsentDim = false;
    const plain = await admin.from("page_views").select("path,count").eq("view_date", yday);
    if (plain.error) {
      // 테이블 미생성(42P01/PGRST205) 등 — 이 지표만 비활성
      console.warn("page_views unavailable:", plain.error.message);
      return EMPTY;
    }
    rows = (plain.data ?? []) as typeof rows;
  } else {
    rows = (withConsent.data ?? []) as typeof rows;
  }

  const d = await admin.from("page_views").select("count").eq("view_date", dby);

  const total = rows.reduce((a, r) => a + (r.count ?? 0), 0);

  // 같은 경로가 동의 상태별로 여러 행이므로 경로 기준으로 합산한 뒤 상위를 뽑는다
  const byPath = new Map<string, number>();
  for (const r of rows) byPath.set(r.path, (byPath.get(r.path) ?? 0) + (r.count ?? 0));
  const top: PathCount[] = [...byPath.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([name, count]) => ({ name, count }));

  const consent: ConsentSplit = { none: 0, denied: 0, granted: 0, unknown: 0 };
  for (const r of rows) {
    const k = (r.consent ?? "unknown") as keyof ConsentSplit;
    if (k in consent) consent[k] += r.count ?? 0;
    else consent.unknown += r.count ?? 0;
  }

  const prevTotal = d.error ? null : (d.data ?? []).reduce((a, r) => a + (r.count ?? 0), 0);

  // 상위 경로에 이름 붙이기 — 블로그 글 제목은 posts에서(공개 글 수십 건이라 한 번에 읽는다)
  const titles = new Map<string, string>();
  if (top.some((t) => t.name.startsWith("/blog/"))) {
    const posts = await admin.from("posts").select("id,slug,title");
    for (const p of (posts.data ?? []) as { id: string; slug: string | null; title: string }[]) {
      titles.set(String(p.id), p.title);
      if (p.slug) titles.set(p.slug, p.title);
    }
  }
  for (const t of top) t.label = pathLabel(t.name, titles);

  // 최근 14일 일별 합계 — 하루 수백 행(경로×동의 상태)이라 PostgREST 1,000행 제한을 넘으므로 나눠 읽는다
  const byDay = new Map<string, number>();
  const from = kstDate(SERIES_DAYS);
  for (let offset = 0; offset < 20000; offset += 1000) {
    const r = await admin.from("page_views").select("view_date,count").gte("view_date", from).lte("view_date", yday)
      .order("view_date").range(offset, offset + 999);
    if (r.error) break;
    const chunk = (r.data ?? []) as { view_date: string; count: number }[];
    for (const row of chunk) byDay.set(row.view_date, (byDay.get(row.view_date) ?? 0) + (row.count ?? 0));
    if (chunk.length < 1000) break;
  }
  const series: DayCount[] = [];
  for (let i = SERIES_DAYS; i >= 1; i--) {
    const date = kstDate(i);
    series.push({ date, count: byDay.get(date) ?? 0 });
  }

  return { available: true, total, paths: byPath.size, top, prevTotal, consent, hasConsentDim, series };
}
