/*
 * 사주 개운 처방전 — 오늘의 처방 생성
 * 원국(natal)과 오늘 일진(today)을 겹쳐 매일 달라지는 처방을 만든다.
 * 외부 의존성 없음. globalThis.SajuRx.Rx 로 접근.
 */
(function (root) {
  'use strict';

  var Man = root.SajuRx && root.SajuRx.Man;
  if (!Man) throw new Error('manseryeok.js must be loaded first');

  var ELEMENT_ORDER = Man.ELEMENT_ORDER;
  var ELEMENT_KO = Man.ELEMENT_KO;
  var GENERATES = Man.GENERATES;
  var CONTROLS = Man.CONTROLS;
  var mod = Man.mod;

  var DAY_MS = 86400000;
  var ANCHOR_MS = Date.UTC(1900, 0, 1);

  /* ---------- 요소별 기본 정보 ---------- */

  var ELEMENT_INFO = {
    木: {
      ko: '목', hanja: '木', name: '나무',
      nums: [3, 8],
      dirs: ['동쪽', '동남쪽', '창가 쪽'],
      lackNote: '원국 내 목(木) 기운이 결핍 상태입니다. 시작·기획의 연료가 부족해 첫걸음이 지연되는 소견입니다.',
      balance2027: '2027 정미년은 火·土가 강한 해라 목(木)이 화(火)를 살리느라 소모됩니다. 결핍된 木을 보충하는 공부·기록·성장이 수익의 씨앗이 됩니다.',
      balanceTag: '木 기력 보충 필요'
    },
    火: {
      ko: '화', hanja: '火', name: '불',
      nums: [2, 7],
      dirs: ['남쪽', '남동쪽', '햇볕 드는 자리'],
      lackNote: '원국 내 화(火) 기운이 결핍 상태입니다. 추진력과 표현력이 억제되어 망설임이 길어지는 소견입니다.',
      balance2027: '2027 정미년(丁未)의 火가 결핍된 火를 직접 보충합니다. 미뤄 둔 도전·발표·지원을 꺼내기 좋은 해입니다.',
      balanceTag: '부족한 火 보충되는 해'
    },
    土: {
      ko: '토', hanja: '土', name: '흙',
      nums: [5, 10],
      dirs: ['중앙', '남서쪽', '마루 같은 자리'],
      lackNote: '원국 내 토(土) 기운이 결핍 상태입니다. 중심 유지력이 약해 중도 이탈이 생기기 쉬운 소견입니다.',
      balance2027: '2027 정미년의 土가 결핍된 土를 보충합니다. 자리를 잡고 저축·자격증처럼 오래 남는 것을 축적하기 좋은 해입니다.',
      balanceTag: '부족한 土 보충되는 해'
    },
    金: {
      ko: '금', hanja: '金', name: '쇠',
      nums: [4, 9],
      dirs: ['서쪽', '서북쪽', '창문 옆'],
      lackNote: '원국 내 금(金) 기운이 결핍 상태입니다. 결단과 마무리력이 약해 정리가 지연되는 소견입니다.',
      balance2027: '2027 정미년은 火·土가 강한 해라 金이 녹기 쉽습니다. 결핍된 金을 보충하는 정리·결단·규칙이 지출 누수를 막아 줍니다.',
      balanceTag: '金 기력 유지 필요'
    },
    水: {
      ko: '수', hanja: '水', name: '물',
      nums: [1, 6],
      dirs: ['북쪽', '북동쪽', '물가 쪽'],
      lackNote: '원국 내 수(水) 기운이 결핍 상태입니다. 과열된 머리가 식지 않아 휴식해도 피로가 남는 소견입니다.',
      balance2027: '2027 정미년은 火·土가 강한 해라 열을 식혀 줄 水가 필요합니다. 물·휴식·정리로 水를 보충하면 재물운이 안정됩니다.',
      balanceTag: '水 보충 최우선'
    }
  };

  var STATES = {
    full: { label: '충만', short: '기운 충족', advice: '처방대로 오늘 내 복용하시면 됩니다.' },
    rise: { label: '상승', short: '흐름 상승', advice: '1회 투여로 충분합니다.' },
    calm: { label: '평온', short: '유지 국면', advice: '유지 용법을 지켜 주세요.' },
    drain: { label: '소모', short: '기력 저하', advice: '용량을 절반으로 줄여 복용하세요.' },
    guard: { label: '경계', short: '자극 과민', advice: '큰 결정은 24시간 보류하세요.' }
  };

  /* ---------- 문장 풀 (요소/상태별) ---------- */

  var CONDITIONS = {
    full: [
      '원국 결핍 기운이 오늘 충족되는 날. 지연된 연락·제안 1건 복용을 권장합니다.',
      '기운 순환이 원활한 날. 중요 제안은 오전 중 1회 투여하세요.',
      '부족한 {lack}이(가) 유입되는 날. 판단 지연 소견 없음, 결정은 당일 확정 권장.',
      '기력과 여유가 함께 돌아온 날. 과제는 1건만 골라 완주하세요.',
      '오늘 운은 처방 편입니다. 망설이던 연락 1건을 발송하세요.',
      '업무 반응 양호. 미뤄 둔 일을 꺼내 1건 마무리하세요.'
    ],
    rise: [
      '기운 상승 중이나 과열 전 단계. 새 시작 1건을 처방합니다.',
      "소규모 기회 유입 소견. '나중에' 처방은 '오늘'로 변경해 복용하세요.",
      '기운이 올라오는 날. 먼저 연락하고 먼저 웃는 편이 유리합니다.',
      '어제보다 한 칸 전진. 첫 5분만 투여하면 충분합니다.',
      '문이 조금 열린 날. 작은 문의·지원 1건을 발송하세요.',
      '사고 정리 양호 소견. 메모로 다음 수를 적어 두세요.'
    ],
    calm: [
      '기운 평온. 새 처방보다 하던 일 마무리가 적합합니다.',
      '기운 평온 소견. 일정 욕심을 줄이고 하나씩 지우세요.',
      '기복 적은 날. 익숙한 루틴을 유지 용법대로 지켜 주세요.',
      '기운 정돈 국면. 큰 결정보다 정리와 기록 처방이 잘 맞습니다.',
      '서두를 이유 없는 날. 오늘 할 일 세 가지만 처방합니다.',
      '균형 유지 국면. 식사·수면·활동 리듬을 평소대로 지키세요.'
    ],
    drain: [
      '기력 저하 소견. 일정은 절반으로 감량하고 조기 취침을 권장합니다.',
      '기운 소모일. 새 시작보다 마무리, 약속은 짧게 잡으세요.',
      '집중력 저하 우려. 화려한 계획 대신 몸을 챙기는 처방으로 전환하세요.',
      '에너지 비축일. 따뜻한 물 1잔과 10분 낮잠을 권장합니다.',
      '일이 평소보다 무겁게 느껴지는 날. 답장은 초안만 저장하고 내일 발송하세요.',
      '기력 아낌이 필요한 날. 타 업무 개입을 줄이고 내 몫만 처리하세요.'
    ],
    guard: [
      '자극 과민 소견. 큰 결정은 24시간 보류하고 기록만 남기세요.',
      '충돌 주의일. 감정이 올라오면 답장을 접어 두세요.',
      '소사가 커지기 쉬운 날. 속도를 늦추고 확인을 두 번 하세요.',
      '마찰 우려. 타인보다 내 컨디션을 먼저 안정화하세요.',
      '오해 소견. 구두 약속은 반드시 글로 남기세요.',
      '기세가 꺾일 수 있는 날. 무실점 방어에 집중하세요.'
    ]
  };

  var AVOID_PUSH = {
    full: {
      push: ['지연된 연락 1건 발송', '지원서·제안서 제출', '결제·정산 마무리', '먼저 건네는 인사 1회', '가격·조건 협상 1건'],
      avoid: ['충동 결제 금기', '과다 약속 금기', '동시 다발 업무 금기', '당일 완료 강박 금기']
    },
    rise: {
      push: ['새 아이디어 첫 행동', '작은 문의 1통', '시작한 공부 30분', '재촉 메시지 1건', '지원서 초안 작성'],
      avoid: ['완벽 추구 지연 금기', '타인과 속도 비교 금기', '즉흥 계획 변경 금기']
    },
    calm: {
      push: ['하던 일 마무리', '책상·가방 정리', '내일 할 일 3줄 기록', '밀린 기록 정리', '루틴 유지'],
      avoid: ['큰 결정 금기', '야식 금기', '야간 카페인 금기', '낯선 약속 금기']
    },
    drain: {
      push: ['따뜻한 물 1잔', '가장 가벼운 일 1건', '조기 귀가 준비', '10분 낮잠', '짧은 산책'],
      avoid: ['중요 계약 금기', '새 약속 금기', '무리한 운동 금기', '감정적 장문 메시지 금기']
    },
    guard: {
      push: ['답장 전 10분 보류', '기존 약속만 이행', '기록·증빙 보관', '한 박자 쉬고 말하기', '일정 재확인'],
      avoid: ['감정적 답장 금기', '정면 충돌 금기', '즉흥 취소·변경 금기', '큰 지출 금기']
    }
  };

  var LUCKY_ITEMS = {
    木: ['작은 화분', '나무 연필', '초록 머리끈', '베이지 가방', '리본 키링', '풀잎 스티커', '신선한 샐러드', '나무 젓가락'],
    火: ['따뜻한 아메리카노', '빨간 립밤', '핸드워머', '주황 메모지', '향초 한 자루', '빨간 키링', '따뜻한 사탕', '무릎 담요'],
    土: ['도자기 머그컵', '노란 메모지', '베이지 양말', '군고구마', '참깨 라떼', '황토색 파우치', '두부 한 모', '단호박'],
    金: ['흰 손수건', '은색 볼펜', '금속 손목시계', '흰 이어폰', '동전 한 닢', '유리 머그컵', '금색 클립', '흰 티셔츠'],
    水: ['투명 유리컵', '검은 우산', '남색 노트', '생수 한 병', '검은 볼펜', '미역국 한 그릇', '물방울 키링', '남색 손수건']
  };

  var COLORS = {
    木: [
      { name: '솔잎 그린', hex: '#3F6B4F' },
      { name: '올리브', hex: '#6B7A3A' },
      { name: '연둣빛', hex: '#B7C98B' },
      { name: '청록', hex: '#1F5C5A' }
    ],
    火: [
      { name: '단홍', hex: '#B23A32' },
      { name: '주홍', hex: '#D4643C' },
      { name: '자주', hex: '#7A2E3B' },
      { name: '복숭아', hex: '#E8B4A0' }
    ],
    土: [
      { name: '황토', hex: '#B08A4F' },
      { name: '카멜', hex: '#9C7A54' },
      { name: '크림', hex: '#E6D8BC' },
      { name: '밤색', hex: '#6B503B' }
    ],
    金: [
      { name: '은회', hex: '#C8C8C4' },
      { name: '백색', hex: '#F4F3EE' },
      { name: '쥐색', hex: '#8A8A86' },
      { name: '플래티넘', hex: '#D9D8D2' }
    ],
    水: [
      { name: '먹청', hex: '#1F2E44' },
      { name: '네이비', hex: '#223A5E' },
      { name: '하늘', hex: '#8FB3D9' },
      { name: '검정', hex: '#111111' }
    ]
  };

  var FOODS = {
    木: [
      { food: '시금치 나물', tea: '녹차' },
      { food: '키위', tea: '매실차' },
      { food: '아보카도 토스트', tea: '민트차' },
      { food: '부추전', tea: '국화차' },
      { food: '샐러드 한 접시', tea: '쑥차' },
      { food: '매실 장아찌', tea: '레몬차' }
    ],
    火: [
      { food: '군고구마', tea: '따뜻한 아메리카노' },
      { food: '다크초콜릿 한 조각', tea: '루이보스' },
      { food: '토마토', tea: '생강차' },
      { food: '고추장 국물 요리', tea: '계피차' },
      { food: '붉은 과일 한 접시', tea: '홍차' },
      { food: '얼큰한 국물', tea: '쌍화차' }
    ],
    土: [
      { food: '단호박', tea: '둥굴레차' },
      { food: '두부 한 모', tea: '보리차' },
      { food: '찐 감자', tea: '옥수수수염차' },
      { food: '대추 간식', tea: '대추차' },
      { food: '현미밥', tea: '단호박차' },
      { food: '참깨 묻힌 주먹밥', tea: '보리차' }
    ],
    金: [
      { food: '배', tea: '도라지차' },
      { food: '무국', tea: '백차' },
      { food: '연근 조림', tea: '배숙' },
      { food: '마늘 토스트', tea: '생강차' },
      { food: '백김치', tea: '오미자차' },
      { food: '도라지 무침', tea: '배즙' }
    ],
    水: [
      { food: '미역국', tea: '검은콩차' },
      { food: '검은깨 강정', tea: '결명자차' },
      { food: '오이 무침', tea: '따뜻한 물 한 잔' },
      { food: '김밥 김 한 장', tea: '옥수수수염차' },
      { food: '검은콩 밥', tea: '흑미차' },
      { food: '짭짤한 국물 한 숟갈', tea: '미역차' }
    ]
  };

  var HABITS = {
    木: [
      '기상 후 창문 5분 개방(1일 1회)',
      '물 1컵 복용 후 스트레칭 3분',
      '책상 식물에 물 주기(1일 1회)',
      '벽면에 과제 1건 기록',
      '초록이 보이는 길 5분 보행'
    ],
    火: [
      '눈 감고 햇볕 3분 조사',
      '따뜻한 차 1잔 천천히 복용',
      '가슴 펴기 스트레칭 2분',
      '선호 음악 1곡 완청',
      '미소 사진 30초 열람'
    ],
    土: [
      '정리 안 된 서랍 1칸 닫기',
      '식사 20분 천천히 섭취',
      '오늘 과제 3개만 기록',
      '실내 3분 환기',
      '따뜻한 밥 한 끼 섭취'
    ],
    金: [
      '책상 위 미사용 물건 1개 정리',
      '숨 내쉬며 어깨 이완 1분',
      '가방 내 영수증 폐기',
      '흰 옷 착용 후 외출',
      '손톱 정리 및 손 씻기'
    ],
    水: [
      '기상 직후 물 1잔 복용',
      '휴대폰 내려놓고 3분 정지',
      '저녁 따뜻한 물 샤워',
      '취침 전 오늘 1줄 기록',
      '창가에서 3분 호흡 정리'
    ]
  };

  var ITEMS = {
    木: [
      { item: '작은 화분', why: '성장 기운으로 결핍된 木을 보충하는 소품. 책상 시야에 1일 상시 배치하세요.' },
      { item: '나무 연필', why: '나무 결을 쥐면 사고가 정리되는 처방 도구. 필기 시 사용을 권장합니다.' },
      { item: '초록 머리끈', why: '시야에 들어오는 초록이 木 기운을 유지시켜 주는 소품입니다.' },
      { item: '책장 위 작은 식물', why: '매일 보는 자리에서 木 기운을 보충하는 상비 소품입니다.' }
    ],
    火: [
      { item: '향초 한 자루', why: '작은 불빛이 火 기운을 보충하는 소품. 저녁 10분 사용을 권장합니다.' },
      { item: '따뜻한 색 립밤', why: '얼굴에 붉은 기운을 더해 활력을 보충하는 처방입니다.' },
      { item: '핸드워머', why: '수족 온도를 높여 火 기운을 순환시키는 소품입니다.' },
      { item: '주황색 메모지', why: '따뜻한 색 자극으로 의욕을 보충하는 처방 도구입니다.' }
    ],
    土: [
      { item: '도자기 머그컵', why: '흙 그릇이 土 기운을 안정적으로 보충하는 소품입니다.' },
      { item: '베이지 파우치', why: '중심을 잡아 주는 색으로 土 기운을 보완합니다.' },
      { item: '노란 메모지', why: '떠오른 생각을 土 기운으로 붙잡아 주는 처방 도구입니다.' },
      { item: '참깨 라떼', why: '고소한 土 기운으로 속을 안정시키는 음용 처방입니다.' }
    ],
    金: [
      { item: '은색 볼펜', why: '단단한 쇠의 결이 집중력을 보충하는 처방 도구입니다.' },
      { item: '흰 손수건', why: '깨끗한 金 기운으로 머리를 맑게 유지하는 소품입니다.' },
      { item: '금속 손목시계', why: '시간을 재는 쇠가 일정을 정돈해 주는 처방 소품입니다.' },
      { item: '유리 머그컵', why: '탁한 기운 없이 金 기운을 보충하는 소품입니다.' }
    ],
    水: [
      { item: '투명 유리 물병', why: '물을 시야에 두어 水 기운을 1일 상시 보충하는 소품입니다.' },
      { item: '남색 노트', why: '깊은 색이 사고를 진정시키는 水 기운 처방 도구입니다.' },
      { item: '검은 우산', why: '막아 주는 물의 기운으로 결핍된 水를 보충하는 소품입니다.' },
      { item: '검은콩 차 한 잔', why: '검은 기운이 水 기운의 기본이 되는 음용 처방입니다.' }
    ]
  };

  /* ---------- 유틸 ---------- */

  function hashStr(s) {
    var h = 2166136261 >>> 0;
    s = String(s);
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }

  // 날짜가 하루 지나면 배열이 한 칸씩 돌아가도록 회전 인덱스 선택
  function pickRotate(arr, seed, serial) {
    var idx = mod(hashStr(seed) + serial, arr.length);
    return arr[idx];
  }

  function shuffleTake(arr, count, seed) {
    var copy = arr.slice();
    var h = hashStr(seed) || 1;
    for (var i = copy.length - 1; i > 0; i--) {
      h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
      var j = h % (i + 1);
      var t = copy[i]; copy[i] = copy[j]; copy[j] = t;
    }
    return copy.slice(0, Math.min(count, copy.length));
  }

  function hasBatchim(word) {
    if (!word) return false;
    var code = word.charCodeAt(word.length - 1) - 0xac00;
    if (code < 0 || code > 11171) return false;
    return code % 28 !== 0;
  }

  // a: 받침 있을 때, b: 받침 없을 때
  function josa(word, a, b) {
    return word + (hasBatchim(word) ? a : b);
  }

  function elText(el) {
    return ELEMENT_KO[el] + '(' + el + ')';
  }
  function elWith(el, a, b) {
    return elText(el) + (hasBatchim(ELEMENT_KO[el]) ? a : b);
  }

  // 오늘 일진의 지지에 조사를 붙여 표시 (예: 자(子)가) — 원국 지지 글자는 노출하지 않는다
  function todayBranchWith(p, a, b) {
    return p.branchKo + '(' + p.branchCh + ')' + (hasBatchim(p.branchKo) ? a : b);
  }

  /* ---------- 오늘 일진과 원국의 관계 분석 ---------- */

  function analyze(natal, today) {
    var dm = natal.dayMaster.el;
    var tS = today.day.stemEl;
    var tB = today.day.branchEl;
    var lack = natal.lacking;

    var clashPillars = [];
    var combinePillars = [];
    for (var i = 0; i < natal.pillars.length; i++) {
      var p = natal.pillars[i];
      if (Man.isChong(p.branch, today.day.branch)) clashPillars.push(p);
      if (Man.isLiuHe(p.branch, today.day.branch)) combinePillars.push(p);
    }
    var clashDay = clashPillars.some(function (p) { return p.key === 'day'; });
    var combineDay = combinePillars.some(function (p) { return p.key === 'day'; });

    var hitLackStem = tS === lack;
    var hitLackBranch = tB === lack;
    var lackHit = hitLackStem || hitLackBranch;
    var lackHits = (hitLackStem ? 1 : 0) + (hitLackBranch ? 1 : 0);

    var score = 0;
    score += lackHits * 2;

    // 천간 관계 — 부족한 오행이 들어오는 날은 관살이라도 '채워지는' 날로 본다
    if (GENERATES[tS] === dm) score += 1;        // 인성 — 나를 생함
    else if (tS === dm) score += 1;             // 비견 — 같은 기운
    else if (GENERATES[dm] === tS) score += 0;   // 식상 — 내가 생함(표현)
    else if (CONTROLS[dm] === tS) score += 1;    // 재성 — 내가 극함(기회)
    else if (CONTROLS[tS] === dm && tS !== lack) score -= 2; // 관살 — 나를 극함

    // 지지 관계
    if (GENERATES[tB] === dm) score += 1;
    else if (tB === dm) score += 1;
    else if (CONTROLS[dm] === tB) score += 0;
    else if (CONTROLS[tB] === dm && tB !== lack) score -= 2;

    if (clashDay) score -= 2;
    else if (clashPillars.length) score -= 1;
    if (combineDay) score += 1;

    var stateKey;
    if (score >= 4) stateKey = 'full';
    else if (score >= 2) stateKey = 'rise';
    else if (score >= -1) stateKey = 'calm';
    else if (score >= -3) stateKey = 'drain';
    else stateKey = 'guard';
    if (clashDay && score < 2 && stateKey !== 'guard') stateKey = 'guard';

    // 임상 소견 한 줄
    var flow = [];
    var lackKo = ELEMENT_KO[lack];
    if (hitLackStem && hitLackBranch) {
      flow.push('오늘 천간·지지로 결핍 기운 ' + lackKo + '(' + lack + ')이(가) 함께 유입됩니다');
    } else if (hitLackStem) {
      flow.push('오늘 천간으로 결핍 기운 ' + elWith(lack, '이', '가') + ' 유입됩니다');
    } else if (hitLackBranch) {
      flow.push('오늘 지지로 결핍 기운 ' + elWith(lack, '이', '가') + ' 유입됩니다');
    }
    var dmKo = ELEMENT_KO[dm];
    if (GENERATES[tS] === dm || GENERATES[tB] === dm) {
      flow.push('오늘 기운이 일간 ' + josa(dmKo, '을', '를') + ' 생(生)해 기력 보충 소견');
    } else if (CONTROLS[tS] === dm || CONTROLS[tB] === dm) {
      flow.push('오늘 기운이 일간 ' + josa(dmKo, '을', '를') + ' 극(克)해 기력 저하 소견');
    } else if (GENERATES[dm] === tS || GENERATES[dm] === tB) {
      flow.push('일간이 오늘 기운으로 기력을 발산해 표현 활성 소견');
    } else if (CONTROLS[dm] === tS || CONTROLS[dm] === tB) {
      flow.push('일간이 오늘 기운을 제어해 실행·소비 활성 소견');
    }

    var dayP = null;
    for (var j = 0; j < natal.pillars.length; j++) {
      if (natal.pillars[j].key === 'day') dayP = natal.pillars[j];
    }
    // 임상 소견에는 원국의 년·월·시주 글자를 적지 않는다 (생년월일 추정 방지)
    if (clashDay && dayP) {
      flow.push('일지가 오늘 ' + todayBranchWith(today.day, '과', '와') + ' 충(沖) 소견');
    } else if (clashPillars.length) {
      flow.push('오늘 ' + todayBranchWith(today.day, '이', '가') + ' 원국 지지와 충(沖) 소견');
    }
    if (combineDay) {
      flow.push('일지가 오늘 ' + todayBranchWith(today.day, '과', '와') + ' 합(合) 소견');
    }
    if (!flow.length) {
      flow.push('오늘 일진과 원국 사이 특이 충·합 소견 없음');
    }
    var flowLine = flow.join('. ') + '. ' + STATES[stateKey].advice;

    return {
      score: score,
      stateKey: stateKey,
      hitLackStem: hitLackStem,
      hitLackBranch: hitLackBranch,
      lackHit: lackHit,
      lackHits: lackHits,
      clashPillars: clashPillars.map(function (p) { return p.key; }),
      clashDay: clashDay,
      combinePillars: combinePillars.map(function (p) { return p.key; }),
      combineDay: combineDay,
      flowLine: flowLine
    };
  }

  /* ---------- 2027 정미년 ---------- */

  function year2027(natal) {
    var lack = natal.lacking;
    var info = ELEMENT_INFO[lack];
    var counts = natal.counts;
    var total = natal.total;
    var fe = counts['火'] + counts['土'];
    var feHalf = fe * 2 >= total;
    return {
      title: '2027 정미년(丁未) · 火·土의 해',
      tag: info.balanceTag,
      text: info.balance2027,
      summary: '원국 火·土 ' + fe + ' / ' + total + '글자' + (feHalf ? ' · 원국 내 절반 이상' : ' · 원국 내 절반 이하')
    };
  }

  /* ---------- 오늘의 처방 조립 ---------- */

  function build(natal, today) {
    var a = analyze(natal, today);
    var state = STATES[a.stateKey];
    var lack = natal.lacking;
    var serial = today.serial;
    // 날짜는 serial(일련번호)로만 반영해, 같은 원국은 매일 풀이 한 칸씩 돌아가게 한다
    var seedBase = natal.signature + '|';
    var info = ELEMENT_INFO[lack];

    var condRaw = pickRotate(CONDITIONS[a.stateKey], seedBase + 'cond', serial);
    var condition = condRaw
      .replace(/\{lack\}이\(가\)/g, elWith(lack, '이', '가'))
      .replace(/\{lack\}/g, elText(lack));

    var luckyItem = pickRotate(LUCKY_ITEMS[lack], seedBase + 'lucky', serial);
    var color = pickRotate(COLORS[lack], seedBase + 'color', serial);
    var food = pickRotate(FOODS[lack], seedBase + 'food', serial);
    var luckyNumber = String(pickRotate(info.nums, seedBase + 'num', serial));
    var direction = pickRotate(info.dirs, seedBase + 'dir', serial);
    var habit = pickRotate(HABITS[lack], seedBase + 'habit', serial);
    var item = pickRotate(ITEMS[lack], seedBase + 'item', serial);

    var push = shuffleTake(AVOID_PUSH[a.stateKey].push, 2, seedBase + 'push|' + serial);
    var avoid = shuffleTake(AVOID_PUSH[a.stateKey].avoid, 2, seedBase + 'avoid|' + serial);

    var rxCode = String(hashStr(today.dateKey + '|' + natal.signature + '|rx') % 100);
    if (rxCode.length < 2) rxCode = '0' + rxCode;
    var rxNo = 'No. ' + today.dateKey + '-' + rxCode;

    var prescriptions = [
      {
        no: '01', key: 'color', label: '처방 컬러',
        main: color.name, swatch: color.hex, sub: color.hex,
        why: '결핍된 ' + elWith(lack, '을', '를') + ' 보충하는 색. 옷·소품·화면 배경 중 한 곳에만 1일 상시 착용을 권장합니다.',
        canvasMain: color.name + '  ' + color.hex
      },
      {
        no: '02', key: 'number', label: '용법·용량 (숫자·방위)',
        main: luckyNumber + ' · ' + direction, swatch: null, sub: '',
        why: elText(lack) + ' 수리 ' + info.nums.join('·') + ' 중 오늘은 ' + luckyNumber + '. ' + direction + ' 방위를 향해 착석하거나 5분 보행을 권장합니다.',
        canvasMain: luckyNumber + ' · ' + direction
      },
      {
        no: '03', key: 'food', label: '복약 지도 (음식·차)',
        main: food.food + ' · ' + food.tea, swatch: null, sub: '',
        why: elText(lack) + ' 기운을 보충하는 1끼·1잔 처방입니다. 오전 중 따뜻하게 복용을 권장합니다.',
        canvasMain: food.food + ' · ' + food.tea
      },
      {
        no: '04', key: 'habit', label: '복약 지도 (개운 습관)',
        main: habit, swatch: null, sub: '',
        why: '결핍된 ' + elWith(lack, '을', '를') + ' 직접 보충하는 행동 처방. 1일 1회 실천을 권장합니다.',
        canvasMain: habit
      },
      {
        no: '05', key: 'item', label: '처방 개운템',
        main: item.item, swatch: null, sub: '',
        why: item.why,
        canvasMain: item.item + ' — ' + item.why
      }
    ];

    return {
      rxNo: rxNo,
      dateKey: today.dateKey,
      dateISO: today.dateISO,
      dateDot: today.dateDot,
      weekdayKo: today.weekdayKo,
      today: today,
      stateKey: a.stateKey,
      stateLabel: state.label,
      stateShort: state.short,
      stateAdvice: state.advice,
      condition: condition,
      flowLine: a.flowLine,
      signals: a,
      luckyItem: luckyItem,
      luckyItemSub: elText(lack) + ' 기운을 보충하는 처방 개운템.',
      color: color,
      foodTea: food,
      luckyNumber: luckyNumber,
      direction: direction,
      push: push,
      avoid: avoid,
      habit: habit,
      item: item,
      lackEl: lack,
      lackText: elText(lack),
      elementInfo: info,
      prescriptions: prescriptions,
      year2027: year2027(natal)
    };
  }

  /* ---------- 공유 멘트 ---------- */

  function shareBody(rx) {
    return (
      rx.dateDot + ' 사주 개운 처방전 💊\n' +
      '결핍 기운: ' + rx.lackText +
      ' / 처방 컬러: ' + rx.color.name +
      ' / 처방 개운템: ' + rx.luckyItem + '\n' +
      '오늘 내 사주 개운 처방전 받아보기 👇'
    );
  }

  function shareText(rx, url) {
    return shareBody(rx) + '\n' + url;
  }

  var api = {
    STATES: STATES,
    ELEMENT_INFO: ELEMENT_INFO,
    LUCKY_ITEMS: LUCKY_ITEMS,
    COLORS: COLORS,
    FOODS: FOODS,
    HABITS: HABITS,
    ITEMS: ITEMS,
    CONDITIONS: CONDITIONS,
    AVOID_PUSH: AVOID_PUSH,
    hashStr: hashStr,
    analyze: analyze,
    build: build,
    shareBody: shareBody,
    shareText: shareText,
    year2027: year2027
  };

  root.SajuRx = root.SajuRx || {};
  root.SajuRx.Rx = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
