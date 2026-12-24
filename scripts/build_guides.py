#!/usr/bin/env python3
"""이벤트모아 생활 가이드(/guides/) HTML 생성 스크립트.

`scripts/guides_content.py`의 글 목록을 읽어 `guides/{slug}.html` 12편과
허브 `guides/index.html`을 만듭니다. 디자인은 사이트 공통 화이트+블랙
모노톤 · 1px 구분선입니다.

사용법:
  python3 scripts/build_guides.py
  python3 scripts/build_guides.py --check   # 생성 결과가 파일과 같으면 0
"""
from __future__ import annotations

import argparse
import html
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import guides_content as gc  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
GUIDES_DIR = ROOT / "guides"
SITE = "https://eventmoa.pe.kr"
TODAY = "2026-12-24"

BASE_CSS = """
    :root {
      --bg: #ffffff;
      --surface-alt: #f8f9fa;
      --ink: #111111;
      --muted: #6b7280;
      --line: #e5e7eb;
    }
    * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
    body {
      margin: 0;
      font-family: 'Pretendard', -apple-system, BlinkMacSystemFont, 'Apple SD Gothic Neo', sans-serif;
      background: var(--bg);
      color: var(--ink);
      line-height: 1.75;
      -webkit-font-smoothing: antialiased;
      padding-bottom: calc(40px + env(safe-area-inset-bottom));
    }
    .topbar { border-bottom: 1px solid var(--line); background: var(--bg); position: sticky; top: 0; z-index: 10; }
    .topbar-inner {
      max-width: 720px; margin: 0 auto; padding: 14px 18px;
      display: flex; justify-content: space-between; align-items: center; gap: 12px;
    }
    .brand { flex: 0 0 auto; font-size: 18px; font-weight: 800; letter-spacing: -0.03em; color: var(--ink); text-decoration: none; }
    .top-nav {
      display: flex; align-items: center; gap: 14px; font-size: 13px; font-weight: 500;
      white-space: nowrap; overflow-x: auto; scrollbar-width: none;
    }
    .top-nav::-webkit-scrollbar { display: none; }
    .top-nav a { color: var(--muted); text-decoration: none; }
    .top-nav a:hover { color: var(--ink); }
    .top-nav a.current { color: var(--ink); font-weight: 700; }
    main { max-width: 720px; margin: 0 auto; padding: 24px 18px 0; }
    .crumb { display: flex; flex-wrap: wrap; gap: 6px; font-size: 12px; color: var(--muted); margin-bottom: 14px; }
    .crumb a { color: var(--muted); text-decoration: none; }
    .crumb a:hover { color: var(--ink); text-decoration: underline; }
    .eyebrow { margin: 0 0 6px; font-size: 12px; font-weight: 700; letter-spacing: 0.04em; color: var(--muted); }
    h1 { margin: 0 0 8px; font-size: 23px; font-weight: 700; letter-spacing: -0.025em; line-height: 1.35; }
    .updated { margin: 0 0 12px; font-size: 12px; color: var(--muted); }
    .lede { margin: 0 0 18px; font-size: 15px; color: #374151; }
    .toc { border-top: 1px solid var(--ink); border-bottom: 1px solid var(--line); padding: 12px 0; margin: 0 0 8px; font-size: 13px; }
    .toc strong { display: block; font-size: 12px; letter-spacing: 0.02em; margin-bottom: 6px; }
    .toc ol { margin: 0; padding-left: 18px; }
    .toc li { margin: 2px 0; }
    .toc a { color: #374151; text-decoration: none; }
    .toc a:hover { color: var(--ink); text-decoration: underline; }
    h2 {
      margin: 34px 0 12px; padding-top: 16px; border-top: 1px solid var(--ink);
      font-size: 17px; font-weight: 700; letter-spacing: -0.02em; line-height: 1.4;
    }
    h3 { margin: 20px 0 8px; font-size: 15px; font-weight: 700; letter-spacing: -0.01em; }
    p { margin: 10px 0; font-size: 15px; }
    ul, ol { margin: 10px 0; padding-left: 20px; font-size: 15px; }
    li { margin: 5px 0; }
    a { color: #111111; }
    .table-wrap { overflow-x: auto; margin: 14px 0; }
    table { width: 100%; border-collapse: collapse; font-size: 14px; line-height: 1.6; }
    th, td { border: 1px solid var(--line); padding: 9px 10px; text-align: left; vertical-align: top; }
    th { background: var(--surface-alt); font-weight: 700; white-space: nowrap; }
    td:first-child { font-weight: 600; }
    .checklist { list-style: none; padding-left: 0; margin: 12px 0; }
    .checklist li { position: relative; padding-left: 24px; margin: 7px 0; }
    .checklist li::before {
      content: ""; position: absolute; left: 0; top: 6px; width: 12px; height: 12px;
      border: 1px solid var(--ink); background: #ffffff;
    }
    .example { border: 1px solid var(--ink); padding: 14px 16px; margin: 16px 0; font-size: 14.5px; }
    .example .label { display: inline-block; font-size: 11px; font-weight: 700; letter-spacing: 0.04em; border: 1px solid var(--ink); padding: 1px 6px; margin-bottom: 8px; }
    .example p { margin: 6px 0; font-size: 14.5px; }
    .mistakes { border-left: 2px solid var(--ink); border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); border-right: 1px solid var(--line); padding: 12px 16px; margin: 16px 0; background: var(--surface-alt); font-size: 14.5px; }
    .mistakes ul { margin: 6px 0 0; font-size: 14.5px; }
    .note { font-size: 13px; color: var(--muted); }
    .cta-row { display: flex; flex-wrap: wrap; gap: 8px; margin: 18px 0 0; }
    .cta { display: inline-block; border: 1px solid var(--ink); color: var(--ink); text-decoration: none; font-size: 13.5px; font-weight: 600; padding: 9px 14px; }
    .cta.solid { background: var(--ink); color: #ffffff; }
    .related { border-top: 1px solid var(--line); margin-top: 34px; padding-top: 14px; }
    .related h2 { border-top: 0; margin: 0 0 8px; padding-top: 0; font-size: 15px; }
    .related ul { list-style: none; padding-left: 0; margin: 0; font-size: 14px; }
    .related li { padding: 8px 0; border-bottom: 1px solid var(--line); }
    .related a { text-decoration: none; font-weight: 600; }
    .related a:hover { text-decoration: underline; }
    .related span { display: block; color: var(--muted); font-size: 13px; font-weight: 400; }
    .pager { display: flex; justify-content: space-between; gap: 12px; margin-top: 18px; font-size: 13.5px; }
    .pager a { text-decoration: none; color: #374151; }
    .pager a:hover { color: var(--ink); text-decoration: underline; }
    .pager span { color: var(--muted); }
    .source { margin-top: 24px; font-size: 12.5px; color: var(--muted); line-height: 1.7; }
    .source a { color: #374151; }
    .disclaimer { font-size: 12.5px; color: var(--muted); border-top: 1px solid var(--line); padding-top: 10px; margin-top: 14px; }
    footer.footer {
      max-width: 720px; margin: 32px auto 0; padding: 18px 18px 0;
      border-top: 1px solid var(--line);
      display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px;
      font-size: 12px; color: var(--muted);
    }
    .footer-links { display: flex; flex-wrap: wrap; gap: 14px; }
    .footer a { color: var(--muted); text-decoration: none; }
    .footer a:hover { color: var(--ink); }
    /* 허브 */
    .hub-intro { margin-bottom: 8px; }
    .guide-list { list-style: none; padding: 0; margin: 18px 0 0; }
    .guide-card { border-top: 1px solid var(--line); padding: 16px 0 14px; }
    .guide-card:last-child { border-bottom: 1px solid var(--line); }
    .guide-card a { display: block; text-decoration: none; color: var(--ink); }
    .guide-card .no { font-size: 12px; color: var(--muted); font-variant-numeric: tabular-nums; }
    .guide-card h3 { margin: 4px 0 4px; font-size: 17px; font-weight: 700; letter-spacing: -0.02em; line-height: 1.4; }
    .guide-card a:hover h3 { text-decoration: underline; }
    .guide-card .desc { margin: 0; font-size: 13.5px; color: #4b5563; }
    .guide-card .meta { margin: 6px 0 0; font-size: 12px; color: var(--muted); }
    @media (max-width: 420px) {
      .topbar-inner { padding: 12px 16px; }
      .top-nav { gap: 10px; font-size: 12px; }
      h1 { font-size: 21px; }
    }
"""

