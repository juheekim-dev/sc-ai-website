import { captureRate, fmtDuration, type DailyReport, type NameCount } from "@/lib/ga";

// 일일 애널리틱스 메일 본문(2026-12-02 개편).
// 시안: _docs/애널리틱스/일일애널리틱스_구성_시안.html
//
// 구성(위→아래): 제목·미리보기 줄 → 한 줄 결론 → 숫자 3개 + 14일 추이 그림 → 확인할 것
//   → 유입 경로·많이 본 페이지 5위 → 한 줄 요약 → 데이터 상태 한 줄·버튼.
// 큰 숫자 3개는 모두 실측이다 — 방문자(Vercel), 페이지 조회(서버 집계 page_views), 리드(DB).
// GA4는 차단·조기 이탈로 방문자를 놓치므로 유입 경로·기기·국가·클릭·머문 시간에만 쓴다.
//
// 메일 프로그램 호환: 레이아웃은 표(table) + 인라인 스타일만. SVG·flex·외부 CSS를 쓰지 않는다.
// 굵기는 600까지만(볼드는 한글 획이 뭉친다), 큰 숫자는 400.
//
// 모바일 정리(2026-12-03, 시안 _docs/애널리틱스/일일애널리틱스_모바일_레이아웃_시안.html):
//   숫자 3개는 3칸 그대로 두되 24px·보조 줄 한 줄, 추이 그림은 선만 그리고 제목·평균·최고값·날짜는
//   메일 글자로(그림 속 글자는 휴대폰에서 6px쯤으로 줄어 숫자와 크기가 따로 놀았다).
//   유입 경로·많이 본 페이지는 2열 → 1열로 쌓고 숫자 옆에 전체 대비 비율(%)을 붙인다.

const C = {
  ink: "#141C2E",
  ink2: "#4C5870",
  muted: "#6D7689",
  line: "#E2E8F5",
  ground: "#EEF1F7",
  blue: "#2E6CF0",
  blueD: "#2144A5",
  head: "#0B1830",
  red: "#C62828",
  track: "#EDF1F9",
};
const FONT = `Pretendard,-apple-system,BlinkMacSystemFont,'Apple SD Gothic Neo','Malgun Gothic',sans-serif`;

const GA_HOME = "https://analytics.google.com/analytics/web/#/p543685790/reports/reportinghub";
const GA_CLEAN = "https://analytics.google.com/analytics/web/#/analysis/a197816586p543685790/edit/cE1Zwzq1Q0yGbaQRGvC28g";

// '확인할 것' 경보 기준
const LEAD_ZERO_ALERT_DAYS = 5; // 3일로 잡으면 지난 60일간 거의 매주 떴다(2026-12-02 확인: 3일+ 8번, 5일+ 3번)
const VIEWS_DROP_RATIO = 0.3; // 주말은 평균의 40~50%까지 내려가서, 그보다 낮을 때만

const CHANNEL_NAMES: Record<string, string> = {
  "Organic Search": "검색",
  Direct: "직접 방문",
  Referral: "다른 사이트 링크",
  "Organic Social": "SNS",
  Email: "메일",
  "AI Assistant": "AI 검색(ChatGPT 등)",
  "Paid Search": "검색 광고",
  "Paid Social": "SNS 광고",
  Display: "디스플레이 광고",
  "Organic Video": "동영상",
  "Cross-network": "광고(여러 채널)",
  Unassigned: "알 수 없음",
};
const DEVICE_NAMES: Record<string, string> = { desktop: "데스크톱", mobile: "모바일", tablet: "태블릿" };
const COUNTRY_NAMES: Record<string, string> = {
  "South Korea": "한국",
  "United States": "미국",
  Japan: "일본",
  China: "중국",
  Vietnam: "베트남",
  "(not set)": "알 수 없음",
};
const CLICK_NAMES: Record<string, string> = {
  login_click: "로그인",
  launch_popup_click: "출시 팝업",
  event_popup_click: "이벤트 팝업",
  event_banner_click: "이벤트 배너",
  share_click: "공유",
};

