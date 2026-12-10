import Link from "next/link";
import { type NoticeListItem } from "@/lib/supabase";
import { noticeDateDots } from "@/lib/notice";

// 전자공고 목록 표 — 번호는 최신 글이 가장 큰 수(게시판 관례). 휴대폰에선 notice.css 가 한 줄씩으로 바꾼다.
export default function NoticeTable({ items }: { items: NoticeListItem[] }) {
  return (
    <table className="nt-list">
      <thead>
        <tr>
          <th scope="col" className="t-no">번호</th>
          <th scope="col" className="t-title">제목</th>
          <th scope="col" className="t-date">게시일</th>
        </tr>
      </thead>
      <tbody>
        {items.map((n, i) => (
          <tr key={n.id}>
            <td className="t-no">{items.length - i}</td>
            <td className="t-title">
              <Link href={`/notice/${n.id}`}>{n.title}</Link>
              {n.file_path && (
                <span className="nt-clip" title="첨부파일 있음">
                  <i className="fa-solid fa-file-pdf" aria-hidden="true"></i>
                  <span className="nt-sr">첨부파일 있음</span>
                </span>
              )}
            </td>
            <td className="t-date">{noticeDateDots(n.published_at)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