TOP_NAV_ARTICLE = """      <nav class="top-nav" aria-label="주요 메뉴">
        <a href="../index.html">이벤트</a>
        <a href="../tools/year-end-tax.html">계산기</a>
        <a href="index.html" class="current" aria-current="page">생활 가이드</a>
        <a href="../saju-rx/">사주 처방전</a>
        <a href="../about.html">소개</a>
        <a href="../privacy.html">개인정보처리방침</a>
      </nav>"""

TOP_NAV_HUB = """      <nav class="top-nav" aria-label="주요 메뉴">
        <a href="../index.html">이벤트</a>
        <a href="../tools/year-end-tax.html">계산기</a>
        <a href="index.html" class="current" aria-current="page">생활 가이드</a>
        <a href="../saju-rx/">사주 처방전</a>
        <a href="../about.html">소개</a>
        <a href="../privacy.html">개인정보처리방침</a>
      </nav>"""

FOOTER = """  <footer class="footer">
    <span>© 2026 이벤트모아 · eventmoa.pe.kr</span>
    <div class="footer-links">
      <a href="../index.html">홈</a>
      <a href="index.html">생활 가이드</a>
      <a href="../tools/year-end-tax.html">계산기</a>
      <a href="../saju-rx/">사주 처방전</a>
      <a href="../about.html">소개</a>
      <a href="../privacy.html">개인정보처리방침</a>
      <a href="../contact.html">문의</a>
    </div>
  </footer>"""

