/*
 * 사주 개운 처방전 — 화면 조립·이벤트·localStorage
 */
(function () {
  'use strict';

  var Man = window.SajuRx.Man;
  var Rx = window.SajuRx.Rx;
  var Card = window.SajuRx.Card;

  var STORE_KEY = 'sajuRx.profile.v1';
  var SITE_URL = 'https://eventmoa.pe.kr/saju-rx/';
  var SHARE_TITLE = '오늘의 사주 개운 처방전';

  var viewForm = document.getElementById('view-form');
  var viewResult = document.getElementById('view-result');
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

  function renderResult(model) {
    var natal = model.natal;
    var rx = model.rx;
    var today = rx.today;
    var name = model.profile.name;

    var who = name ? esc(name) : '익명';
    var dateLine = esc(rx.dateDot) + ' ' + esc(rx.weekdayKo);

    var barsHtml = Man.ELEMENT_ORDER.map(function (el) {
      var pct = natal.percents[el];
      if (!pct) return '';
      return '<span class="bar" data-el="' + el + '" style="flex:' + pct + ' 1 0" title="' + el + ' ' + pct + '%"></span>';
    }).join('');

    var legendHtml = Man.ELEMENT_ORDER.map(function (el) {
      return (
        '<span class="legend-item">' +
          '<i class="dot" data-el="' + el + '" aria-hidden="true"></i>' +
          el + ' <b>' + natal.counts[el] + '</b> · ' + natal.percents[el] + '%' +
        '</span>'
      );
    }).join('');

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

    var markHtml =
      '<span class="rx-mark rx-mark--tl" aria-hidden="true"></span>' +
      '<span class="rx-mark rx-mark--tr" aria-hidden="true"></span>' +
      '<span class="rx-mark rx-mark--bl" aria-hidden="true"></span>' +
      '<span class="rx-mark rx-mark--br" aria-hidden="true"></span>';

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

        '<section class="today" aria-label="오늘의 컨디션과 럭키 아이템">' +
          '<div class="today-block">' +
            '<p class="label">오늘의 컨디션</p>' +
            '<p class="condition">' + esc(rx.condition) + '</p>' +
            '<p class="flow">' + esc(rx.flowLine) + '</p>' +
          '</div>' +
          '<div class="today-lucky">' +
            '<p class="label">오늘의 럭키 아이템</p>' +
            '<p class="lucky-item">' + esc(rx.luckyItem) + '</p>' +
            '<p class="lucky-sub">' + esc(rx.luckyItemSub) + '</p>' +
          '</div>' +
        '</section>' +

        '<section class="quick" aria-label="오늘의 한눈에">' +
          '<div class="quick-cell">' +
            '<p class="label">오늘의 개운 컬러</p>' +
            '<div class="color-line"><span class="swatch" style="background:' + rx.color.hex + '" aria-hidden="true"></span><span>' + esc(rx.color.name) + '</span></div>' +
            '<p class="sub mono">' + esc(rx.color.hex) + '</p>' +
          '</div>' +
          '<div class="quick-cell">' +
            '<p class="label">추천 음식 · 차</p>' +
            '<p class="quick-main">' + esc(rx.foodTea.food) + '</p>' +
            '<p class="sub">' + esc(rx.foodTea.tea) + '</p>' +
          '</div>' +
          '<div class="quick-cell">' +
            '<p class="label">행운 숫자 · 방위</p>' +
            '<p class="quick-main">' + esc(rx.luckyNumber) + ' · ' + esc(rx.direction) + '</p>' +
            '<p class="sub">오늘의 숫자와 방위</p>' +
          '</div>' +
        '</section>' +

        '<section class="do-not" aria-label="오늘 피할 것과 밀어붙일 것">' +
          '<div class="do-col">' +
            '<p class="label">오늘 피할 것</p>' +
            '<ul>' + avoidHtml + '</ul>' +
          '</div>' +
          '<div class="do-col">' +
            '<p class="label">오늘 밀어붙일 것</p>' +
            '<ul>' + pushHtml + '</ul>' +
          '</div>' +
        '</section>' +

        '<section class="natal" aria-label="내 사주 기운">' +
          '<div class="section-head">' +
            '<h2 class="h2">내 사주 기운</h2>' +
            '<p class="h2-meta">일주 ' + natal.dayPillarHanja + ' · 일간 ' + natal.dayMaster.label + '</p>' +
          '</div>' +
          '<div class="elements">' +
            '<div class="bars" role="img" aria-label="오행 비율 ' + Man.ELEMENT_ORDER.map(function (el) { return el + ' ' + natal.percents[el] + '%'; }).join(', ') + '">' + barsHtml + '</div>' +
            '<div class="legend">' + legendHtml + '</div>' +
            '<p class="lack-line">가장 부족한 오행은 <strong>' + esc(rx.lackText) + '</strong>. ' + esc(rx.elementInfo.lackNote) + ' 오늘의 처방은 이 기운을 채우는 쪽으로 맞췄어요.</p>' +
          '</div>' +
        '</section>' +

        '<section class="rx-five" aria-label="오늘의 개운 처방 다섯 가지">' +
          '<div class="section-head"><h2 class="h2">오늘의 개운 처방 5</h2></div>' +
          '<ol class="rx-list">' + fiveHtml + '</ol>' +
        '</section>' +

        cutHtml() +

        '<section class="y2027" aria-label="2027 정미년 미리 보기">' +
          '<p class="label">2027 정미년(丁未) 미리 보기</p>' +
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
          '<button type="button" class="btn btn-primary" id="btn-save">처방전 이미지 저장 (인스타 스토리·피드용)</button>' +
          '<button type="button" class="btn btn-outline" id="btn-share">공유하기 (카톡·인스타)</button>' +
          '<button type="button" class="btn btn-outline" id="btn-x">X로 공유</button>' +
          '<button type="button" class="btn btn-outline" id="btn-copy">공유 멘트 복사</button>' +
          '<button type="button" class="btn btn-outline" id="btn-again">다시 처방받기</button>' +
      '</div>' +
      '<p class="rx-disclaimer">재미·참고용 명리학 풀이입니다. 의학적·재정적 판단의 근거로 쓰지 마세요. 생년월일·출생 시간은 화면과 저장 이미지에 표시하지 않으며, 이 브라우저에만 저장됩니다. 사주는 양력 생일·입춘 기준 연주·24절기 근사 월주·1900-01-01 甲戌일 기준 일주로 계산합니다.</p>';

    viewResult.innerHTML = html;

    var btnSave = document.getElementById('btn-save');
    var btnShare = document.getElementById('btn-share');
    var btnX = document.getElementById('btn-x');
    var btnCopy = document.getElementById('btn-copy');
    var btnAgain = document.getElementById('btn-again');
    if (btnSave) btnSave.addEventListener('click', onSaveClick);
    if (btnShare) btnShare.addEventListener('click', onShareClick);
    if (btnX) btnX.addEventListener('click', onXClick);
    if (btnCopy) btnCopy.addEventListener('click', onCopyClick);
    if (btnAgain) btnAgain.addEventListener('click', showForm);
  }

  function setStatus(text) {
    var status = document.getElementById('rx-status');
    if (status) status.textContent = text;
  }

  function onShareClick() {
    if (!currentModel) return;
    var body = shareBody(currentModel.rx);
    if (navigator.share) {
      try {
        var p = navigator.share({ title: SHARE_TITLE, text: body, url: SITE_URL });
        if (p && typeof p.then === 'function') {
          p.then(function () { setStatus('공유 창을 열었어요.'); })
            .catch(function (err) {
              if (err && err.name === 'AbortError') return;
              copyText(shareFullText(currentModel.rx))
                .then(function () { setStatus('공유 창을 열 수 없어 멘트와 링크를 복사했어요.'); })
                .catch(function () { setStatus('공유를 열지 못했어요. 공유 멘트 복사를 눌러 주세요.'); });
            });
        }
        return;
      } catch (err) { /* 아래 복사로 폴백 */ }
    }
    copyText(shareFullText(currentModel.rx))
      .then(function () { setStatus('이 브라우저는 공유 시트를 지원하지 않아 멘트와 링크를 복사했어요. 카톡·인스타에 붙여넣어 주세요.'); })
      .catch(function () { setStatus('복사에 실패했어요. 공유 멘트를 길게 눌러 직접 복사해 주세요.'); });
  }

  function onXClick() {
    if (!currentModel) return;
    var url = 'https://twitter.com/intent/tweet?text=' +
      encodeURIComponent(shareBody(currentModel.rx)) +
      '&url=' + encodeURIComponent(SITE_URL);
    var win = window.open(url, '_blank', 'noopener,noreferrer');
    if (win) setStatus('X 공유 창을 열었어요.');
    else window.location.href = url;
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
    viewResult.hidden = false;
    btnEdit.hidden = false;
    if (todayStamp) todayStamp.textContent = today.dateDot + ' 기준';
    if (scrollTop) window.scrollTo(0, 0);
  }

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
      showResult(false);
    } else {
      showForm();
      var t = Man.todayInfo(new Date());
      if (todayStamp) todayStamp.textContent = t.dateDot;
    }
  })();

  // 테스트용 최소 노출 (계산 결과 확인)
  window.__sajuRxState = {
    getModel: function () { return currentModel; },
    showForm: showForm,
    showResult: showResult
  };
})();
