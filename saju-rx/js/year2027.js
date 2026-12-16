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
    '비견': '자기 주관·동료·경쟁',
    '겁재': '경쟁·지출·동업',
    '식신': '표현·결과물·복지',
    '상관': '기획·돌파·표현',
    '편재': '유동 재물·큰 거래',
    '정재': '고정 수입·정산',
    '편관': '압박·승부·책임',
    '정관': '조직·직함·규율',
    '편인': '문서·공부·돌봄',
    '정인': '자격·후원·학습'
  };

  var GROUP_LABEL = {
    '비겁': '동료·협업',
    '식상': '표현·발행',
    '재성': '수입·정산',
    '관성': '책임·시험',
    '인성': '공부·자격'
  };

  /* ---------- 유틸 ---------- */

  function elText(el) {
    return ELEMENT_KO[el] + '(' + el + ')';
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
        ? '일지가 未와 육합(合)을 이뤄 火·土 기운이 한데 뭉칩니다'
        : '원국 지지 한 곳이 未와 육합(合)을 이뤄 火·土 기운이 한데 뭉칩니다');
    }
    if (hasChou) {
      out.push(dayP.branch === 1
        ? '일지가 未와 충(沖)을 겪어 일정·관계에 변동이 생기기 쉽습니다'
        : '원국 지지 한 곳이 未와 충(沖)을 겪어 일정·관계에 변동이 생기기 쉽습니다');
    }
    if (hasXu && hasChou) {
      out.push('미·술·축 형(刑)이 성립해 신경과 일정이 예민해지기 쉽습니다');
    } else if (hasXu) {
      out.push('원국 지지가 未와 형(刑)을 이뤄 신경과 일정이 예민해지기 쉽습니다');
    }
    if (hasHai && hasMyo) {
      out.push('원국 지지가 未와 삼합(三合)을 이뤄 木 기운이 크게 들어옵니다');
    }
    if (dayP.stem === 8) { // 壬 — 丁壬合木 (일간만 표기)
      out.push('일간이 丁과 合을 이뤄 木 기운이 보강됩니다');
    } else if (dayP.stem === 9) { // 癸 — 丁癸沖
      out.push('일간이 丁과 천간 충(沖)을 이뤄 상하 압박이 커지기 쉽습니다');
    }
    return out;
  }

  function balanceSentence(natal) {
    var lack = natal.lacking;
    var cnt = natal.counts;
    var fe = cnt['火'] + cnt['土'];
    var feHeavy = fe * 2 >= natal.total;
    var s = '원국 내 ' + elText(lack) + (hasBatchim(ELEMENT_KO[lack]) ? '은 ' : '는 ') + cnt[lack] + '/' + natal.total + '글자로 가장 결핍되어 있습니다. ';
    if (lack === '火') s += '2027 丁 火가 이 결핍을 직접 보충합니다.';
    else if (lack === '土') s += '2027 未 土가 이 결핍을 직접 보충합니다.';
    else if (lack === '水') s += '2027 火·土가 강해 水가 더 마르기 쉬우니 냉각·수분·휴식이 최우선 보충 과제입니다.';
    else if (lack === '金') s += '火가 金을 녹이고 土가 金을 덮어 金 손상이 우려되니 정리·결단·규율로 金을 지켜야 합니다.';
    else if (lack === '木') s += '丁 火가 木을 소모해 연료가 먼저 닳기 쉬우니 공부·기록·성장으로 木을 보충해야 합니다.';
    if (feHeavy) s += ' 원국에 이미 火·土가 ' + fe + '/' + natal.total + '글자로 절반 이상이라 과열 관리가 필요합니다.';
    return s;
  }

  /* ---------- 일간별 2027 연간 소견 ---------- */

  var PROFILES = {
    木: {
      keyword: '표현을 수익으로 전환',
      structure: '식상생재',
      oneLine: '일간 木이 2027 丁 火로 표현({tS})을 쏟고, 未 土 재성({tB})으로 결실을 거두는 해입니다. 말·글·포트폴리오를 밖으로 내보내야 수익이 따라오는 소견입니다.',
      areas: [
        {
          key: 'money', label: '재물',
          diagnosis: '未 土 재성이 들어와 결과물이 수익으로 전환되는 소견. 원국에 木이 적으면 연료가 먼저 닳아 과로성 지출이 뒤따릅니다.',
          prescription: '부업·블로그·포트폴리오처럼 남이 볼 수 있는 결과물 1건을 상반기 안에 발행하세요. 수입은 들어오는 즉시 별도 계좌로 선분리하세요.'
        },
        {
          key: 'work', label: '일 · 이직',
          diagnosis: '식상생재 구조로 지원서·발표·면접처럼 나를 설명하는 자리에서 강점이 드러납니다. 4~5월에 이직·지원 창이 열립니다.',
          prescription: '상반기(4~5월)에 지원·이직 1건을 시도하고, 발표 자료는 서사보다 숫자·결과 중심으로 구성하세요.'
        },
        {
          key: 'relation', label: '관계 · 건강',
          diagnosis: '火·土가 강해져 木에 해당하는 간·눈·수면·근육의 피로가 누적되기 쉬운 소견. 말이 빨라져 관계 마찰도 주의하세요.',
          prescription: '취침 30분 전 화면을 차단하고 주 2회 20분 산책하세요. 감정이 올라온 대화는 하루 뒤 답장을 권장합니다.'
        }
      ],
      halves: {
        h1: '2~7월은 木·火 기운이 들어오는 달이 많아 준비와 표현이 활발합니다. 4~5월에 이직·지원 창이 열리고 6월에는 과열하니 속도를 낮추세요.',
        h2: '8월부터 金·水 기운이 들어와 결실과 정산의 국면입니다. 9~10월에 성과를 정산하고 11~12월에는 계약 마무리와 휴식을 배치하세요.'
      }
    },
    火: {
      keyword: '과열 관리 속 결실',
      structure: '비겁·식상',
      oneLine: '일간 火에 2027 丁 火 비겁({tS})과 未 土 식상({tB})이 겹치는 해입니다. 기회가 넓어지는 만큼 경쟁과 과열이 함께 오니 속도 조절이 핵심이라는 소견입니다.',
      areas: [
        {
          key: 'money', label: '재물',
          diagnosis: '비겁이 들어와 수입보다 지출과 경쟁이 먼저 커지기 쉬운 소견. 식상으로 벌어들이는 구조라 공동비용을 분리해야 합니다.',
          prescription: '계좌별 자동이체를 분리하고, 10만 원 이상 지출은 24시간 숙고 후 결제하세요.'
        },
        {
          key: 'work', label: '일 · 이직',
          diagnosis: '비견·겁재로 동료와 경쟁이 치열해지지만 식상이 실력을 밖으로 드러내 주는 해입니다. 하반기 이직이 더 유리합니다.',
          prescription: '하반기(9~10월) 이직·승진을 준비하고, 포트폴리오 성과는 수치 1페이지로 요약하세요.'
        },
        {
          key: 'relation', label: '관계 · 건강',
          diagnosis: '火가 겹겹이 들어와 심장·혈압·수면·피부의 과열 소견. 말과 감정이 앞서 가까운 관계의 마찰이 우려됩니다.',
          prescription: '수면 7시간을 확보하고 오후 2시 이후 카페인은 금기합니다. 격한 대화는 물 한 잔 뒤에 이어가세요.'
        }
      ],
      halves: {
        h1: '2~3월 木이 火를 살려 기운이 오르고, 4~6월에는 火가 겹쳐 과열하니 지출과 감정을 관리하세요.',
        h2: '8~10월 金·土로 성과를 정산하고, 11~12월 水가 들어와 열을 식히며 정리·휴식에 적합합니다.'
      }
    },
    土: {
      keyword: '자격·문서로 기반 강화',
      structure: '인성·비겁',
      oneLine: '일간 土에 2027 丁 火 인성({tS})과 未 土 비겁({tB})이 겹치는 해입니다. 공부·자격·문서로 실력을 축적하고, 넓어진 土 기운으로 버티는 힘이 커지는 소견입니다.',
      areas: [
        {
          key: 'money', label: '재물',
          diagnosis: '비겁이 들어와 지출·경쟁·공동비용이 늘기 쉬운 소견. 다만 인성으로 자기계발에 쓰는 돈은 자산으로 남습니다.',
          prescription: '공부·자격증 예산은 자산 항목으로 분리하고, 지인 대출·보증·동업 투자는 금기하세요.'
        },
        {
          key: 'work', label: '일 · 이직',
          diagnosis: '정인·편인이 들어와 시험·자격·학습에 유리한 해입니다. 이직은 자격 취득 뒤가 더 안정적입니다.',
          prescription: '상·하반기 시험 1건을 목표로 고정하고, 이직은 자격 발표 후 하반기에 진행하세요.'
        },
        {
          key: 'relation', label: '관계 · 건강',
          diagnosis: '土가 과다해지면 소화기·붓기·정체와 고집이 생기기 쉬운 소견. 걱정을 담아 두기보다 몸을 움직이는 편이 좋습니다.',
          prescription: '식사는 20분 천천히, 저녁 8시 이후 과식은 금기합니다. 하루 15분 걷기로 정체를 풀어 주세요.'
        }
      ],
      halves: {
        h1: '2~3월 木이 들어와 계획·시작에 적합하고, 4~6월 火·土로 공부·시험에 집중하기 좋습니다. 6월 과로는 주의하세요.',
        h2: '8~10월 金 식상이 결과물 발행에 유리하고, 11~12월 水 재성으로 수입·정산을 마무리하기 좋습니다.'
      }
    },
    金: {
      keyword: '책임과 자격의 상승',
      structure: '관인상생',
      oneLine: '일간 金에 2027 丁 火 관성({tS})과 未 土 인성({tB})이 함께 들어오는 관인상생 구조입니다. 직장·조직에서 책임이 커지는 만큼 자격과 문서가 나를 지켜 준다는 소견입니다.',
      areas: [
        {
          key: 'money', label: '재물',
          diagnosis: '관성이 들어와 고정 수입과 직장 보상이 오르기 좋은 소견. 인성이 겹쳐 자격 프리미엄이 붙지만 火가 金을 녹여 예상 밖 지출도 주의하세요.',
          prescription: '자격증·교육에 연 1회 투자하고, 경조사·보증 지출은 상한선을 미리 정하세요.'
        },
        {
          key: 'work', label: '일 · 이직',
          diagnosis: '관인상생으로 이직·승진·시험·면접에 유리한 해입니다. 책임 범위가 넓어지니 구두 지시를 문서로 남겨야 합니다.',
          prescription: '상반기(4~5월)에 이력서·자격 1건을 완성하고, 업무 지시는 반드시 글로 확인하세요.'
        },
        {
          key: 'relation', label: '관계 · 건강',
          diagnosis: '火가 金을 녹여 폐·호흡기·피부·목이 예민해지기 쉬운 소견. 책임감이 커져 과로와 긴장이 쌓입니다.',
          prescription: '하루 10분 심호흡과 미온수 충분한 음용을 권장합니다. 건조한 실내는 가습·환기하세요.'
        }
      ],
      halves: {
        h1: '2~3월 木 재성이 들어와 돈과 성과의 문이 열리고, 4~6월 火 관성이 강해져 이직·면접·시험에 적합합니다.',
        h2: '8~10월 金 비겁으로 동료와 경쟁·협업이 늘고, 11~12월 水 식상으로 결과물 발행과 정산을 마무리하세요.'
      }
    },
    水: {
      keyword: '재물과 직함의 동반 상승',
      structure: '재관구조',
      oneLine: '일간 水에 2027 丁 火 재성({tS})과 未 土 관성({tB})이 함께 들어오는 재관 구조입니다. 돈과 직함·책임이 함께 움직여 바쁘지만 성과가 눈에 보이는 해라는 소견입니다.',
      areas: [
        {
          key: 'money', label: '재물',
          diagnosis: '재성이 들어와 수입원이 넓어지고 관성과 겹쳐 정산·계약·직급으로 이어지는 소견. 다만 水가 마르기 쉬워 체력이 먼저 소모됩니다.',
          prescription: '수입원별 통장을 분리하고, 계약서·정산 내역은 월말에 마감 점검하세요.'
        },
        {
          key: 'work', label: '일 · 이직',
          diagnosis: '재관 구조로 이직·승진·계약에 유리한 해입니다. 바쁜 일정 속에 책임이 무겁게 넘어오니 우선순위 관리가 필요합니다.',
          prescription: '상반기(4~5월)에 이직·승진 지원 1건을 집중 공략하고, 하반기에는 조건 협상에 집중하세요.'
        },
        {
          key: 'relation', label: '관계 · 건강',
          diagnosis: '水가 마르는 해라 신장·방광·수면·부종이 예민해지기 쉬운 소견. 과로와 카페인 과다를 주의하세요.',
          prescription: '물을 하루 1.5L 이상 마시고 밤 12시 전 취침을 권장합니다. 목·어깨 스트레칭을 하루 2회 5분 하세요.'
        }
      ],
      halves: {
        h1: '2~3월 木을 만나 아이디어가 새로 열리고, 4~5월 火·土 재관이 상승해 이직·계약에 좋습니다. 6월 과열·소모는 주의하세요.',
        h2: '8~10월 金 인성으로 문서·자격·휴식에 적합하고, 11~12월 水 비겁으로 동료·협업과 체력 회복을 챙기세요.'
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
      title = GROUP_LABEL[group] + ' 기운 유입';
      var goodText = {
        '비겁': '동료·협업과 경쟁이 함께 오는 달. 협업 제안과 인맥 정리가 이득입니다.',
        '식상': '표현·지원서·결과물 발행에 좋은 달. 미뤄 둔 글·포트폴리오를 내보내세요.',
        '재성': '수입·계약·정산의 창이 열리는 달. 조건 협상과 결제 마무리를 잡으세요.',
        '관성': '책임·면접·시험처럼 나를 증명하는 자리에 유리한 달입니다.',
        '인성': '공부·자격·문서에 기운이 모이는 달. 시험·지원 준비를 밀어붙이기 좋습니다.'
      };
      text = goodText[group];
      if (liuhe) text += ' 일지와 합(合)이 들어 관계·계약에 도움이 됩니다.';
    } else if (score <= -1) {
      tone = 'caution'; tag = '주의';
      title = '과열·소모 주의';
      text = '관성·과열이 겹쳐 소모가 큰 달. 큰 계약·충동 결제·감정적 연락은 24시간 보류하고 체력을 먼저 챙기세요.';
      if (clash) text += ' 일지와 충(沖)이 있어 일정 변경에 대비해 여유 시간을 20% 남겨 두세요.';
    } else {
      tone = 'neutral'; tag = '유지';
      title = '유지·정돈';
      text = '기복이 적은 달. 새 일을 벌이기보다 하던 일을 마무리하고 기록을 정리하세요.';
      if (clash) text += ' 일지와 충(沖)이 있어 이동·변경이 생기기 쉬우니 확인을 두 번 하세요.';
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
        why: '결핍된 ' + elText(el) + ' 기운을 1년 내내 보충하는 색. 옷·소품·화면 배경 중 한 곳에 상시 적용을 권장합니다.',
        canvasMain: color.name + '  ' + color.hex
      },
      {
        no: '02', key: 'number', label: '용법·용량 (숫자·방위)',
        main: num + ' · ' + dir, swatch: null, sub: '',
        why: elText(el) + ' 수리 ' + info.nums.join('·') + ' 중 2027년 대표 수는 ' + num + '. ' + dir + ' 방위를 향한 착석·보행을 1일 1회 권장합니다.',
        canvasMain: num + ' · ' + dir
      },
      {
        no: '03', key: 'food', label: '복약 지도 (음식·차)',
        main: food.food + ' · ' + food.tea, swatch: null, sub: '',
        why: elText(el) + ' 기운을 보충하는 연간 1끼·1잔 처방입니다. 주 2~3회 복용을 권장합니다.',
        canvasMain: food.food + ' · ' + food.tea
      },
      {
        no: '04', key: 'habit', label: '복약 지도 (연간 습관)',
        main: habit, swatch: null, sub: '',
        why: '결핍된 ' + elText(el) + ' 기운을 매일 보충하는 행동 처방. 1일 1회, 2027년 내내 유지하세요.',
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
      : '원국과 未 사이에 뚜렷한 합·충 없이 담백하게 흐르는 소견입니다.';

    var relationText =
      '2027 丁未는 천간 丁(火)이 일간 ' + natal.dayMaster.label + '에 ' + tS + '(' + GOD_MEANING[tS] + '), ' +
      '지지 未(土)가 ' + tB + '(' + GOD_MEANING[tB] + ')로 들어오는 해입니다. ' +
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
      if (note.good.length) s += ' 이 구간의 권장 달은 ' + note.good.join(', ') + '입니다.';
      if (note.caution.length) s += ' ' + note.caution.join(', ') + '은 주의 달로 용량을 줄이세요.';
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
      '2027 정미년(丁未) 신년사주 소견서 🔮\n' +
      '올해의 진단: ' + report.keyword + '\n' +
      '구조: ' + report.structure + ' · 일간 ' + report.yearLabel + '\n' +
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
