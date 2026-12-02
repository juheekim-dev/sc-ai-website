import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// 서버 전용: Supabase service_role 키로 "실제 리드"를 집계한다(RLS 우회).
// 사내 이메일(@supercoder.co) 제출은 내부 테스트로 보고 제외한다.
// service_role 키는 절대 클라이언트/깃에 노출 금지 — Vercel 환경변수(SUPABASE_SERVICE_ROLE_KEY)에만.
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

// zeroDays: 어제까지 실제 리드가 0건인 날이 며칠째 이어지는지(어제 1건 이상이면 0, 최대 14).
export type RealLeads = { apply: number; brochure: number; total: number; available: boolean; zeroDays: number };

// 어제(KST 00:00~24:00) 실제 리드 수 — 사내(@supercoder.co) 제외.
export async function getRealLeadsYesterday(): Promise<RealLeads> {
  if (!SUPABASE_URL || !SERVICE_KEY) return { apply: 0, brochure: 0, total: 0, available: false, zeroDays: 0 };
  const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

  // 어제 날짜(KST) 경계를 오프셋 포함 ISO로 구성
  const kst = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Seoul" }));
  kst.setDate(kst.getDate() - 1);
  const p = (n: number) => String(n).padStart(2, "0");
  const day = `${kst.getFullYear()}-${p(kst.getMonth() + 1)}-${p(kst.getDate())}`;
  const start = `${day}T00:00:00+09:00`;
  const end = `${day}T23:59:59.999+09:00`;

  const countReal = async (table: "signups" | "brochure_requests"): Promise<number> => {
    const res = await admin
      .from(table)
      .select("id", { count: "exact", head: true })
      .gte("created_at", start)
      .lte("created_at", end)
      .not("email", "ilike", "%@supercoder.co");
    if (res.error) {
      console.warn(`real leads count failed (${table}):`, res.error.message);
      return 0;
    }
    return res.count ?? 0;
  };

  const [apply, brochure] = await Promise.all([countReal("signups"), countReal("brochure_requests")]);
  const total = apply + brochure;
  const zeroDays = total > 0 ? 0 : await countZeroDays(admin, day);
  return { apply, brochure, total, available: true, zeroDays };
}

// 어제(yday, KST)부터 거슬러 올라가며 실제 리드 0건인 날이 며칠 연속인지(최대 14일).
// 메일의 '확인할 것'에 "리드 0건이 N일째"를 띄우는 데 쓴다.
const STREAK_MAX = 14;
async function countZeroDays(admin: SupabaseClient, yday: string): Promise<number> {
  const since = new Date(`${yday}T00:00:00+09:00`);
  since.setDate(since.getDate() - (STREAK_MAX - 1));
  const kstDay = (iso: string) => new Date(new Date(iso).getTime() + 9 * 3600 * 1000).toISOString().slice(0, 10);
  const days = new Set<string>();
  for (const table of ["signups", "brochure_requests"] as const) {
    const r = await admin.from(table).select("created_at").gte("created_at", since.toISOString())
      .not("email", "ilike", "%@supercoder.co");
    if (r.error) return 0; // 모르면 경보를 띄우지 않는다
    for (const row of (r.data ?? []) as { created_at: string }[]) days.add(kstDay(row.created_at));
  }
  let streak = 0;
  const cur = new Date(`${yday}T12:00:00+09:00`);
  while (streak < STREAK_MAX && !days.has(kstDay(cur.toISOString()))) {
    streak++;
    cur.setDate(cur.getDate() - 1);
  }
  return streak;
}
