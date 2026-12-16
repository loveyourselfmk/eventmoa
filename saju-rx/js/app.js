/*
 * 사주 개운 처방전 — 화면 조립·이벤트·localStorage
 */
(function () {
  'use strict';

  var Man = window.SajuRx.Man;
  var Rx = window.SajuRx.Rx;
  var Year = window.SajuRx.Year2027;
  var Card = window.SajuRx.Card;

  var STORE_KEY = 'sajuRx.profile.v1';
  var SITE_URL = 'https://eventmoa.pe.kr/saju-rx/';

  var viewForm = document.getElementById('view-form');
  var viewResult = document.getElementById('view-result');
  var viewYear = document.getElementById('view-year2027');
  var btnEdit = document.getElementById('btn-edit');
  var btnCancel = document.getElementById('btn-cancel-edit');
  var form = document.getElementById('birth-form');
  var inputName = document.getElementById('f-name');
  var inputDate = document.getElementById('f-date');
  var inputTime = document.getElementById('f-time');
  var errDate = document.getElementById('err-date');
  var genderWrap = document.getElementById('f-gender');
  var todayStamp = document.getElementById('today-stamp');

  var profile = loadProfile();
  var formGender = '';
  var currentModel = null;
  var currentDateKey = null;
  var currentYearReport = null;

  /* ---------- 저장 ---------- */

  function validTimeKey(key) {
    if (key === 'unknown') return true;
    for (var i = 0; i < Man.HOUR_SLOTS.length; i++) {
      if (Man.HOUR_SLOTS[i].key === key) return true;
    }
    return false;
  }

  function loadProfile() {
    try {
      var raw = window.localStorage.getItem(STORE_KEY);
      if (!raw) return null;
      var p = JSON.parse(raw);
      if (!p || !Man.parseDateString(p.birthDate)) return null;
      return {
        name: String(p.name || '').trim().slice(0, 12),
        birthDate: p.birthDate,
        timeKey: validTimeKey(p.timeKey) ? p.timeKey : 'unknown',
        gender: p.gender === 'F' || p.gender === 'M' ? p.gender : ''
      };
    } catch (e) {
      return null;
    }
  }

  function saveProfile(p) {
    try {
      window.localStorage.setItem(STORE_KEY, JSON.stringify(p));
      return true;
    } catch (e) {
      return false;
    }
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ---------- 공유 ---------- */

  // 담백한 공유 멘트 — 오늘의 결과값이 자동으로 채워진다 (Rx.shareBody / Rx.shareText)
  function shareBody(rx) {
    return Rx.shareBody(rx);
  }

  function shareFullText(rx) {
    return Rx.shareText(rx, SITE_URL);
  }

  function legacyCopy(text) {
    return new Promise(function (resolve, reject) {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.top = '-1000px';
        ta.style.left = '-1000px';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        if (ta.setSelectionRange) ta.setSelectionRange(0, ta.value.length);
        var ok = false;
        try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
        document.body.removeChild(ta);
        if (ok) resolve('execCommand');
        else reject(new Error('COPY_FAILED'));
      } catch (err) {
        reject(err);
      }
    });
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return 'clipboard'; })
        .catch(function () { return legacyCopy(text); });
    }
    return legacyCopy(text);
  }

  /* ---------- 폼 ---------- */

  function setGender(g) {
    formGender = g === 'F' || g === 'M' ? g : '';
    var segs = genderWrap.querySelectorAll('.seg');
    for (var i = 0; i < segs.length; i++) {
      var active = (segs[i].getAttribute('data-gender') || '') === formGender;
      segs[i].classList.toggle('is-active', active);
      segs[i].setAttribute('aria-checked', active ? 'true' : 'false');
    }
  }

  function fillForm(p) {
    inputName.value = p && p.name ? p.name : '';
    inputDate.value = p && p.birthDate ? p.birthDate : '';
    inputTime.value = p && validTimeKey(p.timeKey) ? p.timeKey : 'unknown';
    setGender(p ? p.gender : '');
    errDate.hidden = true;
    inputDate.removeAttribute('aria-invalid');
  }

  function showForm() {
    viewForm.hidden = false;
    viewResult.hidden = true;
    if (viewYear) viewYear.hidden = true;
    btnEdit.hidden = true;
    btnCancel.hidden = !profile;
    fillForm(profile);
    window.scrollTo(0, 0);
  }

  genderWrap.addEventListener('click', function (e) {
    var btn = e.target.closest ? e.target.closest('.seg') : null;
    if (!btn) return;
    setGender(btn.getAttribute('data-gender') || '');
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var dateStr = String(inputDate.value || '').trim();
    var parsed = Man.parseDateString(dateStr);
    if (!parsed) {
      errDate.hidden = false;
      inputDate.setAttribute('aria-invalid', 'true');
      inputDate.focus();
      return;
    }
    errDate.hidden = true;
    inputDate.removeAttribute('aria-invalid');

    var next = {
      name: String(inputName.value || '').trim().slice(0, 12),
      birthDate: dateStr,
      timeKey: validTimeKey(inputTime.value) ? inputTime.value : 'unknown',
      gender: formGender
    };
    var saved = saveProfile(next);
    profile = next;
    showResult(true);
    if (!saved) {
      var st = document.getElementById('rx-status');
      if (st) st.textContent = '브라우저 저장이 막혀 있어 이번 화면에만 처방이 보여요.';
    }
  });

  btnEdit.addEventListener('click', function () {
    showForm();
  });

  btnCancel.addEventListener('click', function () {
    if (profile) showResult(false);
    else showForm();
  });

  /* ---------- 결과 ---------- */

  // 처방 번호 아래·옆에 놓는 흑백 바코드 줄무늬 (SVG, canvas.js와 같은 패턴)
  function barcodeSvg(code) {
    var pat = Card.barcodePattern(code);
    var rects = '';
    for (var i = 0; i < pat.bars.length; i++) {
      rects += '<rect x="' + pat.bars[i].x + '" y="0" width="' + pat.bars[i].w + '" height="22" fill="#111111"/>';
    }
    return '<svg class="rx-barcode" viewBox="0 0 ' + pat.total + ' 22" width="' + pat.total + '" height="22" aria-hidden="true" focusable="false">' + rects + '</svg>';
  }

  function cutHtml() {
    return '<div class="rx-cut" aria-hidden="true"><span class="rx-notch rx-notch--l"></span><span class="rx-notch rx-notch--r"></span></div>';
  }

  /* ---------- 원국 오행 막대 (5색 포인트) ---------- */

  function elementBarsHtml(natal) {
    return Man.ELEMENT_ORDER.map(function (el) {
      var pct = natal.percents[el];
      if (!pct) return '';
      return '<span class="bar" data-el="' + el + '" style="flex:' + pct + ' 1 0" title="' + el + ' ' + pct + '%"></span>';
    }).join('');
  }

  function elementLegendHtml(natal, lackEl) {
    return Man.ELEMENT_ORDER.map(function (el) {
      var isLack = el === lackEl;
      return (
        '<span class="legend-item' + (isLack ? ' is-lack' : '') + '" data-el="' + el + '">' +
          '<i class="dot" data-el="' + el + '" aria-hidden="true"></i>' +
          '<span class="legend-name">' + el + '<em>' + Man.ELEMENT_KO[el] + '</em></span>' +
          '<b>' + natal.counts[el] + '</b> · ' + natal.percents[el] + '%' +
          (isLack ? '<em class="legend-lack">부족</em>' : '') +
        '</span>'
      );
    }).join('');
  }

  function elementsHtml(natal, lackEl, modifier) {
    var aria = '오행 비율 ' + Man.ELEMENT_ORDER.map(function (el) {
      return el + ' ' + natal.percents[el] + '%';
    }).join(', ');
    return (
      '<div class="elements' + (modifier ? ' ' + modifier : '') + '">' +
        '<div class="bars" role="img" aria-label="' + aria + '">' + elementBarsHtml(natal) + '</div>' +
        '<div class="legend">' + elementLegendHtml(natal, lackEl) + '</div>' +
      '</div>'
    );
  }

  function renderResult(model) {
    var natal = model.natal;
    var rx = model.rx;
    var today = rx.today;
    var name = model.profile.name;

    var who = name ? esc(name) : '익명';
    var dateLine = esc(rx.dateDot) + ' ' + esc(rx.weekdayKo);

    var fiveHtml = rx.prescriptions.map(function (p) {
      var swatch = p.swatch
        ? '<span class="swatch swatch--sm" style="background:' + p.swatch + '" aria-hidden="true"></span>'
        : '';
      var hex = p.sub ? '<span class="hex">' + esc(p.sub) + '</span>' : '';
      return (
        '<li>' +
          '<span class="rx-idx">' + p.no + '</span>' +
          '<div>' +
            '<p class="rx-item-label">' + p.label + '</p>' +
            '<p class="rx-item-main">' + swatch + '<span>' + esc(p.main) + '</span>' + hex + '</p>' +
            '<p class="rx-item-why">' + p.why + '</p>' +
          '</div>' +
        '</li>'
      );
    }).join('');

    var avoidHtml = rx.avoid.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('');
    var pushHtml = rx.push.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('');

    var markHtml = marksHtml();
    var html =
      '<article class="rx" aria-label="오늘의 사주 개운 처방전">' +
        markHtml +
        '<header class="rx-head">' +
          '<div class="rx-head-meta">' +
            '<div class="rx-head-id">' +
              '<span class="rx-rx" aria-hidden="true">처방</span>' +
              '<span class="rx-kicker">오늘의 사주 개운 처방전</span>' +
            '</div>' +
            '<div class="rx-head-code">' +
              '<span class="rx-no" id="rx-no">' + esc(rx.rxNo) + '</span>' +
              barcodeSvg(rx.rxNo) +
            '</div>' +
          '</div>' +
          '<div class="rx-title-row">' +
            '<div>' +
              '<h1 class="rx-day">' + today.day.ko + '(' + today.day.hanja + ')일</h1>' +
              '<p class="rx-date">' + dateLine + '</p>' +
              '<p class="rx-patient"><span class="rx-patient-label">이름</span><span class="rx-patient-name">' + who + '</span></p>' +
            '</div>' +
            '<div class="rx-state" data-state="' + rx.stateKey + '">' +
              '<span class="rx-state-label">' + rx.stateLabel + '</span>' +
              '<span class="rx-state-tag">' + rx.stateShort + '</span>' +
            '</div>' +
          '</div>' +
        '</header>' +

        cutHtml() +

        '<section class="today" aria-label="임상 소견과 처방 개운템">' +
          '<div class="today-block">' +
            '<p class="label">임상 소견</p>' +
            '<p class="condition">' + esc(rx.condition) + '</p>' +
            '<p class="flow">' + esc(rx.flowLine) + '</p>' +
          '</div>' +
          '<div class="today-lucky">' +
            '<p class="label">처방(개운템)</p>' +
            '<p class="lucky-item">' + esc(rx.luckyItem) + '</p>' +
            '<p class="lucky-sub">' + esc(rx.luckyItemSub) + '</p>' +
          '</div>' +
        '</section>' +

        '<section class="quick" aria-label="오늘의 처방 요약">' +
          '<div class="quick-cell">' +
            '<p class="label">처방 컬러 (1일 상시)</p>' +
            '<div class="color-line"><span class="swatch" style="background:' + rx.color.hex + '" aria-hidden="true"></span><span>' + esc(rx.color.name) + '</span></div>' +
            '<p class="sub mono">' + esc(rx.color.hex) + '</p>' +
          '</div>' +
          '<div class="quick-cell">' +
            '<p class="label">복약 지도 · 음식/차</p>' +
            '<p class="quick-main">' + esc(rx.foodTea.food) + '</p>' +
            '<p class="sub">' + esc(rx.foodTea.tea) + '</p>' +
          '</div>' +
          '<div class="quick-cell">' +
            '<p class="label">용법·용량 · 숫자/방위</p>' +
            '<p class="quick-main">' + esc(rx.luckyNumber) + ' · ' + esc(rx.direction) + '</p>' +
            '<p class="sub">오늘의 용량과 방향</p>' +
          '</div>' +
        '</section>' +

        '<section class="do-not" aria-label="금기사항과 복약 지도">' +
          '<div class="do-col">' +
            '<p class="label">금기사항</p>' +
            '<ul>' + avoidHtml + '</ul>' +
          '</div>' +
          '<div class="do-col">' +
            '<p class="label">복약 지도</p>' +
            '<ul>' + pushHtml + '</ul>' +
          '</div>' +
        '</section>' +

        '<section class="natal" aria-label="내 사주 임상 소견">' +
          '<div class="section-head">' +
            '<h2 class="h2">내 사주 임상 소견</h2>' +
            '<p class="h2-meta">일주 ' + natal.dayPillarHanja + ' · 나를 나타내는 기운 ' + natal.dayMaster.label + '</p>' +
          '</div>' +
          elementsHtml(natal, rx.lackEl) +
          '<p class="lack-line">내 사주에서 가장 부족한 기운은 <strong data-el="' + rx.lackEl + '">' + esc(rx.lackText) + '</strong> (' + natal.counts[rx.lackEl] + '/' + natal.total + '글자, ' + natal.percents[rx.lackEl] + '%)이에요. ' + esc(rx.elementInfo.lackNote) + ' 오늘의 처방은 이 기운을 채우도록 맞췄어요.</p>' +
        '</section>' +

        '<section class="rx-five" aria-label="오늘의 처방 다섯 가지">' +
          '<div class="section-head"><h2 class="h2">오늘의 처방 5</h2><p class="h2-meta">처방 · 용법·용량 · 복약 지도</p></div>' +
          '<ol class="rx-list">' + fiveHtml + '</ol>' +
        '</section>' +

        cutHtml() +

        '<section class="y2027" aria-label="2027 정미년 연간 소견서 예고">' +
          '<p class="label">2027 정미년(丁未) 연간 소견서 예고</p>' +
          '<p class="y2027-title">' + esc(rx.year2027.title) + ' — ' + esc(rx.year2027.tag) + '</p>' +
          '<p class="y2027-text">' + esc(rx.year2027.text) + '</p>' +
          '<p class="y2027-sum">' + esc(rx.year2027.summary) + '</p>' +
        '</section>' +

        '<div class="rx-sign">' +
          '<div class="rx-sign-text">' +
            '<p class="rx-sign-label">처방 발행</p>' +
            '<p class="rx-sign-issuer">사주 개운 처방전 · eventmoa.pe.kr/saju-rx</p>' +
          '</div>' +
          '<div class="rx-stamp" role="img" aria-label="개운처방 도장"><span>開</span><span>運</span><span>處</span><span>方</span></div>' +
        '</div>' +
      '</article>' +

      '<p class="rx-status" id="rx-status" role="status" aria-live="polite"></p>' +
      '<div class="rx-actions">' +
          '<button type="button" class="btn btn-primary btn-year2027" id="btn-year2027">2027 정미년 신년사주 보러 가기 →</button>' +
          '<button type="button" class="btn btn-primary" id="btn-save">처방전 이미지 저장 (인스타 스토리·피드용)</button>' +
          '<button type="button" class="btn btn-outline" id="btn-share">공유하기 (카톡·인스타)</button>' +
          '<button type="button" class="btn btn-outline" id="btn-x">X로 공유</button>' +
          '<button type="button" class="btn btn-outline" id="btn-copy">공유 멘트 복사</button>' +
          '<button type="button" class="btn btn-outline" id="btn-again">다시 처방받기</button>' +
      '</div>' +
      '<p class="rx-disclaimer">이 처방전은 재미·참고를 위한 명리학 풀이이며 의학적·재정적 진단이 아닙니다. 생년월일·출생 시간·년/월/시주는 화면과 저장 이미지에 표시하지 않으며, 이 브라우저에만 저장됩니다. 사주는 양력 생일·입춘 기준 연주·24절기 근사 월주·1900-01-01 甲戌일 기준 일주로 계산합니다.</p>';

    viewResult.innerHTML = html;

    var btnSave = document.getElementById('btn-save');
    var btnShare = document.getElementById('btn-share');
    var btnX = document.getElementById('btn-x');
    var btnCopy = document.getElementById('btn-copy');
    var btnAgain = document.getElementById('btn-again');
    var btnYear = document.getElementById('btn-year2027');
    if (btnSave) btnSave.addEventListener('click', onSaveClick);
    if (btnShare) btnShare.addEventListener('click', onShareClick);
    if (btnX) btnX.addEventListener('click', onXClick);
    if (btnCopy) btnCopy.addEventListener('click', onCopyClick);
    if (btnAgain) btnAgain.addEventListener('click', showForm);
    if (btnYear) btnYear.addEventListener('click', function () { showYear2027(true); });
  }

  function setStatus(text) {
    var status = document.getElementById('rx-status');
    if (status) status.textContent = text;
  }

  function isAbortError(err) {
    return !!(err && err.name === 'AbortError');
  }

  /* 파일 공유를 지원하지 않거나 거부(사용자 취소 AbortError 제외)됐을 때: 텍스트 공유 → 클립보드 복사 */
  function shareTextFallback(text) {
    // 제목(title)을 따로 넘기면 공유 시트에서 제목이 본문 앞에 한 번 더 붙으므로
    // 완성된 본문 하나만 넘긴다 (본문 끝에 링크 포함).
    if (navigator.share) {
      try {
        var p = navigator.share({ text: text });
        if (p && typeof p.then === 'function') {
          p.then(function () { setStatus('공유 창을 열었어요.'); })
            .catch(function (err) {
              if (isAbortError(err)) return;
              copyText(text)
                .then(function () { setStatus('공유 창을 열 수 없어 멘트와 링크를 복사했어요.'); })
                .catch(function () { setStatus('공유를 열지 못했어요. 공유 멘트 복사를 눌러 주세요.'); });
            });
        }
        return;
      } catch (err) { /* 아래 복사로 폴백 */ }
    }
    copyText(text)
      .then(function () { setStatus('이 브라우저는 공유 시트를 지원하지 않아 멘트와 링크를 복사했어요. 카톡·인스타에 붙여넣어 주세요.'); })
      .catch(function () { setStatus('복사에 실패했어요. 공유 멘트를 길게 눌러 직접 복사해 주세요.'); });
  }

  function onShareClick() {
    if (!currentModel) return;
    var text = shareFullText(currentModel.rx);
    setStatus('공유할 처방전 이미지를 준비하는 중…');

    // 처방전 PNG 파일 + 공유 멘트를 함께 공유하고, 미지원·거부 시 텍스트 공유 → 클립보드 복사 순으로 넘어간다.
    Card.exportPNG(currentModel)
      .then(function (out) {
        if (!out || !out.blob || typeof File !== 'function' || !navigator.share) {
          shareTextFallback(text);
          return;
        }
        var file = new File([out.blob], out.filename, { type: 'image/png' });
        var canFiles = false;
        try {
          canFiles = !!(navigator.canShare && navigator.canShare({ files: [file] }));
        } catch (e) { canFiles = false; }
        if (!canFiles) {
          shareTextFallback(text);
          return;
        }
        try {
          navigator.share({ files: [file], text: text })
            .then(function () { setStatus('처방전 이미지와 공유 멘트를 공유했어요.'); })
            .catch(function (err) {
              if (isAbortError(err)) { setStatus(''); return; }
              shareTextFallback(text);
            });
        } catch (err) {
          shareTextFallback(text);
        }
      })
      .catch(function () {
        shareTextFallback(text);
      });
  }

  function isMobileBrowser() {
    var ua = (typeof navigator !== 'undefined' && navigator.userAgent) || '';
    if (/Android|iPhone|iPad|iPod|Windows Phone|IEMobile|Opera Mini|Mobile/i.test(ua)) return true;
    // iPadOS 13+ 데스크톱 UA
    return /Macintosh/i.test(ua) && typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1;
  }

  /*
   * X 공유 인텐트 열기.
   * - x.com 도메인을 써야 모바일에서 X 앱 App Link(Universal Link)가 매칭된다.
   * - 모바일은 사용자 클릭 핸들러 안에서 같은 창으로 바로 이동한다 (팝업 차단 없음, 앱 링크 유지).
   * - 데스크톱은 새 창으로 연다.
   */
  function openXIntent(url, setStatusFn, okMessage) {
    if (isMobileBrowser()) {
      setStatusFn('X 앱으로 여는 중…');
      window.location.href = url;
      return;
    }
    var win = window.open(url, '_blank');
    if (win) {
      try { win.opener = null; } catch (e) {}
      setStatusFn(okMessage);
    } else {
      window.location.href = url;
    }
  }

  function onXClick() {
    if (!currentModel) return;
    var url = 'https://x.com/intent/tweet?text=' +
      encodeURIComponent(shareBody(currentModel.rx)) +
      '&url=' + encodeURIComponent(SITE_URL);
    openXIntent(url, setStatus, 'X 공유 창을 열었어요.');
  }

  function onCopyClick() {
    if (!currentModel) return;
    copyText(shareFullText(currentModel.rx))
      .then(function () { setStatus('공유 멘트와 링크를 복사했어요. 카톡·인스타·스레드에 붙여넣어 주세요.'); })
      .catch(function () { setStatus('복사에 실패했어요. 브라우저 설정에서 클립보드를 허용해 주세요.'); });
  }

  function onSaveClick(e) {
    var btn = e.currentTarget;
    if (!currentModel) return;
    var original = btn.textContent;
    btn.disabled = true;
    btn.textContent = '이미지 만드는 중…';
    setStatus('');

    Card.download(currentModel)
      .then(function (filename) {
        setStatus(filename + ' 파일로 저장했어요. 다운로드 폴더나 사진 앱을 확인해 주세요.');
      })
      .catch(function () {
        setStatus('이미지를 만들지 못했어요. 새로고침한 뒤 다시 눌러 주세요.');
      })
      .then(function () {
        btn.disabled = false;
        btn.textContent = original;
      });
  }

  function showResult(scrollTop) {
    if (!profile) return;
    var today = Man.todayInfo(new Date());
    var natal;
    try {
      natal = Man.calculate(profile);
    } catch (err) {
      profile = null;
      showForm();
      return;
    }
    var rx = Rx.build(natal, today);
    currentModel = { profile: profile, natal: natal, today: today, rx: rx, name: profile.name };
    currentDateKey = today.dateKey;
    lastModelForSave = currentModel;

    renderResult(currentModel);
    viewForm.hidden = true;
    if (viewYear) viewYear.hidden = true;
    viewResult.hidden = false;
    btnEdit.hidden = false;
    clearYearHash();
    if (todayStamp) todayStamp.textContent = today.dateDot + ' 기준';
    if (scrollTop) window.scrollTo(0, 0);
  }

  /* ---------- 2027 정미년 신년사주 ---------- */

  function marksHtml() {
    return (
      '<span class="rx-mark rx-mark--tl" aria-hidden="true"></span>' +
      '<span class="rx-mark rx-mark--tr" aria-hidden="true"></span>' +
      '<span class="rx-mark rx-mark--bl" aria-hidden="true"></span>' +
      '<span class="rx-mark rx-mark--br" aria-hidden="true"></span>'
    );
  }

  function yrPrescriptionHtml(p) {
    var swatch = p.swatch
      ? '<span class="swatch swatch--sm" style="background:' + p.swatch + '" aria-hidden="true"></span>'
      : '';
    var hex = p.sub ? '<span class="hex">' + esc(p.sub) + '</span>' : '';
    return (
      '<li>' +
        '<span class="rx-idx">' + p.no + '</span>' +
        '<div>' +
          '<p class="rx-item-label">' + esc(p.label) + '</p>' +
          '<p class="rx-item-main">' + swatch + '<span>' + esc(p.main) + '</span>' + hex + '</p>' +
          '<p class="rx-item-why">' + esc(p.why) + '</p>' +
        '</div>' +
      '</li>'
    );
  }

  function renderYear2027(report, model) {
    var natal = model.natal;
    var name = model.profile.name;
    var who = name ? esc(name) : '익명';
    var r = report.relation;
    var lackEl = report.lackEl || report.guide.el;
    var lackLabel = Man.ELEMENT_KO[lackEl] + '(' + lackEl + ')';

    var areasHtml = report.areas.map(function (a) {
      return (
        '<li class="yr-area">' +
          '<p class="yr-area-label">' + esc(a.label) + '</p>' +
          '<p class="yr-area-diag"><span class="yr-tag">소견</span>' + esc(a.diagnosis) + '</p>' +
          '<p class="yr-area-rx"><span class="yr-tag yr-tag--ink">처방</span>' + esc(a.prescription) + '</p>' +
        '</li>'
      );
    }).join('');

    var halvesHtml = report.halves.map(function (h) {
      return (
        '<div class="yr-half">' +
          '<div class="yr-half-head"><span class="yr-half-label">' + esc(h.label) + '</span><span class="yr-half-range">' + esc(h.range) + '</span></div>' +
          '<p class="yr-half-text">' + esc(h.text) + '</p>' +
        '</div>'
      );
    }).join('');

    var monthsHtml = report.months.map(function (m) {
      return (
        '<li class="yr-month yr-month--' + m.tone + '">' +
          '<div class="yr-month-head">' +
            '<span class="yr-month-name">' + esc(m.label) + '</span>' +
            '<span class="yr-month-hanja">' + esc(m.hanja) + '</span>' +
            '<span class="yr-month-period">' + esc(m.period) + '</span>' +
            '<span class="yr-tone yr-tone--' + m.tone + '">' + esc(m.tag) + '</span>' +
          '</div>' +
          '<p class="yr-month-title">' + esc(m.title) + '</p>' +
          '<p class="yr-month-text">' + esc(m.text) + '</p>' +
        '</li>'
      );
    }).join('');

    var guideHtml = report.guide.prescriptions.map(yrPrescriptionHtml).join('');

    var html =
      '<div class="yr-top">' +
        '<button type="button" class="link-btn" id="btn-yr-back">← 오늘의 처방전으로 돌아가기</button>' +
      '</div>' +
      '<article class="rx yr" aria-label="2027 정미년 신년사주 연간 소견서">' +
        marksHtml() +
        '<header class="rx-head">' +
          '<div class="rx-head-meta">' +
            '<div class="rx-head-id">' +
              '<span class="rx-rx" aria-hidden="true">소견</span>' +
              '<span class="rx-kicker">2027 정미년 연간 소견서</span>' +
            '</div>' +
            '<div class="rx-head-code">' +
              '<span class="rx-no" id="yr-no">' + esc(report.reportNo) + '</span>' +
              barcodeSvg(report.reportNo) +
            '</div>' +
          '</div>' +
          '<div class="rx-title-row">' +
            '<div>' +
              '<h1 class="rx-day yr-day">2027 정미년</h1>' +
              '<p class="rx-date">丁未(정미) · 火+土 · 신년사주</p>' +
              '<p class="rx-patient"><span class="rx-patient-label">이름</span><span class="rx-patient-name">' + who + '</span></p>' +
            '</div>' +
            '<div class="rx-state">' +
              '<span class="rx-state-label">' + esc(report.structure) + '</span>' +
              '<span class="rx-state-tag">일주 ' + natal.dayPillarHanja + ' · 나를 나타내는 기운 ' + natal.dayMaster.label + '</span>' +
            '</div>' +
          '</div>' +
        '</header>' +
        cutHtml() +
        '<section class="yr-hero" aria-label="2027 총운 요약">' +
          '<p class="label">2027 총운 요약 · 임상 소견</p>' +
          '<p class="yr-keyword">' + esc(report.keyword) + '</p>' +
          '<p class="yr-oneline">' + esc(report.oneLine) + '</p>' +
          '<p class="yr-relation">' + esc(r.text) + '</p>' +
          '<div class="yr-facts">' +
            '<div class="yr-fact"><span class="yr-fact-k">2027 하늘 기운 (丁·불)</span><span class="yr-fact-v">' + esc(r.stemMeaning) + '</span><span class="yr-fact-s">올해 새로 들어오는 기운이에요</span></div>' +
            '<div class="yr-fact"><span class="yr-fact-k">2027 땅 기운 (未·흙)</span><span class="yr-fact-v">' + esc(r.branchMeaning) + '</span><span class="yr-fact-s">올해 새로 들어오는 기운이에요</span></div>' +
            '<div class="yr-fact" data-el="' + lackEl + '"><span class="yr-fact-k">내 사주에 부족한 기운</span><span class="yr-fact-v"><i class="dot" data-el="' + lackEl + '" aria-hidden="true"></i>' + esc(lackLabel) + ' ' + natal.counts[lackEl] + '/' + natal.total + '</span><span class="yr-fact-s">2027년에 가장 먼저 채울 기운</span></div>' +
          '</div>' +
          elementsHtml(natal, lackEl, 'elements--yr') +
        '</section>' +
        '<section class="yr-section yr-areas" aria-label="3영역 핵심 풀이">' +
          '<div class="section-head"><h2 class="h2">3영역 핵심 풀이</h2><p class="h2-meta">재물 · 일/이직 · 관계/건강</p></div>' +
          '<ol class="yr-area-list">' + areasHtml + '</ol>' +
        '</section>' +
        '<section class="yr-section yr-flow" aria-label="2027 상반기 하반기 흐름과 월운">' +
          '<div class="section-head"><h2 class="h2">상반기 · 하반기 흐름</h2><p class="h2-meta">절기월 기준</p></div>' +
          '<div class="yr-halves">' + halvesHtml + '</div>' +
          '<h3 class="yr-sub">주목할 달 (월운)</h3>' +
          '<ol class="yr-months">' + monthsHtml + '</ol>' +
        '</section>' +
        '<section class="yr-section yr-guide" aria-label="2027 연간 개운 처방">' +
          '<div class="section-head"><h2 class="h2">2027 연간 개운 처방</h2><p class="h2-meta">처방 · 용법·용량 · 복약 지도</p></div>' +
          '<ol class="rx-list">' + guideHtml + '</ol>' +
        '</section>' +
        cutHtml() +
        '<div class="rx-sign">' +
          '<div class="rx-sign-text">' +
            '<p class="rx-sign-label">소견 발행</p>' +
            '<p class="rx-sign-issuer">사주 개운 처방전 · eventmoa.pe.kr/saju-rx</p>' +
          '</div>' +
          '<div class="rx-stamp" role="img" aria-label="개운처방 도장"><span>開</span><span>運</span><span>處</span><span>方</span></div>' +
        '</div>' +
      '</article>' +
      '<p class="rx-status" id="yr-status" role="status" aria-live="polite"></p>' +
      '<div class="rx-actions">' +
        '<button type="button" class="btn btn-outline" id="btn-yr-copy">공유 멘트 복사</button>' +
        '<button type="button" class="btn btn-outline" id="btn-yr-x">X로 공유</button>' +
        '<button type="button" class="btn btn-outline" id="btn-yr-back2">오늘의 처방전으로 돌아가기</button>' +
      '</div>' +
      '<p class="rx-disclaimer">2027 정미년 연간 소견서는 재미·참고를 위한 명리학 풀이이며 의학적·재정적 진단이 아닙니다. 생년월일·출생 시간·년/월/시주는 표시하지 않으며, 이름과 일주·기본 기운만 보여 줍니다. 월운은 절기월 기준이고 2027 정미년의 기운과 내 사주의 오행 관계를 근사 계산했습니다.</p>';

    if (!viewYear) return;
    viewYear.innerHTML = html;

    var btnBack = document.getElementById('btn-yr-back');
    var btnBack2 = document.getElementById('btn-yr-back2');
    var btnCopy = document.getElementById('btn-yr-copy');
    var btnX = document.getElementById('btn-yr-x');
    if (btnBack) btnBack.addEventListener('click', onYearBack);
    if (btnBack2) btnBack2.addEventListener('click', onYearBack);
    if (btnCopy) btnCopy.addEventListener('click', onYearCopyClick);
    if (btnX) btnX.addEventListener('click', onYearXClick);
  }

  function setYearStatus(text) {
    var status = document.getElementById('yr-status');
    if (status) status.textContent = text;
  }

  function onYearBack() {
    if (window.history && window.history.state && window.history.state.view === 'year2027' && window.history.back) {
      window.history.back();
      return;
    }
    showResult(true);
  }

  function onYearCopyClick() {
    if (!currentYearReport) return;
    copyText(Year.shareText(currentYearReport, SITE_URL))
      .then(function () { setYearStatus('신년사주 공유 멘트와 링크를 복사했어요. 카톡·인스타·X에 붙여넣어 주세요.'); })
      .catch(function () { setYearStatus('복사에 실패했어요. 브라우저 설정에서 클립보드를 허용해 주세요.'); });
  }

  function onYearXClick() {
    if (!currentYearReport) return;
    var url = 'https://x.com/intent/tweet?text=' +
      encodeURIComponent(Year.shareBody(currentYearReport)) +
      '&url=' + encodeURIComponent(SITE_URL);
    openXIntent(url, setYearStatus, 'X 공유 창을 열었어요.');
  }

  function pushYearHistory() {
    try {
      if (window.history && window.history.pushState) {
        window.history.pushState({ view: 'year2027' }, '', '#year2027');
      } else {
        window.location.hash = '#year2027';
      }
    } catch (e) { /* 해시 변경 실패는 무시 */ }
  }

  function clearYearHash() {
    try {
      if (window.location.hash === '#year2027' && window.history && window.history.replaceState) {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }
    } catch (e) { /* 해시 변경 실패는 무시 */ }
  }

  function showYear2027(scrollTop, fromHistory) {
    if (!profile) { showForm(); return; }
    var natal;
    try {
      natal = Man.calculate(profile);
    } catch (err) {
      profile = null;
      showForm();
      return;
    }
    var report = Year.build(natal);
    currentYearReport = report;
    if (!viewYear) return;
    renderYear2027(report, { profile: profile, natal: natal });
    viewForm.hidden = true;
    viewResult.hidden = true;
    viewYear.hidden = false;
    btnEdit.hidden = true;
    if (todayStamp) todayStamp.textContent = '2027 정미년 연간 소견서';
    if (!fromHistory) pushYearHistory();
    if (scrollTop) window.scrollTo(0, 0);
  }

  // 뒤로가기(안드로이드 제스처·브라우저 버튼)나 해시 변화에 맞춰 화면을 되돌립니다.
  function onYearHistoryChange() {
    if (!profile) return;
    if (window.location.hash === '#year2027') {
      if (viewYear && viewYear.hidden) showYear2027(false, true);
    } else if (viewYear && !viewYear.hidden) {
      showResult(false);
    }
  }
  window.addEventListener('popstate', onYearHistoryChange);
  window.addEventListener('hashchange', onYearHistoryChange);

  var lastModelForSave = null;

  /* ---------- 날짜가 바뀌면(자정 KST) 자동으로 새 처방 ---------- */

  function checkNewDay() {
    if (viewResult.hidden || !profile) return;
    var today = Man.todayInfo(new Date());
    if (today.dateKey !== currentDateKey) {
      showResult(false);
    }
  }

  setInterval(checkNewDay, 60000);
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) checkNewDay();
  });
  window.addEventListener('focus', checkNewDay);

  /* ---------- 시작 ---------- */

  (function init() {
    if (profile) {
      setGender(profile.gender);
      if (window.location.hash === '#year2027') showYear2027(false, true);
      else showResult(false);
    } else {
      showForm();
      var t = Man.todayInfo(new Date());
      if (todayStamp) todayStamp.textContent = t.dateDot;
    }
  })();

  // 테스트용 최소 노출 (계산 결과 확인)
  window.__sajuRxState = {
    getModel: function () { return currentModel; },
    getYearReport: function () { return currentYearReport; },
    showForm: showForm,
    showResult: showResult,
    showYear2027: showYear2027
  };
})();
