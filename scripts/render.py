#!/usr/bin/env python3
"""이벤트모아 index.html 정적 렌더링 스크립트.

index.html 안의 `const EVENTS = [...]` 배열을 읽어, 기준 날짜(한국 시간)에
진행 중인 이벤트만 골라 카드 HTML·건수·기준 날짜를 index.html 본문에
직접 써 넣습니다. JavaScript를 실행하지 않는 크롤러도 전체 목록을 읽을 수
있고, 브라우저에서는 기존 스크립트의 render()가 그대로 다시 그려 필터·완료
체크·D-day 계산이 동작합니다.

사용법:
  python3 scripts/render.py                 # 한국 시간 오늘 기준
  python3 scripts/render.py --date 2026-12-17
  python3 scripts/render.py --check         # 최신 상태가 아니면 종료 코드 1
"""
from __future__ import annotations

import argparse
import datetime as dt
import html
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
INDEX = ROOT / "index.html"
KST = dt.timezone(dt.timedelta(hours=9))

CATEGORY_LABELS = {
    "survey": "공공·설문",
    "finance": "금융·연금",
    "culture": "문화·방송",
    "quiz": "퀴즈·캠페인",
}

START_MARK = "<!-- STATIC_EVENTS_START -->"
END_MARK = "<!-- STATIC_EVENTS_END -->"


def esc_text(value: str) -> str:
    return html.escape(str(value), quote=False)


def esc_attr(value: str) -> str:
    return html.escape(str(value), quote=True)


def extract_events(doc: str) -> list[dict]:
    m = re.search(r"const EVENTS = \[(.*?)\n\s*\];", doc, re.S)
    if not m:
        raise SystemExit("EVENTS 배열을 찾지 못했습니다.")
    body = m.group(1)
    # JS 객체 리터럴의 따옴표 없는 키를 JSON 키로 바꿔 파싱합니다.
    quoted = re.sub(
        r"(?m)^(\s*)([A-Za-z_][A-Za-z0-9_]*)(\s*):", r'\1"\2"\3:', body
    )
    try:
        return json.loads("[" + quoted + "]")
    except json.JSONDecodeError as exc:
        raise SystemExit(f"EVENTS 배열을 해석하지 못했습니다: {exc}")


def category_of(ev: dict) -> str:
    if ev.get("category") in CATEGORY_LABELS:
        return ev["category"]
    title = ev.get("title", "")
    if re.search(r"퀴즈|초성|OX|캠페인", title, re.I):
        return "quiz"
    if re.search(r"연금|금융|은행|보험|카드|세액|소득공제", title):
        return "finance"
    if re.search(r"신문|방송|문화|전시|언론|미디어", title):
        return "culture"
    return "survey"


def days_left(deadline: str, today: dt.date) -> int:
    y, m, d = (int(part) for part in deadline.split("-"))
    return (dt.date(y, m, d) - today).days


def dday_text(days: int) -> str:
    return "오늘 마감" if days <= 0 else f"D-{days}"


def render_card(ev: dict, today: dt.date) -> str:
    left = days_left(ev["deadline"], today)
    urgent = left <= 0
    cat = category_of(ev)
    ev_id = esc_attr(ev["id"])
    url = esc_attr(ev["url"])
    classes = "row" + (" is-urgent" if urgent else "")
    badge_cls = "badge-urgent" if urgent else "badge-normal"
    no_login = (
        '<span class="badge-nologin">로그인 불필요</span>'
        if ev.get("noLogin")
        else ""
    )
    return f"""          <article class="{classes}" data-cat="{cat}">
            <div class="row-top">
              <div class="badges">
                <span class="badge {badge_cls}">{dday_text(left)}</span>
                <span class="cat-label">{CATEGORY_LABELS[cat]}</span>
                {no_login}
              </div>
              <span class="time-tag">{esc_text(ev.get("minutes", ""))}</span>
            </div>
            <div>
              <h2 class="row-title">{esc_text(ev["title"])}</h2>
              <p class="row-prize">경품 · <span>{esc_text(ev["prize"])}</span></p>
            </div>
            <div class="row-actions">
              <button class="btn-check" onclick="toggleDone('{ev_id}')">완료 체크</button>
              <div class="row-links">
                <a class="link-guide" href="posts/{ev_id}.html">가이드</a>
                <a class="link-go" href="{url}" target="_blank" rel="noopener">바로 응모</a>
              </div>
            </div>
          </article>"""


