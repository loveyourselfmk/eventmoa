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
      lackNote: '내 사주에는 나무 기운이 조금 부족해요. 새 일을 시작할 때 첫걸음이 느려지거나 의욕이 금방 꺾이기 쉬워요.',
      balance2027: '2027년은 불과 흙 기운이 강해서 나무 기운이 많이 쓰여요. 공부·기록·새로운 시작으로 나무 기운을 채워 주면 수익의 씨앗이 돼요.',
      balanceTag: '나무 기운을 채워야 하는 해'
    },
    火: {
      ko: '화', hanja: '火', name: '불',
      nums: [2, 7],
      dirs: ['남쪽', '남동쪽', '햇볕 드는 자리'],
      lackNote: '내 사주에는 불 기운이 조금 부족해요. 하고 싶은 일을 미루거나 표현이 망설여지기 쉬워요.',
      balance2027: '2027년에 들어오는 불 기운이 부족한 불을 그대로 채워 줘요. 미뤄 둔 도전이나 발표, 지원을 꺼내기 좋은 해예요.',
      balanceTag: '부족한 불 기운이 채워지는 해'
    },
    土: {
      ko: '토', hanja: '土', name: '흙',
      nums: [5, 10],
      dirs: ['중앙', '남서쪽', '마루 같은 자리'],
      lackNote: '내 사주에는 흙 기운이 조금 부족해요. 중심을 잡기 어려워 중간에 포기하기 쉬울 수 있어요.',
      balance2027: '2027년의 흙 기운이 부족한 흙을 채워 줘요. 자리를 잡고 저축이나 자격증처럼 오래 남는 것을 모으기 좋은 해예요.',
      balanceTag: '부족한 흙 기운이 채워지는 해'
    },
    金: {
      ko: '금', hanja: '金', name: '쇠',
      nums: [4, 9],
      dirs: ['서쪽', '서북쪽', '창문 옆'],
      lackNote: '내 사주에는 쇠 기운이 조금 부족해요. 결정을 미루거나 마무리가 늦어지기 쉬워요.',
      balance2027: '2027년은 불과 흙 기운이 강해서 쇠 기운이 약해지기 쉬워요. 정리·결단·규칙을 잘 지키면 새는 돈을 막아 줄 거예요.',
      balanceTag: '쇠 기운을 잘 지켜야 하는 해'
    },
    水: {
      ko: '수', hanja: '水', name: '물',
      nums: [1, 6],
      dirs: ['북쪽', '북동쪽', '물가 쪽'],
      lackNote: '내 사주에는 물 기운이 조금 부족해요. 머리가 식지 않아 쉬어도 피로가 남기 쉬워요.',
      balance2027: '2027년은 불과 흙 기운이 강해서 열을 식혀 줄 물 기운이 필요해요. 물 마시기·휴식·정리로 물 기운을 채우면 돈 운이 한결 안정돼요.',
      balanceTag: '물 기운을 채우는 게 가장 중요해요'
    }
  };

  var STATES = {
    full: { label: '충만', short: '기운이 가득해요', advice: '처방대로 챙겨 보세요.' },
    rise: { label: '상승', short: '기운이 올라요', advice: '한 번이면 충분해요.' },
    calm: { label: '평온', short: '평온한 날', advice: '평소처럼 차분히 지켜 주세요.' },
    drain: { label: '지침', short: '기운이 적어요', advice: '절반만 하고 일찍 쉬어요.' },
    guard: { label: '주의', short: '조심스러운 날', advice: '큰 결정은 하루만 미뤄 주세요.' }
  };

  /* ---------- 문장 풀 (요소/상태별) ---------- */

  var CONDITIONS = {
    full: [
      '오늘은 부족한 기운이 가득 채워지는 날이에요. 미뤄 둔 연락이나 제안 한 가지를 해 보세요.',
      '기운이 잘 돌아요. 중요한 이야기는 오전에 먼저 꺼내 보세요.',
      '부족한 {lack} 기운이 들어오는 날이에요. 망설이던 일은 오늘 안에 결정해도 좋아요.',
      '기운과 여유가 함께 돌아온 날이에요. 할 일은 하나만 골라 끝까지 해 보세요.',
      '오늘은 운이 내 편이에요. 망설이던 연락 한 건을 보내 보세요.',
      '일이 잘 풀려요. 미뤄 둔 일 하나를 꺼내 마무리해 보세요.'
    ],
    rise: [
      '기운이 막 올라오는 중이에요. 새로 시작할 일 하나를 정해 보세요.',
      '작은 기회가 들어와요. 나중에 하자던 일을 오늘 해 보세요.',
      '기운이 올라오는 날이에요. 먼저 연락하고 먼저 웃어 보세요.',
      '어제보다 한 걸음 나아간 날이에요. 딱 5분만 시작해 보세요.',
      '문이 조금 열린 날이에요. 작은 문의나 지원 한 건을 보내 보세요.',
      '생각이 잘 정리돼요. 다음에 할 일을 메모로 적어 두세요.'
    ],
    calm: [
      '기운이 평온해요. 새 일보다 하던 일을 마무리하기 좋은 날이에요.',
      '오늘은 평온한 날이에요. 욕심을 조금 줄이고 하나씩 해치워 보세요.',
      '오늘은 오르내림이 적어요. 익숙한 하루 순서를 평소처럼 지켜 주세요.',
      '기운이 차분히 정리되는 날이에요. 큰 결정보다 정리와 기록이 잘 맞아요.',
      '서두를 이유가 없는 날이에요. 오늘 꼭 할 일 세 가지만 골라 보세요.',
      '균형이 잡힌 날이에요. 식사·수면·운동을 평소대로 챙겨 주세요.'
    ],
    drain: [
      '기운이 적은 날이에요. 일은 절반으로 줄이고 일찍 자는 게 좋아요.',
      '기운을 아껴야 하는 날이에요. 새 일보다 마무리, 약속은 짧게 잡아 보세요.',
      '집중이 흐려지기 쉬워요. 화려한 계획보다 몸을 챙기는 쪽이 좋아요.',
      '에너지를 모으는 날이에요. 따뜻한 물 한 잔과 10분 낮잠을 권해요.',
      '일이 평소보다 무겁게 느껴지는 날이에요. 답장은 초안만 저장하고 내일 보내 보세요.',
      '기운을 아껴야 하는 날이에요. 남의 일은 덜 끌어안고 내 몫만 해 보세요.'
    ],
    guard: [
      '예민해지기 쉬운 날이에요. 큰 결정은 하루만 미루고 기록만 남겨 보세요.',
      '부딪히기 쉬운 날이에요. 감정이 올라오면 답장은 잠시 접어 두세요.',
      '작은 일이 커지기 쉬운 날이에요. 속도를 늦추고 두 번 확인해 보세요.',
      '마찰이 생기기 쉬워요. 다른 사람보다 내 기분을 먼저 가라앉혀 보세요.',
      '오해가 생기기 쉬운 날이에요. 말로 한 약속은 꼭 글로 남겨 보세요.',
      '기세가 꺾일 수 있는 날이에요. 지키는 데 집중해 보세요.'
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
      { item: '작은 화분', why: '초록 잎을 보면 마음이 편해지고 새 일을 시작할 기운이 살아나요. 책상에서 잘 보이는 곳에 두어 보세요.' },
      { item: '나무 연필', why: '따뜻한 나무 결을 쥐고 쓰면 생각이 차분히 정리돼요. 필기할 때 써 보세요.' },
      { item: '초록 머리끈', why: '눈에 들어오는 초록색이 지친 기분을 맑게 해 줘요.' },
      { item: '책장 위 작은 식물', why: '매일 보이는 곳에 두면 나무 기운을 꾸준히 채워 줘요.' }
    ],
    火: [
      { item: '향초 한 자루', why: '작은 불빛이 기분을 따뜻하게 데워 줘요. 저녁에 10분 정도 켜 보세요.' },
      { item: '따뜻한 색 립밤', why: '입술에 따뜻한 색을 바르면 얼굴에 생기가 돌아요.' },
      { item: '핸드워머', why: '손을 따뜻하게 하면 몸 전체의 기운이 잘 돌아요.' },
      { item: '주황색 메모지', why: '따뜻한 색이 눈에 들어오면 의욕이 올라가요. 하고 싶은 일을 적어 보세요.' }
    ],
    土: [
      { item: '도자기 머그컵', why: '흙으로 만든 컵은 마음을 차분하고 든든하게 잡아 줘요.' },
      { item: '베이지 파우치', why: '차분한 색이 하루의 중심을 잘 잡아 줘요.' },
      { item: '노란 메모지', why: '떠오른 생각을 금방 적어 두면 잊지 않고 붙잡을 수 있어요.' },
      { item: '참깨 라떼', why: '고소한 음료가 속을 편안하게 해 줘요.' }
    ],
    金: [
      { item: '은색 볼펜', why: '단단한 쇠의 느낌이 집중력을 살려 줘요. 중요한 일을 적을 때 써 보세요.' },
      { item: '흰 손수건', why: '깨끗한 흰색이 머리를 맑게 해 줘요.' },
      { item: '금속 손목시계', why: '시간을 자주 확인하면 하루 일정이 한결 가지런해져요.' },
      { item: '유리 머그컵', why: '맑은 유리잔이 머리를 산뜻하게 정리해 줘요.' }
    ],
    水: [
      { item: '투명 유리 물병', why: '물병을 눈에 보이는 곳에 두면 물을 자주 마시게 돼요.' },
      { item: '남색 노트', why: '짙은 남색이 들뜬 생각을 차분히 가라앉혀 줘요.' },
      { item: '검은 우산', why: '검은색 우산이 비를 막아 주듯 지친 기운을 가려 줘요.' },
      { item: '검은콩 차 한 잔', why: '검은콩차 한 잔이 몸을 포근하고 든든하게 해 줘요.' }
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

  // 쉬운 말용 오행 이름 (나무·불·흙·쇠·물)
  function elEasy(el) {
    return ELEMENT_INFO[el] ? ELEMENT_INFO[el].name : ELEMENT_KO[el];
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

    // 임상 소견 한 줄 — 어려운 명리 용어 없이 쉬운 말로, 카드 두 줄 안에 들어가게 짧게 쓴다
    var mainFlow = [];
    var extraFlow = [];
    if (GENERATES[tS] === dm || GENERATES[tB] === dm) {
      mainFlow.push('기운이 내 편이라 에너지가 채워져요');
    } else if (CONTROLS[tS] === dm || CONTROLS[tB] === dm) {
      mainFlow.push('조금 지치기 쉬운 날이에요');
    } else if (GENERATES[dm] === tS || GENERATES[dm] === tB) {
      mainFlow.push('표현이 활발한 날이에요');
    } else if (CONTROLS[dm] === tS || CONTROLS[dm] === tB) {
      mainFlow.push('일과 소비가 늘어나는 날이에요');
    }

    var dayP = null;
    for (var j = 0; j < natal.pillars.length; j++) {
      if (natal.pillars[j].key === 'day') dayP = natal.pillars[j];
    }
    // 임상 소견에는 원국의 년·월·시주 글자를 적지 않는다 (생년월일 추정 방지)
    if (clashDay && dayP) {
      mainFlow.push('평소 자리와 부딪혀 계획이 흔들릴 수 있어요');
    } else if (clashPillars.length) {
      mainFlow.push('사주와 부딪히는 곳이 있어 변수가 생길 수 있어요');
    }
    if (combineDay) {
      mainFlow.push('평소 자리와 잘 맞아 일이 부드러워요');
    }

    var lackName = elEasy(lack);
    if (hitLackStem && hitLackBranch) {
      extraFlow.push('부족한 ' + lackName + ' 기운이 오늘 가득 들어와요');
    } else if (hitLackStem || hitLackBranch) {
      extraFlow.push('부족한 ' + lackName + ' 기운이 오늘 들어와요');
    }

    var flow = mainFlow.slice(0, 2);
    if (flow.length < 2 && extraFlow.length) flow.push(extraFlow[0]);
    if (!flow.length) flow.push('오늘은 잔잔하게 흐르는 날이에요');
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
      title: '2027 정미년(丁未) · 불과 흙이 강한 해',
      tag: info.balanceTag,
      text: info.balance2027,
      summary: '불·흙 기운 ' + fe + '/' + total + '글자 · ' + (feHalf ? '절반 이상' : '절반 이하')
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
    var condition = condRaw.replace(/\{lack\}/g, elEasy(lack));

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
        why: '부족한 ' + elEasy(lack) + ' 기운을 채워 주는 색이에요. 옷·소품·화면 배경 중 한 곳에만 오늘 하루 챙겨 주세요.',
        canvasMain: color.name + '  ' + color.hex
      },
      {
        no: '02', key: 'number', label: '용법·용량 (숫자·방위)',
        main: luckyNumber + ' · ' + direction, swatch: null, sub: '',
        why: '오늘 나에게 기운을 채워 주는 행운의 숫자는 ' + luckyNumber + ', 잘 맞는 자리는 ' + josa(direction, '이에요', '예요') + '. 그쪽을 바라보고 앉거나 5분만 걸어 보세요.',
        canvasMain: luckyNumber + ' · ' + direction
      },
      {
        no: '03', key: 'food', label: '복약 지도 (음식·차)',
        main: food.food + ' · ' + food.tea, swatch: null, sub: '',
        why: '부족한 ' + elEasy(lack) + ' 기운을 채워 주는 한 끼와 한 잔이에요. 오전에 따뜻하게 챙겨 먹어 보세요.',
        canvasMain: food.food + ' · ' + food.tea
      },
      {
        no: '04', key: 'habit', label: '복약 지도 (개운 습관)',
        main: habit, swatch: null, sub: '',
        why: '부족한 ' + elEasy(lack) + ' 기운을 직접 채워 주는 행동이에요. 오늘 하루 한 번 따라 해 보세요.',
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
      luckyItemSub: '오늘 부족한 ' + elEasy(lack) + ' 기운을 채워 주는 처방 개운템이에요.',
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

  // 'YYYY년 M월 D일' — 월·일 앞의 0을 떼고 붙여 쓴다 (예: 2026년 12월 16일)
  function shareDateLabel(rx) {
    var parts = String(rx.dateISO || '').split('-');
    if (parts.length === 3) {
      return parts[0] + '년 ' + parseInt(parts[1], 10) + '월 ' + parseInt(parts[2], 10) + '일';
    }
    return rx.dateDot;
  }

  function shareBody(rx) {
    return (
      shareDateLabel(rx) + ' 사주 개운 처방전 💊\n' +
      '\n' +
      '결핍 기운: ' + rx.lackText +
      ' / 처방 컬러: ' + rx.color.name +
      ' / 처방 개운템: ' + rx.luckyItem + '\n' +
      '\n' +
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
