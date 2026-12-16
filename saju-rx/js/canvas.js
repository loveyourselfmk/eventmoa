/*
 * 사주 개운 처방전 — 처방전 PNG 카드 생성 (HTML5 Canvas)
 * 화이트 + 블랙 모노톤, 1px(고해상도 2px) 선, 1080×1350 (SNS 4:5)
 * globalThis.SajuRx.Card.render(model) → canvas
 * globalThis.SajuRx.Card.exportPNG(model) → Promise<{blob, filename}>
 */
(function (root) {
  'use strict';

  var Man = root.SajuRx && root.SajuRx.Man;
  var ELEMENT_ORDER = (Man && Man.ELEMENT_ORDER) || ['木', '火', '土', '金', '水'];
  // 오행 5색 포인트 — 웹 CSS와 같은 값 (manseryeok.js ELEMENT_COLOR 기준, 없으면 아래 기본값)
  var ELEMENT_COLOR = (Man && Man.ELEMENT_COLOR) || {
    木: '#2E6F40', 火: '#C84B31', 土: '#B88228', 金: '#6E737B', 水: '#1D4E89'
  };

  var W = 1080;
  var H = 1350;
  var PAD = 76;
  // 둥근 모서리 크롭에 테두리·등록 마크가 잘리지 않도록 바깥 여백 확보
  var FRAME_OUT = 46;               // 바깥 2px 테두리 중심선 (바깥 여백 44px)
  var FRAME_IN = FRAME_OUT + 10;    // 안쪽 1px 테두리 중심선
  var CROSS_IN = 26;                // 모서리 등록 마크(+) 중심
  var INK = '#111111';
  var PAPER = '#FFFFFF';
  var INK_2 = '#3b3b3b';
  var MUTED = '#666666';
  var SOFT = '#555555';
  var FAINT = '#8a8a8a';
  // 인주색 — 開運處方 도장 테두리·한자만. `처방 발행` 글자는 기존 회색(FAINT) 유지
  var STAMP_INK = '#B8332A';
  // 하단 서명란 도장 한 변 — 푸터 주소 줄과 충분히 떨어지도록 66 → 52
  var STAMP_SIZE = 58;
  var LW = 2;

  var STACK = 'Pretendard, "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif';
  var MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  var SERIF = '"Nanum Myeongjo", "Noto Serif KR", Batang, "AppleMyungjo", "Gungsuh", Georgia, serif';

  function f(weight, size) {
    return weight + ' ' + size + 'px ' + STACK;
  }

  function elColor(el) {
    return ELEMENT_COLOR[el] || INK;
  }

  /*
   * 처방 번호용 장식 바코드 — 번호 문자열에서 결정적으로 검정 줄무늬 폭을 만든다.
   * (스캔용이 아닌 시각 디테일. 웹 SVG·Canvas PNG가 같은 패턴을 쓴다.)
   * 반환: { total: 전체 폭(단위), bars: [{x, w}, ...] (검정 막대만) }
   */
  function barcodePattern(code) {
    var s = String(code == null ? '' : code);
    var bars = [];
    var x = 0;
    var i, m;
    function mul32(v, k) {
      if (Math.imul) return Math.imul(v, k) >>> 0;
      return ((v & 0xffff) * k + (((v >>> 16) * k) & 0xffff) * 65536) >>> 0;
    }
    var h = 0x811c9dc5;
    // 시작 가드: 굵은 검정 2 · 흰 1 · 검정 1
    bars.push({ x: x, w: 2 }); x += 3;
    bars.push({ x: x, w: 1 }); x += 2;
    for (i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = mul32(h, 0x01000193);
      for (m = 0; m < 4; m++) {
        var w = 1 + ((h >>> (m * 3)) % 3);
        if (m % 2 === 0) bars.push({ x: x, w: w });
        x += w;
      }
    }
    // 끝 가드: 검정 1 · 흰 1 · 굵은 검정 2
    bars.push({ x: x, w: 1 }); x += 2;
    bars.push({ x: x, w: 2 }); x += 2;
    return { total: x, bars: bars };
  }

  function wrapLines(ctx, text, maxWidth, maxLines) {
    var words = String(text == null ? '' : text).split(/\s+/).filter(Boolean);
    var lines = [];
    var cur = '';

    function pushWord(word) {
      if (!cur) {
        if (ctx.measureText(word).width <= maxWidth) {
          cur = word;
          return;
        }
        var chunk = '';
        for (var i = 0; i < word.length; i++) {
          var t = chunk + word[i];
          if (ctx.measureText(t).width <= maxWidth) {
            chunk = t;
          } else {
            lines.push(chunk);
            chunk = word[i];
          }
        }
        cur = chunk;
      } else {
        var test = cur + ' ' + word;
        if (ctx.measureText(test).width <= maxWidth) {
          cur = test;
        } else {
          lines.push(cur);
          cur = '';
          pushWord(word);
        }
      }
    }

    words.forEach(pushWord);
    if (cur) lines.push(cur);
    if (maxLines && lines.length > maxLines) {
      var kept = lines.slice(0, maxLines);
      var last = kept[maxLines - 1];
      while (last.length && ctx.measureText(last + '…').width > maxWidth) {
        last = last.slice(0, -1);
      }
      kept[maxLines - 1] = last + '…';
      return kept;
    }
    return lines;
  }

  /*
   * 2027 예고 설명용 줄 나누기 — 문장마다 한 줄씩 놓고,
   * 한 문장이 폭을 넘을 때만 그 문장 안에서 단어 단위로 접는다.
   * (짧은 문장이 다음 줄로 밀려 한 단어만 남는 어색한 줄바꿈을 막는다)
   */
  function sentenceLines(ctx, text, maxWidth) {
    var parts = String(text == null ? '' : text).replace(/\s+/g, ' ').trim().split('. ');
    var lines = [];
    for (var i = 0; i < parts.length; i++) {
      var s = i < parts.length - 1 ? parts[i] + '.' : parts[i];
      if (!s) continue;
      var wrapped = wrapLines(ctx, s, maxWidth, 0);
      for (var j = 0; j < wrapped.length; j++) lines.push(wrapped[j]);
    }
    return lines;
  }

  function ensureFonts() {
    if (!(typeof document !== 'undefined' && document.fonts && document.fonts.load)) {
      return Promise.resolve();
    }
    var sample = '오늘의 사주 개운 처방전 2027 정미년';
    var loads = [];
    [400, 500, 600, 700, 800].forEach(function (w) {
      try {
        loads.push(document.fonts.load(w + ' 30px Pretendard', sample));
      } catch (e) {}
    });
    return Promise.all(loads)
      .then(function () { return document.fonts.ready; })
      .catch(function () {});
  }

  function render(model) {
    var rx = model.rx;
    var natal = model.natal;
    var name = model.name || '';
    var today = rx.today;

    var canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    var ctx = canvas.getContext('2d');
    ctx.textBaseline = 'top';
    ctx.lineJoin = 'miter';

    var x0 = PAD;
    var x1 = W - PAD;
    var cw = x1 - x0;

    function txt(s, x, top, font, color, align) {
      ctx.font = font;
      ctx.fillStyle = color || INK;
      ctx.textAlign = align || 'left';
      ctx.fillText(s, x, top);
    }

    function hr(y, color) {
      ctx.strokeStyle = color || INK;
      ctx.lineWidth = LW;
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x1, y);
      ctx.stroke();
    }

    function box(x, y, w, h, fill, stroke) {
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fillRect(x, y, w, h);
      }
      if (stroke) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = LW;
        ctx.strokeRect(x + LW / 2, y + LW / 2, w - LW, h - LW);
      }
    }

    function txtCentered(s, cx, cy, font, color) {
      ctx.save();
      ctx.font = font;
      ctx.fillStyle = color || INK;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(s, cx, cy);
      ctx.restore();
    }

    /*
     * 글자의 잉크(실제로 그려지는 획) 세로 범위.
     * em 상자(textBaseline 'top'/'middle')가 아니라 실제 획의 위·아래를 재서
     * 행 안에서 위 여백과 아래 여백이 정확히 같아지도록 중앙 정렬할 때 쓴다.
     */
    function inkMetrics(s, font) {
      ctx.save();
      ctx.font = font;
      ctx.textBaseline = 'alphabetic';
      var m = ctx.measureText(s);
      ctx.restore();
      var asc = m.actualBoundingBoxAscent;
      var desc = m.actualBoundingBoxDescent;
      if (typeof asc === 'number' && typeof desc === 'number' && isFinite(asc) && isFinite(desc) && (asc + desc) > 0) {
        return { asc: asc, desc: desc, h: asc + desc };
      }
      // 아주 오래된 브라우저 폴백: 글자 크기 기준 근사
      var mm = String(font).match(/([0-9.]+)px/);
      var size = mm ? parseFloat(mm[1]) : 16;
      return { asc: size * 0.8, desc: size * 0.2, h: size };
    }

    /* 글자의 잉크 위아래 중앙이 cy에 오도록 그린다 (위 여백 == 아래 여백) */
    function txtMid(s, x, cy, font, color, align) {
      var ink = inkMetrics(s, font);
      ctx.save();
      ctx.font = font;
      ctx.fillStyle = color || INK;
      ctx.textAlign = align || 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(s, x, cy + (ink.asc - ink.desc) / 2);
      ctx.restore();
    }

    function drawBarcode(pat, bx, by, h) {
      ctx.fillStyle = INK;
      for (var i = 0; i < pat.bars.length; i++) {
        ctx.fillRect(bx + pat.bars[i].x, by, pat.bars[i].w, h);
      }
    }

    /* 이중 실선 프레임(바깥 2px + 안쪽 1px)과 네 모서리 등록 마크(+) */
    function drawFrame() {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4; // CSS 2px
      ctx.strokeRect(FRAME_OUT, FRAME_OUT, W - FRAME_OUT * 2, H - FRAME_OUT * 2);
      ctx.lineWidth = LW; // CSS 1px
      ctx.strokeRect(FRAME_IN, FRAME_IN, W - FRAME_IN * 2, H - FRAME_IN * 2);

      ctx.lineWidth = LW;
      for (var i = 0; i < 4; i++) {
        var mx = i % 2 === 0 ? CROSS_IN : W - CROSS_IN;
        var my = i < 2 ? CROSS_IN : H - CROSS_IN;
        ctx.beginPath();
        ctx.moveTo(mx - 6, my);
        ctx.lineTo(mx + 6, my);
        ctx.moveTo(mx, my - 6);
        ctx.lineTo(mx, my + 6);
        ctx.stroke();
      }
    }

    /* 절취 점선 + 좌우 반원 노치 (티켓·처방전 펀칭) */
    function tear(y) {
      ctx.save();
      ctx.strokeStyle = INK;
      ctx.lineWidth = LW;
      ctx.setLineDash([9, 7]);
      ctx.beginPath();
      ctx.moveTo(FRAME_OUT, y);
      ctx.lineTo(W - FRAME_OUT, y);
      ctx.stroke();
      ctx.setLineDash([]);

      var r = 7;
      [FRAME_OUT, W - FRAME_OUT].forEach(function (cx, idx) {
        // 프레임 선을 지우는 흰 원
        ctx.beginPath();
        ctx.arc(cx, y, 8.5, 0, Math.PI * 2);
        ctx.fillStyle = PAPER;
        ctx.fill();
        // 안쪽을 향하는 반원 아크
        ctx.beginPath();
        if (idx === 0) ctx.arc(cx, y, r, -Math.PI / 2, Math.PI / 2);
        else ctx.arc(cx, y, r, Math.PI / 2, Math.PI * 1.5);
        ctx.lineWidth = LW;
        ctx.strokeStyle = INK;
        ctx.stroke();
      });
      ctx.restore();
    }

    /* 하단 서명란 도장 — 작은 사각 도장 開運處方 */
    function drawStamp(cx, cy) {
      var size = STAMP_SIZE;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-4 * Math.PI / 180);
      ctx.fillStyle = PAPER;
      ctx.fillRect(-size / 2, -size / 2, size, size);
      ctx.strokeStyle = STAMP_INK;
      ctx.lineWidth = LW;
      ctx.strokeRect(-size / 2 + 1, -size / 2 + 1, size - 2, size - 2);
      var chars = ['開', '運', '處', '方'];
      var cell = size / 2;
      for (var i = 0; i < 4; i++) {
        var gx = -size / 2 + (i % 2) * cell + cell / 2;
        var gy = -size / 2 + Math.floor(i / 2) * cell + cell / 2;
        txtCentered(chars[i], gx, gy + 1, '700 19px ' + SERIF, STAMP_INK);
      }
      ctx.restore();
    }

    // 배경
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, W, H);

    var y = PAD;

    // 처방전 종이 테두리
    drawFrame();

    /* 1. 헤더 — `처방` 1px 박스 스탬프 + 처방 번호·바코드 */
    var markW = 56;
    var markH = 36;
    box(x0, y - 3, markW, markH, null, INK);
    txtCentered('처방', x0 + markW / 2, y - 3 + markH / 2 + 1, f(800, 17), INK);
    txt('오늘의 사주 개운 처방전', x0 + markW + 14, y + 6, f(600, 21), INK, 'left');

    var noFont = f(500, 22).replace(STACK, MONO);
    var pat = barcodePattern(rx.rxNo);
    var barH = 22;
    var barX = x1 - pat.total;
    drawBarcode(pat, barX, y, barH);
    txt(rx.rxNo, barX - 16, y + 1, noFont, SOFT, 'right');
    y += 46;
    hr(y);
    y += 26;

    /* 2. 히어로 — 오늘의 일진 */
    var dayBig = today.day.ko + '(' + today.day.hanja + ')일';
    txt(dayBig, x0, y, f(800, 62), INK, 'left');
    ctx.font = f(800, 62);
    var bigW = ctx.measureText(dayBig).width;

    // 상태 박스 (오른쪽 정렬)
    ctx.font = f(700, 24);
    var stateText = rx.stateLabel + ' · ' + rx.stateShort;
    var stateW = Math.ceil(ctx.measureText(stateText).width) + 44;
    var stateX = x1 - stateW;
    if (stateX < x0 + bigW + 20) {
      // 좁으면 상태 박스를 다음 줄로
      y += 78;
      stateX = x1 - stateW;
    }
    var stateY = stateX < x0 + bigW + 20 ? y : y + 4;
    box(stateX, stateY, stateW, 56, PAPER, INK);
    txt(stateText, stateX + 22, stateY + 15, f(700, 24), INK, 'left');
    y += 76;

    // 날짜 + 이름 (이름 미입력 시 '익명') — 생년월일·출생 시각은 표시하지 않는다
    txt(rx.dateDot + ' ' + rx.weekdayKo + '  ·  이름 ' + (name || '익명'), x0, y, f(500, 26), SOFT, 'left');
    y += 38;

    // 사주 기운 요약 — 일주·일간·부족 오행만 (년·월·시주 나열 금지)
    var sumPrefix = '일주 ' + (natal.dayPillarHanja || '') + '  ·  기본 기운 ' + natal.dayMaster.label + '  ·  부족 ';
    txt(sumPrefix, x0, y, f(500, 19), FAINT, 'left');
    ctx.font = f(500, 19);
    txt(rx.lackText, x0 + ctx.measureText(sumPrefix).width, y, f(700, 19), elColor(natal.lacking), 'left');
    y += 24;

    /* 오행 비율 막대 — 오행 5색 포인트 (웹 화면과 같은 배색·같은 순서) */
    var barTop = y;
    var barH = 12;
    var elInnerX = x0 + LW;
    var elInnerW = cw - LW * 2;
    var elCursor = elInnerX;
    for (var ei = 0; ei < ELEMENT_ORDER.length; ei++) {
      var elKey = ELEMENT_ORDER[ei];
      var elPct = natal.percents[elKey] || 0;
      if (!elPct) continue;
      var segW = Math.round(elInnerW * elPct / 100);
      if (elCursor + segW > elInnerX + elInnerW) segW = elInnerX + elInnerW - elCursor;
      if (segW > 3) box(elCursor, barTop + LW, segW - 3, barH - LW * 2, elColor(elKey), null);
      elCursor += segW;
    }
    box(x0, barTop, cw, barH, null, INK);
    y += barH + 14;

    // 범례 — 5색 도트 + 오행 이름·개수·비율, 결핍 오행은 해당 색으로 강조
    var legendFont = f(500, 16);
    var elLX = x0;
    var elDot = 10;
    for (var li = 0; li < ELEMENT_ORDER.length; li++) {
      var lEl = ELEMENT_ORDER[li];
      var lLack = lEl === natal.lacking;
      var lLabel = lEl + ' ' + natal.counts[lEl] + ' · ' + natal.percents[lEl] + '%';
      var lFont = lLack ? f(800, 16) : legendFont;
      ctx.fillStyle = elColor(lEl);
      ctx.fillRect(elLX, y + 1, elDot, elDot);
      txt(lLabel, elLX + elDot + 6, y - 1, lFont, lLack ? elColor(lEl) : SOFT, 'left');
      ctx.font = lFont;
      elLX += elDot + 6 + Math.ceil(ctx.measureText(lLabel).width) + 20;
    }
    y += 24;
    tear(y);
    y += 16;

    /* 3. 임상 소견 */
    txt('임상 소견', x0, y, f(700, 17), MUTED, 'left');
    y += 28;

    ctx.font = f(700, 34);
    var condLines = wrapLines(ctx, rx.condition, cw, 3);
    txt(condLines[0] || '', x0, y, f(700, 34), INK, 'left');
    for (var ci = 1; ci < condLines.length; ci++) {
      txt(condLines[ci], x0, y + ci * 46, f(700, 34), INK, 'left');
    }
    y += condLines.length * 46 + 4;

    ctx.font = f(400, 21);
    var flowLines = wrapLines(ctx, rx.flowLine, cw, 2);
    for (var fi = 0; fi < flowLines.length; fi++) {
      txt(flowLines[fi], x0, y + fi * 31, f(400, 21), '#5a5a5a', 'left');
    }
    y += flowLines.length * 31 + 10;

    /* 4. 처방(개운템) (블랙 박스) */
    var luckyH = 142;
    box(x0, y, cw, luckyH, INK, null);
    txt('처방(개운템)', x0 + 30, y + 22, f(600, 17), '#bdbdbd', 'left');
    txt('PRESCRIPTION', x1 - 30, y + 23, f(500, 15).replace(STACK, MONO), '#8a8a8a', 'right');
    ctx.font = f(800, 50);
    var luckyText = rx.luckyItem;
    while (ctx.measureText(luckyText).width > cw - 60 && luckyText.length > 1) {
      luckyText = luckyText.slice(0, -1);
    }
    if (luckyText !== rx.luckyItem) luckyText = luckyText.slice(0, -1) + '…';
    txt(luckyText, x0 + 30, y + 54, f(800, 50), PAPER, 'left');
    txt(rx.luckyItemSub, x0 + 30, y + 114, f(400, 18), '#bdbdbd', 'left');
    y += luckyH + 18;

    /* 5. 피할 것 / 밀어붙일 것 */
    hr(y);
    y += 20;
    var midX = x0 + Math.round(cw / 2);
    var colGap = 26;
    var colW = midX - colGap - x0;

    txt('금기사항', x0, y, f(700, 17), MUTED, 'left');
    txt('복약 지도', midX + colGap, y, f(700, 17), MUTED, 'left');
    y += 28;

    function drawBullets(items, bx, bw, startY) {
      var cy = startY;
      for (var i = 0; i < items.length; i++) {
        var bulletFont = f(600, 23);
        ctx.font = bulletFont;
        var lines = wrapLines(ctx, items[i], bw - 24, 1);
        var lineText = lines[0] || '';
        // 글자 잉크의 세로 중앙 = 대시의 세로 중앙 (텍스트 바닥에 처지지 않는다)
        var midY = cy + 10;
        ctx.strokeStyle = INK;
        ctx.lineWidth = LW;
        ctx.beginPath();
        ctx.moveTo(bx, midY);
        ctx.lineTo(bx + 13, midY);
        ctx.stroke();
        txtMid(lineText, bx + 24, midY, bulletFont, INK, 'left');
        cy += 35;
      }
      return cy;
    }

    var leftEnd = drawBullets(rx.avoid, x0, colW, y);
    var rightEnd = drawBullets(rx.push, midX + colGap, colW, y);
    var doEnd = Math.max(leftEnd, rightEnd);

    ctx.strokeStyle = INK;
    ctx.lineWidth = LW;
    ctx.beginPath();
    ctx.moveTo(midX, y - 26);
    ctx.lineTo(midX, doEnd - 4);
    ctx.stroke();

    y = doEnd + 8;
    hr(y);
    y += 20;

    /* 6. 오늘의 처방 5 — 라벨 칸 회색 바탕의 처방전 표 */
    var TITLE_FONT = f(800, 30);
    var titleInk = inkMetrics('오늘의 처방 5', TITLE_FONT);
    // 제목 잉크 하단~표 상단, 표 하단~절취 점선 사이 공백을 같은 값으로 맞춘다
    var TABLE_GAP = 16;
    // y는 제목 잉크의 상단 기준 — 잉크 중앙이 y + h/2에 오게 그린다
    txtMid('오늘의 처방 5', x0, y + titleInk.h / 2, TITLE_FONT, INK, 'left');

    var TABLE_BG = '#F4F4F6';
    var TABLE_LINE = '#D4D4D8';
    var TABLE_HAIR = '#DCDCE0';
    var CELL_PAD_L = 20;
    var CELL_PAD_R = 24;
    var NUM_COL = 24;       // 01~05 번호 자리
    var NUM_GAP = 14;
    var VAL_PAD_L = 30;     // 라벨 열과 값 열 사이 안쪽 여백
    var VAL_PAD_R = 24;

    // 가장 긴 라벨 기준으로 라벨 열 너비를 잡아 라벨과 값이 붙지 않게 한다
    ctx.font = f(600, 19);
    var labelMaxW = 0;
    for (var lmi = 0; lmi < rx.prescriptions.length; lmi++) {
      var lw = ctx.measureText(rx.prescriptions[lmi].label).width;
      if (lw > labelMaxW) labelMaxW = lw;
    }
    var labelColW = Math.ceil((CELL_PAD_L + NUM_COL + NUM_GAP + labelMaxW + CELL_PAD_R) / 2) * 2;
    var colX = x0 + labelColW;
    var labelTextX = x0 + CELL_PAD_L + NUM_COL + NUM_GAP;
    var valueX = colX + VAL_PAD_L;
    var valueW = x1 - VAL_PAD_R - valueX;

    var ROW_H = 42;
    var ITEM_ROW_H = 70;
    var ITEM_LINE_GAP = 8;   // 05 행 제목 잉크와 설명 잉크 사이 간격
    var tableTop = y + titleInk.h + TABLE_GAP;
    var rowHeights = [];
    var tableH = 0;
    for (var thi = 0; thi < rx.prescriptions.length; thi++) {
      var rh = rx.prescriptions[thi].key === 'item' ? ITEM_ROW_H : ROW_H;
      rowHeights.push(rh);
      tableH += rh;
    }
    var tableBottom = tableTop + tableH;

    // 왼쪽 라벨 칸 연회색 바탕
    ctx.fillStyle = TABLE_BG;
    ctx.fillRect(x0, tableTop, labelColW, tableH);

    // 행 구분선
    ctx.strokeStyle = TABLE_HAIR;
    ctx.lineWidth = LW;
    var lineY = tableTop;
    for (var sri = 0; sri < rowHeights.length - 1; sri++) {
      lineY += rowHeights[sri];
      ctx.beginPath();
      ctx.moveTo(x0, lineY);
      ctx.lineTo(x1, lineY);
      ctx.stroke();
    }

    // 열 구분선 + 외곽 1px 표 테두리
    ctx.strokeStyle = TABLE_LINE;
    ctx.beginPath();
    ctx.moveTo(colX, tableTop);
    ctx.lineTo(colX, tableBottom);
    ctx.stroke();
    ctx.strokeRect(x0 + LW / 2, tableTop + LW / 2, cw - LW, tableH - LW);

    // 행 내용 — 번호·라벨·값 모두 잉크 기준 세로 중앙 정렬 (위 여백 == 아래 여백)
    var rowTop = tableTop;
    var NO_FONT = f(500, 18).replace(STACK, MONO);
    var LABEL_FONT = f(600, 19);
    var VALUE_FONT = f(700, 24);
    var WHY_FONT = f(400, 19);
    for (var ri = 0; ri < rx.prescriptions.length; ri++) {
      var p = rx.prescriptions[ri];
      var rowH = rowHeights[ri];
      var rowMid = rowTop + rowH / 2;

      txtMid(p.no, x0 + CELL_PAD_L, rowMid, NO_FONT, FAINT, 'left');
      txtMid(p.label, labelTextX, rowMid, LABEL_FONT, MUTED, 'left');

      if (p.swatch) {
        // 스와치 네모의 세로 중앙 = 옆 텍스트 잉크의 세로 중앙
        box(valueX, rowMid - 12, 24, 24, p.swatch, INK);
        txtMid(p.main + '  ' + p.sub, valueX + 36, rowMid, VALUE_FONT, INK, 'left');
      } else if (p.key === 'item') {
        ctx.font = VALUE_FONT;
        var mainLines = wrapLines(ctx, p.main, valueW, 1);
        ctx.font = WHY_FONT;
        var whyLines = wrapLines(ctx, p.why, valueW, 1);
        var itemMain = mainLines[0] || '';
        var itemWhy = whyLines[0] || '';
        var mainInk = inkMetrics(itemMain, VALUE_FONT);
        var whyInk = inkMetrics(itemWhy, WHY_FONT);
        // 제목+설명 묶음 전체의 높이를 재서 행 세로 중앙에 놓는다
        var blockH = mainInk.h + ITEM_LINE_GAP + whyInk.h;
        var blockTop = rowTop + (rowH - blockH) / 2;
        txtMid(itemMain, valueX, blockTop + mainInk.h / 2, VALUE_FONT, INK, 'left');
        txtMid(itemWhy, valueX, blockTop + mainInk.h + ITEM_LINE_GAP + whyInk.h / 2, WHY_FONT, MUTED, 'left');
      } else {
        ctx.font = VALUE_FONT;
        var lines = wrapLines(ctx, p.main, valueW, 1);
        txtMid(lines[0] || '', valueX, rowMid, VALUE_FONT, INK, 'left');
      }
      rowTop += rowH;
    }

    // 표 테두리 바깥 하단 ~ 절취 점선 위 사이 공백도 TABLE_GAP과 같게 (점선 LW/2 보정)
    y = tableBottom + TABLE_GAP + LW / 2;
    tear(y);

    // 푸터는 카드 아래 고정 — 2027 예고 블록이 어디까지 내려갈 수 있는지 먼저 잡아 둔다
    var footY = H - PAD - 13;
    var footInkTop = footY + 3;                        // 17px 모노 글자의 실제 잉크 시작

    /* 2027 정미년 예고 — 절취 점선 아래 왼쪽 영역에 원래 예고 설명 전문을 그대로 담는다.
     * 오행 개수·비율 같은 계산 문구는 넣지 않고, 오른쪽 `처방 발행`·開運處方 도장 자리는 비워 둔다.
     */
    var YR_LABEL_FONT = f(600, 15);
    var YR_TAG_FONT = f(700, 19);
    var YR_TEXT_FONT = f(400, 17);
    var YR_LABEL_TOP = y + 17;
    var yrGapLabel = 23;   // 라벨 → 요약 줄
    var yrGapText = 31;    // 요약 줄 → 설명 첫 줄
    var yrLineH = 22;
    // `처방 발행`(x1 - STAMP_SIZE - 18 오른쪽 정렬)과 도장 왼쪽을 침범하지 않는 폭
    var yrW = x1 - STAMP_SIZE - 120 - x0;

    ctx.font = YR_TAG_FONT;
    var yrTagLine = (wrapLines(ctx, rx.year2027.tag, yrW, 1)[0]) || '';
    ctx.font = YR_TEXT_FONT;
    var yrLines = sentenceLines(ctx, rx.year2027.text, yrW);

    // 세로 여백 — 기본은 넉넉하게, 임상 소견 2줄·흐름 2줄인 긴 날에만 간격을 조인다.
    // (문장과 글자 크기는 그대로 두고 여백·행간만 줄여 푸터 주소 줄과 겹치지 않게 한다)
    function yrNeed(gapLabel, gapText, lineH) {
      return gapLabel + gapText + (yrLines.length - 1) * lineH + 17;
    }
    if (YR_LABEL_TOP + yrNeed(yrGapLabel, yrGapText, yrLineH) > footInkTop - 12) {
      yrGapLabel = 17;
      yrGapText = 21;
      yrLineH = 21;
    }
    while (yrLineH > 18 && YR_LABEL_TOP + yrNeed(yrGapLabel, yrGapText, yrLineH) > footInkTop - 8) {
      yrLineH -= 1;
    }

    var yrTagTop = YR_LABEL_TOP + yrGapLabel;
    var yrTextTop = yrTagTop + yrGapText;
    txt('2027 정미년(丁未) 연간 소견서 예고', x0, YR_LABEL_TOP, YR_LABEL_FONT, FAINT, 'left');
    txt(yrTagLine, x0, yrTagTop, YR_TAG_FONT, INK, 'left');
    for (var yi = 0; yi < yrLines.length; yi++) {
      txt(yrLines[yi], x0, yrTextTop + yi * yrLineH, YR_TEXT_FONT, SOFT, 'left');
    }

    /* 7. 하단 서명란 도장(開運處方) + 푸터 */
    // 도장은 절취 점선과 푸터 잉크 상단의 정중앙에 놓는다.
    // 위아래 여백이 같아지고, 본문이 길어도 주소 줄 위로 최소 34px은 띄워진다.
    var stampCy = Math.min((y + footInkTop) / 2, footInkTop - 34 - STAMP_SIZE / 2 - 3);
    drawStamp(x1 - STAMP_SIZE / 2, stampCy);
    txt('처방 발행', x1 - STAMP_SIZE - 18, stampCy - 10, f(600, 15), FAINT, 'right');
    var footText = '재미·참고용 명리학 풀이';
    txt(footText, x0, footY, f(500, 18), MUTED, 'left');
    txt('eventmoa.pe.kr/saju-rx', x1, footY + 1, f(500, 17).replace(STACK, MONO), FAINT, 'right');

    return canvas;
  }

  function filenameFor(rx) {
    return '사주개운처방전_' + rx.dateISO + '.png';
  }

  function exportPNG(model) {
    return ensureFonts()
      .then(function () { return render(model); })
      .then(function (canvas) {
        return new Promise(function (resolve, reject) {
          var filename = filenameFor(model.rx);
          if (canvas.toBlob) {
            canvas.toBlob(function (blob) {
              if (blob) resolve({ blob: blob, filename: filename, canvas: canvas });
              else reject(new Error('TO_BLOB_FAILED'));
            }, 'image/png');
          } else {
            resolve({ blob: null, dataUrl: canvas.toDataURL('image/png'), filename: filename, canvas: canvas });
          }
        });
      });
  }

  function download(model) {
    return exportPNG(model).then(function (out) {
      var url;
      var revoke = false;
      if (out.blob) {
        if (typeof URL !== 'undefined' && URL.createObjectURL) {
          url = URL.createObjectURL(out.blob);
          revoke = true;
        } else if (typeof FileReader !== 'undefined') {
          // 아주 오래된 브라우저 fallback
          url = out.canvas.toDataURL('image/png');
        }
      } else {
        url = out.dataUrl;
      }
      var a = document.createElement('a');
      a.href = url;
      a.download = out.filename;
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      if (revoke) {
        setTimeout(function () { URL.revokeObjectURL(url); }, 15000);
      }
      return out.filename;
    });
  }

  root.SajuRx = root.SajuRx || {};
  root.SajuRx.Card = {
    W: W,
    H: H,
    barcodePattern: barcodePattern,
    filenameFor: filenameFor,
    render: render,
    exportPNG: exportPNG,
    download: download
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