function esc(s: string) {
  return s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c] || c));
}
const num = (n: number) => n.toLocaleString("ko-KR");
const clip = (s: string, max: number) => (s.length > max ? s.slice(0, max - 1) + "…" : s);
function pct(cur: number, base: number | null | undefined): number | null {
  if (base === null || base === undefined || base <= 0) return null;
  return Math.round(((cur - base) / base) * 100);
}
function deltaText(d: number | null): string {
  if (d === null) return "";
  return d > 0 ? `▲${d}%` : d < 0 ? `▼${Math.abs(d)}%` : "0%";
}
function deltaHtml(d: number | null): string {
  if (d === null) return "";
  const color = d > 0 ? C.blueD : C.muted;
  return `<span style="color:${color};font-weight:600">${deltaText(d)}</span>`;
}
// 'YYYY-MM-DD' → { md: '12/1', dow: '화' }
function dayParts(ymd: string) {
  const d = new Date(`${ymd}T00:00:00Z`);
  return { md: `${d.getUTCMonth() + 1}/${d.getUTCDate()}`, dow: "일월화수목금토"[d.getUTCDay()], d };
}
function shiftDays(ymd: string, days: number): string {
  const d = new Date(`${ymd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
function share(list: NameCount[]): { name: string; pct: number }[] {
  const total = list.reduce((a, b) => a + b.count, 0);
  if (!total) return [];
  return list.map((x) => ({ name: x.name, pct: Math.round((x.count / total) * 100) }));
}

type Alert = { title: string; detail: string; action: string; headline: string };

export type ReportEmail = { subject: string; preheader: string; html: string; alerts: number };

export function renderDailyEmail(s: DailyReport, opts: { site: string }): ReportEmail {
  const { md, dow } = dayParts(s.dateLabel);
  const cap = captureRate(s);

  // ── 숫자 3개 ──
  const visitorsFromVercel = s.vercelViews.available;
  const visitors = visitorsFromVercel ? s.vercelViews.visitors : s.activeUsers;
  const visitorsPrev = visitorsFromVercel ? s.vercelViews.prevVisitors : s.prev.activeUsers;
  const dVisitors = pct(visitors, visitorsPrev);

  const sv = s.serverViews;
  const views = sv.available ? sv.total : s.pageViews;
  const dViews = sv.available ? pct(sv.total, sv.prevTotal) : null;
  // 7일 평균: 어제를 뺀 직전 7일(series 끝에서 2~8번째)
  const prior7 = sv.series.slice(-8, -1).map((x) => x.count);
  const avg7 = prior7.length === 7 ? prior7.reduce((a, b) => a + b, 0) / 7 : 0;
  const ratio = avg7 > 0 ? views / avg7 : null;

  const leads = s.realLeads;

  // ── 확인할 것 ──
  const alerts: Alert[] = [];
  if (cap && cap.level === "bad") {
    alerts.push({
      title: `GA4가 실제 방문자의 ${cap.rate}%만 집계했습니다`,
      detail: "(정상 55% 이상)",
      action: "모든 페이지에서 GA4 태그가 뜨는지 점검해 주세요.",
      headline: "GA4 집계가 크게 빠졌습니다.",
    });
  }
  if (leads.available && leads.zeroDays >= LEAD_ZERO_ALERT_DAYS) {
    const from = dayParts(shiftDays(s.dateLabel, -(leads.zeroDays - 1))).md;
    const more = leads.zeroDays >= 14 ? " 이상" : "";
    alerts.push({
      title: `리드 0건이 ${leads.zeroDays}일${more}째입니다`,
      detail: `(${from}~${md})`,
      action: "도입 문의·소개서 폼이 제대로 제출되는지 확인해 주세요.",
      headline: `리드 0건이 ${leads.zeroDays}일${more}째입니다.`,
    });
  }
  if (sv.available && avg7 >= 50 && ratio !== null && ratio < VIEWS_DROP_RATIO) {
    alerts.push({
      title: `페이지 조회가 7일 평균의 ${Math.round(ratio * 100)}%로 크게 줄었습니다`,
      detail: `(평균 ${num(Math.round(avg7))}회)`,
      action: "사이트가 정상적으로 열리는지, 유입 채널에 변화가 있었는지 확인해 주세요.",
      headline: "페이지 조회가 크게 줄었습니다.",
    });
  }

  // ── 한 줄 결론 ──
  let tag: string;
  let tagColor = "#8FB2FF";
  let headline: string;
  if (alerts.length) {
    tag = `확인 ${alerts.length}건`;
    tagColor = "#FF9C94";
    headline = alerts[0].headline;
  } else {
    tag = ratio === null ? "어제 요약" : ratio >= 1.2 ? "평소보다 많음" : ratio <= 0.8 ? "평소보다 적음" : "평소 수준";
    const viewsPart =
      ratio === null
        ? `페이지 조회 ${num(views)}회.`
        : ratio >= 1.2
        ? `페이지 조회가 7일 평균의 ${ratio.toFixed(1)}배였습니다.`
        : ratio <= 0.8
        ? `페이지 조회가 7일 평균보다 ${Math.round((1 - ratio) * 100)}% 적었습니다.`
        : "페이지 조회는 평소 수준이었습니다.";
    const leadPart = !leads.available
      ? ""
      : leads.total > 0
      ? ` 리드 ${leads.total}건(도입 문의 ${leads.apply} · 소개서 ${leads.brochure})이 들어왔습니다.`
      : " 리드는 없었습니다.";
    headline = viewsPart + leadPart;
  }

  // ── 제목·미리보기 ──
  const leadsText = leads.available ? `리드 ${leads.total}건` : "리드 집계 실패";
  const subject = alerts.length
    ? `[Supercoder] 확인 ${alerts.length}건 · ${md}(${dow}) 방문 ${num(visitors)}명 · ${leadsText}`
    : `[Supercoder] ${md}(${dow}) 방문 ${num(visitors)}명${dVisitors !== null ? " " + deltaText(dVisitors) : ""} · ${leadsText}`;
  const preheader = headline;

  // ── 조각들 ──
  const kpi = (label: string, value: string, unit: string, sub: string, on: boolean, width: number) => `
    <td width="${width}%" valign="top" style="padding:0 6px 0 0;border-top:3px solid ${on ? C.blue : "#FFFFFF"}">
      <div style="padding-top:12px;font-size:13px;color:${on ? C.blue : C.ink2}">${label}</div>
      <div style="font-size:24px;line-height:1.25;font-weight:400;color:${C.ink};margin-top:2px">${value}<span style="font-size:13px;color:${C.ink2};margin-left:2px">${unit}</span></div>
      <div style="font-size:12px;color:${C.muted};margin-top:2px;white-space:nowrap">${sub || "&nbsp;"}</div>
    </td>`;

  const kpiRow = `<table width="100%" cellspacing="0" cellpadding="0" role="presentation"><tr>
      ${kpi(visitorsFromVercel ? "방문자" : "방문자(GA4)", num(visitors), "명", dVisitors !== null ? `${deltaHtml(dVisitors)} 전일` : "", false, 30)}
      ${kpi("페이지 조회", num(views), "회", dViews !== null ? `${deltaHtml(dViews)} 전일` : "", sv.available, 32)}
      ${kpi("리드", leads.available ? num(leads.total) : "—", "건", leads.available ? `문의 ${leads.apply} · 소개서 ${leads.brochure}` : "집계 실패", false, 38)}
    </tr></table>`;

  // 추이: 그림에는 선만, 제목·평균·최고값·날짜(처음·가운데·어제)는 메일 글자로
  let chart = "";
  if (sv.available && sv.series.length >= 2) {
    const ser = sv.series;
    const peak = ser.reduce((a, b) => (b.count > a.count ? b : a));
    const right = [ratio !== null ? `7일 평균의 ${ratio.toFixed(1)}배` : "", `최고 ${num(peak.count)}`].filter(Boolean).join(" · ");
    const dateCell = (i: number, align: string) =>
      `<td${align ? ` align="${align}"` : ""} style="font-size:11.5px;color:${C.muted}">${dayParts(ser[i].date).md}</td>`;
    chart = `<div style="border-top:1px solid ${C.line};margin-top:14px;padding-top:12px">
        <div style="font-size:12px;font-weight:600;color:${C.muted}">최근 14일 페이지 조회</div>
        <div style="font-size:12px;color:${C.muted};margin-top:2px">${right}</div>
        <img src="${opts.site}/api/report-chart?v=${ser.map((x) => x.count).join(",")}&amp;end=${s.dateLabel}" width="516" alt="최근 14일 페이지 조회: ${ser[0].count}회에서 어제 ${ser[ser.length - 1].count}회, 최고 ${peak.count}회" style="display:block;width:100%;max-width:516px;height:auto;border:0;margin-top:10px">
        <table width="100%" cellspacing="0" cellpadding="0" role="presentation" style="margin-top:6px"><tr>
          ${dateCell(0, "")}${dateCell(Math.floor((ser.length - 1) / 2), "center")}${dateCell(ser.length - 1, "right")}</tr></table>
      </div>`;
  }

  const overview = `<table width="100%" cellspacing="0" cellpadding="0" role="presentation" style="border:1px solid ${C.line};border-radius:12px">
      <tr><td style="padding:4px 16px 14px">${kpiRow}${chart}</td></tr></table>`;

  const sectionTitle = (t: string) => `<div style="font-size:12px;font-weight:600;color:${C.muted};margin:0 0 8px">${t}</div>`;

  const dataOk = sv.available && s.vercelViews.available && leads.available;
  const checks = alerts.length
    ? alerts
        .map(
          (a, i) => `<tr><td style="padding:10px 0;border-bottom:1px solid ${C.line};${i === 0 ? `border-top:1px solid ${C.line};` : ""}font-size:13.5px;line-height:1.5;color:${C.ink}">
            <span style="color:${C.red};font-weight:600">${esc(a.title)}</span> ${esc(a.detail)}
            <div style="font-size:12.5px;color:${C.muted};margin-top:2px">${esc(a.action)}</div></td></tr>`
        )
        .join("")
    : `<tr><td style="padding:10px 0;border-top:1px solid ${C.line};border-bottom:1px solid ${C.line};font-size:13.5px;color:${C.ink2}">특이사항 없습니다.${dataOk ? " 데이터도 정상적으로 집계됐습니다." : ""}</td></tr>`;

  // 순위 목록: 이름 · 숫자 + 전체 대비 비율, 아래 막대는 회색 바탕 위에 비율 길이로
  const rank = (head: [string, string], rows: { name: string; count: number }[], total: number) => {
    if (!rows.length) {
      return `<div style="font-size:13px;color:${C.muted};padding:10px 0;border-top:1px solid ${C.line}">어제 데이터 없음</div>`;
    }
    const sum = Math.max(total, rows.reduce((a, r) => a + r.count, 0), 1);
    const body = rows
      .map((r) => {
        const p = Math.round((r.count / sum) * 100);
        return `<tr><td style="padding:10px 0 0;font-size:13px;color:${C.ink}">${esc(clip(r.name, 22))}</td>
            <td align="right" style="padding:10px 0 0 8px;font-size:13px;color:${C.ink};white-space:nowrap">${num(r.count)}<span style="font-size:12px;color:${C.muted};margin-left:6px">${p}%</span></td></tr>
          <tr><td colspan="2" style="padding:6px 0 0">
            <table width="100%" cellspacing="0" cellpadding="0" role="presentation" style="background:${C.track}"><tr><td>
              <table width="${Math.max(2, p)}%" cellspacing="0" cellpadding="0" role="presentation"><tr><td style="height:4px;line-height:4px;font-size:0;background:${C.blue}">&nbsp;</td></tr></table>
            </td></tr></table>
          </td></tr>`;
      })
      .join("");
    return `<table width="100%" cellspacing="0" cellpadding="0" role="presentation">
        <tr><td style="font-size:11.5px;color:${C.muted};padding-bottom:6px;border-bottom:1px solid ${C.line}">${head[0]}</td>
            <td align="right" style="font-size:11.5px;color:${C.muted};padding-bottom:6px;border-bottom:1px solid ${C.line}">${head[1]}</td></tr>
        ${body}</table>`;
  };

  const channels = s.topChannels.map((c) => ({ name: CHANNEL_NAMES[c.name] ?? c.name, count: c.count }));
  const pages = sv.available
    ? sv.top.map((p) => ({ name: p.label ?? p.name, count: p.count }))
    : s.topPages; // 서버 집계를 못 읽은 날만 GA4 페이지 제목으로
  // 비율의 분모: 유입 경로는 어제 GA4 세션 전체(5위 밖 포함), 페이지는 어제 전체 조회
  const lists = `${sectionTitle("어디서 왔나")}${rank(["유입 경로", "방문"], channels, s.sessions)}
    <div style="height:22px;line-height:22px;font-size:0">&nbsp;</div>
    ${sectionTitle("무엇을 봤나")}${rank(["페이지", "조회"], pages, sv.available ? sv.total : s.pageViews)}`;

  // ── 한 줄 요약 ──
  const sep = ` <span style="color:#B5BECF;padding:0 2px">·</span> `;
  const chip = (t: string) => `<span style="white-space:nowrap">${t}</span>`;
  const facts: [string, string][] = [];
  if (s.activeUsers > 0) {
    const newPct = Math.round((s.newUsers / s.activeUsers) * 100);
    const topCountry = share(s.byCountry)[0];
    facts.push([
      "방문자",
      [`신규 ${newPct}%`, `재방문 ${100 - newPct}%`, topCountry ? `${esc(COUNTRY_NAMES[topCountry.name] ?? topCountry.name)} ${topCountry.pct}%` : ""]
        .filter(Boolean)
        .map(chip)
        .join(sep),
    ]);
  }
  const devices = share(s.byDevice).slice(0, 3);
  if (devices.length) facts.push(["기기", devices.map((d) => chip(`${DEVICE_NAMES[d.name] ?? esc(d.name)} ${d.pct}%`)).join(sep)]);
  // 참여 지표: GA4가 아침 8시까지 어제치를 확정하지 못하면 그제 확정값을 날짜를 밝혀 쓴다(2026-08-26 결정 유지)
  const engFallback = s.engagementPending && s.prev.sessions > 0;
  const stay = engFallback
    ? `방문당 ${fmtDuration(s.prev.avgEngagementPerSession)} (${dayParts(shiftDays(s.dateLabel, -1)).md} 확정값)`
    : s.engagementPending
    ? "집계 중"
    : `방문당 ${fmtDuration(s.avgEngagementPerSession)}`;
  facts.push(["머문 시간", stay]);
  facts.push([
    "클릭",
    s.clickEvents.length ? s.clickEvents.map((e) => chip(`${CLICK_NAMES[e.name] ?? esc(e.name)} ${num(e.count)}`)).join(sep) : "없음",
  ]);
  const factRows = facts
    .map(
      ([k, v]) => `<tr><td width="70" valign="top" style="padding:3px 0;font-size:12px;font-weight:600;color:${C.muted}">${k}</td>
        <td style="padding:3px 0;font-size:13px;color:${C.ink}">${v}</td></tr>`
    )
    .join("");

  // ── 데이터 상태 ──
  let status: string;
  let statusColor = C.ink2;
  if (cap) {
    if (cap.level === "bad") {
      status = `데이터 상태 점검 필요 · GA4 집계 ${cap.rate}% (위 '확인할 것' 참고)`;
      statusColor = C.red;
    } else if (cap.level === "warn") {
      status = `데이터 상태 주의 · GA4가 실제 방문자의 ${cap.rate}%를 집계 (정상 55% 이상)`;
    } else {
      status = `데이터 상태 정상 · GA4가 실제 방문자의 ${cap.rate}%를 집계`;
    }
  } else {
    status = "데이터 상태 확인 불가 · Vercel 방문자 수를 읽지 못해 GA4 집계율을 계산하지 못했습니다";
  }
  const missing = [!sv.available && "서버 조회", !leads.available && "리드"].filter(Boolean);
  if (missing.length) status += ` · ${missing.join("·")} 집계 실패`;

  const btn = (href: string, label: string, primary: boolean) =>
    `<a href="${href}" style="display:inline-block;font-size:13px;font-weight:600;padding:9px 16px;border-radius:9px;text-decoration:none;${
      primary ? `background:${C.blue};color:#FFFFFF;border:1px solid ${C.blue}` : `background:#FFFFFF;color:${C.ink};border:1px solid ${C.line}`
    }">${label}</a>`;

  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:${C.ground}">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${C.ground}">${esc(preheader)}</div>
  <table width="100%" cellspacing="0" cellpadding="0" role="presentation" style="background:${C.ground}"><tr><td align="center" style="padding:24px 12px">
  <table width="600" cellspacing="0" cellpadding="0" role="presentation" style="width:100%;max-width:600px;background:#FFFFFF;border:1px solid ${C.line};border-radius:14px;font-family:${FONT};color:${C.ink};word-break:keep-all">
    <tr><td style="background:${C.head};padding:18px 22px 20px;border-radius:14px 14px 0 0">
      <div style="font-size:12.5px;font-weight:600;color:#9FB3D9">Supercoder · 일일 애널리틱스</div>
      <div style="font-size:13px;color:#C9D6EE;margin-top:2px">${dayParts(s.dateLabel).d.getUTCFullYear()}년 ${md.replace("/", "월 ")}일(${dow}) · www.supercoder.co</div>
      <div style="font-size:12.5px;font-weight:600;color:${tagColor};margin-top:12px">${esc(tag)}</div>
      <div style="font-size:17px;font-weight:600;line-height:1.45;color:#FFFFFF;margin-top:2px">${esc(headline)}</div>
    </td></tr>
    <tr><td style="padding:18px 22px 6px">${overview}</td></tr>
    <tr><td style="padding:18px 22px 6px">${sectionTitle("확인할 것")}<table width="100%" cellspacing="0" cellpadding="0" role="presentation">${checks}</table></td></tr>
    <tr><td style="padding:18px 22px 6px">${lists}</td></tr>
    <tr><td style="padding:18px 22px 6px">${sectionTitle("한 줄 요약")}<table width="100%" cellspacing="0" cellpadding="0" role="presentation">${factRows}</table></td></tr>
    <tr><td style="padding:16px 22px 22px">
      <div style="border-top:1px solid ${C.line};padding-top:14px;font-size:12.5px;color:${statusColor};${statusColor === C.red ? "font-weight:600;" : ""}">${esc(status)}</div>
      <div style="margin-top:12px">${btn(GA_HOME, "GA 대시보드", true)}&nbsp;&nbsp;${btn(GA_CLEAN, "봇 제외 트래픽", false)}</div>
      <div style="font-size:11.5px;color:${C.muted};margin-top:12px;line-height:1.6">매일 오전 8시 발송 · 방문자는 Vercel, 페이지 조회·리드는 사이트 DB(사내 제외), 유입·기기·클릭·머문 시간은 GA4 기준</div>
    </td></tr>
  </table>
  </td></tr></table>
</body></html>`;

  return { subject, preheader, html, alerts: alerts.length };
}
