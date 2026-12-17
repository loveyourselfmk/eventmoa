/*!
 * 이벤트모아 연말정산 소득공제·환급액 계산 엔진 (2026년 귀속 기준)
 * 화면(year-end-tax.html)과 단위 테스트(scripts/test-year-end-tax.mjs)가 같이 씁니다.
 * 금액 단위: 원(내부 계산), 배율: 2026년 귀속 연말정산(2027년 1~2월 정산) 세법 기준.
 */
(function (root) {
  "use strict";

  var WON = 1;

  // 2026년 귀속 4대보험 근로자 부담(보수 대비). 국민연금은 기준소득월액 상·하한이 있습니다.
  var INSURANCE = {
    pensionRate: 0.0475, // 국민연금 근로자 4.75%
    pensionCapFirstHalf: 6370000, // 2026.1~6월 기준소득월액 상한
    pensionCapSecondHalf: 6590000, // 2026.7~2027.6월 기준소득월액 상한
    healthRate: 0.03595, // 건강보험 근로자 3.595%
    careRate: 0.1314, // 장기요양 = 근로자 건강보험료의 13.14%
    employmentRate: 0.009 // 고용보험(실업급여) 근로자 0.9%
  };

  // 소득세법 제55조 종합소득세율 (2026년 귀속)
  var BRACKETS = [
    { upTo: 14000000, rate: 0.06, base: 0, from: 0 },
    { upTo: 50000000, rate: 0.15, base: 840000, from: 14000000 },
    { upTo: 88000000, rate: 0.24, base: 6240000, from: 50000000 },
    { upTo: 150000000, rate: 0.35, base: 15360000, from: 88000000 },
    { upTo: 300000000, rate: 0.38, base: 37060000, from: 150000000 },
    { upTo: 500000000, rate: 0.4, base: 94060000, from: 300000000 },
    { upTo: 1000000000, rate: 0.42, base: 174060000, from: 500000000 },
    { upTo: Infinity, rate: 0.45, base: 384060000, from: 1000000000 }
  ];

  var BASIC_DEDUCTION = 1500000; // 기본공제 1명당
  var SENIOR_EXTRA = 1000000; // 경로우대(70세 이상) 1명당
  var SINGLE_PARENT_EXTRA = 1000000; // 한부모
  var STANDARD_TAX_CREDIT = 130000; // 표준세액공제
  var HOUSING_LIMIT = 3000000; // 주택청약 납입 인정 한도
  var HOUSING_RATE = 0.4;
  var HOUSING_SALARY_CAP = 70000000;
  var PENSION_PERSONAL_LIMIT = 6000000; // 연금저축 세액공제 대상 한도
  var PENSION_TOTAL_LIMIT = 9000000; // 연금저축 + IRP 등 합산 한도
  var RENT_LIMIT = 10000000; // 월세 인정 한도
  var RENT_SALARY_CAP = 80000000;
  var LOCAL_TAX_RATE = 0.1; // 지방소득세 = 소득세의 10%
  var SPECIAL_DEDUCTION_TOTAL_CAP = 25000000; // 소득공제 종합한도(조특법 제132조의2)

  function num(v) {
    var n = typeof v === "number" ? v : parseFloat(v);
    return isFinite(n) && n > 0 ? n : 0;
  }

  // 근로소득공제 (소득세법 제47조)
  function earnedIncomeDeduction(gross) {
    var g = num(gross);
    var d;
    if (g <= 5000000) d = g * 0.7;
    else if (g <= 15000000) d = 3500000 + (g - 5000000) * 0.4;
    else if (g <= 45000000) d = 7500000 + (g - 15000000) * 0.15;
    else if (g <= 100000000) d = 12000000 + (g - 45000000) * 0.05;
    else d = 14750000 + (g - 100000000) * 0.02;
    return Math.min(Math.round(d), 20000000, g);
  }

  // 과세표준 → 산출세액 (소득세, 지방소득세 제외)
  function calcIncomeTax(taxBase) {
    var b = num(taxBase);
    if (b <= 0) return 0;
    for (var i = 0; i < BRACKETS.length; i += 1) {
      if (b <= BRACKETS[i].upTo) {
        return Math.round(BRACKETS[i].base + (b - BRACKETS[i].from) * BRACKETS[i].rate);
      }
    }
    return 0;
  }

  function marginalRate(taxBase) {
    var b = num(taxBase);
    for (var i = 0; i < BRACKETS.length; i += 1) {
      if (b <= BRACKETS[i].upTo) return BRACKETS[i].rate;
    }
    return 0.45;
  }

  // 인적공제: 기본공제(본인 + 부양가족) + 경로우대 + 한부모
  function personalDeduction(opt) {
    var dependents = Math.max(0, Math.floor(num(opt.dependents)));
    var seniors = Math.min(Math.max(0, Math.floor(num(opt.seniors))), dependents);
    var singleParent = opt.singleParent ? 1 : 0;
    var basic = (1 + dependents) * BASIC_DEDUCTION;
    var senior = seniors * SENIOR_EXTRA;
    var sp = singleParent && dependents > 0 ? SINGLE_PARENT_EXTRA : 0;
    return {
      basic: basic,
      senior: senior,
      singleParent: sp,
      total: basic + senior + sp,
      dependents: dependents,
      seniors: seniors
    };
  }

  // 4대보험료 근로자 부담 (국민연금·건강보험·장기요양·고용보험)
  function insuranceContribution(gross, override) {
    var g = num(gross);
    if (override !== null && override !== undefined && override !== "") {
      var o = num(override);
      return { total: Math.round(o), pension: 0, health: 0, care: 0, employment: 0, overridden: true };
    }
    var monthly = g / 12;
    var baseA = Math.min(monthly, INSURANCE.pensionCapFirstHalf);
    var baseB = Math.min(monthly, INSURANCE.pensionCapSecondHalf);
    var pension = (baseA + baseB) * INSURANCE.pensionRate * 6;
    var health = g * INSURANCE.healthRate;
    var care = health * INSURANCE.careRate;
    var employment = g * INSURANCE.employmentRate;
    return {
      total: Math.round(pension + health + care + employment),
      pension: Math.round(pension),
      health: Math.round(health),
      care: Math.round(care),
      employment: Math.round(employment),
      overridden: false
    };
  }

  // 신용카드 등 사용금액 소득공제 (조특법 제126조의2, 2026년 사용분 한도)
  function cardDeduction(opt) {
    var gross = num(opt.gross);
    var credit = num(opt.credit);
    var debit = num(opt.debit);
    var transit = num(opt.transit);
    var market = num(opt.market);
    var children = Math.max(0, Math.floor(num(opt.children)));
    var threshold = gross * 0.25;
    var high = transit + market;
    var total = credit + debit + high;

    var rest = threshold;
    var usedCredit = Math.min(credit, rest);
    rest -= usedCredit;
    var usedDebit = Math.min(debit, rest);
    rest -= usedDebit;
    var usedHigh = Math.min(high, rest);

    var raw =
      Math.max(0, credit - usedCredit) * 0.15 +
      Math.max(0, debit - usedDebit) * 0.3 +
      Math.max(0, high - usedHigh) * 0.4;

    var over70 = gross > 70000000;
    var childIndex = children >= 2 ? 2 : children;
    var basicCapTable = over70 ? [2500000, 2750000, 3000000] : [3000000, 3500000, 4000000];
    var basicCap = basicCapTable[childIndex];
    var extraCapTotal = over70 ? 2000000 : 3000000;
    var extraAvail = high * 0.4;
    var extra = raw > basicCap ? Math.min(raw - basicCap, Math.min(extraAvail, extraCapTotal)) : 0;

    return {
      threshold: Math.round(threshold),
      totalUse: Math.round(total),
      high: Math.round(high),
      raw: Math.round(Math.min(raw, raw)),
      basicCap: basicCap,
      extraCapTotal: extraCapTotal,
      extra: Math.round(extra),
      deduction: total <= threshold ? 0 : Math.round(Math.min(raw, basicCap) + extra)
    };
  }

  // 주택청약종합저축 소득공제 (조특법 제87조)
  function housingDeduction(opt) {
    var gross = num(opt.gross);
    var deposit = num(opt.deposit);
    if (gross > HOUSING_SALARY_CAP || deposit <= 0) {
      return { eligible: gross <= HOUSING_SALARY_CAP, used: 0, deduction: 0 };
    }
    var used = Math.min(deposit, HOUSING_LIMIT);
    return { eligible: true, used: used, deduction: Math.round(used * HOUSING_RATE) };
  }

  // 연금계좌 세액공제 (소득세법 제59조의3)
  function pensionTaxCredit(opt) {
    var gross = num(opt.gross);
    var pension = num(opt.pension);
    var irp = num(opt.irp);
    var pensionEligible = Math.min(pension, PENSION_PERSONAL_LIMIT);
    var irpEligible = Math.min(irp, Math.max(0, PENSION_TOTAL_LIMIT - pensionEligible));
    var eligible = pensionEligible + irpEligible;
    var rate = gross <= 55000000 ? 0.15 : 0.12;
    return {
      pensionEligible: pensionEligible,
      irpEligible: irpEligible,
      eligible: eligible,
      rate: rate,
      credit: Math.round(eligible * rate),
      remaining: Math.max(0, PENSION_TOTAL_LIMIT - eligible)
    };
  }

  // 월세액 세액공제 (조특법 제95조의2)
  function rentTaxCredit(opt) {
    var gross = num(opt.gross);
    var rent = num(opt.rent);
    if (gross > RENT_SALARY_CAP || rent <= 0) {
      return { eligible: gross <= RENT_SALARY_CAP, used: 0, rate: 0, credit: 0 };
    }
    var rate = gross <= 55000000 ? 0.17 : 0.15;
    var used = Math.min(rent, RENT_LIMIT);
    return { eligible: true, used: used, rate: rate, credit: Math.round(used * rate) };
  }

  // 근로소득세액공제 (소득세법 제59조)
  function earnedIncomeTaxCredit(opt) {
    var tax = num(opt.tax);
    var gross = num(opt.gross);
    var calc = tax <= 1300000 ? tax * 0.55 : 715000 + (tax - 1300000) * 0.3;
    var limit;
    if (gross <= 33000000) limit = 740000;
    else if (gross <= 70000000) limit = Math.max(660000, 740000 - (gross - 33000000) * 0.008);
    else if (gross <= 120000000) limit = Math.max(500000, 660000 - (gross - 70000000) * 0.5);
    else limit = Math.max(200000, 500000 - (gross - 120000000) * 0.5);
    return { calc: Math.round(calc), limit: Math.round(limit), credit: Math.round(Math.min(calc, limit)) };
  }

  // 자녀세액공제 (2026년 귀속: 9세 이상 자녀 기준)
  function childTaxCredit(opt) {
    var n = Math.max(0, Math.floor(num(opt.children9)));
    var credit;
    if (n <= 0) credit = 0;
    else if (n === 1) credit = 250000;
    else if (n === 2) credit = 550000;
    else credit = 550000 + (n - 2) * 400000;
    return { count: n, credit: credit };
  }

  // 원천징수(기납부) 세액 간단 추정: 급여와 가족 수만 보고 뗀 세금을 가정합니다.
  function estimateWithheld(opt) {
    var gross = num(opt.gross);
    var earned = earnedIncomeDeduction(gross);
    var earnedIncome = gross - earned;
    var personal = Math.min(personalDeduction(opt).total, earnedIncome);
    var ins = insuranceContribution(gross, null);
    var taxBase = Math.max(0, earnedIncome - personal - ins.total);
    var tax = calcIncomeTax(taxBase);
    var earnedCredit = earnedIncomeTaxCredit({ tax: tax, gross: gross }).credit;
    var child = childTaxCredit(opt).credit;
    // 표준세액공제까지 뺀 금액을 "급여만 보고 뗀 세금"으로 봅니다.
    return Math.max(0, tax - earnedCredit - child - STANDARD_TAX_CREDIT);
  }

  /**
   * 전체 계산.
   * opt: {
   *   gross, dependents, seniors, singleParent, children, children9,
   *   insuranceOverride(원|null), deposit, credit, debit, transit, market,
   *   pension, irp, rent, withheld(원|null)
   * }
   * 반환값의 세액(tax·credit·determined·withheld·refund)은 지방소득세 포함 금액입니다.
   */
  function compute(opt) {
    var o = opt || {};
    var gross = num(o.gross);
    var localMul = 1 + LOCAL_TAX_RATE;

    var earned = earnedIncomeDeduction(gross);
    var earnedIncome = gross - earned;
    var personal = personalDeduction(o);
    personal.total = Math.min(personal.total, earnedIncome);

    var ins = insuranceContribution(gross, o.insuranceOverride);
    var housing = housingDeduction({ gross: gross, deposit: o.deposit });
    var card = cardDeduction(o);
    var specialDeductions = Math.min(
      housing.deduction + card.deduction,
      SPECIAL_DEDUCTION_TOTAL_CAP
    );

    var deductionSum = personal.total + ins.total + specialDeductions;
    var taxBase = Math.max(0, earnedIncome - deductionSum);
    var tax = calcIncomeTax(taxBase);

    var earnedCredit = earnedIncomeTaxCredit({ tax: tax, gross: gross });
    var child = childTaxCredit(o);
    var pension = pensionTaxCredit(o);
    var rent = rentTaxCredit(o);

    // 표준세액공제는 특별세액공제·월세액 세액공제 합계가 13만원보다 적을 때 유리합니다.
    var specialTaxCredits = rent.credit;
    var standard = specialTaxCredits < STANDARD_TAX_CREDIT ? STANDARD_TAX_CREDIT : 0;

    var creditSum = earnedCredit.credit + child.credit + pension.credit + rent.credit + standard;
    var appliedCredits = Math.min(creditSum, tax);
    var determined = Math.max(0, tax - appliedCredits);

    var withheldRaw;
    var withheldEstimated = false;
    if (o.withheld !== null && o.withheld !== undefined && o.withheld !== "") {
      withheldRaw = num(o.withheld);
    } else {
      withheldRaw = estimateWithheld(o);
      withheldEstimated = true;
    }

    var taxWithLocal = Math.round(tax * localMul);
    var creditsWithLocal = Math.round(appliedCredits * localMul);
    var determinedWithLocal = Math.round(determined * localMul);
    var withheldWithLocal = Math.round(withheldRaw * localMul);
    var refund = withheldWithLocal - determinedWithLocal;

    return {
      gross: gross,
      earnedDeduction: earned,
      earnedIncome: earnedIncome,
      personal: personal,
      insurance: ins,
      housing: housing,
      card: card,
      specialDeductions: specialDeductions,
      deductionSum: deductionSum,
      taxBase: taxBase,
      marginalRate: marginalRate(taxBase),
      tax: taxWithLocal,
      taxRaw: tax,
      credits: {
        earned: Math.round(earnedCredit.credit * localMul),
        child: Math.round(child.credit * localMul),
        pension: Math.round(pension.credit * localMul),
        rent: Math.round(rent.credit * localMul),
        standard: Math.round(standard * localMul),
        total: creditsWithLocal,
        requested: Math.round(creditSum * localMul),
        wasted: Math.round(Math.max(0, creditSum - tax) * localMul)
      },
      pensionDetail: pension,
      rentDetail: rent,
      determinedTax: determinedWithLocal,
      withheld: withheldWithLocal,
      withheldEstimated: withheldEstimated,
      refund: refund,
      effectiveRate: gross > 0 ? determinedWithLocal / gross : 0
    };
  }

  var api = {
    VERSION: "2026.1",
    LOCAL_TAX_RATE: LOCAL_TAX_RATE,
    BRACKETS: BRACKETS,
    INSURANCE: INSURANCE,
    earnedIncomeDeduction: earnedIncomeDeduction,
    calcIncomeTax: calcIncomeTax,
    marginalRate: marginalRate,
    personalDeduction: personalDeduction,
    insuranceContribution: insuranceContribution,
    cardDeduction: cardDeduction,
    housingDeduction: housingDeduction,
    pensionTaxCredit: pensionTaxCredit,
    rentTaxCredit: rentTaxCredit,
    earnedIncomeTaxCredit: earnedIncomeTaxCredit,
    childTaxCredit: childTaxCredit,
    estimateWithheld: estimateWithheld,
    compute: compute
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.YearendTaxCalc = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
