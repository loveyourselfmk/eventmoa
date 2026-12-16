/*
 * 사주 개운 처방전 — 처방전 PNG 카드 생성 (HTML5 Canvas)
 * 화이트 + 블랙 모노톤, 1px(고해상도 2px) 선, 1080×1350 (SNS 4:5)
 * globalThis.SajuRx.Card.render(model) → canvas
 * globalThis.SajuRx.Card.exportPNG(model) → Promise<{blob, filename}>
 */
(function (root) {
  'use strict';

  var W = 1080;
  var H = 1350;
  var PAD = 72;
  var INK = '#111111';
  var PAPER = '#FFFFFF';
  var INK_2 = '#3b3b3b';
  var MUTED = '#666666';
  var SOFT = '#555555';
  var FAINT = '#8a8a8a';
  var LW = 2;

  var STACK = 'Pretendard, "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif';
  var MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

  function f(weight, size) {
    return weight + ' ' + size + 'px ' + STACK;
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

    // 배경
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, W, H);

    var y = PAD;

    /* 1. 헤더 */
    txt('오늘의 사주 개운 처방전', x0, y, f(600, 21), INK, 'left');
    txt(rx.rxNo, x1, y + 1, f(500, 22).replace(STACK, MONO), SOFT, 'right');
    y += 46;
    hr(y);
    y += 30;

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
    y += 66;

    // 날짜 + 수진자 (이름 미입력 시 '익명') — 생년월일·출생 시각은 표시하지 않는다
    txt(rx.dateDot + ' ' + rx.weekdayKo + '  ·  수진자 ' + (name || '익명'), x0, y, f(500, 26), SOFT, 'left');
    y += 40;

    // 사주 기운 요약 — 일주·일간·부족 오행만 (년·월·시주 나열 금지)
    txt('일주 ' + (natal.dayPillarHanja || '') + '  ·  일간 ' + natal.dayMaster.label + '  ·  부족 ' + rx.lackText, x0, y, f(500, 19), FAINT, 'left');
    y += 36;
    hr(y);
    y += 28;

    /* 3. 오늘의 컨디션 */
    txt('오늘의 컨디션', x0, y, f(700, 17), MUTED, 'left');
    y += 28;

    ctx.font = f(700, 34);
    var condLines = wrapLines(ctx, rx.condition, cw, 3);
    txt(condLines[0] || '', x0, y, f(700, 34), INK, 'left');
    for (var ci = 1; ci < condLines.length; ci++) {
      txt(condLines[ci], x0, y + ci * 46, f(700, 34), INK, 'left');
    }
    y += condLines.length * 46 + 6;

    ctx.font = f(400, 21);
    var flowLines = wrapLines(ctx, rx.flowLine, cw, 2);
    for (var fi = 0; fi < flowLines.length; fi++) {
      txt(flowLines[fi], x0, y + fi * 31, f(400, 21), '#5a5a5a', 'left');
    }
    y += flowLines.length * 31 + 14;

    /* 4. 오늘의 럭키 아이템 (블랙 박스) */
    var luckyH = 152;
    box(x0, y, cw, luckyH, INK, null);
    txt('오늘의 럭키 아이템', x0 + 30, y + 22, f(600, 17), '#bdbdbd', 'left');
    txt('LUCKY ITEM', x1 - 30, y + 23, f(500, 15).replace(STACK, MONO), '#8a8a8a', 'right');
    ctx.font = f(800, 50);
    var luckyText = rx.luckyItem;
    while (ctx.measureText(luckyText).width > cw - 60 && luckyText.length > 1) {
      luckyText = luckyText.slice(0, -1);
    }
    if (luckyText !== rx.luckyItem) luckyText = luckyText.slice(0, -1) + '…';
    txt(luckyText, x0 + 30, y + 54, f(800, 50), PAPER, 'left');
    txt(rx.luckyItemSub, x0 + 30, y + 114, f(400, 18), '#bdbdbd', 'left');
    y += luckyH + 28;

    /* 5. 피할 것 / 밀어붙일 것 */
    hr(y);
    y += 22;
    var midX = x0 + Math.round(cw / 2);
    var colGap = 26;
    var colW = midX - colGap - x0;

    txt('오늘 피할 것', x0, y, f(700, 17), MUTED, 'left');
    txt('오늘 밀어붙일 것', midX + colGap, y, f(700, 17), MUTED, 'left');
    y += 30;

    function drawBullets(items, bx, bw, startY) {
      var cy = startY;
      for (var i = 0; i < items.length; i++) {
        // 대시
        ctx.strokeStyle = INK;
        ctx.lineWidth = LW;
        ctx.beginPath();
        ctx.moveTo(bx, cy + 17);
        ctx.lineTo(bx + 13, cy + 17);
        ctx.stroke();
        ctx.font = f(600, 23);
        var lines = wrapLines(ctx, items[i], bw - 24, 1);
        txt(lines[0] || '', bx + 24, cy, f(600, 23), INK, 'left');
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

    y = doEnd + 12;
    hr(y);
    y += 26;

    /* 6. 오늘의 처방 5 */
    txt('오늘의 처방 5', x0, y, f(800, 30), INK, 'left');
    y += 46;

    var labelX = x0 + 48;
    var valueX = x0 + 214;
    var valueW = x1 - valueX;

    for (var ri = 0; ri < rx.prescriptions.length; ri++) {
      var p = rx.prescriptions[ri];
      var rowTop = y;
      txt(p.no, x0, rowTop + 3, f(500, 18).replace(STACK, MONO), FAINT, 'left');
      txt(p.label, labelX, rowTop + 1, f(600, 19), MUTED, 'left');

      if (p.swatch) {
        box(valueX, rowTop + 2, 24, 24, p.swatch, INK);
        txt(p.main + '  ' + p.sub, valueX + 36, rowTop, f(700, 24), INK, 'left');
        y = rowTop + 36;
      } else if (p.key === 'item') {
        ctx.font = f(700, 24);
        var mainLines = wrapLines(ctx, p.main, valueW, 1);
        txt(mainLines[0] || '', valueX, rowTop, f(700, 24), INK, 'left');
        ctx.font = f(400, 19);
        var whyLines = wrapLines(ctx, p.why, valueW, 1);
        txt(whyLines[0] || '', valueX, rowTop + 32, f(400, 19), MUTED, 'left');
        y = rowTop + 32 + 28;
      } else {
        ctx.font = f(700, 24);
        var lines = wrapLines(ctx, p.main, valueW, 1);
        txt(lines[0] || '', valueX, rowTop, f(700, 24), INK, 'left');
        y = rowTop + 36;
      }
      if (ri < rx.prescriptions.length - 1) y += 14;
    }

    y += 14;
    hr(y);

    // 2027 정미년 한 줄
    if (y + 70 < H - PAD - 60) {
      txt('2027 정미년(丁未) 미리 보기', x0, y + 22, f(600, 15), FAINT, 'left');
      txt(rx.year2027.tag + ' · ' + rx.year2027.summary, x0, y + 45, f(500, 19), SOFT, 'left');
    }

    /* 7. 푸터 (아래 고정) */
    var footY = H - PAD - 22;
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
    filenameFor: filenameFor,
    render: render,
    exportPNG: exportPNG,
    download: download
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
