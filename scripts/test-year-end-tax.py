#!/usr/bin/env python3
"""연말정산 소득공제 계산기 로직 단위 테스트.

    python3 scripts/test-year-end-tax.py

`tools/year-end-tax-calc.js`(화면이 쓰는 것과 같은 파일)를 QuickJS로 실행해
계산 결과를 검증합니다. 기대값은 2026년 귀속 연말정산 기준(소득세법·
조세특례제한법, 국세청 안내)으로 손계산한 값이고, 근거 조문을 주석으로 남겼습니다.
"""
from __future__ import annotations

import json
import pathlib
import sys

try:
    import quickjs
except ImportError:  # pragma: no cover
    sys.exit("quickjs 패키지가 필요합니다: pip install quickjs")

ROOT = pathlib.Path(__file__).resolve().parent.parent
ENGINE = ROOT / "tools" / "year-end-tax-calc.js"

MAN = 10_000
ctx = quickjs.Context()
ctx.eval(ENGINE.read_text(encoding="utf-8"))

if ctx.eval("typeof YearendTaxCalc") != "object":
    sys.exit("계산 엔진(YearendTaxCalc)을 불러오지 못했습니다.")

passed = 0
failures: list[str] = []


def js(expr: str):
    raw = ctx.eval(f"JSON.stringify({expr})")
    if raw is None:
        raise SystemExit(f"JS 실행 실패: {expr}")
    return json.loads(raw)


def fn(name: str, *args):
    return js(f"YearendTaxCalc.{name}({', '.join(json.dumps(a, ensure_ascii=False) for a in args)})")


def check(name: str, actual, expected, tolerance: float = 1):
    global passed
    shown = "None" if actual is None else f"{actual:,.0f}"
    if actual is None or abs(actual - expected) > tolerance:
        failures.append(f"{name}: 기대 {expected:,.0f}, 실제 {shown}")
    else:
        passed += 1


def check_true(name: str, cond: bool, detail: str = ""):
    global passed
    if cond:
        passed += 1
    else:
        failures.append(f"{name}{' — ' + detail if detail else ''}")


BASE = dict(
    gross=5000 * MAN,
    dependents=0,
    seniors=0,
    singleParent=False,
    children=0,
    children9=0,
    insuranceOverride=None,
    deposit=0,
    credit=0,
    debit=0,
    transit=0,
    market=0,
    pension=0,
    irp=0,
    rent=0,
    withheld=None,
)


def compute(**kwargs):
    merged = dict(BASE)
    merged.update(kwargs)
    return js(f"YearendTaxCalc.compute({json.dumps(merged, ensure_ascii=False)})")


# 1. 근로소득공제 — 소득세법 제47조 (70% / 40% / 15% / 5% / 2%, 한도 2,000만)
for gross_man, expected_man in [
    (500, 350),
    (1500, 750),
    (3000, 975),
    (3380, 1032),
    (4500, 1200),
    (5000, 1225),
    (8000, 1375),
    (10000, 1475),
    (40000, 2000),
]:
    check(
        f"근로소득공제 총급여 {gross_man:,}만",
        fn("earnedIncomeDeduction", gross_man * MAN),
        expected_man * MAN,
    )

# 2. 종합소득세율 — 소득세법 제55조
for base_man, expected_man in [
    (1400, 84),
    (3000, 324),
    (5000, 624),
    (8800, 1536),
    (15000, 3706),
    (30000, 9406),
]:
    check(f"산출세액 과세표준 {base_man:,}만", fn("calcIncomeTax", base_man * MAN), expected_man * MAN)
check("한계세율 3,126만", fn("marginalRate", 3126 * MAN), 0.15, 0.0001)
check("한계세율 6,000만", fn("marginalRate", 6000 * MAN), 0.24, 0.0001)

# 3. 인적공제 — 소득세법 제50조·제51조
check("기본공제 본인 1명", fn("personalDeduction", {"dependents": 0})["total"], 150 * MAN)
check(
    "기본공제 4명 + 경로우대 + 한부모",
    fn("personalDeduction", {"dependents": 3, "seniors": 1, "singleParent": True})["total"],
    800 * MAN,
)
check("부양가족 없으면 경로우대 0", fn("personalDeduction", {"dependents": 0, "seniors": 2})["total"], 150 * MAN)

