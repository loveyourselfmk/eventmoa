/*
 * 사주 개운 처방전 — 2027 정미년(丁未) 신년사주 연간 소견서
 * 원국(natal)의 일간·오행·일지 관계를 2027 丁未(火+土)와 겹쳐 개인화된 연간 처방을 만든다.
 * 프라이버시: 이름·일주·일간 외에 생년월일·출생시간·년/월/시주 글자를 만들지 않는다.
 * 외부 의존성 없음. globalThis.SajuRx.Year2027 로 접근.
 */
(function (root) {
  'use strict';

  var Man = root.SajuRx && root.SajuRx.Man;
  var Rx = root.SajuRx && root.SajuRx.Rx;
  if (!Man || !Rx) throw new Error('manseryeok.js and prescriptions.js must be loaded first');

  var ELEMENT_KO = Man.ELEMENT_KO;
  var GENERATES = Man.GENERATES;
  var CONTROLS = Man.CONTROLS;

  var YEAR_STEM = 3;   // 丁
  var YEAR_BRANCH = 7; // 未
  var YEAR_HANJA = '丁未';

  // 지지의 본기 천간 인덱스
  var BRANCH_MAIN_STEM = [9, 5, 0, 1, 4, 2, 3, 5, 6, 7, 4, 8];

  var GOD_MEANING = {
    '비견': '내 페이스와 동료·경쟁',
    '겁재': '경쟁과 지출, 함께 하는 일',
    '식신': '표현과 결과물, 편안한 복',
    '상관': '기획과 돌파, 재치 있는 표현',
    '편재': '움직이는 돈과 큰 거래',
    '정재': '꾸준한 수입과 정산',
    '편관': '압박과 승부, 책임',
    '정관': '규칙·책임·맡은 자리',
    '편인': '문서·공부·돌봄',
    '정인': '자격·후원·배움'
  };

  var GROUP_LABEL = {
    '비겁': '함께하는 사람·협업',
    '식상': '표현·발행',
    '재성': '수입·정산',
    '관성': '책임·시험',
    '인성': '공부·자격'
  };

  /* ---------- 유틸 ---------- */

  function elText(el) {
    return ELEMENT_KO[el] + '(' + el + ')';
  }

  // 쉬운 말용 오행 이름 (나무·불·흙·쇠·물)
  function elName(el) {
    return (Rx.ELEMENT_INFO[el] && Rx.ELEMENT_INFO[el].name) || ELEMENT_KO[el];
  }

  function hasBatchim(word) {
    if (!word) return false;
    var code = word.charCodeAt(word.length - 1) - 0xac00;
    if (code < 0 || code > 11171) return false;
    return code % 28 !== 0;
  }

  function hashStr(s) {
    return Rx.hashStr(s);
  }

  function pickSeed(arr, seed) {
    return arr[hashStr(seed) % arr.length];
  }

  /* ---------- 십성 ---------- */

  function tenGod(dayStem, targetStem) {
    var d = Man.GAN[dayStem];
    var t = Man.GAN[targetStem];
    var samePol = d.yang === t.yang;
    if (d.el === t.el) return samePol ? '비견' : '겁재';
    if (GENERATES[d.el] === t.el) return samePol ? '식신' : '상관';
    if (CONTROLS[d.el] === t.el) return samePol ? '편재' : '정재';
    if (CONTROLS[t.el] === d.el) return samePol ? '편관' : '정관';
    return samePol ? '편인' : '정인'; // t.el 이 d.el 을 생함
  }

  function godGroup(g) {
    if (g === '비견' || g === '겁재') return '비겁';
    if (g === '식신' || g === '상관') return '식상';
    if (g === '편재' || g === '정재') return '재성';
    if (g === '편관' || g === '정관') return '관성';
    return '인성';
  }

  /* ---------- 원국과 未의 합·충 관계 ---------- */

  function branchFlags(natal) {
    var branches = natal.pillars.map(function (p) { return p.branch; });
    var dayP = natal.pillars[2];
    var out = [];

    var hasWu = branches.indexOf(6) !== -1;  // 午未 합
    var hasChou = branches.indexOf(1) !== -1; // 丑未 충
    var hasXu = branches.indexOf(10) !== -1;  // 丑戌未 형
    var hasHai = branches.indexOf(11) !== -1;
    var hasMyo = branches.indexOf(3) !== -1;

    if (hasWu) {
      out.push(dayP.branch === 6
        ? '내 평소 자리가 2027년 기운과 잘 어울려서 불·흙 기운이 한데 모여요'
        : '내 사주의 한 자리가 2027년 기운과 잘 어울려서 불·흙 기운이 한데 모여요');
    }
    if (hasChou) {
      out.push(dayP.branch === 1
        ? '내 평소 자리가 2027년 기운과 부딪혀서 일정이나 관계에 변화가 생기기 쉬워요'
        : '내 사주의 한 자리가 2027년 기운과 부딪혀서 일정이나 관계에 변화가 생기기 쉬워요');
    }
    if (hasXu && hasChou) {
      out.push('2027년 기운이 내 사주와 엇갈려서 신경이 예민해지고 일정이 꼬이기 쉬워요');
    } else if (hasXu) {
      out.push('내 사주 한 자리가 2027년 기운과 엇갈려서 신경이 예민해지고 일정이 꼬이기 쉬워요');
    }
    if (hasHai && hasMyo) {
      out.push('내 사주가 2027년 기운과 잘 어울려서 나무 기운이 크게 들어와요');
    }
    if (dayP.stem === 8) { // 壬 — 丁壬合木 (일간만 표기)
      out.push('내 기운이 2027년 기운과 어울려서 나무 기운이 보강돼요');
    } else if (dayP.stem === 9) { // 癸 — 丁癸沖
      out.push('내 기운이 2027년 기운과 부딪혀서 위아래로 압박이 커질 수 있어요');
    }
    return out;
  }

  function balanceSentence(natal) {
    var lack = natal.lacking;
    var cnt = natal.counts;
    var fe = cnt['火'] + cnt['土'];
    var feHeavy = fe * 2 >= natal.total;
    var lackEasy = (Rx.ELEMENT_INFO[lack] && Rx.ELEMENT_INFO[lack].name) || ELEMENT_KO[lack];
    var s = '내 사주에서 ' + lackEasy + ' 기운은 ' + cnt[lack] + '/' + natal.total + '글자로 가장 적어요. ';
    if (lack === '火') s += '2027년의 불 기운이 이 부족함을 그대로 채워 줘요.';
    else if (lack === '土') s += '2027년의 흙 기운이 이 부족함을 그대로 채워 줘요.';
    else if (lack === '水') s += '2027년은 불과 흙이 강해서 물 기운이 더 마르기 쉬워요. 물 마시기·시원하게 쉬기·휴식이 가장 먼저 챙길 일이에요.';
    else if (lack === '金') s += '2027년에는 불이 쇠를 녹이고 흙이 쇠를 덮어서 쇠 기운이 약해지기 쉬워요. 정리·결단·규칙으로 쇠 기운을 잘 지켜야 해요.';
    else if (lack === '木') s += '2027년의 불이 나무를 태워서 나무 기운이 먼저 닳기 쉬워요. 공부·기록·성장으로 나무 기운을 채워 주세요.';
    if (feHeavy) s += ' 내 사주에는 이미 불·흙 기운이 ' + fe + '/' + natal.total + '글자로 절반 이상이라 과열을 조심해야 해요.';
    else s += ' 불·흙 기운은 ' + fe + '/' + natal.total + '글자로 절반보다 적어요.';
    return s;
  }

  /* ---------- 일간별 2027 연간 소견 ---------- */

  var PROFILES = {
    木: {
      keyword: '표현을 수익으로 바꾸는 해',
      structure: '말과 글이 돈이 되는 해',
      oneLine: '2027년에는 내 생각과 재능을 밖으로 꺼내 보여 줄 때 수익으로 이어져요. 블로그·포트폴리오처럼 남이 볼 수 있는 결과물을 하나씩 쌓아 가 보세요.',
      areas: [
        {
          key: 'money', label: '재물',
          diagnosis: '올해는 내가 만든 결과물이 돈으로 바뀌기 쉬운 해예요. 다만 나무 기운이 적으면 의욕이 먼저 지쳐서 지출이 늘 수 있어요.',
          prescription: '블로그·포트폴리오처럼 남이 볼 수 있는 결과물 한 건을 상반기 안에 올려 보세요. 돈이 들어오면 바로 따로 모아 두세요.'
        },
        {
          key: 'work', label: '일 · 진로',
          diagnosis: '발표·시험·지원처럼 나를 보여 주는 자리에서 장점이 잘 드러나요. 4~5월에 새 도전의 문이 열려요.',
          prescription: '상반기(4~5월)에 지원이나 새 도전을 한 번 시도해 보고, 발표 자료는 이야기보다 결과 숫자 중심으로 만들어 보세요.'
        },
        {
          key: 'relation', label: '관계 · 건강',
          diagnosis: '불과 흙 기운이 강해져서 간·눈·수면·근육이 피곤해지기 쉬워요. 말이 빨라져 관계에서 부딪힐 수도 있어요.',
          prescription: '자기 전 30분은 화면을 끄고 일주일에 두 번 20분 산책해 보세요. 감정이 올라온 대화는 하루 뒤에 답하는 게 좋아요.'
        }
      ],
      halves: {
        h1: '2~7월은 나무와 불 기운이 많이 들어와 준비하고 표현하기 좋은 때예요. 4~5월에 지원·새 도전의 문이 열리고, 6월에는 기운이 과열되니 속도를 조금 낮춰 주세요.',
        h2: '8월부터는 쇠와 물 기운이 들어와 결실을 거두고 정산하는 때예요. 9~10월에 이룬 것을 정리하고, 11~12월에는 하던 일을 마무리하며 쉬어 가세요.'
      }
    },
    火: {
      keyword: '열기를 다스리며 결실 맺는 해',
      structure: '열심히 벌고 열심히 나눠 쓰는 해',
      oneLine: '2027년에는 나와 같은 불 기운이 겹쳐 기회가 넓어지는 만큼 경쟁과 과열도 함께 와요. 속도를 조절하는 게 한 해를 잘 보내는 열쇠예요.',
      areas: [
        {
          key: 'money', label: '재물',
          diagnosis: '올해는 버는 돈보다 쓰는 돈과 경쟁이 먼저 커지기 쉬워요. 함께 쓰는 비용을 따로 나눠 두어야 안전해요.',
          prescription: '쓰는 돈을 항목별로 나눠 두고, 10만 원이 넘는 지출은 하루 자고 나서 결제하세요.'
        },
        {
          key: 'work', label: '일 · 진로',
          diagnosis: '함께하는 사람과 경쟁이 치열해지지만 내 실력을 밖으로 보여 주기 좋은 해예요. 하반기에 새 도전을 시작하기가 더 잘 맞아요.',
          prescription: '하반기(9~10월)에 새 도전을 준비하고, 이룬 것은 숫자 한 페이지로 정리해 보세요.'
        },
        {
          key: 'relation', label: '관계 · 건강',
          diagnosis: '불 기운이 거듭 겹쳐 심장·혈압·수면·피부가 예민해지기 쉬워요. 말과 감정이 앞서 가까운 사이에 마찰이 생길 수 있어요.',
          prescription: '잠을 7시간은 자고 오후 2시 이후에는 카페인을 피하세요. 뜨거워지는 대화는 물 한 잔 마시고 이어 가세요.'
        }
      ],
      halves: {
        h1: '2~3월에는 나무 기운이 불을 살려 기운이 오르고, 4~6월에는 불이 겹쳐 과열되니 지출과 감정을 잘 다스려 주세요.',
        h2: '8~10월에는 쇠와 흙 기운으로 성과를 정산하고, 11~12월에는 물 기운이 들어와 열을 식히니 정리하고 쉬기에 좋아요.'
      }
    },
    土: {
      keyword: '자격과 공부로 기반을 다지는 해',
      structure: '배움과 문서가 힘이 되어 주는 해',
      oneLine: '2027년에는 공부·자격·문서 같은 배움이 나를 돕고, 흙 기운이 넓어져 버티는 힘이 커져요. 시험이나 자격 준비를 해 두면 든든한 한 해가 돼요.',
      areas: [
        {
          key: 'money', label: '재물',
          diagnosis: '올해는 지출과 경쟁, 함께 나누는 비용이 늘기 쉬워요. 다만 공부에 쓰는 돈은 나에게 남는 자산이 돼요.',
          prescription: '공부·자격증 예산은 따로 항목을 나누고, 큰돈 거래나 무리한 약속은 피하세요.'
        },
        {
          key: 'work', label: '일 · 진로',
          diagnosis: '시험·공부·배움에 유리한 해예요. 새 도전은 실력을 쌓은 뒤에 하는 편이 더 안정적이에요.',
          prescription: '상반기와 하반기에 시험 한 건을 목표로 정하고, 새 도전은 결과가 나온 뒤 하반기에 진행하세요.'
        },
        {
          key: 'relation', label: '관계 · 건강',
          diagnosis: '흙 기운이 너무 많아지면 소화가 더디거나 몸이 붓고, 고집이 세지기 쉬워요. 걱정을 담아 두기보다 몸을 움직이는 편이 좋아요.',
          prescription: '식사는 20분 동안 천천히 하고 저녁 8시 이후 과식은 피하세요. 하루 15분 걷기로 몸의 정체를 풀어 주세요.'
        }
      ],
      halves: {
        h1: '2~3월에는 나무 기운이 들어와 계획을 세우고 시작하기 좋고, 4~6월에는 불·흙 기운으로 공부와 시험에 집중하기 좋아요. 6월에는 무리하지 마세요.',
        h2: '8~10월에는 쇠 기운으로 결과물을 내놓기 좋고, 11~12월에는 물 기운으로 수입과 정산을 마무리하기 좋아요.'
      }
    },
    金: {
      keyword: '책임과 자격이 함께 오르는 해',
      structure: '책임이 커지고 배움이 나를 지켜 주는 해',
      oneLine: '2027년에는 맡는 역할과 책임이 커지는 만큼 자격과 기록이 나를 지켜 줘요. 맡은 일을 글로 남기고 배움에 투자하면 든든한 한 해가 돼요.',
      areas: [
        {
          key: 'money', label: '재물',
          diagnosis: '올해는 꾸준한 수입과 내가 받는 보상이 오르기 좋아요. 자격이나 실력을 쌓으면 대우가 좋아지지만, 불 기운이 쇠를 녹이듯 예상하지 못한 지출도 생길 수 있어요.',
          prescription: '공부·교육에 1년에 한 번은 투자하고, 큰 지출은 미리 상한선을 정해 두세요.'
        },
        {
          key: 'work', label: '일 · 진로',
          diagnosis: '시험·면접·새 도전에 유리한 해예요. 맡는 일이 넓어지니 말로 들은 부탁은 꼭 글로 남겨야 해요.',
          prescription: '상반기(4~5월)에 지원서나 자격 한 건을 마무리하고, 말로 들은 지시는 반드시 글로 확인하세요.'
        },
        {
          key: 'relation', label: '관계 · 건강',
          diagnosis: '불 기운이 쇠를 녹여서 폐·호흡기·피부·목이 예민해지기 쉬워요. 책임감이 커져 과로와 긴장이 쌓이기 쉬워요.',
          prescription: '하루 10분 심호흡하고 미지근한 물을 넉넉히 마셔 보세요. 건조한 실내는 가습하거나 환기해 주세요.'
        }
      ],
      halves: {
        h1: '2~3월에는 나무 기운이 들어와 돈과 결과의 문이 열리고, 4~6월에는 불 기운이 강해져 시험·면접·새 도전에 잘 맞아요.',
        h2: '8~10월에는 쇠 기운으로 함께하는 사람과 경쟁하고 협업하는 일이 늘고, 11~12월에는 물 기운으로 결과물을 내놓고 정산을 마무리하세요.'
      }
    },
    水: {
      keyword: '돈과 자리가 함께 오르는 해',
      structure: '바쁘지만 성과가 눈에 보이는 해',
      oneLine: '2027년에는 돈과 자리, 책임이 함께 움직여서 바쁘지만 결과가 눈에 보이는 해예요. 체력이 먼저 지치지 않게 우선순위를 잘 챙겨 보세요.',
      areas: [
        {
          key: 'money', label: '재물',
          diagnosis: '올해는 돈이 들어오는 길이 넓어지고 계약·정산 같은 일이 잘 풀리기 좋아요. 다만 물 기운이 마르기 쉬워 체력이 먼저 소모돼요.',
          prescription: '돈이 들어오는 곳별로 따로 모아 두고, 받은 문서와 정산 내역은 월말에 꼭 점검하세요.'
        },
        {
          key: 'work', label: '일 · 진로',
          diagnosis: '새 도전·시험·계약에 유리한 해예요. 일정이 바쁜 만큼 책임이 무겁게 넘어오니 우선순위를 잘 정해야 해요.',
          prescription: '상반기(4~5월)에 새 도전 한 건에 집중하고, 하반기에는 조건을 맞추는 데 집중하세요.'
        },
        {
          key: 'relation', label: '관계 · 건강',
          diagnosis: '물 기운이 마르는 해라 신장·방광·수면·붓기 쪽이 예민해지기 쉬워요. 과로와 카페인 과다를 조심하세요.',
          prescription: '물을 하루 1.5L 이상 마시고 밤 12시 전에 자는 게 좋아요. 목과 어깨 스트레칭을 하루 두 번 5분씩 해 보세요.'
        }
      ],
      halves: {
        h1: '2~3월에는 나무 기운을 만나 새 아이디어가 열리고, 4~5월에는 불·흙 기운으로 새 도전이나 계약이 잘 풀려요. 6월에는 과열과 소모를 조심하세요.',
        h2: '8~10월에는 쇠 기운이 들어와 문서·자격·휴식에 좋고, 11~12월에는 물 기운으로 함께하는 일과 체력 회복을 챙기기 좋아요.'
      }
    }
  };

  /* ---------- 2027 월운 (절기월 기준, 丁未년 오호둔: 壬寅월 시작) ---------- */

  var MONTH_DEFS = [
    { month: 2, branch: 2, label: '2월 寅月', period: '2.4~3.5' },
    { month: 3, branch: 3, label: '3월 卯月', period: '3.6~4.4' },
    { month: 4, branch: 4, label: '4월 辰月', period: '4.5~5.5' },
    { month: 5, branch: 5, label: '5월 巳月', period: '5.6~6.5' },
    { month: 6, branch: 6, label: '6월 午月', period: '6.6~7.6' },
    { month: 7, branch: 7, label: '7월 未月', period: '7.7~8.7' },
    { month: 8, branch: 8, label: '8월 申月', period: '8.8~9.7' },
    { month: 9, branch: 9, label: '9월 酉月', period: '9.8~10.7' },
    { month: 10, branch: 10, label: '10월 戌月', period: '10.8~11.6' },
    { month: 11, branch: 11, label: '11월 亥月', period: '11.7~12.6' },
    { month: 12, branch: 0, label: '12월 子月', period: '12.7~1.4' },
    { month: 1, branch: 1, label: '1월 丑月(2028)', period: '2028.1.6~2.3' }
  ];

  function monthElScore(dm, el, lack) {
    if (el === lack) return 2;
    if (GENERATES[el] === dm) return 2;  // 인성
    if (el === dm) return 1;             // 비겁
    if (CONTROLS[dm] === el) return 1;   // 재성
    if (GENERATES[dm] === el) return 0;  // 식상
    if (CONTROLS[el] === dm) return -2;  // 관성
    return 0;
  }

  function monthInfo(natal, idx, def) {
    var dmStem = natal.pillars[2].stem;
    var dm = natal.dayMaster.el;
    var lack = natal.lacking;
    var stemIdx = (8 + idx) % 10; // 丁년 壬寅 시작
    var bEl = Man.JI[def.branch].el;
    var sEl = Man.GAN[stemIdx].el;
    var tS = tenGod(dmStem, stemIdx);
    var tB = tenGod(dmStem, BRANCH_MAIN_STEM[def.branch]);
    var sScore = monthElScore(dm, sEl, lack);
    var bScore = monthElScore(dm, bEl, lack);
    var score = sScore + bScore;
    var dayBranch = natal.pillars[2].branch;
    var clash = Man.isChong(dayBranch, def.branch);
    var liuhe = Man.isLiuHe(dayBranch, def.branch);
    if (clash) score -= 2;
    if (liuhe) score += 1;

    var group = sScore >= bScore ? godGroup(tS) : godGroup(tB);
    var godUsed = sScore >= bScore ? tS : tB;
    var tone, tag, title, text;

    if (score >= 3) {
      tone = 'good'; tag = '권장';
      title = GROUP_LABEL[group] + ' 기운이 좋은 달';
      var goodText = {
        '비겁': '함께하는 사람과 일하거나 경쟁하는 일이 오는 달이에요. 협업 제안을 받아 보고 아는 사람을 정리하기 좋아요.',
        '식상': '표현과 지원서, 결과물을 내놓기 좋은 달이에요. 미뤄 둔 글이나 포트폴리오를 올려 보세요.',
        '재성': '수입과 계약, 정산의 문이 열리는 달이에요. 조건 맞추기와 결제 마무리를 챙기세요.',
        '관성': '책임·면접·시험처럼 나를 증명하는 자리에 유리한 달이에요.',
        '인성': '공부·자격·문서에 기운이 모이는 달이에요. 시험과 지원 준비를 밀어붙이기 좋아요.'
      };
      text = goodText[group];
      if (liuhe) text += ' 내 평소 자리와 잘 어울려서 관계·계약에 도움이 돼요.';
    } else if (score <= -1) {
      tone = 'caution'; tag = '주의';
      title = '무리하지 말아야 할 달';
      text = '지치기 쉬운 달이에요. 큰 계약, 충동 결제, 감정적인 연락은 하루만 미뤄 두고 체력을 먼저 챙겨 보세요.';
      if (clash) text += ' 일정이 바뀌기 쉬우니 여유 시간을 20% 남겨 두세요.';
    } else {
      tone = 'neutral'; tag = '유지';
      title = '차분히 정돈하는 달';
      text = '오르내림이 적은 달이에요. 새 일을 벌이기보다 하던 일을 마무리하고 기록을 정리해 보세요.';
      if (clash) text += ' 이동이나 변경이 생기기 쉬우니 두 번 확인해 보세요.';
    }

    return {
      idx: idx,
      month: def.month,
      label: def.label,
      period: def.period,
      hanja: Man.GAN[stemIdx].ch + Man.JI[def.branch].ch,
      stemEl: sEl, branchEl: bEl,
      tenGodStem: tS, tenGodBranch: tB,
      god: godUsed,
      score: score,
      tone: tone, tag: tag, title: title, text: text
    };
  }

  function notableMonths(natal) {
    var all = MONTH_DEFS.map(function (def, i) { return monthInfo(natal, i, def); });
    var bestH1 = null, bestH2 = null, worst = null;
    all.forEach(function (m) {
      var isH1 = m.idx < 6;
      if (isH1) { if (!bestH1 || m.score > bestH1.score) bestH1 = m; }
      else { if (!bestH2 || m.score > bestH2.score) bestH2 = m; }
      if (!worst || m.score < worst.score) worst = m;
    });
    var out = [];
    if (bestH1) out.push(bestH1);
    if (bestH2 && bestH2 !== bestH1) out.push(bestH2);
    if (worst && out.indexOf(worst) === -1 && worst.score <= 1) out.push(worst);
    // 주의 달이 없으면 두 번째로 좋은 달을 하나 더
    if (out.length < 3) {
      var sorted = all.slice().sort(function (a, b) { return b.score - a.score; });
      for (var i = 0; i < sorted.length && out.length < 3; i++) {
        if (out.indexOf(sorted[i]) === -1) out.push(sorted[i]);
      }
    }
    out.sort(function (a, b) { return a.idx - b.idx; });
    return { all: all, pick: out };
  }

  function fillTpl(s, ctx) {
    return s
      .replace(/\{tS\}/g, ctx.tS)
      .replace(/\{tB\}/g, ctx.tB);
  }

  /* ---------- 2027 연간 개운 처방 ---------- */

  function annualGuide(natal) {
    var el = natal.lacking;
    var seed = natal.signature + '|2027|';
    var info = Rx.ELEMENT_INFO[el];
    var color = pickSeed(Rx.COLORS[el], seed + 'color');
    var habit = pickSeed(Rx.HABITS[el], seed + 'habit');
    var food = pickSeed(Rx.FOODS[el], seed + 'food');
    var item = pickSeed(Rx.ITEMS[el], seed + 'item');
    var num = String(pickSeed(info.nums, seed + 'num'));
    var dir = pickSeed(info.dirs, seed + 'dir');

    var prescriptions = [
      {
        no: '01', key: 'color', label: '연간 처방 컬러',
        main: color.name, swatch: color.hex, sub: color.hex,
        why: '부족한 ' + elName(el) + ' 기운을 1년 내내 채워 주는 색이에요. 옷·소품·화면 배경 중 한 곳에 늘 챙겨 주세요.',
        canvasMain: color.name + '  ' + color.hex
      },
      {
        no: '02', key: 'number', label: '용법·용량 (숫자·방위)',
        main: num + ' · ' + dir, swatch: null, sub: '',
        why: '2027년에 나에게 힘이 되는 행운의 숫자는 ' + num + ', 잘 맞는 자리는 ' + dir + (hasBatchim(dir) ? '이에요' : '예요') + '. 그쪽을 바라보고 앉거나 하루에 한 번 걸어 보세요.',
        canvasMain: num + ' · ' + dir
      },
      {
        no: '03', key: 'food', label: '복약 지도 (음식·차)',
        main: food.food + ' · ' + food.tea, swatch: null, sub: '',
        why: '부족한 ' + elName(el) + ' 기운을 채워 주는 한 끼와 한 잔이에요. 일주일에 2~3번 챙겨 먹어 보세요.',
        canvasMain: food.food + ' · ' + food.tea
      },
      {
        no: '04', key: 'habit', label: '복약 지도 (연간 습관)',
        main: habit, swatch: null, sub: '',
        why: '부족한 ' + elName(el) + ' 기운을 매일 채워 주는 행동이에요. 하루 한 번, 2027년 내내 해 보세요.',
        canvasMain: habit
      },
      {
        no: '05', key: 'item', label: '처방 개운템',
        main: item.item, swatch: null, sub: '',
        why: item.why,
        canvasMain: item.item + ' — ' + item.why
      }
    ];

    return { el: el, color: color, habit: habit, food: food, item: item, number: num, direction: dir, prescriptions: prescriptions };
  }

  /* ---------- 리포트 조립 ---------- */

  function build(natal) {
    var dmEl = natal.dayMaster.el;
    var dmStem = natal.pillars[2].stem;
    var tS = tenGod(dmStem, YEAR_STEM);
    var tB = tenGod(dmStem, BRANCH_MAIN_STEM[YEAR_BRANCH]);
    var profile = PROFILES[dmEl];
    var ctx = { tS: tS, tB: tB };

    var flags = branchFlags(natal);
    var flagText = flags.length
      ? flags.join('. ') + '.'
      : '내 사주와 2027년 기운 사이에 크게 부딪히거나 얽히는 부분 없이 담백하게 흘러가요.';

    var relationText =
      '2027년에는 하늘 기운(불)이 ' + GOD_MEANING[tS] + ' 쪽을 키워 주고, 땅 기운(흙)이 ' + GOD_MEANING[tB] + ' 쪽을 채워 줘요. ' +
      flagText + ' ' + balanceSentence(natal);

    var oneLine = fillTpl(profile.oneLine, ctx);

    var areas = profile.areas.map(function (a) {
      return { key: a.key, label: a.label, diagnosis: a.diagnosis, prescription: a.prescription };
    });

    var mm = notableMonths(natal);
    var goodLabels = mm.pick.filter(function (m) { return m.tone === 'good'; }).map(function (m) { return m.label; });
    var cautionLabels = mm.pick.filter(function (m) { return m.tone === 'caution'; }).map(function (m) { return m.label; });

    function halfNote(range) {
      var g = [];
      var c = [];
      mm.all.forEach(function (m) {
        var inRange = range === 'h1' ? m.idx < 6 : m.idx >= 6;
        if (!inRange) return;
        if (m.tone === 'good') g.push(m.label);
        if (m.tone === 'caution') c.push(m.label);
      });
      return { good: g, caution: c };
    }
    var h1n = halfNote('h1');
    var h2n = halfNote('h2');

    function halfText(base, note) {
      var s = base;
      if (note.good.length) s += ' 이때 기운이 좋은 달은 ' + note.good.join(', ') + '이에요.';
      if (note.caution.length) s += ' 조금 천천히 가면 좋은 달은 ' + note.caution.join(', ') + '이에요.';
      return s;
    }

    var halves = [
      {
        key: 'h1', label: '상반기', range: '2월 ~ 7월',
        text: halfText(profile.halves.h1, h1n),
        good: h1n.good, caution: h1n.caution
      },
      {
        key: 'h2', label: '하반기', range: '8월 ~ 2028년 1월',
        text: halfText(profile.halves.h2, h2n),
        good: h2n.good, caution: h2n.caution
      }
    ];

    var guide = annualGuide(natal);

    return {
      reportNo: 'No. 2027-' + YEAR_HANJA,
      yearHanja: YEAR_HANJA,
      yearLabel: '2027 정미년(丁未)',
      keyword: profile.keyword,
      structure: profile.structure,
      oneLine: oneLine,
      relation: {
        stemGod: tS,
        branchGod: tB,
        stemMeaning: GOD_MEANING[tS],
        branchMeaning: GOD_MEANING[tB],
        flags: flags,
        text: relationText
      },
      areas: areas,
      halves: halves,
      months: mm.pick,
      allMonths: mm.all,
      lackEl: natal.lacking,
      guide: guide,
      title: '2027 정미년(丁未) 신년사주 연간 소견서',
      accepted: goodLabels,
      caution: cautionLabels
    };
  }

  /* ---------- 공유 멘트 (개인정보 미포함) ---------- */

  function shareBody(report) {
    return (
      '2027년 정미년 사주 처방전 💊\n' +
      '\n' +
      '올해의 한마디: ' + report.keyword +
      ' / 한 줄 요약: ' + report.structure + '\n' +
      '\n' +
      '2027 내 신년사주 보기 👇'
    );
  }

  function shareText(report, url) {
    return shareBody(report) + '\n' + url;
  }

  var api = {
    YEAR_HANJA: YEAR_HANJA,
    GOD_MEANING: GOD_MEANING,
    PROFILES: PROFILES,
    tenGod: tenGod,
    godGroup: godGroup,
    monthly: notableMonths,
    build: build,
    shareBody: shareBody,
    shareText: shareText
  };

  root.SajuRx = root.SajuRx || {};
  root.SajuRx.Year2027 = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