ADSENSE = '  <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-3306346345355467" crossorigin="anonymous"></script>'


def strip_tags(fragment: str) -> str:
    text = re.sub(r"<[^>]+>", " ", fragment)
    text = html.unescape(text)
    return re.sub(r"\s+", " ", text).strip()


def body_text_length(body_html: str) -> int:
    return len(strip_tags(body_html))


def attr(value: str) -> str:
    return html.escape(value, quote=True)


def article_jsonld(g: dict) -> str:
    data = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "Article",
                "headline": g["h1"],
                "description": g["desc"],
                "inLanguage": "ko",
                "datePublished": TODAY,
                "dateModified": TODAY,
                "author": {"@type": "Organization", "name": "이벤트모아", "url": SITE + "/"},
                "publisher": {"@type": "Organization", "name": "이벤트모아", "url": SITE + "/"},
                "mainEntityOfPage": {"@type": "WebPage", "@id": f"{SITE}/guides/{g['slug']}.html"},
                "isPartOf": {"@type": "WebPage", "@id": f"{SITE}/guides/"},
            },
            {
                "@type": "BreadcrumbList",
                "itemListElement": [
                    {"@type": "ListItem", "position": 1, "name": "홈", "item": SITE + "/"},
                    {"@type": "ListItem", "position": 2, "name": "생활 가이드", "item": f"{SITE}/guides/"},
                    {"@type": "ListItem", "position": 3, "name": g["short"], "item": f"{SITE}/guides/{g['slug']}.html"},
                ],
            },
        ],
    }
    return json.dumps(data, ensure_ascii=False, indent=2)


