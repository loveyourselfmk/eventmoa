#!/usr/bin/env python3
"""Node이 없는 환경에서 QuickJS로 같은 테스트(suite.js)를 실행하는 보조 러너.
사용법: python3 tests/run-quickjs.py
"""
import json
import pathlib
import sys

try:
    import quickjs
except ImportError:
    sys.stderr.write("quickjs 모듈이 필요합니다: pip install quickjs\n")
    sys.exit(2)

root = pathlib.Path(__file__).resolve().parent.parent
ctx = quickjs.Context()
ctx.eval("var console = { log: function(){ __log(Array.prototype.slice.call(arguments).join(' ')); } };")
logs = []
ctx.add_callable("__log", lambda s: logs.append(s) or None)
# 결과 화면·PNG 소스에 대한 정적 검증용 (테두리·스탬프·개인정보 문구)
sources = {}
for rel in ["index.html", "css/style.css", "js/app.js", "js/canvas.js", "js/prescriptions.js", "js/year2027.js"]:
    sources[rel] = (root / rel).read_text(encoding="utf-8")
ctx.eval("var __SOURCES__ = " + json.dumps(sources) + ";")
for rel in ["js/manseryeok.js", "js/prescriptions.js", "js/year2027.js", "js/canvas.js", "tests/suite.js"]:
    ctx.eval((root / rel).read_text(encoding="utf-8"))
for line in logs:
    print(line)
res = ctx.eval("JSON.stringify(globalThis.__TEST_RESULT__)")
data = json.loads(res)
sys.exit(1 if data["failed"] else 0)
