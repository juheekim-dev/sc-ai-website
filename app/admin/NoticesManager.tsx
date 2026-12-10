"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase, type Notice } from "@/lib/supabase";
import { revalidateSite } from "@/lib/revalidateClient";
import { NOTICE_BUCKET, noticeDateTime, noticeFileSize, noticeFileUrl } from "@/lib/notice";
import NoticeArticle from "@/app/notice/NoticeArticle";
import "@/app/notice/notice.css"; // 미리보기를 실제 페이지와 같은 모양으로

// 전자공고 관리 — /notice 게시판(푸터 '전자공고'). 테이블·버킷: supabase/notices-setup.sql
// 회사 공고(상법)라 공고기간 중에는 내리지 않고, 기간이 끝난 뒤에도 지우지 않는 것이 원칙이다.
// 그래서 비공개·삭제에는 경고를 붙이고, 바꾼 PDF의 옛 파일도 버킷에서 지우지 않는다(게시 내용 증명용).

type NoticeForm = {
  id: number | null;
  title: string;
  notice_name: string;
  base_date: string; // YYYY-MM-DD 또는 ""
  body: string;
  file_path: string;
  file_name: string;
  file_size: number | null;
  published: boolean;
  published_at: string | null; // 읽기 전용(DB 트리거가 찍는다) — 미리보기에만 쓴다
};
const EMPTY: NoticeForm = { id: null, title: "", notice_name: "", base_date: "", body: "", file_path: "", file_name: "", file_size: null, published: false, published_at: null };

const MAX_PDF = 20 * 1024 * 1024; // 버킷 한도(20MB)와 같게
const UNPUBLISH_WARN =
  "비공개로 내리면 사이트에서 바로 사라집니다.\n" +
  "회사 공고는 공고기간(예: 기준일까지) 동안 계속 게시해야 하고, 기간이 끝난 뒤에도 누구나 볼 수 있게 두는 것이 원칙입니다(상법 제289조).\n\n" +
  "그래도 비공개로 내릴까요?";

const pathsOf = (id: number) => ["/notice", `/notice/${id}`];
const pdfName = (s: string) => {
  const t = s.trim() || "공고문.pdf";
  return /\.pdf$/i.test(t) ? t : `${t}.pdf`;
};

// 캐시를 버린 뒤 공개 페이지가 실제로 열리는지 확인한다(정해진 시각에 게시할 때 바로 알 수 있게).
async function isLive(id: number): Promise<boolean> {
  try {
    const res = await fetch(`/notice/${id}`, { cache: "no-store" });
    return res.ok;
  } catch {
    return false;
  }
}

type Msg = { text: string; ok: boolean; href?: string };