def render_article(g: dict, index: int) -> str:
    slug = g["slug"]
    url = f"{SITE}/guides/{slug}.html"
    toc = "\n".join(
        f'          <li><a href="#{anchor}">{label}</a></li>' for anchor, label in g["toc"]
    )
    related = "\n".join(
        f'          <li><a href="{href}">{label}</a><span>{note}</span></li>'
        for href, label, note in g["related"]
    )
    prev_link = '<span>← 이전 가이드 없음</span>'
    next_link = '<span>다음 가이드 없음 →</span>'
    if index > 0:
        p = gc.GUIDES[index - 1]
        prev_link = f'<a href="{p["slug"]}.html">← {p["short"]}</a>'
    if index < len(gc.GUIDES) - 1:
        n = gc.GUIDES[index + 1]
        next_link = f'<a href="{n["slug"]}.html">{n["short"]} →</a>'

    return f"""<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <title>{attr(g["seo_title"])} | 이벤트모아 생활 가이드</title>
  <meta name="description" content="{attr(g["desc"])}" />
  <meta name="robots" content="index, follow, max-image-preview:large" />
  <meta name="author" content="이벤트모아" />
  <link rel="canonical" href="{url}" />
  <meta property="og:type" content="article" />
  <meta property="og:site_name" content="이벤트모아" />
  <meta property="og:locale" content="ko_KR" />
  <meta property="og:title" content="{attr(g["seo_title"])}" />
  <meta property="og:description" content="{attr(g["desc"])}" />
  <meta property="og:url" content="{url}" />
  <meta property="article:published_time" content="{TODAY}" />
  <meta property="article:modified_time" content="{TODAY}" />
  <meta name="twitter:card" content="summary" />
  <meta name="twitter:title" content="{attr(g["seo_title"])}" />
  <meta name="twitter:description" content="{attr(g["desc"])}" />
  <link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin />
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard-dynamic-subset.min.css" />
  <style>{BASE_CSS}  </style>
{ADSENSE}
  <script type="application/ld+json">
{article_jsonld(g)}
  </script>
</head>
<body>
  <header class="topbar">
    <div class="topbar-inner">
      <a class="brand" href="../index.html">이벤트모아</a>
{TOP_NAV_ARTICLE}
    </div>
  </header>

  <main>
    <nav class="crumb" aria-label="위치">
      <a href="../index.html">홈</a><span>/</span><a href="index.html">생활 가이드</a><span>/</span><span>{html.escape(g["short"])}</span>
    </nav>
    <p class="eyebrow">생활 가이드 {index + 1:02d} · {html.escape(g["category"])}</p>
    <h1>{html.escape(g["h1"])}</h1>
    <p class="updated">2026.12.24 기준 · {html.escape(g["basis"])}</p>
    <p class="lede">{html.escape(g["lead"])}</p>

    <nav class="toc" aria-label="목차">
      <strong>이 글에서 확인할 것</strong>
      <ol>
{toc}
      </ol>
    </nav>

{g["body"]}

    <section class="related" aria-label="함께 보면 좋은 것">
      <h2>함께 보면 좋은 것</h2>
      <ul>
{related}
      </ul>
    </section>

    <div class="pager">
      {prev_link}
      {next_link}
    </div>

    <p class="source">{g["sources"]}</p>
    <p class="disclaimer">{html.escape(g["disclaimer"])}</p>

    <div class="cta-row">
      <a class="cta solid" href="../index.html">오늘 마감 무료 이벤트 보러 가기 →</a>
      <a class="cta" href="index.html">생활 가이드 전체 보기</a>
    </div>
  </main>

{FOOTER}
</body>
</html>
"""


