// 전자공고(/notice) 공용 유틸 — 공개 페이지와 어드민 미리보기가 같이 쓴다.
import { supabase } from "@/lib/supabase";

// 첨부 PDF 버킷(공개 읽기) — supabase/notices-setup.sql
export const NOTICE_BUCKET = "notices";

// 한국 시간 날짜. 서버(Vercel)는 UTC라 toLocaleDateString 만 쓰면 자정 근처 게시가 하루 앞 날짜로 찍힌다.
function kstParts(iso: string): { y: number; m: number; d: number } | null {
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return null;
  const k = new Date(t + 9 * 60 * 60 * 1000);
  return { y: k.getUTCFullYear(), m: k.getUTCMonth() + 1, d: k.getUTCDate() };
}

// 목록 칸용 — 2026.01.05
export function noticeDateDots(iso?: string | null): string {
  const p = iso ? kstParts(iso) : null;
  return p ? `${p.y}.${String(p.m).padStart(2, "0")}.${String(p.d).padStart(2, "0")}` : "";
}

// 본문 머리용 — 2026년 1월 5일
export function noticeDateLong(iso?: string | null): string {
  const p = iso ? kstParts(iso) : null;
  return p ? `${p.y}년 ${p.m}월 ${p.d}일` : "";
}

// 어드민용 — 2026.01.05 09:03 (게시 일시 확인)
export function noticeDateTime(iso?: string | null): string {
  if (!iso) return "";
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return "";
  const k = new Date(t + 9 * 60 * 60 * 1000);
  return `${noticeDateDots(iso)} ${String(k.getUTCHours()).padStart(2, "0")}:${String(k.getUTCMinutes()).padStart(2, "0")}`;
}

// 기준일(date 컬럼 'YYYY-MM-DD') — 시간대 변환 없이 그대로 읽는다
export function baseDateLong(date?: string | null): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(date || "");
  return m ? `${Number(m[1])}년 ${Number(m[2])}월 ${Number(m[3])}일` : "";
}

// 본문은 일반 텍스트 — 빈 줄은 버리고 한 줄을 한 문단으로
export function noticeParagraphs(body?: string | null): string[] {
  return String(body || "").split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
}

// 첨부 주소. downloadName 을 주면 그 이름으로 저장(Content-Disposition), 없으면 브라우저에서 바로 열린다.
export function noticeFileUrl(path: string, downloadName?: string | null): string {
  const { data } = supabase.storage.from(NOTICE_BUCKET).getPublicUrl(path, downloadName ? { download: downloadName } : undefined);
  return data.publicUrl;
}

export function noticeFileSize(n?: number | null): string {
  if (!n) return "";
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))}KB`;
  return `${(n / 1024 / 1024).toFixed(1)}MB`;
}

// 테이블을 아직 만들지 않은 상태(마이그레이션 전)인지 — 이때만 '공고 없음'으로 그리고, 그 밖의 오류는 던진다.
// 일시 오류를 빈 목록으로 그려 버리면 ISR이 그 화면을 캐시해 공고가 사라진 것처럼 보인다(공고 중단).
// 던지면 Next.js 는 이전에 만든 화면을 그대로 보여 준다.
export function isMissingTable(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  return err.code === "PGRST205" || err.code === "42P01" || /does not exist|schema cache/i.test(err.message || "");
}