# 4. 4대보험 근로자 부담 — 2026년 요율 (국민연금 4.75%, 건강 3.595%, 장기요양 13.14%, 고용 0.9%)
ins = fn("insuranceContribution", 5000 * MAN, None)
check("4대보험 5,000만 국민연금", ins["pension"], 237.5 * MAN)
check("4대보험 5,000만 건강보험", ins["health"], 179.75 * MAN)
check("4대보험 5,000만 장기요양 13.14%", ins["care"], round(179.75 * MAN * 0.1314))
check("4대보험 5,000만 합계 약 9.717%", ins["total"], round(5000 * MAN * 0.097174), 10)
high = fn("insuranceContribution", 10000 * MAN, None)
check("국민연금 기준소득월액 상한 적용(1억)", high["pension"], round((637 * MAN + 659 * MAN) * 0.0475 * 6))
check("4대보험 직접 입력 우선", fn("insuranceContribution", 5000 * MAN, 400 * MAN)["total"], 400 * MAN)

# 5. 신용카드 등 소득공제 — 조특법 제126조의2 (문턱 25%, 15/30/40%, 2026년 사용분 한도)
for label, opt_obj, expected_man in [
    ("5,000만·신용 1,200·체크 600 → 165만", {"gross": 5000 * MAN, "credit": 1200 * MAN, "debit": 600 * MAN}, 165),
    ("문턱 미달 0원", {"gross": 4000 * MAN, "credit": 500 * MAN, "debit": 300 * MAN}, 0),
    ("한도 300만", {"gross": 7000 * MAN, "credit": 8000 * MAN}, 300),
    ("자녀 1명 한도 350만", {"gross": 7000 * MAN, "credit": 8000 * MAN, "children": 1}, 350),
    ("자녀 2명 한도 400만", {"gross": 7000 * MAN, "credit": 8000 * MAN, "children": 2}, 400),
    ("7,000만 초과 한도 250만", {"gross": 8000 * MAN, "credit": 4000 * MAN}, 250),
    ("전통시장·대중교통 추가 한도 200만", {"gross": 5000 * MAN, "credit": 4000 * MAN, "transit": 500 * MAN}, 500),
    ("문턱 차감 순서 신용→체크→40%", {"gross": 5000 * MAN, "credit": 500 * MAN, "debit": 500 * MAN, "transit": 500 * MAN}, 100),
]:
    check("카드 " + label, fn("cardDeduction", opt_obj)["deduction"], expected_man * MAN)

# 6. 주택청약 — 조특법 제87조 (연 300만의 40%, 총급여 7,000만 이하)
check("청약 300만 → 120만", fn("housingDeduction", {"gross": 5000 * MAN, "deposit": 300 * MAN})["deduction"], 120 * MAN)
check("청약 500만도 300만까지만", fn("housingDeduction", {"gross": 5000 * MAN, "deposit": 500 * MAN})["deduction"], 120 * MAN)
check("총급여 7,000만 초과 0", fn("housingDeduction", {"gross": 7500 * MAN, "deposit": 300 * MAN})["deduction"], 0)

# 7. 연금계좌 — 소득세법 제59조의3 (연금저축 600·합산 900, 15%/12%)
check(
    "연금저축 600 + IRP 300 공제대상 900만",
    fn("pensionTaxCredit", {"gross": 5000 * MAN, "pension": 600 * MAN, "irp": 300 * MAN})["eligible"],
    900 * MAN,
)
check(
    "5,500만 이하 15%",
    fn("pensionTaxCredit", {"gross": 5000 * MAN, "pension": 600 * MAN, "irp": 300 * MAN})["credit"],
    135 * MAN,
)
check(
    "5,500만 초과 12%",
    fn("pensionTaxCredit", {"gross": 6000 * MAN, "pension": 600 * MAN, "irp": 300 * MAN})["credit"],
    108 * MAN,
)
check(
    "연금저축 1,000만도 600만+IRP 300만",
    fn("pensionTaxCredit", {"gross": 5000 * MAN, "pension": 1000 * MAN, "irp": 500 * MAN})["eligible"],
    900 * MAN,
)
check("IRP 단독 900만", fn("pensionTaxCredit", {"gross": 5000 * MAN, "pension": 0, "irp": 900 * MAN})["eligible"], 900 * MAN)

# 8. 월세 세액공제 — 조특법 제95조의2 (한도 1,000만, 15%/17%, 총급여 8,000만 이하)
check("월세 1,200만 → 1,000만×15%", fn("rentTaxCredit", {"gross": 6000 * MAN, "rent": 1200 * MAN})["credit"], 150 * MAN)
check("5,500만 이하 17%", fn("rentTaxCredit", {"gross": 5000 * MAN, "rent": 1000 * MAN})["credit"], 170 * MAN)
check("총급여 8,000만 초과 0", fn("rentTaxCredit", {"gross": 8500 * MAN, "rent": 1000 * MAN})["credit"], 0)

