import { ImageResponse } from "next/og";

// 일일 애널리틱스 메일의 '최근 14일 페이지 조회' 꺾은선 그림(PNG).
// 메일 프로그램(Gmail 등)은 SVG·스크립트를 그리지 못해서, 사이트가 그림으로 만들어 <img>로 넣는다.
// 숫자는 주소(?v=)로 받는다 — 조회수 합계뿐이라 공개돼도 문제없고, DB를 다시 읽지 않아 가볍다.
//   /api/report-chart?v=233,207,...,631&end=2026-12-01
// 같은 주소는 같은 그림이라 오래 캐시한다(메일을 다시 열어도 다시 그리지 않음).

const W = 1080; // 메일에서 516px(휴대폰은 약 280px)로 줄여 보여 준다
const H = 260;
// 그림에는 선과 마지막 점만 그린다(2026-12-03). 축 글자를 그림에 넣으면 휴대폰에서 6px쯤으로 줄어
// 메일 숫자와 크기가 따로 놀아서, 날짜·평균·최고값은 메일 본문 글자로 뺐다(lib/reportEmail.ts).
const PLOT = { left: 12, right: W - 14, top: 16, bottom: H - 16 };
const BLUE = "#2E6CF0";
const BASE = "#E6EBF4";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const values = (url.searchParams.get("v") ?? "")
    .split(",")
    .map((x) => Math.round(Number(x)))
    .filter((x) => Number.isFinite(x) && x >= 0 && x < 1e7)
    .slice(-31);
  // end는 그림에 쓰지 않지만 메일 주소 형식을 지키려고 그대로 검사한다(같은 날짜·값이면 같은 그림 → 캐시)
  const endParam = url.searchParams.get("end") ?? "";
  if (values.length < 2 || !/^\d{4}-\d{2}-\d{2}$/.test(endParam)) {
    return new Response("bad request", { status: 400 });
  }

  const n = values.length;
  const top = Math.max(...values, 1);
  const x = (i: number) => PLOT.left + (i * (PLOT.right - PLOT.left)) / (n - 1);
  const y = (v: number) => PLOT.bottom - (v / top) * (PLOT.bottom - PLOT.top);
  const path = values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");

  return new ImageResponse(
    (
      <div style={{ width: W, height: H, display: "flex", background: "#FFFFFF" }}>
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
          <line x1={0} x2={W} y1={H - 2} y2={H - 2} stroke={BASE} strokeWidth={3} />
          <path d={path} fill="none" stroke={BLUE} strokeWidth={5} strokeLinejoin="round" strokeLinecap="round" />
          <circle cx={x(n - 1)} cy={y(values[n - 1])} r={10} fill="#FFFFFF" stroke={BLUE} strokeWidth={5} />
        </svg>
      </div>
    ),
    { width: W, height: H, headers: { "Cache-Control": "public, max-age=31536000, immutable" } }
  );
}
