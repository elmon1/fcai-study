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

  // ---- sound: نغمات خفيفة (زي المعمل) مع زرار كتم في الهيدر ----
  var SOUND_KEY = 'fcai2-sound';
  var soundOn = true;
  try { soundOn = localStorage.getItem(SOUND_KEY) !== '0'; } catch (e) {}
  var SOUND_SVG_ON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>';
  var SOUND_SVG_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>';
  function beep(freq, dur) {
    if (!soundOn) return;
    try {
      var ac = beep._ac || (beep._ac = new (window.AudioContext || window.webkitAudioContext)());
      var o = ac.createOscillator(), g = ac.createGain();
      o.frequency.value = freq || 660; o.type = 'sine';
      g.gain.setValueAtTime(0.05, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + (dur || 0.15));
      o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + (dur || 0.15));
    } catch (e) {}
  }
  function beepOk() { beep(880, 0.12); }
  function beepBad() { beep(200, 0.2); }
  function beepTick() { beep(520, 0.07); }
  function beepWin() { var i = 0; [523, 659, 784].forEach(function (f) { setTimeout(function () { beep(f, 0.14); }, i++ * 110); }); }
  var soundBtn = document.getElementById('soundBtn');
  function renderSoundBtn() {
    if (!soundBtn) return;
    soundBtn.innerHTML = soundOn ? SOUND_SVG_ON : SOUND_SVG_OFF;
    soundBtn.setAttribute('aria-pressed', soundOn ? 'true' : 'false');
    soundBtn.style.opacity = soundOn ? '1' : '.45';
  }
  if (soundBtn) soundBtn.addEventListener('click', function () {
    soundOn = !soundOn;
    try { localStorage.setItem(SOUND_KEY, soundOn ? '1' : '0'); } catch (e) {}
    renderSoundBtn();
    if (soundOn) beepOk();
  });
  renderSoundBtn();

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
  // ---- تطبيع عربي للبحث والفلاتر: همزات/تاء مربوطة/ألف مقصورة/تشكيل/تطويل ----
  function normAr(s) {
    return String(s == null ? '' : s).toLowerCase()
      .replace(/[ً-ْٰـ]/g, '')
      .replace(/[إأآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
      .replace(/ؤ/g, 'و').replace(/ئ/g, 'ي');
  }
  function normAttr(el, attr) {
    if (!el._normCache) el._normCache = {};
    if (el._normCache[attr] === undefined) el._normCache[attr] = normAr(el.getAttribute(attr) || '');
    return el._normCache[attr];
  }
  // ---- سجل محاولات الكويز: مفتاح مُصدَّر + سقف 200 + تحقق عند القراءة ----
  // كل محاولة: {t, mode, scope, total, scored, correct, pct, durSec,
  //              subjects:{slug:{scored,correct}}} — الأساس لأي تحليل ضعف لاحقاً.
  var ATTEMPTS_KEY = 'fcai2-attempts-v1';
  function loadAttempts() {
    try {
      var raw = JSON.parse(localStorage.getItem(ATTEMPTS_KEY) || 'null');
      var list = (raw && raw.v === 1 && Array.isArray(raw.items)) ? raw.items
        : (Array.isArray(raw) ? raw : []);
      return list.filter(function (a) {
        return a && typeof a === 'object' && isFinite(a.t) && isFinite(a.total) && a.total > 0;
      });
    } catch (e) { return []; }
  }
  function recordAttempt(a) {
    try {
      var list = loadAttempts();
      list.push(a);
      if (list.length > 200) list = list.slice(list.length - 200);
      localStorage.setItem(ATTEMPTS_KEY, JSON.stringify({ v: 1, items: list }));
    } catch (e) {}
  }
  function bestFromAttempts(slug) {
    var best = null;
    loadAttempts().forEach(function (a) {
      var s = a.subjects && a.subjects[slug];
      if (s && s.scored > 0) {
        var p = Math.round(s.correct / s.scored * 100);
        if (best === null || p > best) best = p;
      }
    });
    return best;
  }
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
  // ---- حركة حية: عدّ تصاعدي + احتفال خفيف (يحترم prefers-reduced-motion) ----
  var REDUCED = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var AV = window.ASSET_V ? '?v=' + window.ASSET_V : '';
  function animateNum(el, to, suffix) {
    if (!el) return;
    suffix = suffix || '';
    var from = parseInt(el.textContent, 10); if (isNaN(from)) from = 0;
    if (REDUCED || from === to) { el.textContent = to + suffix; return; }
    var t0 = null, dur = 600;
    function step(ts) {
      if (!t0) t0 = ts;
      var p = Math.min(1, (ts - t0) / dur);
      el.textContent = Math.round(from + (to - from) * (1 - Math.pow(1 - p, 3))) + suffix;
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  function celebrate(msg) {
    showToast(msg);
    beepWin();
    if (REDUCED) return;
    var colors = ['#4141d8', '#ff5a36', '#059669', '#f59e0b', '#7c3aed', '#ff8a70'];
    for (var i = 0; i < 28; i++) {
      var s = document.createElement('span');
      s.className = 'confetti-bit';
      s.style.left = (Math.random() * 100) + 'vw';
      s.style.background = colors[i % colors.length];
      s.style.width = (6 + Math.random() * 6) + 'px';
      s.style.height = (8 + Math.random() * 8) + 'px';
      s.style.animationDelay = (Math.random() * 0.25) + 's';
      document.body.appendChild(s);
      (function (el) { setTimeout(function () { el.remove(); }, 2000); })(s);
    }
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
    showToast('ستريك ' + streak + ' أيام متتالية — كمّل، إنت ماشي صح!');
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
      var slug = subject;
      var totals = window.SITE_TOTALS || {};
      var beforeTotal = Object.keys(done).filter(function (x) { return done[x]; }).length;
      var beforeSubj = Object.keys(done).filter(function (x) { return done[x] && x.indexOf(slug + ':') === 0; }).length;
      if (b.checked) done[k] = true; else delete done[k];
      saveDone(done); refreshProgress(); refreshCards();
      if (!b.checked) return;
      var afterTotal = Object.keys(done).filter(function (x) { return done[x]; }).length;
      var afterSubj = Object.keys(done).filter(function (x) { return done[x] && x.indexOf(slug + ':') === 0; }).length;
      var total = totals[slug] || 0;
      var totalAll = Object.keys(totals).reduce(function (a, k) { return a + (totals[k] || 0); }, 0);
      if (total && afterSubj >= total && beforeSubj < total) {
        celebrate('خلصت مادة ' + ((window.SITE_NAMES && window.SITE_NAMES[slug]) || slug) + ' كاملة!');
      } else if (totalAll && afterTotal === totalAll) {
        celebrate('خلصت المنهج كله — ' + totalAll + ' درس! بالتوفيق في الفاينل!');
      } else if ([10, 50, 100].indexOf(afterTotal) >= 0 && beforeTotal < afterTotal) {
        celebrate(afterTotal + ' درس خلصوا — كمّل، إنت ماشي صح!');
      } else {
        var cheers = ['درس كمان خلص — كمّل!', 'خطوة تانية نحو الفاينل!', 'برافو — الاستمرارية هي اللي بتفرق.', 'ماشي صح — درس ورا درس.'];
        showToast(cheers[Math.floor(Math.random() * cheers.length)]);
      }
    });
  });
  refreshProgress();

  // ---- home cards progress (dashboard) ----
  // ملحوظة: العدد الكلي من window.SITE_TOTALS (كل دروس المادة) — مش من
  // مفاتيح التقدم نفسها (اللي فيها بس الدروس المعلمة)، وإلا النسبة كانت
  // تطلع 100% دايماً. وبيتحدث مع كل تعليم درس .
  // ---- شارات التبويبات السفلية (على طراز واتساب) ----
  // «مواد»: عدد الدروس المتبقية — بتتحدث حياً مع كل .
  // «اسئلة»: كانت شارة «414 سؤال جديد» من استخراج 2026-12-04 — اتشالت
  // في إصلاح موبايل 2026-12-05 لأن الرقم بقى مضللاً بعد شيل مادتين.
  function refreshTabBadges() {
    var d = loadDone();
    var totals = window.SITE_TOTALS || {};
    var totalAll = 0, doneAll = 0;
    Object.keys(totals).forEach(function (slug) {
      var n = 0;
      Object.keys(d).forEach(function (k) { if (k.indexOf(slug + ':') === 0 && d[k]) n++; });
      totalAll += totals[slug]; doneAll += n;
    });
    var rem = totalAll - doneAll;
    var sb = document.querySelector('.tab-badge[data-badge="subjects"]');
    if (sb) { if (rem > 0) { sb.textContent = rem; sb.hidden = false; } else sb.hidden = true; }
  }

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
    refreshTabBadges();
  }
  refreshCards();

  // ---- DASHBOARD: النسبة الكلية + ذاكر إيه دلوقتي + نقاط ضعفك ----
  // قراءة بس من التقدم المحفوظ أصلاً (checkboxes + نتائج اختبارات) — مفيش
  // أي تقدم بيتغير هنا. بتتحدث مع كل تعليم درس  ومع تغيير التخزين.
  var DASH_RING_C = 326.7; // محيط الدائرة (r=52)
  var dashFirst = true;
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
    animateNum(pctEl, pct, '%');
    var ring = document.getElementById('dashRingFg');
    if (ring) {
      var off = String(DASH_RING_C * (1 - pct / 100));
      if (dashFirst) {
        // أول رسم: استنى فريمين عشان الـ transition يبان والحلقة تتملي بأنيميشن
        dashFirst = false;
        requestAnimationFrame(function () { requestAnimationFrame(function () { ring.style.strokeDashoffset = off; }); });
      } else ring.style.strokeDashoffset = off;
    }
    animateNum(document.getElementById('dashDone'), doneAll);
    animateNum(document.getElementById('dashLeft'), totalAll - doneAll);
    var st = document.getElementById('dashStreak'); if (st) st.textContent = streak + ' يوم';
    // نسب المواد في الداشبورد نفسها — كل مادة ونسبتها وشريطها والمخلّص فيها.
    var sp = document.getElementById('subjPctList');
    if (sp) {
      var wmapSp = {};
      if (window.PLAN_META) window.PLAN_META.subjects.forEach(function (s) { wmapSp[s.slug] = s.weight; });
      var rows = perSubject.slice().sort(function (a, b) { return (wmapSp[b.slug] || 0) - (wmapSp[a.slug] || 0); });
      sp.innerHTML = rows.map(function (r) {
        return '<div class="subj-pct-row"><div class="subj-pct-head"><strong>' + esc(r.name) + '</strong><span>' + r.pct + '%</span></div>' +
          '<div class="subj-pct-bar"><div class="subj-pct-fill" data-w="' + r.pct + '" style="width:0%"></div></div>' +
          '<div class="subj-pct-meta">خلصت ' + r.n + ' من ' + r.total + ' درس</div></div>';
      }).join('');
      requestAnimationFrame(function () {
        sp.querySelectorAll('.subj-pct-fill').forEach(function (f) { f.style.width = f.getAttribute('data-w') + '%'; });
      });
    }
    // ذاكر إيه دلوقتي: الدروس المتبقية بالترتيب — الأضعف أولاً (من PLAN_META)
    var nl = document.getElementById('nextList');
    if (nl) {
      var getLessons = window.getPlanLessons;
      if (!getLessons) { nl.innerHTML = '<li class="muted">بيتحمل…</li>'; }
      else {
        var next = getLessons().filter(function (l) { return !d[l.subject + ':' + l.id]; }).slice(0, 5);
        if (!next.length) nl.innerHTML = '<li>خلصت كل الدروس — راجع وحل امتحانات قديمة، وبالتوفيق في الفاينل!</li>';
        else nl.innerHTML = next.map(function (l) {
          var marks = (l.exam ? ' ★' : '') + (l.hasDeletions ? ' (حذف)' : '');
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
        wl.innerHTML = '<p>مفيش نقاط ضعف واضحة — كل المواد 100%! راجع وحل امتحانات قديمة.</p>';
      } else {
        wl.innerHTML = weak.map(function (r) {
          // أفضل نتيجة بالمادة نفسها؛ وإن لم توجد، اشتقها من سجل المحاولات،
          // وإن لم توجد إلا نتيجة نطاق قديمة (weakest) اعرضها موسومة بصراحة.
          var b = best[r.slug], legacyNote = '';
          if (b === undefined) { var ba = bestFromAttempts(r.slug); if (ba !== null) b = ba; }
          if (b === undefined && (r.slug === 'electronics' || r.slug === 'physics1') && best.weakest !== undefined) {
            b = best.weakest; legacyNote = ' (في اختبار الأضعف)';
          }
          var note = (b === undefined) ? 'لسه مختبرتش نفسك فيها' : ('أفضل نتيجة اختبار: ' + b + '%' + legacyNote + (b < 60 ? ' — محتاجة مراجعة' : ''));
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
  var searchFilter = 'all';
  var SEARCH_FILTERS = [
    ['all', 'الكل'], ['lesson', 'دروس'], ['quiz', 'أسئلة'], ['card', 'بطاقات'],
    ['glossary', 'مصطلحات'], ['book', 'كتب وملفات'], ['tool', 'أدوات']
  ];
  function searchChipsHtml() {
    return '<div class="search-filters" role="group" aria-label="فلتر نوع النتيجة">' +
      SEARCH_FILTERS.map(function (f) {
        return '<button type="button" class="search-chip" data-sfilter="' + f[0] + '" aria-pressed="' +
          (searchFilter === f[0] ? 'true' : 'false') + '">' + f[1] + '</button>';
      }).join('') + '</div>';
  }
  function doSearch(q) {
    q = (q || '').trim();
    if (!res) return;
    if (q.length < 2) { res.classList.remove('open'); res.innerHTML = ''; return; }
    if (!index) {
      fetch(BASE + 'data/search-index.json' + AV).then(function (r) { return r.json(); }).then(function (j) {
        index = (Array.isArray(j) ? j : []).map(function (e) {
          e._n = normAr((e.text || '') + ' ' + (e.subject || ''));
          return e;
        });
        doSearch(q);
      }).catch(function () { index = []; });
      return;
    }
    var qn = normAr(q);
    var all = index.filter(function (e) { return e._n && e._n.indexOf(qn) !== -1; });
    var hits = all.filter(function (e) {
      if (searchFilter === 'all') return true;
      if (searchFilter === 'tool') return e.type === 'tool' || e.type === 'lab' || e.type === 'pattern';
      return e.type === searchFilter;
    }).slice(0, 12);
    var labels = { lesson: 'درس', quiz: 'سؤال', card: 'بطاقة', glossary: 'مصطلح', book: 'كتاب/ملف', pattern: 'فكرة حل', tool: 'أداة', lab: 'تجربة معمل' };
    var body;
    if (!hits.length) {
      body = '<div class="search-suggest">مفيش نتيجة' +
        (searchFilter !== 'all' && all.length ? ' في الفلتر ده (' + all.length + ' نتيجة في الكل)' : ' مطابقة') +
        ' — جرّب كلمة تانية أو:' +
        ['ثيفينين', 'تكامل', 'معمل فيزياء', 'GPA', 'خرائط التدفق'].map(function (w) {
          return '<button type="button" class="search-chip" data-suggest="' + w + '">' + w + '</button>';
        }).join('') + '</div>';
    } else {
      body = hits.map(function (h) {
        return '<a href="' + BASE + h.link + '">' + bidi(esc(h.text)) + '<small>' + (labels[h.type] || '') + ' • ' + esc(h.subject || '') + '</small></a>';
      }).join('');
    }
    res.innerHTML = searchChipsHtml() + body;
    res.classList.add('open');
  }
  if (res) {
    res.addEventListener('click', function (e) {
      var chip = e.target.closest('[data-sfilter]');
      if (chip) { searchFilter = chip.getAttribute('data-sfilter'); doSearch(box ? box.value : ''); return; }
      var sug = e.target.closest('[data-suggest]');
      if (sug && box) { box.value = sug.getAttribute('data-suggest'); searchFilter = 'all'; doSearch(box.value); box.focus(); }
    });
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

    // جدول الفاينل المبدئي لكل مادة (window.EXAM_SCHEDULE من البناء) —
    // الافتراضي: أقرب امتحان جاي؛ والتاريخ اليدوي يفضل اختياراً إضافياً.
    function examSchedule() {
      var list = (window.EXAM_SCHEDULE || []).slice();
      var today0 = new Date(); today0.setHours(0, 0, 0, 0);
      list.forEach(function (e) {
        var d = new Date(e.date + 'T00:00:00');
        e._days = Math.round((d - today0) / 86400000);
      });
      list.sort(function (a, b) { return a._days - b._days; });
      return list;
    }
    function renderExamSchedule() {
      var sched = examSchedule();
      var next = sched.filter(function (e) { return e._days >= 0; })[0] || null;
      var cd = document.getElementById('examCountdown');
      if (cd) {
        cd.textContent = next
          ? ('أقرب امتحان: ' + next.name + ' — ' + (next._days === 0 ? 'النهاردة!' : next._days === 1 ? 'بكره!' : 'بعد ' + next._days + ' يوم') + ' (' + next.dateLabel + (next.time ? ' • ' + next.time : '') + ')')
          : 'جدول الفاينل المبدئي خلص — بالتوفيق في النتيجة!';
      }
      var dashCd = document.getElementById('dashExamCountdown');
      if (dashCd) {
        dashCd.textContent = next
          ? ('أقرب امتحان: ' + next.name + ' ' + (next._days === 0 ? 'النهاردة' : next._days === 1 ? 'بكره' : 'بعد ' + next._days + ' يوم'))
          : '';
      }
      var box = document.getElementById('examSchedule');
      if (box && sched.length) {
        box.innerHTML = sched.map(function (e) {
          var when = e._days < 0 ? 'خلص ✓' : e._days === 0 ? 'النهاردة' : e._days === 1 ? 'بكره' : 'بعد ' + e._days + ' يوم';
          var cls = e._days < 0 ? 'exam-row done' : (next && e.slug === next.slug ? 'exam-row next' : 'exam-row');
          return '<div class="' + cls + '"><strong>' + esc(e.name) + '</strong>' +
            '<span>' + esc(e.dateLabel) + (e.time ? ' • ' + esc(e.time) : '') + '</span>' +
            '<span class="exam-when">' + when + '</span></div>';
        }).join('');
      }
      return next;
    }

    function renderPlan() {
      var d = loadDone();
      var lessons = allLessons();
      var remaining = lessons.filter(function (l) { return !d[l.subject + ':' + l.id]; });
      var dailyH = parseInt((hoursSel && hoursSel.value) || '3', 10);
      var today = new Date(); today.setHours(0, 0, 0, 0);
      var nextExam = renderExamSchedule();
      var daysLeft, estimated = false, dateLabel = '';
      var dv = (dateInput && dateInput.value) || savedDate;
      if (dv) {
        var fd = new Date(dv);
        fd.setHours(0, 0, 0, 0);
        daysLeft = Math.round((fd - today) / 86400000);
        dateLabel = fd.toLocaleDateString('ar-EG');
      } else if (nextExam) {
        daysLeft = nextExam._days;
        dateLabel = nextExam.name + ' — ' + nextExam.dateLabel;
      } else {
        daysLeft = 0; estimated = true;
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
      if (el('planDateLabel')) el('planDateLabel').textContent = dv
        ? ('الخطة محسوبة على التاريخ اللي اخترته: ' + dateLabel + ' — امسحه عشان ترجع لجدول الامتحانات.')
        : (nextExam
          ? ('الجدول مبدئي وقابل للتعديل — الخطة محسوبة على أقرب امتحان: ' + dateLabel + '.')
          : 'جدول الفاينل المبدئي خلص — الخطة في وضع المراجعة.');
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
          list.innerHTML = '<li><span>حل فاينل قديم كامل من قسم «أنماط الامتحانات» في الإلكترونيات</span><span class="mins">~60 دقيقة</span></li>' +
            '<li><span>حل فاينل قديم كامل من قسم «أنماط الامتحانات» في فيزياء 1</span><span class="mins">~60 دقيقة</span></li>' +
            '<li><span><a href="flashcards.html?scope=weakest">مراجعة بطاقات الإلكترونيات والفيزياء (15 دقيقة)</a></span><span class="mins">15 دقيقة</span></li>' +
            '<li><span><a href="quiz.html?scope=weakest">اختبار سريع على الأضعف</a></span><span class="mins">20 دقيقة</span></li>';
        } else {
          // لو أقرب امتحان خلال 3 أيام: مهام النهاردة من مادته أولاً.
          var focus = (nextExam && nextExam._days <= 3)
            ? remaining.filter(function (l) { return l.subject === nextExam.slug; })
            : [];
          var ordered = focus.length ? focus.concat(remaining.filter(function (l) { return l.subject !== nextExam.slug; })) : remaining;
          var items = [], mins = 0;
          ordered.forEach(function (l) {
            if (mins + l.minutes <= budgetMin) { mins += l.minutes; items.push(l); }
          });
          if (!items.length && remaining.length) items = [remaining[0]];
          list.innerHTML = (focus.length ? '<li><span><strong>امتحان ' + esc(nextExam.name) + ' قرب — ركّز عليها النهاردة</strong> • <a href="quiz.html?subject=' + nextExam.slug + '&exam=1">اختبر نفسك في أسئلة امتحاناتها</a></span><span class="mins">أولوية</span></li>' : '') +
            items.map(function (l) {
            var marks = (l.exam ? ' ★' : '') + (l.hasDeletions ? ' (حذف)' : '');
            return '<li><a href="subjects/' + l.subject + '.html#' + l.id + '">' + bidi(esc(l.title)) + marks + '</a><span class="mins">' + esc(l.subjectName) + ' • ~' + l.minutes + ' دقيقة</span></li>';
          }).join('') || '<li>خلصت كل الدروس — راجع وحل امتحانات قديمة.</li>';
        }
      }
      var fr = el('planFriday');
      if (fr) fr.textContent = 'يوم الجمعة 6 ساعات: ' + (learnDays === 0 ? 'مراجعة وحل فاينلات قديمة.' : 'كمّل دروس الأسبوع + مراجعة أسبوعية وحل امتحان قديم كامل.');
    }
    renderPlan();
    refreshDashboard(); // بعد ما getPlanLessons اتعرّف — عشان «ذاكر إيه دلوقتي» يتملي
    window.addEventListener('storage', function () { done = loadDone(); renderPlan(); refreshDashboard(); refreshTabBadges(); });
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
    fetch('data/flashcards.json' + AV).then(function (r) { return r.json(); }).then(function (cards) {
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
          ? 'رسمة توضيحية عامة لنوع المسألة — مش رسمة المسألة الأصلية من ملفات المنهج (المسألة دي محتاجة رسمتها من ملف المصدر).'
          : '✓ الرسمة مرسومة من قيم المسألة في الملاحظات.') + '</div>';
      boxEl.appendChild(dg);
    }
    if (q.source === 'review') {
      var rb = document.createElement('span'); rb.className = 'review-badge'; rb.textContent = 'سؤال مراجعة من عنوان الدرس'; boxEl.appendChild(rb);
    }
    if (q.type === 'open') {
      var showBtn = document.createElement('button');
      showBtn.type = 'button'; showBtn.className = 'ask-abd'; showBtn.textContent = 'أظهر الإجابة النموذجية';
      showBtn.addEventListener('click', function () {
        if (showBtn.parentNode) showBtn.parentNode.removeChild(showBtn);
        var ex = document.createElement('div'); ex.className = 'q-explain';
        ex.innerHTML = '<strong>الإجابة النموذجية:</strong> ' + bidi(esc(q.answer || '')) + (q.explanation ? '<br><span class="muted">' + bidi(esc(q.explanation)) + '</span>' : '');
        boxEl.appendChild(ex);
        renderMath(boxEl);
        if (onDone) onDone(null);
      });
      boxEl.appendChild(showBtn);
      mount.appendChild(boxEl);
      renderMath(boxEl);
      return;
    }
    var opts = document.createElement('div'); opts.className = 'opts';
    var choices = q.type === 'mcq' ? q.options : ['صح', 'خطأ'];
    var answered = false;
    choices.forEach(function (c, i) {
      var b = document.createElement('button'); b.type = 'button'; b.innerHTML = bidi(esc(c));
      b.addEventListener('click', function () {
        if (answered) return; answered = true;
        var ok = q.type === 'mcq' ? (i === q.answer) : ((i === 0) === q.answer);
        if (ok) beepOk(); else beepBad();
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
      p.classList.toggle('done', i < idx);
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
      if (idx === panels.length - 1) { next.disabled = true; next.textContent = 'أكملت كل الخطوات'; }
      else {
        next.disabled = false;
        var nt = pills[idx + 1] ? pills[idx + 1].getAttribute('data-title') : '';
        next.textContent = 'التالي: ' + nt;
      }
    }
    container.setAttribute('data-current', String(idx));
  }
  document.querySelectorAll('.lesson-steps').forEach(function (container) {
    var pills = container.querySelectorAll('.step-pill');
    pills.forEach(function (pill, i) {
      pill.addEventListener('click', function () { beepTick(); activateStep(container, i); });
    });
    var prev = container.querySelector('.step-prev');
    var next = container.querySelector('.step-next');
    function cur() { return parseInt(container.getAttribute('data-current') || '0', 10); }
    if (prev) prev.addEventListener('click', function () { beepTick(); activateStep(container, cur() - 1); });
    if (next) next.addEventListener('click', function () { beepTick(); activateStep(container, cur() + 1); });
    container.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); activateStep(container, cur() + 1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); activateStep(container, cur() - 1); }
    });
    activateStep(container, 0);
  });
  // قفزة سريعة لخطوة الأسئلة من عنوان الدرس (إصلاح موبايل 2026-12-05):
  // رابط «أسئلة الدرس (N)» تحت كل عنوان بيفتح خطوة «اختبر نفسك» فوراً
  // بدل ما مينا يعدّي 5 خطوات عشان يلاقي الأسئلة.
  document.querySelectorAll('[data-goto-quiz]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      e.preventDefault();
      var lesson = a.closest('.lesson');
      if (!lesson) return;
      var cont = lesson.querySelector('.lesson-steps');
      if (!cont) return;
      var n = cont.querySelectorAll('.lesson-step').length;
      beepTick();
      activateStep(cont, n - 1);
      if (cont.scrollIntoView) cont.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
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
          out.textContent = L.hasExample ? 'المثال المحلول موجود فوق في قسم «مثال محلول» — هنزلك عليه دلوقتي.' : 'الدرس ده نظري أكتر — مفيهوش مثال محلول منفصل، والمثال موجود جوه الشرح الكامل تحت.';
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
            (L.mistake ? '<strong>انتبه:</strong> ' + bidi(esc(L.mistake)) : '') + '<br><span class="muted">راجع النقط دي تاني بعد ساعة — الاسترجاع هو اللي بيثبّت.</span>';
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
    var allQ = null, session = [], qi = 0, score = 0, scored = 0;
    var subjStats = {}, quizStartAt = 0, examMode = false, examAnswers = [], timerInt = null, timeLeftSec = 0;
    var qEl = document.getElementById('quizCard');
    var scoreEl = document.getElementById('quizScore');
    var timerEl = document.getElementById('quizTimer');
    var listWrap = document.getElementById('quizListWrap');
    var params = new URLSearchParams(location.search);
    var scopeSel = document.getElementById('quizScope');
    var typeSel = document.getElementById('quizType');
    var countSel = document.getElementById('quizCount');
    var sourceSel = document.getElementById('quizSource');
    var modeSel = document.getElementById('quizMode');
    var durSel = document.getElementById('quizDuration');
    if (params.get('scope')) scopeSel.value = params.get('scope');
    if (params.get('subject')) scopeSel.value = params.get('subject');
    if (params.get('mode') === 'exam' && modeSel) modeSel.value = 'exam';
    function renderAttemptsSummary() {
      var el = document.getElementById('quizAttemptsSummary');
      if (!el) return;
      var list = loadAttempts();
      if (!list.length) { el.textContent = 'لسه مفيش محاولات مسجلة — أول اختبار هتسجّل نتيجته هنا.'; return; }
      var last = list[list.length - 1];
      var names = window.SITE_NAMES || {};
      var scopeName = last.scope === 'weakest' ? 'الأضعف' : last.scope === 'all' ? 'كل المواد' : (names[last.scope] || last.scope || '');
      var when = new Date(last.t).toLocaleDateString('ar-EG');
      el.textContent = 'محاولاتك المسجلة: ' + list.length + ' • آخر محاولة (' + (last.mode === 'exam' ? 'امتحان موقّت' : 'تدريب') + ' — ' + scopeName + '، ' + when + '): ' +
        (last.pct === null || last.pct === undefined ? 'أسئلة مقالية' : last.correct + '/' + last.scored + ' (' + last.pct + '%)');
    }
    renderAttemptsSummary();
    if (params.get('exam') && sourceSel) sourceSel.value = 'exam';
    var paper = params.get('paper'); // mid | final — ورقة مجمعة من بنك الميد/الفاينل
    if (paper && sourceSel) sourceSel.value = 'exam';
    if (paper) countSel.value = 'all';
    qEl.classList.add('is-loading');
    fetch('data/quizzes.json' + AV).then(function (r) { return r.json(); }).then(function (j) {
      allQ = j;
      qEl.classList.remove('is-loading');
      document.getElementById('quizStart').addEventListener('click', startQuiz);
      if (paper) {
        var pk = paperPool();
        qEl.innerHTML = '<p><strong>' + (paper === 'mid' ? 'ورقة ميد مجمعة' : 'ورقة فاينل مجمعة') + ' — ' + pk.length + ' سؤال</strong></p>' +
          '<p class="muted">أسئلة مجمعة من بنك الميد/الفاينل والتدريب في الملاحظات — مش ورقة امتحان حرفية كاملة. دوس «ابدأ الاختبار» عشان تحلها سؤال ورا سؤال، أو تصفّحها كلها تحت.</p>';
        renderQuizList(pk, listWrap);
      } else if (params.get('lesson')) {
        var lk = allQ.filter(function (q) { return q.subject === scopeSel.value && q.lessonId === params.get('lesson'); });
        qEl.innerHTML = '<p class="muted">اختار النطاق واضغط «ابدأ الاختبار». عدد الأسئلة المتاح: <strong>' + allQ.length + '</strong> سؤال — وأسئلة الدرس ده: <strong>' + lk.length + '</strong> سؤال، وكلها متصفحّة تحت.</p>';
        renderQuizList(lk, listWrap);
      } else {
        qEl.innerHTML = '<p class="muted">اختار النطاق واضغط «ابدأ الاختبار». عدد الأسئلة المتاح: <strong>' + allQ.length + '</strong> سؤال.</p>';
      }
    }).catch(function () { qEl.classList.remove('is-loading'); qEl.innerHTML = '<p>الأسئلة متحملتش — حدّث الصفحة وحاول تاني.</p>'; });
    // ورقة الميد/الفاينل: أسئلة موسومة «ميد سابق»/«فاينل سابق»؛ ولو مفيش، كل
    // أسئلة الامتحانات/البنوك في المادة (مع وسم صريح في الصفحة إنها مجمعة).
    function paperPool() {
      var kind = paper === 'mid' ? 'ميد سابق' : 'فاينل سابق';
      var pool = allQ.filter(function (q) { return q.subject === scopeSel.value; });
      var pk = pool.filter(function (q) { return q.examKind === kind; });
      if (!pk.length) pk = pool.filter(function (q) { return q.exam; });
      return pk;
    }
    // قائمة كل الأسئلة قابلة للتصفح (10 في الصفحة) — الإجابة مخبية في <details>.
    function renderQuizList(pool, mount) {
      if (!mount) return;
      if (!pool.length) { mount.innerHTML = ''; return; }
      var per = 10, page = 0;
      function draw() {
        var total = pool.length, pages = Math.ceil(total / per);
        var slice = pool.slice(page * per, (page + 1) * per);
        var html = '<h3>كل الأسئلة (' + total + ' سؤال)</h3><ol class="q-list" start="' + (page * per + 1) + '">' +
          slice.map(function (q, i) {
            var idx = page * per + i;
            var opts = q.type === 'mcq' && q.options ? '<ol class="q-list-opts">' + q.options.map(function (o) { return '<li>' + esc(o) + '</li>'; }).join('') + '</ol>' : '';
            var ans = q.type === 'open' ? ('الإجابة النموذجية: ' + esc(q.answer || '')) : q.type === 'mcq' ? ('الإجابة: ' + esc(q.options[q.answer] || '')) : (q.answer ? 'الإجابة: صح' : 'الإجابة: خطأ');
            return '<li class="q-list-item"><div class="q-list-q"><strong>' + (idx + 1) + '.</strong> ' + bidi(esc(q.q)) + '</div>' + opts +
              '<details class="q-list-ans"><summary>الإجابة والشرح</summary><p>' + ans + (q.explanation ? ' — ' + bidi(esc(q.explanation)) : '') + '</p>' + (q.sourceNote ? '<p class="muted">(' + esc(q.sourceNote) + ')</p>' : '') + '</details></li>';
          }).join('') + '</ol>';
        if (pages > 1) {
          html += '<div class="steps-foot"><button type="button" id="qlPrev"' + (page === 0 ? ' disabled' : '') + '>▶ السابق</button><span class="steps-label">صفحة ' + (page + 1) + ' من ' + pages + '</span><button type="button" id="qlNext"' + (page === pages - 1 ? ' disabled' : '') + '>التالية ◀</button></div>';
        }
        mount.innerHTML = html;
        var pv = document.getElementById('qlPrev'), nx = document.getElementById('qlNext');
        if (pv) pv.addEventListener('click', function () { if (page > 0) { page--; draw(); } });
        if (nx) nx.addEventListener('click', function () { if (page < pages - 1) { page++; draw(); } });
        renderMath(mount);
      }
      draw();
    }
    function startQuiz() {
      var scope = scopeSel.value, type = typeSel.value;
      var pool = allQ.filter(function (q) {
        if (scope === 'weakest') return q.subject === 'electronics' || q.subject === 'physics1';
        if (scope !== 'all') return q.subject === scope;
        return true;
      });
      if (paper) pool = paperPool();
      if (params.get('lesson')) pool = pool.filter(function (q) { return q.lessonId === params.get('lesson'); });
      if (type !== 'all') pool = pool.filter(function (q) { return q.type === type; });
      var src = sourceSel ? sourceSel.value : 'all';
      if (src === 'exam') pool = pool.filter(function (q) { return q.exam; });
      else if (src === 'review') pool = pool.filter(function (q) { return q.source === 'review'; });
      if (!paper) pool = pool.slice().sort(function () { return Math.random() - 0.5; });
      var n = countSel.value === 'all' ? pool.length : parseInt(countSel.value, 10);
      session = pool.slice(0, n); qi = 0; score = 0; scored = 0;
      subjStats = {}; quizStartAt = Date.now();
      examMode = !!(modeSel && modeSel.value === 'exam');
      examAnswers = session.map(function () { return null; });
      stopTimer();
      if (!session.length) { qEl.innerHTML = '<p>مفيش أسئلة في النطاق ده.</p>'; return; }
      if (examMode) {
        var durVal = durSel ? durSel.value : 'auto';
        timeLeftSec = durVal === 'auto' ? Math.max(60, session.length * 60) : parseInt(durVal, 10) * 60;
        startTimer();
        showExamQ();
      } else {
        if (timerEl) timerEl.textContent = '';
        showQ();
      }
    }
    function statFor(slug) {
      if (!subjStats[slug]) subjStats[slug] = { scored: 0, correct: 0 };
      return subjStats[slug];
    }
    // حفظ أفضل نتيجة بالمادة (إصلاح مفتاح النطاق) + سجل المحاولة.
    // مفتاح النطاق القديم يفضل يُكتب للتوافق مع أي قراءة قديمة.
    function saveQuizOutcome(mode) {
      var pct = scored ? Math.round(score / scored * 100) : null;
      if (scored) {
        var best = loadJSON('fcai2-quiz-best', {});
        Object.keys(subjStats).forEach(function (slug) {
          var s = subjStats[slug];
          if (s.scored > 0) {
            var p = Math.round(s.correct / s.scored * 100);
            if (!best[slug] || p > best[slug]) best[slug] = p;
          }
        });
        var key = scopeSel.value;
        if (!best[key] || pct > best[key]) best[key] = pct;
        saveJSON('fcai2-quiz-best', best);
      }
      recordAttempt({
        t: Date.now(), mode: mode, scope: scopeSel.value,
        total: session.length, scored: scored, correct: score, pct: pct,
        durSec: quizStartAt ? Math.round((Date.now() - quizStartAt) / 1000) : null,
        subjects: subjStats
      });
      renderAttemptsSummary();
      return pct;
    }
    function fmtClock(sec) {
      sec = Math.max(0, sec);
      var m = Math.floor(sec / 60), s = sec % 60;
      return m + ':' + (s < 10 ? '0' : '') + s;
    }
    function stopTimer() { if (timerInt) { clearInterval(timerInt); timerInt = null; } }
    function startTimer() {
      stopTimer();
      function tick() {
        if (timerEl) {
          timerEl.textContent = 'الوقت المتبقي: ' + fmtClock(timeLeftSec);
          timerEl.classList.toggle('timer-low', timeLeftSec <= 60);
        }
        if (timeLeftSec <= 0) { stopTimer(); finishExam(true); return; }
        timeLeftSec--;
      }
      tick();
      timerInt = setInterval(tick, 1000);
    }
    // وضع الامتحان: اختيار بلا تغذية فورية — الإجابة والشرح بعد التسليم بس.
    function showExamQ() {
      var q = session[qi];
      var answeredCount = examAnswers.filter(function (a) { return a !== null && a !== ''; }).length;
      scoreEl.textContent = 'السؤال ' + (qi + 1) + ' من ' + session.length + ' • وضع امتحان موقّت — جاوبت على ' + answeredCount + ' • الإجابة الصحيحة هتظهر بعد التسليم';
      qEl.innerHTML = '';
      var boxEl = document.createElement('div');
      boxEl.className = 'mini-quiz';
      var t = document.createElement('div'); t.className = 'q-text'; t.innerHTML = bidi(esc(q.q)); boxEl.appendChild(t);
      if (q.diagram) {
        var dg = document.createElement('div'); dg.className = 'q-diagram';
        dg.innerHTML = circuitSVG({ type: q.diagram.type, labels: q.diagram.labels || {}, name: q.diagram.type }) +
          '<div class="diagram-note">' + (q.diagram.generic
            ? 'رسمة توضيحية عامة لنوع المسألة — مش رسمة المسألة الأصلية من ملفات المنهج.'
            : '✓ الرسمة مرسومة من قيم المسألة في الملاحظات.') + '</div>';
        boxEl.appendChild(dg);
      }
      if (q.type === 'open') {
        var ta = document.createElement('textarea');
        ta.className = 'exam-open-answer'; ta.rows = 4;
        ta.placeholder = 'اكتب إجابتك هنا (اختياري) — وقارنها بالإجابة النموذجية بعد التسليم';
        ta.value = typeof examAnswers[qi] === 'string' ? examAnswers[qi] : '';
        ta.addEventListener('input', function () { examAnswers[qi] = ta.value; });
        boxEl.appendChild(ta);
      } else {
        var opts = document.createElement('div'); opts.className = 'opts';
        var choices = q.type === 'mcq' ? q.options : ['صح', 'خطأ'];
        choices.forEach(function (c, i) {
          var b = document.createElement('button'); b.type = 'button';
          b.innerHTML = bidi(esc(c));
          if (examAnswers[qi] === i) b.classList.add('selected');
          b.setAttribute('aria-pressed', examAnswers[qi] === i ? 'true' : 'false');
          b.addEventListener('click', function () {
            examAnswers[qi] = i; beepTick();
            Array.prototype.forEach.call(opts.children, function (x, xi) {
              x.classList.toggle('selected', xi === i);
              x.setAttribute('aria-pressed', xi === i ? 'true' : 'false');
            });
            scoreEl.textContent = 'السؤال ' + (qi + 1) + ' من ' + session.length + ' • وضع امتحان موقّت — جاوبت على ' +
              examAnswers.filter(function (a) { return a !== null && a !== ''; }).length + ' • الإجابة الصحيحة هتظهر بعد التسليم';
          });
          opts.appendChild(b);
        });
        boxEl.appendChild(opts);
      }
      var nav = document.createElement('div'); nav.className = 'exam-nav';
      var prevB = document.createElement('button'); prevB.type = 'button'; prevB.className = 'ask-abd'; prevB.textContent = '▶ السابق';
      prevB.disabled = qi === 0;
      prevB.addEventListener('click', function () { if (qi > 0) { qi--; showExamQ(); } });
      var nextB = document.createElement('button'); nextB.type = 'button'; nextB.className = 'ask-abd';
      nextB.textContent = qi + 1 < session.length ? 'التالي ◀' : 'آخر سؤال';
      nextB.disabled = qi + 1 >= session.length;
      nextB.addEventListener('click', function () { if (qi + 1 < session.length) { qi++; showExamQ(); } });
      var submitB = document.createElement('button'); submitB.type = 'button'; submitB.className = 'ask-abd exam-submit'; submitB.textContent = 'تسليم الامتحان';
      submitB.addEventListener('click', function () {
        var un = examAnswers.filter(function (a) { return a === null || a === ''; }).length;
        if (un > 0 && !confirm('لسه فيه ' + un + ' سؤال من غير إجابة — تسلّم برضه؟')) return;
        finishExam(false);
      });
      nav.appendChild(prevB); nav.appendChild(nextB); nav.appendChild(submitB);
      boxEl.appendChild(nav);
      qEl.appendChild(boxEl);
      renderMath(boxEl);
    }
    function finishExam(auto) {
      stopTimer();
      score = 0; scored = 0; subjStats = {};
      session.forEach(function (q, i) {
        if (q.type === 'open') return;
        scored++;
        var st = statFor(q.subject); st.scored++;
        var ok = q.type === 'mcq' ? (examAnswers[i] === q.answer) : (examAnswers[i] !== null && ((examAnswers[i] === 0) === q.answer));
        if (ok) { score++; st.correct++; }
      });
      var pct = saveQuizOutcome('exam');
      if (timerEl) timerEl.textContent = auto ? 'الوقت خلص — اتسلّم الامتحان تلقائياً.' : '';
      scoreEl.textContent = 'خلص الامتحان' + (auto ? ' (تسليم تلقائي لانتهاء الوقت)' : '');
      var head = scored ? ('نتيجة الامتحان: ' + score + ' / ' + scored + ' (' + pct + '%)') : 'راجعت أسئلة مقالية — قارن إجاباتك بالنموذجية تحت.';
      var review = session.map(function (q, i) {
        var your = '', correct = '', ok = null;
        if (q.type === 'open') {
          your = (typeof examAnswers[i] === 'string' && examAnswers[i].trim()) ? examAnswers[i] : '— من غير إجابة —';
          correct = q.answer || '';
        } else if (q.type === 'mcq') {
          your = examAnswers[i] === null ? '— من غير إجابة —' : q.options[examAnswers[i]];
          correct = q.options[q.answer] || '';
          ok = examAnswers[i] === q.answer;
        } else {
          your = examAnswers[i] === null ? '— من غير إجابة —' : (examAnswers[i] === 0 ? 'صح' : 'خطأ');
          correct = q.answer ? 'صح' : 'خطأ';
          ok = examAnswers[i] !== null && ((examAnswers[i] === 0) === q.answer);
        }
        return '<li class="exam-review-item"><div><strong>' + (i + 1) + '.</strong> ' + bidi(esc(q.q)) +
          (ok === null ? '' : (ok ? ' <span class="exam-ok">✓ صح</span>' : ' <span class="exam-bad">✗ غلط</span>')) + '</div>' +
          '<p>إجابتك: ' + bidi(esc(your)) + '</p><p>الإجابة الصحيحة: ' + bidi(esc(correct)) + '</p>' +
          (q.explanation ? '<p class="muted">' + bidi(esc(q.explanation)) + '</p>' : '') +
          '<p><a href="subjects/' + q.subject + '.html#solve-' + q.lessonId + '">طريقة حل أسئلة الدرس ←</a></p></li>';
      }).join('');
      qEl.innerHTML = '<h3>' + head + '</h3>' +
        '<p><a href="quiz.html">اختبار جديد</a> • <a href="index.html">ارجع للخطة</a></p>' +
        '<h3>مراجعة الإجابات</h3><ol class="exam-review">' + review + '</ol>';
      renderMath(qEl);
      if (pct !== null && pct >= 85) beepWin();
    }
    function showQ() {
      var q = session[qi];
      scoreEl.textContent = 'السؤال ' + (qi + 1) + ' من ' + session.length + ' • النتيجة: ' + score + ' صح';
      renderQuestion(q, qEl, function (ok) {
        if (ok) score++;
        if (q.type !== 'open') {
          scored++;
          var st = statFor(q.subject); st.scored++;
          if (ok) st.correct++;
        }
        var nav = document.createElement('div'); nav.style.marginTop = '12px';
        var solve = document.createElement('a');
        solve.href = 'subjects/' + q.subject + '.html#solve-' + q.lessonId;
        solve.textContent = 'شوف طريقة حل أسئلة الدرس ده';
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
      var pct = scored ? Math.round(score / scored * 100) : 100;
      var head = scored ? ('النتيجة: ' + score + ' / ' + scored + ' (' + pct + '%)') : ('راجعت ' + session.length + ' سؤال مقالي — قارن إجاباتك بالإجابات النموذجية.');
      var msg = !scored ? 'كمّل باقي الأسئلة المقالية بنفس الطريقة — اكتب إجابتك الأول وبعدين قارن بالنموذجية.' : pct >= 85 ? 'ممتاز — الدرس ده متثبّت. كمّل اللي بعده.' : pct >= 60 ? 'كويس — راجع الأخطاء من الشرح وارجع اختبر نفسك تاني.' : 'لسه محتاج مذاكرة — ارجع للدرس واقرأ «الفكرة ببساطة» والمثال، وبعدين عيد الاختبار.';
      qEl.innerHTML = '<h3>' + head + '</h3><p>' + msg + '</p>' +
        '<p><a href="quiz.html">اختبار جديد</a> • <a href="index.html">ارجع للخطة</a></p>';
      saveQuizOutcome('practice');
    }
  }

  // ================= FLASHCARDS PAGE =================
  var fcRoot = document.getElementById('fcApp');
  if (fcRoot) {
    var cards = null, deck = [], ci = 0, flipped = false;
    var params2 = new URLSearchParams(location.search);
    var fcScope = document.getElementById('fcScope');
    if (params2.get('scope')) fcScope.value = params2.get('scope');
    fetch('data/flashcards.json' + AV).then(function (r) { return r.json(); }).then(function (j) {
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
        beepTick();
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
        document.getElementById('fcCard').innerHTML = '<h3>خلصت مراجعة اليوم!</h3><p>راجعت ' + deck.length + ' بطاقة. البطاقات اللي عرفتها هترجع بعد 3 أيام، واللي لسه هترجع بكره.</p>';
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
      var q = normAr(gSearch ? gSearch.value : '');
      var sub = gSubject ? gSubject.value : 'all';
      var shown = 0, total = 0;
      document.querySelectorAll('.gloss-subject').forEach(function (sec) {
        var secShown = 0;
        sec.querySelectorAll('.gloss-row').forEach(function (row) {
          total++;
          var ok = (sub === 'all' || sec.getAttribute('data-subject') === sub) &&
            (!q || normAttr(row, 'data-text').indexOf(q) !== -1);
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
  // ================= BOOKS FILTER (الكتب والملفات) =================
  var booksSearch = document.getElementById('booksSearch');
  if (booksSearch) {
    var booksEmpty = document.getElementById('booksEmpty');
    var bookGroups = document.querySelectorAll('.book-group');
    booksSearch.addEventListener('input', function () {
      var q = normAr(booksSearch.value);
      var anyShown = false;
      bookGroups.forEach(function (grp) {
        var shown = 0;
        grp.querySelectorAll('.book-file').forEach(function (row) {
          var ok = !q || normAttr(row, 'data-name').indexOf(q) !== -1;
          row.style.display = ok ? '' : 'none';
          if (ok) shown++;
        });
        grp.style.display = shown ? '' : 'none';
        if (q && shown) grp.open = true; // افتح المجموعات اللي فيها نتائج
        if (shown) anyShown = true;
      });
      if (booksEmpty) booksEmpty.hidden = anyShown;
    });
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
    var level = totalDone >= totalAll && totalAll > 0 ? 'أسطورة الفاينل' : totalDone >= 100 ? 'قريب من القمة' : totalDone >= 50 ? 'متفوق' : totalDone >= 20 ? 'مثابر' : totalDone >= 5 ? 'مجتهد' : 'مبتدئ';
    var best = loadJSON('fcai2-quiz-best', {});
    var bestPct = 0;
    Object.keys(best).forEach(function (k) { if (best[k] > bestPct) bestPct = best[k]; });
    var cardsDone = Object.keys(loadJSON('fcai2-cards', {})).length;
    var badges = [
      { t: 'أول خطوة', ok: totalDone >= 1 },
      { t: '10 دروس', ok: totalDone >= 10 },
      { t: '50 درساً', ok: totalDone >= 50 },
      { t: '100 درس', ok: totalDone >= 100 },
      { t: 'أول مادة كاملة', ok: rows.some(function (r) { return r.total && r.n === r.total; }) },
      { t: 'ستريك 3 أيام', ok: streak >= 3 },
      { t: 'ستريك 7 أيام', ok: streak >= 7 },
      { t: 'نتيجة 85%+ في اختبار', ok: bestPct >= 85 },
      { t: 'راجعت 5 بطاقات', ok: cardsDone >= 5 },
    ];
    var attempts = loadAttempts();
    var lastAttempt = attempts.length ? attempts[attempts.length - 1] : null;
    levelBody.innerHTML =
      '<p class="level-summary"><strong>' + level + '</strong> • خلصت <strong>' + totalDone + ' / ' + totalAll + '</strong> درس • <strong>' + totalStars + ' نجمة</strong> • ستريك <strong>' + streak + ' يوم</strong>' + '</p>' +
      '<p class="muted">' + (streak ? 'بتذاكر كل يوم — الاستمرارية هي اللي بتفرق، مش عدد الساعات.' : 'ابدأ النهاردة: درس واحد بس يفتح الستريك.') + '</p>' +
      '<p class="muted">محاولات الكويز المسجلة: <strong>' + attempts.length + '</strong>' +
      (lastAttempt ? ' • آخر محاولة: ' + (lastAttempt.pct === null || lastAttempt.pct === undefined ? 'أسئلة مقالية' : lastAttempt.correct + '/' + lastAttempt.scored + ' (' + lastAttempt.pct + '%)') : '') + '</p>' +
      rows.map(function (r) {
        return '<div class="level-row"><span>' + esc(r.name) + '</span><span class="stars">' + starsFor(r.pct, r.total) + '</span><span>' + r.n + '/' + r.total + ' (' + r.pct + '%)</span></div>';
      }).join('') +
      '<h3>شارات الإنجاز</h3><div class="badge-grid">' +
      badges.map(function (b) { return '<span class="badge' + (b.ok ? ' earned' : ' locked') + '">' + (b.ok ? '✓ ' : '') + esc(b.t) + '</span>'; }).join('') +
      '</div>' +
      '<p class="muted">التقدم ده مبني على علامات الانتهاء اللي علمتها في الدروس — مفيش حاجة اتغيرت في تقدّمك الحالي.</p>' +
      '<h3>نسخة احتياطية من تقدمك</h3>' +
      '<p class="muted">نزّل ملف JSON فيه كل تقدمك (دروس، بطاقات، نتائج ومحاولات كويز، تفضيلات) — واستورده على أي جهاز تاني أو بعد مسح المتصفح.</p>' +
      '<div class="level-actions">' +
      '<button type="button" class="ask-abd" id="progressExport">تصدير التقدم (JSON)</button>' +
      '<button type="button" class="ask-abd" id="progressImportBtn">استيراد التقدم</button>' +
      '<input type="file" id="progressImport" accept="application/json,.json" hidden>' +
      '</div>' +
      '<button type="button" class="ask-abd" id="levelReset">تصفير التقدم (من الأول)</button>';
    var expBtn = document.getElementById('progressExport');
    if (expBtn) expBtn.addEventListener('click', function () {
      var data = {};
      Object.keys(localStorage).forEach(function (k) {
        if (k.indexOf('fcai') === 0) data[k] = localStorage.getItem(k);
      });
      var payload = { app: 'fcai-study', version: 1, exportedAt: new Date().toISOString(), data: data };
      var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'fcai-progress-' + new Date().toISOString().slice(0, 10) + '.json';
      document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
      showToast('اتنزّل ملف تقدمك — احتفظ بيه في مكان آمن');
    });
    var impBtn = document.getElementById('progressImportBtn');
    var impInput = document.getElementById('progressImport');
    if (impBtn && impInput) impBtn.addEventListener('click', function () { impInput.click(); });
    if (impInput) impInput.addEventListener('change', function () {
      var file = impInput.files && impInput.files[0];
      impInput.value = '';
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        var payload = null;
        try { payload = JSON.parse(String(reader.result || '')); } catch (e) {}
        if (!payload || payload.app !== 'fcai-study' || !payload.data || typeof payload.data !== 'object' || Array.isArray(payload.data)) {
          alert('الملف ده مش ملف تقدم صحيح من موقع FCAI — مفيش حاجة اتغيرت.');
          return;
        }
        var keys = Object.keys(payload.data).filter(function (k) {
          return k.indexOf('fcai') === 0 && typeof payload.data[k] === 'string';
        });
        if (!keys.length) { alert('الملف فاضي — مفيش تقدم ييستورد.'); return; }
        if (!confirm('هيستبدل تقدمك الحالي على الجهاز ده بالتقدم اللي في الملف (' + keys.length + ' مفتاح). أكيد؟')) return;
        keys.forEach(function (k) { try { localStorage.setItem(k, payload.data[k]); } catch (e) {} });
        alert('تم استيراد تقدمك — الصفحة هتتحدث دلوقتي.');
        location.reload();
      };
      reader.onerror = function () { alert('الملف متقريش — جرّب تاني.'); };
      reader.readAsText(file);
    });
    var rs = document.getElementById('levelReset');
    if (rs) rs.addEventListener('click', function () {
      if (!confirm('هتمسح كل التقدم المحفوظ (الدروس والبطاقات ونتائج ومحاولات الاختبارات والستريك) وتبدأ من الأول؟')) return;
      ['fcai2-done-v1', 'fcai2-cards', 'fcai2-quiz-best', 'fcai2-visit-days', 'fcai2-seen-new-q', ATTEMPTS_KEY].forEach(function (k) { localStorage.removeItem(k); });
      location.reload();
    });
  }
  // ---- إعلانات الدفعة (FCAI Hub Apps Script — قراءة فقط) ----
  // القسم مخفي افتراضياً ولا يظهر إلا بإعلانات فعلية؛ أي خطأ/فراغ = يفضل مخفي.
  // العرض بـ textContent فقط (مصدر خارجي) والروابط https فقط.
  (function loadAnnouncements() {
    var sec = document.getElementById('annSection');
    var list = document.getElementById('annList');
    if (!sec || !list) return;
    var API = 'https://script.google.com/macros/s/AKfycbykBXJyaxHApA7zQxZvzGQXZ_nz0D1kUoMlkTu8OHa5tqps5fbMtHHIMIpOntajWx1Low/exec?action=sheet';
    function render(anns) {
      if (!anns || !anns.length) return;
      anns = anns.slice().sort(function (a, b) {
        return (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) ||
          String(b.date || '').localeCompare(String(a.date || ''));
      }).slice(0, 4);
      list.textContent = '';
      anns.forEach(function (a) {
        var card = document.createElement('article');
        card.className = 'ann-card' + (a.pinned ? ' pinned' : '');
        if (a.date) {
          var meta = document.createElement('span');
          meta.className = 'ann-meta';
          meta.textContent = (a.pinned ? 'مثبّت • ' : '') + a.date;
          card.appendChild(meta);
        }
        var h = document.createElement('h3');
        h.textContent = a.title || 'إعلان';
        card.appendChild(h);
        if (a.body) {
          var p = document.createElement('p');
          p.textContent = a.body;
          card.appendChild(p);
        }
        if (a.link && /^https:\/\//i.test(a.link)) {
          var link = document.createElement('a');
          link.href = a.link;
          link.target = '_blank';
          link.rel = 'noopener';
          link.textContent = 'افتح الرابط ←';
          card.appendChild(link);
        }
        list.appendChild(card);
      });
      sec.hidden = false;
    }
    var cached = null;
    try { cached = JSON.parse(localStorage.getItem('fcai2-ann-cache') || 'null'); } catch (e) {}
    if (cached && cached.anns) render(cached.anns);
    if (cached && Date.now() - cached.t < 10 * 60 * 1000) return;
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 8000);
    fetch(API, { method: 'GET', redirect: 'follow', signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { return r.ok ? r.json() : Promise.reject(new Error('HTTP ' + r.status)); })
      .then(function (data) {
        clearTimeout(timer);
        var anns = ((data && data.sheet && data.sheet.announcements) || []).map(function (a) {
          return {
            date: String(a.date || ''), title: String(a.title || ''),
            body: String(a.body || ''), link: String(a.link || ''),
            pinned: a.pinned === true || String(a.pinned || '').toLowerCase() === 'true'
          };
        }).filter(function (a) { return a.title || a.body; });
        try { localStorage.setItem('fcai2-ann-cache', JSON.stringify({ t: Date.now(), anns: anns })); } catch (e) {}
        render(anns);
      })
      .catch(function () { clearTimeout(timer); /* صامت: القسم يفضل مخفي */ });
  })();

  // ---- PWA: تسجيل service worker (فشل صامت) ----
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register((window.SITE_BASE || '') + 'sw.js').catch(function () {});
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