# 9. 근로소득세액공제 — 소득세법 제59조 (130만 55%, 초과 30%, 한도 74/66/50/20만)
check("산출 90만·3,000만 → 49.5만", fn("earnedIncomeTaxCredit", {"tax": 90 * MAN, "gross": 3000 * MAN})["credit"], 49.5 * MAN)
check("산출 200만·6,000만 → 66만", fn("earnedIncomeTaxCredit", {"tax": 200 * MAN, "gross": 6000 * MAN})["credit"], 66 * MAN)
check("총급여 4,000만 한도 68.4만", fn("earnedIncomeTaxCredit", {"tax": 500 * MAN, "gross": 4000 * MAN})["limit"], 68.4 * MAN)
check("총급여 1억3,000만 한도 20만", fn("earnedIncomeTaxCredit", {"tax": 3000 * MAN, "gross": 13000 * MAN})["limit"], 20 * MAN)
check("산출 130만 경계 71.5만", fn("earnedIncomeTaxCredit", {"tax": 130 * MAN, "gross": 3000 * MAN})["credit"], 71.5 * MAN)

# 10. 자녀세액공제 — 소득세법 제59조의2 (1명 25·2명 55·3명 이상 55+40)
check("자녀 1명 25만", fn("childTaxCredit", {"children9": 1})["credit"], 25 * MAN)
check("자녀 2명 55만", fn("childTaxCredit", {"children9": 2})["credit"], 55 * MAN)
check("자녀 3명 95만", fn("childTaxCredit", {"children9": 3})["credit"], 95 * MAN)
check("자녀 0명 0원", fn("childTaxCredit", {"children9": 0})["credit"], 0)

# 11. 통합 계산 — 금액은 지방소득세(소득세의 10%) 포함
r0 = compute()
check("기본: 과세표준", r0["taxBase"], (5000 - 1225 - 150) * MAN - 4_858_692, 2)
check("기본: 추가 공제가 없으면 환급 0원", r0["refund"], 0, 2)
check_true("기본: 기납부세액은 추정값", r0["withheldEstimated"] is True)
check("기본: 결정세액 = 기납부세액", r0["determinedTax"], r0["withheld"], 2)
check("기본: 산출세액(지방세 포함)", r0["tax"], round(3_448_696 * 1.1), 2)

r1 = compute(pension=300 * MAN)
check("연금저축 300만 → 환급 49.5만", r1["refund"], 49.5 * MAN)
check("연금저축 300만 세액공제(지방세 포함)", r1["credits"]["pension"], 49.5 * MAN)

r2 = compute(deposit=300 * MAN)
check("청약 300만 → 공제 120만의 15% = 환급 19.8만", r2["refund"], 19.8 * MAN)

r3 = compute(credit=1500 * MAN)
check("신용카드 1,500만 → 공제 37.5만의 15% = 환급 6.1875만", r3["refund"], 61_875)

r4 = compute(rent=800 * MAN)
check("월세 800만 → 환급 135.3만(17% − 표준 13만)", r4["refund"], 1_353_000)
check_true("월세 세액공제가 표준세액공제보다 큼", r4["credits"]["rent"] > r4["credits"]["standard"])

r5 = compute(withheld=300 * MAN, pension=600 * MAN)
check("기납부세액 직접 입력 그대로 사용", r5["withheld"], round(300 * MAN * 1.1))
check_true("직접 입력 시 추정 아님", r5["withheldEstimated"] is False)

r6 = compute(gross=2000 * MAN, dependents=1, pension=900 * MAN, rent=500 * MAN)
check("저소득: 결정세액 0원 밑으로 안 내려감", r6["determinedTax"], 0, 1)
check_true("저소득: 못 쓴 세액공제 표시", r6["credits"]["wasted"] > 0)

r7 = compute(gross=7000 * MAN, dependents=3, children=2, children9=2)
check("자녀 2명 카드 한도 400만", r7["card"]["basicCap"], 400 * MAN)
check("자녀 2명 세액공제 55만(지방세 포함)", r7["credits"]["child"], round(55 * MAN * 1.1))

r8 = compute(gross=12000 * MAN, credit=8000 * MAN, deposit=300 * MAN)
check_true("고소득: 기납부 추정 음수 없음", r8["withheld"] >= 0)
check_true("고소득: 카드 한도 250만 적용", r8["card"]["basicCap"] == 250 * MAN)
check_true("소득공제 종합한도 2,500만 이하", r8["specialDeductions"] <= 2500 * MAN)

r9 = compute(gross=3000 * MAN, credit=500 * MAN)
check_true("3,000만: 과세표준이 음수가 되지 않음", r9["taxBase"] >= 0)
check_true("3,000만: 카드 문턱 미달이면 공제 0", r9["card"]["deduction"] == 0)

print("연말정산 계산기 로직 테스트")
print(f"통과 {passed}건 / 실패 {len(failures)}건")
if failures:
    print("\n실패 목록:")
    for f in failures:
        print(" - " + f)
    sys.exit(1)
print("모든 테스트를 통과했습니다.")
