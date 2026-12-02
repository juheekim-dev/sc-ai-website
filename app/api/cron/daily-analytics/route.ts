import { NextRequest } from "next/server";
import { getDailyReport, gaConfigured } from "@/lib/ga";
import { renderDailyEmail } from "@/lib/reportEmail";
import { sendMail, mailerConfigured } from "@/lib/mailer";
// 매일 오전 8시(KST) 어제 지표 요약을 이메일로 발송하는 크론 엔드포인트. 본문은 lib/reportEmail.ts(2026-12-02 개편).
// Vercel Cron이 GET으로 호출(설정: vercel.json). 스케줄 "0 23 * * *"(UTC) = 08:00 KST.
// 보안: CRON_SECRET 설정 시 Authorization: Bearer <CRON_SECRET> 또는 ?key=<CRON_SECRET> 필요.
// ?dry=1 이면 보내지 않고 본문 HTML만 돌려준다(모양 확인용, 같은 인증 필요).
// 수신자: ANALYTICS_REPORT_TO(콤마로 여러 명 가능). 기본: juhee + 대표(jay.choi).
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const DEFAULT_TO = "juhee.kim@supercoder.co, jay.choi@supercoder.co";
const SITE = "https://www.supercoder.co";

function authorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return true; // 시크릿 미설정 시 통과(설정 권장)
  const auth = req.headers.get("authorization");
  const key = new URL(req.url).searchParams.get("key");
  return auth === `Bearer ${secret}` || key === secret;
}

export async function GET(req: NextRequest) {
  if (!authorized(req)) return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });
  if (!gaConfigured()) return Response.json({ ok: false, error: "GA 서비스계정 미설정" }, { status: 500 });

  const dry = new URL(req.url).searchParams.get("dry") === "1";
  if (!dry && !mailerConfigured()) return Response.json({ ok: false, error: "메일러 미설정" }, { status: 500 });

  const to = process.env.ANALYTICS_REPORT_TO || DEFAULT_TO;

  try {
    const s = await getDailyReport();
    const mail = renderDailyEmail(s, { site: SITE });
    if (dry) return new Response(mail.html, { headers: { "content-type": "text/html; charset=utf-8" } });

    await sendMail({ to, subject: mail.subject, html: mail.html });
    return Response.json({ ok: true, to, date: s.dateLabel, subject: mail.subject, alerts: mail.alerts, activeUsers: s.activeUsers, sessions: s.sessions, realLeads: s.realLeads, gaEvents_keyEvents: s.keyEvents });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error("daily-analytics failed:", msg);
    return Response.json({ ok: false, error: msg }, { status: 500 });
  }
}
