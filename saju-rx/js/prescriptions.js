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
      lackNote: '시작하는 힘, 성장과 기획의 기운이에요. 생각만 쌓이고 첫걸음이 미뤄지기 쉬워요.',
      balance2027: '2027 정미년은 火·土가 강한 해라 木이 火를 살리느라 기운을 많이 내줘요. 부족한 木을 채우는 공부·기록·성장이 곧 수익의 씨앗이 돼요.',
      balanceTag: '木 기력 관리가 열쇠'
    },
    火: {
      ko: '화', hanja: '火', name: '불',
      nums: [2, 7],
      dirs: ['남쪽', '남동쪽', '햇볕 드는 자리'],
      lackNote: '표현하고 드러내는 힘, 열정과 추진력의 기운이에요. 속마음을 꺼내기 어려워 망설이기 쉬워요.',
      balance2027: '2027 정미년(丁未)의 火가 부족한 火를 정확히 채워 줘요. 미뤄 둔 도전·발표·지원을 꺼내기 좋은 해예요.',
      balanceTag: '부족한 火가 채워지는 해'
    },
    土: {
      ko: '토', hanja: '土', name: '흙',
      nums: [5, 10],
      dirs: ['중앙', '남서쪽', '마루 같은 자리'],
      lackNote: '중심을 잡고 쌓아 두는 기운이에요. 마음이 흔들리거나 중간에 포기하기 쉬워요.',
      balance2027: '2027 정미년의 土가 부족한 土를 채워 줘요. 자리를 잡고 저축·자격증처럼 오래 남는 것을 쌓기 좋은 해예요.',
      balanceTag: '부족한 土가 채워지는 해'
    },
    金: {
      ko: '금', hanja: '金', name: '쇠',
      nums: [4, 9],
      dirs: ['서쪽', '서북쪽', '창문 옆'],
      lackNote: '결단하고 끊어 내는 기운이에요. 미련이 남아 정리·마무리가 늦어지기 쉬워요.',
      balance2027: '2027 정미년은 火·土가 강한 해라 金이 녹기 쉬워요. 부족한 金을 채우는 정리·결단·규칙이 돈이 새는 것을 막아 줘요.',
      balanceTag: '부족한 金을 지켜야 하는 해'
    },
    水: {
      ko: '수', hanja: '水', name: '물',
      nums: [1, 6],
      dirs: ['북쪽', '북동쪽', '물가 쪽'],
      lackNote: '생각을 깊게 하고 흘러가게 하는 기운이에요. 머리가 과열되고 쉬어도 피로가 잘 안 풀려요.',
      balance2027: '2027 정미년은 火·土가 강한 해라 열을 식혀 줄 水가 꼭 필요해요. 물·휴식·정리로 水를 채우면 재물운이 안정돼요.',
      balanceTag: '부족한 水를 채워야 하는 해'
    }
  };

  var STATES = {
    full: { label: '충만', short: '기운이 채워지는 날', advice: '오늘은 밀어붙여도 좋아요.' },
    rise: { label: '상승', short: '흐름이 열리는 날', advice: '첫 걸음만 떼면 돼요.' },
    calm: { label: '평온', short: '무난하게 흐르는 날', advice: '하던 흐름을 지키면 충분해요.' },
    drain: { label: '소모', short: '기운이 빠지는 날', advice: '속도를 절반으로 줄여요.' },
    guard: { label: '경계', short: '부딪히기 쉬운 날', advice: '큰 결정은 내일로 미뤄요.' }
  };

  /* ---------- 문장 풀 (요소/상태별) ---------- */

  var CONDITIONS = {
    full: [
      '기운이 제자리를 잡는 날. 미뤄 둔 연락 하나는 오늘 꺼내요.',
      '머리가 맑고 말이 잘 통해요. 중요한 제안은 오전에 건네요.',
      '부족한 {lack}이(가) 들어오는 날. 결정을 미루지 말고 바로 확정해요.',
      '몸과 마음에 여유가 생기는 날. 하나만 골라 끝까지 밀어붙여요.',
      '오늘의 운은 내 편이에요. 평소 망설이던 그 한 통을 보내요.',
      '할 일이 술술 풀리는 날. 시작만 해 두고 미룬 일을 꺼내요.'
    ],
    rise: [
      '흐름이 트이는 날. 새로 시작할 일 하나를 꺼내 놓기 좋아요.',
      "작은 기회가 눈에 들어오는 날. '나중에' 대신 '오늘'로 바꿔요.",
      '기운이 올라오는 날. 먼저 연락하고 먼저 웃으면 운이 따라와요.',
      '어제보다 한 칸 앞으로. 해야 할 일의 첫 5분만 시작해요.',
      '문이 조금 열린 날. 작은 문의와 지원 하나를 보내요.',
      '생각이 잘 정리되는 날. 메모를 정리해 다음 수를 적어 둬요.'
    ],
    calm: [
      '무리 없이 흐르는 날. 벌이기보다 하던 일을 매듭지어요.',
      '평범함이 약인 날. 일정을 욕심내지 않고 하나씩 지워요.',
      '기복이 적은 날. 몸을 편하게 두고 익숙한 루틴을 지켜요.',
      '잔잔한 날. 큰 결정보다 정리와 기록이 잘 맞아요.',
      '서두를 이유가 없는 날. 오늘 할 일 세 가지만 적어요.',
      '균형이 잡히는 날. 먹고 자고 움직이는 리듬을 평소대로 지켜요.'
    ],
    drain: [
      '체력이 먼저 떨어지기 쉬운 날. 일정은 절반만 잡고 일찍 쉬어요.',
      '기운이 새는 날. 새로운 시작보다 마무리, 약속은 짧게 잡아요.',
      '집중이 흐트러지기 쉬워요. 화려한 계획 대신 몸을 챙기는 쪽으로.',
      '에너지가 낮은 날. 따뜻한 물과 낮잠 10분이 약이 돼요.',
      '일이 두 배로 느껴지는 날. 중요한 답장은 초안만 써 두고 내일 보내요.',
      '기운을 아껴야 하는 날. 남의 일에 마음 쓰지 말고 내 몫만 해요.'
    ],
    guard: [
      '말 한마디가 부딪히기 쉬운 날. 큰 결정은 내일로 넘기고 기록만 남겨요.',
      '오늘은 참는 게 이기는 날. 감정이 올라오면 답장을 잠시 접어 둬요.',
      '작은 일이 커질 수 있어요. 속도를 늦추고 확인을 두 번 해요.',
      '부딪힘이 있는 날. 남보다 내 컨디션을 먼저 챙겨요.',
      '오해가 생기기 쉬운 날. 구두 약속은 꼭 글로 남겨요.',
      '기세를 꺾는 일이 생길 수 있어요. 오늘은 실수 없이 지키는 데 집중해요.'
    ]
  };

  var AVOID_PUSH = {
    full: {
      push: ['미뤄 둔 연락 한 통', '지원서·제안서 제출', '결제·정산 마무리', '먼저 건네는 인사', '가격·조건 협상'],
      avoid: ['충동 지출', '과하게 늘린 약속', '한 번에 여러 일 벌이기', '오늘 안에 다 하려는 욕심']
    },
    rise: {
      push: ['새 아이디어 첫 행동', '작은 문의 한 통', '시작해 둔 공부 30분', '독촉·재촉 메시지', '지원서 초안'],
      avoid: ['완벽해질 때까지 미루기', '남과 속도 비교하기', '즉흥적인 계획 변경']
    },
    calm: {
      push: ['하던 일 마무리', '책상·가방 정리', '내일 할 일 세 줄 적기', '밀린 기록 정리', '루틴 지키기'],
      avoid: ['큰 결정·큰 지출', '야식과 늦은 카페인', '새로운 사람과의 약속']
    },
    drain: {
      push: ['따뜻한 물 마시기', '가장 가벼운 일 하나', '일찍 자리 정리하기', '낮잠 10분', '짧은 산책'],
      avoid: ['중요한 결정·계약', '새로운 사람과의 약속', '무리한 운동', '감정적인 장문 메시지']
    },
    guard: {
      push: ['답장 전 10분 두기', '이미 한 약속만 지키기', '기록·증빙 남기기', '한 박자 쉬고 말하기', '일정 재확인'],
      avoid: ['감정적인 답장', '윗사람·동료와 정면 충돌', '즉흥적인 취소·변경', '오늘 큰돈 쓰기']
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
      '아침에 창문 5분 열기',
      '물 한 컵 마시고 스트레칭 3분',
      '책상 위 식물에 물 주기',
      '새 벽에 할 일 하나 적기',
      '초록색이 보이는 길로 5분 걷기'
    ],
    火: [
      '눈 감고 햇볕 3분 쬐기',
      '따뜻한 차 한 잔 천천히 마시기',
      '가슴 펴고 스트레칭 2분',
      '좋아하는 노래 한 곡 끝까지 듣기',
      '웃는 사진 한 장 30초 보기'
    ],
    土: [
      '정리 안 된 서랍 하나만 닫기',
      '식사 20분 천천히 챙겨 먹기',
      '오늘 할 일 세 개만 적기',
      '방 바닥 3분 환기하기',
      '따뜻한 밥 한 끼 챙겨 먹기'
    ],
    金: [
      '책상 위 안 쓰는 물건 하나 치우기',
      '숨 내쉬며 어깨 내리기 1분',
      '가방 안 영수증 버리기',
      '흰 옷 입고 나가기',
      '손톱 정리하고 손 씻기'
    ],
    水: [
      '일어나자마자 물 한 잔 마시기',
      '핸드폰 잠시 두고 3분 멈추기',
      '저녁에 따뜻한 물로 샤워하기',
      '잠들기 전 오늘 한 줄 적기',
      '창가에서 3분 숨 고르기'
    ]
  };

  var ITEMS = {
    木: [
      { item: '작은 화분', why: '자라나는 기운으로 부족한 木을 채워요.' },
      { item: '나무 연필', why: '손끝에서 나무의 결을 느끼면 생각이 정리돼요.' },
      { item: '초록 머리끈', why: '눈에 들어오는 초록이 木 기운을 오래 붙잡아 줘요.' },
      { item: '책장 위 작은 식물', why: '매일 보는 자리에서 생기를 보충해요.' }
    ],
    火: [
      { item: '향초 한 자루', why: '작은 불빛이 火 기운을 불러와요.' },
      { item: '따뜻한 색 립밤', why: '얼굴에 붉은 기운을 더하면 활기가 돌아와요.' },
      { item: '핸드워머', why: '손을 따뜻하게 하면 火가 머리까지 올라와요.' },
      { item: '주황색 메모지', why: '눈에 띄는 따뜻한 색이 의욕을 깨워요.' }
    ],
    土: [
      { item: '도자기 머그컵', why: '흙에서 나온 그릇이 土 기운을 차분히 더해요.' },
      { item: '베이지 파우치', why: '중앙을 잡아 주는 색이라 마음이 가라앉아요.' },
      { item: '노란 메모지', why: '번뜩이는 생각을 土로 붙잡아 줘요.' },
      { item: '참깨 라떼', why: '고소한 土 기운으로 속을 편하게 해요.' }
    ],
    金: [
      { item: '은색 볼펜', why: '단단한 쇠의 결이 집중력을 벼려요.' },
      { item: '흰 손수건', why: '깨끗한 金 기운으로 머리를 맑게 해요.' },
      { item: '금속 손목시계', why: '시간을 재는 쇠는 흐트러진 일정을 잡아 줘요.' },
      { item: '유리 머그컵', why: '탁한 것 없이 맑은 기운을 더해요.' }
    ],
    水: [
      { item: '투명 유리 물병', why: '물을 눈에 두면 水 기운이 하루 종일 따라와요.' },
      { item: '남색 노트', why: '깊은 색이 생각을 차분히 가라앉혀요.' },
      { item: '검은 우산', why: '막아 주는 물의 기운으로 부족함을 채워요.' },
      { item: '검은콩 차 한 잔', why: '검은 기운은 水의 기본이에요.' }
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

    // 오늘의 흐름 한 줄
    var flow = [];
    var lackKo = ELEMENT_KO[lack];
    if (hitLackStem && hitLackBranch) {
      flow.push('부족한 ' + lackKo + '(' + lack + ') 기운이 천간과 지지로 함께 들어와요');
    } else if (hitLackStem) {
      flow.push('부족한 ' + elWith(lack, '이', '가') + ' 오늘 천간으로 들어와요');
    } else if (hitLackBranch) {
      flow.push('부족한 ' + elWith(lack, '이', '가') + ' 오늘 지지로 들어와요');
    }
    var dmKo = ELEMENT_KO[dm];
    if (GENERATES[tS] === dm || GENERATES[tB] === dm) {
      flow.push('오늘 기운이 일간 ' + josa(dmKo, '을', '를') + ' 살려 줘요');
    } else if (CONTROLS[tS] === dm || CONTROLS[tB] === dm) {
      flow.push('오늘 기운이 일간 ' + josa(dmKo, '을', '를') + ' 눌러 기력이 떨어지기 쉬워요');
    } else if (GENERATES[dm] === tS || GENERATES[dm] === tB) {
      flow.push('일간이 오늘 기운을 살려 표현력이 좋아요');
    } else if (CONTROLS[dm] === tS || CONTROLS[dm] === tB) {
      flow.push('일간이 오늘 기운을 극해 벌이고 쓰는 날이에요');
    }

    var dayP = null;
    for (var j = 0; j < natal.pillars.length; j++) {
      if (natal.pillars[j].key === 'day') dayP = natal.pillars[j];
    }
    // 흐름 문장에는 원국의 년·월·시주 글자를 적지 않는다 (생년월일 추정 방지)
    if (clashDay && dayP) {
      flow.push('일지가 오늘 ' + todayBranchWith(today.day, '과', '와') + ' 충(沖)해요');
    } else if (clashPillars.length) {
      flow.push('오늘 ' + todayBranchWith(today.day, '이', '가') + ' 사주와 충(沖)해요');
    }
    if (combineDay) {
      flow.push('일지가 오늘 ' + todayBranchWith(today.day, '과', '와') + ' 합(合)을 이뤄요');
    }
    if (!flow.length) {
      flow.push('오늘 일진이 사주와 크게 부딪히지 않아요');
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
      summary: '火·土 ' + fe + ' / ' + total + '글자' + (feHalf ? ' · 이미 절반 이상' : '')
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
        no: '01', key: 'color', label: '개운 컬러',
        main: color.name, swatch: color.hex, sub: color.hex,
        why: '부족한 ' + elWith(lack, '을', '를') + ' 보충하는 색. 옷·소품·화면 배경 중 한 곳에만 써요.',
        canvasMain: color.name + '  ' + color.hex
      },
      {
        no: '02', key: 'number', label: '행운 숫자·방위',
        main: luckyNumber + ' · ' + direction, swatch: null, sub: '',
        why: elText(lack) + '의 수리 ' + info.nums.join('·') + ' 중 오늘은 ' + luckyNumber + '. ' + direction + '을 향해 앉거나 걸어 보세요.',
        canvasMain: luckyNumber + ' · ' + direction
      },
      {
        no: '03', key: 'food', label: '오늘의 음식·차',
        main: food.food + ' · ' + food.tea, swatch: null, sub: '',
        why: elText(lack) + ' 기운을 먹는 가장 쉬운 한 끼와 한 잔이에요.',
        canvasMain: food.food + ' · ' + food.tea
      },
      {
        no: '04', key: 'habit', label: '오늘의 개운 습관',
        main: habit, swatch: null, sub: '',
        why: '작게라도 직접 몸으로 ' + elWith(lack, '을', '를') + ' 불러들이는 행동이에요.',
        canvasMain: habit
      },
      {
        no: '05', key: 'item', label: '추천 개운 소품',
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
      luckyItemSub: elText(lack) + ' 기운을 채워 주는 한 가지.',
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
      rx.dateDot + ' 오늘의 사주 처방전 💊\n' +
      '부족한 기운: ' + rx.lackText +
      ' / 럭키 컬러: ' + rx.color.name +
      ' / 오늘의 럭키템: ' + rx.luckyItem + '\n' +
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