def render_hub() -> str:
    cards = []
    for i, g in enumerate(gc.GUIDES):
        length = body_text_length(g["body"])
        minutes = max(3, round(length / 420))
        cards.append(
            f"""        <li class="guide-card">
          <a href="{g['slug']}.html">
            <span class="no">{i + 1:02d} · {html.escape(g['category'])}</span>
            <h3>{html.escape(g['h1'])}</h3>
            <p class="desc">{html.escape(g['hub_desc'])}</p>
            <p class="meta">{g['basis']} · 본문 약 {length:,}자 · 읽는 데 {minutes}분</p>
          </a>
        </li>"""
        )
    card_html = "\n".join(cards)
    data = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "CollectionPage",
                "name": "이벤트모아 생활 가이드",
                "description": "연말정산·월세 세액공제·청년 임대주택·청약통장·알뜰폰·건강검진·포인트 정리까지, 공공 제도와 생활비를 직접 계산해 정리한 이벤트모아의 오리지널 생활 가이드 12편.",
                "inLanguage": "ko",
                "url": f"{SITE}/guides/",
                "isPartOf": {"@type": "WebPage", "@id": SITE + "/"},
            },
            {
                "@type": "ItemList",
                "itemListElement": [
                    {
                        "@type": "ListItem",
                        "position": i + 1,
                        "url": f"{SITE}/guides/{g['slug']}.html",
                        "name": g["h1"],
                    }
                    for i, g in enumerate(gc.GUIDES)
                ],
            },
        ],
    }
    return f"""<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <title>생활 가이드 | 이벤트모아</title>
  <meta name="description" content="연말정산 월세 세액공제·소득·세액공제 체크리스트, 서울 청년 임대주택·청약통장, 공공기관 이벤트 개인정보 구별법, 알뜰폰·고정비·카드 소득공제, 1인 가구 예산, 포인트 정리, 2026 건강검진까지 표와 체크리스트로 정리한 생활 가이드 12편." />
  <meta name="robots" content="index, follow, max-image-preview:large" />
  <meta name="author" content="이벤트모아" />
  <link rel="canonical" href="{SITE}/guides/" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="이벤트모아" />
  <meta property="og:locale" content="ko_KR" />
  <meta property="og:title" content="생활 가이드 | 이벤트모아" />
  <meta property="og:description" content="연말정산·청년 임대주택·알뜰폰·고정비·포인트·건강검진까지 표와 체크리스트로 정리한 생활 가이드 12편." />
  <meta property="og:url" content="{SITE}/guides/" />
  <meta name="twitter:card" content="summary" />
  <meta name="twitter:title" content="생활 가이드 | 이벤트모아" />
  <meta name="twitter:description" content="연말정산·청년 임대주택·알뜰폰·고정비·포인트·건강검진까지 표와 체크리스트로 정리한 생활 가이드 12편." />
  <link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin />
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/static/pretendard-dynamic-subset.min.css" />
  <style>{BASE_CSS}  </style>
{ADSENSE}
  <script type="application/ld+json">
{json.dumps(data, ensure_ascii=False, indent=2)}
  </script>
</head>
<body>
  <header class="topbar">
    <div class="topbar-inner">
      <a class="brand" href="../index.html">이벤트모아</a>
{TOP_NAV_HUB}
    </div>
  </header>

  <main>
    <nav class="crumb" aria-label="위치">
      <a href="../index.html">홈</a><span>/</span><span>생활 가이드</span>
    </nav>
    <section class="hub-intro">
      <p class="eyebrow">생활 가이드 · 12편</p>
      <h1>돈과 시간을 아껴 주는 생활 가이드</h1>
      <p class="updated">2026.12.24 기준 · 2026년 귀속 세법·2026년 공공기관 기준</p>
      <p class="lede">연말정산·월세 공제·청년 임대주택·청약통장·알뜰폰·고정비·포인트·건강검진처럼 해마다 반복되는 일을, 공식 자료에서 확인한 수치와 표·체크리스트·계산 예시로 정리했습니다. 각 글은 직접 계산해 볼 수 있는 계산기와 함께 이어집니다.</p>
    </section>

    <div class="cta-row" style="margin-top: 6px;">
      <a class="cta" href="../tools/year-end-tax.html">연말정산 계산기</a>
      <a class="cta" href="../tools/rent-tax-refund.html">월세 세액공제 계산기</a>
      <a class="cta" href="../tools/card-tax-deduction.html">카드 소득공제 계산기</a>
      <a class="cta" href="../saju-rx/">사주 개운 처방전</a>
    </div>

    <ol class="guide-list" style="list-style: none; padding-left: 0;">
{card_html}
    </ol>

    <p class="source">각 가이드는 국세청·국민건강보험공단·국가데이터처·여신금융협회·공정거래위원회·한국정보통신진흥협회 등 공개 자료를 2026년 12월 24일에 확인해 작성했습니다. 제도는 바뀔 수 있으니 실제 신청·신고 전에 원문 기관의 안내를 다시 확인해 주세요.</p>
  </main>

{FOOTER}
</body>
</html>
"""


def build() -> dict[str, str]:
    files: dict[str, str] = {}
    for i, g in enumerate(gc.GUIDES):
        files[f"{g['slug']}.html"] = render_article(g, i)
    files["index.html"] = render_hub()
    return files


def main() -> int:
    parser = argparse.ArgumentParser(description="생활 가이드 HTML 생성")
    parser.add_argument("--check", action="store_true", help="파일이 생성 결과와 같으면 0, 다르면 1")
    args = parser.parse_args()

    files = build()
    if args.check:
        stale = []
        for name, text in files.items():
            p = GUIDES_DIR / name
            if not p.exists() or p.read_text(encoding="utf-8") != text:
                stale.append(name)
        if stale:
            print("가이드 파일이 최신이 아닙니다:", ", ".join(stale))
            return 1
        print(f"가이드 최신 상태입니다: {len(gc.GUIDES)}편 + 허브")
        return 0

    GUIDES_DIR.mkdir(exist_ok=True)
    for name, text in files.items():
        (GUIDES_DIR / name).write_text(text, encoding="utf-8")
    print(f"생활 가이드 {len(gc.GUIDES)}편 + 허브를 만들었습니다: guides/")
    for g in gc.GUIDES:
        print(f"  {g['slug']:38s} 본문 {body_text_length(g['body']):5d}자")
    return 0


if __name__ == "__main__":
    sys.exit(main())