export default function NoticesManager() {
  const [items, setItems] = useState<Notice[]>([]);
  const [loadErr, setLoadErr] = useState(false);
  const [form, setForm] = useState<NoticeForm | null>(null);
  const [msg, setMsg] = useState<Msg | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const isEdit = !!form?.id;

  const load = useCallback(async () => {
    try {
      const res = await supabase.from("notices").select("*").order("created_at", { ascending: false });
      if (res.error) throw res.error;
      setItems((res.data as Notice[]) || []);
      setLoadErr(false);
    } catch (err) {
      console.error("notices load failed:", err);
      setLoadErr(true);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  function set<K extends keyof NoticeForm>(k: K, v: NoticeForm[K]) { setForm((f) => (f ? { ...f, [k]: v } : f)); }
  function enterNew() { setForm({ ...EMPTY }); setMsg(null); window.scrollTo({ top: 0, behavior: "smooth" }); }
  function enterEdit(n: Notice) {
    setForm({
      id: n.id, title: n.title || "", notice_name: n.notice_name || "", base_date: (n.base_date || "").slice(0, 10),
      body: n.body || "", file_path: n.file_path || "", file_name: n.file_name || "", file_size: n.file_size ?? null,
      published: !!n.published, published_at: n.published_at || null,
    });
    setMsg(null); window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function closeForm() { setForm(null); setPreview(false); }

  async function onPickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !form) return;
    if (file.type !== "application/pdf" && !/\.pdf$/i.test(file.name)) { setMsg({ text: "PDF 파일만 첨부할 수 있습니다.", ok: false }); return; }
    if (file.size > MAX_PDF) { setMsg({ text: "20MB 이하 PDF만 첨부할 수 있습니다.", ok: false }); return; }
    setUploading(true); setMsg(null);
    try {
      // 무작위 경로 — 버킷이 공개 읽기라, 비공개 글의 파일 주소를 짐작할 수 없게 한다
      const path = `${new Date().toISOString().slice(0, 10)}-${crypto.randomUUID()}.pdf`;
      const up = await supabase.storage.from(NOTICE_BUCKET).upload(path, file, { contentType: "application/pdf", upsert: false });
      if (up.error) throw up.error;
      setForm((f) => (f ? { ...f, file_path: path, file_size: file.size, file_name: f.file_name.trim() || file.name } : f));
      setMsg({ text: "PDF를 올렸습니다. 저장해야 공고에 반영됩니다.", ok: true });
    } catch (err) {
      console.error("notice file upload failed:", err);
      setMsg({ text: "PDF 업로드에 실패했습니다. 로그인·권한을 확인하세요. (버킷이 없으면 supabase/notices-setup.sql을 먼저 실행)", ok: false });
    } finally {
      setUploading(false);
    }
  }

  // 공개로 바뀐 직후: 캐시를 버리고 → 실제 페이지가 열리는지 확인해 결과를 알린다
  async function afterChange(id: number, published: boolean, savedText: string) {
    await revalidateSite(pathsOf(id));
    if (!published) { setMsg({ text: savedText, ok: true }); return; }
    const live = await isLive(id);
    setMsg(live
      ? { text: `${savedText} 사이트 전자공고에 게시된 것을 확인했습니다.`, ok: true, href: `/notice/${id}` }
      : { text: `${savedText} 사이트 반영은 확인하지 못했습니다. ‘사이트에서 보기’로 직접 열어 확인해 주세요.`, ok: false, href: `/notice/${id}` });
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    if (!form.title.trim()) { setMsg({ text: "제목을 넣어 주세요.", ok: false }); return; }
    const was = form.id ? items.find((n) => n.id === form.id)?.published ?? false : false;
    if (form.published && !was) {
      const noFile = form.file_path ? "" : "\n\n첨부파일(PDF)이 없습니다.";
      if (!confirm(`공개로 저장하면 바로 사이트 전자공고에 게시되고, 게시일은 지금 시각으로 기록됩니다.${noFile}\n\n진행할까요?`)) return;
    }
    if (!form.published && was && !confirm(UNPUBLISH_WARN)) return;

    const payload = {
      title: form.title.trim(),
      notice_name: form.notice_name.trim() || null,
      base_date: form.base_date || null,
      body: form.body.replace(/\r\n/g, "\n").trim(),
      file_path: form.file_path || null,
      file_name: form.file_path ? pdfName(form.file_name) : null,
      file_size: form.file_path ? form.file_size : null,
      published: form.published,
    };
    setSaving(true); setMsg(null);
    try {
      const res = form.id
        ? await supabase.from("notices").update(payload).eq("id", form.id).select("id").single()
        : await supabase.from("notices").insert(payload).select("id").single();
      if (res.error) throw res.error;
      const id = (res.data as { id: number }).id;
      setForm(null); setPreview(false);
      await afterChange(id, payload.published, payload.published ? "저장했습니다." : "저장했습니다. 비공개라 사이트에는 보이지 않습니다.");
      await load();
    } catch (err) {
      console.error("notice save failed:", err);
      setMsg({ text: "저장에 실패했습니다. 로그인·권한을 확인하세요. (테이블이 없으면 supabase/notices-setup.sql을 먼저 실행)", ok: false });
    } finally {
      setSaving(false);
    }
  }

  // 목록에서 바로 공개/비공개 — 정해진 시각에 한 번에 누르는 용도
  async function togglePublish(n: Notice) {
    const next = !n.published;
    if (next) {
      const noFile = n.file_path ? "" : "\n\n첨부파일(PDF)이 없습니다.";
      if (!confirm(`“${n.title}”을(를) 지금 공개할까요?\n공개하면 바로 사이트 전자공고에 게시되고, 게시일은 지금 시각으로 기록됩니다.${noFile}`)) return;
    } else if (!confirm(UNPUBLISH_WARN)) return;
    setBusyId(n.id); setMsg(null);
    try {
      const res = await supabase.from("notices").update({ published: next }).eq("id", n.id);
      if (res.error) throw res.error;
      await afterChange(n.id, next, next ? "공개했습니다." : "비공개로 내렸습니다. 사이트에서 보이지 않습니다.");
      await load();
    } catch (err) {
      console.error("notice publish toggle failed:", err);
      setMsg({ text: "처리에 실패했습니다. 로그인·권한을 확인하세요.", ok: false });
    } finally {
      setBusyId(null);
    }
  }

  async function del(n: Notice) {
    const warn = n.published ? "\n\n공개 중인 공고입니다. 회사 공고는 공고기간이 끝난 뒤에도 누구나 볼 수 있게 남겨 두는 것이 원칙입니다(상법 제289조)." : "";
    if (!confirm(`“${n.title}”을(를) 삭제할까요? 되돌릴 수 없습니다.${warn}`)) return;
    setBusyId(n.id); setMsg(null);
    try {
      const res = await supabase.from("notices").delete().eq("id", n.id);
      if (res.error) throw res.error;
      await revalidateSite(pathsOf(n.id));
      if (form?.id === n.id) closeForm();
      setMsg({ text: "삭제했습니다.", ok: true });
      await load();
    } catch (err) {
      console.error("notice delete failed:", err);
      setMsg({ text: "삭제에 실패했습니다.", ok: false });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <div className="adm-note">
        <i className="fa-solid fa-scale-balanced"></i>
        <span>
          회사 공고(상법)를 싣는 게시판입니다. 사이트 푸터 <strong>‘전자공고’(/notice)</strong>로만 들어갈 수 있고 검색엔진에는 노출되지 않습니다.
          공고기간 중에는 내리지 말고, 기간이 끝난 뒤에도 지우지 않고 남겨 둡니다. <strong>공개</strong>로 저장하는 순간 사이트에 바로 보이며, 그 시각이 게시일로 기록됩니다.
        </span>
      </div>
      <div className="adm-actions">
        <button className="btn btn-blue" onClick={enterNew}><i className="fa-solid fa-plus"></i> 새 공고 등록</button>
        <a className="btn btn-out" href="/notice" target="_blank" rel="noopener noreferrer"><i className="fa-solid fa-arrow-up-right-from-square"></i> 전자공고 페이지 보기</a>
      </div>

      {msg && (
        <div className={`form-msg ${msg.ok ? "ok" : "err"}`}>
          {msg.text}
          {msg.href && <> <a href={msg.href} target="_blank" rel="noopener noreferrer" style={{ fontWeight: 700, textDecoration: "underline" }}>사이트에서 보기</a></>}
        </div>
      )}

      {form && (
        <div className="card" style={{ marginBottom: 24 }}>
          <h2>{isEdit ? "공고 수정" : "새 공고 등록"}</h2>
          <form onSubmit={onSubmit} noValidate>
            <div className="field">
              <label htmlFor="n-title">제목 <span className="req">*</span></label>
              <input type="text" id="n-title" placeholder="예: 주주총회 소집 공고" value={form.title} onChange={(e) => set("title", e.target.value)} />
            </div>
            <div className="field-row">
              <div className="field">
                <label htmlFor="n-name">공고명</label>
                <input type="text" id="n-name" placeholder="예: 소집 공고" value={form.notice_name} onChange={(e) => set("notice_name", e.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="n-base">기준일 <span className="hint-inline">없는 공고면 비워 두세요</span></label>
                <input type="date" id="n-base" value={form.base_date} onChange={(e) => set("base_date", e.target.value)} />
              </div>
            </div>
            <div className="field">
              <label htmlFor="n-body">본문</label>
              <textarea id="n-body" rows={6} style={{ minHeight: 140 }} placeholder="한 줄이 한 문단으로 보입니다." value={form.body} onChange={(e) => set("body", e.target.value)} />
              <p className="hint">한 줄이 한 문단으로 보입니다. 본문 아래에 공고명·기준일·첨부파일 표가 붙습니다(채운 항목만).</p>
            </div>
            <div className="field">
              <label>첨부파일 (PDF)</label>
              {form.file_path ? (
                <div className="bro-current" style={{ margin: "0 0 10px" }}>
                  <div className="bro-file">
                    <div className="bro-file-ic"><i className="fa-solid fa-file-pdf"></i></div>
                    <div>
                      <div className="bro-file-name">{pdfName(form.file_name)}</div>
                      <div className="bro-file-sub">{noticeFileSize(form.file_size) || "크기 정보 없음"}</div>
                    </div>
                  </div>
                  <div className="bro-file-actions">
                    <a className="btn btn-out" href={noticeFileUrl(form.file_path)} target="_blank" rel="noopener noreferrer"><i className="fa-solid fa-eye"></i> 파일 보기</a>
                    <label className="btn btn-out" style={{ cursor: uploading ? "default" : "pointer", opacity: uploading ? 0.6 : 1 }}>
                      {uploading ? <><i className="fa-solid fa-spinner fa-spin"></i> 올리는 중…</> : <><i className="fa-solid fa-arrow-up-from-bracket"></i> 파일 바꾸기</>}
                      <input type="file" accept="application/pdf" hidden onChange={onPickFile} disabled={uploading} />
                    </label>
                    <button type="button" className="btn btn-out del-out" onClick={() => setForm((f) => (f ? { ...f, file_path: "", file_size: null } : f))}><i className="fa-solid fa-xmark"></i> 빼기</button>
                  </div>
                </div>
              ) : (
                <div className="bro-upload">
                  <label className="btn btn-out" style={{ cursor: uploading ? "default" : "pointer", opacity: uploading ? 0.6 : 1 }}>
                    {uploading ? <><i className="fa-solid fa-spinner fa-spin"></i> 올리는 중…</> : <><i className="fa-solid fa-arrow-up-from-bracket"></i> PDF 올리기</>}
                    <input type="file" accept="application/pdf" hidden onChange={onPickFile} disabled={uploading} />
                  </label>
                  <p className="hint" style={{ marginTop: 0 }}>PDF 한 개, 20MB까지. 저장해야 공고에 반영됩니다.</p>
                </div>
              )}
            </div>
            {form.file_path && (
              <div className="field">
                <label htmlFor="n-fname">내려받을 때 파일 이름</label>
                <input type="text" id="n-fname" placeholder="예: 공고문.pdf" value={form.file_name} onChange={(e) => set("file_name", e.target.value)} onBlur={(e) => set("file_name", pdfName(e.target.value))} />
                <p className="hint">공고 페이지의 첨부파일 이름과, ‘내려받기’로 저장될 때의 파일 이름입니다.</p>
              </div>
            )}
            <label className="check">
              <input type="checkbox" checked={form.published} onChange={(e) => set("published", e.target.checked)} />
              공개(게시) — 저장하는 즉시 사이트 전자공고에 보입니다. 해제하면 비공개(사이트에 안 보임)
            </label>
            {form.published_at && <p className="hint" style={{ margin: "-10px 0 16px" }}>게시 일시 {noticeDateTime(form.published_at)} (공개로 바꾼 시각, 자동 기록)</p>}
            <div className="form-actions">
              <button type="submit" className="btn btn-blue" disabled={saving || uploading}>{saving ? "저장 중…" : isEdit ? "수정 저장" : "등록하기"}</button>
              <button type="button" className="btn btn-out" onClick={() => setPreview(true)}><i className="fa-solid fa-eye"></i> 미리보기</button>
              <button type="button" className="btn btn-out" onClick={closeForm}>취소</button>
            </div>
          </form>
        </div>
      )}

      {preview && form && (
        <div className="adm-modal-bg" onClick={() => setPreview(false)}>
          <div className="adm-modal wide" onClick={(e) => e.stopPropagation()}>
            <div className="adm-modal-head">
              <h3><i className="fa-solid fa-eye"></i> 미리보기 — 사이트 전자공고에 보일 모습</h3>
              <button className="icon-btn" title="닫기" onClick={() => setPreview(false)}><i className="fa-solid fa-xmark"></i></button>
            </div>
            <div className="adm-modal-body">
              <div className="legal notice nt-preview">
                <NoticeArticle
                  preview
                  notice={{
                    title: form.title, notice_name: form.notice_name.trim() || null, base_date: form.base_date || null, body: form.body,
                    file_path: form.file_path || null, file_name: pdfName(form.file_name), file_size: form.file_size, published_at: form.published_at,
                  }}
                />
              </div>
            </div>
            <div className="adm-modal-foot">
              <button className="btn btn-out" onClick={() => setPreview(false)}>닫기</button>
            </div>
          </div>
        </div>
      )}

      <div className="card list-card">
        <div className="list-head">
          <h2>등록된 공고</h2>
          <span className="count">{items.length}개</span>
        </div>
        {loadErr ? (
          <div className="list-state">목록을 불러오지 못했습니다. (테이블이 없으면 supabase/notices-setup.sql 실행 필요)</div>
        ) : items.length === 0 ? (
          <div className="list-state">아직 등록된 공고가 없습니다. ‘새 공고 등록’으로 시작해 보세요.</div>
        ) : (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead><tr><th>제목</th><th>상태</th><th>게시 일시</th><th>첨부</th><th>관리</th></tr></thead>
              <tbody>
                {items.map((n) => (
                  <tr key={n.id}>
                    <td><div className="cell-title">{n.title}</div>{n.notice_name && <div className="cell-sub">{n.notice_name}</div>}</td>
                    <td className="nowrap">{n.published ? <span className="pill pill-green">공개</span> : <span className="pill pill-gray">비공개</span>}</td>
                    <td className="nowrap">{n.published && n.published_at ? noticeDateTime(n.published_at) : "—"}</td>
                    <td className="nowrap">{n.file_path ? <a href={noticeFileUrl(n.file_path)} target="_blank" rel="noopener noreferrer" title={n.file_name || "첨부파일"}><i className="fa-solid fa-file-pdf"></i> PDF</a> : "없음"}</td>
                    <td className="nowrap">
                      <div className="row-actions">
                        {n.published ? (
                          <button className="btn btn-out btn-sm" disabled={busyId === n.id} onClick={() => togglePublish(n)}>비공개로</button>
                        ) : (
                          <button className="btn btn-blue btn-sm" disabled={busyId === n.id} onClick={() => togglePublish(n)}>{busyId === n.id ? "처리 중…" : "공개하기"}</button>
                        )}
                        {n.published && <button className="icon-btn" title="사이트에서 보기" onClick={() => window.open(`/notice/${n.id}`, "_blank")}><i className="fa-solid fa-arrow-up-right-from-square"></i></button>}
                        <button className="icon-btn" title="수정" onClick={() => enterEdit(n)}><i className="fa-solid fa-pen"></i></button>
                        <button className="icon-btn del" title="삭제" disabled={busyId === n.id} onClick={() => del(n)}><i className="fa-solid fa-trash"></i></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
