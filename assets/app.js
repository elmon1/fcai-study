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

  // ---- تحية بالاسم من صفحة الإعدادات (fcai2-profile-v1) ----
  (function greet() {
    var el = document.getElementById('dashGreet');
    if (!el) return;
    try {
      var p = JSON.parse(localStorage.getItem('fcai2-profile-v1') || 'null');
      var name = p && typeof p.name === 'string' ? p.name.trim().slice(0, 40) : '';
      if (!name) return;
      var h = new Date().getHours();
      var hello = h < 12 ? 'صباح الخير' : h < 18 ? 'أهلاً بيك' : 'مساء الخير';
      el.textContent = hello + ' يا ' + name + ' 👋 يلا نكمل من حيث وقفنا.';
      el.hidden = false;
    } catch (e) {}
  })();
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
  // ---- إحصاءات لكل سؤال (Phase 3a): ظهور/صح/غلط/آخر نتيجة/تعليم 🚩 ----
  // المفتاح مُصدَّر، والتحقق عند القراءة يصفّي أي بيانات تالفة. المعرفات
  // ثابتة بالهاش من البناء، فالإحصاءات لا تنكسر مع إعادة البناء.
  var QSTATS_KEY = 'fcai2-qstats-v1';
  function loadQStats() {
    var out = { v: 1, items: {} };
    try {
      var raw = JSON.parse(localStorage.getItem(QSTATS_KEY) || 'null');
      var items = (raw && raw.v === 1 && raw.items && typeof raw.items === 'object') ? raw.items : {};
      Object.keys(items).forEach(function (id) {
        var e = items[id];
        if (!e || typeof e !== 'object') return;
        var s = Math.max(0, parseInt(e.s, 10) || 0);
        var c = Math.max(0, parseInt(e.c, 10) || 0);
        var w = Math.max(0, parseInt(e.w, 10) || 0);
        if (!s && !e.f) return;
        out.items[id] = {
          s: s, c: Math.min(c, s), w: Math.min(w, s),
          last: (e.last === 1 || e.last === 0) ? e.last : null,
          t: isFinite(e.t) ? e.t : 0, f: e.f ? 1 : 0
        };
      });
    } catch (err) {}
    return out;
  }
  function saveQStats(st) { try { localStorage.setItem(QSTATS_KEY, JSON.stringify(st)); } catch (e) {} }
  // ok: true صح، false غلط، null ظهور فقط (مقالي)
  function recordQResults(pairs) {
    if (!pairs || !pairs.length) return;
    var st = loadQStats();
    var now = Date.now();
    pairs.forEach(function (p) {
      var q = p[0], ok = p[1];
      if (!q || !q.id) return;
      var e = st.items[q.id] || { s: 0, c: 0, w: 0, last: null, t: 0, f: 0 };
      e.s++;
      if (ok === true) { e.c++; e.last = 1; }
      else if (ok === false) { e.w++; e.last = 0; }
      e.t = now;
      st.items[q.id] = e;
    });
    saveQStats(st);
  }
  function recordQResult(q, ok) { recordQResults([[q, ok]]); }
  function qFlagState(q) {
    if (!q || !q.id) return false;
    var e = loadQStats().items[q.id];
    return !!(e && e.f);
  }
  function toggleQFlag(q) {
    if (!q || !q.id) return false;
    var st = loadQStats();
    var e = st.items[q.id] || { s: 0, c: 0, w: 0, last: null, t: 0, f: 0 };
    e.f = e.f ? 0 : 1;
    st.items[q.id] = e;
    saveQStats(st);
    return !!e.f;
  }
  // ---- محفوظاتي (Phase 3ب): بوك مارك + ملاحظة شخصية لكل درس ----
  // مفتاح مُصدَّر: {v:1, items:{"slug:lessonId":{b:1, note:"…", t:ts}}}
  // يشمله تصدير/استيراد التقدم تلقائياً (بادئة fcai) ويُصفَّر مع التصفير.
  // التحقق عند القراءة يصفّي أي بيانات تالفة؛ الملاحظة سقفها 2000 حرف.
  var SAVED_KEY = 'fcai2-saved-v1';
  function sanitizeSaved(raw) {
    var out = { v: 1, items: {} };
    var items = (raw && raw.v === 1 && raw.items && typeof raw.items === 'object' && !Array.isArray(raw.items))
      ? raw.items : {};
    Object.keys(items).slice(0, 500).forEach(function (k) {
      if (!/^[^:\s]{1,60}:[^:\s]{1,200}$/.test(k)) return;
      var e = items[k];
      if (!e || typeof e !== 'object') return;
      var note = typeof e.note === 'string' ? e.note.slice(0, 2000) : '';
      var b = e.b ? 1 : 0;
      if (!b && !note.trim()) return;
      out.items[k] = { b: b, note: note, t: isFinite(e.t) ? e.t : 0 };
    });
    return out;
  }
  function loadSaved() {
    try { return sanitizeSaved(JSON.parse(localStorage.getItem(SAVED_KEY) || 'null')); }
    catch (e) { return { v: 1, items: {} }; }
  }
  function saveSaved(st) { try { localStorage.setItem(SAVED_KEY, JSON.stringify(st)); } catch (e) {} }
  function savedCounts(st) {
    var bm = 0, notes = 0;
    Object.keys(st.items).forEach(function (k) {
      if (st.items[k].b) bm++;
      if (st.items[k].note && st.items[k].note.trim()) notes++;
    });
    return { bookmarks: bm, notes: notes, total: Object.keys(st.items).length };
  }
  // ---- أولوية مادة (اقتراح صادق): قرب الامتحان + ضعف الإنجاز/النتيجة ----
  // days: أيام حتى الامتحان (null لو غير معروف/خلص)، pct: نسبة إنجاز الدروس،
  // best: أفضل نتيجة كويز % أو null لو لسه مختبرش. الإرجاع: مستوى + سبب معلن.
  function subjectPriority(days, pct, best) {
    var score = 0, reasons = [];
    if (days !== null && days !== undefined && days >= 0) {
      if (days <= 3) { score += 3; reasons.push('امتحانها قرب جداً'); }
      else if (days <= 7) { score += 2; reasons.push('امتحانها خلال أسبوع'); }
      else if (days <= 14) { score += 1; reasons.push('امتحانها خلال أسبوعين'); }
    }
    if (pct < 50) { score += 2; reasons.push('لسه مخلصتش نص دروسها'); }
    else if (pct < 85) { score += 1; reasons.push('فيه دروس متبقية'); }
    if (best !== null && best !== undefined && best < 60) { score += 2; reasons.push('أفضل نتيجة اختبار فيها ضعيفة'); }
    else if (best === null || best === undefined) { score += 1; reasons.push('لسه مختبرتش نفسك فيها'); }
    var level = score >= 4 ? 'عالية' : score >= 2 ? 'متوسطة' : 'عادية';
    return { score: score, level: level, reasons: reasons };
  }
  // ---- تحليل ما بعد الكويز: أداء الجلسة حسب الدرس (بيانات حقيقية فقط) ----
  // rows: [{subject, subjectName, lessonId, lessonTitle, scored, correct}]
  function analyzeRows(rows) {
    var list = (rows || []).filter(function (r) { return r && r.scored > 0; }).map(function (r) {
      return {
        subject: r.subject, subjectName: r.subjectName || r.subject,
        lessonId: r.lessonId, lessonTitle: r.lessonTitle || r.lessonId,
        scored: r.scored, correct: Math.min(r.correct, r.scored),
        pct: Math.round(Math.min(r.correct, r.scored) / r.scored * 100)
      };
    });
    list.sort(function (a, b) { return (a.pct - b.pct) || (b.scored - a.scored); });
    var weakest = list.filter(function (r) { return r.pct < 100; }).slice(0, 3);
    var totalScored = list.reduce(function (a, r) { return a + r.scored; }, 0);
    var totalCorrect = list.reduce(function (a, r) { return a + r.correct; }, 0);
    return { rows: list, weakest: weakest, totalScored: totalScored, totalCorrect: totalCorrect };
  }

  // ================= Phase 4: مخطط ذكي + توصية + تحليلات =================
  // دوال نقية (بلا DOM ولا localStorage) قابلة للمحاكاة في Node — كل رقم
  // فيها من بيانات الطالب الفعلية الممررة لها، وغياب البيانات = فراغ صريح.
  function dayKeyOf(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' +
      String(d.getDate()).padStart(2, '0');
  }
  function parseDayKey(k) {
    var p = String(k || '').split('-');
    return new Date(parseInt(p[0], 10) || 2000, (parseInt(p[1], 10) || 1) - 1, parseInt(p[2], 10) || 1);
  }
  function addDaysKey(k, n) {
    var d = parseDayKey(k); d.setDate(d.getDate() + n); return dayKeyOf(d);
  }
  function daysBetweenKeys(a, b) {
    return Math.round((parseDayKey(b) - parseDayKey(a)) / 86400000);
  }
  var WEEKDAY_AR = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  function isDayKey(k) { return /^\d{4}-\d{2}-\d{2}$/.test(String(k || '')); }

  // ---- مخزن المخطط: إعدادات + خطة مولّدة بحالة مهامها ----
  // {v:1, settings:{minutesPerDay, restDays:[0..6]}, generatedAt, plan:{days,coverage}}
  var PLANNER_KEY = 'fcai2-planner-v1';
  var PLAN_TASK_KINDS = { lesson: 1, mock: 1, review: 1, exam: 1 };
  function sanitizePlanTask(t) {
    if (!t || typeof t !== 'object' || !PLAN_TASK_KINDS[t.kind]) return null;
    if (typeof t.id !== 'string' || !t.id || t.id.length > 220) return null;
    return {
      id: t.id, kind: t.kind,
      subject: typeof t.subject === 'string' ? t.subject.slice(0, 60) : '',
      subjectName: typeof t.subjectName === 'string' ? t.subjectName.slice(0, 80) : '',
      lessonId: typeof t.lessonId === 'string' ? t.lessonId.slice(0, 200) : '',
      title: typeof t.title === 'string' ? t.title.slice(0, 220) : '',
      minutes: Math.min(600, Math.max(0, parseInt(t.minutes, 10) || 0)),
      status: (t.status === 'done' || t.status === 'cancelled') ? t.status : 'pending',
      postponed: !!t.postponed
    };
  }
  function sanitizePlanner(raw) {
    var out = { v: 1, settings: { minutesPerDay: 180, restDays: [] }, generatedAt: 0, plan: null };
    if (!raw || typeof raw !== 'object') return out;
    var s = raw.settings || {};
    if (isFinite(s.minutesPerDay)) {
      out.settings.minutesPerDay = Math.min(720, Math.max(30, Math.round(s.minutesPerDay)));
    }
    if (Array.isArray(s.restDays)) {
      out.settings.restDays = s.restDays.filter(function (d, i, a) {
        return d >= 0 && d <= 6 && a.indexOf(d) === i;
      }).map(function (d) { return parseInt(d, 10); });
    }
    out.generatedAt = isFinite(raw.generatedAt) ? raw.generatedAt : 0;
    var p = raw.plan;
    if (p && Array.isArray(p.days)) {
      var days = [];
      p.days.slice(0, 120).forEach(function (d) {
        if (!d || !isDayKey(d.date)) return;
        var tasks = (Array.isArray(d.tasks) ? d.tasks : []).map(sanitizePlanTask).filter(Boolean);
        days.push({
          date: d.date, weekday: parseDayKey(d.date).getDay(),
          rest: !!d.rest, exam: typeof d.exam === 'string' ? d.exam.slice(0, 60) : null,
          examName: typeof d.examName === 'string' ? d.examName.slice(0, 80) : '',
          capacity: Math.min(720, Math.max(0, parseInt(d.capacity, 10) || 0)),
          used: tasks.reduce(function (a, t) { return a + (t.status === 'cancelled' ? 0 : t.minutes); }, 0),
          tasks: tasks
        });
      });
      out.plan = { days: days, coverage: (p.coverage && typeof p.coverage === 'object') ? p.coverage : null };
    }
    return out;
  }
  function loadPlanner() {
    try { return sanitizePlanner(JSON.parse(localStorage.getItem(PLANNER_KEY) || 'null')); }
    catch (e) { return sanitizePlanner(null); }
  }
  function savePlanner(st) { try { localStorage.setItem(PLANNER_KEY, JSON.stringify(st)); } catch (e) {} }

  // ---- توليد خطة يوم بيوم حتى آخر فاينل (نقية) ----
  // input: {today, minutesPerDay, restDays, mistakes, dueCards,
  //   subjects:[{slug,name,weight,examDate,lessons:[{id,title,minutes,done,exam}]}],
  //   accuracy:{slug:pct|null}}
  // قواعد صارمة: الحمل اليومي لا يتجاوز المتاح أبداً؛ درس المادة قبل امتحانها
  // فقط؛ يوم الامتحان مراجعة خفيفة بلا دروس جديدة؛ أيام الراحة فارغة؛
  // امتحان تجريبي موقّت قبل كل مادة بيوم أو يومين إن أمكن؛ ما لا يتسع
  // يُصرَّح به في coverage.uncovered بدل إخفائه.
  function generatePlan(input) {
    var today = isDayKey(input.today) ? input.today : dayKeyOf(new Date());
    var cap = Math.min(720, Math.max(30, Math.round(input.minutesPerDay || 180)));
    var rest = {};
    (input.restDays || []).forEach(function (d) { rest[d] = 1; });
    var accuracy = input.accuracy || {};
    var subjects = (input.subjects || []).map(function (s) {
      var remaining = (s.lessons || []).filter(function (l) { return !l.done; });
      var examDate = isDayKey(s.examDate) ? s.examDate : null;
      var daysToExam = examDate ? daysBetweenKeys(today, examDate) : null;
      var acc = (accuracy[s.slug] === null || accuracy[s.slug] === undefined) ? null : accuracy[s.slug];
      var score = (s.weight || 1) * 2 + (acc === null ? 1 : (100 - acc) / 25);
      if (daysToExam !== null && daysToExam >= 0) {
        score += daysToExam <= 3 ? 8 : daysToExam <= 7 ? 5 : daysToExam <= 14 ? 2.5 : 0;
      }
      return {
        slug: s.slug, name: s.name, weight: s.weight || 1, examDate: examDate,
        daysToExam: daysToExam, queue: remaining.slice(), remainingTotal: remaining.length,
        remainingMinutes: remaining.reduce(function (a, l) { return a + (l.minutes || 25); }, 0),
        score: score, scheduled: 0
      };
    });
    var futureExams = subjects.filter(function (s) { return s.examDate && s.daysToExam >= 0; })
      .sort(function (a, b) { return a.daysToExam - b.daysToExam; });
    var horizon = futureExams.length ? futureExams[futureExams.length - 1].examDate : addDaysKey(today, 13);
    var examByDate = {};
    futureExams.forEach(function (s) { examByDate[s.examDate] = s; });
    // ضغط الموعد: مادة دروسها المتبقية تحتاج أكثر من 80% من طاقة أيامها
    // قبل الامتحان تأخذ دفعة أولوية كبيرة حتى لا تُرحَّل لآخر لحظة.
    subjects.forEach(function (s) {
      if (!s.examDate || s.daysToExam < 0 || !s.remainingMinutes) return;
      var studyDays = 0;
      for (var d = today; daysBetweenKeys(d, s.examDate) > 0; d = addDaysKey(d, 1)) {
        if (!rest[parseDayKey(d).getDay()] && !examByDate[d]) studyDays++;
      }
      s.studyDaysBefore = studyDays;
      if (studyDays > 0 && s.remainingMinutes / studyDays > cap * 0.8) s.score += 10;
      if (studyDays === 0 && s.remainingTotal) s.score += 10;
    });
    var ordered = subjects.slice().sort(function (a, b) {
      return (b.score - a.score) ||
        ((a.daysToExam === null ? 999 : a.daysToExam) - (b.daysToExam === null ? 999 : b.daysToExam));
    });
    // بناء الأيام
    var days = [], dayByDate = {};
    for (var dk = today; daysBetweenKeys(dk, horizon) >= 0; dk = addDaysKey(dk, 1)) {
      var wd = parseDayKey(dk).getDay();
      var examSubj = examByDate[dk] || null;
      var isRest = !!rest[wd] && !examSubj;
      var capacity = isRest ? 0 : (examSubj ? Math.min(cap, 60) : cap);
      var day = {
        date: dk, weekday: wd, rest: isRest,
        exam: examSubj ? examSubj.slug : null, examName: examSubj ? examSubj.name : '',
        capacity: capacity, used: 0, tasks: []
      };
      days.push(day); dayByDate[dk] = day;
    }
    function fits(day, minutes) { return day.used + minutes <= day.capacity; }
    function addTask(day, task) { day.tasks.push(task); day.used += task.minutes; }
    // 1) امتحان تجريبي موقّت قبل كل مادة بيومين (ثم يوم، ثم 3 أيام)
    var mocksPlaced = 0, mocksSkipped = 0;
    futureExams.forEach(function (s) {
      if (s.daysToExam === 0) { mocksSkipped++; return; }
      var mockMin = Math.min(45, cap);
      var placed = false;
      [2, 1, 3].forEach(function (back) {
        if (placed) return;
        var cand = dayByDate[addDaysKey(s.examDate, -back)];
        if (!cand || cand.rest || cand.exam) return;
        if (!fits(cand, mockMin)) return;
        addTask(cand, {
          id: 'mock:' + s.slug, kind: 'mock', subject: s.slug, subjectName: s.name,
          lessonId: '', title: 'امتحان تجريبي موقّت — ' + s.name, minutes: mockMin, status: 'pending'
        });
        placed = true; mocksPlaced++;
      });
      if (!placed) mocksSkipped++;
    });
    // 2) جلسة مراجعة يومية (بطاقات مستحقة/أخطاء) في أيام المذاكرة
    var reviewMin = cap >= 90 ? 15 : cap >= 60 ? 10 : 0;
    if (reviewMin) {
      days.forEach(function (day) {
        if (day.rest) return;
        var mins = day.exam ? Math.min(30, day.capacity) : reviewMin;
        if (mins > 0 && fits(day, mins)) {
          addTask(day, {
            id: 'review:' + day.date, kind: 'review', subject: '', subjectName: '',
            lessonId: '', title: day.exam
              ? 'مراجعة خفيفة قبل الامتحان — بطاقات وأخطاء سابقة'
              : 'جلسة مراجعة — بطاقات مستحقة وأخطاء سابقة إن وجدت',
            minutes: mins, status: 'pending'
          });
        }
      });
    }
    // 3) الدروس: جولات بالأولوية كل يوم (تشابك مواد) مع احترام موعد كل مادة
    days.forEach(function (day) {
      if (day.rest || day.exam) return;
      var progressed = true;
      while (progressed) {
        progressed = false;
        ordered.forEach(function (s) {
          if (!s.queue.length) return;
          if (s.examDate && daysBetweenKeys(day.date, s.examDate) <= 0) return; // قبل الامتحان فقط
          var lesson = s.queue[0];
          var mins = Math.max(5, lesson.minutes || 25);
          if (!fits(day, mins)) return;
          s.queue.shift(); s.scheduled++;
          addTask(day, {
            id: 'lesson:' + s.slug + ':' + lesson.id, kind: 'lesson', subject: s.slug,
            subjectName: s.name, lessonId: lesson.id, title: lesson.title,
            minutes: mins, status: 'pending'
          });
          progressed = true;
        });
      }
    });
    // علامة يوم الامتحان نفسه كمهمة صفرية الدقائق للعرض
    days.forEach(function (day) {
      if (day.exam) {
        day.tasks.unshift({
          id: 'exam:' + day.exam, kind: 'exam', subject: day.exam, subjectName: day.examName,
          lessonId: '', title: 'امتحان ' + day.examName + ' — بالتوفيق!', minutes: 0, status: 'pending'
        });
      }
    });
    var uncovered = [], perSubject = {}, totalRemaining = 0, totalScheduled = 0;
    subjects.forEach(function (s) {
      totalRemaining += s.remainingTotal; totalScheduled += s.scheduled;
      perSubject[s.slug] = {
        name: s.name, remaining: s.remainingTotal, scheduled: s.scheduled,
        uncovered: s.queue.length, examDate: s.examDate
      };
      s.queue.forEach(function (l) {
        uncovered.push({ subject: s.slug, subjectName: s.name, lessonId: l.id, title: l.title, minutes: l.minutes || 25 });
      });
    });
    return {
      days: days,
      coverage: {
        today: today, horizon: horizon, minutesPerDay: cap,
        totalRemaining: totalRemaining, scheduled: totalScheduled,
        uncoveredCount: uncovered.length, uncovered: uncovered.slice(0, 60),
        perSubject: perSubject, mocksPlaced: mocksPlaced, mocksSkipped: mocksSkipped,
        studyDays: days.filter(function (d) { return !d.rest && !d.exam; }).length,
        restDaysCount: days.filter(function (d) { return d.rest; }).length,
        totalCapacityMin: days.reduce(function (a, d) { return a + d.capacity; }, 0),
        totalPlannedMin: days.reduce(function (a, d) { return a + d.used; }, 0),
        mistakesAtGeneration: input.mistakes || 0, dueCardsAtGeneration: input.dueCards || 0
      }
    };
  }
  // دمج حالة خطة قديمة في خطة جديدة: المنجز/الملغي يبقى، والمؤجل يبقى في
  // تاريخه المؤجل (وقد يتجاوز طاقة اليوم — يُعلَّم over بصراحة بدل إخفائه).
  function mergePlanState(newPlan, oldPlan, today) {
    if (!oldPlan || !Array.isArray(oldPlan.days)) return newPlan;
    var oldById = {};
    oldPlan.days.forEach(function (d) {
      (d.tasks || []).forEach(function (t) { oldById[t.id] = { task: t, date: d.date }; });
    });
    var dayByDate = {};
    newPlan.days.forEach(function (d) { dayByDate[d.date] = d; });
    var moved = [];
    newPlan.days.forEach(function (day) {
      day.tasks = day.tasks.filter(function (t) {
        var old = oldById[t.id];
        if (!old) return true;
        if (old.task.status === 'done' || old.task.status === 'cancelled') {
          t.status = old.task.status; return true;
        }
        if (old.task.postponed && old.date !== day.date && old.date >= today && dayByDate[old.date]) {
          t.postponed = true; moved.push({ task: t, to: old.date }); return false;
        }
        return true;
      });
    });
    moved.forEach(function (m) { dayByDate[m.to].tasks.push(m.task); });
    newPlan.days.forEach(function (day) {
      day.used = day.tasks.reduce(function (a, t) { return a + (t.status === 'cancelled' ? 0 : t.minutes); }, 0);
      day.over = day.used > day.capacity;
    });
    return newPlan;
  }

  // ---- آخر نشاط (استئناف) ----
  var LAST_KEY = 'fcai2-last-v1';
  function recordLast(entry) {
    try {
      if (!entry || !entry.href || !entry.title) return;
      localStorage.setItem(LAST_KEY, JSON.stringify({
        kind: String(entry.kind || '').slice(0, 20),
        title: String(entry.title).slice(0, 160),
        href: String(entry.href).slice(0, 300),
        t: Date.now()
      }));
    } catch (e) {}
  }
  function loadLast() {
    try {
      var raw = JSON.parse(localStorage.getItem(LAST_KEY) || 'null');
      if (raw && typeof raw.href === 'string' && raw.href && typeof raw.title === 'string' && raw.title) return raw;
    } catch (e) {}
    return null;
  }

  // ---- توصية «ذاكر ايه دلوقتي؟» (نقية) ----
  // input: {minutes, mistakes, flagged, dueCards, attemptsCount,
  //   subjects:[{slug,name,weight,examDays,pctDone,best,accuracy,nextLesson:{id,title,minutes}|null}]}
  // كل مرشح بدرجة وسبب معلن؛ الوقت المتاح يغيّر الترتيب فعلاً.
  function recommendNow(input) {
    var minutes = [15, 30, 60].indexOf(input.minutes) !== -1 ? input.minutes : 30;
    var cands = [];
    if (input.dueCards > 0) {
      cands.push({
        kind: 'cards', title: 'راجع بطاقاتك المستحقة (' + input.dueCards + ')',
        reason: 'عندك ' + input.dueCards + ' بطاقة مستحقة النهاردة — المراجعة في معادها هي اللي بتثبّت المعلومة في الذاكرة الطويلة.',
        href: 'flashcards.html?scope=all', estMin: Math.min(minutes, Math.max(5, Math.ceil(input.dueCards * 0.5))),
        score: 52 + Math.min(28, input.dueCards) + (minutes <= 15 ? 12 : 0)
      });
    }
    if (input.mistakes > 0) {
      cands.push({
        kind: 'mistakes', title: 'صحّح أخطاءك السابقة (' + input.mistakes + ' سؤال)',
        reason: 'دي أسئلة غلطت فيها آخر مرة — إصلاحها قبل الفاينل أعلى قيمة من أسئلة جديدة.',
        href: 'quiz.html?focus=mistakes', estMin: minutes,
        score: 48 + Math.min(24, input.mistakes) + (minutes <= 15 ? 6 : 0)
      });
    }
    (input.subjects || []).forEach(function (s) {
      var prio = subjectPriority(s.examDays, s.pctDone, s.best);
      if (s.nextLesson) {
        var fit = s.nextLesson.minutes <= minutes;
        var score = prio.score * 8 + (s.weight || 1) * 3 +
          (s.accuracy !== null && s.accuracy !== undefined && s.accuracy < 60 ? 10 : 0) +
          (fit ? 10 : -Math.min(20, (s.nextLesson.minutes - minutes) / 3));
        var why = prio.reasons.length ? prio.reasons.join('، ') : 'لسه فيها دروس متبقية';
        if (s.examDays !== null && s.examDays !== undefined && s.examDays >= 0) {
          why += ' — فاينلها بعد ' + s.examDays + ' يوم';
        }
        cands.push({
          kind: 'lesson', subject: s.slug,
          title: 'درس ' + s.name + ': ' + s.nextLesson.title,
          reason: why + (fit ? '، والدرس يخلص في وقتك المتاح.' : '، بس الدرس أطول من وقتك — ابدأ فيه وكمّله بعدين.'),
          href: 'subjects/' + s.slug + '.html#' + s.nextLesson.id,
          estMin: s.nextLesson.minutes, score: score
        });
      }
      if (s.examDays !== null && s.examDays !== undefined && s.examDays >= 0 && s.examDays <= 7 && s.pctDone >= 40) {
        cands.push({
          kind: 'mock', subject: s.slug,
          title: 'امتحان تجريبي موقّت — ' + s.name,
          reason: 'فاينل ' + s.name + ' بعد ' + s.examDays + ' يوم وخلصت ' + s.pctDone + '% من دروسها — جرّب نفسك بظروف الامتحان.',
          href: 'quiz.html?subject=' + s.slug + '&mode=exam&exam=1',
          estMin: Math.max(20, minutes), score: 58 + (7 - s.examDays) * 4 + (minutes >= 60 ? 10 : minutes <= 15 ? -18 : 0)
        });
      }
    });
    if (input.attemptsCount > 0) {
      cands.push({
        kind: 'weak', title: 'اختبار تركيز على الضعف',
        reason: 'من نتائج محاولاتك السابقة — أسئلة من أضعف نقاطك الفعلية.',
        href: 'quiz.html?focus=weak', estMin: minutes, score: 38 + (minutes >= 30 ? 4 : 0)
      });
    }
    if (input.flagged > 0) {
      cands.push({
        kind: 'flagged', title: 'الأسئلة المعلّمة 🚩 (' + input.flagged + ')',
        reason: 'علّمتها بنفسك عشان ترجعلها — دي أولوياتك الشخصية.',
        href: 'quiz.html?focus=flagged', estMin: minutes, score: 34
      });
    }
    cands.sort(function (a, b) { return b.score - a.score; });
    var seen = {}, out = [];
    cands.forEach(function (c) {
      var key = c.kind + ':' + (c.subject || '');
      if (seen[key] || out.length >= 3) return;
      seen[key] = 1; out.push(c);
    });
    if (!out.length) {
      out.push({
        kind: 'quiz', title: 'اختبار سريع على الأضعف (إلكترونيات + فيزياء 1)',
        reason: 'لسه مفيش بيانات كفاية لتوصية شخصية — ابدأ باختبار قصير ونتائجه هتغذّي التوصيات بعد كده.',
        href: 'quiz.html?scope=weakest', estMin: minutes, score: 1
      });
    }
    return out;
  }

  // ---- تحليلات الأداء (نقية) — من بيانات الطالب الفعلية فقط ----
  // input: {attempts, qstatsItems, questionsById, fsrs, cardsTotal, done,
  //         totals, names, today}
  function computeAnalytics(input) {
    var attempts = (input.attempts || []).slice().sort(function (a, b) { return a.t - b.t; });
    var qstats = input.qstatsItems || {};
    var byId = input.questionsById || {};
    var subjAgg = {}, lessonAgg = {}, repeated = [];
    var seenQuestions = 0;
    Object.keys(qstats).forEach(function (id) {
      var e = qstats[id], q = byId[id];
      if (!q) return;
      seenQuestions++;
      var scored = (e.c || 0) + (e.w || 0);
      if (!subjAgg[q.subject]) {
        subjAgg[q.subject] = { slug: q.subject, name: q.subjectName || q.subject, scored: 0, correct: 0, seen: 0 };
      }
      subjAgg[q.subject].seen++;
      subjAgg[q.subject].scored += scored;
      subjAgg[q.subject].correct += e.c || 0;
      var lk = q.subject + ':' + q.lessonId;
      if (!lessonAgg[lk]) {
        lessonAgg[lk] = {
          subject: q.subject, subjectName: q.subjectName || q.subject,
          lessonId: q.lessonId, lessonTitle: q.lessonTitle || q.lessonId, scored: 0, correct: 0
        };
      }
      lessonAgg[lk].scored += scored;
      lessonAgg[lk].correct += e.c || 0;
      if ((e.w || 0) >= 2) {
        repeated.push({
          id: id, q: q.q, subject: q.subject, subjectName: q.subjectName || q.subject,
          lessonId: q.lessonId, lessonTitle: q.lessonTitle || q.lessonId,
          wrong: e.w, correct: e.c || 0, last: e.last
        });
      }
    });
    var subjectAccuracy = Object.keys(subjAgg).map(function (k) {
      var r = subjAgg[k];
      r.pct = r.scored ? Math.round(r.correct / r.scored * 100) : null;
      return r;
    }).filter(function (r) { return r.scored > 0; })
      .sort(function (a, b) { return a.pct - b.pct; });
    var lessonAccuracy = Object.keys(lessonAgg).map(function (k) {
      var r = lessonAgg[k];
      r.pct = r.scored ? Math.round(r.correct / r.scored * 100) : null;
      return r;
    }).filter(function (r) { return r.scored >= 3; })
      .sort(function (a, b) { return (a.pct - b.pct) || (b.scored - a.scored); });
    repeated.sort(function (a, b) { return b.wrong - a.wrong; });
    var trend = attempts.filter(function (a) {
      return a.pct !== null && a.pct !== undefined && isFinite(a.pct);
    }).map(function (a) {
      return { t: a.t, pct: a.pct, mode: a.mode || 'practice', scope: a.scope || '' };
    });
    var totalScored = attempts.reduce(function (a, x) { return a + (x.scored || 0); }, 0);
    var totalCorrect = attempts.reduce(function (a, x) { return a + (x.correct || 0); }, 0);
    // نشاط آخر 14 يوماً: محاولات كويز + مراجعات بطاقات في كل يوم
    var today = isDayKey(input.today) ? input.today : dayKeyOf(new Date());
    var actByDay = {};
    attempts.forEach(function (a) {
      var k = dayKeyOf(new Date(a.t));
      actByDay[k] = actByDay[k] || { attempts: 0, reviews: 0 };
      actByDay[k].attempts++;
    });
    var fsrs = input.fsrs || { cards: {}, goal: 20, stats: { reviews: 0, mature: 0, recalled: 0, days: {} } };
    Object.keys(fsrs.stats.days || {}).forEach(function (k) {
      actByDay[k] = actByDay[k] || { attempts: 0, reviews: 0 };
      actByDay[k].reviews += fsrs.stats.days[k];
    });
    var last14 = [];
    for (var i = 13; i >= 0; i--) {
      var dk = addDaysKey(today, -i);
      var act = actByDay[dk] || { attempts: 0, reviews: 0 };
      last14.push({ date: dk, weekday: parseDayKey(dk).getDay(), attempts: act.attempts, reviews: act.reviews });
    }
    var now = Date.now(), due = 0, seenCards = 0;
    Object.keys(fsrs.cards || {}).forEach(function (id) {
      seenCards++;
      if (fsrs.cards[id].due <= now) due++;
    });
    var done = input.done || {}, totals = input.totals || {}, names = input.names || {};
    var progress = Object.keys(totals).map(function (slug) {
      var n = 0;
      Object.keys(done).forEach(function (k) { if (k.indexOf(slug + ':') === 0 && done[k]) n++; });
      return {
        slug: slug, name: names[slug] || slug, n: n, total: totals[slug],
        pct: totals[slug] ? Math.round(n / totals[slug] * 100) : 0
      };
    }).sort(function (a, b) { return a.pct - b.pct; });
    return {
      subjectAccuracy: subjectAccuracy,
      lessonAccuracy: lessonAccuracy.slice(0, 8),
      lessonsWithData: lessonAccuracy.length,
      seenQuestions: seenQuestions,
      trend: trend,
      attemptsSummary: {
        count: attempts.length, totalScored: totalScored, totalCorrect: totalCorrect,
        accuracy: totalScored ? Math.round(totalCorrect / totalScored * 100) : null,
        lastPct: trend.length ? trend[trend.length - 1].pct : null,
        avgPct: trend.length ? Math.round(trend.reduce(function (a, x) { return a + x.pct; }, 0) / trend.length) : null
      },
      last14: last14,
      activeDays14: last14.filter(function (d) { return d.attempts + d.reviews > 0; }).length,
      repeatedMistakes: repeated.slice(0, 10),
      repeatedCount: repeated.length,
      cards: {
        total: input.cardsTotal || 0, seen: seenCards, due: due,
        fresh: Math.max(0, (input.cardsTotal || 0) - seenCards),
        reviews: fsrs.stats.reviews || 0, goal: fsrs.goal || 20,
        doneToday: (fsrs.stats.days || {})[today] || 0,
        retentionPct: fsrs.stats.mature > 0 ? Math.round(fsrs.stats.recalled / fsrs.stats.mature * 100) : null,
        matureReviews: fsrs.stats.mature || 0
      },
      progress: progress
    };
  }

  // ---- FSRS-5: تكرار متباعد حقيقي (معاملات افتراضية موثقة، احتفاظ 90%) ----
  // S=الاستقرار (أيام حتى يهبط الاحتفاظ لـ90%)، D=الصعوبة 1..10.
  // Again=1 Hard=2 Good=3 Easy=4. المراجعة في نفس اليوم لها صيغة قصيرة المدى.
  var FSRS_W = [0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046,
    1.54575, 0.1192, 1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621];
  var FSRS_DECAY = -0.5, FSRS_FACTOR = 19 / 81, FSRS_RETENTION = 0.9;
  var FSRS_KEY = 'fcai2-cards-fsrs-v1';
  function fsrsClampD(d) { return Math.min(10, Math.max(1, d)); }
  function fsrsInitS(g) { return FSRS_W[g - 1]; }
  function fsrsInitD(g) { return fsrsClampD(FSRS_W[4] - Math.exp(FSRS_W[5] * (g - 1)) + 1); }
  function fsrsRetrievability(elapsedDays, s) {
    return Math.pow(1 + FSRS_FACTOR * Math.max(0, elapsedDays) / s, FSRS_DECAY);
  }
  function fsrsIntervalDays(s) {
    return Math.max(1, Math.round(s / FSRS_FACTOR * (Math.pow(FSRS_RETENTION, 1 / FSRS_DECAY) - 1)));
  }
  function fsrsNextD(d, g) {
    var delta = -FSRS_W[6] * (g - 3);
    var nd = d + delta * (10 - d) / 9;
    return fsrsClampD(FSRS_W[7] * fsrsInitD(4) + (1 - FSRS_W[7]) * nd);
  }
  function fsrsNextS(d, s, r, g) {
    if (g === 1) {
      var sf = FSRS_W[11] * Math.pow(d, -FSRS_W[12]) * (Math.pow(s + 1, FSRS_W[13]) - 1) * Math.exp(FSRS_W[14] * (1 - r));
      return Math.max(0.1, Math.min(sf, s));
    }
    var hardPenalty = g === 2 ? FSRS_W[15] : 1;
    var easyBonus = g === 4 ? FSRS_W[16] : 1;
    return s * (Math.exp(FSRS_W[8]) * (11 - d) * Math.pow(s, -FSRS_W[9]) *
      (Math.exp(FSRS_W[10] * (1 - r)) - 1) * hardPenalty * easyBonus + 1);
  }
  // card: حالة سابقة أو null لبطاقة جديدة. يرجع حالة جديدة كاملة.
  function fsrsReview(card, grade, now) {
    now = now || Date.now();
    if (!card || !card.s) {
      var s0 = fsrsInitS(grade);
      return {
        s: s0, d: fsrsInitD(grade),
        due: grade === 1 ? now + 10 * 60000 : now + fsrsIntervalDays(s0) * 86400000,
        last: now, reps: 1, lapses: grade === 1 ? 1 : 0,
        state: grade === 1 ? 'relearning' : 'review'
      };
    }
    var elapsed = Math.max(0, (now - (card.last || now)) / 86400000);
    var d = fsrsNextD(card.d || 5, grade);
    var s;
    if (elapsed < 1) {
      s = card.s * Math.exp(FSRS_W[17] * (grade - 3 + FSRS_W[18]));
      if (grade === 1) s = Math.min(s, card.s);
    } else {
      s = fsrsNextS(card.d || 5, card.s, fsrsRetrievability(elapsed, card.s), grade);
    }
    s = Math.max(0.1, s);
    return {
      s: s, d: d,
      due: grade === 1 ? now + 10 * 60000 : now + fsrsIntervalDays(s) * 86400000,
      last: now, reps: (card.reps || 0) + 1,
      lapses: (card.lapses || 0) + (grade === 1 ? 1 : 0),
      state: grade === 1 ? 'relearning' : 'review'
    };
  }
  function fsrsPreviewDays(card, now) {
    now = now || Date.now();
    var out = {};
    for (var g = 1; g <= 4; g++) out[g] = Math.max(0, Math.round((fsrsReview(card, g, now).due - now) / 86400000));
    return out;
  }
  function loadFsrs() {
    var out = { v: 1, cards: {}, goal: 20, stats: { reviews: 0, mature: 0, recalled: 0, again: 0, hard: 0, good: 0, easy: 0, days: {} } };
    try {
      var raw = JSON.parse(localStorage.getItem(FSRS_KEY) || 'null');
      if (raw && raw.v === 1 && raw.cards && typeof raw.cards === 'object') {
        Object.keys(raw.cards).forEach(function (id) {
          var c = raw.cards[id];
          if (!c || typeof c !== 'object' || !isFinite(c.s) || !isFinite(c.due)) return;
          out.cards[id] = {
            s: Math.max(0.1, c.s), d: fsrsClampD(isFinite(c.d) ? c.d : 5),
            due: c.due, last: isFinite(c.last) ? c.last : c.due,
            reps: Math.max(0, parseInt(c.reps, 10) || 0),
            lapses: Math.max(0, parseInt(c.lapses, 10) || 0),
            state: c.state === 'relearning' ? 'relearning' : 'review'
          };
        });
        if (isFinite(raw.goal) && raw.goal >= 5 && raw.goal <= 200) out.goal = Math.round(raw.goal);
        if (raw.stats && typeof raw.stats === 'object') {
          ['reviews', 'mature', 'recalled', 'again', 'hard', 'good', 'easy'].forEach(function (k) {
            out.stats[k] = Math.max(0, parseInt(raw.stats[k], 10) || 0);
          });
          if (raw.stats.days && typeof raw.stats.days === 'object') {
            Object.keys(raw.stats.days).forEach(function (k) {
              var n = parseInt(raw.stats.days[k], 10);
              if (/^\d{4}-\d{2}-\d{2}$/.test(k) && n > 0) out.stats.days[k] = n;
            });
          }
        }
      }
    } catch (e) {}
    return out;
  }
  function saveFsrs(st) { try { localStorage.setItem(FSRS_KEY, JSON.stringify(st)); } catch (e) {} }
  // ترحيل تقدم البطاقات القديم (fcai2-cards: موعد فقط، عارف=+3 أيام/لسه=+يوم):
  // موعد مستقبلي ⇒ غالباً «عارف» قريباً ⇒ S=3 وD=5؛ موعد فات ⇒ S=1.5 وD=6
  // ويفضل مستحقاً. المفتاح القديم لا يُمسح (رجوع آمن + تصدير يشمله).
  function migrateLegacyCards(st, cards) {
    var legacy = loadJSON('fcai2-cards', {});
    var now = Date.now(), changed = false;
    (cards || []).forEach(function (c) {
      if (st.cards[c.id]) return;
      var dueStr = legacy[c.id] || (c.legacyId ? legacy[c.legacyId] : null);
      if (!dueStr) return;
      var due = new Date(dueStr + 'T00:00:00').getTime();
      if (!isFinite(due)) return;
      var future = due > now;
      st.cards[c.id] = {
        s: future ? 3 : 1.5, d: future ? 5 : 6, due: due,
        last: due - (future ? 3 : 1) * 86400000,
        reps: 1, lapses: 0, state: 'review'
      };
      changed = true;
    });
    if (changed) saveFsrs(st);
    return st;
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
      saveDone(done); refreshProgress(); refreshCards(); paintDoneBtns();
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

  // ---- شريط الدرس السريع (Phase 3ب): بوك مارك + ملاحظتي + زر إنجاز ----
  // زر الإنجاز بيبدّل نفس checkbox الدرس فبيعدي على نفس منطق الاحتفال.
  function paintSavedUI() {
    var st = loadSaved();
    document.querySelectorAll('[data-bookmark]').forEach(function (btn) {
      var on = !!(st.items[btn.getAttribute('data-bookmark')] || {}).b;
      btn.textContent = on ? '★ محفوظ في محفوظاتي' : '☆ احفظ الدرس';
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    document.querySelectorAll('[data-note-btn]').forEach(function (btn) {
      var e = st.items[btn.getAttribute('data-note-btn')] || {};
      btn.textContent = (e.note && e.note.trim()) ? '📝 ملاحظتي (مكتوبة)' : '📝 اكتب ملاحظة';
      btn.classList.toggle('on', !!(e.note && e.note.trim()));
    });
    // نجمة في فهرس المادة جنب الدروس المحفوظة
    document.querySelectorAll('.toc a[href^="#"]').forEach(function (a) {
      var id = a.getAttribute('href').slice(1);
      var on = subject && !!((st.items[subject + ':' + id] || {}).b);
      var star = a.querySelector('.toc-star');
      if (on && !star) {
        star = document.createElement('span');
        star.className = 'toc-star'; star.textContent = ' ★';
        star.title = 'محفوظ في محفوظاتي';
        a.appendChild(star);
      } else if (!on && star) star.remove();
    });
    var sc = document.getElementById('savedCount');
    if (sc) {
      var c = savedCounts(st);
      sc.textContent = c.total
        ? ('عندك ' + c.bookmarks + ' درس محفوظ و' + c.notes + ' ملاحظة شخصية')
        : 'لسه محفظتش دروس — دوس ☆ «احفظ الدرس» فوق أي درس واكتب ملاحظاتك، وهتلاقيهم هنا';
    }
  }
  document.querySelectorAll('[data-bookmark]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var k = btn.getAttribute('data-bookmark');
      var st = loadSaved();
      var e = st.items[k] || { b: 0, note: '', t: 0 };
      e.b = e.b ? 0 : 1; e.t = Date.now();
      if (!e.b && !(e.note && e.note.trim())) delete st.items[k]; else st.items[k] = e;
      saveSaved(st); paintSavedUI(); beepTick();
      showToast(e.b ? 'اتحفظ في محفوظاتي ★' : 'اتشال من محفوظاتي');
    });
  });
  document.querySelectorAll('[data-note-btn]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var wrap = btn.closest('.lesson').querySelector('[data-note-wrap]');
      if (!wrap) return;
      wrap.hidden = !wrap.hidden;
      if (!wrap.hidden) {
        var ta = wrap.querySelector('textarea');
        var e = loadSaved().items[btn.getAttribute('data-note-btn')] || {};
        if (ta && ta.value !== (e.note || '')) ta.value = e.note || '';
        if (ta) ta.focus();
      }
    });
  });
  document.querySelectorAll('[data-note-wrap]').forEach(function (wrap) {
    var k = wrap.getAttribute('data-note-wrap');
    var ta = wrap.querySelector('textarea');
    var state = wrap.querySelector('.note-state');
    var timer = null;
    function persist() {
      var st = loadSaved();
      var e = st.items[k] || { b: 0, note: '', t: 0 };
      e.note = (ta.value || '').slice(0, 2000); e.t = Date.now();
      if (!e.b && !e.note.trim()) delete st.items[k]; else st.items[k] = e;
      saveSaved(st); paintSavedUI();
      if (state) state.textContent = e.note.trim() ? '✓ ملاحظتك اتحفظت على جهازك' : '';
    }
    if (ta) ta.addEventListener('input', function () {
      if (state) state.textContent = 'بيتحفظ…';
      clearTimeout(timer); timer = setTimeout(persist, 600);
    });
    var del = wrap.querySelector('[data-note-del]');
    if (del) del.addEventListener('click', function () {
      if (ta) ta.value = '';
      persist();
      if (state) state.textContent = 'الملاحظة اتمسحت';
    });
  });
  function paintDoneBtns() {
    document.querySelectorAll('[data-done-btn]').forEach(function (btn) {
      var on = !!done[btn.getAttribute('data-done-btn')];
      btn.textContent = on ? '✓ الدرس منجز — دوس للإلغاء' : 'علّم الدرس كمنجز';
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  document.querySelectorAll('[data-done-btn]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var k = btn.getAttribute('data-done-btn');
      var box = document.querySelector('.done-check input[data-section="' + k + '"]');
      if (box) { box.checked = !box.checked; box.dispatchEvent(new Event('change')); }
      paintDoneBtns();
    });
  });
  paintSavedUI();
  paintDoneBtns();
  window.addEventListener('storage', function () { paintSavedUI(); paintDoneBtns(); });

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
    // بطاقة مادة أغنى (Phase 3ب): فاينل وعدّاد + أفضل نتيجة + أولوية مقترحة
    // + وقت متبقٍ تقديري + «كمّل من حيث وقفت» — كلها من بيانات حقيقية.
    document.querySelectorAll('[data-subject-extra]').forEach(function (el) {
      var slug = el.getAttribute('data-subject-extra');
      var c = countsFor(slug);
      var exam = (window.EXAM_SCHEDULE || []).filter(function (e) { return e.slug === slug; })[0] || null;
      var days = null;
      if (exam) {
        var t0 = new Date(); t0.setHours(0, 0, 0, 0);
        days = Math.round((new Date(exam.date + 'T00:00:00') - t0) / 86400000);
      }
      var bestMap = loadJSON('fcai2-quiz-best', {});
      var best = bestMap[slug];
      if (best === undefined) { var ba = bestFromAttempts(slug); best = ba === null ? null : ba; }
      var pri = subjectPriority(days, c.pct, best);
      var planSubj = window.PLAN_META
        ? window.PLAN_META.subjects.filter(function (s) { return s.slug === slug; })[0] : null;
      var nextLesson = null, leftMin = 0, leftCount = 0;
      if (planSubj) {
        planSubj.lessons.forEach(function (l) {
          if (!d[slug + ':' + l.id]) {
            leftCount++; leftMin += l.minutes || 0;
            if (!nextLesson) nextLesson = l;
          }
        });
      }
      el.textContent = '';
      function line(txt, cls) {
        var s = document.createElement('span');
        s.className = 'card-extra-line' + (cls ? ' ' + cls : '');
        s.textContent = txt;
        el.appendChild(s);
        return s;
      }
      if (exam) {
        line('📅 الفاينل: ' + exam.dateLabel + (days === null ? '' : days < 0 ? ' (خلص ✓)' : days === 0 ? ' — النهاردة!' : days === 1 ? ' — بكره!' : ' — بعد ' + days + ' يوم'));
      }
      line(best === null || best === undefined
        ? '🏆 أفضل نتيجة اختبار: لسه مختبرتش نفسك فيها'
        : '🏆 أفضل نتيجة اختبار: ' + best + '%');
      if (days === null || days >= 0) {
        line('🎯 أولوية مقترحة: ' + pri.level + (pri.reasons.length ? ' — ' + pri.reasons.join('، ') : ' — ماشي كويس فيها'),
          'card-pri pri-' + (pri.level === 'عالية' ? 'high' : pri.level === 'متوسطة' ? 'mid' : 'low'));
      }
      if (planSubj && leftCount > 0) {
        line('⏱ متبقي ≈ ' + (leftMin >= 60 ? (Math.round(leftMin / 60 * 10) / 10) + ' ساعة' : leftMin + ' دقيقة') +
          ' (' + leftCount + ' درس — تقدير من مدد الدروس)');
      } else if (planSubj && c.total > 0 && c.n >= c.total) {
        line('✅ خلصت كل دروس المادة — وقت المراجعة وحل الامتحانات');
      }
      if (nextLesson) {
        var a = document.createElement('a');
        a.className = 'card-continue';
        a.href = (window.SITE_BASE || '') + 'subjects/' + slug + '.html#' + nextLesson.id;
        a.textContent = '▶ كمّل من حيث وقفت: ' + nextLesson.title;
        el.appendChild(a);
      }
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
      var st = migrateLegacyCards(loadFsrs(), cards);
      var now = Date.now();
      var due = 0, fresh = 0;
      cards.forEach(function (c) {
        var e = st.cards[c.id];
        if (!e) fresh++;
        else if (e.due <= now) due++;
      });
      var doneToday = st.stats.days[todayKey()] || 0;
      var newToday = Math.max(0, Math.min(fresh, st.goal - doneToday));
      dueEl.textContent = (due + newToday) + ' بطاقة لمراجعة النهاردة (' + due + ' مستحقة + ' + newToday + ' جديدة من هدف ' + st.goal + ')';
      window.__dueInfo = { due: due, fresh: fresh, newToday: newToday };
      if (typeof renderRecommendation === 'function') renderRecommendation();
    }).catch(function () { dueEl.textContent = ''; });
  }
  // روابط الأوضاع الذكية في الداشبورد — تظهر بس لو فيه بيانات حقيقية
  var smartEl = document.getElementById('smartQuizLinks');
  if (smartEl) {
    var qsItems = loadQStats().items;
    var mistakes = 0, flagged = 0;
    Object.keys(qsItems).forEach(function (id) {
      if (qsItems[id].last === 0) mistakes++;
      if (qsItems[id].f) flagged++;
    });
    var links = [];
    if (mistakes) links.push('<a href="quiz.html?focus=mistakes">أخطائي السابقة (' + mistakes + ')</a>');
    if (flagged) links.push('<a href="quiz.html?focus=flagged">المعلّمة 🚩 (' + flagged + ')</a>');
    if (mistakes || loadAttempts().length) links.push('<a href="quiz.html?focus=weak">تركيز على الضعف</a>');
    if (links.length) smartEl.innerHTML = ' • ' + links.join(' • ');
  }

  // ---- Phase 4 UI: توصية «ذاكر ايه دلوقتي؟» + استئناف آخر نشاط ----
  function accuracyBySubject() {
    var agg = {};
    loadAttempts().forEach(function (a) {
      Object.keys(a.subjects || {}).forEach(function (slug) {
        var s = a.subjects[slug];
        if (!s || !s.scored) return;
        agg[slug] = agg[slug] || { scored: 0, correct: 0 };
        agg[slug].scored += s.scored; agg[slug].correct += s.correct || 0;
      });
    });
    var out = {};
    Object.keys(agg).forEach(function (slug) {
      out[slug] = agg[slug].scored ? Math.round(agg[slug].correct / agg[slug].scored * 100) : null;
    });
    return out;
  }
  function examDaysBySubject() {
    var out = {}, today0 = new Date(); today0.setHours(0, 0, 0, 0);
    (window.EXAM_SCHEDULE || []).forEach(function (e) {
      out[e.slug] = Math.round((new Date(e.date + 'T00:00:00') - today0) / 86400000);
    });
    return out;
  }
  var recMinutes = 30;
  function renderRecommendation() {
    var box = document.getElementById('recList');
    if (!box || !window.PLAN_META) return;
    var d = loadDone();
    var best = loadJSON('fcai2-quiz-best', {});
    var acc = accuracyBySubject();
    var examDays = examDaysBySubject();
    var qs = loadQStats().items, mistakes = 0, flagged = 0;
    Object.keys(qs).forEach(function (id) {
      if (qs[id].last === 0) mistakes++;
      if (qs[id].f) flagged++;
    });
    var subjects = window.PLAN_META.subjects.map(function (s) {
      var total = (window.SITE_TOTALS || {})[s.slug] || s.lessons.length;
      var n = 0;
      Object.keys(d).forEach(function (k) { if (k.indexOf(s.slug + ':') === 0 && d[k]) n++; });
      var next = s.lessons.filter(function (l) { return !d[s.slug + ':' + l.id]; })[0] || null;
      var b = best[s.slug];
      if (b === undefined) { var ba = bestFromAttempts(s.slug); b = ba === null ? null : ba; }
      return {
        slug: s.slug, name: s.name, weight: s.weight,
        examDays: (examDays[s.slug] === undefined ? null : examDays[s.slug]),
        pctDone: total ? Math.round(n / total * 100) : 0,
        best: b, accuracy: (acc[s.slug] === undefined ? null : acc[s.slug]),
        nextLesson: next ? { id: next.id, title: next.title, minutes: next.minutes } : null
      };
    });
    var recs = recommendNow({
      minutes: recMinutes, mistakes: mistakes, flagged: flagged,
      dueCards: (window.__dueInfo && window.__dueInfo.due) || 0,
      attemptsCount: loadAttempts().length, subjects: subjects
    });
    box.innerHTML = recs.map(function (r, i) {
      return '<div class="rec-card' + (i === 0 ? ' rec-main' : '') + '">' +
        '<div class="rec-head"><strong>' + (i === 0 ? 'ابدأ بده: ' : 'بديل: ') + bidi(esc(r.title)) + '</strong>' +
        '<span class="mins">~' + r.estMin + ' دقيقة</span></div>' +
        '<p class="muted">' + esc(r.reason) + '</p>' +
        '<a class="btn btn-primary rec-start" href="' + esc(r.href) + '">ابدأ دلوقتي ←</a></div>';
    }).join('');
  }
  (function wireRecommendation() {
    var chips = document.querySelectorAll('[data-rec-minutes]');
    if (!chips.length) return;
    chips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        recMinutes = parseInt(chip.getAttribute('data-rec-minutes'), 10) || 30;
        chips.forEach(function (c) {
          c.setAttribute('aria-pressed', c === chip ? 'true' : 'false');
          c.classList.toggle('on', c === chip);
        });
        renderRecommendation();
      });
    });
    renderRecommendation();
  })();
  // استئناف آخر نشاط في الداشبورد
  (function renderResume() {
    var strip = document.getElementById('resumeStrip');
    if (!strip) return;
    var last = loadLast();
    if (!last) { strip.hidden = true; return; }
    var when = '';
    if (last.t) {
      var days = Math.floor((Date.now() - last.t) / 86400000);
      when = days <= 0 ? 'النهاردة' : days === 1 ? 'امبارح' : 'من ' + days + ' أيام';
    }
    strip.hidden = false;
    strip.innerHTML = '<strong>كمّل من حيث وقفت:</strong> ' + bidi(esc(last.title)) +
      (when ? ' <span class="muted">(' + when + ')</span>' : '') +
      ' — <a href="' + esc(last.href) + '">ارجعله ←</a>';
  })();
  // تتبع آخر نشاط: درس/كويز/بطاقات (يُحفظ محلياً فقط)
  (function trackLastActivity() {
    var subject = document.body && document.body.getAttribute('data-subject');
    if (subject) {
      var recordLesson = function () {
        var hash = decodeURIComponent((location.hash || '').slice(1));
        var title = (window.SITE_NAMES || {})[subject] || subject;
        var href = 'subjects/' + subject + '.html';
        if (hash) {
          var el = document.getElementById(hash);
          var sec = el ? el.closest('.lesson') : null;
          var h2 = sec ? sec.querySelector('h2') : (el && el.tagName === 'H2' ? el : null);
          if (h2) {
            var clone = h2.cloneNode(true);
            clone.querySelectorAll('.exam-badge,.deleted-badge,.confirm-badge,.lesson-meta').forEach(function (x) { x.remove(); });
            var t = clone.textContent.replace(/\s+/g, ' ').trim();
            if (t) title = title + ' — ' + t;
            href += '#' + hash;
          }
        }
        recordLast({ kind: 'lesson', title: title, href: href });
      };
      recordLesson();
      window.addEventListener('hashchange', recordLesson);
    } else if (document.getElementById('quizApp')) {
      recordLast({ kind: 'quiz', title: 'بنك الأسئلة', href: 'quiz.html' + location.search });
    } else if (document.getElementById('fcApp')) {
      recordLast({ kind: 'cards', title: 'بطاقات المراجعة', href: 'flashcards.html' + location.search });
    }
  })();

  // ================= TEACHER PANEL + MINI QUIZ (subject pages) =================
  function firstSentences(text, n) {
    var parts = String(text || '').split(/(?<=[.!؟])\s+/).filter(function (s) { return s.trim().length > 15; });
    return parts.slice(0, n);
  }
  // زر تعليم السؤال 🚩 — يظهر في التدريب والامتحان، ويتخزن في إحصاءات السؤال
  function flagButton(q) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'q-flag';
    function paint(on) {
      b.textContent = on ? '🚩 معلّم — دوس للإلغاء' : '🚩 علّم السؤال';
      b.classList.toggle('on', !!on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    paint(qFlagState(q));
    b.addEventListener('click', function () { paint(toggleQFlag(q)); beepTick(); });
    return b;
  }
  function renderQuestion(q, mount, onDone) {
    mount.innerHTML = '';
    var boxEl = document.createElement('div');
    boxEl.className = 'mini-quiz';
    var t = document.createElement('div'); t.className = 'q-text'; t.innerHTML = bidi(esc(q.q)); boxEl.appendChild(t);
    boxEl.appendChild(flagButton(q));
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
        recordQResult(q, null);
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
        recordQResult(q, ok);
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
    var subjStats = {}, lessonStats = {}, quizStartAt = 0, examMode = false, examAnswers = [], timerInt = null, timeLeftSec = 0;
    var qEl = document.getElementById('quizCard');
    var scoreEl = document.getElementById('quizScore');
    var timerEl = document.getElementById('quizTimer');
    var listWrap = document.getElementById('quizListWrap');
    var params = new URLSearchParams(location.search);
    var scopeSel = document.getElementById('quizScope');
    var lessonSel = document.getElementById('quizLesson');
    var typeSel = document.getElementById('quizType');
    var countSel = document.getElementById('quizCount');
    var sourceSel = document.getElementById('quizSource');
    var focusSel = document.getElementById('quizFocus');
    var modeSel = document.getElementById('quizMode');
    var durSel = document.getElementById('quizDuration');
    if (params.get('scope')) scopeSel.value = params.get('scope');
    if (params.get('subject')) scopeSel.value = params.get('subject');
    if (params.get('mode') === 'exam' && modeSel) modeSel.value = 'exam';
    if (params.get('focus') && focusSel) focusSel.value = params.get('focus');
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
    // فلاتر الدرس: تتعبى من بيانات الأسئلة حسب النطاق المختار
    function populateLessons() {
      if (!lessonSel || !allQ) return;
      var scope = scopeSel.value;
      var seenL = {}, opts = ['<option value="all">كل الدروس</option>'];
      allQ.forEach(function (q) {
        if (scope === 'weakest' && q.subject !== 'electronics' && q.subject !== 'physics1') return;
        if (scope !== 'all' && scope !== 'weakest' && q.subject !== scope) return;
        var key = q.subject + '|' + q.lessonId;
        if (seenL[key]) return;
        seenL[key] = 1;
        var label = (scope === 'all' || scope === 'weakest') ? (q.subjectName + ' — ' + q.lessonTitle) : q.lessonTitle;
        opts.push('<option value="' + esc(key) + '">' + esc(label) + '</option>');
      });
      lessonSel.innerHTML = opts.join('');
      if (params.get('lesson')) {
        var want = scopeSel.value + '|' + params.get('lesson');
        if (seenL[want]) lessonSel.value = want;
      }
    }
    // عدّادات الأوضاع الذكية على الخيارات نفسها (من إحصاءات حقيقية فقط)
    function resolvedMistakes() {
      try {
        var raw = JSON.parse(localStorage.getItem('fcai2-mistakes-v1') || 'null');
        var out = {};
        if (raw && raw.v === 1 && raw.items) {
          Object.keys(raw.items).forEach(function (id) {
            if (raw.items[id] && raw.items[id].resolved) out[id] = 1;
          });
        }
        return out;
      } catch (e) { return {}; }
    }
    function paintFocusCounts() {
      if (!focusSel) return;
      var items = loadQStats().items;
      var resolved = resolvedMistakes();
      var mistakes = 0, flagged = 0;
      Object.keys(items).forEach(function (id) {
        if (items[id].last === 0 && !resolved[id]) mistakes++;
        if (items[id].f) flagged++;
      });
      Array.prototype.forEach.call(focusSel.options, function (o) {
        if (o.value === 'mistakes') o.textContent = 'أخطائي السابقة (' + mistakes + ')';
        if (o.value === 'flagged') o.textContent = 'الأسئلة المعلّمة 🚩 (' + flagged + ')';
      });
    }
    paintFocusCounts();
    if (params.get('exam') && sourceSel) sourceSel.value = 'exam';
    var paper = params.get('paper'); // mid | final — ورقة مجمعة من بنك الميد/الفاينل
    if (paper && sourceSel) sourceSel.value = 'exam';
    if (paper) countSel.value = 'all';
    qEl.classList.add('is-loading');
    fetch('data/quizzes.json' + AV).then(function (r) { return r.json(); }).then(function (j) {
      allQ = j;
      qEl.classList.remove('is-loading');
      populateLessons();
      scopeSel.addEventListener('change', populateLessons);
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
    // احتمال خطأ كل سؤال من إحصاءاته (تنعيم لابلاس) + ضعف المادة من
    // سجل المحاولات — أساس وضع «تركيز على الضعف» من بيانات فعلية فقط.
    function subjectErrorRates() {
      var agg = {};
      loadAttempts().forEach(function (a) {
        if (!a.subjects) return;
        Object.keys(a.subjects).forEach(function (slug) {
          var s = a.subjects[slug];
          if (!agg[slug]) agg[slug] = { scored: 0, correct: 0 };
          agg[slug].scored += s.scored || 0;
          agg[slug].correct += s.correct || 0;
        });
      });
      var rates = {};
      Object.keys(agg).forEach(function (slug) {
        if (agg[slug].scored > 0) rates[slug] = 1 - agg[slug].correct / agg[slug].scored;
      });
      return rates;
    }
    function weakScore(q, items, rates) {
      var subjErr = rates[q.subject] !== undefined ? rates[q.subject] : 0.5;
      var e = items[q.id];
      if (!e || !e.s) return subjErr;
      var errProb = (e.w + 1) / (e.s + 2);
      return 0.7 * errProb + 0.3 * subjErr + (e.last === 0 ? 0.15 : 0);
    }
    function startQuiz() {
      var scope = scopeSel.value, type = typeSel.value;
      var focus = focusSel ? focusSel.value : 'normal';
      var pool = allQ.filter(function (q) {
        if (scope === 'weakest') return q.subject === 'electronics' || q.subject === 'physics1';
        if (scope !== 'all') return q.subject === scope;
        return true;
      });
      if (paper) pool = paperPool();
      if (lessonSel && lessonSel.value !== 'all') {
        var lk2 = lessonSel.value.split('|');
        pool = pool.filter(function (q) { return q.subject === lk2[0] && q.lessonId === lk2.slice(1).join('|'); });
      } else if (params.get('lesson')) {
        pool = pool.filter(function (q) { return q.lessonId === params.get('lesson'); });
      }
      if (type !== 'all') pool = pool.filter(function (q) { return q.type === type; });
      var src = sourceSel ? sourceSel.value : 'all';
      if (src === 'exam') pool = pool.filter(function (q) { return q.exam; });
      else if (src === 'review') pool = pool.filter(function (q) { return q.source === 'review'; });
      else if (src === 'notes') pool = pool.filter(function (q) { return q.source !== 'review' && !q.exam; });
      else if (src.indexOf('kind:') === 0) pool = pool.filter(function (q) { return q.examKind === src.slice(5); });
      // الأوضاع الذكية: من إحصاءات لكل سؤال — بلا بيانات كافية لا اختبار وهمي
      if (focus === 'mistakes' || focus === 'flagged' || focus === 'weak') {
        var items = loadQStats().items;
        var rates = subjectErrorRates();
        var hasStats = Object.keys(items).length > 0;
        if (focus === 'mistakes') {
          var resolvedM = resolvedMistakes();
          pool = pool.filter(function (q) { var e = items[q.id]; return e && e.last === 0 && !resolvedM[q.id]; });
          pool.sort(function (a, b) {
            var ea = items[a.id], eb = items[b.id];
            return (eb.w - ea.w) || (eb.t - ea.t);
          });
          if (!pool.length) {
            qEl.innerHTML = '<p><strong>مفيش أخطاء سابقة مسجلة لسه 🎉</strong></p><p class="muted">الوضع ده بيجمع الأسئلة اللي آخر إجابة ليك فيها كانت غلط. حل اختبار تدريب أو امتحان الأول، وأخطاؤك هتظهر هنا تلقائياً عشان تراجعها.</p>';
            scoreEl.textContent = '';
            return;
          }
        } else if (focus === 'flagged') {
          pool = pool.filter(function (q) { var e = items[q.id]; return e && e.f; });
          if (!pool.length) {
            qEl.innerHTML = '<p><strong>لسه معلّمتش أي سؤال 🚩</strong></p><p class="muted">أثناء أي اختبار دوس «علّم السؤال» على السؤال اللي عايز ترجعله، وهيتجمع هنا.</p>';
            scoreEl.textContent = '';
            return;
          }
        } else { // weak
          if (!hasStats && !Object.keys(rates).length) {
            qEl.innerHTML = '<p><strong>لسه مفيش بيانات كافية لتحديد ضعفك</strong></p><p class="muted">وضع «تركيز على الضعف» بيتبني على أخطائك ونتائج محاولاتك الفعلية. حل اختبار أو اتنين الأول وبعدين ارجع هنا.</p>';
            scoreEl.textContent = '';
            return;
          }
          pool = pool.slice().sort(function (a, b) { return weakScore(b, items, rates) - weakScore(a, items, rates); });
          // خد شريحة الأعلى ضعفاً (3 أضعاف العدد المطلوب) واخلط جواها
          var wantN = countSel.value === 'all' ? pool.length : parseInt(countSel.value, 10);
          pool = pool.slice(0, Math.max(wantN, Math.min(pool.length, wantN * 3)))
            .sort(function () { return Math.random() - 0.5; });
        }
      } else if (!paper) {
        pool = pool.slice().sort(function () { return Math.random() - 0.5; });
      }
      var n = countSel.value === 'all' ? pool.length : parseInt(countSel.value, 10);
      session = pool.slice(0, n); qi = 0; score = 0; scored = 0;
      subjStats = {}; lessonStats = {}; quizStartAt = Date.now();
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
    // أداء الجلسة حسب الدرس — أساس تحليل ما بعد الكويز (Phase 3ب)
    function lessonStatFor(q) {
      var k = q.subject + '|' + q.lessonId;
      if (!lessonStats[k]) {
        lessonStats[k] = {
          subject: q.subject, subjectName: q.subjectName || q.subject,
          lessonId: q.lessonId, lessonTitle: q.lessonTitle || q.lessonId,
          scored: 0, correct: 0
        };
      }
      return lessonStats[k];
    }
    function analysisHtml() {
      var rows = Object.keys(lessonStats).map(function (k) { return lessonStats[k]; });
      var a = analyzeRows(rows);
      if (!a.totalScored) {
        return '<div class="quiz-analysis"><h3>تحليل جلستك</h3>' +
          '<p class="muted">الأسئلة المقالية ملهاش تصحيح آلي — قارن إجاباتك بالإجابات النموذجية، وعلّم 🚩 أي سؤال وقفت فيه عشان ترجعله من وضع «الأسئلة المعلّمة».</p></div>';
      }
      var rowsHtml = a.rows.map(function (r) {
        return '<div class="analysis-row"><div class="analysis-head"><strong>' + bidi(esc(r.lessonTitle)) + '</strong>' +
          '<span>' + r.correct + '/' + r.scored + ' (' + r.pct + '%)</span></div>' +
          '<div class="weak-bar"><div class="weak-fill" style="width:' + r.pct + '%"></div></div>' +
          '<p class="muted">' + esc(r.subjectName) + '</p></div>';
      }).join('');
      var rec = '';
      if (!a.weakest.length) {
        rec = '<p>🎉 كل دروس الجلسة دي 100% — جرّب وضع الامتحان الموقّت أو أسئلة الامتحانات والبنوك عشان ترفع المستوى.</p>' +
          '<p><a href="quiz.html?mode=exam">امتحان موقّت ←</a> • <a href="quiz.html?exam=1">أسئلة امتحانات وبنوك ←</a></p>';
      } else {
        rec = '<h4>ركّز على دول الأول</h4>' + a.weakest.map(function (r) {
          return '<p><strong>' + bidi(esc(r.lessonTitle)) + '</strong> (' + r.pct + '%) — ' +
            '<a href="subjects/' + r.subject + '.html#' + r.lessonId + '">أعد قراءة الدرس</a> • ' +
            '<a href="subjects/' + r.subject + '.html#solve-' + r.lessonId + '">طريقة حل أسئلته</a> • ' +
            '<a href="flashcards.html?scope=' + r.subject + '">بطاقات ' + esc(r.subjectName) + ' المستحقة</a></p>';
        }).join('') +
        '<p><a href="quiz.html?focus=mistakes">راجع أخطاءك السابقة كلها ←</a> • ' +
        '<a href="quiz.html?focus=weak">اختبار تركيز على الضعف ←</a></p>';
      }
      return '<div class="quiz-analysis"><h3>تحليل جلستك حسب الدرس</h3>' + rowsHtml + rec + '</div>';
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
      paintFocusCounts();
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
      boxEl.appendChild(flagButton(q));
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
      nav.appendChild(prevB); nav.appendChild(nextB);
      // مراجعة قبل التسليم: قفز لغير المجاب والمعلّم
      var unIdx = [];
      examAnswers.forEach(function (a, i) { if (a === null || a === '') unIdx.push(i); });
      if (unIdx.length) {
        var unB = document.createElement('button'); unB.type = 'button'; unB.className = 'ask-abd';
        unB.textContent = 'غير المجاب (' + unIdx.length + ')';
        unB.addEventListener('click', function () {
          var next = unIdx.filter(function (i) { return i > qi; })[0];
          qi = next === undefined ? unIdx[0] : next;
          showExamQ();
        });
        nav.appendChild(unB);
      }
      var flagIdx = [];
      var qItems = loadQStats().items;
      session.forEach(function (qq, i) { if (qItems[qq.id] && qItems[qq.id].f) flagIdx.push(i); });
      if (flagIdx.length) {
        var flB = document.createElement('button'); flB.type = 'button'; flB.className = 'ask-abd';
        flB.textContent = 'المعلّمة 🚩 (' + flagIdx.length + ')';
        flB.addEventListener('click', function () {
          var next = flagIdx.filter(function (i) { return i > qi; })[0];
          qi = next === undefined ? flagIdx[0] : next;
          showExamQ();
        });
        nav.appendChild(flB);
      }
      nav.appendChild(submitB);
      boxEl.appendChild(nav);
      qEl.appendChild(boxEl);
      renderMath(boxEl);
    }
    function finishExam(auto) {
      stopTimer();
      score = 0; scored = 0; subjStats = {};
      var qPairs = [];
      session.forEach(function (q, i) {
        if (q.type === 'open') { qPairs.push([q, null]); return; }
        scored++;
        var st = statFor(q.subject); st.scored++;
        var ls = lessonStatFor(q); ls.scored++;
        var ok = q.type === 'mcq' ? (examAnswers[i] === q.answer) : (examAnswers[i] !== null && ((examAnswers[i] === 0) === q.answer));
        if (ok) { score++; st.correct++; ls.correct++; }
        qPairs.push([q, ok]);
      });
      recordQResults(qPairs);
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
        analysisHtml() +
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
          var ls = lessonStatFor(q); ls.scored++;
          if (ok) { st.correct++; ls.correct++; }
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
        '<p><a href="quiz.html">اختبار جديد</a> • <a href="index.html">ارجع للخطة</a></p>' +
        analysisHtml();
      saveQuizOutcome('practice');
    }
  }

  // ================= FLASHCARDS PAGE (FSRS) =================
  var fcRoot = document.getElementById('fcApp');
  if (fcRoot) {
    var cards = null, deck = [], ci = 0, flipped = false, sessionDone = 0, requeued = {};
    var params2 = new URLSearchParams(location.search);
    var fcScope = document.getElementById('fcScope');
    var fcGoal = document.getElementById('fcGoal');
    if (params2.get('scope')) fcScope.value = params2.get('scope');
    fetch('data/flashcards.json' + AV).then(function (r) { return r.json(); }).then(function (j) {
      cards = j;
      var st = migrateLegacyCards(loadFsrs(), cards);
      if (fcGoal) fcGoal.value = String(st.goal);
      document.getElementById('fcStart').addEventListener('click', startDeck);
      if (fcGoal) fcGoal.addEventListener('change', function () {
        var s2 = loadFsrs(); s2.goal = parseInt(fcGoal.value, 10) || 20; saveFsrs(s2); renderFcStats();
      });
      fcScope.addEventListener('change', renderFcStats);
      document.getElementById('fcCard').innerHTML = '<p class="muted">عدد البطاقات: <strong>' + cards.length + '</strong> — دوس «ابدأ مراجعة النهاردة».</p>';
      renderFcStats();
    }).catch(function () {
      document.getElementById('fcCard').innerHTML = '<p>البطاقات متحملتش — حدّث الصفحة وحاول تاني.</p>';
    });
    function scopePool() {
      var scope = fcScope.value;
      return cards.filter(function (c) {
        if (scope === 'weakest') return c.subject === 'electronics' || c.subject === 'physics1';
        if (scope !== 'all') return c.subject === scope;
        return true;
      });
    }
    // إحصاءات حقيقية فقط: مستحق/جديد في النطاق، تقدم هدف اليوم، احتفاظ
    // تقريبي = نسبة التذكر في مراجعات بطاقات سبق رؤيتها (من سجل FSRS).
    function renderFcStats() {
      var el = document.getElementById('fcStats');
      if (!el || !cards) return;
      var st = migrateLegacyCards(loadFsrs(), cards);
      var now = Date.now(), due = 0, fresh = 0;
      scopePool().forEach(function (c) {
        var e = st.cards[c.id];
        if (!e) fresh++;
        else if (e.due <= now) due++;
      });
      var doneToday = st.stats.days[todayKey()] || 0;
      var retention = st.stats.mature > 0
        ? ' • احتفاظك التقريبي: <strong>' + Math.round(st.stats.recalled / st.stats.mature * 100) + '%</strong> (' + st.stats.mature + ' مراجعة)'
        : '';
      el.innerHTML = 'مستحق دلوقتي: <strong>' + due + '</strong> • جديد لسه مشفتوش: <strong>' + fresh +
        '</strong> • هدف النهاردة: <strong>' + doneToday + '/' + st.goal + '</strong>' + retention;
    }
    function startDeck() {
      var st = migrateLegacyCards(loadFsrs(), cards);
      var now = Date.now();
      var pool = scopePool();
      var due = [], fresh = [];
      pool.forEach(function (c) {
        var e = st.cards[c.id];
        if (!e) fresh.push(c);
        else if (e.due <= now) due.push(c);
      });
      // المستحق أولاً: الأقدم موعداً ثم الأكثر تعثراً (بطاقات ضعيفة تتقدم)
      due.sort(function (a, b) {
        var ea = st.cards[a.id], eb = st.cards[b.id];
        return (ea.due - eb.due) || ((eb.lapses || 0) - (ea.lapses || 0)) || ((eb.d || 5) - (ea.d || 5));
      });
      fresh.sort(function () { return Math.random() - 0.5; });
      var doneToday = st.stats.days[todayKey()] || 0;
      var room = Math.max(0, st.goal - doneToday);
      // جلسة = مستحق لحد الهدف، والباقي بطاقات جديدة؛ لو خلصت هدفك واللسه
      // مستحق موجود، الجلسة تكمل بالمستحق بس (مراجعة إضافية اختيارية).
      deck = due.slice(0, Math.max(room, Math.min(due.length, st.goal)));
      if (deck.length < room) deck = deck.concat(fresh.slice(0, room - deck.length));
      ci = 0; sessionDone = 0; requeued = {};
      if (!deck.length) {
        document.getElementById('fcCard').innerHTML = '<h3>مفيش بطاقات مستحقة دلوقتي 🎉</h3><p class="muted">خلصت هدف النهاردة في النطاق ده — ارجع بكره أو وسّع النطاق/الهدف.</p>';
        document.getElementById('fcBtns').style.display = 'none';
        document.getElementById('fcProgress').textContent = '';
        renderFcStats();
        return;
      }
      showCard();
    }
    function fmtIvl(days) {
      if (days <= 0) return 'بعد 10 دقائق';
      if (days === 1) return 'بكره';
      if (days === 2) return 'بعد يومين';
      if (days < 30) return 'بعد ' + days + ' أيام';
      if (days < 365) return 'بعد ' + Math.round(days / 30) + ' شهر';
      return 'بعد ' + (Math.round(days / 36.5) / 10) + ' سنة';
    }
    function showCard() {
      flipped = false;
      var c = deck[ci];
      var el = document.getElementById('fcCard');
      el.innerHTML = '<div class="fc-front">' + bidi(esc(c.front)) + '</div><div class="fc-hint">دوس على البطاقة عشان تشوف الإجابة</div><div class="fc-back" style="display:none">' + bidi(esc(c.back)) + '</div><div class="fc-hint">' + esc(c.subjectName) + '</div>';
      document.getElementById('fcProgress').textContent = 'بطاقة ' + (ci + 1) + ' من ' + deck.length + ' في الجلسة';
      document.getElementById('fcBtns').style.display = 'none';
      renderMath(el);
      el.onclick = function () {
        if (flipped) return; flipped = true;
        beepTick();
        el.querySelector('.fc-front').style.display = 'none';
        el.querySelector('.fc-back').style.display = 'block';
        // معاينة موعد كل تقييم قبل ما تختار (FSRS)
        var st = loadFsrs();
        var prev = fsrsPreviewDays(st.cards[c.id] || null, Date.now());
        document.querySelectorAll('#fcBtns [data-ivl]').forEach(function (sp) {
          sp.textContent = fmtIvl(prev[sp.getAttribute('data-ivl')]);
        });
        document.getElementById('fcBtns').style.display = 'flex';
      };
    }
    function grade(gradeVal) {
      if (!flipped) return;
      var c = deck[ci];
      var st = migrateLegacyCards(loadFsrs(), cards);
      var prev = st.cards[c.id] || null;
      var now = Date.now();
      st.cards[c.id] = fsrsReview(prev, gradeVal, now);
      st.stats.reviews++;
      if (prev) { st.stats.mature++; if (gradeVal > 1) st.stats.recalled++; }
      st.stats[['again', 'hard', 'good', 'easy'][gradeVal - 1]]++;
      var tk = todayKey();
      st.stats.days[tk] = (st.stats.days[tk] || 0) + 1;
      // تقليم سجل الأيام لآخر 90 يوماً
      var dayKeys = Object.keys(st.stats.days).sort();
      while (dayKeys.length > 90) { delete st.stats.days[dayKeys.shift()]; }
      saveFsrs(st);
      sessionDone++;
      if (gradeVal === 1) beepBad(); else beepOk();
      // «تاني» ترجع في نفس الجلسة بعد شوية بطاقات (مرتين بالكتير)
      if (gradeVal === 1 && (requeued[c.id] || 0) < 2) {
        requeued[c.id] = (requeued[c.id] || 0) + 1;
        deck.splice(Math.min(deck.length, ci + 6), 0, c);
      }
      ci++;
      renderFcStats();
      if (ci < deck.length) showCard();
      else {
        var st2 = loadFsrs();
        var doneToday = st2.stats.days[todayKey()] || 0;
        document.getElementById('fcCard').innerHTML = '<h3>خلصت الجلسة! 🎉</h3><p>راجعت ' + sessionDone +
          ' بطاقة في الجلسة دي، وإجمالي النهاردة ' + doneToday + ' من هدف ' + st2.goal +
          '. كل بطاقة هترجع في موعدها المحسوب بـ FSRS حسب تقييمك.</p>';
        document.getElementById('fcBtns').style.display = 'none';
        document.getElementById('fcProgress').textContent = '';
        if (doneToday >= st2.goal) celebrate('حققت هدف مراجعة النهاردة 🎉');
      }
    }
    document.querySelectorAll('#fcBtns [data-grade]').forEach(function (b) {
      b.addEventListener('click', function () { grade(parseInt(b.getAttribute('data-grade'), 10)); });
    });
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

  // ================= BOOKS PAGE (صفحة الكتب المستقلة) =================
  (function booksPage() {
    var root = document.getElementById('booksApp');
    if (!root) return;
    var search = document.getElementById('booksPageSearch');
    var countEl = document.getElementById('booksShownCount');
    var emptyEl = document.getElementById('booksPageEmpty');
    var sections = Array.prototype.slice.call(root.querySelectorAll('.books-subject'));
    var total = root.querySelectorAll('.book-file').length;
    var state = { subject: 'all', cat: 'all', q: '' };
    function fromHash() {
      var h = (location.hash || '').replace(/^#/, '');
      return sections.some(function (sec) { return sec.getAttribute('data-subject') === h; }) ? h : 'all';
    }
    function apply() {
      var shown = 0;
      sections.forEach(function (sec) {
        var secOk = state.subject === 'all' || sec.getAttribute('data-subject') === state.subject;
        var secShown = 0;
        sec.querySelectorAll('.book-group').forEach(function (grp) {
          var grpOk = secOk && (state.cat === 'all' || grp.getAttribute('data-cat') === state.cat);
          var gShown = 0;
          grp.querySelectorAll('.book-file').forEach(function (row) {
            var ok = grpOk && (!state.q || normAttr(row, 'data-name').indexOf(state.q) !== -1);
            row.style.display = ok ? '' : 'none';
            if (ok) { gShown++; }
          });
          grp.style.display = gShown ? '' : 'none';
          if (gShown && (state.q || state.subject !== 'all' || state.cat !== 'all')) grp.open = true;
          secShown += gShown;
        });
        sec.style.display = secShown ? '' : 'none';
        shown += secShown;
      });
      if (countEl) countEl.textContent = 'الظاهر: ' + shown + ' ملف من ' + total;
      if (emptyEl) emptyEl.hidden = shown > 0;
      root.querySelectorAll('[data-book-subject]').forEach(function (b) {
        var on = b.getAttribute('data-book-subject') === state.subject;
        b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      root.querySelectorAll('[data-book-cat]').forEach(function (b) {
        var on = b.getAttribute('data-book-cat') === state.cat;
        b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }
    root.querySelectorAll('[data-book-subject]').forEach(function (b) {
      b.addEventListener('click', function () {
        state.subject = b.getAttribute('data-book-subject');
        try {
          if (state.subject === 'all') history.replaceState(null, '', location.pathname + location.search);
          else history.replaceState(null, '', '#' + state.subject);
        } catch (e) {}
        apply();
      });
    });
    root.querySelectorAll('[data-book-cat]').forEach(function (b) {
      b.addEventListener('click', function () { state.cat = b.getAttribute('data-book-cat'); apply(); });
    });
    if (search) search.addEventListener('input', function () { state.q = normAr(search.value); apply(); });
    window.addEventListener('hashchange', function () { state.subject = fromHash(); apply(); });
    state.subject = fromHash();
    apply();
    if (state.subject !== 'all') {
      var el = document.getElementById('books-' + state.subject);
      if (el) setTimeout(function () { el.scrollIntoView({ block: 'start' }); }, 60);
    }
  })();
  // ================= محفوظاتي (Phase 3ب): دروس محفوظة + ملاحظات شخصية =================
  // البيانات من localStorage فقط؛ نصوص الطالب تُعرض بـ textContent حصراً.
  (function savedPage() {
    var root = document.getElementById('savedApp');
    if (!root) return;
    var listEl = document.getElementById('savedList');
    var searchEl = document.getElementById('savedSearch');
    var summaryEl = document.getElementById('savedSummary');
    var index = {};
    (window.LESSON_INDEX || []).forEach(function (sub) {
      (sub.lessons || []).forEach(function (l) {
        index[sub.slug + ':' + l.id] = {
          slug: sub.slug, subjectName: sub.name, id: l.id, title: l.title, minutes: l.minutes
        };
      });
    });
    function render() {
      var st = loadSaved();
      var c = savedCounts(st);
      var doneMap = loadDone();
      if (summaryEl) {
        summaryEl.textContent = c.total
          ? ('عندك ' + c.bookmarks + ' درس محفوظ ★ و' + c.notes + ' ملاحظة شخصية — كلها محفوظة على جهازك وبتدخل في تصدير التقدم.')
          : '';
      }
      var q = normAr(searchEl ? searchEl.value : '');
      var keys = Object.keys(st.items).sort(function (a, b) {
        return (st.items[b].t || 0) - (st.items[a].t || 0);
      });
      listEl.textContent = '';
      var shown = 0;
      keys.forEach(function (k) {
        var e = st.items[k];
        var meta = index[k] || null;
        var title = meta ? meta.title : k;
        var subj = meta ? meta.subjectName : 'درس غير موجود في المنهج الحالي';
        if (q && normAr(title + ' ' + subj + ' ' + (e.note || '')).indexOf(q) === -1) return;
        shown++;
        var card = document.createElement('article');
        card.className = 'saved-card';
        var head = document.createElement('div');
        head.className = 'saved-head';
        var h = document.createElement('h3');
        if (meta) {
          var a = document.createElement('a');
          a.href = 'subjects/' + meta.slug + '.html#' + meta.id;
          a.textContent = (e.b ? '★ ' : '') + title;
          h.appendChild(a);
        } else h.textContent = (e.b ? '★ ' : '') + title;
        head.appendChild(h);
        var metaLine = document.createElement('span');
        metaLine.className = 'muted';
        metaLine.textContent = subj +
          (meta && meta.minutes ? ' • ~' + meta.minutes + ' دقيقة' : '') +
          (doneMap[k] ? ' • ✓ منجز' : '') +
          (e.t ? ' • آخر تعديل ' + new Date(e.t).toLocaleDateString('ar-EG') : '');
        head.appendChild(metaLine);
        card.appendChild(head);
        if (e.note && e.note.trim()) {
          var noteP = document.createElement('p');
          noteP.className = 'saved-note';
          noteP.textContent = e.note;
          card.appendChild(noteP);
        }
        var actions = document.createElement('div');
        actions.className = 'saved-actions';
        if (meta) {
          var quizA = document.createElement('a');
          quizA.href = 'quiz.html?subject=' + meta.slug + '&lesson=' + meta.id;
          quizA.textContent = 'اختبر نفسك في الدرس';
          actions.appendChild(quizA);
          var cardsA = document.createElement('a');
          cardsA.href = 'flashcards.html?scope=' + meta.slug;
          cardsA.textContent = 'بطاقات المادة';
          actions.appendChild(cardsA);
        }
        var editBtn = document.createElement('button');
        editBtn.type = 'button'; editBtn.className = 'ask-abd';
        editBtn.textContent = (e.note && e.note.trim()) ? 'عدّل ملاحظتي' : 'اكتب ملاحظة';
        actions.appendChild(editBtn);
        if (e.b) {
          var unBtn = document.createElement('button');
          unBtn.type = 'button'; unBtn.className = 'ask-abd';
          unBtn.textContent = 'شيل من المحفوظة';
          unBtn.addEventListener('click', function () {
            var s2 = loadSaved();
            var e2 = s2.items[k];
            if (!e2) return;
            e2.b = 0; e2.t = Date.now();
            if (!(e2.note && e2.note.trim())) delete s2.items[k]; else s2.items[k] = e2;
            saveSaved(s2); render(); paintSavedUI();
          });
          actions.appendChild(unBtn);
        }
        card.appendChild(actions);
        var editor = document.createElement('div');
        editor.className = 'note-editor';
        editor.hidden = true;
        var ta = document.createElement('textarea');
        ta.rows = 4; ta.maxLength = 2000;
        ta.placeholder = 'ملاحظتك الشخصية عن الدرس ده…';
        ta.value = e.note || '';
        editor.appendChild(ta);
        var saveBtn = document.createElement('button');
        saveBtn.type = 'button'; saveBtn.className = 'ask-abd';
        saveBtn.textContent = 'احفظ الملاحظة';
        saveBtn.addEventListener('click', function () {
          var s2 = loadSaved();
          var e2 = s2.items[k] || { b: 0, note: '', t: 0 };
          e2.note = (ta.value || '').slice(0, 2000); e2.t = Date.now();
          if (!e2.b && !e2.note.trim()) delete s2.items[k]; else s2.items[k] = e2;
          saveSaved(s2); render(); paintSavedUI();
          showToast('ملاحظتك اتحفظت');
        });
        editor.appendChild(saveBtn);
        if (e.note && e.note.trim()) {
          var delBtn = document.createElement('button');
          delBtn.type = 'button'; delBtn.className = 'ask-abd';
          delBtn.textContent = 'امسح الملاحظة';
          delBtn.addEventListener('click', function () {
            var s2 = loadSaved();
            var e2 = s2.items[k];
            if (!e2) return;
            e2.note = ''; e2.t = Date.now();
            if (!e2.b) delete s2.items[k]; else s2.items[k] = e2;
            saveSaved(s2); render(); paintSavedUI();
          });
          editor.appendChild(delBtn);
        }
        card.appendChild(editor);
        editBtn.addEventListener('click', function () {
          editor.hidden = !editor.hidden;
          if (!editor.hidden) ta.focus();
        });
        listEl.appendChild(card);
      });
      if (!keys.length) {
        var empty = document.createElement('div');
        empty.className = 'empty-state';
        var p1 = document.createElement('p');
        p1.textContent = 'لسه محفظتش أي درس ولا كتبت ملاحظات.';
        var p2 = document.createElement('p');
        p2.className = 'muted';
        p2.textContent = 'افتح أي مادة، ودوس ☆ «احفظ الدرس» فوق الدرس اللي عايز ترجعله، أو 📝 «اكتب ملاحظة» واكتب ملاحظتك الشخصية — وهتلاقيهم متجمعين هنا.';
        var p3 = document.createElement('p');
        var go = document.createElement('a');
        go.href = 'subjects.html'; go.textContent = 'روح للمواد ←';
        p3.appendChild(go);
        empty.appendChild(p1); empty.appendChild(p2); empty.appendChild(p3);
        listEl.appendChild(empty);
      } else if (!shown) {
        var none = document.createElement('p');
        none.className = 'muted';
        none.textContent = 'مفيش محفوظات مطابقة لبحثك — جرّب كلمة تانية.';
        listEl.appendChild(none);
      }
    }
    if (searchEl) searchEl.addEventListener('input', render);
    window.addEventListener('storage', render);
    render();
  })();

  // ================= Phase 4 UI: المخطط الذكي (plan.html) =================
  (function plannerUI() {
    var root = document.getElementById('plannerApp');
    if (!root || !window.PLAN_META) return;
    var minutesSel = document.getElementById('plannerMinutes');
    var restBox = document.getElementById('plannerRestDays');
    var genBtn = document.getElementById('plannerGenerate');
    var summaryEl = document.getElementById('plannerSummary');
    var daysEl = document.getElementById('plannerDays');
    var state = loadPlanner();
    if (minutesSel) minutesSel.value = String(state.settings.minutesPerDay);
    function paintRestDays() {
      if (!restBox) return;
      restBox.innerHTML = WEEKDAY_AR.map(function (name, i) {
        var on = state.settings.restDays.indexOf(i) !== -1;
        return '<button type="button" class="search-chip' + (on ? ' on' : '') + '" data-rest-day="' + i +
          '" aria-pressed="' + (on ? 'true' : 'false') + '">' + name + '</button>';
      }).join('');
    }
    paintRestDays();
    if (restBox) restBox.addEventListener('click', function (e) {
      var chip = e.target.closest('[data-rest-day]');
      if (!chip) return;
      var d = parseInt(chip.getAttribute('data-rest-day'), 10);
      var idx = state.settings.restDays.indexOf(d);
      if (idx === -1) state.settings.restDays.push(d); else state.settings.restDays.splice(idx, 1);
      savePlanner(state); paintRestDays();
    });
    function planInput(dueCards) {
      var d = loadDone();
      var examBySlug = {};
      (window.EXAM_SCHEDULE || []).forEach(function (e) { examBySlug[e.slug] = e.date; });
      var qs = loadQStats().items, mistakes = 0;
      Object.keys(qs).forEach(function (id) { if (qs[id].last === 0) mistakes++; });
      return {
        today: todayKey(),
        minutesPerDay: state.settings.minutesPerDay,
        restDays: state.settings.restDays,
        mistakes: mistakes, dueCards: dueCards || 0,
        accuracy: accuracyBySubject(),
        subjects: window.PLAN_META.subjects.map(function (s) {
          return {
            slug: s.slug, name: s.name, weight: s.weight,
            examDate: examBySlug[s.slug] || null,
            lessons: s.lessons.map(function (l) {
              return { id: l.id, title: l.title, minutes: l.minutes, exam: !!l.exam, done: !!d[s.slug + ':' + l.id] };
            })
          };
        })
      };
    }
    function taskHref(t) {
      if (t.kind === 'lesson') return 'subjects/' + t.subject + '.html#' + t.lessonId;
      if (t.kind === 'mock') return 'quiz.html?subject=' + t.subject + '&mode=exam&exam=1';
      if (t.kind === 'review') return 'flashcards.html?scope=all';
      return 'plan.html';
    }
    function renderPlanner() {
      if (!state.plan || !state.plan.days.length) {
        summaryEl.innerHTML = '<p class="muted">لسه مفيش خطة مولّدة — اختار دقائقك اليومية وأيام راحتك ودوس «ولّد خطتي». الخطة هتتوزع يوم بيوم لحد آخر فاينل حسب مواعيد كل مادة وأولويتها وضعف نتائجك، وحمل كل يوم مش هيتجاوز وقتك أبداً.</p>';
        daysEl.innerHTML = '';
        return;
      }
      var cov = state.plan.coverage || {};
      var today = todayKey();
      var html = '<div class="plan-stats">' +
        '<div class="plan-stat"><strong>' + (cov.scheduled || 0) + ' / ' + (cov.totalRemaining || 0) + '</strong><span>درس متبقٍ متجدول</span></div>' +
        '<div class="plan-stat"><strong>' + (cov.studyDays || 0) + '</strong><span>يوم مذاكرة</span></div>' +
        '<div class="plan-stat"><strong>' + (cov.mocksPlaced || 0) + '</strong><span>امتحان تجريبي موقّت</span></div>' +
        '<div class="plan-stat"><strong>' + (cov.minutesPerDay || state.settings.minutesPerDay) + ' دقيقة</strong><span>حملك اليومي الأقصى</span></div>' +
        '</div>';
      if (cov.uncoveredCount > 0) {
        var bySubj = {};
        (cov.uncovered || []).forEach(function (u) { bySubj[u.subjectName] = (bySubj[u.subjectName] || 0) + 1; });
        html += '<p class="plan-estimate"><strong>بصراحة: وقتك الحالي مش هيكفي كل الدروس قبل امتحاناتها.</strong> ' +
          cov.uncoveredCount + ' درس مش هيتلحقوا بالحمل ده (' +
          Object.keys(bySubj).map(function (k) { return esc(k) + ': ' + bySubj[k]; }).join('، ') +
          '). الخطة غطّت الأهم أولاً حسب قرب الامتحان والضعف — زوّد دقائقك اليومية أو قلّل أيام الراحة وولّد تاني لو عايز تغطية أكبر.</p>';
      } else if (cov.totalRemaining > 0) {
        html += '<p class="plan-estimate">الخطة مغطية كل دروسك المتبقية قبل امتحاناتها بالحمل ده — امشِ عليها يوم بيوم وعلّم على اللي تخلصه.</p>';
      }
      if (cov.mocksSkipped > 0) {
        html += '<p class="muted">فيه ' + cov.mocksSkipped + ' مادة معرفناش نحط لها امتحان تجريبي قبل امتحانها (الوقت ضيق أو أيام راحة) — جرّب امتحان موقّت من بنك الأسئلة بنفسك قبلها.</p>';
      }
      summaryEl.innerHTML = html;
      daysEl.innerHTML = state.plan.days.map(function (day, di) {
        var isToday = day.date === today;
        var past = day.date < today;
        var label = WEEKDAY_AR[day.weekday] + ' ' + day.date.slice(5).replace('-', '/') +
          (isToday ? ' — النهاردة' : past ? ' — فات' : '');
        var head = '<strong>' + label + '</strong>' +
          (day.exam ? ' <span class="exam-badge">امتحان ' + esc(day.examName) + '</span>' : '') +
          (day.rest ? ' <span class="review-badge">يوم راحة</span>' : '') +
          '<span class="mins">' + day.used + ' / ' + day.capacity + ' دقيقة' + (day.over ? ' ⚠️ فوق الحمل (مؤجل)' : '') + '</span>';
        var tasks = day.tasks.map(function (t, ti) {
          var cls = 'plan-task' + (t.status === 'done' ? ' done' : t.status === 'cancelled' ? ' cancelled' : '');
          var icon = t.kind === 'exam' ? '🎓' : t.kind === 'mock' ? '⏱' : t.kind === 'review' ? '🃏' : '📖';
          var actions = t.kind === 'exam' ? '' :
            '<span class="plan-task-actions">' +
            (t.status === 'cancelled'
              ? '<button type="button" data-plan-act="restore" data-day="' + di + '" data-task="' + ti + '">↩ استرجاع</button>'
              : '<button type="button" data-plan-act="postpone" data-day="' + di + '" data-task="' + ti + '" title="أجّل لليوم اللي بعده">⏭ تأجيل</button>' +
                '<button type="button" data-plan-act="cancel" data-day="' + di + '" data-task="' + ti + '" title="إلغاء المهمة">✕ إلغاء</button>') +
            '</span>';
          return '<li class="' + cls + '">' +
            (t.kind === 'exam' ? '<span class="plan-task-check"></span>'
              : '<label class="plan-task-check"><input type="checkbox" data-plan-done data-day="' + di + '" data-task="' + ti + '"' +
                (t.status === 'done' ? ' checked' : '') + (t.status === 'cancelled' ? ' disabled' : '') +
                ' aria-label="علّم المهمة كمنجزة"></label>') +
            '<span class="plan-task-body">' + icon + ' <a href="' + esc(taskHref(t)) + '">' + bidi(esc(t.title)) + '</a>' +
            (t.subjectName && t.kind === 'lesson' ? ' <span class="muted">(' + esc(t.subjectName) + ')</span>' : '') +
            (t.postponed ? ' <span class="review-badge">مؤجلة</span>' : '') +
            '</span><span class="mins">~' + t.minutes + ' دقيقة</span>' + actions + '</li>';
        }).join('');
        var open = isToday || di < 2 ? ' open' : '';
        return '<details class="planner-day' + (isToday ? ' today' : '') + (day.exam ? ' exam-day' : '') + '"' + open + '>' +
          '<summary>' + head + '</summary>' +
          (day.tasks.length ? '<ul class="plan-task-list">' + tasks + '</ul>'
            : '<p class="muted">' + (day.rest ? 'راحة — مفيش مهام.' : 'مفيش مهام متجدولة في اليوم ده.') + '</p>') +
          '</details>';
      }).join('');
    }
    function generate() {
      state.settings.minutesPerDay = minutesSel
        ? Math.min(720, Math.max(30, parseInt(minutesSel.value, 10) || 180)) : state.settings.minutesPerDay;
      var finish = function (dueCards) {
        var plan = generatePlan(planInput(dueCards));
        plan = mergePlanState(plan, state.plan, todayKey());
        state.plan = plan;
        state.generatedAt = Date.now();
        savePlanner(state);
        renderPlanner();
        showToast('اتولدت خطتك — ' + plan.coverage.scheduled + ' درس متجدول لحد آخر فاينل');
      };
      fetch('data/flashcards.json' + AV).then(function (r) { return r.json(); }).then(function (cards) {
        var st = migrateLegacyCards(loadFsrs(), cards);
        var now = Date.now(), due = 0;
        cards.forEach(function (c) { if (st.cards[c.id] && st.cards[c.id].due <= now) due++; });
        finish(due);
      }).catch(function () { finish(0); });
    }
    if (genBtn) genBtn.addEventListener('click', generate);
    if (minutesSel) minutesSel.addEventListener('change', function () {
      state.settings.minutesPerDay = parseInt(minutesSel.value, 10) || 180;
      savePlanner(state);
    });
    daysEl.addEventListener('change', function (e) {
      var cb = e.target.closest('[data-plan-done]');
      if (!cb || !state.plan) return;
      var day = state.plan.days[parseInt(cb.getAttribute('data-day'), 10)];
      var task = day && day.tasks[parseInt(cb.getAttribute('data-task'), 10)];
      if (!task) return;
      task.status = cb.checked ? 'done' : 'pending';
      if (task.kind === 'lesson') {
        var d = loadDone();
        if (cb.checked) d[task.subject + ':' + task.lessonId] = true;
        else delete d[task.subject + ':' + task.lessonId];
        saveDone(d); done = d;
        if (typeof refreshCards === 'function') refreshCards();
      }
      savePlanner(state); renderPlanner();
    });
    daysEl.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-plan-act]');
      if (!btn || !state.plan) return;
      var di = parseInt(btn.getAttribute('data-day'), 10);
      var ti = parseInt(btn.getAttribute('data-task'), 10);
      var day = state.plan.days[di];
      var task = day && day.tasks[ti];
      if (!task) return;
      var act = btn.getAttribute('data-plan-act');
      if (act === 'cancel') task.status = 'cancelled';
      else if (act === 'restore') task.status = 'pending';
      else if (act === 'postpone') {
        var next = state.plan.days[di + 1];
        if (!next) { showToast('ده آخر يوم في الخطة — مفيش يوم بعده للتأجيل'); return; }
        day.tasks.splice(ti, 1);
        task.postponed = true;
        next.tasks.push(task);
      }
      state.plan.days.forEach(function (dd) {
        dd.used = dd.tasks.reduce(function (a, t) { return a + (t.status === 'cancelled' ? 0 : t.minutes); }, 0);
        dd.over = dd.used > dd.capacity;
      });
      savePlanner(state); renderPlanner();
    });
    renderPlanner();
    window.addEventListener('storage', function () { state = loadPlanner(); paintRestDays(); renderPlanner(); });
  })();

  // ================= Phase 4 UI: تحليلات الأداء (analytics.html) =================
  (function analyticsUI() {
    var root = document.getElementById('analyticsApp');
    if (!root) return;
    function barRow(name, pct, meta) {
      return '<div class="subj-pct-row"><div class="subj-pct-head"><strong>' + esc(name) + '</strong><span>' +
        (pct === null ? '—' : pct + '%') + '</span></div>' +
        '<div class="subj-pct-bar"><div class="subj-pct-fill" style="width:' + (pct || 0) + '%"></div></div>' +
        '<div class="subj-pct-meta">' + esc(meta) + '</div></div>';
    }
    function emptyMsg(text) { return '<p class="muted">' + esc(text) + '</p>'; }
    Promise.all([
      fetch('data/quizzes.json' + AV).then(function (r) { return r.json(); }).catch(function () { return []; }),
      fetch('data/flashcards.json' + AV).then(function (r) { return r.json(); }).catch(function () { return []; })
    ]).then(function (res) {
      var quizzes = res[0], cards = res[1];
      var byId = {};
      quizzes.forEach(function (q) { byId[q.id] = q; });
      var fsrs = migrateLegacyCards(loadFsrs(), cards);
      var a = computeAnalytics({
        attempts: loadAttempts(), qstatsItems: loadQStats().items, questionsById: byId,
        fsrs: fsrs, cardsTotal: cards.length, done: loadDone(),
        totals: window.SITE_TOTALS || {}, names: window.SITE_NAMES || {}, today: todayKey()
      });
      var set = function (id, html) { var el = document.getElementById(id); if (el) el.innerHTML = html; };
      // ملخص عام
      var s = a.attemptsSummary;
      set('anSummary',
        '<div class="plan-stats">' +
        '<div class="plan-stat"><strong>' + s.count + '</strong><span>محاولة كويز مسجلة</span></div>' +
        '<div class="plan-stat"><strong>' + (s.accuracy === null ? '—' : s.accuracy + '%') + '</strong><span>دقة إجمالية (' + s.totalCorrect + '/' + s.totalScored + ' سؤال مصحح)</span></div>' +
        '<div class="plan-stat"><strong>' + a.seenQuestions + '</strong><span>سؤال شفته على الأقل مرة</span></div>' +
        '<div class="plan-stat"><strong>' + streak + ' يوم</strong><span>ستريك زيارات</span></div>' +
        '<div class="plan-stat"><strong>' + a.activeDays14 + ' / 14</strong><span>أيام نشاط آخر أسبوعين</span></div>' +
        '</div>' +
        (s.count === 0 ? emptyMsg('لسه مفيش محاولات مسجلة — حل أول اختبار من بنك الأسئلة وهتبدأ التحليلات تتجمع هنا من نتائجك الفعلية.') : ''));
      // دقة حسب المادة
      set('anSubjectAccuracy', a.subjectAccuracy.length
        ? '<div class="subj-pct-grid">' + a.subjectAccuracy.map(function (r) {
            return barRow(r.name, r.pct, r.correct + '/' + r.scored + ' إجابة صحيحة • ' + r.seen + ' سؤال شفته');
          }).join('') + '</div>'
        : emptyMsg('لسه مفيش إجابات مصححة مسجلة — الدقة حسب المادة هتظهر بعد أول اختبارات تحلها.'));
      // أضعف الدروس
      set('anLessonAccuracy', a.lessonAccuracy.length
        ? '<div class="subj-pct-grid">' + a.lessonAccuracy.map(function (r) {
            return '<div class="subj-pct-row"><div class="subj-pct-head"><strong>' + bidi(esc(r.lessonTitle)) + '</strong><span>' + r.pct + '%</span></div>' +
              '<div class="subj-pct-bar"><div class="subj-pct-fill" style="width:' + r.pct + '%"></div></div>' +
              '<div class="subj-pct-meta">' + esc(r.subjectName) + ' • ' + r.correct + '/' + r.scored + ' — ' +
              '<a href="subjects/' + r.subject + '.html#' + r.lessonId + '">افتح الدرس</a> • ' +
              '<a href="quiz.html?subject=' + r.subject + '&lesson=' + r.lessonId + '">اختبر نفسك فيه</a></div></div>';
          }).join('') + '</div><p class="muted">دروس عندها 3 إجابات مصححة على الأقل (' + a.lessonsWithData + ' درس عنده بيانات) — مرتبة من الأضعف.</p>'
        : emptyMsg('لسه مفيش درس عنده 3 إجابات مصححة على الأقل — كمّل حل وهتظهر أضعف دروسك هنا.'));
      // تطور النتائج
      if (a.trend.length >= 2) {
        var W = 640, H = 180, pad = 28;
        var pts = a.trend.map(function (p, i) {
          var x = pad + (W - pad * 2) * (a.trend.length === 1 ? 0.5 : i / (a.trend.length - 1));
          var y = H - pad - (H - pad * 2) * (p.pct / 100);
          return { x: Math.round(x), y: Math.round(y), pct: p.pct, t: p.t, mode: p.mode };
        });
        var line = pts.map(function (p) { return p.x + ',' + p.y; }).join(' ');
        set('anTrend',
          '<svg class="an-chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="تطور نتائج اختباراتك عبر الزمن">' +
          '<line x1="' + pad + '" y1="' + (H - pad) + '" x2="' + (W - pad) + '" y2="' + (H - pad) + '" class="an-axis"/>' +
          '<line x1="' + pad + '" y1="' + (H - pad - (H - pad * 2) * 0.5) + '" x2="' + (W - pad) + '" y2="' + (H - pad - (H - pad * 2) * 0.5) + '" class="an-grid"/>' +
          '<text x="' + (W - pad) + '" y="' + (H - pad - (H - pad * 2) * 0.5 - 4) + '" class="an-label">50%</text>' +
          '<polyline points="' + line + '" class="an-line"/>' +
          pts.map(function (p) {
            return '<circle cx="' + p.x + '" cy="' + p.y + '" r="4" class="an-dot"><title>' +
              new Date(p.t).toLocaleDateString('ar-EG') + ' — ' + p.pct + '% (' +
              (p.mode === 'exam' ? 'امتحان موقّت' : 'تدريب') + ')</title></circle>';
          }).join('') + '</svg>' +
          '<p class="muted">آخر نتيجة: <strong>' + s.lastPct + '%</strong> • متوسط نتائجك: <strong>' + s.avgPct + '%</strong> • ' +
          a.trend.length + ' محاولة مصححة. مرّر على أي نقطة لتاريخها.</p>');
      } else {
        set('anTrend', emptyMsg(a.trend.length === 1
          ? 'عندك محاولة مصححة واحدة (' + a.trend[0].pct + '%) — محتاج محاولتين على الأقل عشان يظهر منحنى التطور.'
          : 'لسه مفيش محاولات مصححة — منحنى تطور نتائجك هيظهر هنا بعد اختباراتك.'));
      }
      // نشاط آخر 14 يوماً
      var maxAct = Math.max(1, Math.max.apply(null, a.last14.map(function (d) { return d.attempts + d.reviews; })));
      set('anActivity',
        '<div class="an-days">' + a.last14.map(function (d) {
          var total = d.attempts + d.reviews;
          var h = Math.round(total / maxAct * 100);
          return '<div class="an-day" title="' + d.date + ': ' + d.attempts + ' محاولة كويز + ' + d.reviews + ' مراجعة بطاقة">' +
            '<div class="an-day-bar-wrap"><div class="an-day-bar" style="height:' + h + '%"></div></div>' +
            '<span class="an-day-label">' + WEEKDAY_AR[d.weekday].slice(0, 3) + '</span>' +
            '<span class="an-day-count">' + (total || '') + '</span></div>';
        }).join('') + '</div>' +
        '<p class="muted">محاولات كويز + مراجعات بطاقات كل يوم (آخر 14 يوماً) — أيام نشطة: ' + a.activeDays14 + ' من 14.</p>');
      // أخطاء متكررة
      set('anRepeated', a.repeatedMistakes.length
        ? '<ul class="next-list">' + a.repeatedMistakes.map(function (r) {
            return '<li><span>' + bidi(esc(r.q)) + '<br><span class="muted">' + esc(r.subjectName) + ' — ' +
              bidi(esc(r.lessonTitle)) + ' • غلطت فيه ' + r.wrong + ' مرة' +
              (r.last === 1 ? ' • آخر مرة جاوبته صح ✓' : ' • آخر مرة غلط') + '</span></span>' +
              '<span class="mins"><a href="subjects/' + r.subject + '.html#' + r.lessonId + '">الدرس ←</a></span></li>';
          }).join('') + '</ul><p><a href="quiz.html?focus=mistakes"><strong>راجع أخطاءك السابقة كلها ←</strong></a></p>'
        : emptyMsg('مفيش سؤال غلطت فيه مرتين أو أكتر لحد دلوقتي — يا إما لسه بتبدأ، يا إما ماشي صح.'));
      // بطاقات
      var c = a.cards;
      set('anCards',
        '<div class="plan-stats">' +
        '<div class="plan-stat"><strong>' + c.due + '</strong><span>بطاقة مستحقة دلوقتي</span></div>' +
        '<div class="plan-stat"><strong>' + c.seen + ' / ' + c.total + '</strong><span>بطاقة بدأت فيها</span></div>' +
        '<div class="plan-stat"><strong>' + c.doneToday + ' / ' + c.goal + '</strong><span>هدف مراجعة النهاردة</span></div>' +
        '<div class="plan-stat"><strong>' + c.reviews + '</strong><span>مراجعة إجمالاً</span></div>' +
        '<div class="plan-stat"><strong>' + (c.retentionPct === null ? '—' : c.retentionPct + '%') + '</strong><span>احتفاظ تقريبي' +
        (c.matureReviews ? ' (' + c.matureReviews + ' مراجعة ناضجة)' : ' (لسه مفيش مراجعات ناضجة)') + '</span></div>' +
        '</div><p><a href="flashcards.html?scope=all"><strong>راجع بطاقاتك ←</strong></a></p>');
      // تقدم الدروس
      set('anProgress', '<div class="subj-pct-grid">' + a.progress.map(function (r) {
        return barRow(r.name, r.pct, 'خلصت ' + r.n + ' من ' + r.total + ' درس');
      }).join('') + '</div>');
    }).catch(function () {
      root.querySelectorAll('[data-an-loading]').forEach(function (el) {
        el.innerHTML = '<p class="muted">البيانات متحملتش — حدّث الصفحة وحاول تاني.</p>';
      });
    });
  })();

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
    var cardsDone = Object.keys(loadFsrs().cards).length ||
      Object.keys(loadJSON('fcai2-cards', {})).length;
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
      '<p><a href="' + (window.SITE_BASE || '') + 'analytics.html"><strong>تحليلات أدائك الكاملة ←</strong></a> • <a href="' + (window.SITE_BASE || '') + 'plan.html"><strong>مخطط مذاكرتك ←</strong></a></p>' +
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
      if (!confirm('هتمسح كل التقدم المحفوظ (الدروس والبطاقات ونتائج ومحاولات الاختبارات والستريك والمحفوظات والملاحظات وخطة المذاكرة) وتبدأ من الأول؟')) return;
      ['fcai2-done-v1', 'fcai2-cards', 'fcai2-quiz-best', 'fcai2-visit-days', 'fcai2-seen-new-q', ATTEMPTS_KEY, QSTATS_KEY, FSRS_KEY, SAVED_KEY, PLANNER_KEY, LAST_KEY, 'fcai2-cpp-v1', 'fcai2-mistakes-v1', 'fcai2-focus-v1'].forEach(function (k) { localStorage.removeItem(k); });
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
