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
    ok(rx1.flowLine.indexOf('부딪히는 곳') !== -1, rx1.flowLine);
    // 흐름 문장은 쉬운 말로 풀어 쓰고, 원국 년·월·시주 글자가 새어 나오지 않는다
    ok(rx1.flowLine.indexOf('충(沖)') === -1 && rx1.flowLine.indexOf('일간') === -1, rx1.flowLine);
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
  test('공유 멘트 형식 — 날짜·결핍 기운·처방 컬러·처방 개운템·URL', function () {
    var url = 'https://eventmoa.pe.kr/saju-rx/';
    var txt = Rx.shareText(rx1, url);
    eq(txt,
      '2026년 12월 16일 사주 개운 처방전 💊\n' +
      '\n' +
      '결핍 기운: 목(木) / 처방 컬러: ' + rx1.color.name + ' / 처방 개운템: ' + rx1.luckyItem + '\n' +
      '\n' +
      '오늘 내 사주 개운 처방전 받아보기 👇\n' + url);
    ok(txt.indexOf('2026년 12월 16일') === 0);
    ok(txt.indexOf(url) !== -1);
    var body = Rx.shareBody(rx1);
    ok(body.indexOf(url) === -1, 'body has no url');
    ok(Rx.shareText(rx2, url).indexOf('2026년 12월 17일') === 0);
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


  console.log('\n[9] 처방전 문체·라벨 (의사·약사 처방 톤)');
  test('처방 5 라벨이 처방전 용어', function () {
    eq(rx1.prescriptions[0].label, '처방 컬러');
    eq(rx1.prescriptions[1].label, '용법·용량 (숫자·방위)');
    eq(rx1.prescriptions[2].label, '복약 지도 (음식·차)');
    eq(rx1.prescriptions[3].label, '복약 지도 (개운 습관)');
    eq(rx1.prescriptions[4].label, '처방 개운템');
  });
  test('임상 소견·복약 지도 문장이 쉬운 처방 말투', function () {
    ok(/해요|보세요|좋아요/.test(rx1.condition), rx1.condition);
    ok(/해요/.test(rx1.flowLine), rx1.flowLine);
    ok(rx1.luckyItemSub.indexOf('처방') !== -1, rx1.luckyItemSub);
    ok(rx1.prescriptions[0].why.indexOf('채워 주는 색') !== -1, rx1.prescriptions[0].why);
    ok(rx1.avoid.every(function (x) { return /(않기|피하기|미루기)$/.test(x); }), rx1.avoid.join(','));
    ok(rx1.push.every(function (x) { return /기$/.test(x); }), rx1.push.join(','));
    ok(!/1건|1통/.test(rx1.push.concat(rx1.avoid).join(' ')), rx1.push.concat(rx1.avoid).join(' '));
  });
  test('오늘 처방 문장에 어려운 명리 용어 잔존 없음', function () {
    var all = [rx1.condition, rx1.flowLine, rx1.luckyItemSub]
      .concat(rx1.prescriptions.map(function (p) { return p.why; }))
      .concat([rx1.year2027.tag, rx1.year2027.text])
      .join(' ');
    ok(!/생\(生\)|극\(克\)|충\(沖\)|합\(合\)|수리|십성|일간|원국|기력|유지 용법/.test(all), all);
    ok(all.indexOf('undefined') === -1, all);
  });
  test('처방 항목 설명 — 이유만 남기고 권유 꼬리 문장 없음', function () {
    // 사용자 지적: "오늘 하루 한 번 따라 해 보세요"처럼 이유 뒤에 행동을 재촉하는 문장은 붙이지 않는다
    for (var i = 0; i < 60; i++) {
      var dt = new Date(Date.UTC(2026, 11, 16) + i * 86400000);
      var r = Rx.build(natal, Man.dayInfo(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate()));
      var why = r.prescriptions.map(function (p) { return p.why; }).join(' ');
      ok(!/해 보세요|따라 해|실천해|꼭 지켜/.test(why), why);
    }
    eq(rx1.prescriptions[3].why, '부족한 나무 기운을 직접 채워 주는 행동이에요.');
    ok(rx1.luckyItemSub.indexOf('처방') !== -1, rx1.luckyItemSub);
  });
  test('개운 습관 문구 — 처방 차트 용어·딱딱한 한자어 없음', function () {
    var all = ['木', '火', '土', '金', '水'].map(function (el) { return Rx.HABITS[el].join(' | '); }).join(' | ');
    ok(!/복용|섭취|착용|개방|조사|완청|열람|폐기|이완|보행|1일 1회|1건|1잔|1컵/.test(all), all);
    ok(Rx.HABITS['金'].indexOf('흰 옷 입고 나가 보기') !== -1, Rx.HABITS['金'].join(','));
    ['木', '火', '土', '金', '水'].forEach(function (el) {
      eq(Rx.HABITS[el].length, 5, el);
      Rx.HABITS[el].forEach(function (h) { ok(h.length >= 8, el + ' ' + h); });
    });
  });

  console.log('\n[10] 2027 정미년 신년사주');
  var Y = root.SajuRx && root.SajuRx.Year2027;
  test('Year2027 모듈 로드', function () { ok(Y && typeof Y.build === 'function'); });
  var yr = Y.build(natal);
  test('기본 구성 — 총운·3영역·상하반기·월운·연간 처방', function () {
    ok(yr.keyword.length > 3);
    ok(yr.oneLine.length > 20);
    eq(yr.areas.length, 3);
    deepEq(yr.areas.map(function (a) { return a.key; }), ['money', 'work', 'relation']);
    eq(yr.halves.length, 2);
    ok(yr.months.length >= 3 && yr.months.length <= 4, 'months ' + yr.months.length);
    ok(yr.guide.prescriptions.length === 5);
    ok(yr.guide.color.hex && yr.guide.habit.length > 3);
    ok(yr.title.indexOf('2027 정미년(丁未)') !== -1);
  });
  test('丁未 × 경금 일간 — 천간 정관 · 지지 정인', function () {
    eq(yr.relation.stemGod, '정관');
    eq(yr.relation.branchGod, '정인');
    ok(yr.oneLine.indexOf('책임') !== -1, yr.oneLine);
  });
  test('원국 지지 午 → 未와 잘 어울리는 플래그, 원국 지지 글자 비노출', function () {
    ok(yr.relation.flags.join(' ').indexOf('잘 어울') !== -1, yr.relation.flags.join(' '));
    ok(yr.relation.text.indexOf('午') === -1, '원국 지지 글자 노출');
  });
  test('2027 기운 설명·월운 제목 — 자연스러운 문장', function () {
    ok(yr.relation.text.indexOf('쪽이 힘을 받고') !== -1, yr.relation.text);
    ok(yr.relation.text.indexOf('쪽을 키워') === -1, yr.relation.text);
    ok(yr.relation.stemMeaning.indexOf('규칙과 맡은 자리') !== -1, yr.relation.stemMeaning);
    yr.allMonths.forEach(function (m) {
      ok(m.title.indexOf('기운이 좋은 달') === -1, m.title);
      ok(/달$/.test(m.title), m.title);
    });
    ok(!/辰月|午月/.test(yr.halves[0].text + yr.halves[1].text), '반기 문장에 한자 월 표기 없음');
  });
  test('연간 처방 항목 설명 — 이유만 남기고 권유 꼬리 없음', function () {
    var why = yr.guide.prescriptions.map(function (p) { return p.why; }).join(' ');
    ok(!/해 보세요|따라 해|실천해|꼭 지켜/.test(why), why);
    ok(/행동이에요\.$/.test(yr.guide.prescriptions[3].why), yr.guide.prescriptions[3].why);
  });
  test('오행 결핍·원국 과열 계산', function () {
    eq(yr.guide.el, '木');
    ok(yr.relation.text.indexOf('0/8') !== -1, yr.relation.text);
    ok(yr.relation.text.indexOf('절반') !== -1, yr.relation.text);
  });
  test('월운 — 12개 절기월·각 달 십성·기간·톤', function () {
    yr.months.forEach(function (m) {
      ok(m.label && m.hanja.length === 2 && m.period && m.title && m.text);
      ok(['good', 'caution', 'neutral'].indexOf(m.tone) !== -1, m.tone);
    });
    var all = yr.allMonths;
    eq(all.length, 12);
    eq(all[0].hanja, '壬寅');
    eq(all[5].hanja, '丁未');
  });
  test('2027 공유 멘트 — 새 형식·개인정보 미포함', function () {
    var url = 'https://eventmoa.pe.kr/saju-rx/';
    var body = Y.shareBody(yr);
    var txt = Y.shareText(yr, url);
    eq(txt,
      '2027년 정미년 사주 처방전 💊\n' +
      '\n' +
      '올해의 한마디: ' + yr.keyword + ' / 한 줄 요약: ' + yr.structure + '\n' +
      '\n' +
      '2027 내 신년사주 보기 👇\n' + url);
    ok(body.indexOf(url) === -1, 'body has no url');
    ok(txt.indexOf('1990') === -1, 'no birth year');
    ok(txt.indexOf('테스트') === -1, 'no name');
  });
  test('리포트 전체에 생년월일·비일주 글자·이름·undefined 없음', function () {
    var blob = JSON.stringify(yr) + Y.shareText(yr, '');
    ok(blob.indexOf('1990-05-15') === -1);
    ['庚午', '辛巳', '壬午'].forEach(function (h) { ok(blob.indexOf(h) === -1, h + ' 노출'); });
    ok(blob.indexOf('테스트') === -1);
    ok(blob.indexOf('undefined') === -1 && blob.indexOf('NaN') === -1);
    ok(blob.indexOf('은(는)') === -1, '조사 미치환');
  });
  test('신년사주 문구 — 쉬운 처방 말투, 어려운 명리 용어 없음', function () {
    ok(yr.areas[0].diagnosis.indexOf('올해') !== -1);
    ok(yr.areas[0].prescription.length > 5);
    var visible = [yr.keyword, yr.structure, yr.oneLine, yr.relation.text, yr.relation.stemMeaning, yr.relation.branchMeaning]
      .concat(yr.areas.map(function (a) { return a.diagnosis + ' ' + a.prescription; }))
      .concat(yr.halves.map(function (h) { return h.text; }))
      .concat(yr.months.map(function (m) { return m.title + ' ' + m.text; }))
      .concat(yr.guide.prescriptions.map(function (p) { return p.why; }))
      .join(' ');
    ok(/해요|보세요|좋아요/.test(visible), visible);
    ok(!/생\(生\)|극\(克\)|충\(沖\)|합\(合\)|수리|십성|일간|원국|기력|관인상생|식상생재|재관/.test(visible), visible);
    ok(visible.indexOf('undefined') === -1 && visible.indexOf('NaN') === -1, visible);
  });
  test('10개 일간 모두 리포트 생성 — 오류·undefined 없음', function () {
    for (var i = 0; i < 10; i++) {
      var dt = new Date(Date.UTC(1994, 0, 10) + i * 86400000);
      var dateStr = dt.getUTCFullYear() + '-' + ('0' + (dt.getUTCMonth() + 1)).slice(-2) + '-' + ('0' + dt.getUTCDate()).slice(-2);
      var n = Man.calculate({ birthDate: dateStr, timeKey: 'unknown' });
      var r = Y.build(n);
      ok(r.keyword.length > 2 && r.areas.length === 3 && r.months.length >= 3);
      var js = JSON.stringify(r);
      ok(js.indexOf('undefined') === -1 && js.indexOf('NaN') === -1, dateStr);
    }
  });
  test('학생·성인 공용 3영역 라벨 — 일 · 진로', function () {
    deepEq(yr.areas.map(function (a) { return a.label; }), ['재물', '일 · 진로', '관계 · 건강']);
    for (var i = 0; i < 10; i++) {
      var dt = new Date(Date.UTC(1994, 0, 10) + i * 86400000);
      var dateStr = dt.getUTCFullYear() + '-' + ('0' + (dt.getUTCMonth() + 1)).slice(-2) + '-' + ('0' + dt.getUTCDate()).slice(-2);
      var n = Man.calculate({ birthDate: dateStr, timeKey: 'unknown' });
      eq(Y.build(n).areas[1].label, '일 · 진로', dateStr);
    }
  });
  test('직장인 전용 어휘 없음 — 신년사주·오늘의 처방 문구 전부', function () {
    var banned = /업무|회사|직장|이직|승진|야근|출근|연봉|보고서|결재|거래처|동업|보증/;
    function collect(r) {
      return [r.keyword, r.structure, r.oneLine, r.relation.text, r.relation.stemMeaning, r.relation.branchMeaning]
        .concat(r.areas.map(function (a) { return a.label + ' ' + a.diagnosis + ' ' + a.prescription; }))
        .concat(r.halves.map(function (h) { return h.text; }))
        .concat(r.months.map(function (m) { return m.title + ' ' + m.text; }))
        .concat(r.allMonths.map(function (m) { return m.title + ' ' + m.text; }))
        .concat(r.guide.prescriptions.map(function (p) { return p.main + ' ' + p.why; }))
        .join(' ');
    }
    var blob = collect(yr);
    for (var i = 0; i < 10; i++) {
      var dt = new Date(Date.UTC(1994, 0, 10) + i * 86400000);
      var dateStr = dt.getUTCFullYear() + '-' + ('0' + (dt.getUTCMonth() + 1)).slice(-2) + '-' + ('0' + dt.getUTCDate()).slice(-2);
      blob += ' ' + collect(Y.build(Man.calculate({ birthDate: dateStr, timeKey: 'unknown' })));
    }
    var hit = blob.match(banned);
    ok(!hit, '직장인 전용 어휘: ' + (hit && hit[0]));
    var rxAll = [];
    for (var j = 0; j < 60; j++) {
      var d2 = new Date(Date.UTC(2026, 11, 16) + j * 86400000);
      var rx = Rx.build(natal, Man.dayInfo(d2.getUTCFullYear(), d2.getUTCMonth() + 1, d2.getUTCDate()));
      rxAll.push([rx.condition, rx.flowLine].concat(rx.push).concat(rx.avoid).join(' '));
    }
    var hit2 = rxAll.join(' ').match(banned);
    ok(!hit2, '오늘의 처방 직장인 전용 어휘: ' + (hit2 && hit2[0]));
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

  /*
   * PNG render()용 캔버스 목업 — QuickJS·Node에는 canvas가 없으므로
   * 글자 폭(한글 0.865em·라틴 0.56em·공백 0.26em)만 흉내 내는 컨텍스트를 만들어
   * 실제 render()가 그린 글자의 좌표를 검사한다.
   */
  function mockContext(calls) {
    function sizeOf(font) {
      var mm = String(font).match(/([0-9.]+)px/);
      return mm ? parseFloat(mm[1]) : 16;
    }
    function charW(ch, size) {
      var c = ch.charCodeAt(0);
      if (c === 0x00B7 || c === 0x2027) return size * 0.36;
      if (c === 0x2014 || c === 0x2015) return size;
      if (c === 0x20) return size * 0.26;
      if (". ,:;()[]%!?'".indexOf(ch) !== -1) return size * 0.34;
      if (c >= 0x1100) return size * 0.865;
      return size * 0.56;
    }
    var ctx = {
      font: '10px sans-serif', fillStyle: '#000000', strokeStyle: '#000000', lineWidth: 1,
      textAlign: 'left', textBaseline: 'top', lineJoin: 'miter', _stack: [],
      measure: function (s, font) {
        var size = sizeOf(font || ctx.font);
        var w = 0;
        for (var i = 0; i < String(s).length; i++) w += charW(String(s)[i], size);
        return w;
      },
      measureText: function (s) {
        var size = sizeOf(ctx.font);
        return {
          width: ctx.measure(s, ctx.font),
          actualBoundingBoxAscent: size * 0.78,
          actualBoundingBoxDescent: size * 0.22
        };
      },
      fillText: function (s, x, y) { calls.push({ s: String(s), x: x, y: y, font: ctx.font, align: ctx.textAlign }); },
      save: function () {
        ctx._stack.push({ font: ctx.font, fillStyle: ctx.fillStyle, strokeStyle: ctx.strokeStyle, lineWidth: ctx.lineWidth, textAlign: ctx.textAlign, textBaseline: ctx.textBaseline });
      },
      restore: function () {
        var s = ctx._stack.pop();
        if (s) { ctx.font = s.font; ctx.fillStyle = s.fillStyle; ctx.strokeStyle = s.strokeStyle; ctx.lineWidth = s.lineWidth; ctx.textAlign = s.textAlign; ctx.textBaseline = s.textBaseline; }
      },
      fillRect: function () {}, strokeRect: function () {}, beginPath: function () {}, moveTo: function () {},
      lineTo: function () {}, stroke: function () {}, fill: function () {}, arc: function () {},
      setLineDash: function () {}, translate: function () {}, rotate: function () {}, clearRect: function () {}
    };
    return ctx;
  }

  test('PNG 2027 예고 — 설명 전문 출력, 푸터·`처방 발행`과 겹치지 않음 (실제 렌더)', function () {
    ok(Card && typeof Card.render === 'function', 'Card.render');
    var calls = [];
    var ctx = mockContext(calls);
    var prevDoc = root.document;
    root.document = {
      createElement: function () {
        var cv = { width: 0, height: 0 };
        cv.getContext = function () { return ctx; };
        return cv;
      }
    };
    var lacksSeen = {};
    var minGap = 1e9;      // 예고 전문 마지막 줄 잉크 아래 ~ 푸터 잉크 위
    var minRightGap = 1e9; // 예고 전문 오른쪽 끝 ~ `처방 발행` 왼쪽 끝
    var cards = 0;
    function pad2(n) { return ('0' + n).slice(-2); }
    try {
      for (var y = 1990; y <= 1992; y += 1) {
        for (var m = 1; m <= 12; m += 3) {
          for (var d = 4; d <= 25; d += 7) {
            var natalM = Man.calculate({ birthDate: y + '-' + pad2(m) + '-' + pad2(d), timeKey: 'unknown' });
            for (var t = 0; t < 30; t += 6) {
              var dt = new Date(Date.UTC(2026, 11, 16) + t * 86400000);
              var rx = Rx.build(natalM, Man.dayInfo(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate()));
              calls.length = 0;
              Card.render({ rx: rx, natal: natalM, name: '', today: rx.today });
              cards += 1;
              lacksSeen[natalM.lacking] = true;

              var label = null, tag = null, foot = null;
              var textLines = [];
              for (var i = 0; i < calls.length; i++) {
                var c = calls[i];
                if (c.s.indexOf('연간 소견서 예고') !== -1) label = c;
                else if (c.s.indexOf('재미·참고용') !== -1) foot = c;
                else if (c.font.indexOf('700 19px') !== -1 && c.x === 76) tag = c;
                else if (c.font.indexOf('400 17px') !== -1 && c.x === 76) textLines.push(c);
              }
              ok(label && label.y > 0, '예고 라벨 없음 (' + natalM.lacking + ')');
              ok(tag && tag.s === rx.year2027.tag, '예고 요약 한 줄 없음 (' + natalM.lacking + ')');
              ok(textLines.length >= 1, '예고 설명 없음 (' + natalM.lacking + ')');

              // 전문이 그대로 다 들어갔는지 (줄바꿈·공백만 다르고 글자는 같아야 한다)
              var drawn = textLines.map(function (l) { return l.s; }).join('').replace(/\s+/g, '');
              var want = String(rx.year2027.text).replace(/\s+/g, '');
              eq(drawn, want, '예고 설명 전문 불일치 (' + natalM.lacking + ')');

              var bottom = 0, right = 0;
              textLines.forEach(function (l) {
                bottom = Math.max(bottom, l.y + 17);
                right = Math.max(right, l.x + ctx.measure(l.s, l.font));
              });
              minGap = Math.min(minGap, foot.y - bottom);
              minRightGap = Math.min(minRightGap, (1004 - 58 - 18) - right);
            }
          }
        }
      }
    } finally {
      root.document = prevDoc;
    }

    eq(Object.keys(lacksSeen).length, 5, '5개 오행 카드 모두 검사 (' + Object.keys(lacksSeen).join(',') + ')');
    ok(cards > 100, '검사 카드 수 ' + cards);
    ok(minGap >= 6, '예고 전문이 푸터와 너무 가깝다 (' + minGap.toFixed(1) + 'px)');
    ok(minRightGap >= 8, '예고 전문이 `처방 발행`·도장을 침범한다 (' + minRightGap.toFixed(1) + 'px)');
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
    var rxSrc = SRC['js/prescriptions.js'] || '';
    var yearSrc = SRC['js/year2027.js'] || '';
    test('처방전 라벨 — 임상 소견·처방(개운템)·용법·용량·복약 지도·금기사항', function () {
      ok(appSrc.indexOf('임상 소견') !== -1, '임상 소견');
      ok(appSrc.indexOf('처방(개운템)') !== -1, '처방(개운템)');
      ok(appSrc.indexOf('용법·용량') !== -1, '용법·용량');
      ok(appSrc.indexOf('복약 지도') !== -1, '복약 지도');
      ok(appSrc.indexOf('금기사항') !== -1, '금기사항');
      ok(appSrc.indexOf('2027 정미년(丁未) 연간 소견서 예고') !== -1, '연간 소견서 예고');
    });
    test('2027 신년사주 진입 버튼·화면·돌아가기', function () {
      ok(appSrc.indexOf('2027 정미년 신년사주 보러 가기 →') !== -1, '진입 버튼');
      ok(appSrc.indexOf('btn-year2027') !== -1, '버튼 id');
      ok(appSrc.indexOf('오늘의 처방전으로 돌아가기') !== -1, '돌아가기');
      ok(appSrc.indexOf('2027 정미년 연간 소견서') !== -1, '연간 소견서');
      ok(htmlSrc.indexOf('view-year2027') !== -1, '화면 섹션');
      ok(htmlSrc.indexOf('js/year2027.js') !== -1, '스크립트');
    });
    test('이름 입력칸 placeholder — 사람 이름 예시 제거', function () {
      ok(htmlSrc.indexOf('닉네임 또는 비워 두기') !== -1, '닉네임 placeholder');
      ok(htmlSrc.indexOf('홍길동') === -1, '홍길동 잔존');
    });
    test('매일 00:00(KST) 갱신 안내 — 웹 화면에만 표시', function () {
      ok(htmlSrc.indexOf('매일 00:00(KST) 기준 새 처방전으로 자동 갱신됩니다.') !== -1, '안내 문구');
      ok(cssSrc.indexOf('.footer-notice') !== -1, '안내 스타일');
      ok(canvasSrc.indexOf('00:00(KST)') === -1, 'PNG 미포함');
      ok(rxSrc.indexOf('00:00(KST)') === -1 && yearSrc.indexOf('00:00(KST)') === -1, '공유 멘트 미포함');
    });
    test('신년사주 소스 — 생년월일 필드·민경·1994 미노출', function () {
      ok(yearSrc.indexOf('birthDate') === -1, 'year2027.js 는 birthDate 를 다루지 않는다');
      [appSrc, canvasSrc, cssSrc, htmlSrc, rxSrc, yearSrc].forEach(function (s) {
        ok(s.indexOf('1994-01-19') === -1, '1994-01-19 잔존');
        ok(s.indexOf('민경') === -1, '민경 잔존');
      });
    });
    test('소스 — 직장인 전용 어휘 0건 (학생·성인 공용 말투)', function () {
      var banned = /업무|회사|직장|이직|승진|야근|출근|연봉|보고서|결재|거래처|동업|보증/;
      [['js/prescriptions.js', rxSrc], ['js/year2027.js', yearSrc], ['js/app.js', appSrc], ['index.html', htmlSrc], ['js/canvas.js', canvasSrc]].forEach(function (pair) {
        var hit = pair[1].match(banned);
        ok(!hit, pair[0] + ' 에 ' + (hit && hit[0]) + ' 잔존');
      });
      ok(appSrc.indexOf('재물 · 일/진로 · 관계/건강') !== -1, '3영역 메타 라벨');
    });
    test('開運處方 도장 — 인주 빨강(웹·PNG 동일)', function () {
      ok(cssSrc.indexOf('--stamp-ink: #B8332A') !== -1, 'CSS 인주색 변수');
      ok(/border: 1px solid var\(--stamp-ink\)/.test(cssSrc), 'CSS 도장 테두리 인주색');
      ok(/\.rx-stamp \{[^}]*color: var\(--stamp-ink\)/.test(cssSrc), 'CSS 도장 한자 인주색');
      ok(canvasSrc.indexOf("var STAMP_INK = '#B8332A';") !== -1, 'PNG 인주색 상수');
      ok(/function drawStamp[\s\S]*ctx\.strokeStyle = STAMP_INK;/.test(canvasSrc), 'PNG 도장 테두리 인주색');
      ok(/function drawStamp[\s\S]*txtCentered\(chars\[i\], gx, gy \+ 1, '700 19px ' \+ SERIF, STAMP_INK\)/.test(canvasSrc), 'PNG 도장 한자 인주색');
      // `처방 발행` 글자는 진회색 유지
      ok(canvasSrc.indexOf("txt('처방 발행', x1 - STAMP_SIZE - 18, stampCy - 10, f(600, 15), FAINT, 'right')") !== -1, '처방 발행 진회색 유지');
      // 开運處方 외의 `처방` 박스·헤더 마크는 검정 유지
      ok(canvasSrc.indexOf("txtCentered('처방', x0 + markW / 2") !== -1, '헤더 처방 박스 유지');
    });
    test('오행 5색 포인트 — 계산·웹 CSS·PNG 동일 배색', function () {
      var palette = { '木': '#2E6F40', '火': '#C84B31', '土': '#B88228', '金': '#6E737B', '水': '#1D4E89' };
      var cols = root.SajuRx.Man.ELEMENT_COLOR;
      ok(cols, 'Man.ELEMENT_COLOR');
      Object.keys(palette).forEach(function (el) {
        eq(cols[el], palette[el], 'ELEMENT_COLOR ' + el);
        ok(cssSrc.indexOf(palette[el]) !== -1, 'css 에 ' + el + ' 색 없음');
        ok(canvasSrc.indexOf(palette[el]) !== -1, 'canvas.js 에 ' + el + ' 색 없음');
      });
      ok(cssSrc.indexOf('--el-wood: #2E6F40') !== -1, 'css 오행 변수');
      ok(cssSrc.indexOf('background: var(--el, #111111)') !== -1, '오행 막대 5색 채움');
      ok(cssSrc.indexOf('.legend-lack') !== -1 && appSrc.indexOf('legend-lack') !== -1, '부족 오행 태그');
      ok(appSrc.indexOf('data-el="\' + rx.lackEl + \'"') !== -1 || appSrc.indexOf('<strong data-el=') !== -1, '웹 부족 오행 강조');
      ok(canvasSrc.indexOf('elColor(natal.lacking)') !== -1, 'PNG 부족 오행 강조');
      ok(cssSrc.indexOf('linear-gradient') === -1, '그라데이션 금지');
    });
    test('공유 버튼 통일 — `X로 공유` 제거, `공유하기` 하나로', function () {
      ok(appSrc.indexOf('X로 공유') === -1, 'X로 공유 버튼 제거');
      ok(appSrc.indexOf('btn-x') === -1 && appSrc.indexOf('btn-yr-x') === -1, 'X 공유 버튼 id 제거');
      ok(appSrc.indexOf('x.com/intent/tweet') === -1, 'x.com/intent/tweet 버튼 없음');
      ok(appSrc.indexOf('twitter.com') === -1, 'app.js 에 twitter.com 잔존');
      ok(appSrc.indexOf('openXIntent') === -1 && appSrc.indexOf('onXClick') === -1, 'X 인텐트 헬퍼·핸들러 제거');
      ok((appSrc.match(/id="btn-share"/g) || []).length === 1, '오늘의 처방전 공유하기 버튼');
      ok((appSrc.match(/id="btn-yr-share"/g) || []).length === 1, '2027 신년사주 공유하기 버튼');
      ok(appSrc.indexOf('onYearShareClick') !== -1, '2027 공유하기 핸들러 연결');
      ok(appSrc.indexOf('공유하기 (X · 카톡 · 인스타)') !== -1, '공유하기 라벨에 X·카톡·인스타');
      ok(appSrc.indexOf('id="btn-copy"') !== -1 && appSrc.indexOf('id="btn-yr-copy"') !== -1, '공유 멘트 복사 유지');
      ok(appSrc.indexOf('id="btn-save"') !== -1 && appSrc.indexOf('id="btn-again"') !== -1, '이미지 저장·다시 처방받기 유지');
      ok(appSrc.indexOf('SHARE_TITLE') === -1, '공유 시트 제목(title) 상수 제거');
      ok(appSrc.indexOf('navigator.share({ text: text })') !== -1, '텍스트 공유 폴백은 제목 없이 text만 전달');
      ok(appSrc.indexOf('shareTextFallback(Year.shareText(currentYearReport, SITE_URL), setYearStatus)') !== -1, '2027 화면도 텍스트 공유+복사 폴백');
    });
    test('공유하기 — 처방전 PNG 파일 + 멘트 함께 공유, 미지원·거부 시 폴백', function () {
      ok(appSrc.indexOf('Card.exportPNG(currentModel)') !== -1, '공유 시 PNG 생성');
      ok(appSrc.indexOf("new File([out.blob], out.filename, { type: 'image/png' })") !== -1, 'PNG File 객체');
      ok(appSrc.indexOf('navigator.canShare({ files: [file] })') !== -1, 'canShare 파일 지원 확인');
      ok(appSrc.indexOf('navigator.share({ files: [file], text: text })') !== -1, '파일+텍스트 동시 공유');
      ok(appSrc.indexOf('function isAbortError') !== -1 && appSrc.indexOf("err.name === 'AbortError'") !== -1, '사용자 취소 AbortError 구분');
      ok(appSrc.indexOf('function shareTextFallback') !== -1 && appSrc.indexOf('shareTextFallback(text, setStatus)') !== -1, '텍스트 공유→복사 폴백');
      ok(appSrc.indexOf('copyText(text)') !== -1, '클립보드 복사 폴백');
    });
    test('PNG 금기·복약 불릿 — 대시가 글자 잉크 세로 중앙', function () {
      ok(canvasSrc.indexOf('var midY = cy + 10;') !== -1, '대시·텍스트 공통 중앙 y');
      ok(/moveTo\(bx, midY\)/.test(canvasSrc) && /lineTo\(bx \+ 13, midY\)/.test(canvasSrc), '대시 중심 = midY');
      ok(canvasSrc.indexOf('txtMid(lineText, bx + 24, midY, bulletFont') !== -1, '텍스트도 잉크 중앙 midY');
      ok(canvasSrc.indexOf('cy + 17') === -1, '바닥 고정 대시 제거');
      ok(cssSrc.indexOf('top: 0.775em') !== -1, '웹 불릿 세로 중앙');
    });
    test('PNG 하단 여백 — 절취 점선·도장·푸터 간격', function () {
      ok(canvasSrc.indexOf('var footY = H - PAD - 13;') !== -1, '푸터를 안쪽 프레임 16px 위로');
      // 도장은 절취 점선과 푸터 주소 줄 사이 정중앙, 주소 줄 위로 최소 34px은 띄운다
      ok(canvasSrc.indexOf('var footInkTop = footY + 3;') !== -1, '푸터 잉크 상단 기준');
      ok(canvasSrc.indexOf('var stampCy = Math.min((y + footInkTop) / 2, footInkTop - 34 - STAMP_SIZE / 2 - 3);') !== -1, '도장 세로 좌표 — 점선/푸터 중앙 + 주소 줄 최소 여백');
      ok(canvasSrc.indexOf('drawStamp(x1 - STAMP_SIZE / 2, stampCy)') !== -1, '도장 중심');
      ok(canvasSrc.indexOf('var STAMP_SIZE = 58;') !== -1, '도장 한 변 58px');
      ok(canvasSrc.indexOf('var ROW_H = 42;') !== -1 && canvasSrc.indexOf('var ITEM_ROW_H = 70;') !== -1, '처방 표 행 높이 — 점선 아래 여백 확보');
      ok(canvasSrc.indexOf('var TABLE_GAP = 16;') !== -1, '표 위아래 공백 16px');
    });
    test('2027 예고 — 라벨·요약·설명 전문, 오행 개수·비율 문구 없음', function () {
      // PNG 절취선 아래: 라벨 + 굵은 요약 한 줄 + 원래 예고 설명 전문
      ok(canvasSrc.indexOf("txt('2027 정미년(丁未) 연간 소견서 예고', x0, YR_LABEL_TOP, YR_LABEL_FONT, FAINT, 'left')") !== -1, 'PNG 예고 라벨');
      ok(canvasSrc.indexOf("txt(yrTagLine, x0, YR_TAG_TOP, YR_TAG_FONT, INK, 'left')") !== -1, 'PNG 예고 요약 굵은 한 줄');
      ok(canvasSrc.indexOf('sentenceLines(ctx, rx.year2027.text, yrW)') !== -1, 'PNG 예고 설명 전문');
      ok(/var YR_TAG_FONT = f\(700, 19\)/.test(canvasSrc), 'PNG 예고 요약 700 굵기');
      ok(canvasSrc.indexOf('rx.year2027.summary') === -1, 'PNG 에 summary 잔존');
      ok(appSrc.indexOf('y2027-sum') === -1, '웹 예고에 비율 줄 없음');
      ok(appSrc.indexOf('rx.year2027.summary') === -1, '웹에 summary 잔존');
      ok(rxSrc.indexOf('summary:') === -1, 'prescriptions.js 예고 summary 제거');
      eq(rx1.year2027.summary, undefined, 'year2027.summary 는 없음');
      // 예고 설명에는 오행 개수·비율 같은 계산 문구를 넣지 않는다
      ['木', '火', '土', '金', '水'].forEach(function (el) {
        var t = Rx.ELEMENT_INFO[el].balance2027;
        ok(t.indexOf('%') === -1 && !/\d+\s*개/.test(t), el + ' 예고 설명에 계산 문구');
      });
    });
    test('OG 이미지·메타태그 — X/카톡 링크 미리보기', function () {
      ok(htmlSrc.indexOf('property="og:image" content="https://eventmoa.pe.kr/saju-rx/assets/og-card.png"') !== -1, 'og:image');
      ok(htmlSrc.indexOf('name="twitter:card" content="summary_large_image"') !== -1, 'twitter:card large');
      ok(htmlSrc.indexOf('name="twitter:title"') !== -1 && htmlSrc.indexOf('name="twitter:description"') !== -1 && htmlSrc.indexOf('name="twitter:image" content="https://eventmoa.pe.kr/saju-rx/assets/og-card.png"') !== -1, 'twitter 메타');
      ok(htmlSrc.indexOf('property="og:title"') !== -1 && htmlSrc.indexOf('property="og:description"') !== -1 && htmlSrc.indexOf('property="og:url"') !== -1, 'og 메타');
    });
  }

  console.log('\n=== 결과: ' + passed + '개 통과, ' + failed + '개 실패 ===');
  if (failed) {
    failures.forEach(function (f) { console.log(' - ' + f); });
  }
  root.__TEST_RESULT__ = { passed: passed, failed: failed, failures: failures };
  if (typeof process !== 'undefined' && process.exit && failed) process.exit(1);
})(typeof globalThis !== 'undefined' ? globalThis : this);
