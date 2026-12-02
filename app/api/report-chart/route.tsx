import { ImageResponse } from "next/og";

// 일일 애널리틱스 메일의 '최근 14일 페이지 조회' 꺾은선 그림(PNG).
// 메일 프로그램(Gmail 등)은 SVG·스크립트를 그리지 못해서, 사이트가 그림으로 만들어 <img>로 넣는다.
// 숫자는 주소(?v=)로 받는다 — 조회수 합계뿐이라 공개돼도 문제없고, DB를 다시 읽지 않아 가볍다.
//   /api/report-chart?v=233,207,...,631&end=2026-12-01
// 같은 주소는 같은 그림이라 오래 캐시한다(메일을 다시 열어도 다시 그리지 않음).

const W = 1080; // 메일에서 540px로 줄여 보여 준다(레티나 2배)
const H = 280;
const PLOT = { left: 8, right: 1000, top: 28, bottom: 228 };
const BLUE = "#2E6CF0";
const GRID = "#E6EBF4";
const LABEL = "#8A93A6";

// 눈금 최댓값: 1·2·2.5·5 × 10^k 단위로 4칸이 데이터를 덮게
function niceMax(max: number): { top: number; step: number } {
  if (max <= 0) return { top: 4, step: 1 };
  const raw = max / 4;
  const pow = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw) ?? 10 * pow;
  return { top: step * 4, step };
}

function md(date: Date) {
  return `${date.getUTCMonth() + 1}/${date.getUTCDate()}`;
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const values = (url.searchParams.get("v") ?? "")
    .split(",")
    .map((x) => Math.round(Number(x)))
    .filter((x) => Number.isFinite(x) && x >= 0 && x < 1e7)
    .slice(-31);
  const endParam = url.searchParams.get("end") ?? "";
  const end = /^\d{4}-\d{2}-\d{2}$/.test(endParam) ? new Date(`${endParam}T00:00:00Z`) : null;
  if (values.length < 2 || !end || Number.isNaN(end.getTime())) {
    return new Response("bad request", { status: 400 });
  }

  const n = values.length;
  const { top, step } = niceMax(Math.max(...values));
  const x = (i: number) => PLOT.left + (i * (PLOT.right - PLOT.left)) / (n - 1);
  const y = (v: number) => PLOT.bottom - (v / top) * (PLOT.bottom - PLOT.top);
  const path = values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const ticks = [0, 1, 2, 3, 4].map((k) => k * step);

  // x축 날짜: 처음 · 가운데 · 마지막
  const dateAt = (i: number) => {
    const d = new Date(end);
    d.setUTCDate(d.getUTCDate() - (n - 1 - i));
    return md(d);
  };
  const xLabels = [0, Math.floor((n - 1) / 2), n - 1];
  // 그림 글꼴(기본 내장)은 한글이 없어 '천' 대신 k
  const fmt = (v: number) => (v >= 1000 ? `${Math.round(v / 100) / 10}k` : String(v));

  const lx = x(n - 1);
  const ly = y(values[n - 1]);

  return new ImageResponse(
    (
      <div style={{ width: W, height: H, display: "flex", position: "relative", background: "#FFFFFF" }}>
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0 }}>
          {ticks.map((t) => (
            <line key={t} x1={0} x2={PLOT.right + 16} y1={y(t)} y2={y(t)} stroke={GRID} strokeWidth={2} />
          ))}
          <path d={path} fill="none" stroke={BLUE} strokeWidth={4} strokeLinejoin="round" strokeLinecap="round" />
          <circle cx={lx} cy={ly} r={10} fill="#FFFFFF" stroke={BLUE} strokeWidth={4} />
        </svg>
        {ticks.map((t) => (
          <div
            key={`t${t}`}
            style={{ position: "absolute", right: 0, top: y(t) - 14, width: 60, display: "flex", justifyContent: "flex-end", fontSize: 22, color: LABEL }}
          >
            {fmt(t)}
          </div>
        ))}
        {xLabels.map((i, k) => (
          <div
            key={`x${i}`}
            style={{
              position: "absolute",
              top: PLOT.bottom + 14,
              left: k === 0 ? x(i) : k === 2 ? x(i) - 120 : x(i) - 60,
              width: 120,
              display: "flex",
              justifyContent: k === 0 ? "flex-start" : k === 2 ? "flex-end" : "center",
              fontSize: 22,
              color: LABEL,
            }}
          >
            {dateAt(i)}
          </div>
        ))}
        <div
          style={{ position: "absolute", left: lx - 220, top: Math.max(0, ly - 46), width: 200, display: "flex", justifyContent: "flex-end", fontSize: 24, fontWeight: 600, color: "#2144A5" }}
        >
          {values[n - 1].toLocaleString("en-US")}
        </div>
      </div>
    ),
    { width: W, height: H, headers: { "Cache-Control": "public, max-age=31536000, immutable" } }
  );
}
