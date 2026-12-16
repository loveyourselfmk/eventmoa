/*
 * 사주 개운 처방전 — 만세력 계산 모듈
 * - 연주: 입춘 절입 시각 기준
 * - 월주: 24절기(절) 근사 시각 기준, 오호둔(五虎遁)으로 월간 산출
 * - 일주: 1900-01-01 = 甲戌일 기준 60갑자 오프셋
 * - 시주: 오서둔(五鼠遁) + 12지지 시간대
 * 외부 의존성 없음. 브라우저/Node/QuickJS 어디서든 globalThis.SajuRx.Man 으로 접근.
 */
(function (root) {
  'use strict';

  var GAN = [
    { ch: '甲', ko: '갑', el: '木', yang: true },
    { ch: '乙', ko: '을', el: '木', yang: false },
    { ch: '丙', ko: '병', el: '火', yang: true },
    { ch: '丁', ko: '정', el: '火', yang: false },
    { ch: '戊', ko: '무', el: '土', yang: true },
    { ch: '己', ko: '기', el: '土', yang: false },
    { ch: '庚', ko: '경', el: '金', yang: true },
    { ch: '辛', ko: '신', el: '金', yang: false },
    { ch: '壬', ko: '임', el: '水', yang: true },
    { ch: '癸', ko: '계', el: '水', yang: false }
  ];

  var JI = [
    { ch: '子', ko: '자', el: '水', animal: '쥐' },
    { ch: '丑', ko: '축', el: '土', animal: '소' },
    { ch: '寅', ko: '인', el: '木', animal: '호랑이' },
    { ch: '卯', ko: '묘', el: '木', animal: '토끼' },
    { ch: '辰', ko: '진', el: '土', animal: '용' },
    { ch: '巳', ko: '사', el: '火', animal: '뱀' },
    { ch: '午', ko: '오', el: '火', animal: '말' },
    { ch: '未', ko: '미', el: '土', animal: '양' },
    { ch: '申', ko: '신', el: '金', animal: '원숭이' },
    { ch: '酉', ko: '유', el: '金', animal: '닭' },
    { ch: '戌', ko: '술', el: '土', animal: '개' },
    { ch: '亥', ko: '해', el: '水', animal: '돼지' }
  ];

  var ELEMENT_ORDER = ['木', '火', '土', '金', '水'];
  var ELEMENT_KO = { 木: '목', 火: '화', 土: '토', 金: '금', 水: '수' };
  // 오행 5색 포인트 — 흰 배경에서 대비가 서는 차분한 톤다운 5색 (웹 CSS·PNG 공통 기준값)
  var ELEMENT_COLOR = {
    木: '#2E6F40', // 딥 그린
    火: '#C84B31', // 테라코타 레드
    土: '#B88228', // 차분한 황토·오커
    金: '#6E737B', // 슬레이트 실버 그레이
    水: '#1D4E89'  // 딥 네이비 블루
  };
  // 상생: 木→火→土→金→水→木
  var GENERATES = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
  // 상극: 木克土 土克水 水克火 火克金 金克木
  var CONTROLS = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
  // 부족 오행 동률일 때 우선순위 — 2027 정미년(火·土)의 과열을 식혀 줄 水·金 우선
  var LACK_PRIORITY = ['水', '金', '木', '火', '土'];

  // 24절기 근사 오프셋(분). 0=소한, 2=입춘, 4=경칩 … 22=대설
  var S_TERM_INFO = [
    0, 21208, 42467, 63836, 85337, 107014, 128867, 150921,
    173149, 195551, 218072, 240693, 263343, 285989, 308563, 331033,
    353350, 375494, 397447, 419210, 440795, 462224, 483532, 504758
  ];
  // 절(節) — 월을 가르는 절기만 사용
  var JIE_INDEXES = [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22];
  var TERM_NAMES = [
    '소한', '대한', '입춘', '우수', '경칩', '춘분', '청명', '곡우',
    '입하', '소만', '망종', '하지', '소서', '대서', '입추', '처서',
    '백로', '추분', '한로', '상강', '입동', '소설', '대설', '동지'
  ];

  var HOUR_SLOTS = [
    { key: 'ja', ko: '자시', hanja: '子時', branch: 0, hour: 0, range: '23:00–01:00' },
    { key: 'chuk', ko: '축시', hanja: '丑時', branch: 1, hour: 2, range: '01:00–03:00' },
    { key: 'in', ko: '인시', hanja: '寅時', branch: 2, hour: 4, range: '03:00–05:00' },
    { key: 'myo', ko: '묘시', hanja: '卯時', branch: 3, hour: 6, range: '05:00–07:00' },
    { key: 'jin', ko: '진시', hanja: '辰時', branch: 4, hour: 8, range: '07:00–09:00' },
    { key: 'sa', ko: '사시', hanja: '巳時', branch: 5, hour: 10, range: '09:00–11:00' },
    { key: 'o', ko: '오시', hanja: '午時', branch: 6, hour: 12, range: '11:00–13:00' },
    { key: 'mi', ko: '미시', hanja: '未時', branch: 7, hour: 14, range: '13:00–15:00' },
    { key: 'sin', ko: '신시', hanja: '申時', branch: 8, hour: 16, range: '15:00–17:00' },
    { key: 'yu', ko: '유시', hanja: '酉時', branch: 9, hour: 18, range: '17:00–19:00' },
    { key: 'sul', ko: '술시', hanja: '戌時', branch: 10, hour: 20, range: '19:00–21:00' },
    { key: 'hae', ko: '해시', hanja: '亥時', branch: 11, hour: 22, range: '21:00–23:00' }
  ];

  var WEEKDAYS_KO = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];

  var DAY_MS = 86400000;
  var DAY_ANCHOR_MS = Date.UTC(1900, 0, 1); // 1900-01-01 = 甲戌(60갑자 11번째, 0-based 10)
  var DAY_ANCHOR_INDEX = 10;
  var KST_OFFSET_MS = 9 * 3600000;

  function mod(a, n) {
    return ((a % n) + n) % n;
  }

  function pad2(n) {
    return (n < 10 ? '0' : '') + n;
  }

  function pillarIndex(stem, branch) {
    for (var i = 0; i < 60; i++) {
      if (i % 10 === stem && i % 12 === branch) return i;
    }
    return -1;
  }

  /**
   * 절기 시각(근사). 반환값은 "KST 벽시계를 UTC 밀리초처럼 표현한 값"이라
   * Date.UTC(y, m-1, d, hh, mm) 와 그대로 비교할 수 있다.
   */
  function solarTermKstMs(year, n) {
    return (
      31556925974.7 * (year - 1900) +
      S_TERM_INFO[n] * 60000 +
      Date.UTC(1900, 0, 6, 2, 5) +
      KST_OFFSET_MS
    );
  }

  function jieTermsAround(year) {
    var list = [];
    for (var yi = -1; yi <= 1; yi++) {
      var y = year + yi;
      for (var i = 0; i < JIE_INDEXES.length; i++) {
        var n = JIE_INDEXES[i];
        list.push({ year: y, n: n, name: TERM_NAMES[n], ms: solarTermKstMs(y, n) });
      }
    }
    list.sort(function (a, b) { return a.ms - b.ms; });
    return list;
  }

  function yearPillarFor(birthMs, calendarYear) {
    var ipchun = solarTermKstMs(calendarYear, 2);
    var y = birthMs >= ipchun ? calendarYear : calendarYear - 1;
    var idx = mod(y - 4, 60); // 1984 = 甲子
    return { idx: idx, stem: idx % 10, branch: idx % 12, saeChaYear: y };
  }

  function monthPillarFor(birthMs, calendarYear, yearStem) {
    var terms = jieTermsAround(calendarYear);
    var latest = terms[0];
    for (var i = 0; i < terms.length; i++) {
      if (terms[i].ms <= birthMs) latest = terms[i];
      else break;
    }
    // 입춘(寅月)부터 한 달씩: (n/2 + 1) % 12 → 지지 번호
    var branch = mod(latest.n / 2 + 1, 12);
    // 오호둔: 甲己년 丙寅, 乙庚년 戊寅, 丙辛년 庚寅, 丁壬년 壬寅, 戊癸년 甲寅
    var firstStem = (((yearStem % 5) * 2) + 2) % 10;
    var offset = mod(branch - 2, 12);
    var stem = (firstStem + offset) % 10;
    return {
      idx: pillarIndex(stem, branch),
      stem: stem,
      branch: branch,
      termName: latest.name,
      termYear: latest.year
    };
  }

  function dayPillarFor(y, m, d) {
    var days = Math.round((Date.UTC(y, m - 1, d) - DAY_ANCHOR_MS) / DAY_MS);
    var idx = mod(DAY_ANCHOR_INDEX + days, 60);
    return { idx: idx, stem: idx % 10, branch: idx % 12 };
  }

  function hourPillarFor(dayStem, hourBranch) {
    // 오서둔: 甲己일 甲子시, 乙庚일 丙子시, 丙辛일 戊子시, 丁壬일 庚子시, 戊癸일 壬子시
    var firstStem = ((dayStem % 5) * 2) % 10;
    var stem = (firstStem + hourBranch) % 10;
    return { idx: pillarIndex(stem, hourBranch), stem: stem, branch: hourBranch };
  }

  function findHourSlot(timeKey) {
    for (var i = 0; i < HOUR_SLOTS.length; i++) {
      if (HOUR_SLOTS[i].key === timeKey) return HOUR_SLOTS[i];
    }
    return null;
  }

  var LABELS = { year: '년주', month: '월주', day: '일주', hour: '시주' };

  function buildPillar(key, p) {
    var g = GAN[p.stem];
    var j = JI[p.branch];
    return {
      key: key,
      label: LABELS[key],
      idx: p.idx,
      stem: p.stem,
      branch: p.branch,
      stemCh: g.ch,
      branchCh: j.ch,
      stemKo: g.ko,
      branchKo: j.ko,
      hanja: g.ch + j.ch,
      ko: g.ko + j.ko,
      stemEl: g.el,
      branchEl: j.el,
      yang: g.yang
    };
  }

  function emptyCounts() {
    return { 木: 0, 火: 0, 土: 0, 金: 0, 水: 0 };
  }

  function elementPercents(counts, total) {
    var rows = ELEMENT_ORDER.map(function (el) {
      var exact = (counts[el] / total) * 100;
      return { el: el, exact: exact, pct: Math.floor(exact), rem: exact - Math.floor(exact) };
    });
    var used = rows.reduce(function (s, r) { return s + r.pct; }, 0);
    var left = 100 - used;
    var order = rows.slice().sort(function (a, b) {
      if (b.rem !== a.rem) return b.rem - a.rem;
      return ELEMENT_ORDER.indexOf(a.el) - ELEMENT_ORDER.indexOf(b.el);
    });
    for (var i = 0; i < left; i++) order[i % order.length].pct += 1;
    var out = {};
    rows.forEach(function (r) { out[r.el] = r.pct; });
    return out;
  }

  function findLacking(counts) {
    var min = Math.min.apply(null, ELEMENT_ORDER.map(function (el) { return counts[el]; }));
    var cands = ELEMENT_ORDER.filter(function (el) { return counts[el] === min; });
    for (var i = 0; i < LACK_PRIORITY.length; i++) {
      if (cands.indexOf(LACK_PRIORITY[i]) !== -1) return LACK_PRIORITY[i];
    }
    return cands[0];
  }

  function findStrongest(counts) {
    var max = Math.max.apply(null, ELEMENT_ORDER.map(function (el) { return counts[el]; }));
    for (var i = 0; i < ELEMENT_ORDER.length; i++) {
      if (counts[ELEMENT_ORDER[i]] === max) return ELEMENT_ORDER[i];
    }
    return ELEMENT_ORDER[0];
  }

  function parseDateString(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || '').trim());
    if (!m) return null;
    var y = +m[1], mo = +m[2], d = +m[3];
    if (y < 1900 || y > 2100) return null;
    var dt = new Date(Date.UTC(y, mo - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() + 1 !== mo || dt.getUTCDate() !== d) return null;
    return { y: y, m: mo, d: d };
  }

  /**
   * 원국 계산
   * input: { name?, birthDate:'YYYY-MM-DD', timeKey:'unknown'|'ja'…'hae', gender? }
   */
  function calculate(input) {
    input = input || {};
    var date = parseDateString(input.birthDate);
    if (!date) throw new Error('INVALID_BIRTH_DATE');
    var slot = findHourSlot(input.timeKey) || null;
    var birthMs = Date.UTC(date.y, date.m - 1, date.d, slot ? slot.hour : 12, 0);

    var yearP = yearPillarFor(birthMs, date.y);
    var monthP = monthPillarFor(birthMs, date.y, yearP.stem);
    var dayP = dayPillarFor(date.y, date.m, date.d);
    var hourP = slot ? hourPillarFor(dayP.stem, slot.branch) : null;

    var pillars = [
      buildPillar('year', yearP),
      buildPillar('month', monthP),
      buildPillar('day', dayP)
    ];
    if (hourP) pillars.push(buildPillar('hour', hourP));

    var counts = emptyCounts();
    pillars.forEach(function (p) {
      counts[p.stemEl] += 1;
      counts[p.branchEl] += 1;
    });
    var total = pillars.length * 2;
    var percents = elementPercents(counts, total);
    var lacking = findLacking(counts);
    var strongest = findStrongest(counts);
    var dayPillar = pillars[2];
    var dayMasterGan = GAN[dayP.stem];

    return {
      input: {
        name: String(input.name || '').trim().slice(0, 12),
        birthDate: input.birthDate,
        timeKey: slot ? slot.key : 'unknown',
        timeSlot: slot,
        gender: input.gender === 'F' || input.gender === 'M' ? input.gender : ''
      },
      date: date,
      pillars: pillars,
      total: total,
      counts: counts,
      percents: percents,
      lacking: lacking,
      strongest: strongest,
      dayMaster: {
        el: dayMasterGan.el,
        ch: dayMasterGan.ch,
        ko: dayMasterGan.ko,
        yang: dayMasterGan.yang,
        label: dayMasterGan.ko + ELEMENT_KO[dayMasterGan.el] + '(' + dayMasterGan.ch + dayMasterGan.el + ')'
      },
      dayPillarName: dayPillar.hanja + '일주',
      dayPillarHanja: dayPillar.hanja,
      dayPillarKo: dayPillar.ko,
      signature: pillars.map(function (p) { return p.idx; }).join('-')
    };
  }

  /** 오늘(KST) 날짜 조각 — Intl 없이 UTC+9 시프트로 계산 */
  function kstPartsFromDate(now) {
    var t = new Date((now ? now.getTime() : Date.now()) + KST_OFFSET_MS);
    return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
  }

  /** 특정 날짜의 일진·월건·세차 */
  function dayInfo(y, m, d) {
    var dateKey = '' + y + pad2(m) + pad2(d);
    var dateISO = y + '-' + pad2(m) + '-' + pad2(d);
    var noonMs = Date.UTC(y, m - 1, d, 12, 0);
    var dayP = buildPillar('day', dayPillarFor(y, m, d));
    var yp = yearPillarFor(noonMs, y);
    var mp = monthPillarFor(noonMs, y, yp.stem);
    var yearPillar = buildPillar('year', yp);
    var monthPillar = buildPillar('month', mp);
    var weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    var serial = Math.round((Date.UTC(y, m - 1, d) - DAY_ANCHOR_MS) / DAY_MS);
    return {
      y: y, m: m, d: d,
      dateKey: dateKey,
      dateISO: dateISO,
      dateDot: y + '.' + pad2(m) + '.' + pad2(d),
      weekday: weekday,
      weekdayKo: WEEKDAYS_KO[weekday],
      serial: serial,
      day: {
        idx: dayP.idx, stem: dayP.stem, branch: dayP.branch,
        stemCh: dayP.stemCh, branchCh: dayP.branchCh,
        stemKo: dayP.stemKo, branchKo: dayP.branchKo,
        hanja: dayP.hanja, ko: dayP.ko,
        stemEl: dayP.stemEl, branchEl: dayP.branchEl,
        animal: JI[dayP.branch].animal
      },
      month: monthPillar,
      year: yearPillar
    };
  }

  function todayInfo(now) {
    var p = kstPartsFromDate(now);
    return dayInfo(p.y, p.m, p.d);
  }

  function isLiuHe(a, b) {
    var pairs = [[0, 1], [2, 11], [3, 10], [4, 9], [5, 8], [6, 7]];
    for (var i = 0; i < pairs.length; i++) {
      if ((pairs[i][0] === a && pairs[i][1] === b) || (pairs[i][0] === b && pairs[i][1] === a)) return true;
    }
    return false;
  }

  function isChong(a, b) {
    return Math.abs(a - b) === 6;
  }

  var api = {
    GAN: GAN,
    JI: JI,
    ELEMENT_ORDER: ELEMENT_ORDER,
    ELEMENT_KO: ELEMENT_KO,
    ELEMENT_COLOR: ELEMENT_COLOR,
    GENERATES: GENERATES,
    CONTROLS: CONTROLS,
    HOUR_SLOTS: HOUR_SLOTS,
    TERM_NAMES: TERM_NAMES,
    WEEKDAYS_KO: WEEKDAYS_KO,
    mod: mod,
    pad2: pad2,
    solarTermKstMs: solarTermKstMs,
    pillarIndex: pillarIndex,
    yearPillarFor: yearPillarFor,
    monthPillarFor: monthPillarFor,
    dayPillarFor: dayPillarFor,
    hourPillarFor: hourPillarFor,
    parseDateString: parseDateString,
    calculate: calculate,
    kstPartsFromDate: kstPartsFromDate,
    dayInfo: dayInfo,
    todayInfo: todayInfo,
    isLiuHe: isLiuHe,
    isChong: isChong,
    elementPercents: elementPercents,
    findLacking: findLacking
  };

  root.SajuRx = root.SajuRx || {};
  root.SajuRx.Man = api;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
