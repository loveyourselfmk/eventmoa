#!/usr/bin/env python3
"""이벤트모아 정적 렌더링·정리 스크립트.

이 스크립트가 하는 일 (매일 0시 자동 업데이트에서 `python3 scripts/render.py`로 실행):

1. index.html 안의 `const EVENTS = [...]` 배열을 읽어, 기준 날짜(한국 시간)에
   진행 중인 이벤트만 골라 카드 HTML·건수·기준 날짜를 index.html 본문
   (`STATIC_EVENTS_START` ~ `STATIC_EVENTS_END`)에 직접 써 넣습니다.
   카드의 '바로 응모' 외부 링크에는 rel="nofollow noopener"가 붙습니다.
2. posts/*.html(짧은 개별 이벤트 가이드 페이지)이 구글 품질 평가에서
   얇은 페이지로 잡히지 않도록 `<meta name="robots" content="noindex, follow" />`를
   넣고, 외부 이벤트·설문 링크에 rel="nofollow noopener"(제휴 링크는
   rel="sponsored nofollow noopener")를 붙입니다. 새로 추가된 posts/*.html도
   자동으로 처리됩니다.
3. sitemap.xml을 이 스크립트가 직접 만듭니다. 홈, 생활 가이드 허브 + 12편,
   계산기 4종, 사주 개운 처방전(/saju-rx/), 소개·개인정보처리방침·문의만
   담고 posts/*.html은 넣지 않습니다. (자동 업데이트 루틴이 sitemap.xml을
   다시 써도 render.py가 마지막에 규칙대로 되돌립니다.)
4. guides/·saju-rx/ 같은 오리지널 콘텐츠 파일은 건드리지 않습니다.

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
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parent.parent
INDEX = ROOT / "index.html"
SITEMAP = ROOT / "sitemap.xml"
POSTS_DIR = ROOT / "posts"
GUIDES_DIR = ROOT / "guides"
SAJU_INDEX = ROOT / "saju-rx" / "index.html"
KST = dt.timezone(dt.timedelta(hours=9))
SITE = "https://eventmoa.pe.kr"

CATEGORY_LABELS = {
    "survey": "공공·설문",
    "finance": "금융·연금",
    "culture": "문화·방송",
    "quiz": "퀴즈·캠페인",
}

START_MARK = "<!-- STATIC_EVENTS_START -->"
END_MARK = "<!-- STATIC_EVENTS_END -->"

NOINDEX_TAG = '<meta name="robots" content="noindex, follow" />'
ROBOTS_META_RE = re.compile(r'<meta\s+name=["\']robots["\'][^>]*>', re.I)
ANCHOR_RE = re.compile(r"<a\b[^>]*>", re.I)

# sitemap에 넣는 고정 페이지 (경로, lastmod, changefreq, priority)
# 생활 가이드 허브·12편은 guides/ 폴더에서 자동으로 찾습니다.
FIXED_PAGES = [
    ("/guides/", "weekly", "0.9", None),  # lastmod는 가이드 최신 수정일
    ("/tools/year-end-tax.html", "monthly", "0.95", "2026-12-24"),
    ("/tools/rent-tax-refund.html", "monthly", "0.9", "2026-12-24"),
    ("/tools/card-tax-deduction.html", "monthly", "0.9", "2026-12-24"),
    ("/tools/savings-interest.html", "monthly", "0.9", "2026-12-24"),
    ("/saju-rx/", "monthly", "0.9", "2026-12-24"),
    ("/about.html", "monthly", "0.6", "2026-12-24"),
    ("/privacy.html", "monthly", "0.5", "2026-12-24"),
    ("/contact.html", "monthly", "0.5", "2026-12-24"),
]
GUIDE_PRIORITY = "0.8"
GUIDE_CHANGEFREQ = "monthly"
DEFAULT_GUIDE_LASTMOD = "2026-12-24"


def esc_text(value: str) -> str:
    return html.escape(str(value), quote=False)


def esc_attr(value: str) -> str:
    return html.escape(str(value), quote=True)


# ---------------------------------------------------------------- 이벤트 렌더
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
                <a class="link-go" href="{url}" target="_blank" rel="nofollow noopener">바로 응모</a>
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


# ---------------------------------------------------------------- posts 정리
def ensure_noindex(doc: str) -> str:
    """posts/*.html head에 noindex, follow 메타 태그를 보장합니다."""
    matches = list(ROBOTS_META_RE.finditer(doc))
    if matches:
        first = matches[0]
        tag = first.group(0)
        if re.search(r"noindex", tag, re.I) and re.search(r"follow", tag, re.I):
            return doc
        return doc[: first.start()] + NOINDEX_TAG + doc[first.end():]
    m = re.search(r"</title>", doc, re.I)
    if m:
        return doc[: m.end()] + "\n  " + NOINDEX_TAG + doc[m.end():]
    m = re.search(r"</head>", doc, re.I)
    if m:
        return doc[: m.start()] + "  " + NOINDEX_TAG + "\n" + doc[m.start():]
    return doc


def _rewrite_anchor(tag: str) -> str:
    """외부 링크의 rel을 sponsored / nofollow noopener로 정리합니다."""
    href_m = re.search(r'href=["\']([^"\']+)["\']', tag, re.I)
    if not href_m:
        return tag
    href = href_m.group(1).strip()
    if not re.match(r"https?://", href, re.I):
        return tag
    host = (urlparse(href).hostname or "").lower()
    if host in ("eventmoa.pe.kr", "www.eventmoa.pe.kr"):
        return tag

    rel_m = re.search(r'rel=["\']([^"\']*)["\']', tag, re.I)
    tokens = rel_m.group(1).split() if rel_m else []
    is_affiliate = any(t.lower() == "sponsored" for t in tokens) or bool(
        re.search(r'data-(?:affiliate|sponsored)', tag, re.I)
    )
    wanted = ["sponsored", "nofollow", "noopener"] if is_affiliate else ["nofollow", "noopener"]
    new_rel = f'rel="{" ".join(wanted)}"'
    if rel_m:
        tag = tag[: rel_m.start()] + new_rel + tag[rel_m.end():]
    else:
        tag = tag[:-1].rstrip() + f" {new_rel}>"
    if not re.search(r'target=["\']', tag, re.I):
        tag = tag[:-1].rstrip() + ' target="_blank">'
    return tag


def normalize_external_links(doc: str) -> str:
    return ANCHOR_RE.sub(lambda m: _rewrite_anchor(m.group(0)), doc)


def process_posts() -> tuple[dict[str, str], list[str]]:
    """posts/*.html에 noindex와 외부 링크 rel 규칙을 적용합니다.

    반환: (바뀐 파일 {경로: 새 내용}, 문제 목록)
    """
    changed: dict[str, str] = {}
    problems: list[str] = []
    if not POSTS_DIR.exists():
        return changed, problems
    for path in sorted(POSTS_DIR.glob("*.html")):
        old = path.read_text(encoding="utf-8")
        new = ensure_noindex(old)
        new = normalize_external_links(new)
        if new != old:
            changed[path.name] = new
        if not (re.search(r"noindex", new, re.I) and re.search(r"follow", new, re.I)):
            problems.append(f"{path.name}: noindex 메타 태그 없음")
        for tag in ANCHOR_RE.findall(new):
            href_m = re.search(r'href=["\']([^"\']+)["\']', tag, re.I)
            if not href_m or not re.match(r"https?://", href_m.group(1), re.I):
                continue
            host = (urlparse(href_m.group(1)).hostname or "").lower()
            if host in ("eventmoa.pe.kr", "www.eventmoa.pe.kr"):
                continue
            rel_m = re.search(r'rel=["\']([^"\']*)["\']', tag, re.I)
            rel = rel_m.group(1) if rel_m else ""
            if "nofollow" not in rel:
                problems.append(f"{path.name}: 외부 링크에 nofollow 없음 ({href_m.group(1)[:60]})")
    return changed, problems


# ---------------------------------------------------------------- sitemap
def guide_files_in_order() -> list[tuple[str, str]]:
    """guides/ 허브에 나열된 순서대로 (slug, lastmod) 목록을 만듭니다."""
    hub = GUIDES_DIR / "index.html"
    slugs: list[str] = []
    if hub.exists():
        hub_doc = hub.read_text(encoding="utf-8")
        list_m = re.search(r'<ol class="guide-list".*?</ol>', hub_doc, re.S)
        if list_m:
            slugs = re.findall(r'href="([a-z0-9\-]+)\.html"', list_m.group(0))
    if GUIDES_DIR.exists():
        for p in sorted(GUIDES_DIR.glob("*.html")):
            if p.stem != "index" and p.stem not in slugs:
                slugs.append(p.stem)
    result = []
    for slug in slugs:
        p = GUIDES_DIR / f"{slug}.html"
        if not p.exists():
            continue
        doc = p.read_text(encoding="utf-8")
        m = re.search(
            r'<meta\s+property=["\']article:modified_time["\']\s+content=["\']([0-9]{4}-[0-9]{2}-[0-9]{2})["\']',
            doc,
        )
        result.append((slug, m.group(1) if m else DEFAULT_GUIDE_LASTMOD))
    return result


def build_sitemap(today: dt.date) -> str:
    guides = guide_files_in_order()
    hub_lastmod = max((lm for _, lm in guides), default=DEFAULT_GUIDE_LASTMOD)

    entries: list[tuple[str, str, str, str]] = [
        (f"{SITE}/", today.isoformat(), "daily", "1.0"),
    ]
    for path, changefreq, priority, lastmod in FIXED_PAGES:
        entries.append(
            (f"{SITE}{path}", lastmod or hub_lastmod, changefreq, priority)
        )
        if path == "/guides/":
            for slug, lm in guides:
                entries.append(
                    (f"{SITE}/guides/{slug}.html", lm, GUIDE_CHANGEFREQ, GUIDE_PRIORITY)
                )

    lines = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ]
    for loc, lastmod, changefreq, priority in entries:
        lines.extend(
            [
                "  <url>",
                f"    <loc>{html.escape(loc)}</loc>",
                f"    <lastmod>{lastmod}</lastmod>",
                f"    <changefreq>{changefreq}</changefreq>",
                f"    <priority>{priority}</priority>",
                "  </url>",
            ]
        )
    lines.append("</urlset>")
    return "\n".join(lines) + "\n"


# ---------------------------------------------------------------- 구조 검사
def verify_site(doc: str) -> list[str]:
    problems: list[str] = []
    if 'href="guides/"' not in doc:
        problems.append("index.html: 상단 내비게이션·본문에 guides/ 링크 없음")
    if 'href="saju-rx/"' not in doc:
        problems.append("index.html: saju-rx/ 링크 없음")
    for tag in re.findall(r'<a[^>]*class="link-go"[^>]*>|class=\\"link-go\\"[^>]*', doc):
        if 'rel="nofollow noopener"' not in tag.replace('\\"', '"'):
            problems.append("index.html: 바로 응모 링크에 rel=\"nofollow noopener\" 없음")
            break
    if not (GUIDES_DIR / "index.html").exists():
        problems.append("guides/index.html 없음")
    guides = guide_files_in_order()
    if len(guides) < 12:
        problems.append(f"guides/ 글이 {len(guides)}편뿐입니다 (12편 이상 필요)")
    for slug, _ in guides:
        gdoc = (GUIDES_DIR / f"{slug}.html").read_text(encoding="utf-8")
        if 'noindex' in gdoc:
            problems.append(f"guides/{slug}.html: noindex가 들어 있음")
        if f'rel="canonical" href="{SITE}/guides/{slug}.html"' not in gdoc:
            problems.append(f"guides/{slug}.html: canonical 없음")
    if SAJU_INDEX.exists():
        sdoc = SAJU_INDEX.read_text(encoding="utf-8")
        if 'noindex' in sdoc:
            problems.append("saju-rx/index.html: noindex가 들어 있음")
    else:
        problems.append("saju-rx/index.html 없음")
    return problems


def main() -> int:
    parser = argparse.ArgumentParser(description="이벤트모아 index.html 정적 렌더링")
    parser.add_argument("--date", help="기준 날짜 YYYY-MM-DD (기본: 한국 시간 오늘)")
    parser.add_argument(
        "--check",
        action="store_true",
        help="index.html·sitemap.xml·posts 규칙이 이미 최신이면 0, 아니면 1로 끝납니다.",
    )
    args = parser.parse_args()

    if args.date:
        today = dt.date.fromisoformat(args.date)
    else:
        today = dt.datetime.now(KST).date()

    doc = INDEX.read_text(encoding="utf-8")
    new_doc, stats = render_doc(doc, today)
    post_changes, post_problems = process_posts()
    sitemap_text = build_sitemap(today)
    old_sitemap = SITEMAP.read_text(encoding="utf-8") if SITEMAP.exists() else ""
    sitemap_changed = sitemap_text != old_sitemap

    if args.check:
        problems = list(post_problems)
        if new_doc != doc:
            problems.append("index.html 정적 목록이 기준 날짜와 다릅니다")
        if post_changes:
            problems.append(
                "posts 정리가 필요한 파일: " + ", ".join(sorted(post_changes))
            )
        if sitemap_changed:
            problems.append("sitemap.xml이 규칙과 다릅니다")
        problems.extend(verify_site(new_doc))
        if problems:
            print("최신 상태가 아닙니다:")
            for p in problems:
                print(" -", p)
            return 1
        print(
            f"최신 상태입니다: {stats['date']} 진행 중 {stats['total']}건"
            f" (오늘 마감 {stats['urgent']}건) · 가이드 {len(guide_files_in_order())}편"
            f" · sitemap {sitemap_text.count('<url>')}개 URL · posts noindex·rel 확인"
        )
        return 0

    if new_doc != doc:
        INDEX.write_text(new_doc, encoding="utf-8")
    for name, text in post_changes.items():
        (POSTS_DIR / name).write_text(text, encoding="utf-8")
    if sitemap_changed:
        SITEMAP.write_text(sitemap_text, encoding="utf-8")

    print(
        f"index.html 갱신 완료: {stats['date']} 진행 중 {stats['total']}건"
        f" (오늘 마감 {stats['urgent']}건)"
    )
    print(
        f"posts 정리 {len(post_changes)}건 · sitemap {sitemap_text.count('<url>')}개 URL"
        f" {'갱신' if sitemap_changed else '변동 없음'}"
    )
    for p in post_problems:
        print(" !", p)
    return 0


if __name__ == "__main__":
    sys.exit(main())
