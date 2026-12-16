/*
 * 사주 개운 처방전 — 만세력·처방 단위 테스트 (런타임 무관)
 * 실행: node tests/run.mjs  또는  python3 tests/run-quickjs.py
 * 기대: 전역에 SajuRx.Man, SajuRx.Rx 가 먼저 로드되어 있어야 한다.
 */
(function (root) {
  'use strict';

  var Man = root.SajuRx.Man;
  var Rx = root.SajuRx.Rx;

  var passed = 0;
  var failed = 0;
  var failures = [];

  function test(name, fn) {
    try {
      fn();
      passed += 1;
      console.log('  ok   ' + name);
    } catch (e) {
      failed += 1;
      failures.push(name + ': ' + (e && e.message ? e.message : String(e)));
      console.log('  FAIL ' + name + ' — ' + (e && e.message ? e.message : String(e)));
    }
  }

  function eq(actual, expected, msg) {
    if (actual !== expected) {
      throw new Error((msg || '') + ' expected ' + JSON.stringify(expected) + ' but got ' + JSON.stringify(actual));
    }
  }

  function deepEq(a, b, msg) {
    var ja = JSON.stringify(a), jb = JSON.stringify(b);
    if (ja !== jb) throw new Error((msg || '') + ' expected ' + jb + ' but got ' + ja);
  }

  function ok(v, msg) { if (!v) throw new Error(msg || 'expected truthy'); }

  console.log('\n[1] 일주 — 1900-01-01 甲戌 기준 60갑자');
  var dayCases = [
    ['1900-01-01', '甲戌'],
    ['1990-05-15', '庚辰'],
    ['2000-01-01', '戊午'],
    ['2024-02-10', '甲辰'],
    ['2026-12-15', '癸亥'],
    ['2026-12-16', '甲子'],
    ['2027-01-01', '庚辰']
  ];
  dayCases.forEach(function (c) {
    test('일주 ' + c[0] + ' = ' + c[1], function () {
      var p = Man.parseDateString(c[0]);
      var d = Man.dayPillarFor(p.y, p.m, p.d);
      eq(Man.GAN[d.stem].ch + Man.JI[d.branch].ch, c[1]);
    });
  });

  console.log('\n[2] 원국 4주 — 1990-05-15 오시생 (庚午 辛巳 庚辰 壬午)');
  var natal = Man.calculate({ name: '테스트', birthDate: '1990-05-15', timeKey: 'o', gender: 'F' });
  test('네 기둥 한자', function () {
    deepEq(natal.pillars.map(function (p) { return p.hanja; }), ['庚午', '辛巳', '庚辰', '壬午']);
  });
  test('일간 = 경금(庚金)', function () {
    eq(natal.dayMaster.label, '경금(庚金)');
    eq(natal.dayMaster.el, '金');
  });
  test('오행 개수 합 = 8', function () {
    deepEq(natal.counts, { 木: 0, 火: 3, 土: 1, 金: 3, 水: 1 });
    eq(natal.total, 8);
  });
  test('오행 비율 합 = 100', function () {
    var sum = 0;
    Man.ELEMENT_ORDER.forEach(function (el) { sum += natal.percents[el]; });
    eq(sum, 100);
    eq(natal.percents['火'], 38);
    eq(natal.percents['木'], 0);
  });
  test('부족 오행 = 木 (0개로 가장 적음)', function () {
    eq(natal.lacking, '木');
    eq(natal.strongest, '火');
  });

  console.log('\n[3] 생시 모름 — 6글자 원국');
  var natalNoTime = Man.calculate({ birthDate: '1990-05-15', timeKey: 'unknown' });
  test('세 기둥만 계산', function () {
    deepEq(natalNoTime.pillars.map(function (p) { return p.hanja; }), ['庚午', '辛巳', '庚辰']);
    eq(natalNoTime.total, 6);
    deepEq(natalNoTime.counts, { 木: 0, 火: 2, 土: 1, 金: 3, 水: 0 });
    eq(natalNoTime.lacking, '水');
  });

  console.log('\n[4] 절기 경계 — 입춘·경칩 기준 연주·월주');
  test('2026-02-03 입춘 전 → 乙巳년 己丑월', function () {
    var d = Man.dayInfo(2026, 2, 3);
    eq(d.year.hanja, '乙巳');
    eq(d.month.hanja, '己丑');
  });
  test('2026-02-05 입춘 후 → 丙午년 庚寅월', function () {
    var d = Man.dayInfo(2026, 2, 5);
    eq(d.year.hanja, '丙午');
    eq(d.month.hanja, '庚寅');
  });
  test('2026-12-16 → 丙午년 庚子월 甲子일', function () {
    var d = Man.dayInfo(2026, 12, 16);
    eq(d.year.hanja, '丙午');
    eq(d.month.hanja, '庚子');
    eq(d.day.hanja, '甲子');
    eq(d.weekdayKo, '수요일');
  });
  test('1990-01-19 → 己巳년 丁丑월 甲申일 (입춘 전)', function () {
    var d = Man.dayInfo(1990, 1, 19);
    eq(d.year.hanja, '己巳');
    eq(d.month.hanja, '丁丑');
    eq(d.day.hanja, '甲申');
  });
  test('2027 정미년 = 丁未 (火·土)', function () {
    var d = Man.dayInfo(2027, 5, 1);
    eq(d.year.hanja, '丁未');
    eq(d.year.stemEl, '火');
    eq(d.year.branchEl, '土');
  });

  console.log('\n[5] 오서둔 시주');
  test('甲일 子시 = 甲子', function () { eq(Man.GAN[Man.hourPillarFor(0, 0).stem].ch + '子', '甲子'); });
  test('乙일 午시 = 壬午', function () {
    var h = Man.hourPillarFor(1, 6);
    eq(Man.GAN[h.stem].ch + Man.JI[h.branch].ch, '壬午');
  });
  test('癸일 亥시 = 癸亥', function () {
    var h = Man.hourPillarFor(9, 11);
    eq(Man.GAN[h.stem].ch + Man.JI[h.branch].ch, '癸亥');
  });
  test('12지지 슬롯 12개 + 범위', function () {
    eq(Man.HOUR_SLOTS.length, 12);
    eq(Man.HOUR_SLOTS[0].key, 'ja');
    eq(Man.HOUR_SLOTS[11].key, 'hae');
    eq(Man.HOUR_SLOTS[6].hour, 12);
  });

  console.log('\n[6] KST 날짜 경계');
  test('UTC 15:30 = KST 다음 날 00:30', function () {
    var p = Man.kstPartsFromDate(new Date('2026-12-16T15:30:00Z'));
    deepEq(p, { y: 2026, m: 12, d: 17 });
  });
  test('UTC 14:59 = KST 같은 날 23:59', function () {
    var p = Man.kstPartsFromDate(new Date('2026-12-16T14:59:00Z'));
    deepEq(p, { y: 2026, m: 12, d: 16 });
  });

  console.log('\n[7] 오늘의 처방 — 일진 결합·매일 변화');
  var today1 = Man.dayInfo(2026, 12, 16);
  var rx1 = Rx.build(natal, today1);
  var today2 = Man.dayInfo(2026, 12, 17);
  var rx2 = Rx.build(natal, today2);

  test('처방 번호 형식 No. YYYYMMDD-XX', function () {
    ok(/^No\. 20261216-\d{2}$/.test(rx1.rxNo), rx1.rxNo);
    ok(/^No\. 20261217-\d{2}$/.test(rx2.rxNo), rx2.rxNo);
    ok(rx1.rxNo.indexOf('RX-') === -1, rx1.rxNo);
    ok(rx1.rxNo !== rx2.rxNo, '날짜가 바뀌면 처방 번호도 바뀜');
  });
  test('처방 5가지 구성', function () {
    eq(rx1.prescriptions.length, 5);
    deepEq(rx1.prescriptions.map(function (p) { return p.key; }), ['color', 'number', 'food', 'habit', 'item']);
    eq(rx1.prescriptions[0].swatch, rx1.color.hex);
  });
  test('월건 일진 정보에 한글 지지가 들어 있다', function () {
    eq(today1.day.branchKo, '자');
    eq(today1.day.stemKo, '갑');
  });
  test('오늘의 일진 = 甲子, 상태·문장 생성', function () {
    eq(rx1.today.day.hanja, '甲子');
    eq(rx1.lackEl, '木');
    ok(rx1.condition.length > 5);
    ok(rx1.flowLine.length > 5);
    ok(rx1.luckyItem.length > 1);
    ok(rx1.push.length === 2 && rx1.avoid.length === 2);
    ok(Rx.STATES[rx1.stateKey], rx1.stateKey);
  });
  test('일진 甲子 — 지지 子가 원국 午(년지·시지)와 충을 감지', function () {
    ok(rx1.signals.clashPillars.indexOf('year') !== -1, 'year clash expected');
    ok(rx1.signals.clashPillars.indexOf('hour') !== -1, 'hour clash expected');
    eq(rx1.signals.clashDay, false);
    ok(rx1.flowLine.indexOf('충(沖)') !== -1, rx1.flowLine);
    // 흐름 문장에 원국 년·월·시주 글자가 새어 나오지 않는다
    ok(rx1.flowLine.indexOf('년주') === -1 && rx1.flowLine.indexOf('월주') === -1 && rx1.flowLine.indexOf('시주') === -1, rx1.flowLine);
    ok(rx1.flowLine.indexOf('오(午)') === -1, rx1.flowLine);
    ok(rx1.flowLine.indexOf('undefined') === -1, rx1.flowLine);
    ok(rx1.condition.indexOf('undefined') === -1, rx1.condition);
  });
  test('다음 날(乙丑)은 일진이 달라 처방 내용도 달라짐', function () {
    eq(rx2.today.day.hanja, '乙丑');
    ok(rx2.condition !== rx1.condition || rx2.luckyItem !== rx1.luckyItem, 'condition/lucky should change');
    ok(rx2.habit !== rx1.habit, 'habit rotates daily');
    ok(rx2.foodTea.food !== rx1.foodTea.food, 'food rotates daily');
  });
  test('乙丑일 — 원국 지지(午巳辰午)와 합(合) 없음', function () {
    // 육합: 子丑·卯戌·辰酉·巳申·午未·寅亥 — 원국 午巳辰午와 丑은 합이 없음
    eq(rx2.signals.combineDay, false);
  });
  test('부족 오행(木)이 천간·지지로 들어오는 날 = 충전 신호', function () {
    // 甲寅日 (2027-02-04) — 木·木
    var d = Man.dayInfo(2027, 2, 4);
    eq(d.day.hanja, '甲寅');
    var rx = Rx.build(natal, d);
    eq(rx.signals.hitLackStem, true);
    eq(rx.signals.hitLackBranch, true);
    ok(rx.signals.score >= 4, 'score ' + rx.signals.score);
    eq(rx.stateKey, 'full');
  });
  test('14일 연속 처방 번호·문장 매일 변화', function () {
    var prev = null;
    for (var i = 0; i < 14; i++) {
      var dt = new Date(Date.UTC(2026, 11, 16) + i * 86400000);
      var info = Man.dayInfo(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
      var rx = Rx.build(natal, info);
      if (prev) {
        ok(rx.rxNo !== prev.rxNo, 'rxNo day ' + i);
        ok(rx.condition !== prev.condition || rx.luckyItem !== prev.luckyItem || rx.habit !== prev.habit, 'content changed day ' + i);
      }
      prev = rx;
    }
  });
  test('60일 상태 분포 — 최소 3가지 상태 등장', function () {
    var seen = {};
    for (var i = 0; i < 60; i++) {
      var dt = new Date(Date.UTC(2026, 11, 16) + i * 86400000);
      var info = Man.dayInfo(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
      seen[Rx.build(natal, info).stateKey] = true;
    }
    var keys = Object.keys(seen);
    ok(keys.length >= 3, 'states seen: ' + keys.join(','));
  });
  test('2027 정미년 안내 생성', function () {
    ok(rx1.year2027.title.indexOf('丁未') !== -1);
    ok(rx1.year2027.text.length > 10);
    eq(rx1.year2027.tag, Rx.ELEMENT_INFO['木'].balanceTag);
  });
  test('시간 모름 원국도 처방 생성', function () {
    var rx = Rx.build(natalNoTime, today1);
    eq(rx.prescriptions.length, 5);
    eq(rx.lackEl, '水');
    ok(/^No\. 20261216-\d{2}$/.test(rx.rxNo), rx.rxNo);
  });
  test('이름 없음·다른 생일도 오류 없이 계산', function () {
    var n2 = Man.calculate({ birthDate: '2001-07-07', timeKey: 'in' });
    var rx = Rx.build(n2, today1);
    ok(/^No\. 20261216-\d{2}$/.test(rx.rxNo), rx.rxNo);
    ok(n2.pillars.length === 4);
  });
  test('공유 멘트 형식 — 날짜·부족 기운·컬러·럭키템·URL', function () {
    var url = 'https://eventmoa.pe.kr/saju-rx/';
    var txt = Rx.shareText(rx1, url);
    eq(txt,
      '2026.12.16 오늘의 사주 처방전 💊\n' +
      '부족한 기운: 목(木) / 럭키 컬러: ' + rx1.color.name + ' / 오늘의 럭키템: ' + rx1.luckyItem + '\n' +
      '오늘 내 사주 개운 처방전 받아보기 👇\n' + url);
    ok(txt.indexOf('2026.12.16') === 0);
    ok(txt.indexOf(url) !== -1);
    var body = Rx.shareBody(rx1);
    ok(body.indexOf(url) === -1, 'body has no url');
    ok(Rx.shareText(rx2, url).indexOf(rx2.dateDot) === 0);
    ok(Rx.shareBody(rx1) !== Rx.shareBody(rx2), 'share text changes daily');
    // 공유 멘트에는 생년월일·이름이 들어가지 않는다 (오늘 날짜·부족 오행·컬러·럭키템만)
    ok(txt.indexOf('1990-05-15') === -1, 'no birth date in share text');
    ok(txt.indexOf('테스트') === -1, 'no name in share text');
  });
  test('잘못된 날짜 입력은 오류', function () {
    var threw = false;
    try { Man.calculate({ birthDate: '1994-02-30' }); } catch (e) { threw = true; }
    ok(threw, 'invalid date should throw');
    threw = false;
    try { Man.calculate({ birthDate: '1899-12-31' }); } catch (e) { threw = true; }
    ok(threw, 'out of range should throw');
  });

  console.log('\n[8] 처방전 디테일 — 테두리·스탬프·바코드·이름 표기');
  var Card = root.SajuRx && root.SajuRx.Card;
  test('바코드 패턴 — 결정적·가드 포함', function () {
    ok(Card && typeof Card.barcodePattern === 'function', 'Card.barcodePattern');
    var a = Card.barcodePattern('No. 20261216-16');
    var b = Card.barcodePattern('No. 20261216-16');
    var c = Card.barcodePattern('No. 20261217-01');
    ok(a.total > 80 && a.bars.length > 20, 'bars ' + a.bars.length);
    deepEq(a, b, 'deterministic');
    ok(JSON.stringify(a) !== JSON.stringify(c), 'different code → different pattern');
    a.bars.forEach(function (bar) { ok(bar.x >= 0 && bar.w >= 1 && bar.x + bar.w <= a.total, 'bar in range'); });
  });
  if (root.__SOURCES__) {
    var SRC = root.__SOURCES__;
    var appSrc = SRC['js/app.js'] || '';
    var cssSrc = SRC['css/style.css'] || '';
    var canvasSrc = SRC['js/canvas.js'] || '';
    var htmlSrc = SRC['index.html'] || '';

    test('수진자 → 이름 라벨로 변경', function () {
      ok(appSrc.indexOf('수진자') === -1, 'app.js 에 수진자 잔존');
      ok(canvasSrc.indexOf('수진자') === -1, 'canvas.js 에 수진자 잔존');
      ok(appSrc.indexOf('rx-patient-label">이름<') !== -1, '웹 이름 라벨');
      ok(canvasSrc.indexOf("'  ·  이름 '") !== -1, 'PNG 이름 라벨');
    });
    test('이중 실선 프레임 + 네 모서리 등록 마크', function () {
      ok(cssSrc.indexOf('border: 2px solid var(--line)') !== -1, '바깥 2px 실선');
      ok(cssSrc.indexOf('.rx::before') !== -1 && cssSrc.indexOf('inset: 7px') !== -1, '안쪽 1px 실선');
      ok((appSrc.match(/rx-mark--(tl|tr|bl|br)/g) || []).length === 4, '등록 마크 4개');
      ok(canvasSrc.indexOf('function drawFrame') !== -1, '캔버스 프레임');
    });
    test('`처방` 1px 박스 스탬프 + 바코드 줄무늬', function () {
      ok(appSrc.indexOf('rx-rx') !== -1 && appSrc.indexOf('aria-hidden="true">처방</span>') !== -1, '웹 처방 스탬프');
      ok(cssSrc.indexOf('.rx-rx') !== -1, '처방 스탬프 스타일');
      ok(appSrc.indexOf('rx-barcode') !== -1, '웹 바코드 SVG');
      ok(canvasSrc.indexOf("txtCentered('처방'") !== -1 && canvasSrc.indexOf('drawBarcode') !== -1, 'PNG 처방·바코드');
      ok(appSrc.indexOf('℞') === -1 && canvasSrc.indexOf('℞') === -1, '℞ 기호 제거');
      ok(htmlSrc.indexOf('>Rx<') === -1 && htmlSrc.indexOf('>처방<') !== -1, '상단 브랜드 마크 처방');
    });
    test('절취 점선 + 반원 노치', function () {
      ok(appSrc.indexOf('rx-cut') !== -1 && appSrc.indexOf('rx-notch--l') !== -1 && appSrc.indexOf('rx-notch--r') !== -1);
      ok(cssSrc.indexOf('dashed') !== -1 && cssSrc.indexOf('clip-path') !== -1);
      ok(canvasSrc.indexOf('function tear') !== -1 && canvasSrc.indexOf('setLineDash') !== -1);
    });
    test('開運處方 도장', function () {
      ok(appSrc.indexOf('開</span><span>運</span><span>處</span><span>方') !== -1, '웹 도장 글자');
      ok(cssSrc.indexOf('.rx-stamp') !== -1, '도장 스타일');
      ok(canvasSrc.indexOf("['開', '運', '處', '方']") !== -1, 'PNG 도장 글자');
    });
    test('개인정보 값(민경·1994-01-19) 미노출', function () {
      [appSrc, canvasSrc, cssSrc, htmlSrc].forEach(function (s) {
        ok(s.indexOf('1994-01-19') === -1, '1994-01-19 잔존');
        ok(s.indexOf('민경') === -1, '민경 잔존');
      });
    });
  }

  console.log('\n=== 결과: ' + passed + '개 통과, ' + failed + '개 실패 ===');
  if (failed) {
    failures.forEach(function (f) { console.log(' - ' + f); });
  }
  root.__TEST_RESULT__ = { passed: passed, failed: failed, failures: failures };
  if (typeof process !== 'undefined' && process.exit && failed) process.exit(1);
})(typeof globalThis !== 'undefined' ? globalThis : this);