AD_SLOT = """          <div class="ad-slot" style="margin: 0;">
            <strong>AD</strong>
            인피드 광고 영역 (피드 3번째 아래 자동 노출)
          </div>"""


def render_list(events: list[dict], today: dt.date) -> str:
    open_events = [ev for ev in events if days_left(ev["deadline"], today) >= 0]
    parts = []
    for index, ev in enumerate(open_events):
        parts.append(render_card(ev, today))
        if index == 2:
            parts.append(AD_SLOT)
    return "\n".join(parts)


def render_doc(doc: str, today: dt.date) -> tuple[str, dict]:
    events = extract_events(doc)
    open_events = [ev for ev in events if days_left(ev["deadline"], today) >= 0]
    total = len(open_events)
    urgent = sum(1 for ev in open_events if days_left(ev["deadline"], today) <= 0)
    date_ko = f"{today.year}년 {today.month}월 {today.day}일 기준"

    new_doc, n = re.subn(
        r'(<div class="intro-meta">)[^<]*(</div>)',
        rf"\g<1>{date_ko} · 매일 12:30 업데이트\g<2>",
        doc,
        count=1,
    )
    if n != 1:
        raise SystemExit("intro-meta 영역을 찾지 못했습니다.")

    for stat_id, value in (
        ("stat-total", total),
        ("stat-urgent", urgent),
        ("stat-done", 0),
    ):
        new_doc, n = re.subn(
            rf'(<strong id="{stat_id}">)\d*(</strong>)',
            rf"\g<1>{value}\g<2>",
            new_doc,
            count=1,
        )
        if n != 1:
            raise SystemExit(f"{stat_id} 영역을 찾지 못했습니다.")

    if START_MARK not in new_doc or END_MARK not in new_doc:
        raise SystemExit(
            "index.html에 STATIC_EVENTS_START / STATIC_EVENTS_END 마커가 필요합니다."
        )
    list_html = render_list(events, today)
    new_doc = re.sub(
        re.escape(START_MARK) + r".*?" + re.escape(END_MARK),
        lambda _m: f"{START_MARK}\n{list_html}\n          {END_MARK}",
        new_doc,
        count=1,
        flags=re.S,
    )
    stats = {"total": total, "urgent": urgent, "date": date_ko}
    return new_doc, stats


def main() -> int:
    parser = argparse.ArgumentParser(description="이벤트모아 index.html 정적 렌더링")
    parser.add_argument("--date", help="기준 날짜 YYYY-MM-DD (기본: 한국 시간 오늘)")
    parser.add_argument(
        "--check",
        action="store_true",
        help="index.html이 이미 최신이면 0, 아니면 1로 끝납니다.",
    )
    args = parser.parse_args()

    if args.date:
        today = dt.date.fromisoformat(args.date)
    else:
        today = dt.datetime.now(KST).date()

    doc = INDEX.read_text(encoding="utf-8")
    new_doc, stats = render_doc(doc, today)

    if args.check:
        if new_doc != doc:
            print("index.html 정적 목록이 기준 날짜와 다릅니다.")
            return 1
        print(
            f"최신 상태입니다: {stats['date']} 진행 중 {stats['total']}건"
            f" (오늘 마감 {stats['urgent']}건)"
        )
        return 0

    INDEX.write_text(new_doc, encoding="utf-8")
    print(
        f"index.html 갱신 완료: {stats['date']} 진행 중 {stats['total']}건"
        f" (오늘 마감 {stats['urgent']}건)"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
