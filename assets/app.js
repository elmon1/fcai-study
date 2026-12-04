// FCAI study site v2 — theme, font, progress, search, plan, teacher, quiz, flashcards.
// (Base behaviour kept from v1; progress key is separate: fcai2-done-v1.)
(function () {
  var root = document.documentElement;

  // ---- theme: light / dark / sepia ----
  var THEMES = ['light', 'dark', 'sepia'];
  var theme = localStorage.getItem('fcai-theme') || 'light';
  function applyTheme(t) {
    if (t === 'light') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', t);
    localStorage.setItem('fcai-theme', t);
  }
  applyTheme(theme);
  var themeBtn = document.getElementById('themeBtn');
  if (themeBtn) themeBtn.addEventListener('click', function () {
    var i = (THEMES.indexOf(theme) + 1) % THEMES.length;
    theme = THEMES[i]; applyTheme(theme);
  });

  // ---- font size ----
  var fs = parseInt(localStorage.getItem('fcai-font') || '18', 10);
  function applyFont() {
    document.body.style.setProperty('--font-size', fs + 'px');
    localStorage.setItem('fcai-font', String(fs));
  }
  applyFont();
  var fp = document.getElementById('fontPlus'), fm = document.getElementById('fontMinus');
  if (fp) fp.addEventListener('click', function () { fs = Math.min(24, fs + 1); applyFont(); });
  if (fm) fm.addEventListener('click', function () { fs = Math.max(15, fs - 1); applyFont(); });

  // ---- helpers ----
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  // ---- bidi: same Latin-run wrap as the build step, for content injected at
  // runtime (quiz, flashcards, teacher, search, plan). Protects $...$ math and
  // HTML entities so neither is ever split by the wrap. ----
  var LATIN_RUN = /[(\[{]?\d+(?:\.\d+)?[A-Za-z\u0391-\u03C9][A-Za-z0-9\u00C0-\u024F\u0391-\u03C9]*(?:[ \t\-–—\/.,:;×=%_('"’”]*[A-Za-z0-9\u00C0-\u024F\u0391-\u03C9\]\)+])*|[(\[{]?[A-Za-z\u00C0-\u024F][A-Za-z0-9\u00C0-\u024F\u0391-\u03C9]*(?:[ \t\-–—\/.,:;×=%_('"’”]*[A-Za-z0-9\u00C0-\u024F\u0391-\u03C9\]\)+])*/g;
  function bidi(s) {
    var parts = String(s).split(/(\$[^$]*\$|&[a-zA-Z]+;|&#\d+;|&#x[0-9a-fA-F]+;)/g);
    return parts.map(function (p) {
      if (!p || p[0] === '$' || p[0] === '&') return p;
      return p.replace(LATIN_RUN, function (m) { return '<span dir="ltr" class="ltr">' + m + '</span>'; });
    }).join('');
  }
  function loadJSON(k, d) { try { return JSON.parse(localStorage.getItem(k) || JSON.stringify(d)); } catch (e) { return d; } }
  function saveJSON(k, v) { localStorage.setItem(k, JSON.stringify(v)); }
  function renderMath(el) {
    if (window.renderMathInElement) {
      try {
        renderMathInElement(el, { delimiters: [{ left: '$$', right: '$$', display: true }, { left: '$', right: '$', display: false }], throwOnError: false });
      } catch (e) {}
    }
  }

  // ---- toast + ستريك أيام المذاكرة (للمتابعة والتحفيز) ----
  var toastEl = document.getElementById('toast');
  var toastTimer = null;
  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 2600);
  }
  function todayKey(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function recordVisit() {
    var days = loadJSON('fcai2-visit-days', []);
    var k = todayKey();
    var isNew = days.indexOf(k) === -1;
    if (isNew) { days.push(k); days = days.slice(-90); saveJSON('fcai2-visit-days', days); }
    return { days: days, isNew: isNew };
  }
  function streakOf(days) {
    var set = {}; days.forEach(function (d) { set[d] = 1; });
    var n = 0, d = new Date();
    while (set[todayKey(d)]) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  var visit = recordVisit();
  var streak = streakOf(visit.days);
  if (visit.isNew && (streak === 3 || streak === 7 || streak === 14 || streak === 30)) {
    showToast('🔥 ستريك ' + streak + ' أيام متتالية — كمّل، إنت ماشي صح!');
  }

  // ---- SVG circuit / shape diagrams (drawn in code; values come from the notes
  // problem when parsed, otherwise the diagram is a generic illustration and
  // is labelled as such) ----
  function svgWrap(inner, label) {
    return '<svg class="circuit-svg" viewBox="0 0 400 250" role="img" aria-label="' + esc(label || 'رسمة توضيحية') + '">' + inner + '</svg>';
  }
  function wire(x1, y1, x2, y2) { return '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" class="cw"/>'; }
  function resistorH(x, y, label) {
    var pts = x + ',' + y + ' ' + (x + 8) + ',' + (y - 10) + ' ' + (x + 16) + ',' + (y + 10) + ' ' + (x + 24) + ',' + (y - 10) + ' ' + (x + 32) + ',' + (y + 10) + ' ' + (x + 40) + ',' + y;
    return '<polyline points="' + pts + '" class="cw"/>' + (label ? '<text x="' + (x + 20) + '" y="' + (y - 16) + '" class="cl">' + esc(label) + '</text>' : '');
  }
  function resistorV(x, y, label) {
    var pts = x + ',' + y + ' ' + (x - 10) + ',' + (y + 8) + ' ' + (x + 10) + ',' + (y + 16) + ' ' + (x - 10) + ',' + (y + 24) + ' ' + (x + 10) + ',' + (y + 32) + ' ' + x + ',' + (y + 40);
    return '<polyline points="' + pts + '" class="cw"/>' + (label ? '<text x="' + (x + 16) + '" y="' + (y + 22) + '" class="cl">' + esc(label) + '</text>' : '');
  }
  function batteryV(x, y, label) {
    return '<line x1="' + (x - 14) + '" y1="' + y + '" x2="' + (x + 14) + '" y2="' + y + '" class="cw"/><line x1="' + (x - 8) + '" y1="' + (y + 12) + '" x2="' + (x + 8) + '" y2="' + (y + 12) + '" class="cw"/>' +
      '<text x="' + (x - 22) + '" y="' + (y + 4) + '" class="cl">+</text><text x="' + (x - 22) + '" y="' + (y + 20) + '" class="cl">−</text>' +
      (label ? '<text x="' + (x + 20) + '" y="' + (y + 8) + '" class="cl">' + esc(label) + '</text>' : '');
  }
  function circuitSVG(d) {
    var L = d.labels || {}, t = d.type, s = '';
    if (t === 'kvl-loop' || t === 'divider' || t === 'rlc') {
      s += wire(60, 40, 340, 40) + wire(340, 40, 340, 210) + wire(340, 210, 60, 210) + wire(60, 210, 60, 40);
      s += batteryV(60, 125, L.V || 'V');
      if (t === 'rlc') {
        s += resistorH(150, 40, L.R1 || 'R');
        s += '<path d="M 250 40 q 8 -12 16 0 q 8 12 16 0 q 8 -12 16 0" class="cw"/><text x="266" y="24" class="cl">' + esc(L.L || 'L') + '</text>';
        s += '<line x1="150" y1="210" x2="158" y2="210" class="cw"/><line x1="158" y1="196" x2="158" y2="224" class="cw"/><line x1="170" y1="196" x2="170" y2="224" class="cw"/>' +
          '<text x="150" y="238" class="cl">' + esc(L.C || 'C') + '</text>';
        s += '<text x="200" y="120" class="cl">i(t) ⟳</text>';
      } else {
        s += resistorH(150, 40, L.R1 || 'R1');
        s += resistorH(180, 210, L.R2 || 'R2');
        s += '<text x="200" y="120" class="cl">I ⟳</text>';
      }
    } else if (t === 'kirchhoff2') {
      s += wire(60, 40, 340, 40) + wire(340, 40, 340, 210) + wire(340, 210, 60, 210) + wire(60, 210, 60, 40) + wire(200, 40, 200, 210);
      s += batteryV(60, 125, L.V || 'V1') + batteryV(340, 125, L.V2 || 'V2');
      s += resistorH(100, 40, L.R1 || 'R1') + resistorH(240, 40, L.R3 || 'R3');
      s += resistorV(200, 105, L.R2 || 'R2');
      s += '<text x="120" y="120" class="cl">I1 ⟳</text><text x="260" y="120" class="cl">I2 ⟳</text>';
    } else if (t === 'thevenin' || t === 'norton') {
      s += '<rect x="40" y="70" width="130" height="110" class="cbox"/><text x="105" y="95" class="cl">الدائرة</text><text x="105" y="115" class="cl">الأصلية</text>';
      s += wire(170, 100, 230, 100) + wire(170, 150, 230, 150) + wire(230, 100, 230, 210) + wire(230, 150, 230, 150);
      s += '<circle cx="230" cy="100" r="4" class="cdot"/><circle cx="230" cy="150" r="4" class="cdot"/>';
      s += '<text x="238" y="96" class="cl">a</text><text x="238" y="154" class="cl">b</text>';
      if (t === 'thevenin') {
        s += resistorH(250, 100, L.R1 || 'Rth');
        s += wire(290, 100, 340, 100) + wire(340, 100, 340, 150) + wire(340, 150, 290, 150);
        s += resistorV(340, 100, L.R2 || 'RL');
        s += '<text x="60" y="210" class="cl">Vth = ' + esc(L.V || 'V') + '</text>';
      } else {
        s += '<circle cx="290" cy="125" r="16" class="cw"/><text x="290" y="130" class="cl">↑</text><text x="290" y="165" class="cl">' + esc(L.I || 'IN') + '</text>';
        s += wire(290, 100, 340, 100) + wire(340, 100, 340, 150) + wire(340, 150, 290, 150);
        s += resistorV(340, 100, L.R2 || 'RL');
      }
    } else if (t === 'diode') {
      s += wire(60, 40, 340, 40) + wire(340, 40, 340, 210) + wire(340, 210, 60, 210) + wire(60, 210, 60, 40);
      s += batteryV(60, 125, L.V || 'V');
      s += resistorH(150, 40, L.R1 || 'R');
      s += '<path d="M 250 28 L 250 52 L 274 40 Z" class="cw"/><line x1="274" y1="28" x2="274" y2="52" class="cw"/><text x="252" y="70" class="cl">D</text>';
      s += '<text x="200" y="120" class="cl">I ⟳</text>';
    } else if (t === 'transistor') {
      s += '<circle cx="200" cy="125" r="34" class="cw"/>';
      s += wire(200, 91, 200, 55) + wire(200, 159, 200, 205) + wire(166, 125, 110, 125);
      s += '<line x1="200" y1="91" x2="214" y2="105" class="cw"/><line x1="200" y1="159" x2="214" y2="145" class="cw"/>';
      s += '<text x="206" y="48" class="cl">C</text><text x="206" y="220" class="cl">E</text><text x="92" y="120" class="cl">B</text>';
      s += resistorH(230, 55, L.R1 || 'RC');
      s += '<text x="280" y="50" class="cl">VCC ' + esc(L.V || '') + '</text>';
      s += '<text x="150" y="240" class="cl">ترانزستور NPN — الباعث المشترك</text>';
    } else if (t === 'opamp') {
      s += '<path d="M 150 80 L 150 170 L 250 125 Z" class="cw"/>';
      s += '<text x="165" y="115" class="cl">−</text><text x="165" y="150" class="cl">+</text>';
      s += wire(80, 105, 150, 105) + wire(80, 150, 150, 150) + wire(250, 125, 320, 125);
      s += resistorH(80, 105, L.R1 || 'Rin');
      s += wire(150, 105, 150, 60) + wire(150, 60, 290, 60) + wire(290, 60, 290, 125);
      s += resistorH(200, 60, L.R2 || 'Rf');
      s += '<text x="325" y="130" class="cl">Vout</text><text x="60" y="95" class="cl">Vin</text>';
    } else if (t === 'parallel') {
      s += wire(80, 40, 320, 40) + wire(320, 40, 320, 210) + wire(320, 210, 80, 210) + wire(80, 210, 80, 40);
      s += batteryV(80, 125, L.V || 'V');
      s += wire(180, 40, 180, 210) + wire(260, 40, 260, 210);
      s += resistorV(180, 85, L.R1 || 'R1') + resistorV(260, 85, L.R2 || 'R2');
    } else if (t === 'incline') {
      s += '<path d="M 60 200 L 320 90 L 320 200 Z" class="cw"/>';
      s += '<rect x="200" y="110" width="46" height="30" class="cbox" transform="rotate(-22 223 125)"/>';
      s += '<line x1="223" y1="125" x2="223" y2="185" class="cw"/><text x="230" y="180" class="cl">mg</text>';
      s += '<line x1="223" y1="125" x2="260" y2="95" class="cw"/><text x="262" y="92" class="cl">N</text>';
      s += '<line x1="200" y1="140" x2="170" y2="155" class="cw"/><text x="140" y="160" class="cl">f</text>';
      s += '<text x="300" y="220" class="cl">θ</text>';
    } else if (t === 'pulley') {
      s += '<circle cx="200" cy="70" r="22" class="cw"/>';
      s += wire(178, 70, 120, 70) + wire(222, 70, 280, 70);
      s += wire(120, 70, 120, 170) + wire(280, 70, 280, 150);
      s += '<rect x="100" y="170" width="40" height="30" class="cbox"/><rect x="260" y="150" width="40" height="30" class="cbox"/>';
      s += '<text x="105" y="220" class="cl">m1</text><text x="265" y="200" class="cl">m2</text>';
    } else if (t === 'projectile') {
      s += wire(40, 200, 360, 200) + wire(40, 200, 40, 30);
      s += '<path d="M 60 190 Q 180 40 340 190" class="cw" fill="none"/>';
      s += '<line x1="60" y1="190" x2="110" y2="150" class="cw"/><text x="112" y="150" class="cl">v₀</text>';
      s += '<text x="200" y="70" class="cl">مسار المقذوف</text>';
    } else if (t === 'axes-parabola') {
      s += wire(200, 20, 200, 220) + wire(40, 180, 370, 180);
      s += '<path d="M 120 60 Q 200 260 280 60" class="cw" fill="none"/>';
      s += '<text x="210" y="35" class="cl">y</text><text x="355" y="175" class="cl">x</text>';
      s += '<text x="200" y="240" class="cl">قطع مكافئ y = x²</text>';
    } else if (t === 'axes-sine') {
      s += wire(200, 20, 200, 220) + wire(40, 125, 370, 125);
      s += '<path d="M 60 125 q 20 -50 40 0 t 40 0 t 40 0 t 40 0 t 40 0 t 40 0" class="cw" fill="none"/>';
      s += '<text x="210" y="35" class="cl">y</text><text x="355" y="120" class="cl">x</text>';
      s += '<text x="200" y="240" class="cl">دالة جيبية y = sin x</text>';
    }
    return svgWrap(s, (d.name || 'رسمة توضيحية'));
  }

  // ---- progress checkboxes (per subject page) ----
  var subject = document.body.getAttribute('data-subject') || '';
  var KEY = 'fcai2-done-v1';
  function loadDone() {
    var d = loadJSON(KEY, {});
    // one-time migration: checkboxes used to write a double prefix
    // ("electronics:electronics:...") while the plan looks up the single one;
    // collapse any "slug:slug:" key to "slug:" once.
    var changed = false, out = {};
    Object.keys(d).forEach(function (k) {
      var nk = k.replace(/^([^:]+):\1:/, '$1:');
      out[nk] = d[k]; if (nk !== k) changed = true;
    });
    if (changed) saveJSON(KEY, out);
    return out;
  }
  function saveDone(d) { saveJSON(KEY, d); }
  var done = loadDone();
  // data-section in the HTML already carries the subject prefix ("slug:id"),
  // so sectionKey must NOT add it again.
  function sectionKey(id) { return (id.indexOf(subject + ':') === 0) ? id : subject + ':' + id; }

  function refreshProgress() {
    var boxes = document.querySelectorAll('.done-check input');
    if (!boxes.length) return;
    var total = 0, n = 0;
    boxes.forEach(function (b) {
      var h = b.closest('h2,h3');
      var on = !!done[sectionKey(b.getAttribute('data-section'))];
      b.checked = on;
      if (h) h.classList.toggle('done', on);
      if (h && h.tagName === 'H2') { total++; if (on) n++; }
      var link = document.querySelector('.toc a[href="#' + b.getAttribute('data-section').split(':')[1] + '"]');
      if (link) link.classList.toggle('done', on);
    });
    var fill = document.getElementById('progressFill'), txt = document.getElementById('progressText');
    if (fill) fill.style.width = (total ? Math.round(n / total * 100) : 0) + '%';
    if (txt) txt.textContent = total ? ('خلصت ' + n + ' من ' + total + ' درس') : '';
  }
  document.querySelectorAll('.done-check input').forEach(function (b) {
    b.addEventListener('change', function () {
      var k = sectionKey(b.getAttribute('data-section'));
      if (b.checked) {
        done[k] = true;
        var cheers = ['👏 درس كمان خلص — كمّل!', '💪 خطوة تانية نحو الفاينل!', '🎯 برافو — الاستمرارية هي اللي بتفرق.', '🔥 ماشي صح — درس ورا درس.'];
        showToast(cheers[Math.floor(Math.random() * cheers.length)]);
      } else delete done[k];
      saveDone(done); refreshProgress(); refreshCards();
    });
  });
  refreshProgress();

  // ---- home cards progress (dashboard) ----
  // ملحوظة: العدد الكلي من window.SITE_TOTALS (كل دروس المادة) — مش من
  // مفاتيح التقدم نفسها (اللي فيها بس الدروس المعلمة)، وإلا النسبة كانت
  // تطلع 100% دايماً. وبيتحدث مع كل تعليم درس ✅.
  function refreshCards() {
    var d = loadDone();
    var totals = window.SITE_TOTALS || {};
    function countsFor(slug) {
      var total = totals[slug] || 0, n = 0;
      Object.keys(d).forEach(function (k) { if (k.indexOf(slug + ':') === 0 && d[k]) n++; });
      return { total: total, n: n, pct: total ? Math.round(n / total * 100) : 0 };
    }
    document.querySelectorAll('.card-progress[data-subject]').forEach(function (el) {
      var c = countsFor(el.getAttribute('data-subject'));
      el.style.setProperty('--p', c.pct + '%');
      el.setAttribute('title', c.total ? ('تقدّمك: ' + c.n + ' / ' + c.total) : 'ابدأ المذاكرة من هنا');
    });
    document.querySelectorAll('[data-subject-label]').forEach(function (el) {
      var c = countsFor(el.getAttribute('data-subject-label'));
      el.textContent = c.total ? (c.pct + '% • خلصت ' + c.n + ' من ' + c.total + ' درس') : 'لسه مبدأتش';
    });
    refreshDashboard();
  }
  refreshCards();

  // ---- DASHBOARD: النسبة الكلية + ذاكر إيه دلوقتي + نقاط ضعفك ----
  // قراءة بس من التقدم المحفوظ أصلاً (checkboxes + نتائج اختبارات) — مفيش
  // أي تقدم بيتغير هنا. بتتحدث مع كل تعليم درس ✅ ومع تغيير التخزين.
  var DASH_RING_C = 327; // محيط الدائرة (r=52)
  function refreshDashboard() {
    var pctEl = document.getElementById('dashPct');
    if (!pctEl) return; // مش صفحة الداشبورد
    var d = loadDone();
    var totals = window.SITE_TOTALS || {};
    var names = window.SITE_NAMES || {};
    var totalAll = 0, doneAll = 0;
    var perSubject = [];
    Object.keys(totals).forEach(function (slug) {
      var total = totals[slug], n = 0;
      Object.keys(d).forEach(function (k) { if (k.indexOf(slug + ':') === 0 && d[k]) n++; });
      totalAll += total; doneAll += n;
      perSubject.push({ slug: slug, name: names[slug] || slug, n: n, total: total, pct: total ? Math.round(n / total * 100) : 0 });
    });
    var pct = totalAll ? Math.round(doneAll / totalAll * 100) : 0;
    pctEl.textContent = pct + '%';
    var ring = document.getElementById('dashRingFg');
    if (ring) ring.style.strokeDashoffset = String(DASH_RING_C * (1 - pct / 100));
    var dd = document.getElementById('dashDone'); if (dd) dd.textContent = doneAll;
    var dl = document.getElementById('dashLeft'); if (dl) dl.textContent = totalAll - doneAll;
    var st = document.getElementById('dashStreak'); if (st) st.textContent = streak + ' يوم';
    // ذاكر إيه دلوقتي: الدروس المتبقية بالترتيب — الأضعف أولاً (من PLAN_META)
    var nl = document.getElementById('nextList');
    if (nl) {
      var getLessons = window.getPlanLessons;
      if (!getLessons) { nl.innerHTML = '<li class="muted">بيتحمل…</li>'; }
      else {
        var next = getLessons().filter(function (l) { return !d[l.subject + ':' + l.id]; }).slice(0, 5);
        if (!next.length) nl.innerHTML = '<li>🎉 خلصت كل الدروس — راجع وحل امتحانات قديمة، وبالتوفيق في الفاينل!</li>';
        else nl.innerHTML = next.map(function (l) {
          var marks = (l.exam ? ' ⭐' : '') + (l.hasDeletions ? ' 🗑️' : '');
          return '<li><a href="subjects/' + l.subject + '.html#' + l.id + '">' + bidi(esc(l.title)) + marks + '</a><span class="mins">' + esc(l.subjectName) + ' • ~' + l.minutes + ' دقيقة</span></li>';
        }).join('');
      }
    }
    // نقاط ضعفك: أقل المواد إنجازاً + أفضل نتيجة اختبار لكل مادة.
    // عند تساوي النسبة، الأضعف في الخطة أولاً (إلكترونيات ثم فيزياء 1).
    var wl = document.getElementById('weakList');
    if (wl) {
      var best = loadJSON('fcai2-quiz-best', {});
      var wmap = {};
      if (window.PLAN_META) window.PLAN_META.subjects.forEach(function (s) { wmap[s.slug] = s.weight; });
      perSubject.sort(function (a, b) { return (a.pct - b.pct) || ((wmap[b.slug] || 0) - (wmap[a.slug] || 0)); });
      var weak = perSubject.filter(function (r) { return r.total > 0; }).slice(0, 4);
      if (weak.every(function (r) { return r.pct === 100; })) {
        wl.innerHTML = '<p>🎉 مفيش نقاط ضعف واضحة — كل المواد 100%! راجع وحل امتحانات قديمة.</p>';
      } else {
        wl.innerHTML = weak.map(function (r) {
          var b = best[r.slug];
          var note = (b === undefined) ? 'لسه مختبرتش نفسك فيها' : ('أفضل نتيجة اختبار: ' + b + '%' + (b < 60 ? ' — محتاجة مراجعة' : ''));
          return '<div class="weak-card"><div class="weak-head"><strong>' + esc(r.name) + '</strong><span>' + r.n + '/' + r.total + ' (' + r.pct + '%)</span></div>' +
            '<div class="weak-bar"><div class="weak-fill" style="width:' + r.pct + '%"></div></div>' +
            '<p class="muted">' + esc(note) + ' — <a href="subjects/' + r.slug + '.html">ابدأ من هنا ←</a></p></div>';
        }).join('');
      }
    }
  }
  window.addEventListener('storage', function () { done = loadDone(); refreshCards(); });
  // صفحة الفهرس الكامل: علّم الدروس المخلّصة وعدّاد كل مادة
  (function refreshAllLessons() {
    var root = document.getElementById('allLessonsApp');
    if (!root) return;
    var d = loadDone();
    var totals = window.SITE_TOTALS || {};
    root.querySelectorAll('.all-subject').forEach(function (sec) {
      var slug = sec.getAttribute('data-subject');
      var total = totals[slug] || 0, n = 0;
      sec.querySelectorAll('a[data-lesson]').forEach(function (a) {
        var on = !!d[slug + ':' + a.getAttribute('data-lesson')];
        a.classList.toggle('done', on);
        if (on) n++;
      });
      var c = sec.querySelector('[data-count]');
      if (c) c.textContent = total ? ('• خلصت ' + n + ' من ' + total + ' درس') : '';
    });
  })();
  window.addEventListener('storage', function () {
    var root = document.getElementById('allLessonsApp');
    if (root) location.reload();
  });

  // ---- search (header, all pages: lessons + quiz + flashcards) ----
  // الروابط في الفهرس نسبية من جذر الموقع — فمن صفحات المواد (عمق 1)
  // بتتضاف بادئة window.SITE_BASE (../) للرابط ولملف الفهرس نفسه.
  var BASE = window.SITE_BASE || '';
  var box = document.getElementById('searchBox'), res = document.getElementById('searchResults');
  var index = null;
  function doSearch(q) {
    q = (q || '').trim();
    if (!res) return;
    if (q.length < 2) { res.classList.remove('open'); res.innerHTML = ''; return; }
    if (!index) {
      fetch(BASE + 'data/search-index.json').then(function (r) { return r.json(); }).then(function (j) {
        index = j; doSearch(q);
      }).catch(function () { index = []; });
      return;
    }
    var ql = q.toLowerCase();
    var hits = index.filter(function (e) {
      return (e.text || '').toLowerCase().indexOf(ql) !== -1 || (e.subject || '').indexOf(q) !== -1;
    }).slice(0, 12);
    var labels = { lesson: '📖 درس', quiz: '🧪 سؤال', card: '🗂️ بطاقة' };
    if (!hits.length) { res.innerHTML = '<a>مفيش نتيجة مطابقة — جرّب كلمة تانية</a>'; }
    else {
      res.innerHTML = hits.map(function (h) {
        return '<a href="' + BASE + h.link + '">' + bidi(esc(h.text)) + '<small>' + (labels[h.type] || '') + ' • ' + esc(h.subject || '') + '</small></a>';
      }).join('');
    }
    res.classList.add('open');
  }
  if (box) {
    box.addEventListener('input', function () { doSearch(box.value); });
    document.addEventListener('click', function (e) { if (!e.target.closest('.top-search, .hero-search')) res.classList.remove('open'); });
  }

  // ---- TOC active highlight + back to top ----
  var tocLinks = Array.prototype.slice.call(document.querySelectorAll('.toc a[href^="#"]'));
  var heads = tocLinks.map(function (a) { return document.getElementById(a.getAttribute('href').slice(1)); }).filter(Boolean);
  if ('IntersectionObserver' in window && heads.length) {
    var obs = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          tocLinks.forEach(function (a) { a.classList.toggle('active', a.getAttribute('href') === '#' + en.target.id); });
        }
      });
    }, { rootMargin: '-80px 0px -70% 0px' });
    heads.forEach(function (h) { obs.observe(h); });
  }
  var toTop = document.getElementById('toTop');
  if (toTop) {
    window.addEventListener('scroll', function () { toTop.classList.toggle('show', window.scrollY > 600); });
    toTop.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });
  }

  // ================= DASHBOARD: خطتي للفاينل =================
  var planMeta = window.PLAN_META;
  if (planMeta) {
    var dateInput = document.getElementById('finalDate');
    var hoursSel = document.getElementById('dailyHours');
    var savedDate = localStorage.getItem('fcai2-final-date') || '';
    var savedHours = localStorage.getItem('fcai2-daily-hours') || '3';
    if (dateInput) dateInput.value = savedDate;
    if (hoursSel) hoursSel.value = savedHours;
    if (dateInput) dateInput.addEventListener('change', function () {
      localStorage.setItem('fcai2-final-date', dateInput.value); renderPlan();
    });
    if (hoursSel) hoursSel.addEventListener('change', function () {
      localStorage.setItem('fcai2-daily-hours', hoursSel.value); renderPlan();
    });
    document.querySelectorAll('[data-clear-date]').forEach(function (b) {
      b.addEventListener('click', function () {
        localStorage.removeItem('fcai2-final-date');
        if (dateInput) dateInput.value = '';
        renderPlan();
      });
    });

    function allLessons() {
      var out = [];
      planMeta.subjects.forEach(function (s) {
        s.lessons.forEach(function (l) {
          out.push({ subject: s.slug, subjectName: s.name, weight: s.weight, id: l.id, title: l.title, minutes: l.minutes, exam: !!l.exam, hasDeletions: !!l.hasDeletions });
        });
      });
      out.sort(function (a, b) { return (b.weight - a.weight) || (a.subject < b.subject ? -1 : 1); });
      return out;
    }
    // الداشبورد بيستخدم نفس ترتيب الدروس (الأضعف أولاً) في «ذاكر إيه دلوقتي»
    window.getPlanLessons = allLessons;

    function renderPlan() {
      var d = loadDone();
      var lessons = allLessons();
      var remaining = lessons.filter(function (l) { return !d[l.subject + ':' + l.id]; });
      var dailyH = parseInt((hoursSel && hoursSel.value) || '3', 10);
      var today = new Date(); today.setHours(0, 0, 0, 0);
      var daysLeft, estimated = false, dateLabel = '';
      var dv = (dateInput && dateInput.value) || savedDate;
      if (dv) {
        var fd = new Date(dv);
        fd.setHours(0, 0, 0, 0);
        daysLeft = Math.round((fd - today) / 86400000);
        dateLabel = fd.toLocaleDateString('ar-EG');
      } else {
        daysLeft = 21; estimated = true; // تقدير غير مؤكد: ~3 أسابيع — يتعدل لما مينا يدخل التاريخ الرسمي
      }
      if (daysLeft < 0) daysLeft = 0;
      var reviewDays = daysLeft >= 15 ? 5 : daysLeft >= 10 ? 4 : daysLeft; // آخر 4-5 أيام مراجعة؛ ولو فاضل أقل من 10 أيام يبقى كل اللي فاضل مراجعة
      var learnDays = Math.max(daysLeft - reviewDays, 0);
      var perDay = learnDays > 0 ? Math.ceil(remaining.length / learnDays) : 0;
      var fridays = 0;
      for (var i = 0; i < daysLeft; i++) {
        var dd = new Date(today.getTime() + i * 86400000);
        if (dd.getDay() === 5) fridays++;
      }
      var totalHours = daysLeft * dailyH + fridays * (6 - dailyH);
      var el = function (id) { return document.getElementById(id); };
      if (el('planDays')) el('planDays').textContent = daysLeft + (estimated ? ' (تقديري)' : '');
      if (el('planHours')) el('planHours').textContent = '≈ ' + totalHours + ' ساعة';
      if (el('planLeft')) el('planLeft').textContent = remaining.length + ' درس';
      if (el('planPerDay')) el('planPerDay').textContent = learnDays > 0 ? perDay + ' درس/يوم' : 'مراجعة';
      if (el('planDateLabel')) el('planDateLabel').textContent = estimated ? 'التاريخ لسه مش رسمي — الخطة مبنية على تقدير ~21 يوم (حوالي 23 ديسمبر)، وعدّل التاريخ لما يتأكد رسمياً.' : ('تاريخ الفاينل: ' + dateLabel);
      var warn = el('planWarn');
      var budgetMin = dailyH * 60;
      var fitCount = 0, acc = 0;
      remaining.forEach(function (l) { if (acc + l.minutes <= budgetMin) { acc += l.minutes; fitCount++; } });
      if (warn) {
        if (learnDays === 0) warn.textContent = 'إنت في أيام المراجعة: مفيش دروس جديدة — راجع وحل فاينلات قديمة.';
        else if (perDay > fitCount && fitCount > 0) warn.textContent = 'الخطة ضاغطة: محتاج ' + perDay + ' درس في اليوم، ووقتك يكفي تقريباً ' + fitCount + ' — ركّز على الإلكترونيات والفيزياء الأول، والباقي مراجعة سريعة.';
        else warn.textContent = '';
        warn.style.display = warn.textContent ? 'block' : 'none';
      }
      var list = el('todayList');
      if (list) {
        if (learnDays === 0) {
          list.innerHTML = '<li><span>📝 حل فاينل قديم كامل من قسم «أنماط الامتحانات» في الإلكترونيات</span><span class="mins">~60 دقيقة</span></li>' +
            '<li><span>📝 حل فاينل قديم كامل من قسم «أنماط الامتحانات» في فيزياء 1</span><span class="mins">~60 دقيقة</span></li>' +
            '<li><span>🗂️ <a href="flashcards.html?scope=weakest">مراجعة بطاقات الإلكترونيات والفيزياء (15 دقيقة)</a></span><span class="mins">15 دقيقة</span></li>' +
            '<li><span>🧪 <a href="quiz.html?scope=weakest">اختبار سريع على الأضعف</a></span><span class="mins">20 دقيقة</span></li>';
        } else {
          var items = [], mins = 0;
          remaining.forEach(function (l) {
            if (mins + l.minutes <= budgetMin) { mins += l.minutes; items.push(l); }
          });
          if (!items.length && remaining.length) items = [remaining[0]];
          list.innerHTML = items.map(function (l) {
            var marks = (l.exam ? ' ⭐' : '') + (l.hasDeletions ? ' 🗑️' : '');
            return '<li><a href="subjects/' + l.subject + '.html#' + l.id + '">' + bidi(esc(l.title)) + marks + '</a><span class="mins">' + esc(l.subjectName) + ' • ~' + l.minutes + ' دقيقة</span></li>';
          }).join('') || '<li>🎉 خلصت كل الدروس — راجع وحل امتحانات قديمة.</li>';
        }
      }
      var fr = el('planFriday');
      if (fr) fr.textContent = 'يوم الجمعة 6 ساعات: ' + (learnDays === 0 ? 'مراجعة وحل فاينلات قديمة.' : 'كمّل دروس الأسبوع + مراجعة أسبوعية وحل امتحان قديم كامل.');
    }
    renderPlan();
    refreshDashboard(); // بعد ما getPlanLessons اتعرّف — عشان «ذاكر إيه دلوقتي» يتملي
    window.addEventListener('storage', function () { done = loadDone(); renderPlan(); refreshDashboard(); });
  }

  // ---- flashcards due count on home ----
  // drops the stale "undefined" key written before cards had ids (it used to
  // mark every card as reviewed at once); harmless leftovers are purged once.
  function loadCardState() {
    var st = loadJSON('fcai2-cards', {});
    if (Object.prototype.hasOwnProperty.call(st, 'undefined')) { delete st.undefined; saveJSON('fcai2-cards', st); }
    return st;
  }
  var dueEl = document.getElementById('dueCount');
  if (dueEl) {
    fetch('data/flashcards.json').then(function (r) { return r.json(); }).then(function (cards) {
      var st = loadCardState();
      var today = new Date(); today.setHours(0, 0, 0, 0);
      var due = cards.filter(function (c) {
        var nx = st[c.id];
        return !nx || new Date(nx) <= today;
      }).length;
      dueEl.textContent = due + ' بطاقة مستحقة النهاردة';
    }).catch(function () { dueEl.textContent = ''; });
  }

  // ================= TEACHER PANEL + MINI QUIZ (subject pages) =================
  function firstSentences(text, n) {
    var parts = String(text || '').split(/(?<=[.!؟])\s+/).filter(function (s) { return s.trim().length > 15; });
    return parts.slice(0, n);
  }
  function renderQuestion(q, mount, onDone) {
    mount.innerHTML = '';
    var boxEl = document.createElement('div');
    boxEl.className = 'mini-quiz';
    var t = document.createElement('div'); t.className = 'q-text'; t.innerHTML = bidi(esc(q.q)); boxEl.appendChild(t);
    if (q.diagram) {
      var dg = document.createElement('div'); dg.className = 'q-diagram';
      dg.innerHTML = circuitSVG({ type: q.diagram.type, labels: q.diagram.labels || {}, name: q.diagram.type }) +
        '<div class="diagram-note">' + (q.diagram.generic
          ? '⚠️ رسمة توضيحية عامة لنوع المسألة — مش رسمة المسألة الأصلية من ملفات المنهج (المسألة دي محتاجة رسمتها من ملف المصدر).'
          : '✓ الرسمة مرسومة من قيم المسألة في الملاحظات.') + '</div>';
      boxEl.appendChild(dg);
    }
    if (q.source === 'review') {
      var rb = document.createElement('span'); rb.className = 'review-badge'; rb.textContent = 'سؤال مراجعة من عنوان الدرس'; boxEl.appendChild(rb);
    }
    var opts = document.createElement('div'); opts.className = 'opts';
    var choices = q.type === 'mcq' ? q.options : ['صح', 'خطأ'];
    var answered = false;
    choices.forEach(function (c, i) {
      var b = document.createElement('button'); b.type = 'button'; b.innerHTML = bidi(esc(c));
      b.addEventListener('click', function () {
        if (answered) return; answered = true;
        var ok = q.type === 'mcq' ? (i === q.answer) : ((i === 0) === q.answer);
        b.classList.add(ok ? 'correct' : 'wrong');
        if (!ok) {
          var ci = q.type === 'mcq' ? q.answer : (q.answer ? 0 : 1);
          opts.children[ci].classList.add('correct');
        }
        Array.prototype.forEach.call(opts.children, function (x) { x.disabled = true; });
        var fb = document.createElement('div'); fb.className = 'q-feedback ' + (ok ? 'good' : 'bad');
        fb.textContent = ok ? '✓ صح — برافو!' : '✗ مش دي — شوف الشرح:';
        boxEl.appendChild(fb);
        if (q.explanation) {
          var ex = document.createElement('div'); ex.className = 'q-explain'; ex.innerHTML = bidi(esc(q.explanation)); boxEl.appendChild(ex);
        }
        renderMath(boxEl);
        if (onDone) onDone(ok);
      });
      opts.appendChild(b);
    });
    boxEl.appendChild(opts);
    mount.appendChild(boxEl);
    renderMath(boxEl);
  }

  document.querySelectorAll('.mini-quiz-slot').forEach(function (slot) {
    var lid = slot.getAttribute('data-lesson');
    var qs = (window.LESSON_QUIZ && window.LESSON_QUIZ[lid]) || [];
    var idx = 0;
    var nextBtn = slot.parentElement.querySelector('[data-next-q]');
    function show() {
      if (!qs.length) { slot.innerHTML = '<p class="muted">لسه مفيش سؤال مربوط بالدرس ده — راجع «اقرأ الدرس كاملاً».</p>'; return; }
      renderQuestion(qs[idx % qs.length], slot);
    }
    show();
    if (nextBtn) nextBtn.addEventListener('click', function () { idx++; show(); });
  });

  // ================= LESSON STEPS: درس خطوة بخطوة =================
  // حبوب خطوات + سابق/تالي + أسهم الكيبورد (في RTL السهم الأيسر بيقدّم،
  // زي الموقع المرجعي) + شريط تقدم + «الخطوة X من N». الروابط العميقة
  // (#solve-<lessonId> من بنك الأسئلة) بتفتح الخطوة الصح قبل التمرير.
  function activateStep(container, idx) {
    var panels = container.querySelectorAll('.lesson-step');
    var pills = container.querySelectorAll('.step-pill');
    if (!panels.length) return;
    idx = Math.max(0, Math.min(panels.length - 1, idx));
    panels.forEach(function (p, i) { p.classList.toggle('active', i === idx); });
    pills.forEach(function (p, i) {
      p.classList.toggle('active', i === idx);
      p.setAttribute('aria-current', i === idx ? 'step' : 'false');
    });
    var fill = container.querySelector('.steps-fill');
    if (fill) fill.style.width = ((idx + 1) / panels.length * 100) + '%';
    var label = container.querySelector('.steps-label');
    if (label) label.textContent = 'الخطوة ' + (idx + 1) + ' من ' + panels.length;
    var prev = container.querySelector('.step-prev');
    var next = container.querySelector('.step-next');
    if (prev) prev.disabled = idx === 0;
    if (next) {
      if (idx === panels.length - 1) { next.disabled = true; next.textContent = '🎉 دي آخر خطوة'; }
      else {
        next.disabled = false;
        var nt = pills[idx + 1] ? pills[idx + 1].getAttribute('data-title') : '';
        next.textContent = 'الخطوة التالية (' + nt + ') ◀';
      }
    }
    container.setAttribute('data-current', String(idx));
  }
  document.querySelectorAll('.lesson-steps').forEach(function (container) {
    var pills = container.querySelectorAll('.step-pill');
    pills.forEach(function (pill, i) {
      pill.addEventListener('click', function () { activateStep(container, i); });
    });
    var prev = container.querySelector('.step-prev');
    var next = container.querySelector('.step-next');
    function cur() { return parseInt(container.getAttribute('data-current') || '0', 10); }
    if (prev) prev.addEventListener('click', function () { activateStep(container, cur() - 1); });
    if (next) next.addEventListener('click', function () { activateStep(container, cur() + 1); });
    container.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); activateStep(container, cur() + 1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); activateStep(container, cur() - 1); }
    });
    activateStep(container, 0);
  });
  // روابط عميقة: #solve-<lessonId> أو #ex-<lessonId> بتفتح خطوتها الأول
  (function revealHashTarget() {
    var hashId = '';
    try { hashId = decodeURIComponent(location.hash.slice(1)); } catch (e) { hashId = location.hash.slice(1); }
    if (!hashId) return;
    var target = document.getElementById(hashId);
    if (!target) return;
    var step = target.closest ? target.closest('.lesson-step') : null;
    if (step) {
      var cont = step.closest('.lesson-steps');
      if (cont) activateStep(cont, parseInt(step.getAttribute('data-step'), 10));
    }
    setTimeout(function () { if (target.scrollIntoView) target.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 60);
  })();

  document.querySelectorAll('.teacher').forEach(function (panel) {
    var lid = panel.getAttribute('data-lesson');
    var L = (window.LESSON_DATA && window.LESSON_DATA[lid]) || null;
    var out = panel.querySelector('.teacher-out');
    var btns = panel.querySelectorAll('[data-mode]');
    btns.forEach(function (b) {
      b.addEventListener('click', function () {
        btns.forEach(function (x) { x.classList.remove('active'); });
        b.classList.add('active');
        var mode = b.getAttribute('data-mode');
        if (!L) { out.textContent = 'بيانات الدرس مش متاحة.'; return; }
        if (mode === 'simple') {
          var sents = firstSentences(L.plain, 3);
          out.innerHTML = '<strong>ببساطة:</strong><br>' + bidi(esc(sents.join(' '))) +
            (L.terms && L.terms.length ? '<br><br><strong>كلمات مفتاحية:</strong> ' + bidi(esc(L.terms.join('، '))) : '');
        } else if (mode === 'example') {
          var ex = document.getElementById('ex-' + lid);
          out.textContent = L.hasExample ? 'المثال المحلول موجود فوق في قسم 📝 مثال محلول — هنزلك عليه دلوقتي.' : 'الدرس ده نظري أكتر — مفيهوش مثال محلول منفصل، والمثال موجود جوه الشرح الكامل تحت.';
          if (ex) {
            var stp = ex.closest('.lesson-step');
            if (stp) { var cnt = stp.closest('.lesson-steps'); if (cnt) activateStep(cnt, parseInt(stp.getAttribute('data-step'), 10)); }
            if (ex.scrollIntoView) ex.scrollIntoView({ behavior: 'smooth', block: 'center' }); ex.style.outline = '3px solid var(--accent)'; setTimeout(function () { ex.style.outline = ''; }, 2500);
          }
        } else if (mode === 'quiz') {
          var qs = (window.LESSON_QUIZ && window.LESSON_QUIZ[lid]) || [];
          if (!qs.length) { out.textContent = 'مفيش سؤال مربوط بالدرس ده دلوقتي.'; }
          else { out.innerHTML = ''; renderQuestion(qs[0], out); }
        } else if (mode === 'summary') {
          var pts = (L.points || []).slice(0, 3);
          out.innerHTML = '<strong>ملخص 5 دقائق:</strong><ul>' + pts.map(function (p) { return '<li>' + bidi(esc(p)) + '</li>'; }).join('') + '</ul>' +
            (L.mistake ? '<strong>⚠️ انتبه:</strong> ' + bidi(esc(L.mistake)) : '') + '<br><span class="muted">راجع النقط دي تاني بعد ساعة — الاسترجاع هو اللي بيثبّت.</span>';
        } else if (mode === 'howto') {
          var m = L.minutes || 25;
          out.innerHTML = '<strong>إزاي تذاكر الدرس ده في ~' + m + ' دقيقة:</strong><ol>' +
            '<li>اقرأ الهدف في سطر واحد (دقيقتين) — اعرف إنت رايح فين.</li>' +
            '<li>اقرأ «الفكرة ببساطة» بس (5 دقائق) — متدخلش في التفاصيل الأول.</li>' +
            '<li>غطّ المثال وحاول تحلّه بنفسك قبل ما تشوف الحل (~10 دقائق).</li>' +
            '<li>اختبر نفسك فوراً من الأسئلة اللي فوق (5 دقائق) — من غير ما تبص على الشرح.</li>' +
            '<li>اكتب من ذاكرتك سطرين: الفكرة + الخطأ الشائع (3 دقائق).</li></ol>' +
            '<span class="muted">لو وقفت في خطوة، اسأل عبد بالزرار اللي تحت.</span>';
        }
      });
    });
    var ask = panel.querySelector('.ask-abd');
    if (ask) ask.addEventListener('click', function () {
      if (!L) return;
      var prompt = 'أنا مينا، طالب سنة أولى FCAI هندسة برمجيات. بذاكر درس «' + L.title + '» في مادة «' + (panel.getAttribute('data-subject-name') || '') + '».\n' +
        'الهدف من الدرس: ' + (L.goal || '') + '\n' +
        'اشرح لي الدرس ده ببساطة وبمثال واحد، وقولي أذاكره إزاي في وقت قصير، واختبرني بسؤالين في الآخر.';
      function done2(ok) {
        var s = panel.querySelector('.copy-ok');
        if (s) s.textContent = ok ? '✓ اتنسخ — الصقه في الشات مع عبد.' : 'النسخ التلقائي مش شغال — انسخ النص ده يدوياً.';
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(prompt).then(function () { done2(true); }, function () { done2(false); });
      } else {
        var ta = document.createElement('textarea'); ta.value = prompt; document.body.appendChild(ta);
        ta.select(); try { document.execCommand('copy'); done2(true); } catch (e) { done2(false); }
        document.body.removeChild(ta);
      }
    });
  });

  // ================= QUIZ PAGE =================
  var quizRoot = document.getElementById('quizApp');
  if (quizRoot) {
    var allQ = null, session = [], qi = 0, score = 0;
    var qEl = document.getElementById('quizCard');
    var scoreEl = document.getElementById('quizScore');
    var params = new URLSearchParams(location.search);
    var scopeSel = document.getElementById('quizScope');
    var typeSel = document.getElementById('quizType');
    var countSel = document.getElementById('quizCount');
    var sourceSel = document.getElementById('quizSource');
    if (params.get('scope')) scopeSel.value = params.get('scope');
    if (params.get('subject')) scopeSel.value = params.get('subject');
    if (params.get('exam') && sourceSel) sourceSel.value = 'exam';
    fetch('data/quizzes.json').then(function (r) { return r.json(); }).then(function (j) {
      allQ = j;
      document.getElementById('quizStart').addEventListener('click', startQuiz);
      qEl.innerHTML = '<p class="muted">اختار النطاق واضغط «ابدأ الاختبار». عدد الأسئلة المتاح: <strong>' + allQ.length + '</strong> سؤال.</p>';
    });
    function startQuiz() {
      var scope = scopeSel.value, type = typeSel.value;
      var pool = allQ.filter(function (q) {
        if (scope === 'weakest') return q.subject === 'electronics' || q.subject === 'physics1';
        if (scope !== 'all') return q.subject === scope;
        return true;
      });
      if (params.get('lesson')) pool = pool.filter(function (q) { return q.lessonId === params.get('lesson'); });
      if (type !== 'all') pool = pool.filter(function (q) { return q.type === type; });
      var src = sourceSel ? sourceSel.value : 'all';
      if (src === 'exam') pool = pool.filter(function (q) { return q.exam; });
      else if (src === 'review') pool = pool.filter(function (q) { return q.source === 'review'; });
      pool = pool.slice().sort(function () { return Math.random() - 0.5; });
      var n = countSel.value === 'all' ? pool.length : parseInt(countSel.value, 10);
      session = pool.slice(0, n); qi = 0; score = 0;
      if (!session.length) { qEl.innerHTML = '<p>مفيش أسئلة في النطاق ده.</p>'; return; }
      showQ();
    }
    function showQ() {
      var q = session[qi];
      scoreEl.textContent = 'السؤال ' + (qi + 1) + ' من ' + session.length + ' • النتيجة: ' + score + ' صح';
      renderQuestion(q, qEl, function (ok) {
        if (ok) score++;
        var nav = document.createElement('div'); nav.style.marginTop = '12px';
        var solve = document.createElement('a');
        solve.href = 'subjects/' + q.subject + '.html#solve-' + q.lessonId;
        solve.textContent = '🧩 شوف طريقة حل أسئلة الدرس ده';
        solve.style.display = 'block'; solve.style.marginBottom = '8px';
        nav.appendChild(solve);
        var nb = document.createElement('button'); nb.className = 'ask-abd'; nb.textContent = qi + 1 < session.length ? 'السؤال اللي بعده ←' : 'شوف النتيجة';
        nb.addEventListener('click', function () {
          qi++;
          if (qi < session.length) showQ();
          else finishQuiz();
        });
        nav.appendChild(nb); qEl.appendChild(nav);
        scoreEl.textContent = 'السؤال ' + (qi + 1) + ' من ' + session.length + ' • النتيجة: ' + score + ' صح';
      });
    }
    function finishQuiz() {
      var pct = session.length ? Math.round(score / session.length * 100) : 0;
      qEl.innerHTML = '<h3>النتيجة: ' + score + ' / ' + session.length + ' (' + pct + '%)</h3>' +
        '<p>' + (pct >= 85 ? '🎉 ممتاز — الدرس ده متثبّت. كمّل اللي بعده.' : pct >= 60 ? '👍 كويس — راجع الأخطاء من الشرح وارجع اختبر نفسك تاني.' : '📖 لسه محتاج مذاكرة — ارجع للدرس واقرأ «الفكرة ببساطة» والمثال، وبعدين عيد الاختبار.') + '</p>' +
        '<p><a href="quiz.html">اختبار جديد</a> • <a href="index.html">ارجع للخطة</a></p>';
      var best = loadJSON('fcai2-quiz-best', {});
      var key = scopeSel.value;
      if (!best[key] || pct > best[key]) { best[key] = pct; saveJSON('fcai2-quiz-best', best); }
    }
  }

  // ================= FLASHCARDS PAGE =================
  var fcRoot = document.getElementById('fcApp');
  if (fcRoot) {
    var cards = null, deck = [], ci = 0, flipped = false;
    var params2 = new URLSearchParams(location.search);
    var fcScope = document.getElementById('fcScope');
    if (params2.get('scope')) fcScope.value = params2.get('scope');
    fetch('data/flashcards.json').then(function (r) { return r.json(); }).then(function (j) {
      cards = j;
      document.getElementById('fcStart').addEventListener('click', startDeck);
      document.getElementById('fcCard').innerHTML = '<p class="muted">عدد البطاقات: <strong>' + cards.length + '</strong> — دوس «ابدأ مراجعة 15 دقيقة».</p>';
    });
    function startDeck() {
      var scope = fcScope.value;
      var st = loadCardState();
      var today = new Date(); today.setHours(0, 0, 0, 0);
      var pool = cards.filter(function (c) {
        if (scope === 'weakest') return c.subject === 'electronics' || c.subject === 'physics1';
        if (scope !== 'all') return c.subject === scope;
        return true;
      });
      var due = pool.filter(function (c) { var nx = st[c.id]; return !nx || new Date(nx) <= today; });
      var rest = pool.filter(function (c) { var nx = st[c.id]; return nx && new Date(nx) > today; });
      deck = due.concat(rest).slice(0, 12); // ~15 دقيقة
      ci = 0;
      if (!deck.length) { document.getElementById('fcCard').innerHTML = '<p>مفيش بطاقات في النطاق ده.</p>'; return; }
      showCard();
    }
    function showCard() {
      flipped = false;
      var c = deck[ci];
      var el = document.getElementById('fcCard');
      el.innerHTML = '<div class="fc-front">' + bidi(esc(c.front)) + '</div><div class="fc-hint">دوس على البطاقة عشان تشوف الإجابة</div><div class="fc-back" style="display:none">' + bidi(esc(c.back)) + '</div><div class="fc-hint">' + esc(c.subjectName) + '</div>';
      document.getElementById('fcProgress').textContent = 'بطاقة ' + (ci + 1) + ' من ' + deck.length;
      document.getElementById('fcBtns').style.display = 'none';
      renderMath(el);
      el.onclick = function () {
        if (flipped) return; flipped = true;
        el.querySelector('.fc-front').style.display = 'none';
        el.querySelector('.fc-back').style.display = 'block';
        document.getElementById('fcBtns').style.display = 'flex';
      };
    }
    function mark(known) {
      var c = deck[ci];
      var st = loadCardState();
      var nx = new Date(); nx.setHours(0, 0, 0, 0);
      nx.setDate(nx.getDate() + (known ? 3 : 1)); // عارف: بعد 3 أيام — لسه: بكره (مراجعة متباعدة)
      st[c.id] = nx.toISOString().slice(0, 10);
      saveJSON('fcai2-cards', st);
      ci++;
      if (ci < deck.length) showCard();
      else {
        document.getElementById('fcCard').innerHTML = '<h3>🎉 خلصت مراجعة اليوم!</h3><p>راجعت ' + deck.length + ' بطاقة. البطاقات اللي عرفتها هترجع بعد 3 أيام، واللي لسه هترجع بكره.</p>';
        document.getElementById('fcBtns').style.display = 'none';
        document.getElementById('fcProgress').textContent = '';
      }
    }
    document.getElementById('fcKnown').addEventListener('click', function () { mark(true); });
    document.getElementById('fcUnknown').addEventListener('click', function () { mark(false); });
  }
  // ================= GLOSSARY PAGE =================
  var glossRoot = document.getElementById('glossaryApp');
  if (glossRoot) {
    var gSearch = document.getElementById('glossarySearch');
    var gSubject = document.getElementById('glossarySubject');
    var gCount = document.getElementById('glossaryCount');
    var gParams = new URLSearchParams(location.search);
    if (gParams.get('subject') && gSubject) gSubject.value = gParams.get('subject');
    function filterGlossary() {
      var q = (gSearch ? gSearch.value : '').trim().toLowerCase();
      var sub = gSubject ? gSubject.value : 'all';
      var shown = 0, total = 0;
      document.querySelectorAll('.gloss-subject').forEach(function (sec) {
        var secShown = 0;
        sec.querySelectorAll('.gloss-row').forEach(function (row) {
          total++;
          var ok = (sub === 'all' || sec.getAttribute('data-subject') === sub) &&
            (!q || (row.getAttribute('data-text') || '').indexOf(q) !== -1);
          row.style.display = ok ? '' : 'none';
          if (ok) { shown++; secShown++; }
        });
        sec.style.display = secShown ? '' : 'none';
        sec.querySelectorAll('h3').forEach(function (h) {
          var any = false;
          var next = h.nextElementSibling;
          if (next && next.classList.contains('gloss-list')) {
            next.querySelectorAll('.gloss-row').forEach(function (r) { if (r.style.display !== 'none') any = true; });
          }
          h.style.display = any ? '' : 'none';
          if (next && next.classList.contains('gloss-list')) next.style.display = any ? '' : 'none';
        });
      });
      if (gCount) gCount.textContent = shown === total ? '' : ('الظاهر: ' + shown + ' مصطلح من ' + total);
    }
    if (gSearch) gSearch.addEventListener('input', filterGlossary);
    if (gSubject) gSubject.addEventListener('change', filterGlossary);
    filterGlossary();
  }
    // ================= LEVEL MODAL: متابعة مستواك =================
  // نجوم لكل مادة + ستريك أيام + مستوى + شارات — كلها محسوبة من التقدم
  // المحفوظ أصلاً (checkboxes في fcai2-done-v1 + نتائج الاختبارات +
  // البطاقات). مفيش أي تقدم بيتغير أو بيتكسر هنا — قراءة بس.
  var levelBtn = document.getElementById('levelBtn');
  var levelModal = document.getElementById('levelModal');
  var levelBody = document.getElementById('levelBody');
  function starsFor(pct, total) {
    if (!total) return '☆☆☆☆☆';
    var n = pct >= 100 ? 5 : Math.floor(pct / 20);
    return '★★★★★'.slice(0, n) + '☆☆☆☆☆'.slice(0, 5 - n);
  }
  function renderLevel() {
    if (!levelBody) return;
    var d = loadDone();
    var totals = window.SITE_TOTALS || {};
    var names = window.SITE_NAMES || {};
    var rows = [], totalDone = 0, totalAll = 0, totalStars = 0;
    Object.keys(totals).forEach(function (slug) {
      var total = totals[slug];
      var n = 0;
      Object.keys(d).forEach(function (k) { if (k.indexOf(slug + ':') === 0 && d[k]) n++; });
      totalDone += n; totalAll += total;
      var pct = total ? Math.round(n / total * 100) : 0;
      totalStars += pct >= 100 ? 5 : Math.floor(pct / 20);
      rows.push({ slug: slug, name: names[slug] || slug, n: n, total: total, pct: pct });
    });
    rows.sort(function (a, b) { return b.pct - a.pct; });
    var level = totalDone >= 167 ? '🏆 أسطورة الفاينل' : totalDone >= 100 ? '🥇 قريب من القمة' : totalDone >= 50 ? '🥈 متفوق' : totalDone >= 20 ? '🥉 مثابر' : totalDone >= 5 ? '💪 مجتهد' : '🌱 مبتدئ';
    var best = loadJSON('fcai2-quiz-best', {});
    var bestPct = 0;
    Object.keys(best).forEach(function (k) { if (best[k] > bestPct) bestPct = best[k]; });
    var cardsDone = Object.keys(loadJSON('fcai2-cards', {})).length;
    var badges = [
      { t: '👣 أول خطوة', ok: totalDone >= 1 },
      { t: '📖 10 دروس', ok: totalDone >= 10 },
      { t: '📚 50 درساً', ok: totalDone >= 50 },
      { t: '🎓 100 درس', ok: totalDone >= 100 },
      { t: '⭐ أول مادة كاملة', ok: rows.some(function (r) { return r.total && r.n === r.total; }) },
      { t: '🔥 ستريك 3 أيام', ok: streak >= 3 },
      { t: '🔥🔥 ستريك 7 أيام', ok: streak >= 7 },
      { t: '🎯 نتيجة 85%+ في اختبار', ok: bestPct >= 85 },
      { t: '🗂️ راجعت 5 بطاقات', ok: cardsDone >= 5 },
    ];
    levelBody.innerHTML =
      '<p class="level-summary"><strong>' + level + '</strong> • خلصت <strong>' + totalDone + ' / ' + totalAll + '</strong> درس • <strong>' + totalStars + ' ⭐</strong> • ستريك <strong>' + streak + ' يوم</strong>' + (streak ? ' 🔥' : '') + '</p>' +
      '<p class="muted">' + (streak ? 'بتذاكر كل يوم — الاستمرارية هي اللي بتفرق، مش عدد الساعات.' : 'ابدأ النهاردة: درس واحد بس يفتح الستريك.') + '</p>' +
      rows.map(function (r) {
        return '<div class="level-row"><span>' + esc(r.name) + '</span><span class="stars">' + starsFor(r.pct, r.total) + '</span><span>' + r.n + '/' + r.total + ' (' + r.pct + '%)</span></div>';
      }).join('') +
      '<h3>🏅 شارات الإنجاز</h3><div class="badge-grid">' +
      badges.map(function (b) { return '<span class="badge' + (b.ok ? ' earned' : ' locked') + '">' + (b.ok ? '✓ ' : '🔒 ') + esc(b.t) + '</span>'; }).join('') +
      '</div>' +
      '<p class="muted">التقدم ده مبني على علامات ✅ اللي علمتها في الدروس — مفيش حاجة اتغيرت في تقدّمك الحالي.</p>' +
      '<button type="button" class="ask-abd" id="levelReset">🗑️ تصفير التقدم (من الأول)</button>';
    var rs = document.getElementById('levelReset');
    if (rs) rs.addEventListener('click', function () {
      if (!confirm('هتمسح كل التقدم المحفوظ (الدروس والبطاقات ونتائج الاختبارات والستريك) وتبدأ من الأول؟')) return;
      ['fcai2-done-v1', 'fcai2-cards', 'fcai2-quiz-best', 'fcai2-visit-days'].forEach(function (k) { localStorage.removeItem(k); });
      location.reload();
    });
  }
  if (levelBtn && levelModal) {
    levelBtn.addEventListener('click', function () { renderLevel(); levelModal.hidden = false; });
    var lc = document.getElementById('levelClose');
    if (lc) lc.addEventListener('click', function () { levelModal.hidden = true; });
    levelModal.addEventListener('click', function (e) { if (e.target === levelModal) levelModal.hidden = true; });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') levelModal.hidden = true; });
  }
})();
