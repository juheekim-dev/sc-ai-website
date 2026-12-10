import Link from "next/link";
import { type Notice } from "@/lib/supabase";
import { baseDateLong, noticeDateLong, noticeFileSize, noticeFileUrl, noticeParagraphs } from "@/lib/notice";

type Props = {
  notice: Pick<Notice, "title" | "notice_name" | "base_date" | "body" | "file_path" | "file_name" | "file_size" | "published_at">;
  // 어드민 미리보기 — 목록으로 가는 링크를 빼고, 게시일이 없으면 안내 문구를 넣는다
  preview?: boolean;
};

// 공고 한 건 — 공개 페이지(/notice/[id])와 어드민 미리보기가 같이 쓴다.
// 순서: 제목·게시일 → 본문 → 공고 정보 표(본문의 '아래와 같이 공고합니다'에 이어지는 공고명·기준일·첨부파일)
export default function NoticeArticle({ notice, preview = false }: Props) {
  const paras = noticeParagraphs(notice.body);
  const fileName = notice.file_name?.trim() || "공고문.pdf";
  const hasInfo = !!(notice.notice_name || notice.base_date || notice.file_path);
  const posted = notice.published_at ? noticeDateLong(notice.published_at) : preview ? "공개하는 시각으로 기록됩니다" : "";

  return (
    <article>
      {!preview && (
        <Link href="/notice" className="nt-back"><i className="fa-solid fa-arrow-left"></i> 전자공고</Link>
      )}
      <div className="legal-head">
        <h1>{notice.title || "(제목 없음)"}</h1>
        <p className="legal-meta">
          {posted && <>게시일 {posted}<span className="nt-dot" aria-hidden="true">·</span></>}주식회사 세컨드팀
        </p>
      </div>

      {paras.length > 0 && (
        <div className="nt-body">
          {paras.map((p, i) => <p key={i}>{p}</p>)}
        </div>
      )}

      {hasInfo && (
        <table className="nt-info">
          <tbody>
            {notice.notice_name && <tr><th scope="row">공고명</th><td>{notice.notice_name}</td></tr>}
            {notice.base_date && <tr><th scope="row">기준일</th><td>{baseDateLong(notice.base_date)}</td></tr>}
            {notice.file_path && (
              <tr>
                <th scope="row">첨부파일</th>
                <td>
                  <a className="nt-file" href={noticeFileUrl(notice.file_path)} target="_blank" rel="noopener noreferrer">
                    <i className="fa-solid fa-file-pdf"></i>{fileName}
                  </a>
                  {notice.file_size ? <span className="nt-size">{noticeFileSize(notice.file_size)}</span> : null}
                  <a className="nt-dl" href={noticeFileUrl(notice.file_path, fileName)}>
                    <i className="fa-solid fa-download"></i>내려받기
                  </a>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      )}

      {!preview && (
        <div className="nt-foot">
          <Link href="/notice" className="nt-list-btn"><i className="fa-solid fa-list-ul"></i>목록으로</Link>
        </div>
      )}
    </article>
  );
}
