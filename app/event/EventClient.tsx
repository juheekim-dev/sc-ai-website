"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { STATUS_LABEL, applyRange, type EventItem, type EventStatus } from "@/lib/events";

type Row = EventItem & { status: EventStatus };

// 필터 탭 — 블로그는 카테고리, 이벤트는 모집 상태로 나눈다
const TABS: { key: "전체" | EventStatus; label: string }[] = [
  { key: "전체", label: "전체" },
  { key: "open", label: "모집 중" },
  { key: "upcoming", label: "모집 예정" },
  { key: "closed", label: "모집 마감" },
];

// 검색창은 카드가 충분히 쌓였을 때만 띄운다. 한두 건일 때는 검색이 오히려 방해가 된다
const SEARCH_MIN = 4;

export default function EventClient({ events }: { events: Row[] }) {
  const [activeTab, setActiveTab] = useState<"전체" | EventStatus>("전체");
  const [query, setQuery] = useState("");

  const showSearch = events.length >= SEARCH_MIN;
  // 모집 중·예정 행사가 없으면(행사와 행사 사이) 다음 행사 안내 카드를 띄운다
  const showNext = !events.some((e) => e.status !== "closed");
  const q = query.trim().toLowerCase();

  const tabs = useMemo(
    () => TABS.filter((t) => t.key === "전체" || events.some((e) => e.status === t.key)),
    [events],
  );

  const filtered = useMemo(() => {
    let list = activeTab === "전체" ? events : events.filter((e) => e.status === activeTab);
    if (q) {
      list = list.filter((e) =>
        [e.title, e.excerpt, e.period, STATUS_LABEL[e.status]].join(" ").toLowerCase().includes(q),
      );
    }
    return list;
  }, [events, activeTab, q]);

  return (
    <>
      <section className="blog-head">
        <div className="wrap">
          <h1>
            직접 해보는
            <br />
            AI 면접 이벤트
          </h1>
          <p className="lead">취업 전에 AI 면접을 실전처럼 겪어 볼 수 있는 자리를 엽니다.</p>

          {showSearch && (
            <div className="blog-search">
              <i className="fa-solid fa-magnifying-glass"></i>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="키워드로 이벤트 검색"
                aria-label="이벤트 검색"
              />
              {query && (
                <button
                  type="button"
                  className="blog-search-clear"
                  aria-label="검색어 지우기"
                  onClick={() => setQuery("")}
                >
                  <i className="fa-solid fa-xmark"></i>
                </button>
              )}
            </div>
          )}

          {tabs.length > 2 && ( // '전체' + 상태 두 가지 이상일 때만 — 상태가 하나뿐이면 고를 게 없다
            <div className="blog-filter">
              {tabs.map((t) => (
                <button
                  key={t.key}
                  className={t.key === activeTab ? "active" : undefined}
                  onClick={() => setActiveTab(t.key)}
                >
                  {t.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="blog-list">
        <div className="wrap">
          {filtered.length === 0 ? (
            <div className="blog-state">
              <i className="fa-regular fa-folder-open"></i>
              <p>해당하는 이벤트가 없습니다.</p>
            </div>
          ) : (
            <>
              {q && (
                <div className="blog-result-count">
                  &lsquo;{query.trim()}&rsquo; 검색 결과 {filtered.length}건
                </div>
              )}
              {/* 2026-12-01 게시판형 목록(시안 A) — 한 줄에 상태 · 이벤트명(+한 줄 소개) · 모집 기간.
                  행사가 해마다 쌓여도 한 화면에서 훑을 수 있게. 줄 전체가 상세 링크다.
                  모집 중·예정 행사가 하나도 없으면(행사 사이 기간) 맨 위에 '다음 이벤트 준비 중' 줄을 둔다. */}
              <div className="ev-board">
                <div className="ev-board__head" aria-hidden="true">
                  <span>상태</span>
                  <span>이벤트</span>
                  <span>모집 기간</span>
                  <span></span>
                </div>
                {showNext && activeTab === "전체" && !q && (
                  <div className="ev-board__row is-next">
                    <span className="ev-status upcoming">준비 중</span>
                    <div className="ev-board__body">
                      <h2 className="ev-board__title">다음 AI 면접 이벤트를 준비하고 있어요</h2>
                      <p className="ev-board__sub">일정이 정해지면 이 페이지에서 가장 먼저 알려드립니다.</p>
                    </div>
                    <span className="ev-board__date">—</span>
                    <span></span>
                  </div>
                )}
                {filtered.map((e) => (
                  <Link key={e.slug} href={`/event/${e.slug}`} className="ev-board__row">
                    <span className={`ev-status ${e.status}`}>{STATUS_LABEL[e.status]}</span>
                    <div className="ev-board__body">
                      <h2 className="ev-board__title">{e.title}</h2>
                      <p className="ev-board__sub">{e.lead || e.excerpt}</p>
                    </div>
                    <span className="ev-board__date">{applyRange(e)}</span>
                    <i className="fa-solid fa-chevron-right ev-board__arrow" aria-hidden="true"></i>
                  </Link>
                ))}
              </div>
            </>
          )}
        </div>
      </section>
    </>
  );
}
